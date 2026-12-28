// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 财税工作流 + 票据拍照录入路由（前缀 /api/fin-accounting）。
 *
 * 复用 finGuard 做登录与归属校验：
 *   · /clients/:id/ai-workflow           自动按客户归属校验；
 *   · /ledgers/:id/invoices/analyze      自动按账套归属校验；
 *   · /ledgers/:id/invoices/capture      自动按账套归属校验；
 *   · /ledgers/:id/bank-statements/auto-voucher 自动按账套归属校验；
 *   · /clients/:id/returns/generate-current      自动按客户归属校验；
 *   · /clients/:id/returns/review-current        自动按客户归属校验；
 *   · /clients/:id/returns/submit-current        自动按客户归属校验；
 *   · /clients/:id/returns/prefill-pending       自动按客户归属校验；
 *   · /clients/:id/returns/official-pending      自动按客户归属校验；
 *   · /clients/:id/filing-closure-pending        自动按客户归属校验；
 *   · /clients/:id/returns/approve-current       自动按客户归属校验。
 * 归属校验分支已由 fin-ownership.ts 的 '/clients/' 与 '/ledgers/' 通用规则覆盖。
 */

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'

import { MEDIA_BASE64_BODY_LIMIT } from '../config/body-limits.js'
import { finGuard } from './fin-ownership.js'
import { invoiceBody, badRequest, guard, userIdOf } from './fin-accounting-shared.js'
import { listFilingClosurePending } from '../services/fin-accounting/ai-closure-service.js'
import { getFinanceAiWorkflow } from '../services/fin-accounting/ai-workflow-service.js'
import {
  approveSubmittedReturns,
  generateCurrentReturns,
  listApprovedForOfficial,
  listSubmittedForPrefill,
  reviewCurrentReturns,
  submitCurrentReturnsForReview,
} from '../services/fin-accounting/ai-return-service.js'
import { autoVoucherForBankStatements } from '../services/fin-accounting/bank-auto-voucher.js'
import {
  analyzeInvoiceImage,
  saveCapturedInvoice,
} from '../services/fin-accounting/invoice-capture-service.js'
import { getClient, getLedger } from '../services/fin-accounting/ledger-service.js'

const workflowQuery = z.object({
  ledgerId: z.string().uuid().optional(),
})

const analyzeBody = z.object({
  image: z.string().min(1, '请先拍照或选择票据图片'),
})

const captureBody = invoiceBody.omit({ source: true, sourceRef: true, remark: true })

const bankAutoVoucherBody = z.object({
  period: z.string().optional(),
})

export const finAiWorkflowRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', finGuard)

  server.get('/clients/:id/ai-workflow', async (request, reply) => {
    const parsed = workflowQuery.safeParse(request.query)
    if (!parsed.success) {
      badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      return reply
    }
    const { id } = request.params as { id: string }
    await guard(reply, () => getFinanceAiWorkflow(id, { ledgerId: parsed.data.ledgerId ?? null }))
  })

  server.post(
    '/ledgers/:id/invoices/analyze',
    { bodyLimit: MEDIA_BASE64_BODY_LIMIT },
    async (request, reply) => {
      const parsed = analyzeBody.safeParse(request.body)
      if (!parsed.success) {
        badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
        return reply
      }
      const { id } = request.params as { id: string }
      await guard(reply, async () => {
        const ledger = await getLedger(id)
        const client = await getClient(ledger.clientId)
        return analyzeInvoiceImage(parsed.data.image, {
          companyTaxNo: client.taxNo,
          taxpayerType: client.taxpayerType,
        })
      })
    },
  )

  server.post('/ledgers/:id/invoices/capture', async (request, reply) => {
    const parsed = captureBody.safeParse(request.body)
    if (!parsed.success) {
      badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      return reply
    }
    const { id } = request.params as { id: string }
    await guard(reply, () => saveCapturedInvoice(id, parsed.data, userIdOf(request) ?? null))
  })

  server.post('/clients/:id/returns/generate-current', async (request, reply) => {
    const { id } = request.params as { id: string }
    await guard(reply, () =>
      generateCurrentReturns({
        clientId: id,
        userId: userIdOf(request) ?? null,
      }),
    )
  })

  server.post('/clients/:id/returns/review-current', async (request, reply) => {
    const { id } = request.params as { id: string }
    await guard(reply, () => reviewCurrentReturns({ clientId: id }))
  })

  server.post('/clients/:id/returns/submit-current', async (request, reply) => {
    const { id } = request.params as { id: string }
    await guard(reply, () =>
      submitCurrentReturnsForReview({
        clientId: id,
        userId: userIdOf(request) ?? null,
      }),
    )
  })

  server.get('/clients/:id/returns/prefill-pending', async (request, reply) => {
    const { id } = request.params as { id: string }
    await guard(reply, () => listSubmittedForPrefill(id))
  })

  server.get('/clients/:id/returns/official-pending', async (request, reply) => {
    const { id } = request.params as { id: string }
    await guard(reply, () => listApprovedForOfficial(id))
  })

  server.get('/clients/:id/filing-closure-pending', async (request, reply) => {
    const { id } = request.params as { id: string }
    await guard(reply, () => listFilingClosurePending(id))
  })

  server.post('/clients/:id/returns/approve-current', async (request, reply) => {
    const { id } = request.params as { id: string }
    await guard(reply, () =>
      approveSubmittedReturns({
        clientId: id,
        userId: userIdOf(request) ?? null,
      }),
    )
  })

  server.post('/ledgers/:id/bank-statements/auto-voucher', async (request, reply) => {
    const parsed = bankAutoVoucherBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      return reply
    }
    const { id } = request.params as { id: string }
    await guard(reply, () =>
      autoVoucherForBankStatements(id, {
        period: parsed.data.period ?? null,
        userId: userIdOf(request) ?? null,
      }),
    )
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
