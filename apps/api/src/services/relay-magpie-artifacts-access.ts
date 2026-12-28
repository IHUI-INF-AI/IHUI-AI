/**
 * Artifacts 回环访问判据（唯一实现）。
 *
 * 制品运行时写端点与 `/a/_libs/*` 只允许本机回环访问，公网和经反向代理转发的公网请求一律拒绝。
 * 同时检查 Host、TCP 对端地址与常见转发头（X-Forwarded-For / X-Real-IP / CF-Connecting-IP /
 * True-Client-IP / Forwarded）：只要任一环节显示非回环地址就拒绝，避免公网请求伪造
 * `Host: 127.0.0.1` 或在代理后把来源写成回环。
 */
export interface ArtifactAccessRequest {
  hostname?: string
  ip?: string
  headers?: Record<string, unknown>
  socket?: { remoteAddress?: string }
}

function headerValue(request: ArtifactAccessRequest, name: string): string {
  const raw = request.headers?.[name]
  if (typeof raw === 'string') return raw
  if (Array.isArray(raw)) {
    return raw.filter((item): item is string => typeof item === 'string').join(', ')
  }
  return ''
}

export function isLoopbackAddress(raw: string): boolean {
  let value = String(raw ?? '')
    .trim()
    .toLowerCase()
  if (!value) return false
  if (value.startsWith('for=')) value = value.slice(4).trim()
  value = value.replace(/^"|"$/g, '')
  const bracketed = /^\[([^\]]+)\](?::\d+)?$/.exec(value)
  if (bracketed) value = bracketed[1]!
  value = value.replace(/^\[|\]$/g, '')
  value = value.replace(/^::ffff:/, '')
  const zone = value.indexOf('%')
  if (zone >= 0) value = value.slice(0, zone)
  const port = /^([^:]+):(\d+)$/.exec(value)
  if (port) value = port[1]!
  if (value === 'localhost' || value === '::1') return true
  if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(value)) return false
  const octets = value.split('.').map((part) => Number(part))
  return octets.every((n) => Number.isInteger(n) && n >= 0 && n <= 255) && octets[0] === 127
}

function headerAddresses(raw: string): string[] {
  return raw
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
}

function forwardedHeaderAddresses(raw: string): string[] {
  return raw
    .split(/[;,]/)
    .map((part) => {
      const m = /(?:^|\s)for=("[^"]+"|[^;\s,]+)/i.exec(part)
      return m ? m[1]! : ''
    })
    .filter(Boolean)
}

export function isArtifactLoopbackHost(raw: string): boolean {
  const host = String(raw ?? '')
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
  return host === 'localhost' || host === '127.0.0.1' || host === '::1'
}

export function isArtifactLoopbackRequest(request: ArtifactAccessRequest): boolean {
  if (!isArtifactLoopbackHost(String(request.hostname ?? ''))) return false
  const remote = String(request.socket?.remoteAddress ?? request.ip ?? '')
  if (remote && !isLoopbackAddress(remote)) return false
  for (const name of ['x-forwarded-for', 'x-real-ip', 'cf-connecting-ip', 'true-client-ip']) {
    const raw = headerValue(request, name)
    if (!raw) continue
    const list = headerAddresses(raw)
    if (list.length > 0 && !list.every((item) => isLoopbackAddress(item))) return false
  }
  const forwarded = headerValue(request, 'forwarded')
  if (forwarded) {
    const list = forwardedHeaderAddresses(forwarded)
    if (list.length > 0 && !list.every((item) => isLoopbackAddress(item))) return false
  }
  return true
}
