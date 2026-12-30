// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 视频播放器共享核心(mobile-rn 与 miniapp-taro 同一份自绘 chrome)。
 *
 * 两端共用播放/暂停、进度条点击跳转、倍速循环、全屏切换与错误态;
 * 差异只在平台注入:
 *  - 视频载体 `VideoComponent`:RN 传 react-native-video,小程序传 rn-compat/native-video(Taro Video);
 *  - 文案 `labels`:各端从自己的 i18n 取词后传入;
 *  - 全屏沉浸回调 `onFullscreenDidPresent/Dismiss`:RN 端持有沉浸态 token,小程序无需传;
 *  - 配色 `theme`:RN 端传跟随主题/皮肤的 tokens,小程序端使用浅色默认档。
 * 几何/间距全部消费 `@ihui/shared/ui/video-player-spec` 与 design-tokens,不在端内各写一份。
 *
 * 组件配色豁免(palette-exempt-file):播放器顶部/底部控件条压在黑色视频画面上,文字用白色、底用黑/白透明遮罩属于媒体浮层配色,不是页面容器底。
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type Ref } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { rnCssLight, rnRadius, rnRadiusFor, rnLightTokens } from '@ihui/design-tokens';
import { Button, Loading, ProgressBar, Tappable } from '@ihui/ui-native';
import {
  VP_CONTROL_BUTTON_HIT_SLOP_PX,
  VP_CONTROL_GAP_PX,
  VP_ERROR_FONT_PX,
  VP_ERROR_TEXT_PADDING_PX,
  VP_LABEL_FONT_PX,
  VP_OVERLAY_PADDING_PX,
  VP_PROGRESS_BAR_HIT_SLOP_PX,
  VP_PROGRESS_ROW_HEIGHT_PX,
  VP_STAGE_ASPECT,
  VP_TRACK_HEIGHT_PX,
} from '@ihui/shared/ui/video-player-spec';

const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2] as const

export interface VideoPlayerLabels {
  fullscreen: string
  exitFullscreen: string
  play: string
  pause: string
  rate: string
  seek: string
  playError: string
}

export interface VideoPlayerTheme {
  stageBg: string
  overlayText: string
  progressFill: string
  errorText: string
}

export const DEFAULT_VIDEO_PLAYER_THEME: VideoPlayerTheme = {
  stageBg: rnLightTokens.gray[900],
  overlayText: rnLightTokens.surface.light,
  progressFill: rnLightTokens.success.deepText,
  errorText: rnLightTokens.danger.deepText,
}

export interface VideoPlayerVideoRef {
  presentFullscreenPlayer?: () => void
  dismissFullscreenPlayer?: () => void
  seek?: (time: number) => void
}

export interface VideoPlayerVideoProps {
  ref?: Ref<VideoPlayerVideoRef>
  source: { uri: string }
  paused: boolean
  rate: number
  poster?: string
  onLoad: (data: { duration: number; currentTime?: number }) => void
  onProgress: (data: { currentTime: number; seekableDuration?: number }) => void
  onEnd: () => void
  onError: (e: unknown) => void
  onFullscreenPlayerDidPresent?: () => void
  onFullscreenPlayerDidDismiss?: () => void
  resizeMode: 'contain'
  controls: boolean
  style: StyleProp<ViewStyle>
  progressUpdateInterval: number
}

export type VideoPlayerVideoComponent = ComponentType<VideoPlayerVideoProps>

export interface VideoPlayerCoreProps {
  url: string
  title?: string
  startPosition?: number
  poster?: string
  autoplay?: boolean
  loading?: boolean
  controls?: boolean
  onProgress?: (currentTime: number, duration: number) => void
  onComplete?: () => void
  onError?: (msg: string) => void
  onPlay?: () => void
  onPause?: () => void
  labels: VideoPlayerLabels
  theme?: VideoPlayerTheme
  VideoComponent: VideoPlayerVideoComponent
  onFullscreenDidPresent?: () => void
  onFullscreenDidDismiss?: () => void
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function VideoPlayerCore({
  url,
  title,
  startPosition = 0,
  poster,
  autoplay = true,
  loading = false,
  controls = false,
  onProgress,
  onComplete,
  onError,
  onPlay,
  onPause,
  labels,
  theme = DEFAULT_VIDEO_PLAYER_THEME,
  VideoComponent,
  onFullscreenDidPresent,
  onFullscreenDidDismiss,
}: VideoPlayerCoreProps) {
  const ref = useRef<VideoPlayerVideoRef | null>(null)
  const [paused, setPaused] = useState(!autoplay)
  const [currentTime, setCurrentTime] = useState(startPosition)
  const [duration, setDuration] = useState(0)
  const [rate, setRate] = useState<number>(1)
  const [fullscreen, setFullscreen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [containerWidth, setContainerWidth] = useState(0)
  const lastProgressEmit = useRef(0)

  useEffect(() => {
    setCurrentTime(startPosition)
    setDuration(0)
    setIsLoading(true)
    setError('')
    setPaused(!autoplay)
    lastProgressEmit.current = 0
  }, [url, startPosition, autoplay])

  const handleLoad = useCallback((data: { duration: number }) => {
    setIsLoading(false)
    setDuration(data.duration)
  }, [])

  const handleProgress = useCallback(
    (data: { currentTime: number; seekableDuration?: number }) => {
      setCurrentTime(data.currentTime)
      // 限频:每 1s 上报一次,避免父组件频繁重渲染
      if (Math.abs(data.currentTime - lastProgressEmit.current) >= 1) {
        lastProgressEmit.current = data.currentTime
        onProgress?.(data.currentTime, data.seekableDuration || duration)
      }
    },
    [duration, onProgress],
  )

  const handleEnd = useCallback(() => {
    setPaused(true)
    onComplete?.()
  }, [onComplete])

  const handleVideoError = useCallback(
    (e: unknown) => {
      const msg =
        typeof e === 'object' && e && 'error' in e
          ? String((e as { error: unknown }).error)
          : labels.playError
      setError(msg)
      setIsLoading(false)
      onError?.(msg)
    },
    [labels.playError, onError],
  )

  const togglePlay = useCallback(() => {
    const next = !paused
    setPaused(next)
    if (next) onPause?.()
    else onPlay?.()
  }, [paused, onPause, onPlay])

  const cycleRate = useCallback(() => {
    const idx = PLAYBACK_RATES.indexOf(rate as (typeof PLAYBACK_RATES)[number])
    const next = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length] ?? 1
    setRate(next)
  }, [rate])

  const toggleFullscreen = useCallback(() => {
    if (fullscreen) {
      ref.current?.dismissFullscreenPlayer?.()
    } else {
      ref.current?.presentFullscreenPlayer?.()
    }
    setFullscreen((f) => !f)
  }, [fullscreen])

  const handleFullscreenDidPresent = useCallback(() => {
    onFullscreenDidPresent?.()
    setFullscreen(true)
  }, [onFullscreenDidPresent])

  const handleFullscreenDidDismiss = useCallback(() => {
    onFullscreenDidDismiss?.()
    setFullscreen(false)
  }, [onFullscreenDidDismiss])

  const seekTo = useCallback(
    (ratio: number) => {
      if (!duration) return
      const target = Math.max(0, Math.min(1, ratio)) * duration
      ref.current?.seek?.(target)
      setCurrentTime(target)
    },
    [duration],
  )

  const onContainerLayout = useCallback((e: LayoutChangeEvent) => {
    setContainerWidth(e.nativeEvent.layout.width)
  }, [])

  const onProgressBarTap = useCallback(
    (e: { nativeEvent: { locationX: number } }) => {
      if (!containerWidth) return
      seekTo(e.nativeEvent.locationX / containerWidth)
    },
    [containerWidth, seekTo],
  )

  const progressRatio = useMemo(
    () => (duration > 0 ? Math.min(1, currentTime / duration) : 0),
    [currentTime, duration],
  )

  return (
    <View
      className="w-full"
      style={{
        backgroundColor: theme.stageBg,
        aspectRatio: VP_STAGE_ASPECT,
        borderRadius: rnRadiusFor.card,
        overflow: 'hidden',
      }}
      onLayout={onContainerLayout}
      testID="video-player"
    >
      <VideoComponent
        ref={ref}
        source={{ uri: url }}
        paused={paused}
        rate={rate}
        poster={poster}
        onLoad={handleLoad}
        onProgress={handleProgress}
        onEnd={handleEnd}
        onError={handleVideoError}
        onFullscreenPlayerDidPresent={handleFullscreenDidPresent}
        onFullscreenPlayerDidDismiss={handleFullscreenDidDismiss}
        resizeMode="contain"
        controls={controls}
        style={StyleSheet.absoluteFill}
        progressUpdateInterval={1000}
      />

      {isLoading || loading ? (
        <View style={StyleSheet.absoluteFill} className="items-center justify-center">
          <Loading color={theme.overlayText} />
        </View>
      ) : null}

      {error ? (
        <View style={StyleSheet.absoluteFill} className="items-center justify-center">
          <Text
            style={{
              paddingHorizontal: VP_ERROR_TEXT_PADDING_PX,
              textAlign: 'center',
              fontSize: VP_ERROR_FONT_PX,
              color: theme.errorText,
            }}
          >
            {error}
          </Text>
        </View>
      ) : null}

      <View
        className="absolute left-0 right-0 top-0 flex-row items-center bg-black/40"
        style={{ padding: VP_OVERLAY_PADDING_PX }}
      >
        <Text className="flex-1 text-white" style={{ fontSize: VP_LABEL_FONT_PX }} numberOfLines={1}>
          {title ?? ''}
        </Text>
        <Button
          variant="overlay-soft"
          size="xs"
          onPress={toggleFullscreen}
          accessibilityLabel={labels.fullscreen}
          hitSlop={VP_CONTROL_BUTTON_HIT_SLOP_PX}
          testID="video-fullscreen"
        >
          <Text style={{ color: theme.overlayText, fontSize: VP_LABEL_FONT_PX }}>
            {fullscreen ? labels.exitFullscreen : labels.fullscreen}
          </Text>
        </Button>
      </View>

      <View
        className="absolute bottom-0 left-0 right-0 bg-black/50"
        style={{ padding: VP_OVERLAY_PADDING_PX }}
      >
        <View className="flex-row items-center" style={{ gap: VP_CONTROL_GAP_PX }}>
          <Button
            variant="overlay-soft"
            size="xs"
            onPress={togglePlay}
            accessibilityLabel={paused ? labels.play : labels.pause}
            hitSlop={VP_CONTROL_BUTTON_HIT_SLOP_PX}
            testID="video-play-pause"
          >
            <Text style={{ color: theme.overlayText, fontSize: VP_LABEL_FONT_PX }}>
              {paused ? labels.play : labels.pause}
            </Text>
          </Button>
          <Button
            variant="overlay-soft"
            size="xs"
            onPress={cycleRate}
            accessibilityLabel={labels.rate}
            hitSlop={VP_CONTROL_BUTTON_HIT_SLOP_PX}
            testID="video-rate"
          >
            <Text style={{ color: theme.overlayText, fontSize: VP_LABEL_FONT_PX }}>{rate}x</Text>
          </Button>
          <Text className="text-white/80" style={{ fontSize: VP_LABEL_FONT_PX }}>
            {formatTime(currentTime)} / {formatTime(duration)}
          </Text>
        </View>
        <Tappable
          onPress={onProgressBarTap}
          accessibilityLabel={labels.seek}
          hitSlop={VP_PROGRESS_BAR_HIT_SLOP_PX}
          style={{ marginTop: VP_CONTROL_GAP_PX, height: VP_PROGRESS_ROW_HEIGHT_PX }}
          testID="video-progress"
        >
          <ProgressBar
            value={Math.round(progressRatio * 100)}
            height={VP_TRACK_HEIGHT_PX}
            radius={rnRadius.lg}
            trackColor={rnCssLight.white20}
            fillColor={theme.progressFill}
          />
        </Tappable>
      </View>
    </View>
  )
}

export default VideoPlayerCore
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
