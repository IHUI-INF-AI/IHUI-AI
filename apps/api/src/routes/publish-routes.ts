// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 多平台发布路由代理 — 把 /api/publish/* 透传到 ai-service 的 /api/publish/*。
 *
 * 端点清单(完整代理,含 2 个本地端点):
 *   GET    /publish/platforms                    列出所有支持的平台元数据(透传 ai-service)
 *   GET    /publish/acceptance                   发布能力验收矩阵(适配器/登录/真实发布证据三态)
 *   GET    /publish/adapters/status              本地端点:返回 13 平台 adapter 可用性矩阵(无需 ai-service 在线)
 *   POST   /publish/upload                       multipart 上传内容文件(docx/pdf/image/video/md/html)
 *   GET    /publish/accounts/:userId             列出用户的所有平台账号
 *   POST   /publish/accounts                     创建账号(凭证加密后存 DB)
 *   PUT    /publish/accounts/:accountId          更新账号
 *   DELETE /publish/accounts/:accountId          删除账号
 *   POST   /publish/accounts/:accountId/verify   测试连接
 *   GET    /publish/accounts/:accountId/risk     账号风险评分(风控引擎,2026-08-17)
 *   POST   /publish/preflight                   发布前预检(不创建任务,透传 ai-service)
 *   POST   /publish/prepare-draft                一句话出稿 + 合规 + 只落草稿(透传 ai-service)
 *   POST   /publish/tasks                        创建发布任务(支持 dryRun=true 短路:本地返回 adapter 可用性,不转发 ai-service)
 *   GET    /publish/tasks                        列出任务
 *   GET    /publish/tasks/:taskId                任务详情
 *   POST   /publish/tasks/:taskId/cancel         取消任务
 *   POST   /publish/tasks/:taskId/confirm        人工确认草稿(转 scheduled)
 *   PATCH  /publish/tasks/:taskId/draft          编辑草稿(重新预检,仍保持 draft)
 *   POST   /publish/tasks/:taskId/reschedule     改期定时任务
 *   POST   /publish/tasks/:taskId/retry          重试失败平台
 *   POST   /publish/tasks/:taskId/resume         人工接管后恢复 auth 失败平台
 *   GET    /publish/history                      历史记录
 *   GET    /publish/stats                        统计
 *   GET    /publish/credentials-key/generate     生成加密密钥
 *   GET    /publish/running                      当前运行中任务
 *
 * 设计:
 * - 所有端点要求登录(authenticate preHandler)
 * - GET/POST/PUT/DELETE 透传到 ai-service,Body 不解析(直接转发)
 * - 转发 JWT(auth header)、query string、body
 * - /upload 走 multipart:本地解析为 buffer,再用 FormData 转发到 ai-service
 * - 错误处理:ai-service 返回非 2xx 时,把错误信息透传给前端
 * - 本地 PLATFORM_REGISTRY(2026-07-30 立):13 平台 adapter 元数据,status 标注
 *   implemented/needs_browser/needs_oauth/needs_sdk,POST /publish/tasks?dryRun=true 时
 *   短路返回可用性矩阵,避免 stub adapter 静默成功误导用户。
 */
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'

import { config } from '../config/index.js'
import { FILE_UPLOAD_BODY_LIMIT } from '../config/body-limits.js'
import { authenticate } from '../plugins/auth.js'
import { mintInternalJwt } from '../utils/internal-jwt.js'
import { recordPublishUsage } from '../services/publish-usage-service.js'
import { error, success } from '../utils/response.js'

// =============================================================================
// 13 平台 adapter 元数据(本地注册表,2026-07-30 立)
// =============================================================================
// 用于 GET /publish/adapters/status 本地端点 + POST /publish/tasks dryRun 短路。
// 与 ai-service app/services/publish/adapters/ 目录对齐(14 个 adapter 文件,
// 但 wechat 与 wechat-mp 共享一个 adapter,实际 13 个独立平台 + 1 个视频号 = 14)。
// status 含义:
//   implemented     — 真实 HTTP API 调用,配置凭据后可直接发布
//   needs_browser   — Playwright 浏览器自动化,需安装 Playwright + 浏览器内核
//   needs_oauth     — 需平台 OAuth 授权(开放平台申请),非 cookie/playwright 可解
//   needs_sdk       — 需官方 SDK/小程序接口(如微信小程序),api 端无法裸 fetch
// =============================================================================

export type PlatformStatus = 'implemented' | 'needs_browser' | 'needs_oauth' | 'needs_sdk'

export interface PlatformRegistryEntry {
  platformId: string
  platformName: string
  /** 适配器实现状态 */
  status: PlatformStatus
  /** 支持的内容格式 */
  supportedFormats: string[]
  /** 平台要求的凭据字段名(用户配置账号时填写) */
  requiresCredentials: string[]
  /** 是否需要 Playwright 浏览器环境 */
  needsBrowser: boolean
  /** 用户配置指引(指向 docs/PUBLISH_SETUP.md 对应章节) */
  setupHint: string
}

const PLATFORM_REGISTRY: readonly PlatformRegistryEntry[] = [
  {
    platformId: 'wordpress',
    platformName: 'WordPress',
    status: 'implemented',
    supportedFormats: ['md', 'html'],
    requiresCredentials: ['site_url', 'username', 'application_password'],
    needsBrowser: false,
    setupHint: 'WordPress REST API + Application Password,参考 docs/PUBLISH_SETUP.md#wordpress',
  },
  {
    platformId: 'medium',
    platformName: 'Medium',
    status: 'implemented',
    supportedFormats: ['md', 'html'],
    requiresCredentials: ['integration_token'],
    needsBrowser: false,
    setupHint: 'Medium Integration Token,参考 docs/PUBLISH_SETUP.md#medium',
  },
  {
    platformId: 'youtube',
    platformName: 'YouTube',
    status: 'needs_oauth',
    supportedFormats: ['video'],
    requiresCredentials: ['access_token', 'refresh_token', 'client_id', 'client_secret'],
    needsBrowser: false,
    setupHint: 'Google OAuth 2.0 + YouTube Data API v3,参考 docs/PUBLISH_SETUP.md#youtube',
  },
  {
    platformId: 'bilibili',
    platformName: '哔哩哔哩',
    status: 'implemented',
    supportedFormats: ['video'],
    // 2026-09-27 键名对账:第三项按适配器(bilibili.py requires_credentials)为 dedeuserid,
    // 原 buvid3 不被适配器读取 ⇒ 用户"填了等于没填"。见 tests/publish-credential-field-parity.test.ts
    requiresCredentials: ['sessdata', 'bili_jct', 'dedeuserid'],
    needsBrowser: false,
    setupHint:
      'B 站 Cookie 凭据(SESSDATA / bili_jct / dedeuserid),参考 docs/PUBLISH_SETUP.md#bilibili',
  },
  {
    platformId: 'wechat',
    platformName: '微信公众号',
    status: 'implemented',
    supportedFormats: ['md', 'html'],
    requiresCredentials: ['app_id', 'app_secret'],
    needsBrowser: false,
    setupHint: '微信公众平台 AppID/AppSecret + access_token,参考 docs/PUBLISH_SETUP.md#wechat',
  },
  {
    platformId: 'toutiao',
    platformName: '今日头条',
    status: 'implemented',
    supportedFormats: ['md', 'html'],
    // 2026-09-27 键名对账:头条适配器(toutiao.py)走开放平台 app_id/app_secret,不读 cookie。
    requiresCredentials: ['app_id', 'app_secret'],
    needsBrowser: false,
    setupHint: '头条号开放平台 AppID/AppSecret,参考 docs/PUBLISH_SETUP.md#toutiao',
  },
  {
    platformId: 'douyin',
    platformName: '抖音',
    status: 'implemented',
    supportedFormats: ['video'],
    // 2026-09-27 键名对账:抖音适配器(douyin.py)走开放平台 OAuth 四键,不读 cookie。
    requiresCredentials: ['access_token', 'open_id', 'client_key', 'client_secret'],
    needsBrowser: false,
    setupHint:
      '抖音开放平台 OAuth 凭据(access_token/open_id/client_key/client_secret),参考 docs/PUBLISH_SETUP.md#douyin',
  },
  {
    platformId: 'kuaishou',
    platformName: '快手',
    status: 'implemented',
    supportedFormats: ['video'],
    // 2026-09-27 键名对账:快手适配器(kuaishou.py)走开放平台 access_token/app_id/app_secret,不读 cookie。
    requiresCredentials: ['access_token', 'app_id', 'app_secret'],
    needsBrowser: false,
    setupHint:
      '快手开放平台 OAuth 凭据(access_token/app_id/app_secret),参考 docs/PUBLISH_SETUP.md#kuaishou',
  },
  {
    platformId: 'weibo',
    platformName: '微博',
    status: 'needs_browser',
    supportedFormats: ['md', 'html', 'image', 'video'],
    // 2026-11-28 对账:微博适配器已切到网页版 Cookie + Playwright,不再读 access_token/uid。
    requiresCredentials: [],
    needsBrowser: true,
    setupHint: '微博网页版 Cookie + Playwright 浏览器内核,参考 docs/PUBLISH_SETUP.md#weibo',
  },
  {
    platformId: 'zhihu',
    platformName: '知乎',
    status: 'needs_browser',
    supportedFormats: ['md', 'html'],
    // 2026-09-27 键名对账:知乎适配器(zhihu.py)读 z_c0/_xsrf;d_c0 不被本适配器读取(那是 zhihu_daily 的键)。
    requiresCredentials: ['z_c0', '_xsrf'],
    needsBrowser: true,
    setupHint: '知乎 Cookie + Playwright 浏览器内核,参考 docs/PUBLISH_SETUP.md#zhihu',
  },
  {
    platformId: 'csdn',
    platformName: 'CSDN',
    status: 'needs_browser',
    supportedFormats: ['md', 'html'],
    requiresCredentials: ['UserName', 'UserToken', 'UserSecret'],
    needsBrowser: true,
    setupHint: 'CSDN Cookie + Playwright 浏览器内核,参考 docs/PUBLISH_SETUP.md#csdn',
  },
  {
    platformId: 'juejin',
    platformName: '掘金',
    status: 'needs_browser',
    supportedFormats: ['md', 'html'],
    // 2026-09-27 键名对账:掘金适配器(juejin.py)读 sessionid/signatureId;sessionid_ss 不被读取。
    requiresCredentials: ['sessionid', 'signatureId'],
    needsBrowser: true,
    setupHint: '掘金 Cookie + Playwright 浏览器内核,参考 docs/PUBLISH_SETUP.md#juejin',
  },
  {
    platformId: 'xiaohongshu',
    platformName: '小红书',
    status: 'needs_browser',
    supportedFormats: ['md', 'image'],
    requiresCredentials: ['web_session'],
    needsBrowser: true,
    setupHint: '小红书 Cookie + Playwright 浏览器内核,参考 docs/PUBLISH_SETUP.md#xiaohongshu',
  },
  {
    platformId: 'shipinhao',
    platformName: '微信视频号',
    status: 'needs_browser',
    supportedFormats: ['video'],
    // 2026-09-27 键名对账:视频号适配器(shipinhao.py)读 wechat_channels(cookie 名),泛键 cookie 不被读取。
    requiresCredentials: ['wechat_channels'],
    needsBrowser: true,
    setupHint:
      '视频号 Cookie(wechat_channels)+ Playwright 浏览器内核,参考 docs/PUBLISH_SETUP.md#shipinhao',
  },
] as const

/**
 * 按 platformId 查找本地注册表项。未找到返回 undefined。
 * 导出供 verify-publish-adapters.mjs 脚本通过 GET /publish/adapters/status 间接使用。
 */
export function findPlatformEntry(platformId: string): PlatformRegistryEntry | undefined {
  return PLATFORM_REGISTRY.find((p) => p.platformId === platformId)
}

/**
 * 计算指定平台列表的 dry-run 结果(本地短路,不调 ai-service)。
 * 用于 POST /publish/tasks?dryRun=true 时返回每个平台的可用性,避免 stub 静默成功。
 */
function computeDryRunResults(
  platforms: string[],
): Array<{ platformId: string; status: PlatformStatus; canPublish: boolean; setupHint: string }> {
  return platforms.map((pid) => {
    const entry = findPlatformEntry(pid)
    if (!entry) {
      return {
        platformId: pid,
        status: 'needs_sdk' as PlatformStatus,
        canPublish: false,
        setupHint: `未知平台 ${pid},参考 docs/PUBLISH_SETUP.md`,
      }
    }
    return {
      platformId: entry.platformId,
      status: entry.status,
      canPublish: entry.status === 'implemented',
      setupHint: entry.setupHint,
    }
  })
}

/**
 * 解析转发给 ai-service 的鉴权头。
 * 2026-08-17 P0 修复:浏览器同源请求主要靠 auth_token cookie 认证(无 Authorization header),
 * 原实现只转发 request.headers.authorization → 代理到 ai-service 时无凭据 → ai-service 401 → 前端"请求失败"。
 * 现在:Authorization header 优先(显式 Bearer),缺省时从 auth_token cookie 提取 token 构造 Bearer
 * (JWT_SECRET 三端一致,ai-service 可直接验签)。
 */
function resolveAuthHeader(request: FastifyRequest): string | undefined {
  const authHeader = request.headers.authorization
  if (authHeader && authHeader.startsWith('Bearer ')) return authHeader
  const cookieToken = (request as unknown as { cookies?: Record<string, string> }).cookies
    ?.auth_token
  if (cookieToken && cookieToken.length > 0) return `Bearer ${cookieToken}`
  return undefined
}

/**
 * 构造 ai-service 转发地址(SSRF 闸,2026-11-01)。
 * 上游主机恒为配置里的 config.AI_SERVICE_URL,path 只能是本服务内的相对路径片段。
 * 若调用方误传带 `//host` 或 scheme 的 path(如 `//evil.com`、`http://169.254.169.254`),
 * 一律抛错 —— 既防内网/元数据探测,也兜住将来的回归。
 */
export function buildPublishUpstream(path: string): string {
  if (path.startsWith('//') || path.includes('://') || /^[a-z][a-z0-9+.-]*:/i.test(path)) {
    throw new Error('publish upstream path must not carry a host or scheme (possible SSRF)')
  }
  const url = `${config.AI_SERVICE_URL}/api/publish${path}`
  const target = new URL(url)
  const base = new URL(config.AI_SERVICE_URL)
  if (target.protocol !== base.protocol || target.host !== base.host) {
    throw new Error('publish upstream host mismatch (possible SSRF)')
  }
  return url
}

interface PublishProxyResult {
  statusCode: number
  payload: unknown
}

async function proxyToAiService(
  request: FastifyRequest,
  reply: FastifyReply,
  path: string,
): Promise<PublishProxyResult> {
  const url = buildPublishUpstream(path)
  const method = request.method
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  // 转发 JWT(让 ai-service 共享鉴权上下文;cookie 认证场景下从 auth_token cookie 提取)
  let authHeader = resolveAuthHeader(request)
  // API Key 机器通道没有浏览器 JWT/cookie;用 Key 归属人身份签短期内部 JWT,
  // 否则 ai-service 收到 X-Api-Key 会按未登录 401,开放通道只能停在 API 层。
  if (!authHeader && request.userId) {
    authHeader = `Bearer ${await mintInternalJwt(request.userId)}`
  }
  if (authHeader) headers.authorization = authHeader

  let body: string | undefined
  if (method !== 'GET' && method !== 'HEAD') {
    body = JSON.stringify(request.body ?? {})
  }

  try {
    const upstream = await fetch(url, { method, headers, body })
    const text = await upstream.text()
    let payload: unknown = text
    const ct = upstream.headers.get('content-type') || ''
    if (ct.includes('application/json')) {
      try {
        payload = JSON.parse(text)
      } catch {
        // 保留原始 text
      }
    }
    reply.status(upstream.status).send(payload)
    return { statusCode: upstream.status, payload }
  } catch (e) {
    request.log.error({ err: e, url }, 'publish proxy failed')
    reply.status(502).send(error(502, 'ai-service unavailable'))
    return { statusCode: 502, payload: null }
  }
}

/**
 * multipart 上传代理:从 fastify 解析 file,转 FormData 转发到 ai-service。
 * 返回结构统一 { code, message, data }。
 */
async function proxyMultipartToAiService(
  request: FastifyRequest,
  reply: FastifyReply,
  userId: string | undefined,
): Promise<void> {
  if (!request.isMultipart()) {
    reply.status(400).send(error(400, '请求必须是 multipart/form-data'))
    return
  }
  const data = await request.file()
  if (!data) {
    reply.status(400).send(error(400, '未找到上传文件'))
    return
  }
  const buffer = await data.toBuffer()
  if (buffer.length === 0) {
    reply.status(400).send(error(400, '文件内容为空'))
    return
  }

  // 构造转发 URL(带 user_id 查询参数)
  const qs = userId ? `?user_id=${encodeURIComponent(userId)}` : ''
  const url = buildPublishUpstream(`/upload${qs}`)

  // 用 FormData 转发(保留原始 filename + content-type)
  const formData = new FormData()
  const blob = new Blob([new Uint8Array(buffer)], {
    type: data.mimetype || 'application/octet-stream',
  })
  formData.append('file', blob, data.filename || `upload-${Date.now()}`)

  const headers: Record<string, string> = {}
  const authHeader = resolveAuthHeader(request)
  if (authHeader) headers.authorization = authHeader

  try {
    const upstream = await fetch(url, { method: 'POST', headers, body: formData })
    const text = await upstream.text()
    let payload: unknown = text
    const ct = upstream.headers.get('content-type') || ''
    if (ct.includes('application/json')) {
      try {
        payload = JSON.parse(text)
      } catch {
        // 保留原始 text
      }
    }
    // 统一封装为 { code, message, data } 格式(ai-service 返回裸 dict)
    if (
      upstream.ok &&
      payload &&
      typeof payload === 'object' &&
      !('code' in (payload as Record<string, unknown>))
    ) {
      reply.status(upstream.status).send(success(payload))
    } else {
      reply.status(upstream.status).send(payload)
    }
  } catch (e) {
    request.log.error({ err: e, url }, 'publish upload proxy failed')
    reply.status(502).send(error(502, 'ai-service unavailable'))
  }
}

/**
 * 从 ai-service 创建任务响应里取 task_id。
 * ai-service 返回 { code, message, data: { task_id, status } }；兼容未来的裸 task_id。
 */
function extractCreatedTaskId(payload: unknown): string | undefined {
  if (!payload || typeof payload !== 'object') return undefined
  const record = payload as Record<string, unknown>
  const data = record.data
  if (data && typeof data === 'object') {
    const taskId = (data as Record<string, unknown>).task_id
    if (typeof taskId === 'string' && taskId.length > 0) return taskId
  }
  const taskId = record.task_id
  return typeof taskId === 'string' && taskId.length > 0 ? taskId : undefined
}

export const publishRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    // /upload 走 multipart,authenticate 内部会处理 JWT
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      // 2026-08-06 修复:必须 return reply,防止 handler 在未认证时继续执行
      return reply.status(statusCode).send(error(statusCode, (e as Error).message || '需要登录'))
    }
  })

  // ===== 平台元数据 =====

  server.get('/publish/platforms', async (request, reply) => {
    await proxyToAiService(request, reply, '/platforms')
  })

  /**
   * 发布能力验收矩阵(2026-11-26 新增):有适配器 / 登录有效 / 真实发过 三态分开。
   * 透传 ai-service GET /publish/acceptance;platform 可选过滤。
   */
  server.get('/publish/acceptance', async (request, reply) => {
    const qs = request.url.split('?')[1] ?? ''
    await proxyToAiService(request, reply, qs ? `/acceptance?${qs}` : '/acceptance')
  })

  /**
   * 本地端点(2026-07-30 立):返回 13 平台 adapter 可用性矩阵,无需 ai-service 在线。
   * 用于 verify-publish-adapters.mjs 脚本 + 前端"发布向导"展示哪些平台可立即发布。
   * 响应结构:{ code: 0, message: 'success', data: { items: [...], count, summary } }
   */
  server.get('/publish/adapters/status', async (_request, reply) => {
    const items = PLATFORM_REGISTRY.map((e) => ({
      platformId: e.platformId,
      platformName: e.platformName,
      status: e.status,
      canPublish: e.status === 'implemented',
      supportedFormats: e.supportedFormats,
      requiresCredentials: e.requiresCredentials,
      needsBrowser: e.needsBrowser,
      setupHint: e.setupHint,
    }))
    const summary = {
      total: items.length,
      implemented: items.filter((i) => i.status === 'implemented').length,
      needsBrowser: items.filter((i) => i.status === 'needs_browser').length,
      needsOauth: items.filter((i) => i.status === 'needs_oauth').length,
      needsSdk: items.filter((i) => i.status === 'needs_sdk').length,
    }
    return reply.send(success({ items, count: items.length, summary }))
  })

  // ===== 文件上传(multipart) =====

  // 上传转发到 ai-service:multipart 整包,吃全局 2MiB 会被静默 413
  server.post('/publish/upload', { bodyLimit: FILE_UPLOAD_BODY_LIMIT }, async (request, reply) => {
    // 2026-08-06 修复:userId 一律以 JWT 解析的 request.userId 为准,
    // 忽略 query.user_id,防止伪造上传归属(IDOR)。
    const userId = (request as FastifyRequest & { userId?: string }).userId
    await proxyMultipartToAiService(request, reply, userId)
  })

  // ===== 账号管理 =====

  // `/me` 不能用参数路由兜底：那条会被当成 userId（字符串 "me"）转发，AI 服务查无此人。
  // 账号归属一律取 JWT 解析出的 request.userId，避免前端自报 ID。
  server.get('/publish/accounts/me', async (request, reply) => {
    const userId = (request as FastifyRequest & { userId?: string }).userId
    if (!userId) {
      return reply.status(401).send({ code: 401, message: '未登录', data: null })
    }
    await proxyToAiService(request, reply, `/accounts/${encodeURIComponent(userId)}`)
  })

  server.get('/publish/accounts/:userId', async (request, reply) => {
    const { userId } = request.params as { userId: string }
    await proxyToAiService(request, reply, `/accounts/${encodeURIComponent(userId)}`)
  })

  server.post('/publish/accounts', async (request, reply) => {
    await proxyToAiService(request, reply, '/accounts')
  })

  server.put('/publish/accounts/:accountId', async (request, reply) => {
    const { accountId } = request.params as { accountId: string }
    await proxyToAiService(request, reply, `/accounts/${encodeURIComponent(accountId)}`)
  })

  server.delete('/publish/accounts/:accountId', async (request, reply) => {
    const { accountId } = request.params as { accountId: string }
    await proxyToAiService(request, reply, `/accounts/${encodeURIComponent(accountId)}`)
  })

  server.post('/publish/accounts/:accountId/verify', async (request, reply) => {
    const { accountId } = request.params as { accountId: string }
    await proxyToAiService(request, reply, `/accounts/${encodeURIComponent(accountId)}/verify`)
  })

  // ===== 任务管理 =====

  // 一句话出稿(2026-11-27):AI 出稿 + 合规自检 + 只落草稿,不排期、不发布。
  server.post('/publish/prepare-draft', async (request, reply) => {
    await proxyToAiService(request, reply, '/prepare-draft')
  })

  // 发布前预检(2026-11-27):不创建任务,先告诉调用方哪个账号/平台会拦。
  server.post('/publish/preflight', async (request, reply) => {
    await proxyToAiService(request, reply, '/preflight')
  })

  server.post('/publish/tasks', async (request, reply) => {
    // dryRun 短路(2026-07-30 立):body.dryRun=true 或 query.dryRun=true 时,
    // 本地返回每个平台的可用性,不转发 ai-service(避免 stub adapter 静默成功误导用户)。
    const query = request.query as { dryRun?: string }
    const body = (request.body ?? {}) as { dryRun?: boolean; platforms?: string[] }
    const isDryRun = body.dryRun === true || query.dryRun === 'true' || query.dryRun === '1'

    if (isDryRun) {
      // 平台列表优先取 body.platforms,未传则对所有注册平台做 dry-run
      const platforms =
        Array.isArray(body.platforms) && body.platforms.length > 0
          ? body.platforms.filter((p): p is string => typeof p === 'string')
          : PLATFORM_REGISTRY.map((e) => e.platformId)
      const results = computeDryRunResults(platforms)
      return reply.send(
        success({
          dryRun: true,
          results,
          summary: {
            total: results.length,
            canPublishNow: results.filter((r) => r.canPublish).length,
            needsSetup: results.filter((r) => !r.canPublish).length,
          },
        }),
      )
    }

    const result = await proxyToAiService(request, reply, '/tasks')
    // 只有机器通道（API Key）的成功创建才进独立计费账本；人工 JWT 仍走原链路。
    if (request.apiKey && result.statusCode >= 200 && result.statusCode < 300) {
      const taskId = extractCreatedTaskId(result.payload)
      if (taskId) {
        void recordPublishUsage({
          apiKeyId: request.apiKey.id,
          userId: request.apiKey.userId,
          taskId,
          statusCode: result.statusCode,
        }).catch((err) => {
          request.log.warn(
            { err, apiKeyId: request.apiKey?.id, taskId },
            'publish usage ledger write failed',
          )
        })
      }
    }
  })

  server.get('/publish/tasks', async (request, reply) => {
    const qs = request.url.split('?')[1] ?? ''
    await proxyToAiService(request, reply, qs ? `/tasks?${qs}` : '/tasks')
  })

  server.get('/publish/tasks/:taskId', async (request, reply) => {
    const { taskId } = request.params as { taskId: string }
    await proxyToAiService(request, reply, `/tasks/${encodeURIComponent(taskId)}`)
  })

  server.post('/publish/tasks/:taskId/cancel', async (request, reply) => {
    const { taskId } = request.params as { taskId: string }
    await proxyToAiService(request, reply, `/tasks/${encodeURIComponent(taskId)}/cancel`)
  })

  // 人工确认草稿(2026-11-27):Agent 只能落 draft,必须由登录用户在 UI 点确认。
  server.post('/publish/tasks/:taskId/confirm', async (request, reply) => {
    const { taskId } = request.params as { taskId: string }
    await proxyToAiService(request, reply, `/tasks/${encodeURIComponent(taskId)}/confirm`)
  })

  // 人工编辑草稿(2026-11-27):与 Agent 的 update_publish_draft 共用同一套合并/预检。
  server.patch('/publish/tasks/:taskId/draft', async (request, reply) => {
    const { taskId } = request.params as { taskId: string }
    await proxyToAiService(request, reply, `/tasks/${encodeURIComponent(taskId)}/draft`)
  })

  // 改期定时任务(2026-08-17 新增)
  server.post('/publish/tasks/:taskId/reschedule', async (request, reply) => {
    const { taskId } = request.params as { taskId: string }
    await proxyToAiService(request, reply, `/tasks/${encodeURIComponent(taskId)}/reschedule`)
  })

  server.post('/publish/tasks/:taskId/retry', async (request, reply) => {
    const { taskId } = request.params as { taskId: string }
    await proxyToAiService(request, reply, `/tasks/${encodeURIComponent(taskId)}/retry`)
  })

  // 人工接管后恢复(2026-11-27):只重试带 auth challenge 的失败平台;
  // 登录态还没恢复时 ai-service 会回 409 auth_still_required。
  server.post('/publish/tasks/:taskId/resume', async (request, reply) => {
    const { taskId } = request.params as { taskId: string }
    await proxyToAiService(request, reply, `/tasks/${encodeURIComponent(taskId)}/resume`)
  })

  // ===== 历史 / 统计 / 密钥 / 运行中 =====

  server.get('/publish/history', async (request, reply) => {
    const qs = request.url.split('?')[1] ?? ''
    await proxyToAiService(request, reply, qs ? `/history?${qs}` : '/history')
  })

  server.get('/publish/stats', async (request, reply) => {
    const qs = request.url.split('?')[1] ?? ''
    await proxyToAiService(request, reply, qs ? `/stats?${qs}` : '/stats')
  })

  server.get('/publish/credentials-key/generate', async (request, reply) => {
    await proxyToAiService(request, reply, '/credentials-key/generate')
  })

  server.get('/publish/running', async (request, reply) => {
    const qs = request.url.split('?')[1] ?? ''
    await proxyToAiService(request, reply, qs ? `/running?${qs}` : '/running')
  })

  // ===== 扫码登录(2026-07-30 新增,WorkPanel 内置浏览器扫码 → 自动保存 cookies)=====

  server.get('/publish/scan-login/platforms', async (request, reply) => {
    await proxyToAiService(request, reply, '/scan-login/platforms')
  })

  server.post('/publish/scan-login/start', async (request, reply) => {
    await proxyToAiService(request, reply, '/scan-login/start')
  })

  server.get('/publish/scan-login/:taskId/status', async (request, reply) => {
    const { taskId } = request.params as { taskId: string }
    await proxyToAiService(request, reply, `/scan-login/${encodeURIComponent(taskId)}/status`)
  })

  // 二维码截图:ai-service 返回 image/png,代理需要透传 binary
  server.get('/publish/scan-login/:taskId/qr', async (request, reply) => {
    const { taskId } = request.params as { taskId: string }
    const url = `${config.AI_SERVICE_URL}/api/publish/scan-login/${encodeURIComponent(taskId)}/qr`
    const headers: Record<string, string> = {}
    const authHeader = resolveAuthHeader(request)
    if (authHeader) headers.authorization = authHeader
    try {
      const upstream = await fetch(url, { method: 'GET', headers })
      const buf = Buffer.from(await upstream.arrayBuffer())
      reply
        .status(upstream.status)
        .header('Content-Type', upstream.headers.get('content-type') ?? 'image/png')
        .header('Cache-Control', 'no-store, no-cache, must-revalidate')
        .send(buf)
    } catch (e) {
      request.log.error({ err: e, url }, 'scan-login qr proxy failed')
      reply.status(502).send(error(502, 'ai-service unavailable'))
    }
  })

  server.post('/publish/scan-login/:taskId/cancel', async (request, reply) => {
    const { taskId } = request.params as { taskId: string }
    await proxyToAiService(request, reply, `/scan-login/${encodeURIComponent(taskId)}/cancel`)
  })

  // CDP 检测(2026-08-17 补):ai-service scan_login.py 已实现 /detect-from-cdp,
  // api 代理层此前缺失 → api-client detectFromCdp 调用必 404。补透传。
  server.post('/publish/scan-login/detect-from-cdp', async (request, reply) => {
    await proxyToAiService(request, reply, '/scan-login/detect-from-cdp')
  })

  // 用户自己浏览器检测(2026-09-16 新增):外部模式 = 前端用系统默认浏览器打开平台登录页,
  // 后端从用户真实 profile 读 cookie 名判断登录态,命中后 headless 取值入库。
  server.post('/publish/scan-login/detect-from-profile', async (request, reply) => {
    await proxyToAiService(request, reply, '/scan-login/detect-from-profile')
  })

  // scan_login.py 后补的两条(publish-proxy-parity 对账缺口):任务交互动作 + 在跑任务清单。
  // Fastify 静态段优先于参数段,tasks/live 不会被 :taskId/status 一族吞掉。
  server.get('/publish/scan-login/tasks/live', async (request, reply) => {
    await proxyToAiService(request, reply, '/scan-login/tasks/live')
  })
  server.post('/publish/scan-login/:taskId/interact', async (request, reply) => {
    const { taskId } = request.params as { taskId: string }
    await proxyToAiService(request, reply, `/scan-login/${encodeURIComponent(taskId)}/interact`)
  })

  // 外部 Chrome 扫码登录(2026-09-02 新增):带调试端口启动系统 Chrome + CDP 附着,
  // 前端拿到 session_id 后复用 detect-from-cdp 轮询,登录成功自动保存账号。
  server.post('/publish/scan-login/external-start', async (request, reply) => {
    await proxyToAiService(request, reply, '/scan-login/external-start')
  })

  // 手动粘贴导入 cookies(2026-09-27 补):ai-service scan_login.py 已实现
  // /publish/scan-login/import-cookies(默认浏览器登录闭环最后一步,加密入库凭据),
  // api 代理层此前缺失 → 前端导入 cookie 必 404。补透传。
  // 鉴权与 scan-login/start 完全同等:插件级 authenticate preHandler(用户态)+
  // 全局 CSRF onRequest 钩子(见 plugins/csrf.ts,写请求自动生效),无额外豁免。
  server.post('/publish/scan-login/import-cookies', async (request, reply) => {
    await proxyToAiService(request, reply, '/scan-login/import-cookies')
  })

  // 外部 Chrome 导入登录(2026-09-30 新增):launch-chrome 拉起带 CDP 调试端口的
  // Chrome/Edge(临时 profile + --app 登录页)并返回端口;import-chrome 轮询提取
  // cookie/检测登录/自动入库。两条都走 proxyToAiService(转发 JWT,与 scan-login 同鉴权面)。
  server.post('/publish/browser/launch-chrome', async (request, reply) => {
    await proxyToAiService(request, reply, '/browser/launch-chrome')
  })
  server.post('/publish/browser/import-chrome', async (request, reply) => {
    await proxyToAiService(request, reply, '/browser/import-chrome')
  })

  // ===== 账号分组管理(2026-08-01 新增)=====

  server.get('/publish/groups', async (request, reply) => {
    await proxyToAiService(request, reply, '/groups')
  })

  server.post('/publish/groups', async (request, reply) => {
    await proxyToAiService(request, reply, '/groups')
  })

  server.patch('/publish/groups/:groupId', async (request, reply) => {
    const { groupId } = request.params as { groupId: string }
    await proxyToAiService(request, reply, `/groups/${encodeURIComponent(groupId)}`)
  })

  server.delete('/publish/groups/:groupId', async (request, reply) => {
    const { groupId } = request.params as { groupId: string }
    await proxyToAiService(request, reply, `/groups/${encodeURIComponent(groupId)}`)
  })

  server.post('/publish/groups/:groupId/add', async (request, reply) => {
    const { groupId } = request.params as { groupId: string }
    await proxyToAiService(request, reply, `/groups/${encodeURIComponent(groupId)}/add`)
  })

  server.post('/publish/groups/:groupId/remove', async (request, reply) => {
    const { groupId } = request.params as { groupId: string }
    await proxyToAiService(request, reply, `/groups/${encodeURIComponent(groupId)}/remove`)
  })

  server.get('/publish/groups/:groupId/members', async (request, reply) => {
    const { groupId } = request.params as { groupId: string }
    await proxyToAiService(request, reply, `/groups/${encodeURIComponent(groupId)}/members`)
  })

  server.post('/publish/groups/:groupId/publish', async (request, reply) => {
    const { groupId } = request.params as { groupId: string }
    await proxyToAiService(request, reply, `/groups/${encodeURIComponent(groupId)}/publish`)
  })

  // ===== 账号池(2026-11-25 新增)=====
  // 统一取号 / 轮换 / 真实登录态体检 / 定点重登。静态路径必须先于 :poolId 注册。
  server.get('/publish/pools', async (request, reply) => {
    await proxyToAiService(request, reply, '/pools')
  })

  server.post('/publish/pools', async (request, reply) => {
    await proxyToAiService(request, reply, '/pools')
  })

  server.post('/publish/pools/bootstrap', async (request, reply) => {
    await proxyToAiService(request, reply, '/pools/bootstrap')
  })

  server.get('/publish/pools/keeper/status', async (request, reply) => {
    await proxyToAiService(request, reply, '/pools/keeper/status')
  })

  server.post('/publish/pools/accounts/:accountId/probe', async (request, reply) => {
    const { accountId } = request.params as { accountId: string }
    await proxyToAiService(request, reply, `/pools/accounts/${encodeURIComponent(accountId)}/probe`)
  })

  server.post('/publish/pools/accounts/:accountId/reauth', async (request, reply) => {
    const { accountId } = request.params as { accountId: string }
    await proxyToAiService(
      request,
      reply,
      `/pools/accounts/${encodeURIComponent(accountId)}/reauth`,
    )
  })

  server.get('/publish/pools/accounts/:accountId/session', async (request, reply) => {
    const { accountId } = request.params as { accountId: string }
    await proxyToAiService(
      request,
      reply,
      `/pools/accounts/${encodeURIComponent(accountId)}/session`,
    )
  })

  server.get('/publish/pools/:poolId', async (request, reply) => {
    const { poolId } = request.params as { poolId: string }
    await proxyToAiService(request, reply, `/pools/${encodeURIComponent(poolId)}`)
  })

  server.patch('/publish/pools/:poolId', async (request, reply) => {
    const { poolId } = request.params as { poolId: string }
    await proxyToAiService(request, reply, `/pools/${encodeURIComponent(poolId)}`)
  })

  server.delete('/publish/pools/:poolId', async (request, reply) => {
    const { poolId } = request.params as { poolId: string }
    await proxyToAiService(request, reply, `/pools/${encodeURIComponent(poolId)}`)
  })

  server.post('/publish/pools/:poolId/members', async (request, reply) => {
    const { poolId } = request.params as { poolId: string }
    await proxyToAiService(request, reply, `/pools/${encodeURIComponent(poolId)}/members`)
  })

  server.delete('/publish/pools/:poolId/members/:accountId', async (request, reply) => {
    const { poolId, accountId } = request.params as { poolId: string; accountId: string }
    await proxyToAiService(
      request,
      reply,
      `/pools/${encodeURIComponent(poolId)}/members/${encodeURIComponent(accountId)}`,
    )
  })

  server.post('/publish/pools/:poolId/probe', async (request, reply) => {
    const { poolId } = request.params as { poolId: string }
    await proxyToAiService(request, reply, `/pools/${encodeURIComponent(poolId)}/probe`)
  })

  server.get('/publish/pools/:poolId/events', async (request, reply) => {
    const { poolId } = request.params as { poolId: string }
    const qs = request.url.split('?')[1] ?? ''
    await proxyToAiService(
      request,
      reply,
      qs
        ? `/pools/${encodeURIComponent(poolId)}/events?${qs}`
        : `/pools/${encodeURIComponent(poolId)}/events`,
    )
  })

  // ===== 批量账号导入/导出/验证/模板(2026-08-01 新增)=====
  // 注意:batch-template 是 GET 静态路由,需在 /accounts/:userId 之前注册(Fastify 自动优先静态)

  server.get('/publish/accounts/batch-template', async (request, reply) => {
    await proxyToAiService(request, reply, '/accounts/batch-template')
  })

  // 健康度 + 风险批量视图:替代前端按账号数扇出的两组轮询(2026-09-23 IP 封禁事故)
  server.get('/publish/accounts/health-summary', async (request, reply) => {
    await proxyToAiService(request, reply, '/accounts/health-summary')
  })

  server.post('/publish/accounts/batch-import', async (request, reply) => {
    await proxyToAiService(request, reply, '/accounts/batch-import')
  })

  server.post('/publish/accounts/batch-export', async (request, reply) => {
    await proxyToAiService(request, reply, '/accounts/batch-export')
  })

  server.post('/publish/accounts/batch-verify', async (request, reply) => {
    await proxyToAiService(request, reply, '/accounts/batch-verify')
  })

  // ===== Cookie 健康度 + 手动保活(2026-08-01 新增)=====

  server.get('/publish/accounts/:accountId/cookie-health', async (request, reply) => {
    const { accountId } = request.params as { accountId: string }
    await proxyToAiService(
      request,
      reply,
      `/accounts/${encodeURIComponent(accountId)}/cookie-health`,
    )
  })

  server.get('/publish/accounts/:accountId/risk', async (request, reply) => {
    const { accountId } = request.params as { accountId: string }
    await proxyToAiService(request, reply, `/accounts/${encodeURIComponent(accountId)}/risk`)
  })

  server.post('/publish/accounts/:accountId/refresh-cookie', async (request, reply) => {
    const { accountId } = request.params as { accountId: string }
    await proxyToAiService(
      request,
      reply,
      `/accounts/${encodeURIComponent(accountId)}/refresh-cookie`,
    )
  })

  server.get('/publish/cookie-refresh/stats', async (request, reply) => {
    await proxyToAiService(request, reply, '/cookie-refresh/stats')
  })

  server.post('/publish/cookie-refresh/trigger', async (request, reply) => {
    await proxyToAiService(request, reply, '/cookie-refresh/trigger')
  })

  // ===== AI 辅助写作(2026-08-01 新增,透传 ai-service /publish/ai/* 端点)=====

  server.post('/publish/ai/titles', async (request, reply) => {
    await proxyToAiService(request, reply, '/ai/titles')
  })

  server.post('/publish/ai/polish', async (request, reply) => {
    await proxyToAiService(request, reply, '/ai/polish')
  })

  server.post('/publish/ai/tags', async (request, reply) => {
    await proxyToAiService(request, reply, '/ai/tags')
  })

  server.post('/publish/ai/summary', async (request, reply) => {
    await proxyToAiService(request, reply, '/ai/summary')
  })

  server.post('/publish/ai/seo', async (request, reply) => {
    await proxyToAiService(request, reply, '/ai/seo')
  })

  server.post('/publish/ai/cover', async (request, reply) => {
    await proxyToAiService(request, reply, '/ai/cover')
  })

  server.post('/publish/ai/analyze-all', async (request, reply) => {
    await proxyToAiService(request, reply, '/ai/analyze-all')
  })

  // ===== 发布监测(2026-09-27 补,代理 ai-service publish.py /monitor/*)=====
  // ai-service 已实现核验(R2)与指标采集(R3)端点,api 代理层此前整块缺失
  // → Web 端打开监测页必 404。overview 带 limit 查询参数,GET 透传 query
  // 写法与 /publish/tasks、/publish/history 同类读接口一致;
  // 鉴权同为插件级 authenticate preHandler(用户态),与 history/stats/running 同等。

  server.get('/publish/monitor/overview', async (request, reply) => {
    const qs = request.url.split('?')[1] ?? ''
    await proxyToAiService(request, reply, qs ? `/monitor/overview?${qs}` : '/monitor/overview')
  })

  server.post('/publish/monitor/verify', async (request, reply) => {
    await proxyToAiService(request, reply, '/monitor/verify')
  })

  server.post('/publish/monitor/refresh-metrics', async (request, reply) => {
    await proxyToAiService(request, reply, '/monitor/refresh-metrics')
  })

  // 2026-11-28:指标汇总与失败自愈(ai-service /monitor/metrics-summary、/monitor/auto-retry)
  server.get('/publish/monitor/metrics-summary', async (request, reply) => {
    const qs = request.url.split('?')[1] ?? ''
    await proxyToAiService(
      request,
      reply,
      qs ? `/monitor/metrics-summary?${qs}` : '/monitor/metrics-summary',
    )
  })

  server.post('/publish/monitor/auto-retry', async (request, reply) => {
    await proxyToAiService(request, reply, '/monitor/auto-retry')
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
