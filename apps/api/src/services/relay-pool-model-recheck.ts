// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​​​​‌‍‍​‌​‌​‌​‌‍‍​‌​​​​​‌‍‍​​‌‌​‌‌​‍‍​​‌‌​​‌​‍‍​​‌​‌‌‌​‍‍​​‌​‌‌​‍‍​​‌‌‌‌​​‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌​‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​‌​​‌​‌​⁠

/**
 * 号池 down 模型低频主动复测(2027-01-01 立)。
 *
 * 立因:relay-pool-model-health 原设计是被动 404 信号 + 20 分钟 TTL fail-open,
 * 到期后未拿到任何成功证据就把模型放回选择器 —— 用户会再次点到坏模型。
 * 新规则:down 结论不再自动过期;到期后由本模块每 5 分钟扫一次,对到期的 down
 * 模型用该平台可调度账号发一次最小非流式 chat(maxTokens=1):
 * - 成功 → recordModelSuccess 清除 down,模型重新进入选择器;
 * - 失败/超时/空回包/无可用账号 → 保持 down,并重新计时 20 分钟后再试。
 *
 * 设计约束:
 * - 复用真实适配器(含账号凭据解密/代理选择),不走转发器记账与罚号链路,
 *   探测本身不写账号用量、不冷却账号、不改账号健康。
 * - 仅针对 down 模型(正常情况下极少),单轮最多 5 条、每条最多试 2 个可用号,
 *   避免给上游和号池增加常态压力。
 * - 只认成功证据:任何失败(含鉴权/网络等未判定)都不放行,宁可不显示也不误报可用。
 */

import { logger } from '../utils/logger.js'
import { errorMessage } from '@ihui/shared/utils/error-messages'
import {
  flushPoolModelHealthPersistence,
  listDueDownPoolModelEntries,
  markDownModelRecheckAttempt,
  recordModelSuccess,
  syncPoolModelHealthFromSharedState,
  type PoolModelProbeOutcome,
} from './relay-pool-model-health.js'
import { getAccountsCooldownState, tryAcquireSharedLock } from './relay-account-shared-state.js'

export const POOL_MODEL_RECHECK_TICK_MS = 5 * 60 * 1000
/** 账号冷却/临时网络/上游 5xx 等未判定失败:5 分钟后下一拍即可重试,不按模型级失败长藏 20 分钟。 */
export const POOL_MODEL_RECHECK_TRANSIENT_RETRY_MS = 5 * 60 * 1000
const POOL_MODEL_RECHECK_TRANSIENT_KINDS = new Set([
  'no_account',
  'probe_error',
  'auth',
  'credit',
  'session_dead',
  'risk',
  'rate',
  'network',
  'timeout',
  'server',
  'parse',
])
const POOL_MODEL_RECHECK_MAX_PER_TICK = 5
const POOL_MODEL_RECHECK_MAX_ACCOUNTS = 2
const POOL_MODEL_RECHECK_TIMEOUT_MS = 15_000
/** 跨实例复测互斥锁:覆盖 2 个账号顺序复测的最坏耗时(2×15s)并留余量。 */
const POOL_MODEL_RECHECK_LOCK_TTL_MS = 60_000

export type PoolModelRecheckProbe = (
  providerCode: string,
  probeModel: string,
) => Promise<PoolModelProbeOutcome>

export interface PoolModelRecheckSummary {
  checked: number
  recovered: number
  stillDown: number
  errors: number
}

/**
 * 2027-01-01:复测候选先剔除当前处于通用冷却/额度冷却的账号。
 * DB 的可调度条件看不到 Redis 里的临时冷却;如果排序前两名恰好都在冷却
 * (限流/额度用尽),复测会拿注定失败的号去打上游,把本来可用的模型继续判 down
 * 并再藏 20 分钟。这里只剔除真实冷却中的号,全在冷却则本轮不探测,下一拍或到期再试。
 */
export function excludeCoolingRecheckRows<T extends { id: string }>(
  rows: T[],
  cooling: {
    account: ReadonlyMap<string, number>
    credit: ReadonlyMap<string, number>
  },
): T[] {
  return rows.filter((row) => !cooling.account.has(row.id) && !cooling.credit.has(row.id))
}

/**
 * 默认复测执行器:按平台取最多 2 个可调度账号,逐个做最小 chat;
 * 任一账号成功即返回 ok=true(说明模型本身可服务),全部失败返回最后一个结论。
 */
async function probePoolModelDefault(
  providerCode: string,
  probeModel: string,
): Promise<PoolModelProbeOutcome> {
  const [
    { dbRead },
    { aiRelayAccountPool },
    { and, eq },
    { accountSchedulableCondition },
    { decryptAccountCredentials, sortModelProbeAccounts },
    { pickProxyForAccount },
    { resolveProviderUpstreamModelForProbe },
    { probePoolModelOnAccount },
  ] = await Promise.all([
    import('../db/index.js'),
    import('@ihui/database'),
    import('drizzle-orm'),
    import('./relay-account-pool-scheduler.js'),
    import('./relay-account-pool-service.js'),
    import('./relay-proxy-pool.js'),
    import('./relay-account-forwarder.js'),
    import('./relay-live-probe.js'),
  ])
  const rows = await dbRead
    .select()
    .from(aiRelayAccountPool)
    .where(and(eq(aiRelayAccountPool.providerCode, providerCode), accountSchedulableCondition()))
  if (rows.length === 0) {
    return { ok: false, kind: 'no_account', error: `平台 ${providerCode} 无可用账号` }
  }
  // 剔除共享冷却中的账号(通用冷却 + 额度冷却),避免拿注定被上游拒的号做复测。
  let probeRows = rows
  try {
    const cooling = await getAccountsCooldownState(rows.map((row) => row.id))
    probeRows = excludeCoolingRecheckRows(rows, cooling)
  } catch {
    // 冷却表读取失败按未冷却处理,不阻断复测(探测本身有超时与失败兜底)
  }
  if (probeRows.length === 0) {
    return { ok: false, kind: 'no_account', error: `平台 ${providerCode} 可调度账号均在冷却中` }
  }
  // 复用清单探测的候选号健康度排序(单一真相源):先取全部可调度号排序再截前 2,
  // 不能先 LIMIT 2 再排序 —— 否则排在前面的降级/旧票坏号会占满名额,后面可用的好号
  // 永远轮不到复测,已被真实流量证明可用的模型会被长期误隐藏。
  const orderedRows = sortModelProbeAccounts(probeRows).slice(0, POOL_MODEL_RECHECK_MAX_ACCOUNTS)
  // 2027-01-01:探测模型名必须与真实转发同源(别名/平台登记名/model-wire),不能只剥前缀,
  // 否则各端口拼法不同或配置了映射的模型复测一直打错名字,会被永久误隐藏。
  const upstreamModel = await resolveProviderUpstreamModelForProbe(providerCode, probeModel)
  let last: PoolModelProbeOutcome = { ok: false, kind: 'none', error: '未执行复测' }
  for (const row of orderedRows) {
    try {
      const credentials = decryptAccountCredentials(row)
      const proxyUrl = await pickProxyForAccount({ id: row.id, proxyUrl: row.proxyUrl })
      const outcome = await probePoolModelOnAccount(providerCode, row, credentials, upstreamModel, {
        timeoutMs: POOL_MODEL_RECHECK_TIMEOUT_MS,
        proxyUrl,
      })
      last = {
        ok: outcome.ok,
        kind: outcome.kind,
        ...(outcome.error ? { error: outcome.error } : {}),
      }
      if (outcome.ok) return last
    } catch (err) {
      last = { ok: false, kind: 'probe_error', error: errorMessage(err) }
    }
  }
  return last
}

/**
 * 扫一轮到期的 down 模型并复测。可注入 probe 便于单测,不碰 DB/网络。
 * 复测前先 markDownModelRecheckAttempt 重新计时,即使中途抛错也不会每轮重复打。
 */
export async function recheckDuePoolModels(
  opts: {
    now?: number
    maxEntries?: number
    probe?: PoolModelRecheckProbe
  } = {},
): Promise<PoolModelRecheckSummary> {
  const now = opts.now ?? Date.now()
  const maxEntries = opts.maxEntries ?? POOL_MODEL_RECHECK_MAX_PER_TICK
  const probe = opts.probe ?? probePoolModelDefault
  // 先从 Redis 同步共享 down 态:重启/蓝绿切换后依然知道哪些模型要复测。
  await syncPoolModelHealthFromSharedState()
  const due = listDueDownPoolModelEntries(now, maxEntries)
  const summary: PoolModelRecheckSummary = { checked: 0, recovered: 0, stillDown: 0, errors: 0 }
  for (const entry of due) {
    // 活跃色/待命色都跑着调度器:共享锁只允许一个实例真正探测,避免重复打上游。
    const lock = await tryAcquireSharedLock(
      `model-health-recheck:${entry.providerCode}:${entry.modelId}`,
      POOL_MODEL_RECHECK_LOCK_TTL_MS,
      { failClosed: true },
    )
    if (!lock) continue
    try {
      summary.checked += 1
      markDownModelRecheckAttempt(entry.providerCode, entry.probeModel, now)
      await flushPoolModelHealthPersistence()
      try {
        const outcome = await probe(entry.providerCode, entry.probeModel)
        if (outcome.ok) {
          recordModelSuccess(entry.providerCode, entry.probeModel)
          summary.recovered += 1
        } else {
          summary.stillDown += 1
          if (POOL_MODEL_RECHECK_TRANSIENT_KINDS.has(outcome.kind)) {
            markDownModelRecheckAttempt(
              entry.providerCode,
              entry.probeModel,
              now,
              POOL_MODEL_RECHECK_TRANSIENT_RETRY_MS,
            )
            await flushPoolModelHealthPersistence()
          }
        }
      } catch (err) {
        summary.errors += 1
        summary.stillDown += 1
        logger.warn('[relay-pool-model-recheck] 复测异常,保持 down', {
          providerCode: entry.providerCode,
          modelId: entry.modelId,
          error: errorMessage(err),
        })
      } finally {
        await flushPoolModelHealthPersistence()
      }
    } finally {
      await lock.release().catch(() => {})
    }
  }
  if (summary.checked > 0) {
    logger.info(
      `[relay-pool-model-recheck] 到期复测 ${summary.checked} 条:恢复 ${summary.recovered},` +
        ` 仍 down ${summary.stillDown},异常 ${summary.errors}`,
    )
  }
  return summary
}

let recheckTimer: ReturnType<typeof setInterval> | null = null
let recheckInFlight = false

function runRecheckTick(): void {
  if (recheckInFlight) return
  recheckInFlight = true
  void recheckDuePoolModels()
    .catch((err: unknown) => {
      logger.warn('[relay-pool-model-recheck] 本轮复测异常', { err })
    })
    .finally(() => {
      recheckInFlight = false
    })
}

/** 启动每 5 分钟一轮的低频复测定时器(幂等,timer unref 不阻止进程退出) */
export function startRelayPoolModelRecheckScheduler(
  intervalMs: number = POOL_MODEL_RECHECK_TICK_MS,
): void {
  if (recheckTimer) return
  // 启动即补跑一轮:重启/切流恢复的共享 down 态若已到期,不必再等 5 分钟首轮。
  runRecheckTick()
  recheckTimer = setInterval(runRecheckTick, intervalMs)
  recheckTimer.unref?.()
}

/** 停止复测定时器(进程优雅退出时调用) */
export function stopRelayPoolModelRecheckScheduler(): void {
  if (!recheckTimer) return
  clearInterval(recheckTimer)
  recheckTimer = null
}
