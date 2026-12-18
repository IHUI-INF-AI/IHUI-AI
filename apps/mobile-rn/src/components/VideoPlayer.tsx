// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 视频播放器(mobile-rn 端)
 *
 * 核心能力:
 * - 基于 react-native-video 真视频解码(非 <Image> 假播放)
 * - 自定义控制条:播放/暂停、进度拖拽、倍速切换、全屏切换
 * - 进度回调:onProgress(供上层记录学习进度)
 * - 完成回调:onComplete(供上层标记课时完成)
 *
 * 设计取舍:
 * - 控制条用 RN 原生组件 + 状态,不用任何 Native Module(避免 Android/iOS 链接踩坑)
 * - 全屏切换:用 react-native-video 内置 presentFullscreenPlayer()(iOS 走原生全屏;Android 走全屏 Activity)
 * - 倍速:用 Video.rate 状态属性
 * - 拖拽:PanResponder 处理进度条(非全屏模式),松手后 onSeek
 *
 * 组件配色豁免(palette-exempt-file):播放器顶部/底部控件条压在黑色视频画面上,文字用白色、底用黑/白透明遮罩属于媒体浮层配色,不是页面容器底。
 * 测试:
 * - 'react-native-video' 在测试环境被 mock 为纯 React 组件(无原生绑定)
 * - 控件点击/拖拽事件通过 fireEvent 触发
 */
import { tokens } from '../theme/active-tokens'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { acquireVideoImmersive, releaseVideoImmersive } from '../lib/video-immersive'
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type View as ViewType,
} from 'react-native'
import Video, { type VideoRef, type OnProgressData, type OnLoadData } from 'react-native-video'
import { useI18n } from '../i18n'
import type { VideoPlayerMinimalProps } from '@ihui/types'
import { rnRadius, rnRadiusFor } from '@ihui/design-tokens'
import {
  VP_CONTROL_BUTTON_HIT_SLOP_PX,
  VP_CONTROL_GAP_PX,
  VP_LABEL_FONT_PX,
  VP_OVERLAY_PADDING_PX,
  VP_PROGRESS_BAR_HIT_SLOP_PX,
  VP_PROGRESS_ROW_HEIGHT_PX,
  VP_STAGE_ASPECT,
  VP_TRACK_HEIGHT_PX,
} from '@ihui/shared/ui/video-player-spec'

import { Loading, ProgressBar } from '@ihui/ui-native'
const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2] as const

// 共享类型 VideoPlayerMinimalProps 已下沉到 @ihui/types,
// 本地 Props extends Omit<Minimal,'url'> 并将 url 改为必选,
// 追加 title/startPosition/controls(mobile-rn 专属字段)。
// miniapp-taro 字段名不同(src/onTimeUpdate/onEnded),不 extends Minimal,保留本地定义。
export interface VideoPlayerProps extends Omit<VideoPlayerMinimalProps, 'url'> {
  /** 视频 URL(HLS / MP4 / 其他 react-native-video 支持的协议) */
  url: string
  /** 标题(显示在控制条上方) */
  title?: string
  /** 起始播放位置(秒) */
  startPosition?: number
  /** 封面图(与小程序端同名同义):喂给 react-native-video 原生 poster,播放前展示 */
  poster?: string
  /** 是否自动播放(与小程序端同名同义,默认 true:沿用本端 paused=false 的既有行为) */
  autoplay?: boolean
  /** 外部加载态(与小程序端同名同义):与内部 onLoad 状态取或后显示加载占位 */
  loading?: boolean
  /** 开始播放回调(与小程序端同名同义) */
  onPlay?: () => void
  /** 暂停回调(与小程序端同名同义) */
  onPause?: () => void
  /**
   * 原生控制条开关(与小程序端同名同义)。
   * 本端默认为 false —— 既有版面是自绘控制条;传 true 时把原生 chrome 一并打开。
   */
  controls?: boolean
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function VideoPlayer({
  url,
  title,
  startPosition = 0,
  poster,
  autoplay = true,
  loading = false,
  onProgress,
  onComplete,
  onError,
  onPlay,
  onPause,
  controls = false,
}: VideoPlayerProps) {
  const { t } = useI18n()
  const ref = useRef<VideoRef>(null)
  const [paused, setPaused] = useState(!autoplay)
  const [currentTime, setCurrentTime] = useState(startPosition)
  const [duration, setDuration] = useState(0)
  const [rate, setRate] = useState<number>(1)
  const [fullscreen, setFullscreen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [containerWidth, setContainerWidth] = useState(0)
  const lastProgressEmit = useRef(0)

  /**
   * 全屏播放器窗口的「沉浸态」上报(原因与三条不许漂的写法见 src/lib/video-immersive.ts 头注)。
   * 本组件只报布尔,不取色、不碰顶距 —— 带位仍由 App 根 View 那一处单点绘制(守门 97 S1)。
   * 令牌按实例持有并**在卸载时释放**:路由被弹出、播放器随树卸载而原生窗口还没收回时,
   * 若不释放,带色会停在黑色再也没人把它翻回来(那等于把一处缺陷换成另一处更隐蔽的缺陷)。
   */
  const immersiveToken = useRef<string | null>(null)
  const holdImmersive = useCallback(() => {
    if (immersiveToken.current === null) immersiveToken.current = acquireVideoImmersive()
  }, [])
  const dropImmersive = useCallback(() => {
    if (immersiveToken.current !== null) {
      releaseVideoImmersive(immersiveToken.current)
      immersiveToken.current = null
    }
  }, [])
  useEffect(() => dropImmersive, [dropImmersive])

  // 重置到新的视频时清空内部状态
  useEffect(() => {
    setCurrentTime(startPosition)
    setDuration(0)
    setIsLoading(true)
    setError('')
    setPaused(!autoplay)
    lastProgressEmit.current = 0
  }, [url, startPosition, autoplay])

  const handleLoad = useCallback((data: OnLoadData) => {
    setIsLoading(false)
    setDuration(data.duration)
  }, [])

  const handleProgress = useCallback(
    (data: OnProgressData) => {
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
          : t('course.playError')
      setError(msg)
      setIsLoading(false)
      onError?.(msg)
    },
    [onError, t],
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
      ref.current?.dismissFullscreenPlayer()
    } else {
      ref.current?.presentFullscreenPlayer()
    }
    setFullscreen((f) => !f)
  }, [fullscreen])

  /**
   * 上面那次乐观翻转只负责让按钮文案立刻响应;窗口的真实生命周期由原生侧报回来,这里把状态
   * 拉回事实 —— 带色只在**全屏窗口真的在**时才转黑,原生没呈现成功就不该染色(否则非全屏页面
   * 的外观会被一次没发生的"全屏"改掉,那是本票明令禁止的顺手改动)。
   */
  const handleFullscreenDidPresent = useCallback(() => {
    holdImmersive()
    setFullscreen(true)
  }, [holdImmersive])

  const handleFullscreenDidDismiss = useCallback(() => {
    dropImmersive()
    setFullscreen(false)
  }, [dropImmersive])

  const seekTo = useCallback(
    (ratio: number) => {
      if (!duration) return
      const target = Math.max(0, Math.min(1, ratio)) * duration
      ref.current?.seek(target)
      setCurrentTime(target)
    },
    [duration],
  )

  const onContainerLayout = useCallback((e: LayoutChangeEvent) => {
    setContainerWidth(e.nativeEvent.layout.width)
  }, [])

  // 进度条 tap-to-seek(仅非全屏模式提供简易点击定位)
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
        backgroundColor: tokens.gray[900],
        aspectRatio: VP_STAGE_ASPECT,
        borderRadius: rnRadiusFor.card,
        overflow: 'hidden',
      }}
      onLayout={onContainerLayout}
      testID="video-player"
    >
      <Video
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
          <Loading color={tokens.surface.light} />
        </View>
      ) : null}

      {/* error-presentation-exempt: 视频播放器内的播放失败覆盖层，属于媒体内容区状态而非请求提示 */}
      {error ? (
        <View style={StyleSheet.absoluteFill} className="items-center justify-center">
          {/* page-gutter-exempt: 全屏播放器错误层内部 16dp 留白,非页面 gutter */}
          <Text className="px-4 text-center text-sm text-danger-text">{error}</Text>
        </View>
      ) : null}

      {/* 标题 + 全屏按钮(数字档来自 @ihui/shared/ui/video-player-spec,裁决见该文件头注) */}
      <View
        className="absolute left-0 right-0 top-0 flex-row items-center bg-black/40"
        style={{ padding: VP_OVERLAY_PADDING_PX }}
      >
        <Text
          className="flex-1 text-white"
          style={{ fontSize: VP_LABEL_FONT_PX }}
          numberOfLines={1}
        >
          {title ?? ''}
        </Text>
        <Pressable
          onPress={toggleFullscreen}
          accessibilityLabel={t('player.fullscreen')}
          hitSlop={VP_CONTROL_BUTTON_HIT_SLOP_PX}
          className="rounded-lg bg-white/10 px-2 py-1 active:opacity-60"
          testID="video-fullscreen"
        >
          <Text className="text-white" style={{ fontSize: VP_LABEL_FONT_PX }}>
            {fullscreen ? t('player.exitFullscreen') : t('player.fullscreen')}
          </Text>
        </Pressable>
      </View>

      {/* 底部控制条 */}
      <View
        className="absolute bottom-0 left-0 right-0 bg-black/50"
        style={{ padding: VP_OVERLAY_PADDING_PX }}
      >
        <View className="flex-row items-center" style={{ gap: VP_CONTROL_GAP_PX }}>
          <Pressable
            onPress={togglePlay}
            accessibilityLabel={paused ? t('player.play') : t('player.pause')}
            hitSlop={VP_CONTROL_BUTTON_HIT_SLOP_PX}
            className="rounded-lg bg-white/15 px-3 py-1 active:opacity-60"
            testID="video-play-pause"
          >
            <Text className="text-white" style={{ fontSize: VP_LABEL_FONT_PX }}>
              {paused ? t('player.play') : t('player.pause')}
            </Text>
          </Pressable>
          <Pressable
            onPress={cycleRate}
            accessibilityLabel={t('player.rate')}
            hitSlop={VP_CONTROL_BUTTON_HIT_SLOP_PX}
            className="rounded-lg bg-white/15 px-2 py-1 active:opacity-60"
            testID="video-rate"
          >
            <Text className="text-white" style={{ fontSize: VP_LABEL_FONT_PX }}>
              {rate}x
            </Text>
          </Pressable>
          <Text className="text-white/80" style={{ fontSize: VP_LABEL_FONT_PX }}>
            {formatTime(currentTime)} / {formatTime(duration)}
          </Text>
        </View>
        <Pressable
          onPress={onProgressBarTap}
          accessibilityLabel={t('player.seek')}
          hitSlop={VP_PROGRESS_BAR_HIT_SLOP_PX}
          className="justify-center active:opacity-60"
          style={{ marginTop: VP_CONTROL_GAP_PX, height: VP_PROGRESS_ROW_HEIGHT_PX }}
          testID="video-progress"
        >
          <ProgressBar
            value={Math.round(progressRatio * 100)}
            height={VP_TRACK_HEIGHT_PX}
            radius={rnRadius.lg}
            trackColor="rgba(255,255,255,0.2)"
            fillColor={tokens.success.deepText}
          />
        </Pressable>
      </View>
    </View>
  )
}

// 保留 ViewType 引用避免 lint 抱怨(用于未来挂载外层容器 ref)
export type VideoPlayerHandle = ViewType

export default VideoPlayer
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
