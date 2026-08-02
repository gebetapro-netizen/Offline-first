/**
 * Authenticated Cloudflare Worker + Durable Object sync server.
 *
 * Clients must present an HS256 JWT in the WebSocket upgrade's
 * `Authorization: Bearer <token>` header. The Worker never trusts a room
 * prefix supplied by the client; it verifies `orgId` and creates the Durable
 * Object path as `${orgId}:${roomId}`.
 */
import { createMergeableStore } from 'tinybase'
import {
  WsServerDurableObject,
  getWsServerDurableObjectFetch,
} from 'tinybase/synchronizers/synchronizer-ws-server-durable-object'
import { createDurableObjectSqlStoragePersister } from 'tinybase/persisters/persister-durable-object-sql-storage'

type AuthClaims = {
  userId: string
  orgId: string
  exp: number
  nbf?: number
  iss?: string
  aud?: string | string[]
}

export type Env = {
  TINYBASE_SYNC_SERVER: DurableObjectNamespace<TinyBaseSyncServer>
  JWT_SECRET: string
  JWT_ISSUER?: string
  JWT_AUDIENCE?: string
}

const SYNC_FETCH = getWsServerDurableObjectFetch('TINYBASE_SYNC_SERVER') as unknown as (
  request: Request,
  env: Env,
) => Response
const ROOM_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/
const TENANT_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/

function unauthorized(message = 'Unauthorized') {
  return new Response(message, {
    status: 401,
    headers: { 'WWW-Authenticate': 'Bearer' },
  })
}

function base64UrlToBytes(value: string): Uint8Array {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=')
  const binary = atob(padded)
  return Uint8Array.from(binary, (character) => character.charCodeAt(0))
}

function decodeJson<T>(value: string): T | null {
  try {
    return JSON.parse(new TextDecoder().decode(base64UrlToBytes(value))) as T
  } catch {
    return null
  }
}

async function verifyJwt(token: string | null, env: Env): Promise<AuthClaims | null> {
  if (!token || !env.JWT_SECRET) return null

  const parts = token.split('.')
  if (parts.length !== 3) return null

  const header = decodeJson<{ alg?: string; typ?: string }>(parts[0])
  const claims = decodeJson<Partial<AuthClaims>>(parts[1])
  if (header?.alg !== 'HS256' || header.typ !== 'JWT' || !claims) return null

  const now = Math.floor(Date.now() / 1000)
  const userId = claims.userId
  const orgId = claims.orgId
  if (
    typeof userId !== 'string' ||
    !userId ||
    typeof orgId !== 'string' ||
    !TENANT_ID_PATTERN.test(orgId) ||
    typeof claims.exp !== 'number' ||
    claims.exp <= now ||
    (typeof claims.nbf === 'number' && claims.nbf > now)
  ) {
    return null
  }

  if (env.JWT_ISSUER && claims.iss !== env.JWT_ISSUER) return null
  if (env.JWT_AUDIENCE) {
    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
    if (!audiences.includes(env.JWT_AUDIENCE)) return null
  }

  try {
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(env.JWT_SECRET),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify'],
    )
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      base64UrlToBytes(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
    )
    return valid ? ({ ...claims, userId, orgId } as AuthClaims) : null
  } catch {
    return null
  }
}

function getRoomId(request: Request): string | null {
  const roomId = new URL(request.url).pathname.replace(/^\/+|\/+$/g, '')
  return ROOM_ID_PATTERN.test(roomId) ? roomId : null
}

export class TinyBaseSyncServer extends WsServerDurableObject<Env> {
  createPersister() {
    return createDurableObjectSqlStoragePersister(
      createMergeableStore(),
      this.ctx.storage.sql,
      { mode: 'fragmented' },
    )
  }

  // Do not log room paths or client identifiers; the path contains tenant data.
  onClientId() {}
}

export default {
  async fetch(request: Request, env: Env) {
    if (
      request.method !== 'GET' ||
      request.headers.get('Upgrade')?.toLowerCase() !== 'websocket'
    ) {
      return new Response('WebSocket upgrade required', { status: 426 })
    }

    const authorization = request.headers.get('Authorization')
    const match = authorization?.match(/^Bearer\s+(.+)$/i)
    const claims = await verifyJwt(match?.[1] ?? null, env)
    const roomId = getRoomId(request)
    if (!claims || !roomId) return unauthorized()

    // Only the verified server-side orgId is used in the Durable Object path.
    // The client can choose a room within its organization, never another org.
    const secureRoomId = `${claims.orgId}:${roomId}`
    const url = new URL(request.url)
    url.pathname = `/${secureRoomId}`
    return SYNC_FETCH(new Request(url, request), env)
  },
}