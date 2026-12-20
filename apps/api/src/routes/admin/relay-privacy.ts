// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * Insights › Masking 管理接口（2026-12-20 立，对标 Magpie 隐私脱敏洞察页 + Try it）。
 *
 * 1. GET  /api/admin/relay/privacy-status  — 开关 / 内置模型 / 外部本机模型 / 策略只读状态
 * 2. POST /api/admin/relay/privacy-preview — Try it：对样例文本跑与真实请求同一套脱敏
 *
 * 全部 requireAdmin；预览不落库、不回写原文，策略/模型配置非法时 fail-closed 明确报错。
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { success, error } from '../../utils/response.js'
import { requireAdmin } from '../../plugins/require-permission.js'
import { previewPrivacyMask, privacyMaskAdminStatus } from '../../services/relay-privacy-mask.js'

const previewBodySchema = z.object({
  text: z.string().max(20000).default(''),
})

const adminRelayPrivacyRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  server.get('/admin/relay/privacy-status', async (_request, reply) => {
    return reply.send(success(privacyMaskAdminStatus()))
  })

  server.post('/admin/relay/privacy-preview', async (request, reply) => {
    const parsed = previewBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const result = await previewPrivacyMask(parsed.data.text)
      return reply.send(success(result))
    } catch (e) {
      request.log.warn({ err: e }, '[admin/relay/privacy-preview] 预览失败')
      return reply.status(503).send(error(503, e instanceof Error ? e.message : '隐私脱敏预览失败'))
    }
  })
}

export default adminRelayPrivacyRoutes