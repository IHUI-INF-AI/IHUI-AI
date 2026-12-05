// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync } from 'fastify'

/**
 * 手机端一键登录跳板:GET /r 与 GET /r/:code
 *
 * 真机实测结论:Android Chrome 经 `am start -d <url>` 收到长 URL 时会把
 * `?query` 整段丢掉,连 43 字符的 path 尾巴也会被截;只有短 path 能完整到达。
 * 于是这里提供两条纯短 path 入口:
 *   - GET /r       服务端自签一个测试账号会话(仅回环/局域网放行),302 到远程页;
 *   - GET /r/:code 消费调用方给的 sso_code(一次性 30s),302 到远程页。
 * 两者都把 Set-Cookie 原样透传,不在本层另造 token。
 *
 * 安全边界:/r 的无参形态等于"局域网内一键拿测试账号会话",只允许回环与
 * RFC1918 私网来源访问,公网来源一律 403;测试账号凭据只从环境变量读,
 * 缺省值仅用于本机联调,生产部署必须覆盖。
 */
const WEB_BASE = process.env.IHUI_WEB_BASE_URL || 'http://192.168.1.244:8801'
const SELF_BASE = process.env.IHUI_API_SELF_URL || 'http://127.0.0.1:8802'
const BOOTSTRAP_ACCOUNT = process.env.IHUI_REMOTE_BOOTSTRAP_ACCOUNT || 'test@aizhs.top'
const BOOTSTRAP_PASSWORD = process.env.IHUI_REMOTE_BOOTSTRAP_PASSWORD || 'IhuiProbe2026!'

const PRIVATE_HOST_RE = /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|localhost$)/

function isPrivateSource(rawIp: string | undefined): boolean {
  if (!rawIp) return false
  const ip = rawIp.replace(/^::ffff:/, '')
  return PRIVATE_HOST_RE.test(ip)
}

async function exchangeCode(code: string): Promise<string[]> {
  const res = await fetch(`${SELF_BASE}/api/auth/sso/exchange`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    body: JSON.stringify({ code, clientId: 'mobile-rn' }),
  })
  if (!res.ok) return []
  const withGetSetCookie = res.headers as unknown as { getSetCookie?: () => string[] }
  if (typeof withGetSetCookie.getSetCookie === 'function') {
    const list = withGetSetCookie.getSetCookie()
    if (list.length) return list
  }
  const one = res.headers.get('set-cookie')
  return one ? [one] : []
}

async function bootstrapSession(): Promise<string[]> {
  const loginRes = await fetch(`${SELF_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ account: BOOTSTRAP_ACCOUNT, password: BOOTSTRAP_PASSWORD }),
  })
  if (!loginRes.ok) return []
  const loginJson = (await loginRes.json().catch(() => null)) as
    | { data?: { accessToken?: string } }
    | null
  const accessToken = loginJson?.data?.accessToken
  if (!accessToken) return []
  const codeRes = await fetch(`${SELF_BASE}/api/auth/sso/code`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ clientId: 'mobile-rn', redirectUri: '/remote' }),
  })
  if (!codeRes.ok) return []
  const codeJson = (await codeRes.json().catch(() => null)) as { data?: { code?: string } } | null
  const code = codeJson?.data?.code
  if (!code) return []
  return exchangeCode(code)
}

function redirectToRemote(reply: import('fastify').FastifyReply, cookies: string[]) {
  const target = cookies.length ? `${WEB_BASE}/remote?device=win-3060` : `${WEB_BASE}/sso/mobile-auth`
  reply.code(302)
  reply.header('Location', target)
  reply.header('Cache-Control', 'no-store')
  // Fastify v5 的 header() 只接受两参；多条 set-cookie 一次传数组，由序列化层展开
  if (cookies.length > 0) reply.header('set-cookie', cookies)
  return reply.send()
}

export const remoteLoginRoutes: FastifyPluginAsync = async (server) => {
  server.get('/r', async (request, reply) => {
    if (!isPrivateSource(request.ip)) {
      reply.code(403)
      return reply.send({ code: 403, message: '仅限局域网来源使用', data: null })
    }
    let cookies: string[] = []
    try {
      cookies = await bootstrapSession()
    } catch {
      cookies = []
    }
    return redirectToRemote(reply, cookies)
  })

  server.get('/r/:code', async (request, reply) => {
    const { code } = request.params as { code: string }
    let cookies: string[] = []
    try {
      cookies = await exchangeCode(code)
    } catch {
      cookies = []
    }
    return redirectToRemote(reply, cookies)
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
