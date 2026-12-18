// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 税局会话号池路由（2026-12-15；2026-12-17 起按登录用户隔离，全平台共用）。
 *
 * 托管吉林省电子税务局的登录参数与会话凭据，查询当前会话是否有效，必要时手动触发一次探针。
 *
 * 归属口径（平台共用功能、数据各自独立）：
 *   - 管理员：维持原语义，可按请求指定的账号键管理任意会话（缺省 admin）；
 *   - 普通登录用户：会话归属键一律由服务端按登录身份派生（`user:<userId>`），
 *     请求体里的 accountKey 一律忽略 —— 桌面端内置浏览器固定回写 "admin"，
 *     忽略后自然落到本人名下，客户端无需改动；查看他人会话直接 403。
 *
 * 安全口径：
 *   - 响应体永不含明文密码、明文 token、明文 Cookie；
 *   - 只能通过 POST 写入，写入即覆盖（不保留历史副本，避免凭据副本堆积）。
 */

import { timingSafeEqual } from 'node:crypto'

import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'

import { isSystemAdmin, requireAdmin, requireAuth } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import {
  DEFAULT_ACCOUNT_KEY,
  exportTaxSessionForDesktop,
  listTaxSessions,
  probeTaxSession,
  pushTaxSessionSnapshot,
  putTaxSession,
  readTaxSession,
  toView,
} from '../services/tax-session-vault.js'
import {
  browserChannelAvailable,
  importFromBuiltinBrowser,
} from '../services/tax-session-browser.js'

const cookieSchema = z.object({
  name: z.string().min(1).max(120),
  value: z.string().max(4000),
  domain: z.string().max(200).optional(),
  path: z.string().max(200).optional(),
  httpOnly: z.boolean().optional(),
  secure: z.boolean().optional(),
})

const putSchema = z.object({
  accountKey: z.string().min(1).max(64).optional(),
  displayName: z.string().max(100).optional(),
  probeIntervalMinutes: z.number().int().min(1).max(1440).optional(),
  loginName: z.string().min(1).max(100),
  password: z.string().min(1).max(200),
  nsrsbh: z.string().min(1).max(40),
  djxh: z.string().max(40).optional(),
  companyName: z.string().max(200).optional(),
  loginPerson: z.string().max(50).optional(),
  identityType: z.string().max(40).optional(),
  bureauName: z.string().max(120).optional(),
  token: z.string().max(600).optional(),
  cookies: z.array(cookieSchema).max(200).optional(),
  note: z.string().max(500).optional(),
})

const probeSchema = z.object({ accountKey: z.string().min(1).max(64).optional() })

const pushSchema = z.object({
  accountKey: z.string().min(1).max(64).optional(),
  cookies: z.array(cookieSchema).max(200),
  localStorage: z.record(z.string().max(200), z.string().max(20_000)).optional(),
  savedAt: z.string().max(64).optional(),
  savedAtEpoch: z.number().int().optional(),
})

/** 普通登录用户的会话归属键：由服务端按登录身份派生，不信任请求体。 */
export function selfTaxAccountKey(userId: string): string {
  return `user:${userId}`
}

function isAdminCaller(request: FastifyRequest): boolean {
  return isSystemAdmin(request, { includeInternalChannel: false })
}

/**
 * 桌面端税局会话设备凭证（只允许调用 /pull 与 /push，不能当普通登录票访问任何其它接口）。
 *
 * 桌面端原本用主窗的 IHUI 登录票 `auth_token` 才能从号池拉税局会话，但用户不一定登录
 * 智汇AI 主窗，导致本地税局登录态丢失后无法自动从号池恢复。这里给桌面端一个独立的
 * 设备级凭据（环境变量 `IHUI_DESKTOP_AGENT_TOKEN` 注入），服务端只在号池 pull/push
 * 两条路由上接受它，固定作用域为管理员 `admin` 号池，不授予任何其它接口权限。
 *
 * 配置缺失或过短（<32 字符）一律视为关闭，避免弱口令被用来读取号池会话快照。
 */
export function isTaxDesktopDeviceRequest(
  request: Pick<FastifyRequest, 'headers'>,
): boolean {
  const configured = (process.env.TAX_DESKTOP_POOL_TOKEN || '').trim()
  if (configured.length < 32) return false
  const header = request.headers.authorization
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return false
  const presented = header.slice('Bearer '.length).trim()
  if (!presented) return false
  const a = Buffer.from(presented, 'utf8')
  const b = Buffer.from(configured, 'utf8')
  return a.length === b.length && timingSafeEqual(a, b)
}

/** 号池 pull/push 双通道鉴权：税局会话设备凭证优先，否则维持原登录鉴权。 */
async function requireTaxPoolCaller(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  if (isTaxDesktopDeviceRequest(request)) return
  await requireAuth(request, reply)
}

/** 调用者本人名下的会话归属键（须在 requireAuth 之后调用，此时 userId 必存在）。 */
function callerSelfKey(request: FastifyRequest): string {
  return selfTaxAccountKey(request.userId ?? '')
}

/**
 * 会话归属键解析（纯函数，供单测钉口径）：
 * - 管理员：维持原语义（按请求指定的账号键，缺省 admin），可管理任意会话；
 * - 普通用户：一律本人键 `user:<userId>`，请求里传的 accountKey 直接忽略，
 *   避免自报他人账号越权读写（桌面端固定回写 "admin" 也因此不会串号）。
 */
export function resolveTaxSessionKey(input: {
  admin: boolean
  userId?: string | undefined
  requested?: string | undefined
}): string {
  if (input.admin) return input.requested ?? DEFAULT_ACCOUNT_KEY
  return selfTaxAccountKey(input.userId ?? '')
}

/**
 * 本次请求实际生效的会话归属键（须在 requireAuth 之后调用，此时 userId 必存在）。
 */
function resolveSessionKey(request: FastifyRequest, requested?: string): string {
  return resolveTaxSessionKey({
    admin: isAdminCaller(request),
    userId: request.userId,
    requested,
  })
}

const taxSessionRoutes: FastifyPluginAsync = async (app) => {
  // 管理员看全量号池；普通用户只返回自己名下那一份（未托管时为空列表）
  app.get('/', { preHandler: requireAuth }, async (request) => {
    if (isAdminCaller(request)) return success(await listTaxSessions())
    const { row, creds } = await readTaxSession(callerSelfKey(request))
    return success(row ? [toView(row, creds)] : [])
  })

  /** 浏览器通道是否可用（脚本与解释器在位），供后台按需点亮「真确认」按钮。仅管理员。 */
  app.get('/browser-channel', { preHandler: requireAdmin }, async () =>
    success({ available: browserChannelAvailable() }),
  )

  /**
   * 从桌面端内置浏览器同步会话（只读本机 Cookie 库，不起任何浏览器进程）。仅管理员。
   */
  app.post('/sync-builtin', { preHandler: requireAdmin }, async (req, reply) => {
    const parsed = probeSchema.safeParse(req.body ?? {})
    if (!parsed.success) return reply.code(400).send(error(400, '账号标识不合法'))
    const result = await importFromBuiltinBrowser(parsed.data.accountKey ?? DEFAULT_ACCOUNT_KEY)
    return success(result)
  })

  app.post('/', { preHandler: requireAuth }, async (req, reply) => {
    const parsed = putSchema.safeParse(req.body)
    if (!parsed.success) return reply.code(400).send(error(400, '登录参数不完整或格式不正确'))
    const { accountKey, displayName, probeIntervalMinutes, ...creds } = parsed.data
    const saved = await putTaxSession(creds, {
      accountKey: resolveSessionKey(req, accountKey),
      displayName,
      probeIntervalMinutes,
    })
    // putTaxSession 的 row 在类型上是 undefined 可能（update/insert 的 returning()[0]），
    // 走到这里意味着写库成功却没读回记录；把 undefined 喂给 toView 会在运行期炸，
    // 所以显式判空并回 500，让异常留在它该出现的地方。
    if (!saved.row) return reply.code(500).send(error(500, '税局会话写入后未能读回记录'))
    return success(toView(saved.row, saved.creds))
  })

  app.post('/probe', { preHandler: requireAuth }, async (req, reply) => {
    const parsed = probeSchema.safeParse(req.body ?? {})
    if (!parsed.success) return reply.code(400).send(error(400, '账号标识不合法'))
    const result = await probeTaxSession(resolveSessionKey(req, parsed.data.accountKey))
    return success(result)
  })

  /**
   * 桌面端内置浏览器启动时拉取已托管会话快照（普通用户只能拉自己那份；管理员可按 accountKey 拉任意一份；
   * 不含账号密码，禁缓存）。
   */
  app.post('/pull', { preHandler: requireTaxPoolCaller }, async (req, reply) => {
    const parsed = probeSchema.safeParse(req.body ?? {})
    if (!parsed.success) return reply.code(400).send(error(400, '账号标识不合法'))
    reply.header('Cache-Control', 'no-store')
    // 设备凭证只能操作管理员号池，忽略请求体里的 accountKey，避免借设备票探测/读取其它账号。
    const key = isTaxDesktopDeviceRequest(req)
      ? DEFAULT_ACCOUNT_KEY
      : resolveSessionKey(req, parsed.data.accountKey)
    return success(await exportTaxSessionForDesktop(key))
  })

  /**
   * 桌面端内置浏览器登录成功/保活后回写会话快照（Cookie + localStorage）。
   * 普通用户落到本人名下（首次登录自动建档）；缺 `xwcj_tpass_token` 的快照直接拒绝，防止登录页覆盖有效会话。
   */
  app.post('/push', { preHandler: requireTaxPoolCaller }, async (req, reply) => {
    const parsed = pushSchema.safeParse(req.body ?? {})
    if (!parsed.success) return reply.code(400).send(error(400, '税局会话快照格式不正确'))
    reply.header('Cache-Control', 'no-store')
    const deviceCaller = isTaxDesktopDeviceRequest(req)
    const admin = isAdminCaller(req) || deviceCaller
    const key = deviceCaller
      ? DEFAULT_ACCOUNT_KEY
      : resolveSessionKey(req, parsed.data.accountKey)
    const result = await pushTaxSessionSnapshot(
      parsed.data,
      key,
      { createIfMissing: !admin },
    )
    if (!result.ok) return reply.code(409).send(error(409, result.reason || '税局会话快照未写入'))
    return success(result)
  })

  // 查看单个会话：普通用户只能看自己名下那一份，查他人直接 403
  app.get('/:accountKey', { preHandler: requireAuth }, async (req, reply) => {
    const { accountKey } = req.params as { accountKey: string }
    if (!isAdminCaller(req) && accountKey !== callerSelfKey(req)) {
      return reply.code(403).send(error(403, '只能查看自己的税局会话'))
    }
    const { row, creds } = await readTaxSession(accountKey)
    if (!row) return reply.code(404).send(error(404, '未托管该账号的税局会话'))
    return success(toView(row, creds))
  })
}

export default taxSessionRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
