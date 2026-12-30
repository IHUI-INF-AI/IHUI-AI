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
  // 最新帧只保留一枚，由 requestAnimationFrame 统一上屏：主线程偶发卡顿（React 重渲染、
  // HUD 更新、输入事件）时不会把旧帧一帧帧排队画完，避免画面越播越落后；缓存 2D 上下文
  // 省掉每帧 getContext 查找。rAF 暂停（后台标签页/被遮挡窗口）时也只压住 1 帧，不会泄漏解码帧。
  // 2026-12-30 生产实修：内嵌浏览器窗口被遮挡时 rAF 可能完全暂停（实测 visibilityState=visible
  // 但 1.2 秒无回调），只靠 rAF 会导致 HUD 显示 60 帧但画布永远 300×150 黑屏。
  // 正常可见时优先 rAF；rAF 超过 50ms 不回调即切定时器兜底（8ms 小于 16.7ms 帧间隔，
  // 保证每帧都画上屏而不是只画 30 帧），同时保留 rAF 请求，rAF 恢复后自动切回。
  const pendingFrameRef = React.useRef<VideoFrame | null>(null)
  const rafRef = React.useRef(0)
  const drawTimerRef = React.useRef(0)
  const rafStalledRef = React.useRef(false)
  const canvasCtxRef = React.useRef<CanvasRenderingContext2D | null>(null)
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
      // fMP4 分片只进不出会把延迟越拖越大；但突发回灌时队列里还有积压分片，
      // 每轮 updateend 都 seek 会反复重置解码器、造成肉眼卡顿。等队列排空后
      // 只追一次到最新缓冲末尾前 60 毫秒：60fps 稳态 3.6 帧余量足以吃掉实测最大
      // 47ms 的到达缺口，又比原来 150ms 缓冲少 90ms 的显示延迟。
      // 140ms 才触发追赶，正常 60ms 稳态不会反复 seek 抖动。
      if (end - video.currentTime > 0.14 && mseQueueRef.current.length === 0) {
        video.currentTime = end - 0.06
      }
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

  const drawPending = React.useCallback(
    (cancelRaf = true) => {
      if (cancelRaf && rafRef.current) {
        window.cancelAnimationFrame(rafRef.current)
        rafRef.current = 0
      }
      if (drawTimerRef.current) {
        window.clearTimeout(drawTimerRef.current)
        drawTimerRef.current = 0
      }
      const next = pendingFrameRef.current
      pendingFrameRef.current = null
      if (!next) return
      try {
        const canvas = canvasRef.current
        const nw = next.displayWidth
        const nh = next.displayHeight
        if (canvas && nw > 0 && nh > 0) {
          // 超清档源画面是 1920×1080，画布不要再封顶 1600 把 1080p 二次缩糊；
          // 1:1 绘制到 1920 宽画布，再由 CSS 按视口等比显示。
          const MAX_AVCC_CANVAS_WIDTH = 1920
          const dw = Math.min(nw, MAX_AVCC_CANVAS_WIDTH)
          const dh = Math.max(1, Math.round((nh * dw) / nw))
          if (canvas.width !== dw || canvas.height !== dh) {
            canvas.width = dw
            canvas.height = dh
            canvasCtxRef.current = null
          }
          const ctx =
            canvasCtxRef.current ?? canvas.getContext('2d', { alpha: false, desynchronized: true })
          canvasCtxRef.current = ctx
          ctx?.drawImage(next, 0, 0, dw, dh)
        }
      } finally {
        try {
          next.close()
        } catch {
          // 已被关闭
        }
      }
    },
    [canvasRef],
  )

  const onFrame = React.useCallback(
    (frame: VideoFrame) => {
      const sw = frame.displayWidth
      const sh = frame.displayHeight
      if (sw !== frameDimsRef.current.sw || sh !== frameDimsRef.current.sh) {
        frameDimsRef.current = { sw, sh }
        setStats((prev) => ({ ...prev, width: sw, height: sh }))
      }
      // 解码统计按真实解码帧计数；显示则合并到下一帧刷新，始终画最新一帧。
      framesRef.current += 1
      lastFrameAtRef.current = Date.now()
      const previous = pendingFrameRef.current
      if (previous) {
        try {
          previous.close()
        } catch {
          // 已被关闭
        }
      }
      pendingFrameRef.current = frame
      if (rafStalledRef.current) {
        // 遮挡场景：8ms 定时器按最新帧上屏，同时持续挂 rAF 请求用于感知窗口恢复可见。
        if (!rafRef.current) {
          rafRef.current = window.requestAnimationFrame(() => {
            rafRef.current = 0
            rafStalledRef.current = false
            drawPending()
          })
        }
        if (!drawTimerRef.current) {
          drawTimerRef.current = window.setTimeout(() => {
            drawTimerRef.current = 0
            drawPending(false)
          }, 8)
        }
        return
      }
      if (rafRef.current || drawTimerRef.current) return
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = 0
        rafStalledRef.current = false
        drawPending()
      })
      // rAF 超过 50ms 未回调视为被遮挡暂停；下一帧起改走定时器兜底，避免黑屏。
      drawTimerRef.current = window.setTimeout(() => {
        drawTimerRef.current = 0
        rafStalledRef.current = true
        drawPending()
      }, 50)
    },
    [drawPending],
  )

  React.useEffect(
    () => () => {
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current)
        rafRef.current = 0
      }
      if (drawTimerRef.current) {
        window.clearTimeout(drawTimerRef.current)
        drawTimerRef.current = 0
      }
      const pending = pendingFrameRef.current
      pendingFrameRef.current = null
      if (pending) {
        try {
          pending.close()
        } catch {
          // 已被关闭
        }
      }
      rafStalledRef.current = false
      canvasCtxRef.current = null
    },
    [],
  )

  /** 一帧/一分片进解码面：AVCC 喂 WebCodecs，fMP4 进 MSE 队列（WS 与 P2P 共用）。 */

  return { flushMse, setupMse, onFrame }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
