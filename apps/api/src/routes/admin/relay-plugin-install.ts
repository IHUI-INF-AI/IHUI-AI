// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 插件安装管理接口（2026-12-20 立，对标 Magpie 插件市场安装 / 卸载）。
 *
 * GET  /api/admin/relay/plugin-market/installed  已安装插件列表
 * POST /api/admin/relay/plugin-market/install    { spec: "github:owner/repo" | "npm:pkg" }
 * POST /api/admin/relay/plugin-market/uninstall  { name }
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { success, error } from '../../utils/response.js'
import { requireAdmin } from '../../plugins/require-permission.js'
import {
  installPluginFromSpec,
  listInstalledPlugins,
  setPluginEnabled,
  setPluginOptions,
  uninstallPlugin,
  updatePlugins,
} from '../../services/relay-plugin-install-service.js'

const installSchema = z.object({
  spec: z.string().trim().min(3).max(200),
})

const uninstallSchema = z.object({
  name: z.string().trim().min(1).max(200),
})

const toggleSchema = z.object({
  name: z.string().trim().min(1).max(200),
  enabled: z.boolean(),
})

const updateSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
})

const optionsSchema = z.object({
  name: z.string().trim().min(1).max(200),
  options: z.record(z.string(), z.unknown()),
})

const adminRelayPluginInstallRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  server.get('/admin/relay/plugin-market/installed', async (_request, reply) => {
    return reply.send(success({ items: await listInstalledPlugins() }))
  })

  server.post('/admin/relay/plugin-market/install', async (request, reply) => {
    const parsed = installSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const installed = await installPluginFromSpec(parsed.data.spec)
      return reply.send(success({ installed, items: await listInstalledPlugins() }))
    } catch (e) {
      return reply.status(400).send(error(400, e instanceof Error ? e.message : '插件安装失败'))
    }
  })

  server.post('/admin/relay/plugin-market/uninstall', async (request, reply) => {
    const parsed = uninstallSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const result = await uninstallPlugin(parsed.data.name)
    return reply.send(success({ ...result, items: await listInstalledPlugins() }))
  })

  server.post('/admin/relay/plugin-market/toggle', async (request, reply) => {
    const parsed = toggleSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const toggled = await setPluginEnabled(parsed.data.name, parsed.data.enabled)
      return reply.send(success({ ...toggled, items: await listInstalledPlugins() }))
    } catch (e) {
      return reply.status(400).send(error(400, e instanceof Error ? e.message : '插件启停失败'))
    }
  })

  server.post('/admin/relay/plugin-market/update', async (request, reply) => {
    const parsed = updateSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const updated = await updatePlugins(parsed.data.name)
      return reply.send(success({ ...updated, items: await listInstalledPlugins() }))
    } catch (e) {
      return reply.status(400).send(error(400, e instanceof Error ? e.message : '插件更新失败'))
    }
  })

  server.post('/admin/relay/plugin-market/options', async (request, reply) => {
    const parsed = optionsSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const saved = await setPluginOptions(parsed.data.name, parsed.data.options)
      return reply.send(success({ ...saved, items: await listInstalledPlugins() }))
    } catch (e) {
      return reply.status(400).send(error(400, e instanceof Error ? e.message : '插件配置保存失败'))
    }
  })
}

export default adminRelayPluginInstallRoutes