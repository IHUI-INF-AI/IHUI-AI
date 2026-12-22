/**
 * Magpie 余额历史（2026-12-22 第 260 批，对标 Magpie `balance-history.json` 与 Key 余额趋势）。
 *
 * 平台每个 Provider 的 API Key 池会在配额快照里给出数值余额；本模块把余额按
 * 「Provider + Key」采样成时间点，落盘到 `IHUI_MAGPIE_ADMIN_DIR/balance-history.json`
 * （默认 `~/.ihui-relay/magpie-admin`），只存时间与数值，不存 Key、Token 或账号凭据。
 *
 * 采样与趋势算法对齐 Magpie `internal/provider/balance_history.go`：
 * - 45 天保留、单 Key 最多 4000 点；
 * - 同值连续点只保留首尾，5 分钟内且余额不升则覆盖最后一点（保留充值/首次消费拐点）；
 * - 趋势窗口 14 天，最近 7 天用最小二乘拟合；至少 3 点且跨度 ≥ 24 小时才给拟合；
 * - 30 分钟内确认回落的微小上跳视为抖动，不计入拟合；充值等确认上跳会清空拟合重新起算；
 * - 最新点 ≤ 0 不给耗尽时间，预测耗尽最远 365 天。
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { magpieAdminDir } from './relay-magpie-account-groups.js'

export interface MagpieBalancePoint {
  at: string
  amount: number
}

export interface MagpieBalanceTrend {
  points: MagpieBalancePoint[]
  fitFrom?: string
  fitStart?: number
  fitNow?: number
  perDay?: number
  runsOut?: string
}

export interface BalanceHistoryProviderInput {
  id: string
  keyList?: Array<{
    id?: string
    name?: string
    balance?: unknown
  }>
}

type BalanceHistoryFile = Record<string, MagpieBalancePoint[]>

export const BALANCE_HISTORY_KEPT_MS = 45 * 24 * 60 * 60 * 1000
export const BALANCE_HISTORY_MAX_POINTS = 4000
export const BALANCE_HISTORY_GAP_MS = 5 * 60 * 1000
export const BALANCE_HISTORY_SHOW_SPAN_MS = 14 * 24 * 60 * 60 * 1000
export const BALANCE_HISTORY_FIT_SPAN_MS = 7 * 24 * 60 * 60 * 1000
export const BALANCE_HISTORY_FIT_POINTS = 3
export const BALANCE_HISTORY_FIT_MIN_MS = 24 * 60 * 60 * 1000
export const BALANCE_HISTORY_BUMP_SPAN_MS = 30 * 60 * 1000
export const BALANCE_HISTORY_BUMP_SHARE = 0.001
export const BALANCE_HISTORY_RUNS_OUT_MAX_MS = 365 * 24 * 60 * 60 * 1000

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function finiteNumber(value: unknown): number | null {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

function isoSeconds(ms: number): string {
  return new Date(Math.floor(ms / 1000) * 1000).toISOString().replace('.000Z', 'Z')
}

function pointTimeMs(point: MagpieBalancePoint): number {
  return Date.parse(point.at)
}

function parseTimeMs(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value < 1e12 ? Math.trunc(value * 1000) : Math.trunc(value)
  }
  if (typeof value !== 'string') return null
  const text = value.trim()
  if (!text) return null
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    const n = Number(text)
    if (!Number.isFinite(n)) return null
    return n < 1e12 ? Math.trunc(n * 1000) : Math.trunc(n)
  }
  const ms = Date.parse(text)
  return Number.isFinite(ms) ? ms : null
}

function round4(value: number): number {
  return Math.round(value * 1e4) / 1e4
}

export function balanceHistoryFilePath(): string {
  return path.join(magpieAdminDir(), 'balance-history.json')
}

/** 余额历史键：Provider + Key id，与账号窗口历史（provider|user）分开命名空间。 */
export function balanceHistoryAccountKey(providerId: string, keyId: string): string {
  return `${providerId.trim()}|key:${keyId.trim().toLowerCase()}`
}

/** 余额趋势查找键：与配额条目/卡片的 `provider/keyId` 对应。 */
export function balanceHistoryLookupKey(providerId: string, keyId: string): string {
  return `${providerId.trim()}|${keyId.trim()}`
}

function sanitizePoint(raw: unknown): MagpieBalancePoint | null {
  const r = asRecord(raw)
  const atMs = parseTimeMs(r.at)
  const amount = finiteNumber(r.amount)
  if (atMs === null || amount === null) return null
  return { at: isoSeconds(atMs), amount: round4(amount) }
}

function sanitizeHistory(raw: unknown): BalanceHistoryFile {
  const out: BalanceHistoryFile = {}
  for (const [key, pointsRaw] of Object.entries(asRecord(raw))) {
    if (!Array.isArray(pointsRaw)) continue
    const points = pointsRaw
      .map(sanitizePoint)
      .filter((p): p is MagpieBalancePoint => p !== null)
      .sort((a, b) => pointTimeMs(a) - pointTimeMs(b))
    if (points.length > 0) out[key] = points
  }
  return out
}

async function readHistory(): Promise<BalanceHistoryFile> {
  const file = balanceHistoryFilePath()
  let raw: string
  try {
    raw = await fs.readFile(file, 'utf8')
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return {}
    throw err
  }
  if (!raw.trim()) return {}
  try {
    return sanitizeHistory(JSON.parse(raw))
  } catch {
    // 保留损坏原文件以便排查，不把坏 JSON 当历史继续写回去。
    try {
      await fs.rename(file, `${file}.corrupt-${Date.now()}`)
    } catch {
      // 改名失败也不阻塞后续读取，按空历史返回。
    }
    return {}
  }
}

async function writeHistory(history: BalanceHistoryFile): Promise<void> {
  const file = balanceHistoryFilePath()
  await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 })
  const tmp = `${file}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`
  try {
    await fs.writeFile(tmp, JSON.stringify(history), { encoding: 'utf8', mode: 0o600 })
    await fs.rename(tmp, file)
  } catch (err) {
    try {
      await fs.rm(tmp, { force: true })
    } catch {
      // 清理临时文件失败不覆盖原始写入错误。
    }
    throw err
  }
}

export function addBalancePoint(
  points: MagpieBalancePoint[],
  next: MagpieBalancePoint,
): MagpieBalancePoint[] {
  const k = points.length
  if (k > 0 && !(pointTimeMs(next) > pointTimeMs(points[k - 1]!))) return points
  const out = points.slice()
  if (k >= 2) {
    const p1 = out[k - 2]!
    const p2 = out[k - 1]!
    const flat = next.amount === p2.amount && p2.amount === p1.amount
    // 5 分钟内的下降段只移动最后一点；同值连续点也折叠到最后一点，充值/首次消费拐点仍保留。
    if (
      flat ||
      (pointTimeMs(next) - pointTimeMs(p1) < BALANCE_HISTORY_GAP_MS &&
        next.amount <= p2.amount &&
        p2.amount <= p1.amount)
    ) {
      out[k - 1] = next
      return out
    }
  }
  out.push(next)
  return out
}

function pruneHistory(history: BalanceHistoryFile, nowMs: number): boolean {
  const cut = nowMs - BALANCE_HISTORY_KEPT_MS
  let changed = false
  for (const [key, points] of Object.entries(history)) {
    let kept = points.filter((p) => pointTimeMs(p) >= cut)
    if (kept.length > BALANCE_HISTORY_MAX_POINTS) {
      kept = kept.slice(kept.length - BALANCE_HISTORY_MAX_POINTS)
    }
    if (kept.length !== points.length) changed = true
    if (kept.length === 0) {
      delete history[key]
      changed = true
    } else history[key] = kept
  }
  return changed
}

function balanceEntries(
  providers: BalanceHistoryProviderInput[],
  nowMs: number,
): Array<{ key: string; point: MagpieBalancePoint }> {
  const at = isoSeconds(nowMs)
  const out: Array<{ key: string; point: MagpieBalancePoint }> = []
  for (const provider of providers) {
    const providerId = String(provider.id ?? '').trim()
    if (!providerId) continue
    for (const key of provider.keyList ?? []) {
      const keyId = String(key.id ?? key.name ?? '').trim()
      const balance = finiteNumber(key.balance)
      if (!keyId || balance === null) continue
      out.push({
        key: balanceHistoryAccountKey(providerId, keyId),
        point: { at, amount: round4(balance) },
      })
    }
  }
  return out
}

async function recordNow(providers: BalanceHistoryProviderInput[], nowMs: number): Promise<void> {
  const entries = balanceEntries(providers, nowMs)
  if (entries.length === 0) return
  const history = await readHistory()
  let changed = false
  for (const entry of entries) {
    const before = history[entry.key] ?? []
    const after = addBalancePoint(before, entry.point)
    if (after === before) continue
    history[entry.key] = after
    changed = true
  }
  changed = pruneHistory(history, nowMs) || changed
  if (!changed) return
  await writeHistory(history)
}

let recordQueue: Promise<void> = Promise.resolve()

/** 把当前 provider 的 Key 余额快照追加进余额历史；同进程写操作串行。 */
export function recordMagpieBalanceHistory(
  providers: BalanceHistoryProviderInput[],
  nowMs: number = Date.now(),
): Promise<void> {
  const task = recordQueue.then(() => recordNow(providers, nowMs))
  recordQueue = task.catch(() => {})
  return task
}

/** 只保留最近一次充值后的下降段参与拟合；确认的短暂上跳保留在曲线里但不参与拟合。 */
function balanceFitReadings(points: MagpieBalancePoint[]): MagpieBalancePoint[] {
  const fit: MagpieBalancePoint[] = []
  for (let i = 0; i < points.length; i += 1) {
    let point = points[i]!
    if (fit.length > 0 && point.amount > fit[fit.length - 1]!.amount) {
      const baseline = fit[fit.length - 1]!.amount
      const ceiling = baseline + Math.abs(baseline) * BALANCE_HISTORY_BUMP_SHARE
      const deadline = pointTimeMs(point) + BALANCE_HISTORY_BUMP_SPAN_MS
      if (point.amount <= ceiling) {
        for (let j = i + 1; j < points.length; j += 1) {
          const candidate = points[j]!
          if (pointTimeMs(candidate) > deadline || candidate.amount > ceiling) break
          if (candidate.amount <= baseline) {
            i = j
            point = candidate
            break
          }
        }
      }
      if (point.amount > baseline) fit.length = 0
    }
    fit.push(point)
  }
  return fit
}

export function computeMagpieBalanceTrend(
  points: MagpieBalancePoint[],
  nowMs: number = Date.now(),
): MagpieBalanceTrend | null {
  const showCut = nowMs - BALANCE_HISTORY_SHOW_SPAN_MS
  const shown = points.filter((p) => pointTimeMs(p) >= showCut)
  if (shown.length < 2) return null
  const trend: MagpieBalanceTrend = { points: shown.map((p) => ({ ...p })) }
  const fitStartCut = nowMs - BALANCE_HISTORY_FIT_SPAN_MS
  const fit = balanceFitReadings(shown.filter((p) => pointTimeMs(p) >= fitStartCut))
  if (
    fit.length < BALANCE_HISTORY_FIT_POINTS ||
    pointTimeMs(fit[fit.length - 1]!) - pointTimeMs(fit[0]!) < BALANCE_HISTORY_FIT_MIN_MS
  ) {
    return trend
  }
  const t0 = pointTimeMs(fit[0]!)
  let sx = 0
  let sy = 0
  let sxx = 0
  let sxy = 0
  for (const p of fit) {
    const x = (pointTimeMs(p) - t0) / (24 * 60 * 60 * 1000)
    sx += x
    sy += p.amount
    sxx += x * x
    sxy += x * p.amount
  }
  const n = fit.length
  const den = n * sxx - sx * sx
  if (den <= 0) return trend
  const slope = (n * sxy - sx * sy) / den
  const icept = (sy - slope * sx) / n
  const xNow = (nowMs - t0) / (24 * 60 * 60 * 1000)
  trend.fitFrom = isoSeconds(t0)
  trend.fitStart = round4(icept)
  trend.fitNow = round4(icept + slope * xNow)
  trend.perDay = round4(-slope)
  const last = fit[fit.length - 1]!
  if (slope < 0 && last.amount > 0) {
    const days = -icept / slope
    let out = t0 + days * 24 * 60 * 60 * 1000
    if (out < nowMs) out = nowMs
    if (out - nowMs <= BALANCE_HISTORY_RUNS_OUT_MAX_MS) trend.runsOut = isoSeconds(out)
  }
  return trend
}

/** 读取余额历史并为当前 provider 的 Key 计算趋势；无历史或读失败返回空表。 */
export async function readMagpieBalanceTrends(
  providers: BalanceHistoryProviderInput[],
  nowMs: number = Date.now(),
): Promise<Map<string, MagpieBalanceTrend>> {
  let history: BalanceHistoryFile
  try {
    history = await readHistory()
  } catch {
    return new Map()
  }
  const trends = new Map<string, MagpieBalanceTrend>()
  for (const provider of providers) {
    const providerId = String(provider.id ?? '').trim()
    if (!providerId) continue
    for (const key of provider.keyList ?? []) {
      const keyId = String(key.id ?? key.name ?? '').trim()
      if (!keyId) continue
      const points = history[balanceHistoryAccountKey(providerId, keyId)]
      if (!points || points.length === 0) continue
      const trend = computeMagpieBalanceTrend(points, nowMs)
      if (trend) trends.set(balanceHistoryLookupKey(providerId, keyId), trend)
    }
  }
  return trends
}
