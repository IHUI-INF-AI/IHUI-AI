// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 财务 · 税务(2026-11-23 拆自 fin-accounting.ts):税种核定 / 申报日历 / 申报任务。
 *
 * 一个税种一张核定档(同税种新建自动停用旧档),一张核定档扇出一串申报任务;
 * 任务推进只认状态机(pending → computed → drafted → submitted → accepted),
 * accepted 是终态,再改需要新建下一期任务。
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'

import { finGuard, finOwnerId } from './fin-ownership.js'
import { AppError } from '../errors/AppError.js'
import { error, success } from '../utils/response.js'
import {
  bindLedger,
  deactivateTaxProfile,
  ensureAllClientsCalendar,
  ensureFilingCalendar,
  filingDeadlines,
  filingSummary,
  listFilingTasks,
  listTaxProfiles,
  updateFilingTask,
  updateTaxProfile,
  upsertTaxProfile,
} from '../services/fin-accounting/tax-service.js'
import { PERIOD, badRequest, guard, money, userIdOf } from './fin-accounting-shared.js'
import {
  generateReturn,
  getReturn,
  listReturns,
  patchReturn,
  returnsSummary,
  reviewReturn,
  runReturnAutoCheck,
  submitReturn,
  taskApprovalProgress,
} from '../services/fin-accounting/filing-return-service.js'
import { recordPrefillComparison } from '../services/fin-accounting/filing-reconcile-service.js'
import {
  getFilingOfficialScriptForReturn,
  preflightFilingReturnOfficial,
  runFilingOfficialBatch,
  runFilingReturnOfficial,
  saveFilingOfficialScriptForReturn,
  scanFilingOfficialPage,
} from '../services/fin-accounting/filing-official-service.js'
import {
  getFilingTaskPaymentOfficialScript,
  preflightFilingTaskPaymentOfficial,
  runFilingPaymentBatch,
  runFilingTaskPaymentOfficial,
  saveFilingTaskPaymentOfficialScript,
  scanFilingTaskPaymentPage,
} from '../services/fin-accounting/filing-payment-service.js'
import {
  getFilingTaskCertificateScript,
  preflightFilingTaskCertificate,
  readFilingTaskCertificateFile,
  runFilingCertificateBatch,
  runFilingTaskCertificateOfficial,
  saveFilingTaskCertificateOfficialScript,
  scanFilingTaskCertificatePage,
} from '../services/fin-accounting/filing-certificate-service.js'
import { listEtaxFilingHistoryRecords } from '../services/fin-accounting/etax-sync-service.js'
import {
  autoCloseFilingTasksFromHistory,
  reconcileClientFilingHistory,
} from '../services/fin-accounting/filing-history-reconcile-service.js'
import { filingPrepBoard } from '../services/fin-accounting/filing-prep-board.js'
import { checkFilingCoverage } from '../services/fin-accounting/filing-coverage-service.js'
import { runFinTaxAutomationOnce } from '../services/fin-accounting/filing-automation-service.js'
import { runFinTaxFullCycle } from '../services/fin-accounting/filing-full-cycle-service.js'
import {
  auditFilingReturnOfficialCalibration,
  auditFilingTaskCertificateCalibration,
  auditFilingTaskPaymentCalibration,
} from '../services/fin-accounting/filing-calibration-audit-service.js'
import {
  applyFilingReturnOfficialCalibration,
  applyFilingTaskCertificateCalibration,
  applyFilingTaskPaymentCalibration,
} from '../services/fin-accounting/filing-calibration-apply-service.js'
import { deriveFilingTask, markZeroFiling, markZeroFilingBulk } from '../services/fin-accounting/filing-derive-service.js'
import { remindFilingDeadlinesNow } from '../services/fin-filing-watch.js'

export const finTaxRoutes: FastifyPluginAsync = async (server) => {
  // 平台共用、数据各自独立：插件级准入闸（鉴权 + 路由级归属校验），
  // 不再要求 finance:ledger:* 权限点；管理员看全量，普通用户只看本人名下客户。
  server.addHook('preHandler', finGuard)
  const officialStepsBody = z.object({
    steps: z.array(z.unknown()).min(1).max(80).optional(),
  })
  const officialCalibrationBody = z.object({
    steps: z.array(z.unknown()).min(1).max(80),
    note: z.string().max(1000).optional(),
  })
  // ============================ 税种核定 ============================
  const taxProfileBody = z.object({
    taxType: z.enum([
      'VAT',
      'CIT',
      'IIT',
      'SURTAX',
      'STAMP',
      'CONSUMPTION',
      'PROPERTY',
      'LAND_USE',
      'VEHICLE_VESSEL',
      'CULTURE',
      'OTHER',
    ]),
    taxpayerType: z.enum(['general', 'small']).optional(),
    collectionMethod: z.enum(['audit', 'deemed']).optional(),
    filingCycle: z.enum(['monthly', 'quarterly', 'annual']).optional(),
    dueMonthOffset: z.number().int().min(1).max(6).optional(),
    dueDay: z.number().int().min(1).max(31).optional(),
    rate: money.optional(),
    deemedRate: money.nullable().optional(),
    effectiveFrom: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    effectiveTo: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    remark: z.string().max(2000).optional(),
  })

  server.post(
    '/clients/:id/tax-profiles',
    async (request, reply) => {
      const parsed = taxProfileBody.safeParse(request.body)
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const { id } = request.params as { id: string }
      await guard(reply, () => upsertTaxProfile(id, parsed.data))
    },
  )

  server.get(
    '/clients/:id/tax-profiles',
    async (request, reply) => {
      const { id } = request.params as { id: string }
      await guard(reply, () => listTaxProfiles(id))
    },
  )

  server.patch(
    '/tax-profiles/:id',
    async (request, reply) => {
      const parsed = z
        .object({
          filingCycle: z.enum(['monthly', 'quarterly', 'annual']).optional(),
          dueMonthOffset: z.number().int().min(1).max(6).optional(),
          dueDay: z.number().int().min(1).max(31).optional(),
          rate: money.optional(),
          deemedRate: money.nullable().optional(),
          remark: z.string().max(2000).optional(),
          status: z.enum(['active', 'inactive']).optional(),
        })
        .safeParse(request.body)
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const { id } = request.params as { id: string }
      await guard(reply, () => updateTaxProfile(id, parsed.data))
    },
  )

  server.post(
    '/tax-profiles/:id/deactivate',
    async (request, reply) => {
      const { id } = request.params as { id: string }
      await guard(reply, () => deactivateTaxProfile(id))
    },
  )

  // ============================ 申报日历 ============================
  const calendarBody = z.object({
    fromMonth: PERIOD,
    toMonth: PERIOD,
    ledgerId: z.string().uuid().optional(),
  })

  server.post(
    '/clients/:id/filing-calendar',
    async (request, reply) => {
      const parsed = calendarBody.safeParse(request.body)
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const { id } = request.params as { id: string }
      await guard(reply, () =>
        ensureFilingCalendar(
          id,
          { fromMonth: parsed.data.fromMonth, toMonth: parsed.data.toMonth },
          {
            ledgerId: parsed.data.ledgerId,
          },
        ),
      )
    },
  )

  server.post(
    '/filing-calendar/backfill',
    async (request, reply) => {
      const parsed = calendarBody.omit({ ledgerId: true }).safeParse(request.body)
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      await guard(reply, () => ensureAllClientsCalendar(parsed.data))
    },
  )

  server.post(
    '/clients/:id/bind-ledger',
    async (request, reply) => {
      const parsed = z.object({ ledgerId: z.string().uuid() }).safeParse(request.body)
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const { id } = request.params as { id: string }
      await guard(reply, () => bindLedger(id, parsed.data.ledgerId))
    },
  )

  server.get('/filing-tasks', async (request, reply) => {
    const q = request.query as {
      clientId?: string
      status?: string
      dueFrom?: string
      dueTo?: string
      includeCompleted?: string
      page?: string
      limit?: string
    }
    await guard(reply, () =>
      listFilingTasks({
        clientId: q.clientId,
        status: q.status,
        dueFrom: q.dueFrom,
        dueTo: q.dueTo,
        includeCompleted: q.includeCompleted === 'true',
        page: q.page ? Number(q.page) : undefined,
        limit: q.limit ? Number(q.limit) : undefined,
        ownerUserId: finOwnerId(request),
      }),
    )
  })

  server.patch(
    '/filing-tasks/:id',
    async (request, reply) => {
      const parsed = z
        .object({
          status: z
            .enum(['pending', 'computed', 'drafted', 'submitted', 'accepted', 'failed'])
            .optional(),
          taxableBase: money.nullable().optional(),
          taxAmount: money.nullable().optional(),
          paidAmount: money.nullable().optional(),
          draftRef: z.string().max(500).nullable().optional(),
          dueDate: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/)
            .optional(),
          assignee: z.string().uuid().nullable().optional(),
          note: z.string().max(2000).nullable().optional(),
          receiptNo: z.string().max(100).nullable().optional(),
          receiptPayload: z.record(z.string(), z.unknown()).nullable().optional(),
        })
        .safeParse(request.body)
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const { id } = request.params as { id: string }
      await guard(reply, () => updateFilingTask(id, parsed.data))
    },
  )

  // 申报取数:账套 + 发票台账 → 任务的计税依据/应纳税额(幂等,每次按当前数据重算)
  server.post(
    '/filing-tasks/:id/derive',
    async (request, reply) => {
      const { id } = request.params as { id: string }
      await guard(reply, () => deriveFilingTask(id, userIdOf(request)))
    },
  )

  // 一键零申报:核验"本期无票且账面零发生"后才落 0.00;任一有数即拒绝并点名,提交仍人工闸
  server.post(
    '/filing-tasks/:id/mark-zero',
    async (request, reply) => {
      const { id } = request.params as { id: string }
      await guard(reply, () => markZeroFiling(id, userIdOf(request)))
    },
  )

  server.post(
    '/filing-tasks/bulk-mark-zero',
    async (request, reply) => {
      const parsed = z
        .object({ taskIds: z.array(z.string().uuid()).min(1).max(200) })
        .safeParse(request.body)
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      await guard(reply, () => markZeroFilingBulk(parsed.data.taskIds, userIdOf(request)))
    },
  )

  // 多客户批量取数:逐条独立成败,missedIds 是被拒清单(不回充成功数)
  server.post(
    '/filing-tasks/bulk-derive',
    async (request, reply) => {
      const parsed = z
        .object({ taskIds: z.array(z.string().uuid()).min(1).max(200) })
        .safeParse(request.body)
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const results = await Promise.all(
        parsed.data.taskIds.map(async (taskId) => {
          try {
            const r = await deriveFilingTask(taskId, userIdOf(request))
            return {
              taskId,
              ok: true,
              taxableBase: r.task.taxableBase,
              taxAmount: r.task.taxAmount,
            }
          } catch (e) {
            return {
              taskId,
              ok: false,
              code: e instanceof AppError ? e.errorCode : 'UNKNOWN',
              message: errorMessage(e),
            }
          }
        }),
      )
      const succeeded = results.filter((r) => r.ok).map((r) => r.taskId)
      const missedIds = results.filter((r) => !r.ok).map((r) => r.taskId)
      return success({ total: results.length, succeeded, missedIds, results })
    },
  )

  // 到期提醒手动触发(与每日 09:05 cron 同幂等键;重复点不重发)
  server.post(
    '/filing/deadlines/remind',
    async (_request, reply) => {
      await guard(reply, () => remindFilingDeadlinesNow())
    },
  )

  server.get(
    '/filing/deadlines',
    async (request, reply) => {
      const q = request.query as { clientId?: string; today?: string; upcomingDays?: string }
      await guard(reply, () =>
        filingDeadlines({
          clientId: q.clientId,
          today: q.today,
          upcomingDays: q.upcomingDays ? Number(q.upcomingDays) : undefined,
          ownerUserId: finOwnerId(request),
        }),
      )
    },
  )

  server.get('/filing/summary', async (request, reply) => {
    const q = request.query as { clientId?: string; today?: string }
    await guard(reply, () =>
      filingSummary({ clientId: q.clientId, today: q.today, ownerUserId: finOwnerId(request) }),
    )
  })

  // ==================== 税局申报历史(2026-12-17 自动取数落库,只读) ====================
  server.get('/tax/filing-history', async (request, reply) => {
    const q = request.query as {
      clientId?: string
      taxType?: string
      period?: string
      limit?: string
      offset?: string
    }
    await guard(reply, () =>
      listEtaxFilingHistoryRecords({
        clientId: q.clientId,
        taxType: q.taxType,
        period: q.period,
        limit: q.limit ? Number(q.limit) : undefined,
        offset: q.offset ? Number(q.offset) : undefined,
        ownerUserId: finOwnerId(request),
      }),
    )
  })

  // ==================== 税局申报历史 ↔ 平台申报任务 对账闭环(2026-12-24 立) ====================
  // 只读对账:税局历史有记录且金额一致的平台任务判 closeable,金额/口径对不上不自动闭环。
  server.get('/filing/history-reconcile', async (request, reply) => {
    const q = request.query as { clientId?: string }
    await guard(reply, () =>
      reconcileClientFilingHistory({ clientId: q.clientId, ownerUserId: finOwnerId(request) }),
    )
  })

  // ==================== 申报覆盖体检(疑似漏报,2026-12-24 立) ====================
  // 按生效税种核定展开已过截止日的期间,对照税局申报历史与平台已受理任务,只读不写。
  server.get('/filing/coverage-check', async (request, reply) => {
    const q = request.query as { clientId?: string; today?: string; lookbackMonths?: string }
    await guard(reply, () =>
      checkFilingCoverage({
        clientId: q.clientId,
        today: q.today,
        lookbackMonths: q.lookbackMonths ? Number(q.lookbackMonths) : undefined,
        ownerUserId: finOwnerId(request),
      }),
    )
  })

  // 手动触发自动闭环(与 fin-etax-sync-worker 同步完申报历史后的自动跑同一服务)。
  server.post('/filing/history-reconcile/close-loop', async (request, reply) => {
    const parsed = z
      .object({ clientId: z.string().uuid().optional(), dryRun: z.boolean().optional() })
      .safeParse(request.body ?? {})
    if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
    await guard(reply, () =>
      autoCloseFilingTasksFromHistory({
        clientId: parsed.data.clientId,
        ownerUserId: finOwnerId(request),
        dryRun: parsed.data.dryRun,
      }),
    )
  })

  // ==================== 报税自动化按需执行(2026-12-24:与后台守护同一实现) ====================
  // 补齐未来 3 个月日历,并把到期窗口内未编表任务推到草稿(零申报优先、按税种依赖排序);
// 同时给近 180 天已算出正税额、已绑账套但缺计提/增值税结转凭证的任务幂等补制草稿凭证,
// 并给近 180 天已受理已足额缴款且已绑账套的任务幂等补制缴税草稿凭证(并挂接已归档完税凭证)。
  // 只生成草稿/草稿凭证,不自动提交申报、不自动缴款。
  server.post('/filing/automation/run', async (request, reply) => {
    const parsed = z
      .object({
        clientId: z.string().uuid().optional(),
        withinDays: z.number().int().min(1).max(30).optional(),
      })
      .safeParse(request.body ?? {})
    if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
    await guard(reply, () =>
      runFinTaxAutomationOnce(request.log, {
        clientId: parsed.data.clientId,
        withinDays: parsed.data.withinDays,
        ownerUserId: finOwnerId(request),
      }),
    )
  })

  // ==================== 财税全流程自动闭环(一次确认串起备表→报送→缴款→取证) ====================
  // 只复用各环节既有硬闸门:未校准脚本自动跳过/阻断,缴款必须给确认合计金额,任一环节失败立即停止。
  server.post('/filing/full-cycle/run', async (request, reply) => {
    const parsed = z
      .object({
        clientId: z.string().uuid().optional(),
        period: PERIOD.optional(),
        confirm: z.boolean().optional(),
        expectedTotalTaxAmount: money.optional(),
        withinDays: z.number().int().min(1).max(30).optional(),
      })
      .safeParse(request.body ?? {})
    if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
    const userId = userIdOf(request) ?? undefined
    await guard(reply, () =>
      runFinTaxFullCycle(
        {
          clientId: parsed.data.clientId,
          period: parsed.data.period,
          confirm: parsed.data.confirm === true,
          expectedTotalTaxAmount: parsed.data.expectedTotalTaxAmount,
          withinDays: parsed.data.withinDays,
          userId,
          ownerUserId: finOwnerId(request),
        },
        request.log,
      ),
    )
  })

  // ==================== 申报准备看板(2026-12-17:什么时候报 · 提前准备什么材料) ====================
  server.get('/filing/prep-board', async (request, reply) => {
    const q = request.query as { clientId?: string; today?: string; horizonDays?: string }
    await guard(reply, () =>
      filingPrepBoard({
        clientId: q.clientId,
        today: q.today,
        horizonDays: q.horizonDays ? Number(q.horizonDays) : undefined,
        ownerUserId: finOwnerId(request),
      }),
    )
  })

  // ==================== 申报表级复核(2026-11-23 立) ====================
  // 表级:一次申报可拆多张表(主表/附表),每张单独走「编→提审→批/驳」。
  const returnPatchBody = z.object({
    payload: z.record(z.string(), z.unknown()).optional(),
    taxableBase: money.nullable().optional(),
    taxAmount: money.nullable().optional(),
    formName: z.string().min(1).max(100).optional(),
  })

  server.get('/filing/returns', async (request, reply) => {
    const q = request.query as {
      clientId?: string
      taskId?: string
      period?: string
      status?: string
      limit?: string
      offset?: string
    }
    await guard(reply, () =>
      listReturns({
        clientId: q.clientId,
        taskId: q.taskId,
        period: q.period,
        status: q.status,
        limit: q.limit ? Number(q.limit) : undefined,
        offset: q.offset ? Number(q.offset) : undefined,
        ownerUserId: finOwnerId(request),
      }),
    )
  })

  server.get(
    '/filing/returns/summary',
    async (request, reply) => {
      const q = request.query as { clientId?: string; period?: string; taskId?: string }
      if (q.taskId) {
        await guard(reply, () => taskApprovalProgress(q.taskId as string))
        return
      }
      await guard(reply, () =>
        returnsSummary({ clientId: q.clientId, period: q.period, ownerUserId: finOwnerId(request) }),
      )
    },
  )

  server.post(
    '/filing/returns/generate',
    async (request, reply) => {
      const parsed = z
        .object({
          taskId: z.string().uuid(),
          formCode: z.string().min(1).max(40).optional(),
          formName: z.string().min(1).max(100).optional(),
        })
        .safeParse(request.body)
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const userId = userIdOf(request) ?? undefined
      await guard(reply, () =>
        generateReturn({
          taskId: parsed.data.taskId,
          formCode: parsed.data.formCode,
          formName: parsed.data.formName,
          userId,
        }),
      )
    },
  )

  server.get(
    '/filing/returns/:id',
    async (request, reply) => {
      const { id } = request.params as { id: string }
      await guard(reply, () => getReturn(id))
    },
  )

  server.patch(
    '/filing/returns/:id',
    async (request, reply) => {
      const parsed = returnPatchBody.safeParse(request.body)
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const { id } = request.params as { id: string }
      await guard(reply, () =>
        patchReturn({
          id,
          payload: parsed.data.payload,
          taxableBase: parsed.data.taxableBase as string | null | undefined,
          taxAmount: parsed.data.taxAmount as string | null | undefined,
          formName: parsed.data.formName,
        }),
      )
    },
  )

  server.post(
    '/filing/returns/:id/submit',
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const userId = userIdOf(request) ?? undefined
      await guard(reply, () => submitReturn({ id, userId }))
    },
  )

  server.post(
    '/filing/returns/:id/review',
    async (request, reply) => {
      const parsed = z
        .object({ approve: z.boolean(), remark: z.string().max(500).optional() })
        .safeParse(request.body)
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const { id } = request.params as { id: string }
      const userId = userIdOf(request) ?? undefined
      await guard(reply, () =>
        reviewReturn({ id, approve: parsed.data.approve, remark: parsed.data.remark, userId }),
      )
    },
  )

  server.post(
    '/filing/returns/:id/auto-check',
    async (request, reply) => {
      const { id } = request.params as { id: string }
      await guard(reply, () => runReturnAutoCheck(id))
    },
  )

  server.post(
    '/filing/returns/:id/prefill-compare',
    async (request, reply) => {
      const parsed = z
        .object({
          amount: money.optional(),
          manualChecked: z.boolean().optional(),
          note: z.string().max(1000).optional(),
          source: z.string().max(100).optional(),
        })
        .safeParse(request.body ?? {})
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const { id } = request.params as { id: string }
      const userId = userIdOf(request) ?? undefined
      await guard(reply, () =>
        recordPrefillComparison({
          returnId: id,
          prefill: {
            amount: parsed.data.amount,
            manualChecked: parsed.data.manualChecked,
            note: parsed.data.note,
            source: parsed.data.source,
          },
          userId,
        }),
      )
    },
  )

  server.get(
    '/filing/returns/:id/official/script',
    async (request, reply) => {
      const { id } = request.params as { id: string }
      await guard(reply, () => getFilingOfficialScriptForReturn(id))
    },
  )

  server.put(
    '/filing/returns/:id/official/script',
    async (request, reply) => {
      const parsed = z
        .object({
          steps: z.array(z.unknown()).min(1).max(80),
          note: z.string().max(1000).optional(),
        })
        .safeParse(request.body ?? {})
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const { id } = request.params as { id: string }
      const userId = userIdOf(request) ?? undefined
      await guard(reply, () =>
        saveFilingOfficialScriptForReturn(id, {
          steps: parsed.data.steps,
          note: parsed.data.note,
          operatorId: userId,
        }),
      )
    },
  )

  server.post(
    '/filing/returns/:id/official/scan',
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const userId = userIdOf(request) ?? undefined
      await guard(reply, () => scanFilingOfficialPage(id, userId))
    },
  )

  server.post(
    '/filing/returns/:id/official/calibration-audit',
    async (request, reply) => {
      const parsed = officialStepsBody.safeParse(request.body ?? {})
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const { id } = request.params as { id: string }
      const userId = userIdOf(request) ?? undefined
      await guard(reply, () =>
        auditFilingReturnOfficialCalibration(id, { steps: parsed.data.steps, userId }),
      )
    },
  )

  server.post(
    '/filing/returns/:id/official/preflight',
    async (request, reply) => {
      const parsed = officialStepsBody.safeParse(request.body ?? {})
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const { id } = request.params as { id: string }
      const userId = userIdOf(request) ?? undefined
      await guard(reply, () => preflightFilingReturnOfficial(id, userId, parsed.data.steps))
    },
  )

  server.post(
    '/filing/returns/:id/official/calibration-apply',
    async (request, reply) => {
      const parsed = officialCalibrationBody.safeParse(request.body ?? {})
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const { id } = request.params as { id: string }
      const userId = userIdOf(request) ?? undefined
      await guard(reply, () =>
        applyFilingReturnOfficialCalibration(id, {
          steps: parsed.data.steps,
          note: parsed.data.note,
          userId,
        }),
      )
    },
  )

  server.post(
    '/filing/returns/:id/official/run',
    async (request, reply) => {
      const parsed = z.object({ confirm: z.boolean().optional() }).safeParse(request.body ?? {})
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const { id } = request.params as { id: string }
      const userId = userIdOf(request) ?? undefined
      await guard(reply, () =>
        runFilingReturnOfficial(id, {
          confirm: parsed.data.confirm === true,
          userId,
        }),
      )
    },
  )

  server.post(
    '/filing/returns/official/batch-run',
    async (request, reply) => {
      const parsed = z
        .object({
          clientId: z.string().uuid().optional(),
          period: PERIOD.optional(),
          confirm: z.boolean().optional(),
        })
        .safeParse(request.body ?? {})
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const userId = userIdOf(request) ?? undefined
      await guard(reply, () =>
        runFilingOfficialBatch({
          clientId: parsed.data.clientId,
          period: parsed.data.period,
          confirm: parsed.data.confirm === true,
          userId,
          ownerUserId: finOwnerId(request),
        }),
      )
    },
  )

  // ============================ 电子税务局缴款自动操作 ============================
  server.get(
    '/filing-tasks/:id/payment-official/script',
    async (request, reply) => {
      const { id } = request.params as { id: string }
      await guard(reply, () => getFilingTaskPaymentOfficialScript(id))
    },
  )

  server.put(
    '/filing-tasks/:id/payment-official/script',
    async (request, reply) => {
      const parsed = z
        .object({
          steps: z.array(z.unknown()).min(1).max(80),
          note: z.string().max(1000).optional(),
        })
        .safeParse(request.body ?? {})
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const { id } = request.params as { id: string }
      const userId = userIdOf(request) ?? undefined
      await guard(reply, () =>
        saveFilingTaskPaymentOfficialScript(id, {
          steps: parsed.data.steps,
          note: parsed.data.note,
          operatorId: userId,
        }),
      )
    },
  )

  server.post(
    '/filing-tasks/:id/payment-official/scan',
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const userId = userIdOf(request) ?? undefined
      await guard(reply, () => scanFilingTaskPaymentPage(id, userId))
    },
  )

  server.post(
    '/filing-tasks/:id/payment-official/calibration-audit',
    async (request, reply) => {
      const parsed = officialStepsBody.safeParse(request.body ?? {})
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const { id } = request.params as { id: string }
      const userId = userIdOf(request) ?? undefined
      await guard(reply, () =>
        auditFilingTaskPaymentCalibration(id, { steps: parsed.data.steps, userId }),
      )
    },
  )

  server.post(
    '/filing-tasks/:id/payment-official/preflight',
    async (request, reply) => {
      const parsed = officialStepsBody.safeParse(request.body ?? {})
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const { id } = request.params as { id: string }
      const userId = userIdOf(request) ?? undefined
      await guard(reply, () =>
        preflightFilingTaskPaymentOfficial(id, userId, parsed.data.steps),
      )
    },
  )

  server.post(
    '/filing-tasks/:id/payment-official/calibration-apply',
    async (request, reply) => {
      const parsed = officialCalibrationBody.safeParse(request.body ?? {})
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const { id } = request.params as { id: string }
      const userId = userIdOf(request) ?? undefined
      await guard(reply, () =>
        applyFilingTaskPaymentCalibration(id, {
          steps: parsed.data.steps,
          note: parsed.data.note,
          userId,
        }),
      )
    },
  )

  server.post(
    '/filing-tasks/:id/payment-official/run',
    async (request, reply) => {
      const parsed = z
        .object({
          confirm: z.boolean().optional(),
          expectedTaxAmount: money.optional(),
        })
        .safeParse(request.body ?? {})
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const { id } = request.params as { id: string }
      const userId = userIdOf(request) ?? undefined
      await guard(reply, () =>
        runFilingTaskPaymentOfficial(id, {
          confirm: parsed.data.confirm === true,
          expectedTaxAmount: parsed.data.expectedTaxAmount ?? '',
          userId,
        }),
      )
    },
  )

  server.post(
    '/filing-tasks/payment-official/batch-run',
    async (request, reply) => {
      const parsed = z
        .object({
          clientId: z.string().uuid().optional(),
          period: PERIOD.optional(),
          confirm: z.boolean().optional(),
          expectedTotalTaxAmount: money.optional(),
        })
        .safeParse(request.body ?? {})
      if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
      const userId = userIdOf(request) ?? undefined
      await guard(reply, () =>
        runFilingPaymentBatch({
          clientId: parsed.data.clientId,
          period: parsed.data.period,
          confirm: parsed.data.confirm === true,
          expectedTotalTaxAmount: parsed.data.expectedTotalTaxAmount,
          userId,
          ownerUserId: finOwnerId(request),
        }),
      )
    },
  )

  // ============================ 电子税务局完税凭证自动取回归档 ============================
  server.post('/filing-tasks/certificate-official/batch-run', async (request, reply) => {
    const parsed = z
      .object({
        clientId: z.string().uuid().optional(),
        period: PERIOD.optional(),
      })
      .safeParse(request.body ?? {})
    if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
    const userId = userIdOf(request) ?? undefined
    await guard(reply, () =>
      runFilingCertificateBatch({
        clientId: parsed.data.clientId,
        period: parsed.data.period,
        userId,
        ownerUserId: finOwnerId(request),
      }),
    )
  })

  server.get('/filing-tasks/:id/certificate-official/script', async (request, reply) => {
    const { id } = request.params as { id: string }
    await guard(reply, () => getFilingTaskCertificateScript(id))
  })

  server.put('/filing-tasks/:id/certificate-official/script', async (request, reply) => {
    const parsed = z
      .object({
        steps: z.array(z.unknown()).min(1).max(80),
        note: z.string().max(1000).optional(),
      })
      .safeParse(request.body ?? {})
    if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
    const { id } = request.params as { id: string }
    const userId = userIdOf(request) ?? undefined
    await guard(reply, () =>
      saveFilingTaskCertificateOfficialScript(id, {
        steps: parsed.data.steps,
        note: parsed.data.note,
        operatorId: userId,
      }),
    )
  })

  server.post('/filing-tasks/:id/certificate-official/scan', async (request, reply) => {
    const { id } = request.params as { id: string }
    const userId = userIdOf(request) ?? undefined
    await guard(reply, () => scanFilingTaskCertificatePage(id, userId))
  })

  server.post('/filing-tasks/:id/certificate-official/calibration-audit', async (request, reply) => {
    const parsed = officialStepsBody.safeParse(request.body ?? {})
    if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
    const { id } = request.params as { id: string }
    const userId = userIdOf(request) ?? undefined
    await guard(reply, () =>
      auditFilingTaskCertificateCalibration(id, { steps: parsed.data.steps, userId }),
    )
  })

  server.post('/filing-tasks/:id/certificate-official/preflight', async (request, reply) => {
    const parsed = officialStepsBody.safeParse(request.body ?? {})
    if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
    const { id } = request.params as { id: string }
    const userId = userIdOf(request) ?? undefined
    await guard(reply, () =>
      preflightFilingTaskCertificate(id, userId, parsed.data.steps),
    )
  })

  server.post('/filing-tasks/:id/certificate-official/calibration-apply', async (request, reply) => {
    const parsed = officialCalibrationBody.safeParse(request.body ?? {})
    if (!parsed.success) return badRequest(reply, parsed.error.issues[0]?.message ?? '参数错误')
    const { id } = request.params as { id: string }
    const userId = userIdOf(request) ?? undefined
    await guard(reply, () =>
      applyFilingTaskCertificateCalibration(id, {
        steps: parsed.data.steps,
        note: parsed.data.note,
        userId,
      }),
    )
  })

  server.post('/filing-tasks/:id/certificate-official/run', async (request, reply) => {
    const { id } = request.params as { id: string }
    const userId = userIdOf(request) ?? undefined
    await guard(reply, () => runFilingTaskCertificateOfficial(id, { userId }))
  })

  server.get('/filing-tasks/:id/certificate-official/file', async (request, reply) => {
    const { id } = request.params as { id: string }
    try {
      const file = await readFilingTaskCertificateFile(id)
      return reply
        .header('Content-Type', file.mime)
        .header('Content-Length', String(file.bytes.byteLength))
        .header(
          'Content-Disposition',
          `attachment; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
        )
        .header('X-Evidence-Sha256', file.sha256)
        .send(file.bytes)
    } catch (err) {
      if (err instanceof AppError) {
        return reply.status(err.statusCode).send(error(err.statusCode, err.message, err.errorCode))
      }
      throw err
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
