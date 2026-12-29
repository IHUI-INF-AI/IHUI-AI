// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie 供应商搜索开关（浏览器管理员版，2026-12-23 第 339 批）。
 *
 * 浏览器后台走 JWT 管理员鉴权；供应商状态与搜索开关读写复用既有
 * `relay-magpie-admin-providers.ts`，不新建存储。列表只返回后台开关需要的脱敏字段。
 *
 *  - GET  /api/admin/relay/magpie-providers        供应商列表（含自带搜索开关）
 *  - POST /api/admin/relay/magpie-providers/:id/search  设置单个供应商自带搜索开关
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { requireAdmin } from '../../plugins/require-permission.js'
import { success, error } from '../../utils/response.js'
import { MagpieAdminError } from '../../services/relay-magpie-admin-auth.js'
import {
  handleMagpieProviderAction,
  listMagpieProvidersState,
} from '../../services/relay-magpie-admin-providers.js'

export interface AdminProviderSearchView {
  id: string
  name: string
  icon: string
  preset: string
  host: string
  off: boolean
  search: boolean
  modelCount: number
}

export function providerSearchView(
  provider: Awaited<ReturnType<typeof listMagpieProvidersState>>['providers'][number],
): AdminProviderSearchView {
  return {
    id: provider.id,
    name: provider.name,
    icon: provider.icon,
    preset: provider.preset,
    host: provider.host,
    off: provider.off,
    search: provider.search,
    modelCount: provider.models.length,
  }
}

const searchBodySchema = z
  .object({
    search: z.boolean().optional(),
  })
  .strict()

const adminRelayMagpieProvidersRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)
  server.addHook('onRequest', async (_request, reply) => {
    reply.header('cache-control', 'no-store')
  })

  server.get('/relay/magpie-providers', async (request, reply) => {
    try {
      const state = await listMagpieProvidersState()
      return reply.send(success({ providers: state.providers.map(providerSearchView) }))
    } catch (e) {
      if (e instanceof MagpieAdminError) {
        return reply.status(e.statusCode).send(error(e.statusCode, e.message, e.code))
      }
      request.log.error(e)
      return reply.status(500).send(error(500, '列出供应商失败'))
    }
  })

  server.post('/relay/magpie-providers/:id/search', async (request, reply) => {
    const id = String((request.params as { id?: string }).id ?? '').trim()
    if (!id) return reply.status(400).send(error(400, '缺少供应商 id'))
    const parsed = searchBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const state = (await handleMagpieProviderAction('search', {
        id,
        ...(parsed.data.search === undefined ? {} : { search: parsed.data.search }),
      })) as { providers: Array<Parameters<typeof providerSearchView>[0]> }
      const updated = state.providers.find((item) => item.id === id)
      return reply.send(
        success({
          provider: updated ? providerSearchView(updated) : null,
          providers: state.providers.map(providerSearchView),
        }),
      )
    } catch (e) {
      if (e instanceof MagpieAdminError) {
        return reply.status(e.statusCode).send(error(e.statusCode, e.message, e.code))
      }
      request.log.error(e)
      return reply.status(500).send(error(500, '保存供应商搜索开关失败'))
    }
  })
}

export default adminRelayMagpieProvidersRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
