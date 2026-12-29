// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 税局自动取数守护(2026-12-17 立)。
 *
 * 把「登录态巡检」升级成「登录态巡检 + 真取数」:
 *   遍历所有已托管且状态健康的税局会话 → 用该会话向电子税务局取「税种核定」→
 *   规范化 → 幂等写入该会话归属客户的税种核定表。
 *
 * 失败分两种,处理不同:
 *   - 会话失效(业务码 9999) → 把会话标成 reauth_required,提醒去重新登录;
 *   - 网关拦截 / 网络异常 → 只记日志跳过,不动会话状态(不是会话过期的证据)。
 *
 * 边界:只备台账(核定/日历/草稿),不代提交、不代缴款;申报历史落库后按税局已申报事实
 * 把金额一致的平台任务自动回填为 accepted(对账闭环在 filing-history-reconcile-service);
 * 并按税种核定做申报覆盖体检,疑似漏报期间只记日志/汇总数(filing-coverage-service),不改数据。
 * 开关:FIN_ETAX_SYNC=0 关闭;FIN_ETAX_AUTO_CLOSE=0 关闭自动闭环;FIN_ETAX_SYNC_INTERVAL_MS 调间隔(默认 6 小时)。
 */

import type { FastifyBaseLogger } from 'fastify'

import {
  fetchEtaxFilingHistoryRaw,
  fetchEtaxTaxProfilesRaw,
  normalizeEtaxFilingHistory,
  normalizeEtaxTaxProfiles,
} from '../services/fin-accounting/etax-pull.js'
import {
  resolveClientForVaultSession,
  syncEtaxFilingHistory,
  syncEtaxTaxProfiles,
} from '../services/fin-accounting/etax-sync-service.js'
import { autoCloseFilingTasksFromHistory } from '../services/fin-accounting/filing-history-reconcile-service.js'
import { checkFilingCoverage } from '../services/fin-accounting/filing-coverage-service.js'
import { automationWindow } from '../services/fin-accounting/filing-automation-service.js'
import { ensureFilingCalendar } from '../services/fin-accounting/tax-service.js'
import {
  listTaxSessions,
  markTaxSessionState,
  readTaxSession,
} from '../services/tax-session-vault.js'
import { ymd } from '../utils/ymd.js'

let timer: NodeJS.Timeout | null = null
let firstTimer: NodeJS.Timeout | null = null
let running = false

interface EtaxSyncRunSummary {
  sessions: number
  pulled: number
  created: number
  updated: number
  unchanged: number
  historyFetched: number
  historyInserted: number
  /** 按税局申报历史自动回填为已受理(accepted)的平台任务数 */
  autoClosed: number
  /** 覆盖体检:核定应报但税局历史与平台已受理任务都没有的疑似漏报期间数 */
  missedFiling: number
  needReauth: number
  skipped: number
}

async function runFinEtaxSyncOnce(log: FastifyBaseLogger): Promise<EtaxSyncRunSummary> {
  const summary: EtaxSyncRunSummary = {
    sessions: 0,
    pulled: 0,
    created: 0,
    updated: 0,
    unchanged: 0,
    historyFetched: 0,
    historyInserted: 0,
    autoClosed: 0,
    missedFiling: 0,
    needReauth: 0,
    skipped: 0,
  }
  const today = ymd(new Date())
  const sessions = await listTaxSessions()
  summary.sessions = sessions.length

  for (const s of sessions) {
    if (s.sessionState !== 'healthy') {
      summary.skipped += 1
      continue
    }
    try {
      const { row, creds } = await readTaxSession(s.accountKey)
      if (!row || !creds || !creds.cookies?.length) {
        summary.skipped += 1
        continue
      }
      const res = await fetchEtaxTaxProfilesRaw(creds.cookies)
      if (!res.ok) {
        if (res.reason === 'session_invalid') {
          await markTaxSessionState(
            s.accountKey,
            'reauth_required',
            '自动取数：税局提示会话失效，请在智汇AI内置浏览器重新登录电子税务局',
          )
          summary.needReauth += 1
          log.warn({ accountKey: s.accountKey }, 'fin etax sync: 会话失效,已标记需重新登录')
        } else {
          summary.skipped += 1
          log.warn(
            { accountKey: s.accountKey, reason: res.reason, message: res.message },
            'fin etax sync: 取数未成功,本轮跳过(不改会话状态)',
          )
        }
        continue
      }
      const profiles = normalizeEtaxTaxProfiles(res.items, today)
      if (!profiles.length) {
        summary.skipped += 1
        log.warn({ accountKey: s.accountKey }, 'fin etax sync: 税局回包里没有生效中的税种核定')
        continue
      }
      const target = await resolveClientForVaultSession(s.accountKey, creds)
      if (!target.ok) {
        summary.skipped += 1
        log.warn(
          { accountKey: s.accountKey, reason: target.reason },
          'fin etax sync: 无法确定归属客户',
        )
        continue
      }
      const counts = await syncEtaxTaxProfiles(target.clientId, profiles)
      // 新自动建档的公司刚同步到官方税种核定后，立即补齐当前及未来两个月的申报任务，
      // 不用再等下一轮报税自动化守护扫描；只生成 pending 任务，不生成申报表、不提交。
      try {
        const range = automationWindow(new Date())
        await ensureFilingCalendar(target.clientId, {
          fromMonth: range.fromMonth,
          toMonth: range.toMonth,
        })
      } catch (error) {
        log.warn(
          { clientId: target.clientId, err: (error as Error).message },
          'fin etax sync: 税种核定已同步但申报日历补齐失败，留给报税自动化守护重试',
        )
      }
      summary.pulled += 1
      summary.created += counts.created
      summary.updated += counts.updated
      summary.unchanged += counts.unchanged
      log.info(
        {
          accountKey: s.accountKey,
          clientId: target.clientId,
          matchedBy: target.matchedBy,
          ...counts,
        },
        'fin etax sync: 税种核定已同步',
      )

      // 申报历史:最近 4 个自然年(含今年)的「已申报信息」清单,幂等落库
      const year = new Date().getFullYear()
      const hist = await fetchEtaxFilingHistoryRaw(creds.cookies, `${year - 4}-01-01`, today)
      if (hist.ok) {
        const records = normalizeEtaxFilingHistory(hist.items)
        const ins = await syncEtaxFilingHistory(target.clientId, records)
        summary.historyFetched += records.length
        summary.historyInserted += ins.inserted
        log.info(
          {
            accountKey: s.accountKey,
            clientId: target.clientId,
            fetched: records.length,
            inserted: ins.inserted,
          },
          'fin etax sync: 申报历史已同步',
        )
      } else {
        if (hist.reason === 'session_invalid') {
          await markTaxSessionState(
            s.accountKey,
            'reauth_required',
            '自动取数：税局提示会话失效，请在智汇AI内置浏览器重新登录电子税务局',
          )
          summary.needReauth += 1
        }
        log.warn(
          { accountKey: s.accountKey, reason: hist.reason, message: hist.message },
          'fin etax sync: 申报历史拉取未成功',
        )
      }

      // 税局已申报事实 → 平台任务自动闭环:仅在金额一致(容差 1 分)时回填 accepted,
      // 金额对不上 / 口径不唯一 / 税局查无记录一律不自动改状态。FIN_ETAX_AUTO_CLOSE=0 可关。
      if (process.env.FIN_ETAX_AUTO_CLOSE !== '0') {
        try {
          const closed = await autoCloseFilingTasksFromHistory({ clientId: target.clientId })
          summary.autoClosed += closed.closed
          if (closed.closed > 0 || closed.mismatched > 0 || closed.missingInTax > 0) {
            log.info(
              {
                accountKey: s.accountKey,
                clientId: target.clientId,
                closed: closed.closed,
                closeable: closed.closeable,
                mismatched: closed.mismatched,
                ambiguous: closed.ambiguous,
                missingInTax: closed.missingInTax,
              },
              'fin etax sync: 申报任务自动闭环完成',
            )
          }
        } catch (err) {
          log.warn({ err, accountKey: s.accountKey }, 'fin etax sync: 申报任务自动闭环异常,跳过')
        }
      }

      // 申报覆盖体检:按生效税种核定展开已过截止日的期间,对照刚同步的税局历史与平台已受理任务,
      // 疑似漏报只记日志与汇总数,不改任何数据(处置交人工/AI 核实)。
      try {
        const coverage = await checkFilingCoverage({ clientId: target.clientId, today })
        summary.missedFiling += coverage.summary.missed
        if (coverage.summary.missed > 0) {
          log.warn(
            {
              accountKey: s.accountKey,
              clientId: target.clientId,
              missed: coverage.summary.missed,
              noRecord: coverage.summary.noRecord,
              taskUnfinished: coverage.summary.taskUnfinished,
              samples: coverage.missed.slice(0, 10),
            },
            'fin etax sync: 发现疑似漏报期间,请人工或 AI 核实',
          )
        }
      } catch (err) {
        log.warn({ err, accountKey: s.accountKey }, 'fin etax sync: 申报覆盖体检异常,跳过')
      }
    } catch (err) {
      summary.skipped += 1
      log.warn({ err, accountKey: s.accountKey }, 'fin etax sync: 处理该会话时异常,跳过')
    }
  }

  log.info(summary, 'fin etax sync: 一轮取数完成')
  return summary
}

/** 启动税局自动取数守护;FIN_ETAX_SYNC=0 关闭。 */
export function startFinEtaxSyncWorker(log: FastifyBaseLogger): boolean {
  if (process.env.FIN_ETAX_SYNC === '0') return false
  if (timer) return true
  const intervalMs = Math.max(
    10 * 60_000,
    Number(process.env.FIN_ETAX_SYNC_INTERVAL_MS ?? 6 * 3600_000),
  )
  const firstDelayMs = Math.max(5_000, Number(process.env.FIN_ETAX_SYNC_FIRST_DELAY_MS ?? 90_000))
  const run = () => {
    if (running) return
    running = true
    void runFinEtaxSyncOnce(log)
      .catch((err: unknown) => log.error({ err }, 'fin etax sync: 取数轮询异常'))
      .finally(() => {
        running = false
      })
  }
  firstTimer = setTimeout(run, firstDelayMs)
  firstTimer.unref?.()
  timer = setInterval(run, intervalMs)
  timer.unref?.()
  log.info({ intervalMs, firstDelayMs }, 'fin etax sync: 税局自动取数守护已启动')
  return true
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠