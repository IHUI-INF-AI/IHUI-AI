// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 插件登录态管理接口（2026-12-20 立，对标 Magpie `plugin login/logout/use`）。
 *
 * GET  /api/admin/relay/plugin-auth-providers 列出插件 auth hook、登录方法与登录态（不回显凭据）
 * POST /api/admin/relay/plugin-auth/start    开始登录（api 立即完成；oauth 返回待完成的 URL/说明）
 * POST /api/admin/relay/plugin-auth/complete 完成 OAuth 回调（提交 code）
 * POST /api/admin/relay/plugin-auth/logout   退出并删除已存凭据
 * POST /api/admin/relay/plugin-auth/use      同一 provider 多插件时选定服务插件
 * GET  /api/admin/relay/plugin-auth-usage    调用插件 auth.usage，列出已登录 provider 的套餐余量与卡片操作
 * POST /api/admin/relay/plugin-auth/action   运行插件 auth.action（如重置额度/打开充值页）
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { success, error } from '../../utils/response.js'
import { requireAdmin } from '../../plugins/require-permission.js'
import {
  completePluginAuth,
  listPluginAuthProviderModels,
  listPluginAuthProviders,
  listPluginAuthUsage,
  listPluginRuntimeState,
  logoutPluginAuth,
  pluginAuthErrorText,
  refreshPluginAuth,
  runPluginAuthAction,
  runPluginAuthCheckin,
  selectPluginAuthProvider,
  startPluginAuth,
} from '../../services/relay-plugin-auth-service.js'

const startSchema = z.object({
  provider: z.string().trim().min(1).max(120),
  plugin: z.string().trim().min(1).max(160).optional(),
  methodIndex: z.number().int().min(0).max(50).optional(),
  inputs: z.record(z.string(), z.string().max(4000)).optional(),
})
const completeSchema = z.object({
  provider: z.string().trim().min(1).max(120),
  code: z.string().max(8000).optional(),
})
const providerSchema = z.object({ provider: z.string().trim().min(1).max(120) })
const useSchema = z.object({
  provider: z.string().trim().min(1).max(120),
  plugin: z.string().trim().min(1).max(160),
})
const usageQuerySchema = z.object({
  provider: z.string().trim().min(1).max(120).optional(),
})
const actionSchema = z.object({
  provider: z.string().trim().min(1).max(120),
  id: z.string().trim().min(1).max(40),
})

const adminRelayPluginAuthRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  server.get('/admin/relay/plugin-auth-providers', async (_request, reply) => {
    return reply.send(success({ list: await listPluginAuthProviders() }))
  })

  server.post('/admin/relay/plugin-auth/start', async (request, reply) => {
    const parsed = startSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const result = await startPluginAuth(parsed.data)
      return reply.send(success(result))
    } catch (e) {
      return reply.status(400).send(error(400, pluginAuthErrorText(e)))
    }
  })

  server.get('/admin/relay/plugin-auth-usage', async (request, reply) => {
    const parsed = usageQuerySchema.safeParse(request.query ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const list = await listPluginAuthUsage({}, parsed.data.provider)
      return reply.send(success({ list }))
    } catch (e) {
      request.log.warn({ err: e }, '[admin/relay/plugin-auth-usage] 读取插件用量失败')
      return reply.status(400).send(error(400, pluginAuthErrorText(e)))
    }
  })

  server.get('/admin/relay/plugin-auth-models', async (request, reply) => {
    const parsed = usageQuerySchema.safeParse(request.query ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const list = await listPluginAuthProviderModels({}, parsed.data.provider)
      return reply.send(success({ list }))
    } catch (e) {
      request.log.warn({ err: e }, '[admin/relay/plugin-auth-models] 读取插件模型失败')
      return reply.status(400).send(error(400, pluginAuthErrorText(e)))
    }
  })

  server.get('/admin/relay/plugin-runtime-state', async (_request, reply) => {
    return reply.send(success({ list: listPluginRuntimeState() }))
  })

  server.post('/admin/relay/plugin-auth/refresh', async (request, reply) => {
    const parsed = providerSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const result = await refreshPluginAuth(parsed.data.provider)
      return reply.send(success(result))
    } catch (e) {
      return reply.status(400).send(error(400, pluginAuthErrorText(e)))
    }
  })

  server.post('/admin/relay/plugin-auth/checkin', async (request, reply) => {
    const parsed = providerSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const result = await runPluginAuthCheckin(parsed.data.provider)
      return reply.send(success(result))
    } catch (e) {
      return reply.status(400).send(error(400, pluginAuthErrorText(e)))
    }
  })

  server.post('/admin/relay/plugin-auth/action', async (request, reply) => {
    const parsed = actionSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const result = await runPluginAuthAction(parsed.data)
      return reply.send(success(result))
    } catch (e) {
      return reply.status(400).send(error(400, pluginAuthErrorText(e)))
    }
  })

  server.post('/admin/relay/plugin-auth/complete', async (request, reply) => {
    const parsed = completeSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const result = await completePluginAuth(parsed.data.provider, parsed.data.code ?? '')
      return reply.send(success(result))
    } catch (e) {
      return reply.status(400).send(error(400, pluginAuthErrorText(e)))
    }
  })

  server.post('/admin/relay/plugin-auth/logout', async (request, reply) => {
    const parsed = providerSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const removed = logoutPluginAuth(parsed.data.provider)
    return reply.send(success({ provider: parsed.data.provider, removed }))
  })

  server.post('/admin/relay/plugin-auth/use', async (request, reply) => {
    const parsed = useSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      await selectPluginAuthProvider(parsed.data.provider, parsed.data.plugin)
      return reply.send(success({ provider: parsed.data.provider, plugin: parsed.data.plugin }))
    } catch (e) {
      return reply.status(400).send(error(400, pluginAuthErrorText(e)))
    }
  })
}

export default adminRelayPluginAuthRoutes
