// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { fetchApi } from '@ihui/api-client'
import { remoteReconnectDelay } from '@ihui/shared/constants/remote-connection'
import { rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { Loading } from '@ihui/ui-native'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Platform,
  StyleSheet,
  Text,
  View,
  requireNativeComponent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { reportNativeRemoteWsFailure, resolveNativeRemoteWsBase } from '../../lib/direct-ws'
import { tokens } from '../../theme/active-tokens'

/**
 * 远控总览页的电脑实时预览小窗（2026-12-21）。
 *
 * 原生 Android 视图（MediaCodec 硬解 + TextureView）承载 60fps 画面；
 * JS 这层只负责换一次性 ws 票据、断线重取票据重连，以及把状态/实测帧率叠在画面上。
 * 离开总览页（active=false）立即断流，把被控端推流让给全屏控制页。
 */

type PreviewState = 'connecting' | 'waiting' | 'streaming' | 'error'

type PreviewStats = {
  state: PreviewState | 'idle'
  fps: number
  width: number
  height: number
  latencyMs?: number
}

export type NativePreviewProps = {
  style?: StyleProp<ViewStyle>
  previewUrl: string
  active: boolean
  interactive?: boolean
  streamWidth?: number
  streamBitrateMbps?: number
  streamFps?: number
  streamMonitor?: number
  touchMode?: 'direct' | 'trackpad' | 'vpointer'
  command?: string
  onPreviewStats?: (event: NativeSyntheticEvent<PreviewStats>) => void
  onControlEvent?: (event: NativeSyntheticEvent<{ type: string }>) => void
}

export const NativePreview =
  Platform.OS === 'android' ? requireNativeComponent<NativePreviewProps>('IHUIRemotePreview') : null

function viewerWsBase(base: string): string {
  return base.replace(/\/+$/, '').replace(/^http/, 'ws')
}

export function RemotePreview({ deviceId, active }: { deviceId: string; active: boolean }) {
  const [previewUrl, setPreviewUrl] = useState('')
  const [state, setState] = useState<PreviewState>('connecting')
  const [fps, setFps] = useState(0)
  const [retryNonce, setRetryNonce] = useState(0)
  const activeRef = useRef(active)
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const retryAttemptRef = useRef(0)
  const requestGenRef = useRef(0)
  const wsBaseUsedRef = useRef('')

  activeRef.current = active

  const scheduleRetry = useCallback(() => {
    if (retryTimerRef.current) return
    const delay = remoteReconnectDelay(retryAttemptRef.current)
    retryAttemptRef.current += 1
    retryTimerRef.current = setTimeout(() => {
      retryTimerRef.current = null
      if (activeRef.current) setRetryNonce((n) => n + 1)
    }, delay)
  }, [])

  useEffect(() => {
    requestGenRef.current += 1
    const gen = requestGenRef.current
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current)
      retryTimerRef.current = null
    }
    if (!active || !deviceId || !NativePreview) {
      setPreviewUrl('')
      setFps(0)
      if (!active) retryAttemptRef.current = 0
      return
    }
    let cancelled = false
    setState('connecting')
    setFps(0)
    // 等新票据期间摘掉旧连接，别让旧原生视图在重试等待期继续上报 error 再排一次重连。
    setPreviewUrl('')
    void (async () => {
      try {
        const res = await fetchApi<{ wsToken: string; expiresIn: number }>('/ws/ticket', {
          method: 'POST',
        })
        if (cancelled || gen !== requestGenRef.current) return
        const ticket = res.success ? res.data?.wsToken : ''
        if (!ticket) {
          setState('error')
          scheduleRetry()
          return
        }
        const wsBase = resolveNativeRemoteWsBase()
        wsBaseUsedRef.current = wsBase
        const url =
          `${viewerWsBase(wsBase)}/ws/remote?role=viewer` +
          `&token=${encodeURIComponent(ticket)}` +
          `&deviceId=${encodeURIComponent(deviceId)}`
        setPreviewUrl(url)
      } catch {
        if (cancelled || gen !== requestGenRef.current) return
        setState('error')
        scheduleRetry()
      }
    })()
    return () => {
      cancelled = true
    }
  }, [active, deviceId, retryNonce, scheduleRetry])

  useEffect(
    () => () => {
      requestGenRef.current += 1
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current)
        retryTimerRef.current = null
      }
    },
    [],
  )

  const onStats = useCallback(
    (event: NativeSyntheticEvent<PreviewStats>) => {
      if (!activeRef.current) return
      const next = event.nativeEvent
      if (next.state === 'idle') return
      if (next.state === 'error') {
        reportNativeRemoteWsFailure(wsBaseUsedRef.current)
        setState('error')
        setFps(0)
        scheduleRetry()
        return
      }
      setState(next.state)
      if (next.state === 'streaming') {
        retryAttemptRef.current = 0
        // 断流后看门狗排了重连，但被控端晚到的画面先恢复：撤销定时器，别把已经恢复的好流拆掉。
        if (retryTimerRef.current) {
          clearTimeout(retryTimerRef.current)
          retryTimerRef.current = null
        }
      }
      setFps(next.state === 'streaming' ? next.fps : 0)
    },
    [scheduleRetry],
  )

  const streaming = state === 'streaming'
  const fpsLabel = streaming && fps > 0 ? `${fps} FPS` : '连接中'
  const statusText =
    state === 'error'
      ? '画面暂时连不上，正在重试…'
      : state === 'waiting'
        ? '正在等待电脑画面…'
        : '正在连接电脑画面…'

  return (
    <View style={styles.root}>
      {NativePreview && previewUrl ? (
        <NativePreview
          style={StyleSheet.absoluteFill}
          previewUrl={previewUrl}
          active={active}
          onPreviewStats={onStats}
        />
      ) : null}

      {!streaming ? (
        <View style={styles.center} pointerEvents="none">
          <Loading size="md" color={tokens.text.inverse} />
          <Text style={styles.centerText} numberOfLines={2}>
            {statusText}
          </Text>
        </View>
      ) : null}

      <View style={styles.topRow} pointerEvents="none">
        <View style={styles.tag}>
          <View
            style={[
              styles.dot,
              { backgroundColor: streaming ? tokens.success.DEFAULT : tokens.text.tertiary },
            ]}
          />
          <Text style={styles.tagText}>实时预览</Text>
        </View>
        <View style={styles.tag}>
          <Text style={styles.tagText}>{fpsLabel}</Text>
        </View>
      </View>

      <View style={styles.bottomRow} pointerEvents="none">
        <View style={styles.tag}>
          <Text style={styles.tagText}>点一下接管这台电脑</Text>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: tokens.surface.dark,
  },
  center: {
    position: 'absolute',
    top: rnSpacing.none,
    left: rnSpacing.none,
    right: rnSpacing.none,
    bottom: rnSpacing.none,
    alignItems: 'center',
    justifyContent: 'center',
    gap: rnSpacing.sm,
    paddingHorizontal: rnSpacing.lg,
  },
  centerText: {
    color: tokens.text.inverse,
    fontSize: rnType.caption.size,
    textAlign: 'center',
  },
  topRow: {
    position: 'absolute',
    top: rnSpacing.sm,
    left: rnSpacing.sm,
    right: rnSpacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
  },
  bottomRow: {
    position: 'absolute',
    left: rnSpacing.sm,
    right: rnSpacing.sm,
    bottom: rnSpacing.sm,
    flexDirection: 'row',
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['2xs'],
    borderRadius: rnRadiusFor.chip,
    backgroundColor: tokens.overlay.modal,
  },
  dot: {
    width: rnSpacing.sm,
    height: rnSpacing.sm,
    borderRadius: rnRadiusFor.tiny,
  },
  tagText: {
    color: tokens.text.inverse,
    fontSize: rnType.caption.size,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
