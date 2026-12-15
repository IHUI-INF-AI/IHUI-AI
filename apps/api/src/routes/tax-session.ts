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
  listTaxSessions,
  probeTaxSession,
  putTaxSession,
  readTaxSession,
  toView,
} from '../services/tax-session-vault.js'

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

const taxSessionRoutes: FastifyPluginAsync = async (app) => {
  app.get('/', { preHandler: requireAdmin }, async () => success(await listTaxSessions()))

  app.post('/', { preHandler: requireAdmin }, async (req, reply) => {
    const parsed = putSchema.safeParse(req.body)
    if (!parsed.success) return reply.code(400).send(error(400, '登录参数不完整或格式不正确'))
    const { accountKey, displayName, probeIntervalMinutes, ...creds } = parsed.data
    const saved = await putTaxSession(creds, { accountKey, displayName, probeIntervalMinutes })
    return success(toView(saved.row, saved.creds))
  })

  app.post('/probe', { preHandler: requireAdmin }, async (req, reply) => {
    const parsed = probeSchema.safeParse(req.body ?? {})
    if (!parsed.success) return reply.code(400).send(error(400, '账号标识不合法'))
    const result = await probeTaxSession(parsed.data.accountKey ?? DEFAULT_ACCOUNT_KEY)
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
