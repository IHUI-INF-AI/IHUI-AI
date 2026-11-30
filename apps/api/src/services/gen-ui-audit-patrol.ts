// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 生成式 UI 审计账本的进程内巡检（第三十二轮补充）。
 *
 * 目标不是把本地 JSONL 变成 WORM，而是补上「总览只有打开页面才刷新」的边界：
 * - API 进程按固定间隔重新跑一遍跨页总览；
 * - 结果持久化到 configs 的 admin_page_spec_audit_patrol.last；
 * - 有异常时写结构化 warn，并在配置了 GEN_UI_AUDIT_ALERT_WEBHOOK 时 POST 一条 JSON；
 * - 管理台可读最近一次结果，也可手动触发一次。
 *
 * 边界：这是单 API 进程内的定时器，不是分布式调度器；多实例会各跑一份。
 * 没有跨主机副本比对，也没有外部 WORM/TSA。
 */
import { findConfigByKey, createConfig, updateConfig } from '../db/system-queries.js'
import { logger } from '../utils/logger.js'
import { getProcessRole } from '../utils/process-role.js'

export const AUDIT_PATROL_CONFIG_KEY = 'admin_page_spec_audit_patrol.last'
export const AUDIT_PATROL_KEY_PREFIX = 'admin_page_spec_audit_patrol.'

const DEFAULT_INTERVAL_MS = 5 * 60_000
const MIN_INTERVAL_MS = 10_000
const MAX_PERSISTED_ISSUES = 50

export type AuditPatrolTrigger = 'scheduler' | 'manual'

export interface AuditPatrolIssue {
  specId: string | null
  status: string
  message: string
}

export interface AuditPatrolState {
  version: 1
  checkedAt: string
  durationMs: number
  trigger: AuditPatrolTrigger
  databasePages: number
  ledgerFiles: number
  total: number
  okCount: number
  issueCount: number
  issues: AuditPatrolIssue[]
  error: string | null
}

export interface AuditPatrolSettings {
  enabled: boolean
  intervalMs: number
}

export interface AuditPatrolStatus extends AuditPatrolSettings {
  last: AuditPatrolState | null
}

/** 巡检采集函数：由路由提供，服务层不直接依赖 Fastify 路由。 */
export interface AuditPatrolOverview {
  generatedAt: string
  ledgerFiles: number
  databasePages: number
  total: number
  okCount: number
  issueCount: number
  items: Array<{ specId: string | null; status: string; message: string }>
}

export type AuditPatrolCollector = () => Promise<AuditPatrolOverview>

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object'
}

function parsePatrolState(raw: string | null | undefined): AuditPatrolState | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as unknown
    if (!isRecord(value)) return null
    const checkedAt = typeof value['checkedAt'] === 'string' ? value['checkedAt'] : ''
    if (!checkedAt) return null
    if (value['version'] !== 1) return null
    const trigger = value['trigger'] === 'scheduler' ? 'scheduler' : 'manual'
    const issues = Array.isArray(value['issues'])
      ? value['issues']
          .filter(isRecord)
          .map((issue) => ({
            specId: typeof issue['specId'] === 'string' ? issue['specId'] : null,
            status: typeof issue['status'] === 'string' ? issue['status'] : 'corrupt',
            message: typeof issue['message'] === 'string' ? issue['message'] : '',
          }))
      : []
    return {
      version: 1,
      checkedAt,
      durationMs: Number.isFinite(value['durationMs']) ? Number(value['durationMs']) : 0,
      trigger,
      databasePages: Number.isFinite(value['databasePages']) ? Number(value['databasePages']) : 0,
      ledgerFiles: Number.isFinite(value['ledgerFiles']) ? Number(value['ledgerFiles']) : 0,
      total: Number.isFinite(value['total']) ? Number(value['total']) : 0,
      okCount: Number.isFinite(value['okCount']) ? Number(value['okCount']) : 0,
      issueCount: Number.isFinite(value['issueCount']) ? Number(value['issueCount']) : 0,
      issues,
      error: typeof value['error'] === 'string' ? value['error'] : null,
    }
  } catch {
    return null
  }
}

/** 从环境变量解析巡检开关；NODE_ENV=test 默认关闭，避免单测后台写库。 */
export function getAuditPatrolSettings(env: NodeJS.ProcessEnv = process.env): AuditPatrolSettings {
  const raw = env.GEN_UI_AUDIT_PATROL_INTERVAL_MS?.trim()
  if (raw === undefined || raw === '') {
    if (env.NODE_ENV === 'test') return { enabled: false, intervalMs: 0 }
    return { enabled: true, intervalMs: DEFAULT_INTERVAL_MS }
  }
  const parsed = Number(raw)
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return { enabled: false, intervalMs: 0 }
  }
  return { enabled: true, intervalMs: Math.max(MIN_INTERVAL_MS, Math.floor(parsed)) }
}

/** 读取最近一次巡检结果；配置损坏或不存在时返回 null，不影响页面其余部分。 */
export async function readAuditPatrolState(): Promise<AuditPatrolState | null> {
  const row = await findConfigByKey(AUDIT_PATROL_CONFIG_KEY)
  return parsePatrolState(row?.value)
}

export async function getAuditPatrolStatus(): Promise<AuditPatrolStatus> {
  const settings = getAuditPatrolSettings()
  return { ...settings, last: await readAuditPatrolState() }
}

async function persistPatrolState(state: AuditPatrolState): Promise<void> {
  const value = JSON.stringify(state)
  const existing = await findConfigByKey(AUDIT_PATROL_CONFIG_KEY)
  if (existing) {
    await updateConfig(existing.id, {
      value,
    })
    return
  }
  await createConfig({
    key: AUDIT_PATROL_CONFIG_KEY,
    value,
    type: 'json',
    category: 'gen-ui',
    description: '生成式 UI 审计账本最近一次巡检结果（服务端写入，管理台只读）',
  })
}

async function sendPatrolWebhook(state: AuditPatrolState): Promise<void> {
  const webhook = process.env.GEN_UI_AUDIT_ALERT_WEBHOOK?.trim()
  if (!webhook) return
  try {
    const response = await fetch(webhook, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        event: 'gen_ui_audit_patrol_issue',
        checkedAt: state.checkedAt,
        issueCount: state.issueCount,
        issues: state.issues.slice(0, 10),
      }),
      signal: AbortSignal.timeout(5_000),
    })
    if (!response.ok) {
      logger.warn('[gen-ui-audit-patrol] 告警 webhook 返回非 2xx', {
        status: response.status,
      })
    }
  } catch (error) {
    logger.warn('[gen-ui-audit-patrol] 告警 webhook 发送失败', {
      err: error instanceof Error ? error.message : String(error),
    })
  }
}

function errorMessage(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).slice(0, 500)
}

/**
 * 跑一次巡检并落库。采集失败也返回一条带 error 的状态，页面仍能显示“上次巡检失败”。
 */
export async function runAuditPatrolOnce(
  collect: AuditPatrolCollector,
  trigger: AuditPatrolTrigger,
): Promise<AuditPatrolState> {
  const startedAt = Date.now()
  let state: AuditPatrolState
  try {
    const overview = await collect()
    const issues = overview.items
      .filter((item) => item.status !== 'ok')
      .slice(0, MAX_PERSISTED_ISSUES)
      .map((item) => ({
        specId: item.specId,
        status: item.status,
        message: item.message,
      }))
    state = {
      version: 1,
      checkedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
      trigger,
      databasePages: overview.databasePages,
      ledgerFiles: overview.ledgerFiles,
      total: overview.total,
      okCount: overview.okCount,
      issueCount: overview.issueCount,
      issues,
      error: null,
    }
  } catch (error) {
    state = {
      version: 1,
      checkedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
      trigger,
      databasePages: 0,
      ledgerFiles: 0,
      total: 0,
      okCount: 0,
      issueCount: 0,
      issues: [],
      error: errorMessage(error),
    }
    logger.warn('[gen-ui-audit-patrol] 巡检采集失败', { err: state.error })
  }

  try {
    await persistPatrolState(state)
  } catch (error) {
    logger.warn('[gen-ui-audit-patrol] 巡检结果落库失败', {
      err: error instanceof Error ? error.message : String(error),
    })
  }

  if (state.issueCount > 0) {
    logger.warn('[gen-ui-audit-patrol] 发现账本异常', {
      checkedAt: state.checkedAt,
      issueCount: state.issueCount,
      issues: state.issues.slice(0, 5),
    })
    void sendPatrolWebhook(state)
  }

  return state
}

export interface AuditPatrolHandle {
  stop: () => void
}

/**
 * 启动进程内巡检。worker 进程不启动；interval <= 0 时不启动。
 * 首次巡检延迟 5s，避免和 API 启动期的数据库/迁移抢资源。
 */
export function startAuditPatrol(collect: AuditPatrolCollector): AuditPatrolHandle {
  const settings = getAuditPatrolSettings()
  if (!settings.enabled || getProcessRole() !== 'api') {
    return { stop: () => undefined }
  }

  let inFlight = false
  let interval: NodeJS.Timeout | null = null

  const tick = async (): Promise<void> => {
    if (inFlight) return
    inFlight = true
    try {
      await runAuditPatrolOnce(collect, 'scheduler')
    } catch (error) {
      logger.warn('[gen-ui-audit-patrol] 定时巡检异常', {
        err: error instanceof Error ? error.message : String(error),
      })
    } finally {
      inFlight = false
    }
  }

  const initial = setTimeout(() => {
    void tick()
    interval = setInterval(() => void tick(), settings.intervalMs)
    interval.unref()
  }, 5_000)
  initial.unref()

  return {
    stop: () => {
      clearTimeout(initial)
      if (interval) clearInterval(interval)
      interval = null
    },
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
