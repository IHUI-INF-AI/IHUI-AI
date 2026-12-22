// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍‌​‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​​‌​​​‍‍​‌​‌​​‌​‍‍​‌​‌​​​​‍‍​‌‌‌‌‌​‍‍​‌​​​​‌‍‍​‌​‌‌‌​‍‍‌​‌‌​‍​‌‌‌‌​‍‍​‌​‌‌​‍​‌‌‌‌​‍‍‌‌​​‌‌‌‍​‌​‌​​‌‌‌​‌‌​​‌​‌‍‍‌‌​‌​‍​‌‌‌​​‌‌‌‍​‌​‌​​‌‌‌​‌‌​​‌​‌‍‍‌‌​‌​‍​‌‌‌​​‌‌‌‍​‌​‌​​‌‌‌​‌‌​​‌​‌‍‍‌‌​‌​‍⁠

/**
 * 按路径解析上游响应超时(单一真相源)。
 *
 * 立因:健康问答 POST /api/health/chat 会调用长耗时模型(服务端上游 120s + 本地深度兜底),
 * 而蓝绿路由历史上统一用 8s 响应头超时,请求在第 8 秒被路由器截成 504「api upstream timeout」,
 * 后端仍在后台继续处理 ⇒ 用户永远拿不到报告。普通接口保持短超时(故障快速切换/失败),
 * 只有明确登记的长耗时路径放宽到 180s,与前端 135s 客户端超时和 Next 400s 代理超时对齐。
 */
export const DEFAULT_UPSTREAM_TIMEOUT_MS = 8000
export const DEFAULT_LONG_RUNNING_UPSTREAM_TIMEOUT_MS = 180000

/** 长耗时接口白名单:改这里一处,路由与边缘同时生效。 */
export const LONG_RUNNING_UPSTREAM_PATHS = Object.freeze(['/api/health/chat'])

/**
 * 流式接口(SSE)路径白名单:响应头要等模型出首字才发,耗时经常超过 8s,
 * 与普通短请求一样会被路由/边缘截成 504「api upstream timeout」。
 * 只登记精确路径或明确形态,不做整段前缀放行,避免把普通接口一起放宽。
 */
const LONG_RUNNING_UPSTREAM_PATTERNS = Object.freeze([
  /^\/api\/master\/chat\/stream$/,
  /^\/api\/master\/chat\/[^/]+\/chat\/stream$/,
  /^\/api\/master\/agents\/[^/]+\/chat\/stream$/,
])

function isLongRunningUpstreamPath(pathname) {
  return (
    LONG_RUNNING_UPSTREAM_PATHS.includes(pathname) ||
    LONG_RUNNING_UPSTREAM_PATTERNS.some((re) => re.test(pathname))
  )
}

/**
 * @param {string} url 请求路径(可带查询串;兼容绝对 URL 形态,只看 pathname)
 * @param {{ defaultTimeoutMs?: number, longTimeoutMs?: number }} [options]
 * @returns {number}
 */
export function upstreamTimeoutMsFor(url, options = {}) {
  const defaultTimeoutMs = Number.isFinite(options.defaultTimeoutMs)
    ? Number(options.defaultTimeoutMs)
    : DEFAULT_UPSTREAM_TIMEOUT_MS
  const longTimeoutMs = Number.isFinite(options.longTimeoutMs)
    ? Number(options.longTimeoutMs)
    : DEFAULT_LONG_RUNNING_UPSTREAM_TIMEOUT_MS
  const raw = String(url || '')
  let pathname = raw.split('?')[0].split('#')[0]
  const absolute = pathname.match(/^[a-z][a-z0-9+.-]*:\/\/[^/]*(\/.*)?$/i)
  if (absolute) pathname = absolute[1] || '/'
  return isLongRunningUpstreamPath(pathname) ? longTimeoutMs : defaultTimeoutMs
}