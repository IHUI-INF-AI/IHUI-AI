// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 视频播放器(mobile-rn 端壳)
 *
 * 播放/暂停、进度条跳转、倍速、全屏与错误态全部由共享 `VideoPlayerCore` 承载,
 * 与小程序端同一份实现。本壳只负责 RN 平台注入:
 *  - react-native-video 作为视频载体;
 *  - 端内 i18n 文案;
 *  - 跟随主题/皮肤的 tokens;
 *  - 原生全屏窗口的沉浸态 token(acquireVideoImmersive/releaseVideoImmersive)。
 *
 * 组件配色豁免(palette-exempt-file):播放器浮层配色在共享核内,沿用媒体浮层豁免。
 */
import { useCallback, useEffect, useRef } from 'react';
import { View } from 'react-native';
import Video from 'react-native-video';
import type { VideoPlayerMinimalProps } from '@ihui/types';
import { rnRadiusFor } from '@ihui/design-tokens';
import { tokens } from '../theme/active-tokens';
import { acquireVideoImmersive, releaseVideoImmersive } from '../lib/video-immersive';
import { useI18n } from '../i18n';
import {
  VideoPlayerCore,
  type VideoPlayerVideoComponent,
} from '@ihui/rn-app/features/video-player/VideoPlayerCore';

const RNVideoComponent = Video as unknown as VideoPlayerVideoComponent

interface VideoPlayerProps extends Omit<VideoPlayerMinimalProps, 'url'> {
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

  return (
    <View className="w-full" style={{ borderRadius: rnRadiusFor.card, overflow: 'hidden' }}>
      <VideoPlayerCore
        url={url}
        title={title}
        startPosition={startPosition}
        poster={poster}
        autoplay={autoplay}
        loading={loading}
        controls={controls}
        onProgress={onProgress}
        onComplete={onComplete}
        onError={onError}
        onPlay={onPlay}
        onPause={onPause}
        labels={{
          fullscreen: t('player.fullscreen'),
          exitFullscreen: t('player.exitFullscreen'),
          play: t('player.play'),
          pause: t('player.pause'),
          rate: t('player.rate'),
          seek: t('player.seek'),
          playError: t('course.playError'),
        }}
        theme={{
          stageBg: tokens.gray[900],
          overlayText: tokens.surface.light,
          progressFill: tokens.success.deepText,
          errorText: tokens.danger.deepText,
        }}
        VideoComponent={RNVideoComponent}
        onFullscreenDidPresent={holdImmersive}
        onFullscreenDidDismiss={dropImmersive}
      />
    </View>
  )
}

export default VideoPlayer