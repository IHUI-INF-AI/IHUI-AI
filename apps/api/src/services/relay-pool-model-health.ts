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
 * - 状态仍是进程内 Map:信号来自请求路径,单实例的结论过滤本实例的清单;
 *   重启后由真实 404 重新积累结论,这期间宁可少判也不伪造"已验证"。
 * - 键 = providerCode + NUL(U+0000) + 归一上游模型名(去 `<平台>/` 前缀后小写比对)。
 *   404「模型不存在」是平台级事实(与哪个用户看到无关),故键不含 userId。
 *   归一函数 normalizePoolUpstreamModelId 与 listUserPoolModels 的交集比对共用,
 *   避免"裸名(trae 系登记行)vs `<平台>/` 前缀名"两套形态互判不存在而误杀。
 * - 连续 2 次 404 才置 down(对齐 model_health 的 MAX_CONSECUTIVE_FAILURES=2 口径,
 *   防上游 404 抖动误杀);账户级失败(auth/credit/risk/rate)由调用方负责不喂进来。
 * - down 后连续 20 分钟(清单缓存 10 分钟 x 2 轮)才进入复测队列,复测失败继续保持
 *   down 并重新计时;期间任何真实成功流量(recordModelSuccess)都会立刻清除结论。
 */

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

const states = new Map<string, PoolModelState>()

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
  const consecutiveNotFound = (prev?.consecutiveNotFound ?? 0) + 1
  states.set(key, {
    consecutiveNotFound,
    down: consecutiveNotFound >= MAX_CONSECUTIVE_NOT_FOUND,
    checkedAt: Date.now(),
    probeModel: (upstreamModelId ?? '').trim(),
    providerCode,
  })
}

/** 调用成功:模型明确可用,整键清除(连击计数与 down 结论一并作废) */
export function recordModelSuccess(providerCode: string, upstreamModelId: string): void {
  states.delete(stateKey(providerCode, upstreamModelId))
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
    if (now - state.checkedAt < POOL_MODEL_DOWN_RECHECK_AFTER_MS) continue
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
 * 记录一次主动复测尝试:保持 down 结论,只把计时起点推到 now,
 * 让失败的复测按 20 分钟节拍重试,不会每轮都打上游。
 */
export function markDownModelRecheckAttempt(
  providerCode: string,
  upstreamModelId: string,
  now: number = Date.now(),
): void {
  const state = states.get(stateKey(providerCode, upstreamModelId))
  if (!state || !state.down) return
  state.checkedAt = now
}

/** 测试专用:清空全部状态(vitest 用例间必须互不带结论) */
export function resetPoolModelHealthForTest(): void {
  states.clear()
}
