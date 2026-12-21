// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​‌‍‍​‌​​‌​​​‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌‌‍‍‍‌‌‌​​‍​‌‌‌​​​‍‌‌​‌‌‌​‍‌‍‌​‌‌​‍‌‍​‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌‌‍‌​‌‌‌​‌‍‌​⁠

/**
 * Magpie 导入链接管理接口（2026-12-21，第 159 批）。
 *
 *  - GET  /api/admin/relay/import/presets  预设列表
 *  - POST /api/admin/relay/import/preview  解析链接并返回预览（不回显明文 key，不写库）
 *  - POST /api/admin/relay/import/commit   用户确认后添加 provider（写配置/模型/Key 池）
 *
 * 全部 requireAdmin，响应 Cache-Control: no-store。
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { requireAdmin } from '../../plugins/require-permission.js'
import { success, error } from '../../utils/response.js'
import {
  RelayImportError,
  buildImportLinkRequest,
  commitImportLinkRequest,
  listImportPresetsRequest,
  listImportedProviders,
  previewImportLinkRequest,
  queryImportBalanceRequest,
} from '../../services/relay-import-service.js'

const linkBodySchema = z.object({
  link: z.string().min(1, 'link 不能为空').max(16384, 'link 过长'),
  key: z.string().max(4096, 'key 过长').optional(),
})

const commitBodySchema = linkBodySchema.extend({
  confirm: z.boolean().optional(),
})

const buildLinkBodySchema = z.object({
  params: z.record(z.string(), z.union([z.string(), z.array(z.string())])),
  scheme: z.enum(['magpie', 'https']).optional(),
  base: z.string().max(2048, 'base 过长').optional(),
})

const balanceBodySchema = z.object({
  code: z.string().trim().min(1, 'code 不能为空').max(128, 'code 过长'),
})

const adminRelayImportRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)
  server.addHook('onRequest', async (_request, reply) => {
    reply.header('cache-control', 'no-store')
  })

  server.get('/relay/import/presets', async (request, reply) => {
    try {
      const presets = await listImportPresetsRequest()
      return reply.send(success({ presets }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '列出导入预设失败'))
    }
  })

  server.post('/relay/import/balance', async (request, reply) => {
    const parsed = balanceBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const result = await queryImportBalanceRequest(parsed.data)
      return reply.send(success(result))
    } catch (e) {
      if (e instanceof RelayImportError) {
        return reply.status(e.statusCode).send(error(e.statusCode, e.message))
      }
      request.log.error(e)
      return reply.status(500).send(error(500, '查询余额失败'))
    }
  })

  server.get('/relay/import/providers', async (request, reply) => {
    try {
      const providers = await listImportedProviders()
      return reply.send(success({ providers }))
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '列出导入 provider 失败'))
    }
  })

  server.post('/relay/import/build-link', async (request, reply) => {
    const parsed = buildLinkBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const result = await buildImportLinkRequest(parsed.data)
      return reply.send(success(result))
    } catch (e) {
      if (e instanceof RelayImportError) {
        return reply.status(e.statusCode).send(error(e.statusCode, e.message))
      }
      request.log.error(e)
      return reply.status(500).send(error(500, '生成导入链接失败'))
    }
  })

  server.post('/relay/import/preview', async (request, reply) => {
    const parsed = linkBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const preview = await previewImportLinkRequest(parsed.data)
      return reply.send(success(preview))
    } catch (e) {
      if (e instanceof RelayImportError) {
        return reply.status(e.statusCode).send(error(e.statusCode, e.message))
      }
      request.log.error(e)
      return reply.status(500).send(error(500, '解析导入链接失败'))
    }
  })

  server.post('/relay/import/commit', async (request, reply) => {
    const parsed = commitBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const result = await commitImportLinkRequest(parsed.data)
      return reply.status(201).send(success(result))
    } catch (e) {
      if (e instanceof RelayImportError) {
        return reply.status(e.statusCode).send(error(e.statusCode, e.message))
      }
      request.log.error(e)
      return reply.status(500).send(error(500, '添加导入 provider 失败'))
    }
  })
}

export default adminRelayImportRoutes
