// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

/**
 * 远程控制连接稳定性共享策略（远程体验 P1）。
 * Web / RN / 小程序与测试共用同一份退避、心跳、P2P 宽限与输入队列常量，禁止在端内另写一套。
 */

export const REMOTE_CONNECTION_BACKOFF_MS = [1000, 2000, 4000, 8000] as const
export const REMOTE_CONNECTION_MAX_DELAY_MS = 10_000
export const REMOTE_CONNECTION_JITTER_RATIO = 0.2
export const REMOTE_CONNECTION_STABLE_RESET_MS = 10_000
export const REMOTE_PING_INTERVAL_MS = 2000
export const REMOTE_PING_TIMEOUT_MS = 6000
/** 单次 WebSocket 握手最长等待：反代/边缘卡住时不能永远停在“连接中”。 */
export const REMOTE_CONNECT_TIMEOUT_MS = 10_000
/** 协助码临时 4003 的宽限：被控端/API 切流重连登记同码期间必须允许自动重试。 */
export const REMOTE_PAIR_INVALID_GRACE_MS = 60_000
export const REMOTE_P2P_DISCONNECT_GRACE_MS = 2000
export const REMOTE_INPUT_QUEUE_MAX = 200

export type RemoteConnectionPhase =
  'idle' | 'connecting' | 'handshaking' | 'streaming' | 'degraded' | 'reconnecting' | 'failed'

export type RemoteConnectionLink = 'relay' | 'p2p'

export type RemoteConnectionEvent =
  | { type: 'connect' }
  | { type: 'socket_open' }
  | { type: 'first_frame' }
  | { type: 'p2p_connected' }
  | { type: 'p2p_lost' }
  | { type: 'disconnected'; reason: 'manual' | 'network' | 'heartbeat' | 'frozen' | 'closed' }
  | { type: 'connected_stable' }
  | { type: 'failed' }

export interface RemoteConnectionState {
  phase: RemoteConnectionPhase
  attempt: number
  manualClosed: boolean
  link: RemoteConnectionLink
}

export const REMOTE_CONNECTION_INITIAL_STATE: RemoteConnectionState = {
  phase: 'idle',
  attempt: 0,
  manualClosed: false,
  link: 'relay',
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/**
 * 第 attempt 次（从 0 开始）重连的等待毫秒：1s→2s→4s→8s 封顶 10s，并加 ±20% 抖动。
 * random 可注入便于单测；异常输入按首次处理，结果永远落在 [0, MAX] 内。
 */
export function remoteReconnectDelay(attempt: number, random: () => number = Math.random): number {
  const safeAttempt = Number.isFinite(attempt) ? Math.max(0, Math.floor(attempt)) : 0
  const index = Math.min(safeAttempt, REMOTE_CONNECTION_BACKOFF_MS.length - 1)
  // noUncheckedIndexedAccess:true 下用 number 下标取值类型为 number|undefined；index 已被
  // Math.min 夹到合法范围，这里回退到首档只是为了收窄类型（运行时不会走到）。
  const base = REMOTE_CONNECTION_BACKOFF_MS[index] ?? REMOTE_CONNECTION_BACKOFF_MS[0]
  const rawRandom = random()
  const r = clamp(Number.isFinite(rawRandom) ? rawRandom : 0.5, 0, 1)
  const jitter = base * REMOTE_CONNECTION_JITTER_RATIO * (r * 2 - 1)
  return clamp(Math.round(base + jitter), 0, REMOTE_CONNECTION_MAX_DELAY_MS)
}

/** 连接状态机纯函数：手动断开优先锁定，其余事件只做确定性迁移。 */
export function reduceRemoteConnection(
  state: RemoteConnectionState,
  event: RemoteConnectionEvent,
): RemoteConnectionState {
  if (event.type === 'disconnected' && event.reason === 'manual') {
    return { ...state, phase: 'idle', attempt: 0, manualClosed: true, link: 'relay' }
  }
  if (event.type === 'connect') {
    return { ...state, phase: 'connecting', manualClosed: false, link: 'relay' }
  }
  // connect 分支已在上面提前 return,这里剩下的都是非 connect 事件；
  // 不再写 `event.type !== 'connect'`(TS2367:窄化后无交集,构建直接红)。
  if (state.manualClosed) return state
  switch (event.type) {
    case 'socket_open':
      return { ...state, phase: 'handshaking' }
    case 'first_frame':
      return { ...state, phase: 'streaming', attempt: 0 }
    case 'p2p_connected':
      return {
        ...state,
        link: 'p2p',
        phase: state.phase === 'degraded' ? 'streaming' : state.phase,
      }
    case 'p2p_lost':
      return {
        ...state,
        link: 'relay',
        phase: state.phase === 'streaming' ? 'degraded' : state.phase,
      }
    case 'disconnected':
      return { ...state, phase: 'reconnecting', attempt: state.attempt + 1, link: 'relay' }
    case 'connected_stable':
      return { ...state, attempt: 0, phase: state.phase === 'degraded' ? 'streaming' : state.phase }
    case 'failed':
      return { ...state, phase: 'failed' }
    default:
      return state
  }
}

/** 断线时把输入事件放进有界队列，超限丢弃最旧一条并返回被丢弃项。 */
export function enqueueRemoteInput<T>(
  queue: T[],
  event: T,
  max = REMOTE_INPUT_QUEUE_MAX,
): T | undefined {
  const limit = Number.isFinite(max) && max > 0 ? Math.floor(max) : REMOTE_INPUT_QUEUE_MAX
  let dropped: T | undefined
  while (queue.length >= limit) dropped = queue.shift()
  queue.push(event)
  return dropped
}

/** 连接恢复后按序取出全部待发送输入并清空队列。 */
export function drainRemoteInput<T>(queue: T[]): T[] {
  if (queue.length === 0) return []
  return queue.splice(0, queue.length)
}
