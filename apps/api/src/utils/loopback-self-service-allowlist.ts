// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 本机自有服务白名单 —— relay 出口守卫的**精确**豁免面。
 *
 * 为什么需要(2026-12-05 实测):
 *   Qoder 桥只能监听 127.0.0.1（它持有本机 device token，不该对外暴露）。
 *   而 relay 的 SSRF 守卫把「回环/本机」判为**恒拦**，于是网关永远打不到自家桥，
 *   表现是 /v1/chat/completions 稳定 502，响应体是
 *   `relay egress blocked: Direct IP access to a blocked target (loopback/...) denied`。
 *
 * 为什么不直接放宽 ssrf-guard 的 isBlockedTargetIp:
 *   那会让**所有**渠道 base_url 都能指向回环，把 SSRF 面从「本进程起的服务」
 *   扩大到「本机任意端口」。这里只放行**本进程运行时自己 spawn、并握手成功**的端点，
 *   端口由内核随机分配（桥以 --port 0 启动），外部不可预判、也无法写进渠道配置。
 *
 * 判据纪律:
 *   - 只认 http/https + 回环主机（127.0.0.1 / ::1 / localhost）
 *   - 注册项是 **origin 级精确匹配**，不做前缀、不做通配、不做后缀
 *   - 未注册一律返回 false；判不出（非法 URL）也是 false（失效方向是多拦一次）
 */
const ALLOWED = new Set<string>()

// new URL('http://[::1]:port').hostname 返回带方括号的 '[::1]'，两种形态都认
const LOOPBACK_HOSTS = new Set(['127.0.0.1', '::1', '[::1]', 'localhost'])

/** 注册一个本机自有服务的 origin（调用方必须是"自己 spawn 并已握手"的那一方） */
export function registerLoopbackSelfService(origin: string): boolean {
  let u: URL
  try {
    u = new URL(origin)
  } catch {
    return false
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return false
  if (!LOOPBACK_HOSTS.has(u.hostname)) return false
  ALLOWED.add(`${u.protocol}//${u.host}`)
  return true
}

/** 目标是否落在已注册的本机自有服务上 */
export function isLoopbackSelfService(target: string): boolean {
  if (!target) return false
  let u: URL
  try {
    u = new URL(target)
  } catch {
    return false
  }
  return ALLOWED.has(`${u.protocol}//${u.host}`)
}

/** 只读快照（给运维/自检看，不参与判定） */
export function listLoopbackSelfServices(): string[] {
  return [...ALLOWED]
}

export const __test__ = { LOOPBACK_HOSTS }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
