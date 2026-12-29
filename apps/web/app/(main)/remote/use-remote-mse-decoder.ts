// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import type { Phase, RemoteStats } from './remote-shared'
import type { SetStateLike } from './use-remote-control-handler'

interface RemoteMseDecoderContext {
  canvasRef: { current: HTMLCanvasElement | null }
  videoRef: { current: HTMLVideoElement | null }
  framesRef: { current: number }
  lastFrameAtRef: { current: number }
  msRef: { current: MediaSource | null }
  mseQueueRef: { current: ArrayBuffer[] }
  sbCodecRef: { current: string }
  sourceBufferRef: { current: SourceBuffer | null }
  setMessage: SetStateLike<string>
  setPhase: SetStateLike<Phase>
  setStats: SetStateLike<RemoteStats>
  tr: (key: string, values?: Record<string, string | number>) => string
}

export function useRemoteMseDecoder(ctx: RemoteMseDecoderContext) {
  const {
    canvasRef,
    videoRef,
    framesRef,
    lastFrameAtRef,
    msRef,
    mseQueueRef,
    sbCodecRef,
    sourceBufferRef,
    setMessage,
    setPhase,
    setStats,
    tr,
  } = ctx

  // AVCC 画布显示尺寸缓存：手机解码 3440×1440 时若把 canvas 后备缓冲也设成
  // 3440×1440 并每帧整幅 drawImage，主线程会被 2D 画布合成拖到 10fps。画布按
  // 移动端视口需要的宽度封顶（1600），由 GPU 缩放上屏，解码帧本身不丢。
  const frameDimsRef = React.useRef({ sw: 0, sh: 0 })
  const flushMse = React.useCallback(() => {
    const sb = sourceBufferRef.current
    const ms = msRef.current
    if (!sb || !ms || ms.readyState !== 'open' || sb.updating) return
    const next = mseQueueRef.current.shift()
    if (!next) return
    try {
      sb.appendBuffer(next)
    } catch (e) {
      // 手机 Chrome 的 SourceBuffer 配额有限：缓冲满了会抛 QuotaExceededError，
      // 这时先把已播段清掉，再把这一片放回队头重试；单纯丢弃会让画面永久落后。
      if ((e as DOMException)?.name === 'QuotaExceededError') {
        const video = videoRef.current
        if (video && video.buffered.length > 0) {
          const start = video.buffered.start(0)
          const cut = video.currentTime - 2
          if (cut > start) {
            try {
              sb.remove(start, cut)
            } catch {
              // 清理失败就等下一轮 updateend
            }
          }
        }
        mseQueueRef.current.unshift(next)
      }
      // 其他坏片丢掉，等下一片；updateend 会继续把队列推下去
    }
  }, [])

  const onMseUpdate = React.useCallback(() => {
    const video = videoRef.current
    const sb = sourceBufferRef.current
    if (video && video.buffered.length > 0) {
      const end = video.buffered.end(video.buffered.length - 1)
      // fMP4 分片只进不出会把延迟越拖越大，超过 0.25 秒就追到最新
      if (end - video.currentTime > 0.25) video.currentTime = end - 0.15
      // 2026-12-05 实测：手机 Chrome 的 SourceBuffer 配额约 20-30MB，播过的
      // 分片不清理，30 秒左右就 QuotaExceeded —— append 全部失败、画面冻结而
      // WebSocket 还活着（表现为「连接在、画面不动」）。这里只留最近 3 秒。
      if (sb && !sb.updating && video.currentTime > 6) {
        const start = video.buffered.start(0)
        const cut = video.currentTime - 3
        if (cut > start + 1) {
          try {
            sb.remove(start, cut)
          } catch {
            // 清理失败不影响播放，下一轮再试
          }
        }
      }
    }
    flushMse()
  }, [flushMse])

  const setupMse = React.useCallback(
    (codec: string) => {
      const video = videoRef.current
      if (!video) return
      // 幂等：被控端可能重复下发 ready；每来一次就重建 MediaSource 会把已经
      // 排队等着的初始化段（ftyp+moov）清掉，之后所有分片都因缺初始化而解析失败。
      // 这里只认“同一个 codec 已经建过”，不要求 sourceBuffer 已就绪——sourceopen
      // 是异步的，若等到 sb 建好才认为“已初始化”，中间来的第二个 ready 仍会重建。
      if (msRef.current && sbCodecRef.current === codec) return
      const ms = new MediaSource()
      msRef.current = ms
      sourceBufferRef.current = null
      sbCodecRef.current = codec
      mseQueueRef.current = []
      video.src = URL.createObjectURL(ms)
      const open = () => {
        try {
          // 被控端报的 codec 来自真实 SPS；再兜几个常见档位，避免大小写或档位差异导致整条流播不了
          const candidates = [
            `video/mp4; codecs="${codec}"`,
            'video/mp4; codecs="avc1.42C01F"',
            'video/mp4; codecs="avc1.42E01E"',
            'video/mp4; codecs="avc1.640028"',
            'video/mp4; codecs="avc1.640033"',
          ]
          const mime = candidates.find((m) => MediaSource.isTypeSupported(m))
          if (!mime) {
            setPhase('error')
            setMessage(tr('mseUnsupported', { codec }))
            return
          }
          const sb = ms.addSourceBuffer(mime)
          sb.mode = 'segments'
          sb.addEventListener('updateend', onMseUpdate)
          sb.addEventListener('error', () => setMessage(tr('mseChunkRejected')))
          sourceBufferRef.current = sb
          flushMse()
        } catch (e) {
          setPhase('error')
          setMessage(tr('mseInitFailed', { error: String(e) }))
        }
      }
      if (ms.readyState === 'open') open()
      else ms.addEventListener('sourceopen', open, { once: true })
      void video.play().catch(() => {})
    },
    [flushMse, onMseUpdate],
  )

  const onFrame = React.useCallback((frame: VideoFrame) => {
    const canvas = canvasRef.current
    const sw = frame.displayWidth
    const sh = frame.displayHeight
    if (canvas && sw > 0 && sh > 0) {
      // 超清档源画面是 1920×1080，画布不要再封顶 1600 把 1080p 二次缩糊；
      // 1:1 绘制到 1920 宽画布，再由 CSS 按视口等比显示。
      const MAX_AVCC_CANVAS_WIDTH = 1920
      const dw = Math.min(sw, MAX_AVCC_CANVAS_WIDTH)
      const dh = Math.max(1, Math.round((sh * dw) / sw))
      if (canvas.width !== dw || canvas.height !== dh) {
        canvas.width = dw
        canvas.height = dh
      }
      const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true })
      ctx?.drawImage(frame, 0, 0, dw, dh)
    }
    if (sw !== frameDimsRef.current.sw || sh !== frameDimsRef.current.sh) {
      frameDimsRef.current = { sw, sh }
      setStats((prev) => ({ ...prev, width: sw, height: sh }))
    }
    frame.close()
    framesRef.current += 1
    lastFrameAtRef.current = Date.now()
  }, [])

  /** 一帧/一分片进解码面：AVCC 喂 WebCodecs，fMP4 进 MSE 队列（WS 与 P2P 共用）。 */

  return { flushMse, setupMse, onFrame }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
