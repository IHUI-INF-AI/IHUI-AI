// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​​​‌‍‍‌‌​‌‌​‌‍‍​‌​​​​​‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌‌​‌‌​​​‌​‌‌‌​‌‍‍‌​‌​‌​​‌‍‍​‌​‌​‌‌​​‍‍​‌​‌‌​​‌‍‍‌​‌‌‌​‌‌‌‍‌‌‌​‌‌​‌‌‍‌​‌‌​‌‌‌‍‍​‌​‌‌​​‌‌‍‍​‌​‌‌​‌​​‍‍​‌‌‌​‌‌​‍‍​‌‌‌​​​​‍‍‌​‌​‌​‌‌​‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​‌​‌‌​‍‍​‌‌​​​‌‌‍‍​‌​‌‌​‌‌​‍‍​‌‌​​‌‌​​‍‍​‌‌​​​​‌‍‍​‌‌​‌‌‌​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​‌​‌‌​‍‍​‌‌​​​‌‌‍‍​‌​‌‌​‌‌​‍‍​‌‌​​‌‌​​‍‍​‌‌​​​​‌‍‍​‌‌​‌‌‌​‍‍‌​‌‌​‌‌‌‍⁠

/**
 * 应用上架平台（店铺）会话号池路由（2026-12-26 立）。
 *
 * - 桌面端 / 设备凭证：`POST /push` 回写登录快照、`POST /pull` 拉取托管快照补种；
 * - 管理端：`GET /` 查看各平台保活状态摘要（永不含 Cookie 值）、`POST /probe` 手动立即探活；
 * - 所有响应除 `/pull` 外都只返回计数/状态，不返回任何明文会话凭据。
 */
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'

import { isJwtSystemAdmin, requireAuth } from '../plugins/require-permission.js'
import { isTaxDesktopDeviceRequest } from '../utils/tax-desktop-device-token.js'
import { success, error } from '../utils/response.js'
import {
  exportStoreSessionSnapshot,
  listStoreSessionSummaries,
  probeStoreSessionNow,
  saveStoreSessionSnapshot,
} from '../services/store-session-vault.js'

const cookieSchema = z.object({
  name: z.string().min(1).max(120),
  value: z.string().max(20_000),
  domain: z.string().max(200).optional(),
  path: z.string().max(200).optional(),
  httpOnly: z.boolean().optional(),
  secure: z.boolean().optional(),
  expires: z.number().positive().optional(),
  sameSite: z.string().max(20).optional(),
  session: z.boolean().optional(),
  hostOnly: z.boolean().optional(),
})

const keepaliveRequestSchema = z.object({
  method: z.string().max(10).optional(),
  url: z.string().max(2000).optional(),
  headers: z.unknown().optional(),
})

const pushSchema = z.object({
  providerCode: z.string().min(1).max(64),
  cookies: z.array(cookieSchema).max(500),
  localStorage: z.record(z.string().max(200), z.string().max(20_000)).optional(),
  sessionStorage: z.record(z.string().max(200), z.string().max(20_000)).optional(),
  keepaliveRequest: keepaliveRequestSchema.optional(),
  savedAt: z.union([z.number(), z.string().max(64)]).optional(),
  savedAtEpoch: z.number().int().optional(),
})

const providerSchema = z.object({ providerCode: z.string().min(1).max(64) })

async function requireStorePoolCaller(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  if (isTaxDesktopDeviceRequest(request)) return
  await requireAuth(request, reply)
  if (!isJwtSystemAdmin(request)) {
    return reply.code(403).send(error(403, '仅管理员可管理店铺会话号池'))
  }
}

// 桌面端回写/拉取登录快照走设备凭证，不持有管理员 JWT；server.ts 对 /api/admin/*
// 默认注入 network.allowExternal:false，公网设备请求会在鉴权前被网络分段 403。
// 这两条只服务已鉴权桌面端（设备凭证或管理员），故显式放行公网并保持其余 admin 面不变。
const STORE_DESKTOP_NETWORK = { network: { allowExternal: true } }

const storeSessionRoutes: FastifyPluginAsync = async (app) => {
  app.get('/', { preHandler: requireStorePoolCaller }, async () => {
    return success(await listStoreSessionSummaries())
  })

  app.post('/push', { preHandler: requireStorePoolCaller, config: STORE_DESKTOP_NETWORK }, async (req, reply) => {
    const parsed = pushSchema.safeParse(req.body ?? {})
    if (!parsed.success) return reply.code(400).send(error(400, '店铺会话快照格式不正确'))
    reply.header('Cache-Control', 'no-store')
    const data = parsed.data
    const saved = await saveStoreSessionSnapshot(data.providerCode, {
      cookies: data.cookies,
      localStorage: data.localStorage,
      sessionStorage: data.sessionStorage,
      keepaliveRequest: data.keepaliveRequest,
      savedAt: data.savedAt ?? data.savedAtEpoch,
    })
    if (!saved.ok) return reply.code(409).send(error(409, saved.reason))
    return success(saved.summary)
  })

  app.post('/pull', { preHandler: requireStorePoolCaller, config: STORE_DESKTOP_NETWORK }, async (req, reply) => {
    const parsed = providerSchema.safeParse(req.body ?? {})
    if (!parsed.success) return reply.code(400).send(error(400, '平台标识不合法'))
    reply.header('Cache-Control', 'no-store')
    // 拉取结果是给已鉴权桌面端补种用的 Cookie 快照，必须跳过全局响应脱敏
    req.skipResponseSanitization = true
    const exported = await exportStoreSessionSnapshot(parsed.data.providerCode)
    if (!exported) return reply.code(404).send(error(404, '该平台尚未托管会话快照'))
    return success(exported)
  })

  app.post('/probe', { preHandler: requireStorePoolCaller }, async (req, reply) => {
    const parsed = providerSchema.safeParse(req.body ?? {})
    if (!parsed.success) return reply.code(400).send(error(400, '平台标识不合法'))
    const probed = await probeStoreSessionNow(parsed.data.providerCode)
    if (!probed.ok) return reply.code(400).send(error(400, probed.reason ?? '探活失败'))
    const result = probed.result
    return success({
      ok: true,
      summary: probed.summary,
      result: result
        ? {
            state: result.state,
            status: result.status,
            url: result.url,
            host: result.host,
            message: result.message,
            cookiesChanged: result.cookiesChanged,
          }
        : undefined,
    })
  })
}

export default storeSessionRoutes
