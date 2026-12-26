// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 一人公司总管运营接口（2026-12-26）。
 *
 * 给总管工具 company_ops 提供统一入口：只读复用现有财务、人事、待办服务与共享层
 * COMPANY_PLAN_DEPARTMENTS 投影，不新造第二套部门能力数据；所有读取失败保留 available=false。
 */

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'

import {
  companyFlowNextAction,
  companyFlowPriority,
  financeWorkflowView,
  hrOverviewView,
  pickPrimaryFinanceClient,
  workflowTodoSummaryView,
  type CompanyFinanceWorkflowView,
  type CompanyHrOverviewView,
  type CompanyWorkflowTodoView,
} from '@ihui/shared/utils/company-ai-workflow'
import {
  buildCompanyOpsCatalog,
  searchCompanyOpsCatalog,
  type CompanyOpsCatalog,
} from '@ihui/shared/utils/company-ops'

import { checkAuthOrInternalService } from '../plugins/auth.js'
import { isSystemAdmin } from '../plugins/require-permission.js'
import { getFinanceAiWorkflow } from '../services/fin-accounting/ai-workflow-service.js'
import { listClients } from '../services/fin-accounting/ledger-service.js'
import { lifecycleOverview } from '../services/hr-lifecycle.js'
import { todoSummary } from '../services/workflow-todo.js'
import { findInstances, findWorkflows } from '../db/workflow-queries.js'
import { error, success } from '../utils/response.js'
import { logger } from '../utils/logger.js'

const catalogQuerySchema = z.object({
  query: z.string().trim().max(200).optional(),
  department: z.string().trim().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
})

type Attempt<T> = { ok: true; value: T } | { ok: false; error: string }

async function attempt<T>(label: string, promise: Promise<T>): Promise<Attempt<T>> {
  try {
    return { ok: true, value: await promise }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    logger.warn(`[company-ops] ${label}读取失败：${message}`, {
      event: 'company_ops_read_failed',
      label,
    })
    return { ok: false, error: `${label}读取失败` }
  }
}

function departmentSummaries(catalog: CompanyOpsCatalog) {
  return catalog.departments.map((dept) => ({
    id: dept.id,
    name: dept.name,
    codename: dept.codename,
    lead: dept.lead,
    summary: dept.summary,
    ...(dept.domainHref ? { domainHref: dept.domainHref } : {}),
    ...(dept.domainName ? { domainName: dept.domainName } : {}),
    capabilityCount: dept.capabilityCount,
    pageCount: dept.pageCount,
    sectionCount: dept.sectionCount,
    capabilities: dept.sections.flatMap((section) => section.capabilities.map((item) => item.name)),
    execution: dept.execution,
  }))
}

export const companyOpsRoutes: FastifyPluginAsync = async (server) => {
  server.get('/ops/overview', async (request, reply) => {
    if (!(await checkAuthOrInternalService(request, reply))) return
    const isAdmin = isSystemAdmin(request, { includeInternalChannel: true })
    const ownerUserId = isAdmin ? null : (request.userId ?? null)
    const catalog = buildCompanyOpsCatalog()

    const [clientsAttempt, hrAttempt, todoAttempt, automationAttempt] = await Promise.all([
      attempt('财务客户列表', listClients({ limit: 50, ownerUserId })),
      isAdmin ? attempt('人事总览', lifecycleOverview()) : Promise.resolve(null),
      isAdmin ? attempt('流程待办摘要', todoSummary()) : Promise.resolve(null),
      request.userId
        ? attempt(
            '自定义自动化',
            (async () => {
              const [workflowsResult, recentResult, runningResult] = await Promise.all([
                findWorkflows({ page: 1, pageSize: 100, userId: request.userId! }),
                findInstances({ page: 1, pageSize: 5, userId: request.userId! }),
                findInstances({ page: 1, pageSize: 1, status: 'running', userId: request.userId! }),
              ])
              const active = workflowsResult.list.filter((item) => item.isActive).length
              return {
                total: workflowsResult.total,
                active: workflowsResult.total <= workflowsResult.list.length ? active : null,
                activePartial: workflowsResult.total > workflowsResult.list.length,
                runningInstances: runningResult.total,
                items: workflowsResult.list.slice(0, 5).map((item) => ({
                  id: item.id,
                  name: item.name,
                  description: item.description ?? '',
                  triggerType: item.triggerType,
                  triggerConfig: item.triggerConfig ?? null,
                  isActive: item.isActive,
                  stepCount: Array.isArray(item.steps) ? item.steps.length : 0,
                  updatedAt: item.updatedAt,
                })),
                recentInstances: recentResult.list.map((inst) => ({
                  id: inst.id,
                  workflowId: inst.workflowId,
                  status: inst.status,
                  createdAt: inst.createdAt,
                  startedAt: inst.startedAt,
                  completedAt: inst.completedAt,
                  error: inst.error,
                })),
              }
            })(),
          )
        : Promise.resolve(null),
    ])

    const primaryClient = clientsAttempt.ok ? pickPrimaryFinanceClient(clientsAttempt.value) : null
    const hasClient: boolean | null = clientsAttempt.ok ? Boolean(primaryClient) : null
    const workflowAttempt = primaryClient
      ? await attempt('财务流程', getFinanceAiWorkflow(primaryClient.id))
      : null
    const workflow: CompanyFinanceWorkflowView | null = workflowAttempt?.ok
      ? financeWorkflowView(workflowAttempt.value)
      : null
    const financeErrors = [
      ...(clientsAttempt.ok ? [] : [clientsAttempt.error]),
      ...(workflowAttempt && !workflowAttempt.ok ? [workflowAttempt.error] : []),
    ]
    const finance = {
      available: clientsAttempt.ok && (!workflowAttempt || workflowAttempt.ok),
      clientListAvailable: clientsAttempt.ok,
      workflowAvailable: workflowAttempt ? workflowAttempt.ok : !primaryClient && clientsAttempt.ok,
      hasClient,
      totalClients: clientsAttempt.ok ? clientsAttempt.value.total : null,
      client: primaryClient,
      workflow,
      ...(financeErrors.length > 0 ? { error: financeErrors.join('；') } : {}),
    }

    const hr: {
      available: boolean
      restricted: boolean
      overview: CompanyHrOverviewView | null
      error?: string
    } = !hrAttempt
      ? { available: false, restricted: true, overview: null }
      : hrAttempt.ok
        ? { available: true, restricted: false, overview: hrOverviewView(hrAttempt.value) }
        : { available: false, restricted: false, overview: null, error: hrAttempt.error }

    const todos: {
      available: boolean
      restricted: boolean
      overview: CompanyWorkflowTodoView | null
      error?: string
    } = !todoAttempt
      ? { available: false, restricted: true, overview: null }
      : todoAttempt.ok
        ? {
            available: true,
            restricted: false,
            overview: workflowTodoSummaryView(todoAttempt.value),
          }
        : { available: false, restricted: false, overview: null, error: todoAttempt.error }

    const automations = automationAttempt
      ? automationAttempt.ok
        ? { available: true, ...automationAttempt.value }
        : {
            available: false,
            total: null,
            active: null,
            activePartial: false,
            runningInstances: null,
            items: [],
            recentInstances: [],
            error: automationAttempt.error,
          }
      : {
          available: false,
          total: null,
          active: null,
          activePartial: false,
          runningInstances: null,
          items: [],
          recentInstances: [],
        }

    const priority = companyFlowPriority({
      finance: workflow,
      hr: hr.overview,
      todos: todos.overview,
      isAdmin,
      // 客户列表读取失败时不能误报“还没有客户档案”，交给 warnings 明示数据缺失。
      hasFinanceClient: hasClient !== false,
    })
    const nextAction = companyFlowNextAction(priority, workflow)

    reply.send(
      success({
        generatedAt: new Date().toISOString(),
        self: {
          // 只暴露权限范围，不返回用户 ID 等身份标识。
          admin: isAdmin,
          hrVisible: isAdmin,
          todosVisible: isAdmin,
        },
        priority,
        nextAction,
        warnings: [
          ...(finance.error ? [finance.error] : []),
          ...(hr.error ? [hr.error] : []),
          ...(todos.error ? [todos.error] : []),
          ...(automationAttempt && !automationAttempt.ok ? [automationAttempt.error] : []),
        ],
        totals: catalog.totals,
        publicAssets: catalog.publicAssets,
        departments: departmentSummaries(catalog),
        finance,
        hr,
        todos,
        automations,
      }),
    )
  })

  server.get('/ops/catalog', async (request, reply) => {
    if (!(await checkAuthOrInternalService(request, reply))) return
    const parsed = catalogQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      reply
        .status(400)
        .send(error(400, parsed.error.issues[0]?.message ?? '参数错误', 'VALIDATION_FAILED'))
      return
    }
    const catalog = buildCompanyOpsCatalog()
    const result = searchCompanyOpsCatalog(catalog, parsed.data)
    reply.send(
      success({
        totals: catalog.totals,
        publicAssets: catalog.publicAssets,
        departments: departmentSummaries(catalog),
        total: result.total,
        limit: result.limit,
        offset: result.offset,
        items: result.items,
      }),
    )
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
