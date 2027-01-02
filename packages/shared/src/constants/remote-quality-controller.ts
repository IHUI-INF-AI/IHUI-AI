// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 远程画质自适应控制器（远程体验 P2）。
 * 纯函数、无平台依赖：Web / RN / 小程序与测试共用同一套阈值、滞回与冷却，禁止端内另写判据。
 */

export const REMOTE_QUALITY_LADDER = ['smooth', 'hd', 'uhd', 'origin'] as const
export type RemoteQualityTier = (typeof REMOTE_QUALITY_LADDER)[number]

/**
 * 画质档位参数唯一真相源（Web 控制台 / RN 原生远控 / 小程序共用）。
 * 所有档位统一 60 帧，差异只在码率与编码宽度；原画 width=0 表示由被控端原始分辨率决定。
 * 2026-12-29 李总明确要求远程控制必须是 60 帧，且所有档位公网中继可用。
 */
export interface RemoteQualityPresetSpec {
  key: RemoteQualityTier
  label: string
  hint: string
  labelKey: string
  hintKey: string
  fps: number
  bitrateMbps: number
  /** 0 = 原画不缩放，由被控端原始分辨率决定 */
  width: number
}

export const REMOTE_QUALITY_PRESETS: Record<RemoteQualityTier, RemoteQualityPresetSpec> = {
  smooth: {
    key: 'smooth',
    label: '流畅',
    labelKey: 'qualitySmooth',
    hint: '弱网 / 手机流量',
    hintKey: 'qualitySmoothHint',
    fps: 60,
    bitrateMbps: 1.2,
    width: 960,
  },
  hd: {
    key: 'hd',
    label: '高清',
    labelKey: 'qualityHd',
    hint: '日常办公',
    hintKey: 'qualityHdHint',
    fps: 60,
    bitrateMbps: 3,
    width: 1280,
  },
  uhd: {
    key: 'uhd',
    label: '超清',
    labelKey: 'qualityUhd',
    hint: '1080P / 看代码',
    hintKey: 'qualityUhdHint',
    fps: 60,
    bitrateMbps: 8,
    width: 1920,
  },
  origin: {
    key: 'origin',
    label: '原画',
    labelKey: 'qualityOrigin',
    hint: '原始画质 / 大屏',
    hintKey: 'qualityOriginHint',
    fps: 60,
    bitrateMbps: 30,
    width: 0,
  },
}

export const REMOTE_QUALITY_ORDER: RemoteQualityTier[] = [...REMOTE_QUALITY_LADDER]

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
  /** 平滑后的 RTT 抖动幅度（毫秒）；与 rttMs 一起参与码率 ABR 的升降迟滞判据。 */
  jitterMs?: number | null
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
        state: {
          ...state,
          current: key,
          ceiling: key,
          lowStreak: 0,
          highStreak: 0,
          lastSwitchAtMs: nowMs,
        },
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

/**
 * 同档位内的自适应码率（ABR）：不改分辨率与帧率档位，在帧率掉到低阈值或平滑延迟/抖动
 * 持续偏高时收缩码率；只有帧率健康且延迟、抖动都回到低位且过了拥塞观察窗后才逐级抬回，
 * 避免公网蜂窝下 8↔5.76↔7.2Mbps 周期性锯齿换编码器把延迟反复顶高。
 * Web / RN 禁止另定判据。
 * 常规档位收缩下限为 1.5Mbps；档位起播码率本身低于该值（流畅档 1.2Mbps）时
 * 以档位值为上限且不再下调，避免把流畅档强行抬高到 1.5Mbps。
 */
export const REMOTE_BITRATE_MIN_MBPS = 1.5
/** 起播/重建管线后的预热窗口：解码帧率要几秒才爬满，等读数稳定再做码率决策，避免把切档/重建瞬态误判成弱网。 */
export const REMOTE_BITRATE_WARMUP_MS = 10000
/** ABR 评估节拍：每秒最多评估一次，给统计窗口留出稳定样本。 */
export const REMOTE_BITRATE_EVAL_INTERVAL_MS = 1000
export const REMOTE_BITRATE_DOWN_FACTOR = 0.72
export const REMOTE_BITRATE_UP_FACTOR = 1.25
/** 升档要求连续健康窗口数（配合 1 秒评估周期即 4 秒）。 */
export const REMOTE_BITRATE_UPGRADE_STREAK = 4
/**
 * 档内 ABR 降码率要求连续低帧窗口数（3 秒）：公网链路偶发 1 秒收包停顿后，
 * 下一个统计窗口仍可能因追赶补帧只有 30~45 帧，两窗口即降档会把 8Mbps 超清误降到 5.76Mbps；
 * 真正的发送侧积压拥塞由 reduceRemoteBitrateNow 立即降档，不依赖这条慢路径。
 */
export const REMOTE_BITRATE_DOWNGRADE_STREAK = 3
/** 降码率后至少稳定 12 秒才允许抬回，防止刚重建管线就再次升档造成来回抖动。 */
export const REMOTE_BITRATE_RECOVERY_COOLDOWN_MS = 12000
/**
 * 延迟/拥塞判据（毫秒）：蜂窝基线 RTT 约 40ms，8Mbps 打满上行转发队列时 RTT 迅速抬到 80~135ms。
 * 平滑 RTT 或抖动连续 3 个窗口超过高水位就主动收一档；抬回时必须同时低于低水位，
 * 中间留 20ms 迟滞带，避免卡在阈值边缘反复换编码器。
 */
export const REMOTE_BITRATE_HIGH_RTT_MS = 85
export const REMOTE_BITRATE_LOW_RTT_MS = 65
export const REMOTE_BITRATE_HIGH_JITTER_MS = 35
export const REMOTE_BITRATE_LOW_JITTER_MS = 25
/** 延迟/发送缓冲拥塞降档后的观察窗：45 秒内没有再次拥塞，才允许尝试抬回码率。 */
export const REMOTE_BITRATE_CONGESTION_HOLD_MS = 45000
/**
 * 公网中继/非直连链路的安全码率上限（Mbps）：生产服务器公网上行实测约 8.9Mbps，
 * 2027-01-02 真机复测 8Mbps 会占满九成上行，服务端发送队列积压把端到端延迟顶到 1~2 秒。
 * 安全档下调到 5.5Mbps（被控端 host.py 的 RELAY_SAFE_BITRATE_MBPS 同口径并强制封顶），
 * 留出约 3.4Mbps 余量给 TCP 重传/控制消息，稳住低延迟；只有 P2P 直连才放开原画档更高码率。
 */
export const REMOTE_RELAY_SAFE_BITRATE_MBPS = 5.5

export interface RemoteBitrateState {
  /** 当前生效码率上限（Mbps），始终不大于 maxMbps；档位起播码率低于 MIN 时保持档位值。 */
  capMbps: number
  /** 该档位允许的最高码率（Mbps）。 */
  maxMbps: number
  lowStreak: number
  highStreak: number
  lastChangeAtMs: number | null
  /** 最近一次因延迟/发送缓冲拥塞降码率的时间；抬码率前要过更长的拥塞观察窗。 */
  lastCongestionAtMs?: number | null
}

export interface RemoteBitrateEvaluation {
  state: RemoteBitrateState
  action: 'none' | 'up' | 'down'
  capMbps: number
}

function roundMbps(value: number): number {
  return Math.round(value * 100) / 100
}

function normalizePresetBitrateMbps(value: number): number {
  return Number.isFinite(value) && value > 0 ? roundMbps(value) : REMOTE_BITRATE_MIN_MBPS
}

/**
 * 当前链路下档位可用的起播/ABR 码率上限（Mbps）：
 * - 直连（P2P）：放开档位完整码率（原画 30Mbps）；
 * - 非直连（公网中继/协商中/回落）：不超过 REMOTE_RELAY_SAFE_BITRATE_MBPS（5.5Mbps）。
 * Web 与 RN 共用这一判据，与 host.py 的 p2p_direct 安全档保持同口径。
 */
export function remoteEffectiveBitrateMbps(presetBitrateMbps: number, direct: boolean): number {
  const safe = normalizePresetBitrateMbps(presetBitrateMbps)
  return direct ? safe : Math.min(safe, REMOTE_RELAY_SAFE_BITRATE_MBPS)
}

export function createRemoteBitrateState(maxMbps: number): RemoteBitrateState {
  const safeMax = normalizePresetBitrateMbps(maxMbps)
  return {
    capMbps: safeMax,
    maxMbps: safeMax,
    lowStreak: 0,
    highStreak: 0,
    lastChangeAtMs: null,
    lastCongestionAtMs: null,
  }
}

function finiteNonNegative(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null
}

/**
 * 中继发送缓冲已明确拥塞时的即时降码率：不等帧率连续低两个窗口、也不受 8 秒冷却阻挡，
 * 立刻按同一档内收缩因子收一档（常规档位守 1.5Mbps 下限；流畅档 1.2Mbps 已低于下限则不再下调），
 * 让画面先恢复流畅再按冷却规则回升。
 */
export function reduceRemoteBitrateNow(
  state: RemoteBitrateState,
  nowMs: number,
): RemoteBitrateEvaluation {
  if (state.capMbps <= REMOTE_BITRATE_MIN_MBPS) {
    return { state, action: 'none', capMbps: state.capMbps }
  }
  const capMbps = Math.max(
    REMOTE_BITRATE_MIN_MBPS,
    roundMbps(state.capMbps * REMOTE_BITRATE_DOWN_FACTOR),
  )
  return {
    state: {
      ...state,
      capMbps,
      lowStreak: 0,
      highStreak: 0,
      lastChangeAtMs: nowMs,
      lastCongestionAtMs: nowMs,
    },
    action: 'down',
    capMbps,
  }
}

export function evaluateRemoteBitrate(
  state: RemoteBitrateState,
  sample: Pick<RemoteQualitySample, 'fps' | 'rttMs' | 'jitterMs'>,
  nowMs: number,
): RemoteBitrateEvaluation {
  const noChange: RemoteBitrateEvaluation = { state, action: 'none', capMbps: state.capMbps }
  const fps = Number(sample.fps)
  if (!Number.isFinite(fps) || fps < 0) return noChange
  const rttMs = finiteNonNegative(sample.rttMs)
  const jitterMs = finiteNonNegative(sample.jitterMs)
  const latencyCongested =
    (rttMs !== null && rttMs >= REMOTE_BITRATE_HIGH_RTT_MS) ||
    (jitterMs !== null && jitterMs >= REMOTE_BITRATE_HIGH_JITTER_MS)
  const latencyHealthy =
    (rttMs === null || rttMs <= REMOTE_BITRATE_LOW_RTT_MS) &&
    (jitterMs === null || jitterMs <= REMOTE_BITRATE_LOW_JITTER_MS)
  const cooling =
    state.lastChangeAtMs !== null && nowMs - state.lastChangeAtMs < REMOTE_QUALITY_COOLDOWN_MS

  if (fps < REMOTE_QUALITY_LOW_FPS || latencyCongested) {
    const lowStreak = state.lowStreak + 1
    const highStreak = 0
    if (
      lowStreak >= REMOTE_BITRATE_DOWNGRADE_STREAK &&
      state.capMbps > REMOTE_BITRATE_MIN_MBPS &&
      !cooling
    ) {
      const capMbps = Math.max(
        REMOTE_BITRATE_MIN_MBPS,
        roundMbps(state.capMbps * REMOTE_BITRATE_DOWN_FACTOR),
      )
      return {
        state: {
          ...state,
          capMbps,
          lowStreak: 0,
          highStreak: 0,
          lastChangeAtMs: nowMs,
          lastCongestionAtMs: latencyCongested ? nowMs : state.lastCongestionAtMs,
        },
        action: 'down',
        capMbps,
      }
    }
    return { state: { ...state, lowStreak, highStreak }, action: 'none', capMbps: state.capMbps }
  }

  if (fps >= REMOTE_QUALITY_HIGH_FPS) {
    if (!latencyHealthy) {
      return {
        state: { ...state, lowStreak: 0, highStreak: 0 },
        action: 'none',
        capMbps: state.capMbps,
      }
    }
    const highStreak = state.highStreak + 1
    const lowStreak = 0
    const congestionHoldActive =
      state.lastCongestionAtMs != null &&
      nowMs - state.lastCongestionAtMs < REMOTE_BITRATE_CONGESTION_HOLD_MS
    if (
      highStreak >= REMOTE_BITRATE_UPGRADE_STREAK &&
      state.capMbps < state.maxMbps &&
      !congestionHoldActive &&
      (state.lastChangeAtMs === null ||
        nowMs - state.lastChangeAtMs >= REMOTE_BITRATE_RECOVERY_COOLDOWN_MS)
    ) {
      const capMbps = roundMbps(Math.min(state.maxMbps, state.capMbps * REMOTE_BITRATE_UP_FACTOR))
      return {
        state: { ...state, capMbps, lowStreak: 0, highStreak: 0, lastChangeAtMs: nowMs },
        action: 'up',
        capMbps,
      }
    }
    return { state: { ...state, lowStreak, highStreak }, action: 'none', capMbps: state.capMbps }
  }

  return {
    state: { ...state, lowStreak: 0, highStreak: 0 },
    action: 'none',
    capMbps: state.capMbps,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
