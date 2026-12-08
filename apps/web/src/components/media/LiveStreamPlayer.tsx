// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Radio } from 'lucide-react'

import { cn } from '@/lib/utils'
import { LivePlayer } from './LivePlayer'
import { isEmbeddablePageUrl, isPlayableMediaUrl } from './live-stream-url'

/**
 * 直播播放统一入口(2026-12-05 立)。
 *
 * 立因:直播列表弹窗原来把 playUrl 无条件塞 iframe —— HLS(.m3u8)在 iframe 里
 * 不会播放;而详情页/播放页又无条件用 LivePlayer —— B 站活动播放器页会被当成
 * HLS 源去拉,同样黑屏。两条链路各自只认一种源,于是“自建 HLS”和“B 站 iframe”
 * 只能二选一。
 *
 * 本组件按 URL 形态分流:
 * - .m3u8 / .flv / .mp4 / .webm 等媒体直链 ⇒ LivePlayer(hls.js / 原生 video)
 * - 其它 http(s) 页面(如 B 站活动播放器) ⇒ iframe
 * - rtmp:// ⇒ 浏览器不能直放,给一个明确的占位,避免白屏
 *
 * 注意:HLS 走 hls.js 时是 `hls.loadSource(url)` 直连,受 CSP connect-src 约束;
 * Safari 原生 HLS 回退走 `toMediaStreamUrl`,受 media-src 约束。两处都要放行
 * live.aizhs.top,详见 apps/web/src/config/csp.ts 与 lib/media-proxy.ts。
 */

export interface LiveStreamPlayerProps {
  src: string
  poster?: string | null
  autoPlay?: boolean
  muted?: boolean
  className?: string
  title?: string
}

export function LiveStreamPlayer({
  src,
  poster,
  autoPlay = false,
  muted = false,
  className,
  title,
}: LiveStreamPlayerProps) {
  if (!src) {
    return (
      <div
        className={cn(
          'flex h-full w-full items-center justify-center bg-black text-white/50',
          className,
        )}
      >
        <Radio className="h-8 w-8" />
      </div>
    )
  }

  if (isPlayableMediaUrl(src)) {
    return (
      <LivePlayer
        src={src}
        poster={poster ?? undefined}
        autoPlay={autoPlay}
        muted={muted}
        className={className}
      />
    )
  }

  if (isEmbeddablePageUrl(src)) {
    return (
      <div className={cn('relative h-full w-full overflow-hidden bg-black', className)}>
        <iframe
          src={src}
          title={title ?? 'live'}
          className="absolute inset-0 h-full w-full"
          allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
          allowFullScreen
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    )
  }

  // rtmp:// 等浏览器不能直放的协议:明确占位,避免 iframe 白屏。
  return (
    <div
      className={cn(
        'flex h-full w-full items-center justify-center bg-black text-white/50',
        className,
      )}
    >
      <Radio className="h-8 w-8" />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
