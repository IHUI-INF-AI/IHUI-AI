// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// RECON-NOTE@2026-11-11 本件为 9db63619 已入库主线工作;origin/main 52991b53 旧底稿同步误删本件与配套测试(其 forwarder.ts:94 仍 import 本件,干净检出必挂)。本行为 ours 侧还原处置留痕,使合并按两侧动过裁决、保留接线。
/**
 * 号池模型级连通健康(2026-11-11 立,对齐 ai-service/app/services/model_health.py 的模型级口径)。
 *
 * 背景:对话模型选择器 = 平台模型(ai-service /llm/models,已有模型级连通过滤)
 * + 号池模型(GET /api/account-pool/models → listUserPoolModels,此前零过滤)。
 * 本模块补号池腿:上游 404「模型不存在」的号池模型不再进选择器。
 *
 * 设计要点(与 ai-service model_health 的注释风格对齐,只读参照、不修改它):
 * - **被动 404 信号 + 低频主动复测**:404/成功来自转发器真实流量
 *   (recordModelNotFound / recordModelSuccess);本模块自身不发任何上游请求。
 *   判 down 后不再按 TTL 自动放回列表 —— 必须由独立的低频复测
 *   (relay-pool-model-recheck,仅对 down 模型做最小 ping)拿到成功证据才清除,
 *   避免未验证模型重新出现在选择器里。
 * - 状态以 Redis Hash 为共享主存、进程内 Map 为热缓存/兜底:
 *   Redis 可用时每次清单查询前同步共享态,重启或蓝绿切换后结论不丢,
 *   多实例也能立即看到彼此写入的 down 结论;Redis 不可用时退回进程内 Map
 *   (行为与旧版一致,并明确打日志)。
 * - 键 = providerCode + NUL(U+0000) + 归一上游模型名(去 `<平台>/` 前缀后小写比对)。
 *   404「模型不存在」是平台级事实(与哪个用户看到无关),故键不含 userId。
 *   归一函数 normalizePoolUpstreamModelId 与 listUserPoolModels 的交集比对共用,
 *   避免"裸名(trae 系登记行)vs `<平台>/` 前缀名"两套形态互判不存在而误杀。
 * - 连续 2 次 404 才置 down(对齐 model_health 的 MAX_CONSECUTIVE_FAILURES=2 口径,
 *   防上游 404 抖动误杀);账户级失败(auth/credit/risk/rate)由调用方负责不喂进来。
 * - down 后连续 20 分钟(清单缓存 10 分钟 x 2 轮)才进入复测队列,复测失败继续保持
 *   down 并重新计时;期间任何真实成功流量(recordModelSuccess)都会立刻清除结论。
 */

import { logger } from '../utils/logger.js'

/** 与 ai-service model_health.MAX_CONSECUTIVE_FAILURES 同口径:连续 2 次才隐藏 */
const MAX_CONSECUTIVE_NOT_FOUND = 2
/** down 后进入主动复测队列的间隔:清单缓存周期 10min x 2 轮(20min 后复测一次) */
export const POOL_MODEL_DOWN_RECHECK_AFTER_MS = 2 * 10 * 60 * 1000
/** 键分隔符 NUL:模型名可含冒号/斜杠,用不可见控制符保证键空间不碰撞 */
const KEY_SEP = String.fromCharCode(0)

interface PoolModelState {
  /** 连续 404 次数(任一成功即整键清除) */
  consecutiveNotFound: number
  /** 连续 404 达阈值后置 true;只有 recordModelSuccess 能清掉 */
  down: boolean
  /** 最近一次 404 / 主动复测尝试时刻(down 后复测节拍按它起算) */
  checkedAt: number
  /** 下一次允许主动复测的时刻;缺省按 checkedAt + 20 分钟(兼容旧共享快照) */
  nextRecheckAt?: number
  /** 最近一次上报的原始模型名(保留大小写/前缀,供主动复测还原上游请求名) */
  probeModel: string
  /** 所属平台(供复测按 provider 反查账号) */
  providerCode: string
}

/** 待主动复测的 down 模型条目(供 relay-pool-model-recheck 消费) */
export interface DownPoolModelEntry {
  providerCode: string
  /** 归一后的模型名(仅用于日志/比对) */
  modelId: string
  /** 最近一次上报的原始模型名(复测时剥平台前缀后发给上游) */
  probeModel: string
  checkedAt: number
}

export interface PoolModelProbeOutcome {
  ok: boolean
  /** ok=false 时的失败类别(not_found/auth/network/...);仅用于日志归因 */
  kind: string
  error?: string
}

/**
 * 共享持久化适配口:Redis 不可用/键不存在分别用 undefined / null 表达,
 * 上层据此决定保留内存兜底还是以共享态为准,避免「取不到」被当成「全清空」。
 */
export interface PoolModelHealthPersistence {
  loadAll(): Promise<Record<string, string> | null | undefined>
  save(field: string, raw: string): Promise<void>
  delete(field: string): Promise<void>
  /**
   * 可选原子比较写入:仅当本次事件时间(updatedAt)晚于共享存储里该字段已记录的
   * 事件时间时才生效;raw=null 表示删除(成功清除)。Redis 实现用 Lua 单命令完成
   * 「比较 + 写入/删除」,避免多实例并发时旧请求晚到复活已清除的 down 结论。
   * 未实现该方法的旧替身退回 save/delete(兼容测试替身)。
   */
  applyIfNewer?(field: string, raw: string | null, updatedAt: number): Promise<void>
}

const PERSISTED_STATE_VERSION = 1
const states = new Map<string, PoolModelState>()
const persistenceFieldOf = (key: string): string => Buffer.from(key, 'utf8').toString('base64url')

let injectedPersistence: PoolModelHealthPersistence | null = null
let defaultPersistence: PoolModelHealthPersistence | null = null
type PersistOperation =
  | { kind: 'save'; key: string; raw: string; updatedAt: number }
  | { kind: 'delete'; key: string; updatedAt: number }
const pendingPersistOps = new Map<string, { op: PersistOperation; token: number }>()
let persistSeq = 0
let lastMutationAt = 0
let defaultPersistenceResolved = false
let persistChain: Promise<void> = Promise.resolve()

/** 事件时间单调递增:同一进程同一毫秒连续两次结论也有先后,跨实例按服务器时钟比较。 */
function nextMutationTimestamp(): number {
  const now = Date.now()
  lastMutationAt = Math.max(now, lastMutationAt + 1)
  return lastMutationAt
}

function errorText(err: unknown): string {
  return String((err as Error)?.message ?? err)
}

async function resolvePersistence(): Promise<PoolModelHealthPersistence | null> {
  if (injectedPersistence) return injectedPersistence
  // 单测默认保持纯内存,只有显式注入替身的共享态用例才走持久化链。
  if (process.env.NODE_ENV === 'test') return null
  if (defaultPersistence) return defaultPersistence
  if (defaultPersistenceResolved) return null
  defaultPersistenceResolved = true
  try {
    const mod = await import('./relay-pool-model-health-store.js')
    defaultPersistence = mod.createRedisPoolModelHealthPersistence()
  } catch (err) {
    logger.warn('[relay-pool-model-health] Redis 共享存储初始化失败,继续用进程内兜底', {
      error: errorText(err),
    })
  }
  return defaultPersistence
}

function serializeState(key: string, state: PoolModelState, updatedAt?: number): string {
  return JSON.stringify({
    v: PERSISTED_STATE_VERSION,
    key,
    ...(updatedAt !== undefined ? { updatedAt } : {}),
    state: {
      consecutiveNotFound: state.consecutiveNotFound,
      down: state.down,
      checkedAt: state.checkedAt,
      ...(state.nextRecheckAt !== undefined ? { nextRecheckAt: state.nextRecheckAt } : {}),
      probeModel: state.probeModel,
      providerCode: state.providerCode,
    },
  })
}

function parseSharedStates(rawByField: Record<string, string>): Map<string, PoolModelState> | null {
  const parsed = new Map<string, PoolModelState>()
  let invalidCount = 0
  for (const raw of Object.values(rawByField)) {
    if (typeof raw !== 'string' || raw.length === 0) {
      invalidCount += 1
      continue
    }
    try {
      const body = JSON.parse(raw) as {
        v?: unknown
        key?: unknown
        state?: Partial<PoolModelState>
      }
      const st = body.state
      if (
        body.v !== PERSISTED_STATE_VERSION ||
        typeof body.key !== 'string' ||
        !body.key.includes(KEY_SEP) ||
        !st ||
        typeof st.providerCode !== 'string' ||
        typeof st.probeModel !== 'string' ||
        typeof st.consecutiveNotFound !== 'number' ||
        !Number.isFinite(st.consecutiveNotFound) ||
        typeof st.checkedAt !== 'number' ||
        !Number.isFinite(st.checkedAt) ||
        typeof st.down !== 'boolean' ||
        (st.nextRecheckAt !== undefined &&
          (typeof st.nextRecheckAt !== 'number' || !Number.isFinite(st.nextRecheckAt)))
      ) {
        invalidCount += 1
        continue
      }
      parsed.set(body.key, {
        providerCode: st.providerCode,
        probeModel: st.probeModel,
        consecutiveNotFound: Math.max(0, Math.floor(st.consecutiveNotFound)),
        checkedAt: st.checkedAt,
        ...(st.nextRecheckAt !== undefined ? { nextRecheckAt: st.nextRecheckAt } : {}),
        down: st.down,
      })
    } catch {
      invalidCount += 1
    }
  }
  if (invalidCount > 0) {
    logger.warn('[relay-pool-model-health] 共享健康态含无效条目,已跳过', { invalidCount })
  }
  return parsed.size > 0 || Object.keys(rawByField).length === 0 ? parsed : null
}

function enqueuePersist(operation: PersistOperation): void {
  if (!injectedPersistence && process.env.NODE_ENV === 'test') return
  const token = ++persistSeq
  // 未成功落共享存储的变更留在待重试表:期间即使共享态被别的实例改写,
  // 本进程刚拿到的新证据(新增 down / 成功清除)也不会被下一次同步覆盖掉。
  pendingPersistOps.set(operation.key, { op: operation, token })
  persistChain = persistChain
    .then(async () => {
      const store = await resolvePersistence()
      if (!store) {
        if (pendingPersistOps.get(operation.key)?.token === token) {
          pendingPersistOps.delete(operation.key)
        }
        return
      }
      try {
        if (typeof store.applyIfNewer === 'function') {
          await store.applyIfNewer(
            persistenceFieldOf(operation.key),
            operation.kind === 'save' ? operation.raw : null,
            operation.updatedAt,
          )
        } else if (operation.kind === 'save') {
          await store.save(persistenceFieldOf(operation.key), operation.raw)
        } else {
          await store.delete(persistenceFieldOf(operation.key))
        }
        if (pendingPersistOps.get(operation.key)?.token === token) {
          pendingPersistOps.delete(operation.key)
        }
      } catch (err) {
        logger.warn('[relay-pool-model-health] 共享健康态写入失败,本进程保留内存结论并稍后重试', {
          error: errorText(err),
        })
      }
    })
    .catch((err) => {
      logger.warn('[relay-pool-model-health] 共享健康态持久化链异常', { error: errorText(err) })
    })
}

/** 把尚未成功落共享存储的本地证据叠加到刚从共享态读到的结果之上,并排队重试写入。 */
function overlayPendingPersistOps(merged: Map<string, PoolModelState>): void {
  if (pendingPersistOps.size === 0) return
  const snapshot = [...pendingPersistOps.values()]
  for (const { op } of snapshot) {
    if (op.kind === 'delete') {
      merged.delete(op.key)
    } else {
      const one = parseSharedStates({ pending: op.raw })
      if (one) for (const [key, state] of one) merged.set(key, state)
    }
  }
  // 之前失败的操作此时已不在写链上:重新排队,Redis 恢复后自动补齐。
  for (const { op } of snapshot) enqueuePersist(op)
}

/**
 * 从 Redis 共享态刷新进程内热缓存(清单查询前/复测轮询前调用)。
 * 返回 true 表示本次以共享态为准;false 表示未启用或读取失败,保留内存兜底。
 */
export async function syncPoolModelHealthFromSharedState(): Promise<boolean> {
  const store = await resolvePersistence()
  if (!store) return false
  await persistChain
  let rawByField: Record<string, string> | null | undefined
  try {
    rawByField = await store.loadAll()
  } catch (err) {
    logger.warn('[relay-pool-model-health] 读取共享健康态失败,本轮保留内存兜底', {
      error: errorText(err),
    })
    return false
  }
  if (rawByField === undefined) return false
  if (rawByField === null) {
    const merged = new Map<string, PoolModelState>()
    overlayPendingPersistOps(merged)
    states.clear()
    for (const [key, state] of merged) states.set(key, state)
    return true
  }
  const parsed = parseSharedStates(rawByField)
  if (!parsed) return false
  const merged = new Map(parsed)
  overlayPendingPersistOps(merged)
  states.clear()
  for (const [key, state] of merged) states.set(key, state)
  return true
}

/** 等当前排队的共享写操作落盘(复测前/测试里用;失败不影响调用方)。 */
export async function flushPoolModelHealthPersistence(): Promise<void> {
  await persistChain.catch(() => {})
}

/**
 * 上游模型名归一:剥 `<providerCode>/` 前缀(登记行裸名不带前缀,原样保留)→ trim → 小写。
 * listUserPoolModels 的交集比对与本模块的状态键共用此函数(判据单源,§0.6)。
 */
export function normalizePoolUpstreamModelId(providerCode: string, modelId: string): string {
  const raw = (modelId ?? '').trim()
  const prefix = providerCode + '/'
  const bare = raw.startsWith(prefix) ? raw.slice(prefix.length) : raw
  return bare.trim().toLowerCase()
}

/**
 * 上游错误文本/业务码是否明确在说「这个模型不存在/不被支持」。
 *
 * 部分平台把模型不存在包在 HTTP 200 的 SSE 错误帧里(如 WorkBuddy code=11102
 * 「model [x] service info not found」),没有 404 状态码;若只看 HTTP 状态就永远
 * 不记模型级失败,坏模型会一直留在选择器里。这里只认「不存在/找不到/不支持」
 * 这类模型级事实,不把限流、额度、鉴权、账号无权限算进来(那些是账号级问题)。
 */
export function isModelNotFoundSignal(text: string): boolean {
  if (!text) return false
  if (/\bnot_found_error\b/i.test(text) && /\bmodel\b|模型/i.test(text)) return true
  return (
    /\bmodel[_\s-]*not[_\s-]*(?:found|exist(?:s)?)\b/i.test(text) ||
    /\b(?:no\s+such|unknown)\s+model\b/i.test(text) ||
    /\binvalid[_\s-]+model(?:\s+name)?\b/i.test(text) ||
    // Anthropic/Gemini 风格:model: claude-x not found / models/gemini-x is not found
    /\bmodel\s*[:=]\s*\S[^\n]{0,80}\bnot\s+found\b/i.test(text) ||
    /\bmodels\/[^\s"'`]+[^\n]{0,40}\bnot\s+found\b/i.test(text) ||
    /\bmodel\s+[`'"\[]?[A-Za-z0-9._:/-]+[`'"\]]?\s+(?:is\s+)?not\s+found\b/i.test(text) ||
    /\bmodel\s*\[[^\]]+\]\s*service\s+info\s+not\s+found\b/i.test(text) ||
    /\bmodel\b[^\n]{0,80}\b(?:does\s+not\s+exist|doesn['’]t\s+exist|not\s+supported|is\s+unsupported)\b/i.test(
      text,
    ) ||
    /模型[^\n]{0,40}(?:不存在|未找到|已下线|不支持)/.test(text) ||
    /(?:找不到|无法找到)\s*模型/.test(text)
  )
}

function stateKey(providerCode: string, modelId: string): string {
  return providerCode + KEY_SEP + normalizePoolUpstreamModelId(providerCode, modelId)
}

/**
 * 上游 404「模型不存在」信号(转发器失败分类分支调用)。
 * 连续 2 次才置 down:单次 404 多半是上游抖动,不能误杀活模型。
 */
export function recordModelNotFound(providerCode: string, upstreamModelId: string): void {
  const key = stateKey(providerCode, upstreamModelId)
  const prev = states.get(key)
  const checkedAt = Date.now()
  const consecutiveNotFound = (prev?.consecutiveNotFound ?? 0) + 1
  states.set(key, {
    consecutiveNotFound,
    down: consecutiveNotFound >= MAX_CONSECUTIVE_NOT_FOUND,
    checkedAt,
    probeModel: (upstreamModelId ?? '').trim(),
    providerCode,
  })
  const next = states.get(key)
  if (next) {
    const updatedAt = nextMutationTimestamp()
    enqueuePersist({ kind: 'save', key, raw: serializeState(key, next, updatedAt), updatedAt })
  }
}

/** 调用成功:模型明确可用,整键清除(连击计数与 down 结论一并作废) */
export function recordModelSuccess(providerCode: string, upstreamModelId: string): void {
  const key = stateKey(providerCode, upstreamModelId)
  states.delete(key)
  // 无论本地是否存有状态都主动删除共享键:另一实例可能刚刚写入 down(本进程尚未同步到),
  // 这次真实成功就是最硬的可用证据,不能因本地没有记录而跳过删除,否则共享 down 会把
  // 已被成功请求打通的模型继续藏起来。HDEL 在本地 Redis 上开销极低,且异步排队不阻塞请求。
  enqueuePersist({ kind: 'delete', key, updatedAt: nextMutationTimestamp() })
}

/**
 * 模型当前是否「确认死亡」:只有 recordModelSuccess / 主动复测成功能清除结论;
 * 不再按时间自动放行,避免未拿到成功证据的模型重新出现在选择器里。
 */
export function isModelDown(providerCode: string, upstreamModelId: string): boolean {
  return states.get(stateKey(providerCode, upstreamModelId))?.down === true
}

/**
 * 到期应复测的 down 条目:按 checkedAt 升序返回最早到期的条目,最多 limit 条。
 * 纯读取,不改状态;调用方复测前用 markDownModelRecheckAttempt 重新计时。
 */
export function listDueDownPoolModelEntries(
  now: number = Date.now(),
  limit: number = Number.POSITIVE_INFINITY,
): DownPoolModelEntry[] {
  const due: DownPoolModelEntry[] = []
  for (const [key, state] of states) {
    if (!state.down) continue
    const dueAt = state.nextRecheckAt ?? state.checkedAt + POOL_MODEL_DOWN_RECHECK_AFTER_MS
    if (now < dueAt) continue
    const sep = key.indexOf(KEY_SEP)
    due.push({
      providerCode: state.providerCode,
      modelId: key.slice(sep + 1),
      probeModel: state.probeModel,
      checkedAt: state.checkedAt,
    })
  }
  due.sort((a, b) => a.checkedAt - b.checkedAt)
  return Number.isFinite(limit) ? due.slice(0, Math.max(0, limit)) : due
}

/**
 * 记录一次主动复测尝试:保持 down 结论,只重排下次复测时间,
 * 默认 20 分钟后再试;探测因账号冷却/临时网络等未判定时可传更短重试间隔。
 */
export function markDownModelRecheckAttempt(
  providerCode: string,
  upstreamModelId: string,
  now: number = Date.now(),
  retryDelayMs: number = POOL_MODEL_DOWN_RECHECK_AFTER_MS,
): void {
  const key = stateKey(providerCode, upstreamModelId)
  const state = states.get(key)
  if (!state || !state.down) return
  state.checkedAt = now
  state.nextRecheckAt = now + Math.max(0, retryDelayMs)
  const updatedAt = nextMutationTimestamp()
  enqueuePersist({ kind: 'save', key, raw: serializeState(key, state, updatedAt), updatedAt })
}

/** 测试专用:清空全部状态与注入的持久化替身(vitest 用例间必须互不带结论) */
export function resetPoolModelHealthForTest(): void {
  states.clear()
  persistChain = Promise.resolve()
  pendingPersistOps.clear()
  persistSeq = 0
  lastMutationAt = 0
  injectedPersistence = null
}

/** 测试专用:只模拟进程重启清空内存,保留注入的共享存储替身 */
export function resetPoolModelHealthMemoryForTest(): void {
  states.clear()
  persistChain = Promise.resolve()
  pendingPersistOps.clear()
  persistSeq = 0
  lastMutationAt = 0
}

/** 测试专用:注入共享存储替身(null 取消注入) */
export function setPoolModelHealthPersistenceForTest(
  persistence: PoolModelHealthPersistence | null,
): void {
  injectedPersistence = persistence
}
