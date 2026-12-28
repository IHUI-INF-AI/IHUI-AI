// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * rn-compat/native-video.tsx —— `react-native-video` 在小程序端的 Taro `Video` 承载。
 *
 * RN 端 `components/VideoPlayer.tsx` / `AigcListScreen` 只依赖默认导出组件与
 * `VideoRef`（seek/全屏/暂停/恢复），属性面是 source/paused/rate/poster/onLoad/
 * onProgress/onEnd/onError/全屏回调。小程序用原生 `Video` 组件解码播放，命令式方法
 * 走 `Taro.createVideoContext`，事件名与字段在这里翻译成 RN 契约，共享播放器不用改。
 *
 * 平台边界:支付宝/微信原生播放器不支持逐帧自定义封面叠加，`resizeMode` 映射为
 * `objectFit`（contain/cover/fill）；`rate` 通过 VideoContext.playbackRate 生效。
 */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import Taro from '@tarojs/taro'
import { Video as TaroVideo } from '@tarojs/components'

export interface VideoRef {
  presentFullscreenPlayer: () => void
  dismissFullscreenPlayer: () => void
  seek: (time: number) => void
  pause: () => void
  resume: () => void
}

export interface OnLoadData {
  duration: number
  currentTime: number
}

export interface OnProgressData {
  currentTime: number
  seekableDuration: number
}

export interface OnFullscreenChangeData {
  fullscreen: boolean
}

export interface VideoProps {
  source?: { uri?: string } | number
  paused?: boolean
  rate?: number
  poster?: string
  controls?: boolean
  resizeMode?: 'contain' | 'cover' | 'stretch' | 'none'
  style?: unknown
  testID?: string
  progressUpdateInterval?: number
  onLoad?: (data: OnLoadData) => void
  onProgress?: (data: OnProgressData) => void
  onEnd?: () => void
  onError?: (event: { error: string }) => void
  onFullscreenPlayerDidPresent?: () => void
  onFullscreenPlayerDidDismiss?: () => void
  [key: string]: unknown
}

interface VideoContextLike {
  play?: () => void
  pause?: () => void
  seek?: (position: number) => void
  playbackRate?: (rate: number) => void
  requestFullScreen?: (option?: Record<string, unknown>) => void
  exitFullScreen?: () => void
}

let videoSeq = 0

function mapObjectFit(mode: VideoProps['resizeMode']): 'contain' | 'cover' | 'fill' {
  if (mode === 'cover') return 'cover'
  if (mode === 'stretch') return 'fill'
  return 'contain'
}

function sourceUri(source: VideoProps['source']): string {
  if (typeof source === 'number') return ''
  return String(source?.uri ?? '')
}

const NativeVideo = forwardRef<VideoRef, VideoProps>(function NativeVideo(props, ref) {
  const {
    source,
    paused = false,
    rate = 1,
    poster,
    controls = false,
    resizeMode = 'contain',
    style,
    testID,
    onLoad,
    onProgress,
    onEnd,
    onError,
    onFullscreenPlayerDidPresent,
    onFullscreenPlayerDidDismiss,
  } = props

  const [videoId] = useState(() => `rn-video-${++videoSeq}`)
  const loadedRef = useRef(false)
  const uri = sourceUri(source)
  const objectFit = mapObjectFit(resizeMode)

  const getContext = useCallback((): VideoContextLike | null => {
    try {
      const ctx = Taro.createVideoContext?.(videoId) as VideoContextLike | undefined
      return ctx ?? null
    } catch {
      return null
    }
  }, [videoId])

  useEffect(() => {
    loadedRef.current = false
  }, [uri])

  useEffect(() => {
    const ctx = getContext()
    if (!ctx) return
    try {
      if (paused) ctx.pause?.()
      else ctx.play?.()
    } catch {
      // 播放器上下文尚未就绪时由后续用户点击或自动播放接管
    }
  }, [getContext, paused, uri])

  useEffect(() => {
    const ctx = getContext()
    if (!ctx) return
    try {
      ctx.playbackRate?.(rate)
    } catch {
      // 部分基础库版本不支持 playbackRate，保留 1x 正常播放
    }
  }, [getContext, rate, uri])

  useImperativeHandle(
    ref,
    () => ({
      presentFullscreenPlayer: () => {
        const ctx = getContext()
        try {
          ctx?.requestFullScreen?.({})
        } catch {
          // 无全屏接口时退回页面内播放
        }
      },
      dismissFullscreenPlayer: () => {
        const ctx = getContext()
        try {
          ctx?.exitFullScreen?.()
        } catch {
          // 同上
        }
      },
      seek: (time: number) => {
        const ctx = getContext()
        try {
          ctx?.seek?.(Math.max(0, time))
        } catch {
          // 上下文未就绪时由下一次进度事件校正
        }
      },
      pause: () => {
        try {
          getContext()?.pause?.()
        } catch {
          // 同上
        }
      },
      resume: () => {
        try {
          getContext()?.play?.()
        } catch {
          // 同上
        }
      },
    }),
    [getContext],
  )

  const handleMeta = useCallback(
    (durationRaw: number, currentTime: number) => {
      const duration = Number.isFinite(durationRaw) && durationRaw > 0 ? durationRaw : 0
      if (loadedRef.current || duration <= 0) return
      loadedRef.current = true
      onLoad?.({ duration, currentTime })
    },
    [onLoad],
  )

  const handleLoadedMetaData = useCallback(
    (event: { detail?: { duration?: number } }) => {
      handleMeta(Number(event?.detail?.duration ?? 0), 0)
    },
    [handleMeta],
  )

  const handleTimeUpdate = useCallback(
    (event: { detail?: { currentTime?: number; duration?: number; videoDuration?: number } }) => {
      const detail = event?.detail ?? {}
      const currentTime = Number(detail.currentTime ?? 0)
      const duration = Number(detail.duration ?? detail.videoDuration ?? 0)
      handleMeta(duration, currentTime)
      onProgress?.({
        currentTime,
        seekableDuration: Number.isFinite(duration) && duration > 0 ? duration : 0,
      })
    },
    [handleMeta, onProgress],
  )

  const handleEnded = useCallback(() => {
    onEnd?.()
  }, [onEnd])

  const handleError = useCallback(
    (event: { detail?: { errMsg?: string; error?: string } }) => {
      const detail = event?.detail ?? {}
      const message = String(detail.errMsg || detail.error || '视频播放失败')
      onError?.({ error: message })
    },
    [onError],
  )

  const handleFullscreenChange = useCallback(
    (event: { detail?: { fullScreen?: boolean | number } }) => {
      if (event?.detail?.fullScreen) onFullscreenPlayerDidPresent?.()
      else onFullscreenPlayerDidDismiss?.()
    },
    [onFullscreenPlayerDidPresent, onFullscreenPlayerDidDismiss],
  )

  const videoProps = useMemo(
    () => ({
      id: videoId,
      src: uri,
      controls,
      autoplay: !paused,
      poster,
      objectFit,
      initialTime: 0,
      onLoadedMetaData: handleLoadedMetaData,
      onTimeUpdate: handleTimeUpdate,
      onEnded: handleEnded,
      onError: handleError,
      onFullscreenChange: handleFullscreenChange,
      style: style as Record<string, unknown> | undefined,
      'data-testid': testID,
    }),
    [
      videoId,
      uri,
      controls,
      paused,
      poster,
      objectFit,
      handleLoadedMetaData,
      handleTimeUpdate,
      handleEnded,
      handleError,
      handleFullscreenChange,
      style,
      testID,
    ],
  )

  return <TaroVideo {...(videoProps as never)} />
})

export default NativeVideo
export { NativeVideo as Video }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
