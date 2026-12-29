// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

/**
 * 远程画质自适应控制器（远程体验 P2）。
 * 纯函数、无平台依赖：Web / RN / 小程序与测试共用同一套阈值、滞回与冷却，禁止端内另写判据。
 */

export const REMOTE_QUALITY_LADDER = ['smooth', 'hd', 'uhd', 'origin'] as const
export type RemoteQualityTier = (typeof REMOTE_QUALITY_LADDER)[number]

// 2026-12-29 60 帧基线：所有画质档统一 60fps，控制器不能再把 24fps 当“健康”并升档。
// 低于 52fps 连续两个窗口即降档；达到 58fps 且 RTT 健康连续三个窗口才升档。
export const REMOTE_QUALITY_LOW_FPS = 52
export const REMOTE_QUALITY_HIGH_FPS = 58
export const REMOTE_QUALITY_HIGH_RTT_MS = 250
export const REMOTE_QUALITY_LOW_RTT_MS = 150
export const REMOTE_QUALITY_DOWNGRADE_STREAK = 2
export const REMOTE_QUALITY_UPGRADE_STREAK = 3
export const REMOTE_QUALITY_COOLDOWN_MS = 8000

export interface RemoteQualitySample {
  fps: number
  kbps?: number
  rttMs?: number | null
}

export interface RemoteQualityState {
  current: RemoteQualityTier
  ceiling: RemoteQualityTier
  /** 自动降档的下限（默认 smooth）；Web 默认 1080p60 可传 uhd 防止清晰度被自动降到 720p/540p。 */
  floor?: RemoteQualityTier
  manual: boolean
  lowStreak: number
  highStreak: number
  lastSwitchAtMs: number | null
}

export interface RemoteQualityEvaluation {
  state: RemoteQualityState
  action: 'none' | 'up' | 'down'
  key: RemoteQualityTier
}

function tierIndex(key: RemoteQualityTier): number {
  return REMOTE_QUALITY_LADDER.indexOf(key)
}

export function createRemoteQualityState(
  initial: RemoteQualityTier = 'smooth',
  ceiling: RemoteQualityTier = 'hd',
  manual = false,
  floor: RemoteQualityTier = 'smooth',
): RemoteQualityState {
  const start = tierIndex(initial) >= 0 ? initial : 'smooth'
  const cap = tierIndex(ceiling) >= 0 ? ceiling : 'hd'
  const min = tierIndex(floor) >= 0 ? floor : 'smooth'
  return {
    current: start,
    ceiling: cap,
    floor: tierIndex(min) > tierIndex(cap) ? cap : min,
    manual,
    lowStreak: 0,
    highStreak: 0,
    lastSwitchAtMs: null,
  }
}

/** 手动选档即锁定：自动控制不再升降，直到用户重新选择自动档。 */
export function lockRemoteQuality(
  state: RemoteQualityState,
  key: RemoteQualityTier,
): RemoteQualityState {
  return {
    ...state,
    current: key,
    ceiling: key,
    manual: true,
    lowStreak: 0,
    highStreak: 0,
    lastSwitchAtMs: null,
  }
}

export function evaluateRemoteQuality(
  state: RemoteQualityState,
  sample: RemoteQualitySample,
  nowMs: number,
): RemoteQualityEvaluation {
  const noChange: RemoteQualityEvaluation = { state, action: 'none', key: state.current }
  if (state.manual) return noChange
  const fps = Number(sample.fps)
  if (!Number.isFinite(fps) || fps < 0) return noChange
  const rtt =
    typeof sample.rttMs === 'number' && Number.isFinite(sample.rttMs) ? sample.rttMs : null

  const cooling =
    state.lastSwitchAtMs !== null && nowMs - state.lastSwitchAtMs < REMOTE_QUALITY_COOLDOWN_MS
  const low = fps < REMOTE_QUALITY_LOW_FPS || (rtt !== null && rtt > REMOTE_QUALITY_HIGH_RTT_MS)
  const high = fps >= REMOTE_QUALITY_HIGH_FPS && (rtt === null || rtt < REMOTE_QUALITY_LOW_RTT_MS)

  if (low) {
    const lowStreak = state.lowStreak + 1
    const highStreak = 0
    const idx = tierIndex(state.current)
    const floorIdx = tierIndex(state.floor ?? 'smooth')
    const minIdx = floorIdx >= 0 ? floorIdx : 0
    if (lowStreak >= REMOTE_QUALITY_DOWNGRADE_STREAK && idx > minIdx && !cooling) {
      const key = REMOTE_QUALITY_LADDER[idx - 1] ?? state.current
      return {
        // 降档后把自动上限钉在降下来的这一档：60 帧优先，避免 8 秒冷却一过又升回
        // 撑不住 60 帧的高档位，形成“升档掉到 40 帧 → 降档 → 再升档”的周期掉帧。
        // 用户手动选档仍走 lockRemoteQuality，可随时主动切回高清及以上。
        state: { ...state, current: key, ceiling: key, lowStreak: 0, highStreak: 0, lastSwitchAtMs: nowMs },
        action: 'down',
        key,
      }
    }
    return { state: { ...state, lowStreak, highStreak }, action: 'none', key: state.current }
  }

  if (high) {
    const highStreak = state.highStreak + 1
    const lowStreak = 0
    const idx = tierIndex(state.current)
    const capIdx = tierIndex(state.ceiling)
    if (highStreak >= REMOTE_QUALITY_UPGRADE_STREAK && idx < capIdx && !cooling) {
      const key = REMOTE_QUALITY_LADDER[idx + 1] ?? state.current
      return {
        state: { ...state, current: key, lowStreak: 0, highStreak: 0, lastSwitchAtMs: nowMs },
        action: 'up',
        key,
      }
    }
    return { state: { ...state, lowStreak, highStreak }, action: 'none', key: state.current }
  }

  return { state: { ...state, lowStreak: 0, highStreak: 0 }, action: 'none', key: state.current }
}
