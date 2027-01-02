// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Play, Pause, Volume2, VolumeX, Maximize, SkipBack, SkipForward } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useMediaRelease } from './media-release'
// CSP media-src 为 'self' blob:(无 https: 通配)⇒ 外部 http(s) 源必须走同源代理 /api/media/stream
import { toMediaStreamUrl } from '@/lib/media-proxy'
import { Input, TapTarget, Button } from '@ihui/ui-react'

interface Html5VideoPlayerProps {
  src: string
  poster?: string
  autoPlay?: boolean
  controls?: boolean
  loop?: boolean
  muted?: boolean
  className?: string
  /**
   * G-856:这一项当前是否**在场**(宿主用 CSS 隐藏/切到别的 tab 时传 false)。
   * false ⇒ 立即暂停(源留着,回来可续播);卸载/换 src ⇒ 暂停 + 摘源 + 复位(见 media-release)。
   * 默认 true ⇒ 与改造前逐字一致。
   */
  active?: boolean
}

/**
 * G-856 纪律①(与 G-751 的 ImageViewer 同源):状态↔源配对。
 * 失败态按**这一项的源**存档,不做全局 `error` —— 队列里换到别的一项时,
 * 旧的一项失败不许把新的一项染成失败,新的一项也不许继承旧的终态。
 *
 * 命名边界(2026-12-31 统一):这是 Web 端 HTML5 `<video>` 平台实现,与 RN/小程序共用的
 * `VideoPlayerCore` 不是同一视图层(Web 原生渲染红线禁止引 RN 视图层),故文件名与导出名
 * 显式区分,避免跨端同名误配;两端的舞台比例/圆角/控件几何仍以共享规格为准。
 */
type DecodeStatus = 'loading' | 'ready' | 'error'

export function Html5VideoPlayer({
  src,
  poster,
  autoPlay = false,
  controls = true,
  loop = false,
  muted = false,
  className,
  active = true,
}: Html5VideoPlayerProps) {
  const t = useTranslations('a11y')
  const ref = React.useRef<HTMLVideoElement>(null)
  // CSP media-src 为 'self' blob:(无 https: 通配)⇒ 外部 http(s) 源必须走同源代理。
  // 代理化后**元素上渲染的 src 就是 streamUrl**,故 useMediaRelease 也必须传它
  // (它内部用 el.getAttribute('src') !== src 判定"React 已挂上新源",传原始 URL 会恒不等)。
  const streamUrl = toMediaStreamUrl(src)
  const [playing, setPlaying] = React.useState(autoPlay)
  const [mutedState, setMutedState] = React.useState(muted)
  const [progress, setProgress] = React.useState(0)
  const [duration, setDuration] = React.useState(0)
  // 重试出口:换 nonce ⇒ 换节点(key 变)⇒ 旧的失败终态随之作废,不靠"假装没失败"
  const [nonce, setNonce] = React.useState(0)
  const mediaKey = `${nonce}\u0000${src}`
  const [decode, setDecode] = React.useState<{ source: string; status: DecodeStatus }>(() => ({
    source: mediaKey,
    status: 'loading',
  }))
  const status = decode.source === mediaKey ? decode.status : 'loading'

  // 切离即停:换 src(切 item)/ 卸载(关弹层、宿主摘掉这一项)⇒ 释放解码资源;
  // active=false(视图被藏起来)⇒ 暂停。宿主元素按源重建(纪律②),见 media-release 的用法约束。
  useMediaRelease(ref, streamUrl, active)

  const togglePlay = () => {
    const v = ref.current
    if (!v) return
    if (v.paused) {
      v.play()
      setPlaying(true)
    } else {
      v.pause()
      setPlaying(false)
    }
  }

  const toggleMute = () => {
    const v = ref.current
    if (!v) return
    v.muted = !v.muted
    setMutedState(v.muted)
  }

  const handleTimeUpdate = () => {
    const v = ref.current
    if (!v) return
    setProgress((v.currentTime / v.duration) * 100 || 0)
  }

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = ref.current
    if (!v) return
    v.currentTime = (Number(e.target.value) / 100) * v.duration
  }

  const skip = (seconds: number) => {
    const v = ref.current
    if (!v) return
    v.currentTime = Math.max(0, Math.min(v.duration, v.currentTime + seconds))
  }

  const fullscreen = () => {
    ref.current?.requestFullscreen()
  }

  const fmt = (s: number) => {
    const m = Math.floor(s / 60)
    const sec = Math.floor(s % 60)
    return `${m}:${sec.toString().padStart(2, '0')}`
  }

  return (
    <div className={cn('group relative overflow-hidden rounded-lg bg-black', className)}>
      <TapTarget asChild key={mediaKey}><video
        // 纪律②:按源重建节点 —— 换 item 即换节点,旧节点的收口必然发生,
        // 旧源的迟到事件也不会命中新节点的处理器
        key={mediaKey}
        ref={ref}
        src={streamUrl}
        poster={poster}
        autoPlay={autoPlay}
        loop={loop}
        muted={muted}
        onTimeUpdate={handleTimeUpdate}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onLoadedMetadata={() => {
          setDuration(ref.current?.duration ?? 0)
          setDecode({ source: mediaKey, status: 'ready' })
        }}
        onError={(e) => {
          // 切离收口时会主动摘掉 src(见 media-release),部分浏览器把这一下补发成 error。
          // 元素上已经没有源 ⇒ 不是解码失败,不许写终态,否则"切走再回来"变成满屏失败。
          if (!e.currentTarget.getAttribute('src')) return
          setDecode({ source: mediaKey, status: 'error' })
        }}
        onClick={togglePlay}
        className="h-full w-full"
      >
        <track kind="captions" />
      </video></TapTarget>
      {/* G-856 ②:这一项解码失败 ⇒ 只在本项的位置摆**终态**(带文案与重试出口),
          不永久停在最后一帧、也不整块白屏;队列里其它项各自渲染自己的状态,不受影响。 */}
      {status === 'error' && (
        <div
          data-video-state="error"
          className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/80 text-white"
        >
          <AlertCircle className="h-8 w-8" aria-hidden />
          <p className="text-body">{t('videoLoadFailed')}</p>
          <Button variant="ghost" size="auto"
            type="button"
            onClick={() => setNonce((n) => n + 1)}
            aria-label={t('previewRetryAction')}
            className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal rounded-md p-1 text-label underline hover:bg-white/20"
          >
            {t('previewRetryAction')}
          </Button>
        </div>
      )}
      {controls && status !== 'error' && (
        <div className="absolute bottom-0 left-0 right-0 bg-black p-3 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
          <Input
            type="range"
            aria-label={t('seekBar')}
            min={0}
            max={100}
            value={progress}
            onChange={handleSeek}
            className="inline-block mb-2 h-1 w-full cursor-pointer appearance-none rounded-md border-0 bg-neutral-600 p-0 shadow-none accent-primary"
          />
          <div className="flex items-center gap-2 text-white">
            <Button
              variant="icon-muted"
              size="icon-xs"
              onClick={togglePlay}
              aria-label={playing ? t('pause') : t('play')}
            >
              {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
            </Button>
            <Button
              variant="icon-muted"
              size="icon-xs"
              onClick={() => skip(-10)}
              aria-label={t('seekBackward')}
            >
              <SkipBack className="h-4 w-4" />
            </Button>
            <Button
              variant="icon-muted"
              size="icon-xs"
              onClick={() => skip(10)}
              aria-label={t('seekForward')}
            >
              <SkipForward className="h-4 w-4" />
            </Button>
            <Button
              variant="icon-muted"
              size="icon-xs"
              onClick={toggleMute}
              aria-label={mutedState ? t('unmute') : t('mute')}
            >
              {mutedState ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </Button>
            <span className="text-label">
              {fmt((progress / 100) * duration)} / {fmt(duration)}
            </span>
            <Button
              variant="icon-muted"
              size="icon-xs"
              onClick={fullscreen}
              aria-label={t('fullscreen')}
              className="ml-auto"
            >
              <Maximize className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
