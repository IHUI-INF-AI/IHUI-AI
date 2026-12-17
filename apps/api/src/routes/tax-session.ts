// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 税局会话号池路由（2026-12-15）。
 *
 * 只给管理员用：托管吉林省电子税务局的登录参数与会话凭据，
 * 查询当前会话是否有效，必要时手动触发一次探针。
 *
 * 安全口径：
 *   - 响应体永不含明文密码、明文 token、明文 Cookie；
 *   - 只能通过 POST 写入，写入即覆盖（不保留历史副本，避免凭据副本堆积）；
 *   - 全部端点 requireAdmin。
 */

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'

import { requireAdmin } from '../plugins/require-permission.js'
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

const taxSessionRoutes: FastifyPluginAsync = async (app) => {
  app.get('/', { preHandler: requireAdmin }, async () => success(await listTaxSessions()))

  /** 浏览器通道是否可用（脚本与解释器在位），供后台按需点亮「真确认」按钮。 */
  app.get('/browser-channel', { preHandler: requireAdmin }, async () =>
    success({ available: browserChannelAvailable() }),
  )

  /**
   * 从桌面端内置浏览器同步会话（只读它的 Cookie 库，不起任何浏览器进程）。
   */
  app.post('/sync-builtin', { preHandler: requireAdmin }, async (req, reply) => {
    const parsed = probeSchema.safeParse(req.body ?? {})
    if (!parsed.success) return reply.code(400).send(error(400, '账号标识不合法'))
    const result = await importFromBuiltinBrowser(parsed.data.accountKey ?? DEFAULT_ACCOUNT_KEY)
    return success(result)
  })

  app.post('/', { preHandler: requireAdmin }, async (req, reply) => {
    const parsed = putSchema.safeParse(req.body)
    if (!parsed.success) return reply.code(400).send(error(400, '登录参数不完整或格式不正确'))
    const { accountKey, displayName, probeIntervalMinutes, ...creds } = parsed.data
    const saved = await putTaxSession(creds, { accountKey, displayName, probeIntervalMinutes })
    // putTaxSession 的 row 在类型上是 undefined 可能（update/insert 的 returning()[0]），
    // 走到这里意味着写库成功却没读回记录；把 undefined 喂给 toView 会在运行期炸，
    // 所以显式判空并回 500，让异常留在它该出现的地方。
    if (!saved.row) return reply.code(500).send(error(500, '税局会话写入后未能读回记录'))
    return success(toView(saved.row, saved.creds))
  })

  app.post('/probe', { preHandler: requireAdmin }, async (req, reply) => {
    const parsed = probeSchema.safeParse(req.body ?? {})
    if (!parsed.success) return reply.code(400).send(error(400, '账号标识不合法'))
    const result = await probeTaxSession(parsed.data.accountKey ?? DEFAULT_ACCOUNT_KEY)
    return success(result)
  })

  /**
   * 桌面端内置浏览器启动时拉取已托管会话快照（仅管理员本人；不含账号密码，禁缓存）。
   */
  app.post('/pull', { preHandler: requireAdmin }, async (req, reply) => {
    const parsed = probeSchema.safeParse(req.body ?? {})
    if (!parsed.success) return reply.code(400).send(error(400, '账号标识不合法'))
    reply.header('Cache-Control', 'no-store')
    return success(await exportTaxSessionForDesktop(parsed.data.accountKey ?? DEFAULT_ACCOUNT_KEY))
  })

  /**
   * 桌面端内置浏览器登录成功/保活后回写号池快照（Cookie + localStorage）。
   * 仅管理员本人可写；缺 `xwcj_tpass_token` 的快照直接拒绝，防止登录页覆盖有效会话。
   */
  app.post('/push', { preHandler: requireAdmin }, async (req, reply) => {
    const parsed = pushSchema.safeParse(req.body ?? {})
    if (!parsed.success) return reply.code(400).send(error(400, '税局会话快照格式不正确'))
    reply.header('Cache-Control', 'no-store')
    const result = await pushTaxSessionSnapshot(
      parsed.data,
      parsed.data.accountKey ?? DEFAULT_ACCOUNT_KEY,
    )
    if (!result.ok) return reply.code(409).send(error(409, result.reason || '税局会话快照未写入'))
    return success(result)
  })

  app.get('/:accountKey', { preHandler: requireAdmin }, async (req, reply) => {
    const { accountKey } = req.params as { accountKey: string }
    const { row, creds } = await readTaxSession(accountKey)
    if (!row) return reply.code(404).send(error(404, '未托管该账号的税局会话'))
    return success(toView(row, creds))
  })
}

export default taxSessionRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
