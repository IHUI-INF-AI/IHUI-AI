// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 微信总管推送通道健康巡检（2026-12-28 立）。
 *
 * 立因：2026-12-25 一次长轮询网络抖动把 admin 的 iLink 账号写成 error，之后三天
 * 所有微信推送（告警 / 每日秘书简报 / 审批提醒）静默失败并积压，直到用户自己发现。
 * 账号状态自愈补上之后，还需要一条「旁路」：通道持续不可用时经运维到人的唯一出口
 * （告警邮件 apps/api/scripts/notify-deploy-failure.ts）提醒，不再靠用户碰巧发现。
 *
 * 判定（只看开启了总管通知的 iLink 账号，任一持续超过阈值即告警；同一故障只提醒一次）：
 *  - 账号掉线：status !== 'online' 持续 ≥ 15 分钟；
 *  - 推送被暂停：pushHealth.ready === false 持续 ≥ 45 分钟（通常是一轮互动的主动
 *    消息额度用完，等用户在微信里发一句话或小助手自动续约即可恢复）。
 *
 * 状态落盘到 `.ihui-agent/state/wechat-master-channel-watch.json`，API 重启不会把
 * 「已提醒过」弄丢。恢复健康即清零，下一次真故障重新计。
 */

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = resolve(HERE, '../../../../..')
// wechat-hub → services → src → api（3 层；早先写成 4 层落到 apps，导致找不着邮件出口脚本）
const API_DIR = resolve(HERE, '../../..')
const ALERT_SCRIPT = join(API_DIR, 'scripts', 'notify-deploy-failure.ts')
const TSX_LOADER = join(API_DIR, 'node_modules', 'tsx', 'dist', 'loader.mjs')
const ALERT_MESSAGE_FILE = join(REPO_ROOT, '.ihui-agent', 'tmp', 'wechat-master-channel-watch.md')
const DEFAULT_STATE_FILE = join(
  REPO_ROOT,
  '.ihui-agent',
  'state',
  'wechat-master-channel-watch.json',
)

export const DOWN_THRESHOLD_MS = 15 * 60 * 1000
export const PUSH_BLOCKED_THRESHOLD_MS = 45 * 60 * 1000
/** 告警邮件出口失败后的重试间隔，避免 30s 一轮反复拉起子进程。 */
export const ALERT_RETRY_COOLDOWN_MS = 10 * 60 * 1000

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

export interface MasterChannelAccountRow {
  id: string
  status: string
  backend: string
  metadata: unknown
  lastError?: string | null
}

export interface MasterChannelHealth {
  /** 是否是需要盯的总管账号（开了「接入 AI 总管」且有收件会话）。 */
  master: boolean
  healthy: boolean
  kind: 'down' | 'push-blocked' | null
  reason: string | null
}

/** 纯判断：一个 iLink 账号当前的健康度（导出便于单测）。 */
export function evaluateMasterChannelHealth(row: MasterChannelAccountRow): MasterChannelHealth {
  const metadata = asRecord(row.metadata) ?? {}
  const master = asRecord(metadata.master) ?? {}
  const notifyChatId = typeof master.notifyChatId === 'string' ? master.notifyChatId : ''
  if (master.enabled !== true || !notifyChatId) {
    return { master: false, healthy: true, kind: null, reason: null }
  }
  if (row.status !== 'online') {
    const detail = row.lastError ? `：${String(row.lastError).slice(0, 120)}` : ''
    return {
      master: true,
      healthy: false,
      kind: 'down',
      reason: `账号状态异常（${row.status || 'unknown'}${detail}）`,
    }
  }
  const pushHealth = asRecord(metadata.pushHealth) ?? {}
  if (pushHealth.ready === false) {
    const detail =
      typeof pushHealth.reason === 'string' && pushHealth.reason
        ? pushHealth.reason.slice(0, 160)
        : '平台未给出原因'
    return {
      master: true,
      healthy: false,
      kind: 'push-blocked',
      reason: `主动推送上下文过期（${detail}）`,
    }
  }
  return { master: true, healthy: true, kind: null, reason: null }
}

interface WatchState {
  unhealthySince: number | null
  alertedAt: number | null
  lastAttemptAt: number | null
  lastReason: string | null
}

function emptyState(): WatchState {
  return { unhealthySince: null, alertedAt: null, lastAttemptAt: null, lastReason: null }
}

export function readWatchState(file = DEFAULT_STATE_FILE): WatchState {
  try {
    if (!existsSync(file)) return emptyState()
    const raw = JSON.parse(readFileSync(file, 'utf8')) as Partial<WatchState>
    const num = (value: unknown): number | null =>
      typeof value === 'number' && Number.isFinite(value) ? value : null
    return {
      unhealthySince: num(raw.unhealthySince),
      alertedAt: num(raw.alertedAt),
      lastAttemptAt: num(raw.lastAttemptAt),
      lastReason: typeof raw.lastReason === 'string' ? raw.lastReason : null,
    }
  } catch {
    return emptyState()
  }
}

function writeWatchState(state: WatchState, file = DEFAULT_STATE_FILE): void {
  try {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, JSON.stringify(state, null, 2), 'utf8')
  } catch {
    // 状态写失败只影响计时（下一轮重来），不能反过来阻断巡检
  }
}

/** 经运维到人唯一出口（品牌告警邮件）发一封真实故障提醒。 */
async function notifyViaAlertMail(input: { reason: string; since: number }): Promise<void> {
  if (!existsSync(ALERT_SCRIPT)) throw new Error('找不到告警邮件出口脚本')
  if (!existsSync(TSX_LOADER)) throw new Error('找不到 tsx 加载器，无法拉起告警邮件出口')
  const sinceText = new Date(input.since).toLocaleString('zh-CN', {
    timeZone: 'Asia/Shanghai',
    hour12: false,
  })
  const message = [
    '来源：ihui/wechat-hub 通道健康巡检',
    '',
    '检测到 admin 的微信智联（ClawBot）总管推送通道不可用，已超过告警阈值。',
    `异常开始：${sinceText}（北京时间）`,
    `当前原因：${input.reason}`,
    '',
    '怎么恢复：',
    '1. 在微信里给总管 ClawBot 发任意一句话，刷新主动推送上下文；',
    '2. 如果账号状态异常，打开后台「微信智联」点该账号的连接按钮；',
    '3. 长期办法：在连接器页安装并运行「个人微信小助手」，它会自动续约推送上下文。',
    '',
    '说明：同一故障只提醒一次；通道恢复后再出问题会重新计。',
  ].join('\n')
  mkdirSync(dirname(ALERT_MESSAGE_FILE), { recursive: true })
  writeFileSync(ALERT_MESSAGE_FILE, message, 'utf8')
  // 用绝对 file:// 的 tsx loader（与 run-api.ps1 同款），不依赖 cwd 的模块解析
  const args = [
    '--import',
    pathToFileURL(TSX_LOADER).href,
    ALERT_SCRIPT,
    '--title',
    '微信总管推送通道中断',
    '--severity',
    'critical',
    '--source',
    'ihui/wechat-hub-watch',
    '--alert-id',
    'wechat-master-channel-unavailable',
    '--dedupe-hours',
    '1',
    '--message-file',
    ALERT_MESSAGE_FILE,
    '--strict',
  ]
  await new Promise<void>((resolvePromise, reject) => {
    const child = spawn(process.execPath, args, {
      cwd: API_DIR,
      windowsHide: true,
      stdio: ['ignore', 'ignore', 'pipe'],
    })
    let stderr = ''
    child.stderr?.on('data', (chunk: Buffer) => {
      if (stderr.length < 600) stderr += String(chunk)
    })
    const timer = setTimeout(() => {
      try {
        child.kill()
      } catch {
        /* 已退出 */
      }
      reject(new Error('告警邮件出口超时'))
    }, 90_000)
    child.on('error', (error) => {
      clearTimeout(timer)
      reject(error)
    })
    child.on('exit', (code) => {
      clearTimeout(timer)
      if (code === 0) resolvePromise()
      else {
        const tail = stderr.trim().replace(/\s+/g, ' ').slice(0, 200)
        reject(new Error(`告警邮件出口退出码 ${String(code)}${tail ? `：${tail}` : ''}`))
      }
    })
  })
}

export interface MasterChannelWatchResult {
  unhealthy: boolean
  alerted: boolean
  reason: string
}

export interface CheckMasterChannelOptions {
  now?: number
  stateFile?: string
  notify?: (input: { reason: string; since: number }) => Promise<void> | void
  /** 发信失败时回调原因（由调用方写日志，方便定位告警通道本身的问题）。 */
  onNotifyFailure?: (error: string) => void
  downThresholdMs?: number
  pushBlockedThresholdMs?: number
  retryCooldownMs?: number
}

/**
 * 30 秒一轮的巡检入口：纯逻辑 + 可注入 notify / state 文件，便于单测。
 * 同一段持续不健康只提醒一次；恢复健康即清零。
 */
export async function checkMasterChannelHealth(
  rows: MasterChannelAccountRow[],
  options: CheckMasterChannelOptions = {},
): Promise<MasterChannelWatchResult> {
  const now = options.now ?? Date.now()
  const stateFile = options.stateFile ?? DEFAULT_STATE_FILE
  const state = readWatchState(stateFile)
  const assessed = rows.map(evaluateMasterChannelHealth).filter((item) => item.master)
  const bad = assessed.filter((item) => !item.healthy)
  if (bad.length === 0) {
    if (
      state.unhealthySince !== null ||
      state.alertedAt !== null ||
      state.lastAttemptAt !== null ||
      state.lastReason !== null
    ) {
      writeWatchState(emptyState(), stateFile)
    }
    return { unhealthy: false, alerted: false, reason: '' }
  }
  const since = state.unhealthySince ?? now
  const down = bad.some((item) => item.kind === 'down')
  const threshold = down
    ? (options.downThresholdMs ?? DOWN_THRESHOLD_MS)
    : (options.pushBlockedThresholdMs ?? PUSH_BLOCKED_THRESHOLD_MS)
  const reason = bad
    .map((item) => item.reason)
    .filter((item): item is string => Boolean(item))
    .join('；')
  const retryCooldown = options.retryCooldownMs ?? ALERT_RETRY_COOLDOWN_MS
  let alerted = state.alertedAt !== null
  let lastAttemptAt = state.lastAttemptAt
  if (!alerted && now - since >= threshold) {
    const mayRetry =
      lastAttemptAt === null || now - lastAttemptAt >= retryCooldown || now < lastAttemptAt
    if (mayRetry) {
      lastAttemptAt = now
      try {
        await (options.notify ?? notifyViaAlertMail)({ reason, since })
        alerted = true
      } catch (error) {
        // 发信失败不标已告警：冷却后下一轮重试
        options.onNotifyFailure?.(error instanceof Error ? error.message : String(error))
      }
    }
  }
  writeWatchState(
    {
      unhealthySince: since,
      alertedAt: alerted ? (state.alertedAt ?? lastAttemptAt ?? now) : null,
      lastAttemptAt,
      lastReason: reason,
    },
    stateFile,
  )
  return { unhealthy: true, alerted, reason }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
