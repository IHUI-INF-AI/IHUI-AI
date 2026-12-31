// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTt } from '@/i18n'
import { View, Text } from '@tarojs/components'
import { EmptyState } from '@/components/ScreenStates.taro'
import type { CSSProperties } from 'react'
import { vpStageHeightRpx } from '@ihui/shared/ui/video-player-spec'
import { rnRadiusFor } from '@ihui/design-tokens'
import { rpx } from '@/utils/rpx'
import NativeVideo from '@/rn-compat/native-video'
import {
  VideoPlayerCore,
  type VideoPlayerVideoComponent,
} from '@ihui/rn-app/features/video-player/VideoPlayerCore'

/**
 * 舞台高度单一源是 `video-player-spec` 的 16:9 比例(与 RN `aspectRatio` 同源同值);
 * 加载占位复用同一高度,避免首帧跳动。
 */
const STAGE_STYLE: CSSProperties = { height: rpx(vpStageHeightRpx()) }

const MiniappVideoComponent = NativeVideo as unknown as VideoPlayerVideoComponent

interface VideoPlayerProps {
  src?: string
  poster?: string
  /** 标题(与 RN 端同名同义):显示在控制条上方 */
  title?: string
  /** 起始播放位置(秒)(与 RN 端同名同义) */
  startPosition?: number
  autoplay?: boolean
  /** 原生 chrome 开关(默认 false,与 RN 一致由共享自绘控制条承载;传 true 额外打开原生控件) */
  controls?: boolean
  loading?: boolean
  onPlay?: () => void
  onPause?: () => void
  onTimeUpdate?: (currentTime: number, duration: number) => void
  onEnded?: () => void
  onError?: (msg: string) => void
}

export default function VideoPlayer({
  src,
  poster,
  title,
  startPosition,
  autoplay = false,
  controls = false,
  loading = false,
  onPlay,
  onPause,
  onTimeUpdate,
  onEnded,
  onError,
}: VideoPlayerProps) {
  const tt = useTt()
  if (loading) {
    return (
      <View
        className="flex items-center justify-center w-full overflow-hidden bg-[var(--color-black)]"
        style={{ ...STAGE_STYLE, borderRadius: rnRadiusFor.card }}
      >
        <Text className="text-body text-muted-foreground">
          {tt('common.loadingShort', '加载中...')}
        </Text>
      </View>
    )
  }

  if (!src) {
    return (
      <View className="w-full rounded-lg bg-card">
        <EmptyState
          appearance="inline"
          title={tt('video.noVideo', '暂无视频')}
          aiPrompt="视频还没有内容，帮我看看有哪些可以看的视频，或者告诉我怎么上传视频"
        />
      </View>
    )
  }

  return (
    <View
      className="w-full overflow-hidden"
      style={{ borderRadius: rnRadiusFor.card }}
    >
      <VideoPlayerCore
        url={src}
        poster={poster}
        title={title}
        startPosition={startPosition}
        autoplay={autoplay}
        controls={controls}
        loading={loading}
        onPlay={onPlay}
        onPause={onPause}
        onProgress={(currentTime, duration) => onTimeUpdate?.(currentTime, duration)}
        onComplete={onEnded}
        onError={onError}
        labels={{
          fullscreen: tt('player.fullscreen', '全屏'),
          exitFullscreen: tt('player.exitFullscreen', '退出全屏'),
          play: tt('player.play', '播放'),
          pause: tt('player.pause', '暂停'),
          rate: tt('player.rate', '倍速'),
          seek: tt('player.seek', '跳转'),
          playError: tt('VideoPlayer.p1', '播放错误'),
        }}
        VideoComponent={MiniappVideoComponent}
      />
    </View>
  )
}