// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { PRINT_JOB_BODY_LIMIT } from '../config/body-limits.js'
import { requireAuth } from '../plugins/require-permission.js'
import {
  isLocalPrintRequest,
  listLocalPrinters,
  MAX_PRINT_PAGES,
  printImagePages,
} from '../services/windows-print.js'
import { error, success } from '../utils/response.js'

const printJobSchema = z.object({
  printer: z.string().trim().min(1, '请选择打印机').max(200),
  documentName: z.string().trim().max(240).optional(),
  paper: z.enum(['A4', 'A3', 'Letter']).default('A4'),
  orientation: z.enum(['portrait', 'landscape']).default('portrait'),
  copies: z.number().int().min(1).max(99).default(1),
  duplex: z.enum(['simplex', 'vertical', 'horizontal']).default('simplex'),
  pages: z
    .array(z.string().min(16))
    .min(1, '没有可打印的页面')
    .max(MAX_PRINT_PAGES, `一次最多打印 ${MAX_PRINT_PAGES} 页`),
  dryRun: z.boolean().optional(),
})

function denyRemote(reply: FastifyReply, request: FastifyRequest) {
  request.log.warn(
    { ip: request.ip, forwarded: request.headers['x-forwarded-for'] },
    '[office-print] 拒绝非本机打印请求',
  )
  return reply.status(403).send(error(403, '仅支持在连接到本机打印机的电脑上直接打印'))
}

/**
 * 统一办公打印：枚举本机打印机 + 把前端生成的页面图直连到指定打印机。
 * 仅允许运行 API 的这台电脑访问，避免云端部署时被远程请求借用服务器打印机。
 */
export const officePrintRoutes: FastifyPluginAsync = async (server) => {
  server.get('/printers', { preHandler: requireAuth }, async (request, reply) => {
    if (!isLocalPrintRequest(request.ip, request.headers['x-forwarded-for'])) {
      return denyRemote(reply, request)
    }
    try {
      const result = await listLocalPrinters()
      return success(result)
    } catch (err) {
      request.log.error({ err }, '[office-print] 枚举本机打印机失败')
      return reply.status(503).send(error(503, '读取本机打印机失败，请稍后重试'))
    }
  })

  server.post(
    '/print',
    { preHandler: requireAuth, bodyLimit: PRINT_JOB_BODY_LIMIT },
    async (request, reply) => {
      if (!isLocalPrintRequest(request.ip, request.headers['x-forwarded-for'])) {
        return denyRemote(reply, request)
      }
      const parsed = printJobSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '打印参数无效'))
      }
      try {
        const { printers, supported } = await listLocalPrinters()
        if (!supported) {
          return reply.status(503).send(error(503, '当前系统不支持本机直连打印'))
        }
        const target = printers.find((item) => item.name === parsed.data.printer)
        if (!target) {
          return reply.status(400).send(error(400, '未找到所选打印机，请刷新打印机列表后重试'))
        }
        if (!target.isValid || target.workOffline) {
          return reply.status(409).send(error(409, '所选打印机当前不可用或已离线'))
        }
        const result = await printImagePages(parsed.data)
        request.log.info(
          {
            userId: request.userId,
            printer: target.name,
            pages: result.pages,
            copies: parsed.data.copies,
            duplex: parsed.data.duplex,
            dryRun: result.dryRun,
          },
          '[office-print] 已提交打印任务',
        )
        return success({
          submitted: true,
          printer: target.name,
          pages: result.pages,
          copies: parsed.data.copies,
          duplex: parsed.data.duplex,
          dryRun: result.dryRun,
        })
      } catch (err) {
        request.log.error({ err }, '[office-print] 提交打印任务失败')
        const message = err instanceof Error ? err.message : '提交打印任务失败'
        return reply.status(500).send(error(500, message || '提交打印任务失败'))
      }
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
