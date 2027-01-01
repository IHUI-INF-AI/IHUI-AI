// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { fetchApi } from '@ihui/api-client'
import { remoteReconnectDelay } from '@ihui/shared/constants/remote-connection'
import {
  createRemoteBitrateState,
  evaluateRemoteBitrate,
  type RemoteBitrateState,
} from '@ihui/shared/constants/remote-quality-controller'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useRef, useState } from 'react'
import { BackHandler, StyleSheet, View } from 'react-native'
import { WS_BASE_URL } from '../lib/config'
import { lockRemoteLandscape, restorePortraitOrientation } from '../lib/remote-orientation'
import {
  NATIVE_QUALITY_PRESETS,
  nativeStartBitrateMbps,
  type NativeQualityKey,
} from '../lib/remote-native-quality'
import {
  NativeRemoteControlView,
  type RemoteControlStats,
} from '../components/remote/NativeRemoteControlView'
import {
  NativeRemoteControlHud,
  type NativeTouchMode,
} from '../components/remote/NativeRemoteControlHud'
import { tokens } from '../theme/active-tokens'

/**
 * 手机 → 电脑 原生全屏远控（2026-12-31）。
 *
 * 不再经过 Web `/remote` 页面与 WebView：原生视图直连 `/ws/remote`，MediaCodec 硬解，
 * 触摸手势在原生层直接发 input。控制中心/键盘输入坞/画质设置全部为 RN 原生浮层。
 * 文件传输、终端等高级功能仍可从「工具 → 高级功能（网页版）」回退到 WebViewScreen。
 */

type NativeStats = RemoteControlStats

/** 起播/重建管线后的预热窗口：切档后解码帧率要约 5-8 秒才爬满，等读数稳定再做码率决策，避免把切档瞬态误判成弱网。 */
const NATIVE_BITRATE_WARMUP_MS = 10000
/** 每秒最多评估一次 ABR，给统计留出稳定窗口。 */
const NATIVE_BITRATE_EVAL_INTERVAL_MS = 1000

function viewerWsBase(): string {
  return WS_BASE_URL.replace(/\/+$/, '').replace(/^http/, 'ws')
}

export function NativeRemoteControlScreen({
  deviceId,
  onOpenWebFallback,
}: {
  deviceId: string
  onOpenWebFallback: () => void
}) {
  const navigation = useNavigation()
  const [quality, setQuality] = useState<NativeQualityKey>('uhd')
  const [bitrateMbps, setBitrateMbps] = useState(() =>
    nativeStartBitrateMbps(NATIVE_QUALITY_PRESETS.uhd),
  )
  const [touchMode, setTouchMode] = useState<NativeTouchMode>('direct')
  const [previewUrl, setPreviewUrl] = useState('')
  const [stats, setStats] = useState<NativeStats>({
    state: 'connecting',
    fps: 0,
    width: 0,
    height: 0,
    latencyMs: -1,
  })
  const [panelOpen, setPanelOpen] = useState(false)
  const [keyboardOpen, setKeyboardOpen] = useState(false)
  const [retryNonce, setRetryNonce] = useState(0)
  const [command, setCommand] = useState('')
  const commandSeqRef = useRef(0)
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const retryAttemptRef = useRef(0)
  const requestGenRef = useRef(0)
  const mountedRef = useRef(true)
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

  const applyQuality = useCallback((key: NativeQualityKey) => {
    setQuality(key)
    const startMbps = nativeStartBitrateMbps(NATIVE_QUALITY_PRESETS[key])
    bitrateStateRef.current = createRemoteBitrateState(startMbps)
    setBitrateMbps(startMbps)
    streamingSinceRef.current = 0
    bitrateEvalAtRef.current = 0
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
      setStats((prev) => ({
        ...prev,
        state: prev.state === 'streaming' ? prev.state : 'connecting',
      }))
      try {
        const res = await fetchApi<{ wsToken: string; expiresIn: number }>('/ws/ticket', {
          method: 'POST',
          timeoutMs: 8000,
        })
        if (!mountedRef.current || gen !== requestGenRef.current) return
        const ticket = res.success ? res.data?.wsToken : ''
        if (!ticket) {
          setStats((prev) => ({ ...prev, state: 'error', fps: 0 }))
          scheduleRetry()
          return
        }
        const url =
          `${viewerWsBase()}/ws/remote?role=viewer` +
          `&token=${encodeURIComponent(ticket)}` +
          `&deviceId=${encodeURIComponent(deviceId)}`
        setPreviewUrl(url)
      } catch {
        if (!mountedRef.current || gen !== requestGenRef.current) return
        setStats((prev) => ({ ...prev, state: 'error', fps: 0 }))
        scheduleRetry()
      }
    },
    [deviceId, scheduleRetry],
  )

  // 票据获取 + 重连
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
    void requestTicket(gen)
    return () => {
      mountedRef.current = false
      requestGenRef.current += 1
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current)
        retryTimerRef.current = null
      }
    }
  }, [requestTicket, retryNonce])

  const handleExit = useCallback(() => {
    restorePortraitOrientation()
    if (navigation.canGoBack()) navigation.goBack()
  }, [navigation])

  // 横屏锁 + 隐藏状态栏 + 系统返回键
  useFocusEffect(
    useCallback(() => {
      lockRemoteLandscape()
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (panelOpenRef.current) {
          setPanelOpen(false)
          return true
        }
        if (keyboardOpenRef.current) {
          setKeyboardOpen(false)
          return true
        }
        handleExit()
        return true
      })
      return () => {
        sub.remove()
        restorePortraitOrientation()
      }
    }, [handleExit]),
  )

  const onStats = useCallback(
    (event: { nativeEvent: NativeStats }) => {
      const next = event.nativeEvent
      if (next.state === 'error') {
        streamingSinceRef.current = 0
        setStats((prev) => ({ ...prev, state: 'error', fps: 0 }))
        scheduleRetry()
        return
      }
      if (next.state === 'idle') return
      if (next.state === 'streaming') {
        retryAttemptRef.current = 0
      } else {
        streamingSinceRef.current = 0
      }
      setStats(next)
    },
    [scheduleRetry],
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
      if (current.state !== 'streaming' || current.fps <= 0) return
      if (now - streamingSinceRef.current < NATIVE_BITRATE_WARMUP_MS) return
      if (now - bitrateEvalAtRef.current < NATIVE_BITRATE_EVAL_INTERVAL_MS) return
      bitrateEvalAtRef.current = now
      const evaluated = evaluateRemoteBitrate(bitrateStateRef.current, { fps: current.fps }, now)
      bitrateStateRef.current = evaluated.state
      if (evaluated.action !== 'none') {
        // 档内收缩/抬回码率：分辨率与档位不变，原生视图会自动向被控端重建编码管线。
        setBitrateMbps(evaluated.capMbps)
        streamingSinceRef.current = 0
      }
    }, NATIVE_BITRATE_EVAL_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [stats.state])

  const onControlEvent = useCallback((event: { nativeEvent: { type: string } }) => {
    if (event.nativeEvent.type === 'toggle_keyboard') {
      setKeyboardOpen((open) => !open)
      setPanelOpen(false)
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
    setStats((prev) => ({ ...prev, state: 'connecting', fps: 0 }))
    setRetryNonce((n) => n + 1)
  }, [])

  const preset = NATIVE_QUALITY_PRESETS[quality]

  return (
    <View style={styles.root}>
      <StatusBar hidden />
      {NativeRemoteControlView ? (
        <NativeRemoteControlView
          style={StyleSheet.absoluteFill}
          previewUrl={previewUrl}
          active
          interactive
          streamWidth={preset.width}
          streamBitrateMbps={bitrateMbps}
          streamFps={preset.fps}
          streamMonitor={0}
          touchMode={touchMode}
          command={command}
          onPreviewStats={onStats}
          onControlEvent={onControlEvent}
        />
      ) : null}
      <NativeRemoteControlHud
        stats={stats}
        quality={quality}
        touchMode={touchMode}
        panelOpen={panelOpen}
        keyboardOpen={keyboardOpen}
        onQualityChange={applyQuality}
        onTouchModeChange={setTouchMode}
        onOpenPanel={() => setPanelOpen(true)}
        onClosePanel={() => setPanelOpen(false)}
        onToggleKeyboard={() => setKeyboardOpen((open) => !open)}
        onBatch={sendBatch}
        onOpenWebFallback={onOpenWebFallback}
        onExit={handleExit}
        onRetry={handleRetry}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: tokens.surface.dark,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
