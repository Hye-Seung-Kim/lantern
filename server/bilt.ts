import { createHash, randomBytes } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'

const REALM = 'https://www.bilt.com/realms/BILT/protocol/openid-connect'
const MCP_URL = 'https://mcp.bilt.com/mcp'
const CLIENT_ID = 'hackathon-connector' // public client, PKCE, no secret
const REDIRECT = 'http://localhost:45454/callback'
const FILE = '.data/bilt-tokens.json'

type Tokens = { access: string; refresh?: string; expiresAt: number }
let tokens: Tokens | null = null
let loaded = false
const pending = new Map<string, { verifier: string; at: number }>()

export class BiltError extends Error {
  code: 'signed_out' | 'busy' | 'failed'
  constructor(code: 'signed_out' | 'busy' | 'failed', message: string) { super(message); this.code = code }
}

function load() {
  if (!loaded && existsSync(FILE)) { try { tokens = JSON.parse(readFileSync(FILE, 'utf8')) } catch { tokens = null } }
  loaded = true
}
function save(t: Tokens | null) {
  tokens = t; loaded = true
  if (!t) return rmSync(FILE, { force: true })
  mkdirSync('.data', { recursive: true, mode: 0o700 })
  writeFileSync(FILE, JSON.stringify(t), { mode: 0o600 }); chmodSync(FILE, 0o600)
}

export function loginUrl() {
  for (const [k, v] of pending) if (Date.now() - v.at > 600_000) pending.delete(k)
  const verifier = randomBytes(48).toString('base64url')
  const state = randomBytes(24).toString('base64url')
  pending.set(state, { verifier, at: Date.now() })
  const u = new URL(`${REALM}/auth`)
  u.search = new URLSearchParams({
    response_type: 'code', client_id: CLIENT_ID, redirect_uri: REDIRECT, scope: 'member:account:manage', state,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', resource: MCP_URL,
  }).toString()
  return u.toString()
}

async function token(body: Record<string, string>) {
  const r = await fetch(`${REALM}/token`, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CLIENT_ID, resource: MCP_URL, ...body }), signal: AbortSignal.timeout(15_000),
  })
  if (!r.ok) throw new BiltError(r.status >= 500 ? 'failed' : 'signed_out', 'Bilt did not accept the sign-in.')
  const j = await r.json() as { access_token: string; refresh_token?: string; expires_in: number }
  save({ access: j.access_token, refresh: j.refresh_token ?? tokens?.refresh, expiresAt: Date.now() + (j.expires_in - 45) * 1000 })
}

export async function finishLogin(code: string, state: string) {
  const p = pending.get(state)
  if (!p) throw new BiltError('signed_out', 'This sign-in link expired.')
  pending.delete(state)
  await token({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT, code_verifier: p.verifier })
  await closeClient()
}

export const signedIn = () => { load(); return !!tokens && (tokens.expiresAt > Date.now() || !!tokens.refresh) }
export async function signOut() { await closeClient(); cache.clear(); save(null) }

let refreshing: Promise<void> | null = null
async function access() {
  load()
  if (!tokens) throw new BiltError('signed_out', 'Sign in with Bilt first.')
  if (tokens.expiresAt <= Date.now()) {
    if (!tokens.refresh) { save(null); throw new BiltError('signed_out', 'Your Bilt sign-in ended.') }
    refreshing ??= token({ grant_type: 'refresh_token', refresh_token: tokens.refresh }).finally(() => { refreshing = null })
    try { await refreshing } catch (e) { if (e instanceof BiltError && e.code === 'signed_out') save(null); throw e }
    await closeClient()
  }
  return tokens!.access
}

let client: Client | null = null
let clientToken = ''
async function closeClient() { const c = client; client = null; if (c) await c.close().catch(() => {}) }
async function connect() {
  const t = await access()
  if (client && clientToken === t) return client
  await closeClient()
  const c = new Client({ name: 'lantern', version: '0.1.0' })
  await c.connect(new StreamableHTTPClientTransport(new URL(MCP_URL), { requestInit: { headers: { Authorization: `Bearer ${t}` } } }))
  client = c; clientToken = t
  return c
}

// Bilt allows 60 tool calls a minute per member. Stop a little earlier.
let calls: number[] = []
const cache = new Map<string, { at: number; value: unknown }>()

export type ToolResult<T> = { success: boolean; data?: T; message?: string; error_code?: string }

export async function tool<T = any>(name: string, args: Record<string, unknown> = {}, opt: { ttl?: number } = {}): Promise<ToolResult<T>> {
  const key = name + JSON.stringify(args)
  const hit = cache.get(key)
  if (opt.ttl && hit && Date.now() - hit.at < opt.ttl) return hit.value as ToolResult<T>
  calls = calls.filter((t) => Date.now() - t < 60_000)
  if (calls.length >= 50) throw new BiltError('busy', 'Bilt is catching its breath. Try again in a minute.')
  calls.push(Date.now())
  let res: any
  try {
    const c = await connect()
    res = await c.callTool({ name, arguments: args }, undefined, { timeout: 30_000 })
  } catch (e: any) {
    await closeClient()
    if (e instanceof BiltError) throw e
    if (e?.code === 401 || /\b401\b|unauthori[sz]ed/i.test(String(e?.message))) { if (tokens) tokens.expiresAt = 0; throw new BiltError('signed_out', 'Your Bilt sign-in ended.') }
    throw new BiltError('failed', 'Bilt did not answer.')
  }
  let out: any = res.structuredContent
  if (!out) { try { out = JSON.parse(res.content?.find((c: any) => c.type === 'text')?.text ?? '') } catch { out = { success: false } } }
  if (out?.result && out.success === undefined) { out = typeof out.result === 'string' ? JSON.parse(out.result) : out.result }
  // Some tools answer with bare data and no success flag.
  if (out && out.success === undefined && !out.error && !res.isError) out = { success: true, data: out }
  if (res.isError) out = { ...out, success: false }
  // model_guidance is private to the model and never leaves this file.
  const clean: ToolResult<T> = { success: !!out.success, data: out.data, message: out.message, error_code: out.error_code }
  if (opt.ttl && clean.success) cache.set(key, { at: Date.now(), value: clean })
  return clean
}
