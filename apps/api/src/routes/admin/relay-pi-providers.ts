// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * pi 包 Provider 运行时管理接口（2026-12-20 立，对标 Magpie pi package 插件）。
 *
 * GET  /api/admin/relay/pi-providers                      Provider 与模型列表（不回显 Key）
 * POST /api/admin/relay/pi-providers/refresh              重新扫描并加载 pi 包
 * POST /api/admin/relay/pi-providers/:id/models/refresh   调 refreshModels / getModels 刷新模型
 * POST /api/admin/relay/pi-providers/:id/login/start      开始登录（返回问题或授权链接）
 * GET  /api/admin/relay/pi-providers/:id/login/status     查询登录进度
 * POST /api/admin/relay/pi-providers/:id/login/answer     回答登录问题
 * POST /api/admin/relay/pi-providers/:id/logout           退出登录
 * POST /api/admin/relay/pi-providers/:id/test             最小请求测试连通性
 */
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { success, error } from '../../utils/response.js'
import { requireAdmin } from '../../plugins/require-permission.js'
import {
  clearPiPluginCache,
  completePiLogin,
  getPiLoginStatus,
  listPiProviders,
  logoutPiProvider,
  refreshPiProviderModels,
  startPiLogin,
  testPiProvider,
} from '../../services/relay-pi-plugin-service.js'

const answerSchema = z.object({ value: z.string().max(4096) })
const testSchema = z.object({
  model: z.string().max(200).optional(),
  prompt: z.string().max(2000).optional(),
})

function providerIdOf(request: FastifyRequest): string {
  const params = request.params
  if (params && typeof params === 'object' && 'id' in params) {
    const id = (params as { id?: unknown }).id
    if (typeof id === 'string' && id.trim()) return id.trim()
  }
  return ''
}

function failureMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

const adminRelayPiProvidersRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  server.get('/admin/relay/pi-providers', async (_request, reply) => {
    return reply.send(success(await listPiProviders()))
  })

  server.post('/admin/relay/pi-providers/refresh', async (_request, reply) => {
    clearPiPluginCache()
    return reply.send(success(await listPiProviders({ reload: true })))
  })

  server.post('/admin/relay/pi-providers/:id/models/refresh', async (request, reply) => {
    const id = providerIdOf(request)
    if (!id) return reply.status(400).send(error(400, '缺少 Provider 标识'))
    try {
      const models = await refreshPiProviderModels(id)
      return reply.send(success({ id, models }))
    } catch (e) {
      return reply.status(400).send(error(400, failureMessage(e)))
    }
  })

  server.post('/admin/relay/pi-providers/:id/login/start', async (request, reply) => {
    const id = providerIdOf(request)
    if (!id) return reply.status(400).send(error(400, '缺少 Provider 标识'))
    try {
      return reply.send(success(await startPiLogin(id)))
    } catch (e) {
      return reply.status(400).send(error(400, failureMessage(e)))
    }
  })

  server.get('/admin/relay/pi-providers/:id/login/status', async (request, reply) => {
    const id = providerIdOf(request)
    if (!id) return reply.status(400).send(error(400, '缺少 Provider 标识'))
    return reply.send(success({ snapshot: getPiLoginStatus(id) }))
  })

  server.post('/admin/relay/pi-providers/:id/login/answer', async (request, reply) => {
    const id = providerIdOf(request)
    if (!id) return reply.status(400).send(error(400, '缺少 Provider 标识'))
    const parsed = answerSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      return reply.send(success(await completePiLogin(id, parsed.data.value)))
    } catch (e) {
      return reply.status(400).send(error(400, failureMessage(e)))
    }
  })

  server.post('/admin/relay/pi-providers/:id/logout', async (request, reply) => {
    const id = providerIdOf(request)
    if (!id) return reply.status(400).send(error(400, '缺少 Provider 标识'))
    return reply.send(success(await logoutPiProvider(id)))
  })

  server.post('/admin/relay/pi-providers/:id/test', async (request, reply) => {
    const id = providerIdOf(request)
    if (!id) return reply.status(400).send(error(400, '缺少 Provider 标识'))
    const parsed = testSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      return reply.send(success(await testPiProvider(id, parsed.data)))
    } catch (e) {
      return reply.status(400).send(error(400, failureMessage(e)))
    }
  })
}

export default adminRelayPiProvidersRoutes