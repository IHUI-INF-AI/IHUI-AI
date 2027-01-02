// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 手机 → 电脑 原生全屏远控（共享屏，2027-01-01 从 RN 端提升）。
 *
 * 原生视频视图与 HUD 由 RN 宿主注入（原生模块/剪贴板/安全区仍是端内平台能力），
 * 连接票据、重连退避、统计上报与码率 ABR 全状态统一收口在共享层，RN 端只保留薄壳。
 * Web 端同源画质档位仍以 Web 控制台为准，本文件仅服务端侧原生远控屏。
 */

import { fetchApi } from '@ihui/api-client'
import { remoteReconnectDelay } from '@ihui/shared/constants/remote-connection'
import {
  createRemoteBitrateState,
  evaluateRemoteBitrate,
  REMOTE_BITRATE_EVAL_INTERVAL_MS,
  REMOTE_BITRATE_WARMUP_MS,
  REMOTE_QUALITY_ORDER,
  REMOTE_QUALITY_PRESETS,
  REMOTE_RELAY_SAFE_BITRATE_MBPS,
  reduceRemoteBitrateNow,
  remoteEffectiveBitrateMbps,
  type RemoteBitrateState,
  type RemoteQualityPresetSpec,
  type RemoteQualityTier,
} from '@ihui/shared/constants/remote-quality-controller'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { BackHandler } from 'react-native'
import { INITIAL_NATIVE_REMOTE_STATS, type NativeRemoteControlStats } from './native-remote-stats'

export type { NativeRemoteControlStats } from './native-remote-stats'

export type NativeQualityKey = RemoteQualityTier

export type NativeQualityPreset = RemoteQualityPresetSpec

/**
 * 手机原生远控画质档位：与 Web 控制台共用 @ihui/shared/constants/remote-quality-controller
 * 的同一份档位数据，不再在端内抄第二份数值（2027-01-01 统一）。
 */
export const NATIVE_QUALITY_PRESETS: Record<NativeQualityKey, NativeQualityPreset> =
  REMOTE_QUALITY_PRESETS

export const NATIVE_QUALITY_ORDER: NativeQualityKey[] = REMOTE_QUALITY_ORDER

/**
 * 原生远控目前固定走公网中继（direct=false），被控端中继安全带宽为 5.5Mbps：
 * 所有档位先按共享口径 min(档位码率, 5.5Mbps) 起播，再由帧率 / 平滑 RTT / 抖动共同驱动的 ABR
 * 在档内收放码率，既保留分辨率/帧率档位，也不会在广域网抖动时卡死。安全上限与 Web 共用共享层单一来源。
 */
export const NATIVE_RELAY_SAFE_BITRATE_MBPS = REMOTE_RELAY_SAFE_BITRATE_MBPS

export function nativeStartBitrateMbps(preset: NativeQualityPreset): number {
  return remoteEffectiveBitrateMbps(preset.bitrateMbps, false)
}

export type NativeTouchMode = 'direct' | 'trackpad' | 'vpointer'

export interface NativeRemoteControlViewRenderProps {
  previewUrl: string
  streamWidth: number
  streamBitrateMbps: number
  streamFps: number
  touchMode: NativeTouchMode
  command: string
  onPreviewStats: (event: { nativeEvent: NativeRemoteControlStats }) => void
  onControlEvent: (event: { nativeEvent: { type: string } }) => void
}

export interface NativeRemoteControlHudRenderProps {
  stats: NativeRemoteControlStats
  quality: NativeQualityKey
  touchMode: NativeTouchMode
  panelOpen: boolean
  keyboardOpen: boolean
  onQualityChange: (key: NativeQualityKey) => void
  onTouchModeChange: (mode: NativeTouchMode) => void
  onOpenPanel: () => void
  onClosePanel: () => void
  onToggleKeyboard: () => void
  onBatch: (actions: Array<Record<string, unknown>>) => void
  onOpenWebFallback: () => void
  onExit: () => void
  onRetry: () => void
}

export interface NativeRemoteControlScreenProps {
  deviceId: string
  /**
   * WebSocket 基地址（http/https 或 ws/wss 均可，共享屏会归一成 ws）。
   * 可传函数：每次换票建连时现取，宿主端可据此在「国内直连优先」与「稳定入口兜底」间切换。
   */
  wsBaseUrl: string | (() => string)
  /** 当前屏是否处于前台/聚焦：失焦时摘掉系统返回键监听，避免拦截其他屏的返回。 */
  focused?: boolean
  onOpenWebFallback: () => void
  onExit: () => void
  /** 注入端内原生视频视图（Android MediaCodec / 其他端原生模块）。 */
  renderView: (props: NativeRemoteControlViewRenderProps) => ReactNode
  /** 注入端内原生 HUD 浮层（安全区、剪贴板等平台能力留在宿主）。 */
  renderHud: (props: NativeRemoteControlHudRenderProps) => ReactNode
  /** 原生建连/流异常时上报本次使用的 WS 基址，宿主可据此把失效直连短时熔断回主入口。 */
  onConnectionError?: (wsBaseUsed: string) => void
  /** 原生流恢复/进入播放时上报本次使用的 WS 基址。 */
  onConnectionHealthy?: (wsBaseUsed: string) => void
}

function viewerWsBase(wsBaseUrl: string): string {
  return wsBaseUrl.replace(/\/+$/, '').replace(/^http/, 'ws')
}

export function NativeRemoteControlScreen({
  deviceId,
  wsBaseUrl,
  focused = true,
  onOpenWebFallback,
  onExit,
  onConnectionError,
  onConnectionHealthy,
  renderView,
  renderHud,
}: NativeRemoteControlScreenProps) {
  const [quality, setQuality] = useState<NativeQualityKey>('uhd')
  const [bitrateMbps, setBitrateMbps] = useState(() =>
    nativeStartBitrateMbps(NATIVE_QUALITY_PRESETS.uhd),
  )
  const [touchMode, setTouchMode] = useState<NativeTouchMode>('direct')
  const [previewUrl, setPreviewUrl] = useState('')
  const [stats, setStats] = useState<NativeRemoteControlStats>(() => ({
    ...INITIAL_NATIVE_REMOTE_STATS,
  }))
  const [panelOpen, setPanelOpen] = useState(false)
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const [retryNonce, setRetryNonce] = useState(0)
  const [command, setCommand] = useState('')
  const commandSeqRef = useRef(0)
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const retryAttemptRef = useRef(0)
  const requestGenRef = useRef(0)
  const mountedRef = useRef(true)
  const focusedRef = useRef(focused)
  focusedRef.current = focused
  const qualityRef = useRef<NativeQualityKey>('uhd')
  const statsRef = useRef(stats)
  statsRef.current = stats
  const panelOpenRef = useRef(panelOpen)
  panelOpenRef.current = panelOpen
  const keyboardOpenRef = useRef(keyboardOpen)
  keyboardOpenRef.current = keyboardOpen

  const bitrateStateRef = useRef<RemoteBitrateState>(
    createRemoteBitrateState(nativeStartBitrateMbps(NATIVE_QUALITY_PRESETS.uhd)),
  )
  const streamingSinceRef = useRef(0)
  const bitrateEvalAtRef = useRef(0)
  const wsBaseUsedRef = useRef('')
  const lastLatencySeqRef = useRef(-1)
  const lastRawLatencyRef = useRef<number | null>(null)
  const smoothedLatencyRef = useRef<number | null>(null)
  const latencyJitterRef = useRef<number | null>(null)
  const lastLinkRef = useRef<NativeRemoteControlStats['link']>(undefined)

  const resetLatencySmoothing = useCallback(() => {
    lastLatencySeqRef.current = -1
    lastRawLatencyRef.current = null
    smoothedLatencyRef.current = null
    latencyJitterRef.current = null
  }, [])

  const applyQuality = useCallback(
    (key: NativeQualityKey) => {
      // 重复点当前已选档位不重建编码管线、也不把 ABR 已收下来的码率重置回最高。
      if (qualityRef.current === key) return
      const prevKey = qualityRef.current
      qualityRef.current = key
      setQuality(key)
      const startMbps = nativeStartBitrateMbps(NATIVE_QUALITY_PRESETS[key])
      const prevStartMbps = nativeStartBitrateMbps(NATIVE_QUALITY_PRESETS[prevKey])
      // 超清↔原画在公网中继下有效编码宽度/起播码率相同（被控端按 effective width 归一，5.5Mbps 封顶），
      // 切档只换档位标签，保留已经自适应下来的码率、平滑 RTT 与拥塞观察窗，不能把码率重置回 5.5Mbps 再冲一次队列。
      if (startMbps === prevStartMbps) return
      bitrateStateRef.current = createRemoteBitrateState(startMbps)
      setBitrateMbps(startMbps)
      streamingSinceRef.current = 0
      bitrateEvalAtRef.current = 0
      resetLatencySmoothing()
    },
    [resetLatencySmoothing],
  )

  // 连接失败/等不到首帧也按一次 0 帧窗口计入 ABR：弱网起播连 5.5Mbps 首帧都拿不到时，
  // 状态机从未进入 streaming，光靠每秒采样永远降不了码率，会反复用同一档位重连死循环。
  const evaluateFailedAttempt = useCallback(() => {
    const evaluated = evaluateRemoteBitrate(bitrateStateRef.current, { fps: 0 }, Date.now())
    bitrateStateRef.current = evaluated.state
    if (evaluated.action !== 'none') {
      setBitrateMbps(evaluated.capMbps)
    }
  }, [])

  const scheduleRetry = useCallback(() => {
    if (retryTimerRef.current) return
    const delay = remoteReconnectDelay(retryAttemptRef.current)
    retryAttemptRef.current += 1
    retryTimerRef.current = setTimeout(() => {
      retryTimerRef.current = null
      if (mountedRef.current) setRetryNonce((n) => n + 1)
    }, delay)
  }, [])

  const requestTicket = useCallback(
    async (gen: number) => {
      // 取新票据前旧连接已被清掉：必须回到 connecting 并把帧率/延迟读数清零，
      // 不能让上一路流的 streaming 状态和旧帧率继续驱动 HUD 与 ABR 评估。
      streamingSinceRef.current = 0
      resetLatencySmoothing()
      setStats((prev) => ({
        ...prev,
        state: 'connecting',
        fps: 0,
        latencyMs: -1,
      }))
      try {
        const res = await fetchApi<{ wsToken: string; expiresIn: number }>('/ws/ticket', {
          method: 'POST',
          timeoutMs: 8000,
        })
        if (!mountedRef.current || gen !== requestGenRef.current) return
        const ticket = res.success ? res.data?.wsToken : ''
        if (!ticket) {
          setStats((prev) => ({ ...prev, state: 'error', fps: 0, latencyMs: -1 }))
          scheduleRetry()
          return
        }
        const wsBase = typeof wsBaseUrl === 'function' ? wsBaseUrl() : wsBaseUrl
        wsBaseUsedRef.current = wsBase
        const url =
          `${viewerWsBase(wsBase)}/ws/remote?role=viewer` +
          `&token=${encodeURIComponent(ticket)}` +
          `&deviceId=${encodeURIComponent(deviceId)}`
        setPreviewUrl(url)
      } catch {
        if (!mountedRef.current || gen !== requestGenRef.current) return
        setStats((prev) => ({ ...prev, state: 'error', fps: 0, latencyMs: -1 }))
        scheduleRetry()
      }
    },
    [deviceId, resetLatencySmoothing, scheduleRetry, wsBaseUrl],
  )

  // 票据获取 + 重连；失焦（导航压栈/退出页面）立刻摘掉连接并清掉重连定时器，重新聚焦再取新票据。
  useEffect(() => {
    mountedRef.current = true
    requestGenRef.current += 1
    const gen = requestGenRef.current
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current)
      retryTimerRef.current = null
    }
    setPreviewUrl('')
    streamingSinceRef.current = 0
    if (!focused) {
      setStats((prev) => (prev.state === 'idle' ? prev : { ...prev, state: 'idle', fps: 0 }))
    } else {
      void requestTicket(gen)
    }
    return () => {
      mountedRef.current = false
      requestGenRef.current += 1
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current)
        retryTimerRef.current = null
      }
    }
  }, [focused, requestTicket, retryNonce])

  // 系统返回键：先收浮层/键盘，再退出远控
  useEffect(() => {
    if (!focused) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (panelOpenRef.current) {
        setPanelOpen(false)
        return true
      }
      if (keyboardOpenRef.current) {
        setKeyboardOpen(false)
        return true
      }
      onExit()
      return true
    })
    return () => sub.remove()
  }, [focused, onExit])

  const onStats = useCallback(
    (event: { nativeEvent: NativeRemoteControlStats }) => {
      // 失焦后原生视图正在断开，残留的 idle/error 事件不能再触发重连或改写状态。
      if (!focusedRef.current) return
      const next = event.nativeEvent
      if (next.state === 'error') {
        streamingSinceRef.current = 0
        resetLatencySmoothing()
        onConnectionError?.(wsBaseUsedRef.current)
        setStats((prev) => ({ ...prev, state: 'error', fps: 0, latencyMs: -1 }))
        // 同一次故障可能从 WS/看门狗先后上报多条 error：已排重连时不再重复计 ABR 失败样本。
        if (!retryTimerRef.current) {
          evaluateFailedAttempt()
          scheduleRetry()
        }
        return
      }
      if (next.state === 'idle') return
      if (next.state === 'streaming') {
        retryAttemptRef.current = 0
        onConnectionHealthy?.(wsBaseUsedRef.current)
        // 断流后看门狗已排了重连定时器，但被控端晚到的画面可能先恢复：撤销定时器，别把好流拆掉重连。
        if (retryTimerRef.current) {
          clearTimeout(retryTimerRef.current)
          retryTimerRef.current = null
        }
      } else {
        streamingSinceRef.current = 0
      }
      // 延迟读数按原生 pong 序号逐个做 EWMA 平滑，并同步算出抖动供 ABR 使用：
      // HUD 不再跟着单次蜂窝调度尖峰猛跳，ABR 也能区分「偶发一次尖峰」和「持续队列积压」。
      // 中继 ↔ 直连切换时通道基准完全不同（直连 10~30ms、中继 50~80ms），必须清空旧通道平滑值，
      // 否则切到直连后还会被旧中继样本拖住几秒。
      if (next.link !== lastLinkRef.current) {
        lastLinkRef.current = next.link
        lastLatencySeqRef.current = -1
        lastRawLatencyRef.current = null
        smoothedLatencyRef.current = null
        latencyJitterRef.current = null
      }
      let displayLatencyMs = next.latencyMs
      const rawLatency = next.latencyMs
      if (typeof rawLatency === 'number' && rawLatency >= 0) {
        const seq = next.latencySeq
        const fresh =
          typeof seq === 'number'
            ? seq !== lastLatencySeqRef.current
            : rawLatency !== lastRawLatencyRef.current
        if (fresh) {
          if (typeof seq === 'number') lastLatencySeqRef.current = seq
          lastRawLatencyRef.current = rawLatency
          const prev = smoothedLatencyRef.current
          if (prev === null) {
            smoothedLatencyRef.current = rawLatency
            latencyJitterRef.current = 0
          } else {
            const deviation = Math.abs(rawLatency - prev)
            const prevJitter = latencyJitterRef.current ?? 0
            latencyJitterRef.current = prevJitter + (deviation - prevJitter) * 0.3
            smoothedLatencyRef.current = prev + (rawLatency - prev) * 0.3
          }
        }
        if (smoothedLatencyRef.current !== null) {
          displayLatencyMs = Math.round(smoothedLatencyRef.current)
        }
      }
      setStats({ ...next, latencyMs: displayLatencyMs })
    },
    [
      evaluateFailedAttempt,
      onConnectionError,
      onConnectionHealthy,
      resetLatencySmoothing,
      scheduleRetry,
    ],
  )

  // ABR 独立按 1 秒采样：原生统计只在 fps/延迟变化时上报，网络跌到某个低帧后读数可能保持不变，
  // 不能把「事件次数」当时间窗，否则连续两次低帧永远凑不齐。
  useEffect(() => {
    if (stats.state !== 'streaming') {
      streamingSinceRef.current = 0
      return
    }
    if (!streamingSinceRef.current) streamingSinceRef.current = Date.now()
    const timer = setInterval(() => {
      const current = statsRef.current
      const now = Date.now()
      if (current.state !== 'streaming') return
      if (current.fps < 0) return
      if (now - streamingSinceRef.current < REMOTE_BITRATE_WARMUP_MS) return
      if (now - bitrateEvalAtRef.current < REMOTE_BITRATE_EVAL_INTERVAL_MS) return
      bitrateEvalAtRef.current = now
      const evaluated = evaluateRemoteBitrate(
        bitrateStateRef.current,
        {
          fps: current.fps,
          rttMs: smoothedLatencyRef.current ?? undefined,
          jitterMs: latencyJitterRef.current ?? undefined,
        },
        now,
      )
      bitrateStateRef.current = evaluated.state
      if (evaluated.action !== 'none') {
        // 档内收缩/抬回码率：分辨率与档位不变，原生视图会原地换编码器（不清解码队列、不断流）。
        // 不再清零预热起点：只用共享 ABR 的 8 秒改档冷却防抖，避免每次降档后又白等 10 秒才评估。
        setBitrateMbps(evaluated.capMbps)
        bitrateEvalAtRef.current = now
      }
    }, REMOTE_BITRATE_EVAL_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [stats.state])

  const onControlEvent = useCallback((event: { nativeEvent: { type: string } }) => {
    const type = event.nativeEvent.type
    if (type === 'toggle_keyboard') {
      setKeyboardOpen((open) => !open)
      setPanelOpen(false)
      return
    }
    if (type === 'network_congested') {
      // 公网中继发送缓冲持续超限（服务端已做 1.2 秒防抖 + 8 秒冷却）：立即收一档码率，
      // 原生视图原地换编码器不断流；保留预热起点，只靠共享 ABR 的改档冷却防抖。
      if (!focusedRef.current) return
      const now = Date.now()
      const evaluated = reduceRemoteBitrateNow(bitrateStateRef.current, now)
      bitrateStateRef.current = evaluated.state
      if (evaluated.action !== 'none') {
        setBitrateMbps(evaluated.capMbps)
        bitrateEvalAtRef.current = now
      }
    }
  }, [])

  const sendBatch = useCallback((actions: Array<Record<string, unknown>>) => {
    if (!actions.length) return
    commandSeqRef.current += 1
    setCommand(JSON.stringify({ type: 'batch', seq: commandSeqRef.current, ops: actions }))
  }, [])

  const handleRetry = useCallback(() => {
    retryAttemptRef.current = 0
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current)
      retryTimerRef.current = null
    }
    streamingSinceRef.current = 0
    bitrateEvalAtRef.current = 0
    resetLatencySmoothing()
    setStats((prev) => ({ ...prev, state: 'connecting', fps: 0, latencyMs: -1 }))
    setRetryNonce((n) => n + 1)
  }, [resetLatencySmoothing])

  const preset = NATIVE_QUALITY_PRESETS[quality]

  return (
    <>
      {renderView({
        previewUrl,
        streamWidth: preset.width,
        streamBitrateMbps: bitrateMbps,
        // 原生端优先 90 帧：原生视图会按屏幕实际刷新率自动回落 60（只支持 60Hz 的机型保持 60 帧）。
        // Web 与共享档位数据仍保持原 60 帧基线不变。
        streamFps: 90,
        touchMode,
        command,
        onPreviewStats: onStats,
        onControlEvent,
      })}
      {renderHud({
        stats,
        quality,
        touchMode,
        panelOpen,
        keyboardOpen,
        onQualityChange: applyQuality,
        onTouchModeChange: setTouchMode,
        onOpenPanel: () => setPanelOpen(true),
        onClosePanel: () => setPanelOpen(false),
        onToggleKeyboard: () => setKeyboardOpen((open) => !open),
        onBatch: sendBatch,
        onOpenWebFallback,
        onExit,
        onRetry: handleRetry,
      })}
    </>
  )
}
