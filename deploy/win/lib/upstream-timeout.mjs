// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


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
export const LONG_RUNNING_UPSTREAM_PATHS = Object.freeze(['/api/health/chat', '/api/ai-feed/collect'])

/**
 * 流式接口(SSE)路径白名单:响应头要等模型出首字才发,耗时经常超过 8s,
 * 与普通短请求一样会被路由/边缘截成 504「api upstream timeout」。
 * 只登记精确路径或明确形态,不做整段前缀放行,避免把普通接口一起放宽。
 */
const LONG_RUNNING_UPSTREAM_PATTERNS = Object.freeze([
  /^\/api\/master\/chat\/stream$/,
  /^\/api\/master\/chat\/[^/]+\/chat\/stream$/,
  /^\/api\/master\/agents\/[^/]+\/chat\/stream$/,
  // 运行重试接口已改为后台排队立刻返回；仍按长耗时登记兜底冷启动/依赖慢的场景，
  // 避免旧快照或服务抖动时被 8 秒截成 504，前端误以为失败而重复点重试。
  /^\/api\/master\/runs\/[^/]+\/retry$/,
  // 运行重试接口已改为后台排队立刻返回；仍按长耗时登记兜底冷启动/依赖慢的场景，
  // 避免旧快照或服务抖动时被 8 秒截成 504，前端误以为失败而重复点重试。
  /^\/api\/master\/runs\/[^/]+\/retry$/,
  // 办公 AI 需要完整模型生成耗时(演示大纲/表格分析/演讲稿/单页改写/会议纪要等),
  // 默认 8s 响应头超时会在模型正常生成时截成 504，与 API 侧 120s 模型预算对齐到 180s。
  /^\/api\/office\/(?:analyze|review|revise|transform|formula|slides|sheet-insights|speaker-notes|slide-rewrite|minutes)(?:\/|$)/,
  // LibreOffice 文档转换预览(旧版 Office / 宏 / 模板等)受 soffice 冷启动与文档大小影响，
  // 实测转换常超 8s；默认 8s 会把请求截成 504，前端只能看到“网关超时”而拿不到 PDF。
  /^\/api\/office\/preview$/,
])

function isLongRunningUpstreamPath(pathname) {
  return (
    LONG_RUNNING_UPSTREAM_PATHS.includes(pathname) ||
    LONG_RUNNING_UPSTREAM_PATTERNS.some((re) => re.test(pathname))
  )
}

// AI 服务(8803)代理路径：与 apps/web/next.config.ts 里转发到 IHUI_AI_PROXY_TARGET(8803)
// 的 rewrites 保持同表。这些路径在 AI 后端部署重启时由常驻入口转发器排队(最长约 90s)，
// 首字节不可能在默认 8s 内返回；若仍按短超时处理，路由会先超时重试另一色再回 504，
// 把排队中的正常请求提前截断(端到端实测 16.0s 504)。
// 注意：只按路径前缀/精确路径登记，不放宽普通非 AI 接口。
const AI_SERVICE_PATH_PREFIXES = Object.freeze([
  '/api/ai-skills',
  '/api/llm',
  '/api/master/chat',
  '/api/lsp',
  '/api/self-healing',
  '/api/mcp',
  '/api/mcp-official',
  '/api/patch',
  '/api/sandbox-exec',
  '/api/connectors',
  '/api/agent',
  '/api/agents',
  '/api/a2a',
  '/api/ai/knowledge-graph',
  '/api/browser',
  '/api/admin/meta-learner',
  '/api/v1/ai',
  '/api/prompts',
  '/api/artifacts/token',
  '/api/artifacts/f',
  '/api/research',
  '/api/checkin',
  '/api/checkpoints',
  '/api/cloud-runs',
  '/api/context-compaction',
  '/api/computer-use',
  '/api/agent-recorder',
  '/api/agent-plan',
  '/api/best-of-n',
  '/api/cost-ledger',
  '/api/longterm-memory',
  '/api/media',
  '/api/web-tools',
  '/api/figma',
  '/api/forge',
])
const AI_SERVICE_EXACT_PATHS = Object.freeze([
  '/.well-known/agent.json',
  '/.well-known/agent-card.json',
  '/api/timeline',
  '/api/model-pricing',
  '/api/chat/cost-estimate',
])

function isAiServiceProxyPath(pathname) {
  if (AI_SERVICE_EXACT_PATHS.includes(pathname)) return true
  return AI_SERVICE_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix + '/'),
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
  return isLongRunningUpstreamPath(pathname) || isAiServiceProxyPath(pathname)
    ? longTimeoutMs
    : defaultTimeoutMs
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
