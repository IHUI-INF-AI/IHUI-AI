// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 远程控制台：浏览器端收流 + 键鼠回传。
// 视频走 WebCodecs 硬解（H.264 AVCC），输入走同一条 WebSocket 回传给被控端。

'use client'

import * as React from 'react'
import {
  AppWindow,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  MonitorPlay,
  MonitorSmartphone,
  MoreHorizontal,
  Power,
  Radio,
  RotateCw,
  Shield,
  ShieldOff,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { invoke } from '@tauri-apps/api/core'

import { fetchApi } from '@/lib/api'
import { DESKTOP_COMMANDS } from '@/lib/desktop-commands'
import { isTauri } from '@/lib/tauri-bridge'
import { AiAssistButton, AiDiagnosisCard } from '@/components/ai/ai-assist'

type Phase = 'idle' | 'connecting' | 'waiting' | 'streaming' | 'error'

interface RemoteStats {
  fps: number
  kbps: number
  width: number
  height: number
}

interface HostStatus {
  connected: boolean
  sessionActive: boolean
  framesSent: number
  bytesSent: number
  lastError?: string | null
}

/** 控制端拉回来的在线设备画像，字段与 GET /api/remote/devices 一致。 */
interface OnlineDevice {
  deviceId: string
  name: string
  platform: string
  width: number | null
  height: number | null
  connectedAt: number
  viewers: number
}

const DEVICE_ID_KEY = 'ihui.remote.deviceId'

/**
 * 本机设备身份：deviceId 落 localStorage 持久化，同一台电脑每次上线都是同一个身份，
 * 控制端列表里不会出现一串"新设备"。名字用平台 + 屏幕分辨率，够人认出来是哪台。
 */
function deviceIdentity() {
  let id = ''
  try {
    id = window.localStorage.getItem(DEVICE_ID_KEY) ?? ''
    if (!id) {
      id = window.crypto?.randomUUID?.() ?? `dev-${Date.now()}`
      window.localStorage.setItem(DEVICE_ID_KEY, id)
    }
  } catch {
    id = `dev-${Date.now()}`
  }
  const platform = navigator.platform || 'windows'
  return {
    id,
    name: `${platform.includes('Win') ? 'Windows' : platform} 桌面`,
    platform: platform.includes('Win') ? 'windows' : platform.toLowerCase(),
    width: window.screen?.width ?? 0,
    height: window.screen?.height ?? 0,
  }
}

function wsBaseUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_WS_BASE_URL
  // 环境里配的是 http(s) 基址，WebSocket 只认 ws/wss —— 原样用会直接抛
  // "URL scheme not supported"（Rust 侧）或构造失败（浏览器侧）。
  if (explicit) {
    return explicit
      .replace(/\/$/, '')
      .replace(/^http:/, 'ws:')
      .replace(/^https:/, 'wss:')
  }
  const { protocol, hostname, port, host } = window.location
  const scheme = protocol === 'https:' ? 'wss' : 'ws'
  // 开发态 Next 跑 3000、API 跑 8080，直连 API；生产同域走当前 host。
  if (port === '3000') return `${scheme}://${hostname}:8080`
  return `${scheme}://${host}`
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export default function RemotePage() {
  const [phase, setPhase] = React.useState<Phase>('idle')
  const [message, setMessage] = React.useState('')
  const [stats, setStats] = React.useState<RemoteStats>({ fps: 0, kbps: 0, width: 0, height: 0 })
  // 桌面端专属：把本机挂成被控端
  const [desktop, setDesktop] = React.useState(false)
  const [hostState, setHostState] = React.useState<'off' | 'connecting' | 'online'>('off')
  const [privacyOn, setPrivacyOn] = React.useState(false)
  // 竖屏锁定兜底：浏览器不给方向锁（iOS/部分 WebView）或锁了不生效时，
  // 把整个控制台旋转 90 度铺满竖屏，手机横过来拿就是正常横屏布局。
  const [cssRotate, setCssRotate] = React.useState(false)
  const cssRotateRef = React.useRef(false)
  React.useEffect(() => {
    cssRotateRef.current = cssRotate
  }, [cssRotate])
  const [hostInfo, setHostInfo] = React.useState<HostStatus | null>(null)

  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const videoRef = React.useRef<HTMLVideoElement>(null)
  // 触摸/鼠标坐标统一相对外层画面容器算：canvas 与 video 两种渲染面共用一套手势
  const surfaceRef = React.useRef<HTMLDivElement>(null)
  // 手机上手指按下去看不到指针在哪，等于闭着眼点；这里在画面里画一枚本地光标，
  // 手指/触控板推到哪它就出现在哪，被控端那层系统光标由被控端自己合成。
  const cursorRef = React.useRef<HTMLDivElement>(null)
  // 手机浏览器里「全屏」必须由用户手势发起，脚本不能自己调，所以挂在触摸落下那一刻。
  // 布局本身已经按 immersive 铺满整屏，全屏 API 只是额外把地址栏也收掉；
  // 拿不到权限时画面照样满屏，不会退回半屏。
  const rootRef = React.useRef<HTMLDivElement>(null)
  const [fullscreen, setFullscreen] = React.useState(false)
  // 桌面 16:9、手机竖握 9:19.5，等比缩放必然上下留黑；锁横屏是不裁画面又能铺满的唯一办法。
  // Chrome 安卓只允许在全屏态里锁方向，所以必须排在 requestFullscreen 成功之后。
  const lockLandscape = React.useCallback((dbg: (m: string) => void) => {
    // Chrome 安卓的 ScreenOrientation.lock 属实验能力,TS lib.dom 尚未收录,这里显式补形状
    const so = (typeof screen !== 'undefined' ? screen.orientation : undefined) as
      (ScreenOrientation & { lock?: (orientation: string) => Promise<void> }) | undefined
    // 只有触摸设备才走 CSS 旋转兜底：桌面浏览器全屏本来就不缺横屏，误转反而毁了布局
    const touchLike = (() => {
      try {
        return window.matchMedia('(pointer: coarse)').matches
      } catch {
        return false
      }
    })()
    const fallback = () => {
      if (touchLike) setCssRotate(true)
    }
    // 拿不到方向锁能力（iOS Safari / 部分 WebView）⇒ 直接 CSS 旋转兜底
    if (!so || typeof so.lock !== 'function') {
      dbg('no-orient')
      fallback()
      return
    }
    try {
      const r = so.lock!('landscape')
      if (r && typeof r.then === 'function') {
        r.then(() => {
          dbg('land')
          // 锁成功不等于真的转了：部分 WebView 静默忽略，600ms 后仍是竖屏就转 CSS 兜底
          window.setTimeout(() => {
            try {
              if (window.matchMedia('(orientation: portrait)').matches) {
                dbg('land-still-portrait')
                fallback()
              }
            } catch {
              // 忽略
            }
          }, 600)
        }).catch((err: unknown) => {
          dbg('land-err:' + String(err))
          fallback()
        })
      }
    } catch (err) {
      dbg('land-throw:' + String(err))
      fallback()
    }
  }, [])
  const unlockOrientation = React.useCallback(() => {
    // 退出全屏必须解锁，否则用户会一直卡在横屏
    try {
      const so = typeof screen !== 'undefined' ? screen.orientation : undefined
      if (so && typeof so.unlock === 'function') so.unlock()
    } catch {
      // 忽略
    }
    // CSS 旋转同样要归位，否则留在旋转态回不到正常界面
    setCssRotate(false)
  }, [])
  React.useEffect(() => {
    const onChange = () => {
      const fs = Boolean(document.fullscreenElement)
      setFullscreen(fs)
      if (!fs) unlockOrientation()
    }
    document.addEventListener('fullscreenchange', onChange)
    onChange()
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [unlockOrientation])
  const enterFullscreen = React.useCallback(() => {
    if (typeof document === 'undefined') return
    // 失败原因留在 dataset 上，真机排查时能从调试器一眼看到
    const dbg = (m: string) => {
      try {
        document.documentElement.dataset.fsLast = m
      } catch {
        // 忽略
      }
    }
    if (document.fullscreenElement) return
    const el = rootRef.current
    if (!el) {
      dbg('no-el')
      return
    }
    if (!document.fullscreenEnabled) {
      dbg('disabled')
      return
    }
    try {
      const p = el.requestFullscreen()
      dbg('called')
      if (p && typeof p.then === 'function') {
        p.then(() => lockLandscape(dbg)).catch((err: unknown) => dbg('reject:' + String(err)))
      }
    } catch (err) {
      // 某些 WebView 里没有这个入口，忽略：布局本身已经是满屏
      dbg('throw:' + String(err))
    }
  }, [lockLandscape])
  const toggleFullscreen = React.useCallback(() => {
    if (typeof document === 'undefined') return
    if (document.fullscreenElement) {
      unlockOrientation()
      void document.exitFullscreen().catch(() => {})
      return
    }
    enterFullscreen()
  }, [enterFullscreen, unlockOrientation])
  const wsRef = React.useRef<WebSocket | null>(null)
  const decoderRef = React.useRef<VideoDecoder | null>(null)
  // 安卓 Chrome 至今没有 WebCodecs（VideoDecoder 为 undefined），只能走 MSE 播 fMP4；
  // 桌面 Chrome 有 WebCodecs，走原来的 AVCC 直解，延迟更低。
  const [transport, setTransport] = React.useState<'avcc' | 'fmp4'>('avcc')
  const transportRef = React.useRef<'avcc' | 'fmp4'>('avcc')
  const msRef = React.useRef<MediaSource | null>(null)
  const sourceBufferRef = React.useRef<SourceBuffer | null>(null)
  const sbCodecRef = React.useRef('')
  const mseQueueRef = React.useRef<ArrayBuffer[]>([])
  const framesRef = React.useRef(0)
  const bytesRef = React.useRef(0)
  const phaseRef = React.useRef<Phase>('idle')
  // 同一条连接 1.5 秒内只发一次 start：paired 与 host_online 会相邻到达，
  // 重复发会让被控端重建一次会话，画面上看就是闪一下。
  const startSentAt = React.useRef(0)

  // ── P2P 打洞（2026-12-07）──
  // 浏览器原生 WebRTC：信令走现有 WS 通道，视频帧与控制事件走 DataChannel（UDP 直连）。
  // 打洞失败或断开自动回落 WS 中继；只有真连通才把画面/输入的通道切过去。
  const p2pRef = React.useRef<{
    pc: RTCPeerConnection
    video: RTCDataChannel
    input: RTCDataChannel
    nonce: string
    segs: Map<number, { parts: Array<Uint8Array | null>; got: number; at: number }>
  } | null>(null)
  const linkRef = React.useRef<'relay' | 'trying' | 'p2p'>('relay')
  const [link, setLink] = React.useState<'relay' | 'trying' | 'p2p'>('relay')
  // 最近一次从 DataChannel 收到帧的时刻，供假死看门狗判断
  const lastDcAtRef = React.useRef(0)
  const setLinkState = React.useCallback((next: 'relay' | 'trying' | 'p2p') => {
    linkRef.current = next
    setLink(next)
  }, [])

  // P2P 假死看门狗：链路显示连着却 3.5 秒收不到一帧（编码器在持续出帧），
  // 判定直连已死并回落中继——否则会出现「状态 connected、画面永久冻住」。
  React.useEffect(() => {
    const timer = window.setInterval(() => {
      if (linkRef.current !== 'p2p') return
      if (Date.now() - lastDcAtRef.current < 3500) return
      const p2p = p2pRef.current
      p2pRef.current = null
      setLinkState('relay')
      try {
        p2p?.video.close()
        p2p?.input.close()
        p2p?.pc.close()
      } catch {
        // 已经关了
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [setLinkState])

  React.useEffect(() => {
    phaseRef.current = phase
  }, [phase])

  React.useEffect(() => {
    const timer = window.setInterval(() => {
      setStats((prev) => ({
        ...prev,
        fps: framesRef.current,
        kbps: Math.round((bytesRef.current * 8) / 1000),
      }))
      framesRef.current = 0
      bytesRef.current = 0
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const teardown = React.useCallback(() => {
    const p2p = p2pRef.current
    p2pRef.current = null
    if (p2p) {
      try {
        p2p.video.close()
        p2p.input.close()
        p2p.pc.close()
      } catch {
        // 通道已经关掉就忽略
      }
    }
    setLinkState('relay')
    if (wsRef.current) {
      wsRef.current.onclose = null
      wsRef.current.close()
      wsRef.current = null
    }
    if (decoderRef.current && decoderRef.current.state !== 'closed') {
      decoderRef.current.close()
    }
    decoderRef.current = null
    const ms = msRef.current
    if (ms) {
      try {
        if (sourceBufferRef.current && ms.readyState === 'open')
          ms.removeSourceBuffer(sourceBufferRef.current)
      } catch {
        // 已经 detached 就什么都不用做
      }
      msRef.current = null
      sourceBufferRef.current = null
      sbCodecRef.current = ''
      mseQueueRef.current = []
    }
  }, [setLinkState])

  React.useEffect(() => () => teardown(), [teardown])

  // 一进页面就把传输面定下来：有 WebCodecs 用 AVCC 直解，没有就用 fMP4+MSE 播放。
  // 安卓 Chrome 全系没有 VideoDecoder，判定必须在建连之前完成。
  React.useEffect(() => {
    const can = typeof window !== 'undefined' && 'VideoDecoder' in window
    const pick = can ? 'avcc' : 'fmp4'
    transportRef.current = pick
    setTransport(pick)
  }, [])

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
      // fMP4 分片只进不出会把延迟越拖越大，超过 0.4 秒就追到最新
      if (end - video.currentTime > 0.4) video.currentTime = end - 0.15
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
            setMessage(`这台设备的 MSE 不支持 H.264（${codec}）`)
            return
          }
          const sb = ms.addSourceBuffer(mime)
          sb.mode = 'segments'
          sb.addEventListener('updateend', onMseUpdate)
          sb.addEventListener('error', () => setMessage('视频分片被拒绝：编码档位与该设备不匹配'))
          sourceBufferRef.current = sb
          flushMse()
        } catch (e) {
          setPhase('error')
          setMessage(`MSE 初始化失败：${String(e)}`)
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
    if (canvas) {
      if (canvas.width !== frame.displayWidth || canvas.height !== frame.displayHeight) {
        canvas.width = frame.displayWidth
        canvas.height = frame.displayHeight
        setStats((prev) => ({
          ...prev,
          width: frame.displayWidth,
          height: frame.displayHeight,
        }))
      }
      const ctx = canvas.getContext('2d')
      ctx?.drawImage(frame, 0, 0)
    }
    frame.close()
    framesRef.current += 1
  }, [])

  /** 一帧/一分片进解码面：AVCC 喂 WebCodecs，fMP4 进 MSE 队列（WS 与 P2P 共用）。 */
  const handleVideoBinary = React.useCallback(
    (buffer: ArrayBuffer) => {
      if (transportRef.current === 'fmp4') {
        // fMP4 分片：整块 append 给 SourceBuffer，由 MSE 解码播放
        bytesRef.current += buffer.byteLength
        mseQueueRef.current.push(buffer)
        // 最多压 120 片（约 2 秒），再多丢最旧的，防止内存被拖爆
        if (mseQueueRef.current.length > 120)
          mseQueueRef.current.splice(0, mseQueueRef.current.length - 120)
        flushMse()
        framesRef.current += 1
        return
      }
      if (buffer.byteLength < 9) return
      bytesRef.current += buffer.byteLength
      const decoder = decoderRef.current
      if (!decoder || decoder.state !== 'configured') return
      const view = new DataView(buffer)
      const flags = view.getUint8(0)
      const ptsMs = Number(view.getBigUint64(1, true))
      const data = new Uint8Array(buffer, 9)
      try {
        decoder.decode(
          new EncodedVideoChunk({
            type: (flags & 1) !== 0 ? 'key' : 'delta',
            timestamp: ptsMs * 1000,
            duration: 16_666,
            data,
          }),
        )
      } catch {
        // 个别坏帧不打断整条流，等下一个关键帧
      }
    },
    [flushMse],
  )

  /**
   * P2P 视频段重组：被控端把一帧切成多段（frameId + segIndex/segCount），
   * 收齐后拼回完整单元再交给解码面。只保留最近 8 帧，丢段不拖内存。
   */
  const onDcUnit = React.useCallback(
    (buffer: ArrayBuffer) => {
      const cur = p2pRef.current
      if (!cur || buffer.byteLength < 8) return
      lastDcAtRef.current = Date.now()
      const view = new DataView(buffer)
      const fid = view.getUint32(0, true)
      const idx = view.getUint16(4, true)
      const cnt = view.getUint16(6, true)
      if (cnt <= 0 || idx >= cnt) return
      let entry = cur.segs.get(fid)
      if (!entry) {
        entry = { parts: new Array(cnt).fill(null), got: 0, at: Date.now() }
        cur.segs.set(fid, entry)
        if (cur.segs.size > 8) {
          const oldest = [...cur.segs.keys()].sort((a, b) => a - b)[0]
          if (oldest !== undefined && oldest !== fid) cur.segs.delete(oldest)
        }
      }
      if (entry.parts[idx]) return
      entry.parts[idx] = new Uint8Array(buffer.slice(8))
      entry.got += 1
      if (entry.got < cnt) return
      cur.segs.delete(fid)
      let total = 0
      for (const part of entry.parts) total += part?.byteLength ?? 0
      const out = new Uint8Array(total)
      let offset = 0
      for (const part of entry.parts) {
        if (!part) return
        out.set(part, offset)
        offset += part.byteLength
      }
      handleVideoBinary(out.buffer as ArrayBuffer)
    },
    [handleVideoBinary],
  )

  /**
   * 发起 P2P 打洞：两条 DataChannel（video 收帧、input 发事件），offer 走 WS 信令，
   * 公共免费 STUN 拿公网映射。非 trickle：等候选收集完成（最多 3 秒）再一次性发 SDP。
   * 任何一步失败都静默回落中继，绝不劣化原路径。
   */
  const startP2P = React.useCallback(() => {
    const ws = wsRef.current
    if (!ws || ws.readyState !== WebSocket.OPEN) return
    if (linkRef.current !== 'relay') return
    if (typeof RTCPeerConnection === 'undefined') return
    setLinkState('trying')
    const nonce = Math.random().toString(36).slice(2) + String(Date.now())
    let pc: RTCPeerConnection
    try {
      pc = new RTCPeerConnection({
        iceServers: [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }],
      })
    } catch {
      setLinkState('relay')
      return
    }
    const video = pc.createDataChannel('video', { ordered: true })
    video.binaryType = 'arraybuffer'
    video.onmessage = (ev: MessageEvent) => {
      if (typeof ev.data !== 'string') onDcUnit(ev.data as ArrayBuffer)
    }
    const input = pc.createDataChannel('input', { ordered: true })
    p2pRef.current = { pc, video, input, nonce, segs: new Map() }
    const fallback = () => {
      if (p2pRef.current?.pc !== pc) return
      p2pRef.current = null
      setLinkState('relay')
      try {
        pc.close()
      } catch {
        // 已经关了
      }
    }
    pc.onconnectionstatechange = () => {
      const st = pc.connectionState
      if (st === 'connected') {
        // 从连上这一刻重新计时：第一帧还在等关键帧，别让看门狗一上来就判死
        lastDcAtRef.current = Date.now()
        setLinkState('p2p')
      } else if (st === 'failed' || st === 'closed') fallback()
    }
    pc.onicecandidate = (ev) => {
      if (!ev.candidate || ws.readyState !== WebSocket.OPEN) return
      ws.send(JSON.stringify({ type: 'p2p_ice', nonce, candidate: ev.candidate.toJSON() }))
    }
    void (async () => {
      try {
        await pc.setLocalDescription(await pc.createOffer())
        const deadline = Date.now() + 3000
        while (pc.iceGatheringState !== 'complete' && Date.now() < deadline) {
          await new Promise((r) => setTimeout(r, 100))
        }
        if (ws.readyState !== WebSocket.OPEN) return
        ws.send(JSON.stringify({ type: 'p2p_offer', nonce, sdp: pc.localDescription?.sdp ?? '' }))
      } catch {
        fallback()
      }
    })()
  }, [onDcUnit, setLinkState])

  /**
   * 发 start。force=false 时 1.5 秒内只发一次（paired 与 host_online 相邻到达会重复）；
   * force=true 用于"确认被控端已在房间里"的时机，必须真正发出去——
   * 因为刚连上时那一发 start 可能落在被控端还没进房间的空档，被服务端丢掉了。
   */
  const sendStart = React.useCallback((force = false) => {
    const ws = wsRef.current
    if (!ws || ws.readyState !== WebSocket.OPEN) return
    const now = Date.now()
    if (!force && now - startSentAt.current < 1500) return
    startSentAt.current = now
    ws.send(
      JSON.stringify({
        type: 'start',
        codec: 'h264',
        bitrateMbps: 20,
        fps: 60,
        // 被控端据此选封装：avcc 出裸 NAL+9 字节头，fmp4 出 moof+mdat 分片
        transport: transportRef.current,
      }),
    )
  }, [])

  const handleControl = React.useCallback(
    (msg: Record<string, unknown>) => {
      const kind = String(msg.type ?? '')
      if (kind === 'ready') {
        const codec = String(msg.codec ?? 'avc1.42E01E')
        if (String(msg.transport ?? '') === 'fmp4' || transportRef.current === 'fmp4') {
          // 手机端没有 WebCodecs：用 MSE 播被控端打好的 fMP4 分片
          setupMse(codec)
          setPhase('streaming')
          setMessage('')
          return
        }
        const description = base64ToBytes(String(msg.description ?? ''))
        const decoder = new VideoDecoder({
          output: onFrame,
          error: (e) => {
            setPhase('error')
            setMessage(`解码器出错：${String(e)}`)
          },
        })
        // VP8/VP9 这类编码不需要 avcC 描述，只有 H.264/HEVC 才带
        decoder.configure({
          codec,
          ...(description.length ? { description } : {}),
          optimizeForLatency: true,
        })
        decoderRef.current = decoder
        setPhase('streaming')
        setMessage('')
        return
      }
      if (kind === 'paired') {
        if (!msg.hostOnline) {
          setMessage('等待被控端上线…')
        } else {
          // 被控端可能在我们连上之后才进来，这时必须补发一次 start，
          // 否则最早的 start 会被服务端直接丢掉（被控端还不在房间里）。
          sendStart(true)
        }
        return
      }
      if (kind === 'viewer_joined') {
        // 服务端把"有控制端加入"回推过来时同样补 start（sendStart 内部去重）
        sendStart()
        return
      }
      if (kind === 'host_online') {
        // 被控端上线：立刻补发 start，让它开始推流；同时发起 P2P 打洞
        setMessage('')
        setPhase('waiting')
        sendStart(true)
        startP2P()
        return
      }
      if (kind === 'p2p_answer') {
        const cur = p2pRef.current
        if (!cur || String(msg.nonce ?? '') !== cur.nonce) return
        void cur.pc
          .setRemoteDescription({ type: 'answer', sdp: String(msg.sdp ?? '') })
          .catch(() => {
            if (p2pRef.current?.pc === cur.pc) {
              p2pRef.current = null
              setLinkState('relay')
            }
          })
        return
      }
      if (kind === 'p2p_ice') {
        // 非 trickle 模式（SDP 一次带全候选）用不到；收到直接忽略，向前兼容
        return
      }
      if (kind === 'host_offline') {
        setMessage('被控端已离线')
        setPhase('waiting')
        return
      }
      if (kind === 'error') {
        setMessage(String(msg.message ?? '被控端报错'))
      }
    },
    [onFrame, sendStart, setupMse, setLinkState, startP2P],
  )

  const onMessage = React.useCallback(
    (ev: MessageEvent) => {
      if (typeof ev.data === 'string') {
        try {
          handleControl(JSON.parse(ev.data) as Record<string, unknown>)
        } catch {
          // 非 JSON 控制消息直接忽略
        }
        return
      }
      const buffer = ev.data as ArrayBuffer
      // P2P 在线时帧只认 DataChannel（WS 上的兜底帧丢掉，避免双解码）
      if (linkRef.current === 'p2p') return
      handleVideoBinary(buffer)
    },
    [handleControl, handleVideoBinary],
  )

  const connect = React.useCallback(
    async (targetDeviceId?: string) => {
      teardown()
      setPhase('connecting')
      setMessage('')
      try {
        const res = await fetchApi<{ wsToken: string; expiresIn: number }>('/ws/ticket', {
          method: 'POST',
        })
        if (!res.success) {
          throw new Error(res.error || '换取连接票据失败')
        }
        const pick = targetDeviceId ? `&deviceId=${encodeURIComponent(targetDeviceId)}` : ''
        const url = `${wsBaseUrl()}/ws/remote?role=viewer&token=${encodeURIComponent(res.data.wsToken)}${pick}`
        const ws = new WebSocket(url)
        ws.binaryType = 'arraybuffer'
        wsRef.current = ws
        ws.onopen = () => {
          setPhase('waiting')
          startSentAt.current = 0
          sendStart()
        }
        ws.onmessage = onMessage
        ws.onerror = () => {
          setMessage('连接出错，检查网络或登录态')
        }
        ws.onclose = (e) => {
          if (phaseRef.current === 'idle') return
          setPhase('error')
          setMessage((prev) => prev || `连接已关闭（${e.code}）`)
        }
      } catch (e) {
        setPhase('error')
        setMessage(e instanceof Error ? e.message : '连接失败')
      }
    },
    [onMessage, teardown, sendStart],
  )

  const disconnect = React.useCallback(() => {
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'stop' }))
    }
    teardown()
    setPhase('idle')
    setMessage('')
    setCssRotate(false)
  }, [teardown])

  const sendInput = React.useCallback((event: unknown) => {
    // P2P 通了输入走 UDP 直连（延迟从几百毫秒降到几十毫秒），断了自动回落中继
    const p2p = p2pRef.current
    if (p2p && p2p.input.readyState === 'open') {
      try {
        p2p.input.send(JSON.stringify(event))
        return
      } catch {
        // 发送失败照旧走中继
      }
    }
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'input', event }))
    }
  }, [])

  // 手机/平板没有鼠标指针，手指动作必须翻译成鼠标事件才能操作被控电脑。
  // 手势与 UU 远程（网易）通行手感对齐：
  //   单指轻点 = 左键单击              单指拖动 = 移动光标（点按打哪指哪 / 触控板推光标）
  //   双指轻点 = 右键单击              双指上下滑 = 滚轮
  //   双指捏合张开 = 画面放大缩小      放大后双指拖动 = 平移画面
  //   长按 = 按住左键不放（拖拽文件/框选），抬手才松开
  //   三指轻点 = 唤起/收起软键盘
  const [touchMode, setTouchMode] = React.useState<'direct' | 'trackpad' | 'vpointer'>('direct')
  const touchModeRef = React.useRef<'direct' | 'trackpad' | 'vpointer'>('direct')
  const [zoom, setZoom] = React.useState(1)
  const zoomRef = React.useRef(1)
  const [pan, setPan] = React.useState({ x: 0, y: 0 })
  const [keyboardOpen, setKeyboardOpen] = React.useState(false)
  const [compose, setCompose] = React.useState('')
  // UU 远程同款交互：远控页不常驻工具栏，功能收进可拖动的侧边悬浮球面板。
  const [panelOpen, setPanelOpen] = React.useState(false)
  // 悬浮球位置（相对默认右下角锚点的像素偏移），拖动后记住本次会话内位置。
  const [fabPos, setFabPos] = React.useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const fabDrag = React.useRef({ dragging: false, sx: 0, sy: 0, ox: 0, oy: 0, moved: 0 })
  React.useEffect(() => {
    touchModeRef.current = touchMode
  }, [touchMode])
  React.useEffect(() => {
    zoomRef.current = zoom
  }, [zoom])

  React.useEffect(() => {
    const surface = surfaceRef.current
    if (!surface) return
    // 触控板模式的虚拟光标：跨手势保持位置，手感像笔记本触控板
    const pointer = { x: 0.5, y: 0.5 }
    let startX = 0
    let startY = 0
    let startAt = 0
    let moved = false
    let holdTimer = 0
    let holding = false
    // 双指手势先观测再锁定：间距变化大算捏合缩放，中心位移大算滚动或平移
    let twoMode: 'none' | 'scroll' | 'pinch' | 'pan' = 'none'
    let twoStartDist = 0
    let twoStartZoom = 1
    let twoCenterX = 0
    let twoCenterY = 0
    let twoStartAt = 0
    let twoMoved = false
    let scrollAccum = 0
    let threeAt = 0
    let lastEndAt = 0

    const toNorm = (clientX: number, clientY: number) => {
      // 桌面画面按 contain 等比缩放居中，四周会留黑边（竖屏尤其明显）。
      // 拿整个 surface 归一化会把黑边也算进去：竖屏点画面最上边只落到桌面 37% 高度。
      // 这里先求出画面真实绘制矩形，再按该矩形换算，落在黑边上的点夹到边缘。
      // cssRotate 兜底态下整个控制台被顺时针转了 90 度：
      // 视口点 (clientX, clientY) 反解回旋转空间 (cx=clientY, cy=视口宽-clientX)，
      // 画面矩形在旋转空间里按「宽=视口高、高=视口宽」重新 contain。
      if (cssRotateRef.current) {
        const CW = window.innerHeight
        const CH = window.innerWidth
        const cx = clientY
        const cy = window.innerWidth - clientX
        const canvasR = canvasRef.current
        const videoR = videoRef.current
        const onVideoR = transportRef.current === 'fmp4' && Boolean(videoR)
        const vwR = onVideoR && videoR ? videoR.videoWidth : (canvasR?.width ?? 0)
        const vhR = onVideoR && videoR ? videoR.videoHeight : (canvasR?.height ?? 0)
        let oxR = 0
        let oyR = 0
        let dwR = CW
        let dhR = CH
        if (vwR && vhR) {
          const fitR = Math.min(CW / vwR, CH / vhR)
          dwR = vwR * fitR
          dhR = vhR * fitR
          oxR = (CW - dwR) / 2
          oyR = (CH - dhR) / 2
        }
        return {
          x: Math.min(1, Math.max(0, (cx - oxR) / Math.max(1, dwR))),
          y: Math.min(1, Math.max(0, (cy - oyR) / Math.max(1, dhR))),
        }
      }
      const canvas = canvasRef.current
      const video = videoRef.current
      // 手机上走 MSE 播在 video 上，桌面有 WebCodecs 才画到 canvas；
      // 按当前传输方式取对应的渲染面，避免拿没在用的一侧尺寸算错。
      const onVideo = transportRef.current === 'fmp4' && Boolean(video)
      const el: HTMLElement = (onVideo ? video : canvas) ?? surface
      const rect = el.getBoundingClientRect()
      const vw = onVideo && video ? video.videoWidth : (canvas?.width ?? 0)
      const vh = onVideo && video ? video.videoHeight : (canvas?.height ?? 0)
      if (!vw || !vh || rect.width <= 0 || rect.height <= 0) {
        return {
          x: (clientX - rect.left) / Math.max(1, rect.width),
          y: (clientY - rect.top) / Math.max(1, rect.height),
        }
      }
      const fit = Math.min(rect.width / vw, rect.height / vh)
      const dw = vw * fit
      const dh = vh * fit
      const ox = rect.left + (rect.width - dw) / 2
      const oy = rect.top + (rect.height - dh) / 2
      return {
        x: Math.min(1, Math.max(0, (clientX - ox) / Math.max(1, dw))),
        y: Math.min(1, Math.max(0, (clientY - oy) / Math.max(1, dh))),
      }
    }

    const distOf = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)

    // 把本地光标摆到画面里的真实位置。用 fixed + 视口坐标：画面被缩放/平移后
    // getBoundingClientRect 已经是变换后的值，所以跟着走不会偏。
    const placeCursor = (x: number, y: number) => {
      const el = cursorRef.current
      if (!el) return
      // cssRotate 兜底态：root 带 transform 后 fixed 子元素以 root 为包含块，
      // 光标直接按旋转空间坐标摆位，再自转 -90 度让箭头始终朝上。
      if (cssRotateRef.current) {
        const CWr = window.innerHeight
        const CHr = window.innerWidth
        const canvasR2 = canvasRef.current
        const videoR2 = videoRef.current
        const onVideoR2 = transportRef.current === 'fmp4' && Boolean(videoR2)
        const vwR2 = onVideoR2 && videoR2 ? videoR2.videoWidth : (canvasR2?.width ?? 0)
        const vhR2 = onVideoR2 && videoR2 ? videoR2.videoHeight : (canvasR2?.height ?? 0)
        let oxR2 = 0
        let oyR2 = 0
        let dwR2 = CWr
        let dhR2 = CHr
        if (vwR2 && vhR2) {
          const fitR2 = Math.min(CWr / vwR2, CHr / vhR2)
          dwR2 = vwR2 * fitR2
          dhR2 = vhR2 * fitR2
          oxR2 = (CWr - dwR2) / 2
          oyR2 = (CHr - dhR2) / 2
        }
        const cxr = oxR2 + x * dwR2
        const cyr = oyR2 + y * dhR2
        el.style.transform = `translate3d(${Math.round(cxr)}px, ${Math.round(cyr)}px, 0) rotate(-90deg)`
        el.style.visibility = 'visible'
        return
      }
      const canvas = canvasRef.current
      const video = videoRef.current
      const onVideo = transportRef.current === 'fmp4' && Boolean(video)
      const node: HTMLElement = (onVideo ? video : canvas) ?? surface
      const rect = node.getBoundingClientRect()
      const vw = onVideo && video ? video.videoWidth : (canvas?.width ?? 0)
      const vh = onVideo && video ? video.videoHeight : (canvas?.height ?? 0)
      let left = rect.left
      let top = rect.top
      let w = rect.width
      let h = rect.height
      if (vw && vh && rect.width > 0 && rect.height > 0) {
        const fit = Math.min(rect.width / vw, rect.height / vh)
        w = vw * fit
        h = vh * fit
        left = rect.left + (rect.width - w) / 2
        top = rect.top + (rect.height - h) / 2
      }
      el.style.transform = `translate3d(${Math.round(left + x * w)}px, ${Math.round(top + y * h)}px, 0)`
      el.style.visibility = 'visible'
    }

    const onStart = (e: TouchEvent) => {
      e.preventDefault()
      // 手指落回画面 = 收起遥控面板，画面优先
      setPanelOpen(false)
      if (e.touches.length >= 3) {
        window.clearTimeout(holdTimer)
        moved = true
        // 三指落屏前浏览器会先报 1 指、2 指，这里必须把双指轻点的账清掉，
        // 否则三指一抬手会被误判成右键
        twoStartAt = 0
        threeAt = Date.now()
        return
      }
      if (e.touches.length === 2) {
        window.clearTimeout(holdTimer)
        moved = true
        const a = e.touches[0]
        const b = e.touches[1]
        if (!a || !b) return
        twoStartDist = distOf(a, b)
        twoStartZoom = zoomRef.current
        twoCenterX = (a.clientX + b.clientX) / 2
        twoCenterY = (a.clientY + b.clientY) / 2
        scrollAccum = 0
        twoMode = 'none'
        twoMoved = false
        twoStartAt = Date.now()
        return
      }
      if (e.touches.length !== 1) return
      const t = e.touches[0]
      if (!t) return
      startX = t.clientX
      startY = t.clientY
      startAt = Date.now()
      moved = false
      holding = false
      scrollAccum = 0
      // 落指时只记位置、不发移动：否则三指手势的第一指会先把光标拽走
      const p = toNorm(t.clientX, t.clientY)
      if (touchModeRef.current !== 'vpointer') {
        pointer.x = p.x
        pointer.y = p.y
      }
      placeCursor(pointer.x, pointer.y)
      // 长按 = 按住左键（配合手指拖动实现拖拽、框选），抬手才松开
      window.clearTimeout(holdTimer)
      holdTimer = window.setTimeout(() => {
        if (moved) return
        holding = true
        if (touchModeRef.current === 'direct' || touchModeRef.current === 'vpointer') {
          sendInput({ type: 'mouse_move', x: pointer.x, y: pointer.y })
        }
        sendInput({ type: 'mouse_button', button: 'left', down: true })
      }, 480)
    }

    const onMove = (e: TouchEvent) => {
      e.preventDefault()
      if (e.touches.length >= 2) {
        const a = e.touches[0]
        const b = e.touches[1]
        if (!a || !b) return
        const dist = distOf(a, b)
        const cx = (a.clientX + b.clientX) / 2
        const cy = (a.clientY + b.clientY) / 2
        const dDist = Math.abs(dist - twoStartDist)
        const dCenter = Math.hypot(cx - twoCenterX, cy - twoCenterY)
        if (twoMode === 'none') {
          if (dDist > 14 && dDist >= dCenter) twoMode = 'pinch'
          else if (dCenter > 10) twoMode = zoomRef.current > 1.05 ? 'pan' : 'scroll'
          if (twoMode !== 'none') twoMoved = true
        }
        if (twoMode === 'pinch') {
          const ratio = twoStartDist > 0 ? dist / twoStartDist : 1
          setZoom(Math.min(3, Math.max(1, twoStartZoom * ratio)))
        } else if (twoMode === 'pan') {
          setPan((p) => ({ x: p.x + (cx - twoCenterX), y: p.y + (cy - twoCenterY) }))
          twoCenterX = cx
          twoCenterY = cy
        } else if (twoMode === 'scroll') {
          scrollAccum += cy - twoCenterY
          twoCenterY = cy
          if (Math.abs(scrollAccum) >= 26) {
            sendInput({ type: 'mouse_wheel', delta: scrollAccum < 0 ? 1 : -1 })
            scrollAccum = 0
          }
        }
        return
      }
      if (e.touches.length !== 1) return
      const t = e.touches[0]
      if (!t) return
      const dx = t.clientX - startX
      const dy = t.clientY - startY
      if (!moved && Math.abs(dx) + Math.abs(dy) > 6) {
        moved = true
        window.clearTimeout(holdTimer)
      }
      if (touchModeRef.current === 'direct') {
        if (holding) {
          // 长按已按住左键：拖动 = 拖拽（选文件/框选窗口），光标跟着手指走
          const p = toNorm(t.clientX, t.clientY)
          pointer.x = p.x
          pointer.y = p.y
          placeCursor(pointer.x, pointer.y)
          sendInput({ type: 'mouse_move', x: p.x, y: p.y })
        } else {
          // UU 触控模式手感：单指滑动 = 滚动画面，不再拖着光标走（2026-12-07 对齐）
          scrollAccum += dy
          if (Math.abs(scrollAccum) >= 26) {
            sendInput({ type: 'mouse_wheel', delta: scrollAccum < 0 ? 1 : -1 })
            scrollAccum = 0
          }
        }
      } else if (touchModeRef.current === 'vpointer') {
        // 虚拟鼠标：手指位移折算成相对移动，光标停在原地不跟手，适合小屏精点
        const rect = surface.getBoundingClientRect()
        const rx = (dx / Math.max(1, rect.width)) * 1.8
        const ry = (dy / Math.max(1, rect.height)) * 1.8
        startX = t.clientX
        startY = t.clientY
        pointer.x = Math.min(1, Math.max(0, pointer.x + rx))
        pointer.y = Math.min(1, Math.max(0, pointer.y + ry))
        placeCursor(pointer.x, pointer.y)
        sendInput({ type: 'mouse_rel', dx: rx, dy: ry })
      } else {
        // 触控板：手指走一屏 ≈ 光标走一屏；按画布尺寸归一化，被控端分辨率无关
        const rect = surface.getBoundingClientRect()
        pointer.x = Math.min(1, Math.max(0, pointer.x + dx / Math.max(1, rect.width)))
        pointer.y = Math.min(1, Math.max(0, pointer.y + dy / Math.max(1, rect.height)))
        startX = t.clientX
        startY = t.clientY
        placeCursor(pointer.x, pointer.y)
        sendInput({ type: 'mouse_move', x: pointer.x, y: pointer.y })
      }
    }

    const onEnd = (e: TouchEvent) => {
      e.preventDefault()
      if (e.touches.length > 0) {
        if (e.touches.length === 1) twoMode = 'none'
        return
      }
      // 一次抬手可能派发多个 touchend（每个触点一个），只认第一个
      const now = Date.now()
      if (now - lastEndAt < 150) return
      lastEndAt = now
      window.clearTimeout(holdTimer)
      const dur = now - startAt
      if (holding) {
        holding = false
        sendInput({ type: 'mouse_button', button: 'left', down: false })
      } else if (twoStartAt > 0 && now - twoStartAt < 280 && !twoMoved) {
        // 双指轻点 = 右键单击
        sendInput({ type: 'mouse_button', button: 'right', down: true })
        sendInput({ type: 'mouse_button', button: 'right', down: false })
      } else if (!moved && dur < 480) {
        // 单指轻点 = 左键单击：先把光标挪到落指处，再点，避免点在旧位置
        if (touchModeRef.current === 'direct') {
          placeCursor(pointer.x, pointer.y)
          sendInput({ type: 'mouse_move', x: pointer.x, y: pointer.y })
        } else {
          placeCursor(pointer.x, pointer.y)
        }
        sendInput({ type: 'mouse_button', button: 'left', down: true })
        sendInput({ type: 'mouse_button', button: 'left', down: false })
        // 轻点顺手把地址栏也收掉：浏览器只认用户手势里发起的 requestFullscreen。
        // 拿不到权限也不影响使用，布局本身已经铺满整屏。
        enterFullscreen()
      }
      // 三指轻点 = 软键盘
      if (threeAt > 0 && now - threeAt < 450) setKeyboardOpen((v) => !v)
      threeAt = 0
      twoStartAt = 0
      twoMode = 'none'
      moved = false
    }

    surface.addEventListener('touchstart', onStart, { passive: false })
    surface.addEventListener('touchmove', onMove, { passive: false })
    surface.addEventListener('touchend', onEnd, { passive: false })
    surface.addEventListener('touchcancel', onEnd, { passive: false })
    return () => {
      window.clearTimeout(holdTimer)
      surface.removeEventListener('touchstart', onStart)
      surface.removeEventListener('touchmove', onMove)
      surface.removeEventListener('touchend', onEnd)
      surface.removeEventListener('touchcancel', onEnd)
    }
  }, [sendInput, enterFullscreen])

  // Win 组合键：手机上没有 Win 键，显示桌面/切换窗口只能给按钮。
  // 按下 Win 再按目标键，最后倒序松开，和真实键盘顺序一致。
  const sendCombo = React.useCallback(
    (code: string) => {
      sendInput({ type: 'key', code: 'MetaLeft', down: true })
      sendInput({ type: 'key', code, down: true })
      sendInput({ type: 'key', code, down: false })
      sendInput({ type: 'key', code: 'MetaLeft', down: false })
    },
    [sendInput],
  )

  // 音量键是单键，不需要 Win 前缀
  const sendKey = React.useCallback(
    (code: string) => {
      sendInput({ type: 'key', code, down: true })
      sendInput({ type: 'key', code, down: false })
    },
    [sendInput],
  )

  const sendCompose = React.useCallback(() => {
    const text = compose
    if (!text) return
    sendInput({ type: 'text', text })
    setCompose('')
  }, [compose, sendInput])

  const normalized = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    return {
      x: (e.clientX - rect.left) / Math.max(1, rect.width),
      y: (e.clientY - rect.top) / Math.max(1, rect.height),
    }
  }

  const buttonName = (button: number): string => {
    if (button === 2) return 'right'
    if (button === 1) return 'middle'
    if (button === 3) return 'back'
    if (button === 4) return 'forward'
    return 'left'
  }

  // wheel 必须用非 passive 监听才能在 React 里拦住浏览器默认滚动
  React.useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const handler = (e: WheelEvent) => {
      e.preventDefault()
      sendInput({ type: 'mouse_wheel', delta: e.deltaY > 0 ? -1 : 1 })
    }
    canvas.addEventListener('wheel', handler, { passive: false })
    return () => canvas.removeEventListener('wheel', handler)
  }, [sendInput])

  // 桌面端专属：检测 Tauri 注入（webview 加载后约 100-500ms 到位）
  React.useEffect(() => {
    const timer = window.setTimeout(() => setDesktop(isTauri()), 400)
    return () => window.clearTimeout(timer)
  }, [])

  const hostOnline = React.useCallback(async (silent = false) => {
    setHostState('connecting')
    if (!silent) setMessage('')
    try {
      const res = await fetchApi<{ wsToken: string; expiresIn: number }>('/ws/ticket', {
        method: 'POST',
      })
      if (!res.success) throw new Error(res.error || '换取连接票据失败')
      const me = deviceIdentity()
      const params = new URLSearchParams({
        role: 'host',
        token: res.data.wsToken,
        deviceId: me.id,
        name: me.name,
        platform: me.platform,
        width: String(me.width),
        height: String(me.height),
      })
      const url = `${wsBaseUrl()}/ws/remote?${params.toString()}`
      await invoke(DESKTOP_COMMANDS.remoteTransportConnect, { url })
      setHostState('online')
    } catch (e) {
      setHostState('off')
      // 2026-12-04 修: Tauri invoke 的 reject 是字符串不是 Error,原写法一律落到兜底文案,
      // 真实原因(如 ws 连不上 / 票据过期)被吞掉,联调时无法定位。
      if (silent) return
      const detail = typeof e === 'string' ? e : e instanceof Error ? e.message : String(e)
      setMessage(detail || '被控端上线失败')
    }
  }, [])

  const hostOffline = React.useCallback(async () => {
    try {
      await invoke(DESKTOP_COMMANDS.remoteTransportDisconnect)
    } catch {
      // 桌面端不在或通道已断，状态照常回落
    }
    setHostState('off')
    setHostInfo(null)
  }, [])

  React.useEffect(() => {
    if (hostState !== 'online') return
    const tick = async () => {
      try {
        const s = await invoke<HostStatus>(DESKTOP_COMMANDS.remoteTransportStatus)
        setHostInfo(s)
        if (!s?.connected) setHostState('off')
      } catch {
        setHostState('off')
      }
    }
    const timer = window.setInterval(tick, 2000)
    return () => window.clearInterval(timer)
  }, [hostState])

  // 自动挂起待命由全局组件 AutoHostStandby 负责（任何页面登录后都会上线），
  // 这里不再重复触发，否则两处同时 invoke 会让被控端连了又断。

  // 控制端设备列表：3 秒一轮，展示同账号下正在待命的电脑。
  const [devices, setDevices] = React.useState<OnlineDevice[]>([])
  const [devicesKnown, setDevicesKnown] = React.useState(false)
  React.useEffect(() => {
    let alive = true
    const pull = async () => {
      try {
        const res = await fetchApi<OnlineDevice[]>('/remote/devices')
        if (!alive) return
        if (res.success) setDevices(Array.isArray(res.data) ? res.data : [])
        setDevicesKnown(true)
      } catch {
        // 未登录或网络抖动：保留上一轮结果，不清空卡片
      }
    }
    void pull()
    const timer = window.setInterval(pull, 3000)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [])

  const busy = phase === 'connecting' || phase === 'waiting'
  const showDevicePicker = (phase === 'idle' || phase === 'error') && devices.length > 0
  // 有画面（或正在等画面）时，手机上必须是画面铺满、控件浮层，和 UU 远程一致；
  // 没画面时才退回文档流，方便选设备。
  const immersive = phase === 'streaming' || phase === 'waiting'

  // 手机 App 点某台设备进来时会带 ?device=<id>：列表一拉到就直接连，
  // 不用在手机上再点一次卡片；同一台只自动连一次，避免掉线后被反复重连。
  const autoDeviceRef = React.useRef('')
  React.useEffect(() => {
    if (autoDeviceRef.current || typeof window === 'undefined') return
    const wanted = new URLSearchParams(window.location.search).get('device')
    if (!wanted) return
    if (!devices.some((d) => d.deviceId === wanted)) return
    autoDeviceRef.current = wanted
    void connect(wanted)
  }, [devices, connect])

  return (
    // 层级取 1005：高于浮层档（--z-overlay:1000，AI 面板用的 z-sticky 是 990），
    // 低于弹窗档（--z-modal:2000），保证登录弹窗/确认框仍能盖在页面上。
    // cssRotate 时：宽取视口高、高取视口宽，绕左上角顺时针转 90 度后正好铺满竖屏。
    <div
      ref={rootRef}
      data-remote-build="uu-5"
      style={
        cssRotate
          ? {
              position: 'fixed',
              left: 0,
              top: 0,
              right: 'auto',
              bottom: 'auto',
              width: '100vh',
              height: '100vw',
              transform: 'rotate(90deg) translateY(-100%)',
              transformOrigin: 'top left',
              zIndex: 1005,
              background: '#000',
            }
          : undefined
      }
      className={
        'mx-auto flex w-full max-w-6xl flex-col gap-4 p-4 ' +
        'max-md:fixed max-md:inset-0 max-md:z-[1005] max-md:mx-0 max-md:max-w-none ' +
        (immersive
          ? 'max-xl:fixed max-xl:inset-0 max-xl:z-[1005] max-xl:mx-0 max-xl:max-w-none max-xl:gap-0 max-xl:overflow-hidden max-xl:bg-black max-xl:p-0 '
          : 'max-md:overflow-y-auto max-md:bg-background')
      }
    >
      <div
        className={
          'flex flex-wrap items-center gap-3 ' +
          (immersive
            ? 'absolute inset-x-0 top-0 z-20 flex-nowrap gap-2 bg-black/60 px-3 py-2 max-md:hidden'
            : '')
        }
      >
        <div
          className={
            'flex items-center gap-2 text-lg font-semibold ' + (immersive ? 'max-lg:hidden' : '')
          }
        >
          <MonitorPlay className="h-5 w-5" />
          远程控制
        </div>
        {phase === 'idle' || phase === 'error' ? (
          <button
            type="button"
            onClick={() => void connect()}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-black px-4 text-body font-medium text-white hover:bg-black/80 dark:bg-white dark:text-black"
          >
            <Power className="h-4 w-4" />
            连接本账号的设备
          </button>
        ) : (
          <button
            type="button"
            onClick={disconnect}
            aria-label="断开"
            className={
              'font-[weight:inherit] inline-flex h-9 items-center gap-2 rounded-md border border-stroke-strong px-4 text-body hover:bg-black/5 dark:hover:bg-white/5 ' +
              (immersive
                ? 'max-md:border-white/30 max-md:px-2 max-md:text-white max-md:hover:bg-white/10'
                : '')
            }
          >
            <Power className="h-4 w-4" />
            <span className="max-md:hidden">断开</span>
          </button>
        )}
        {immersive && (
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={fullscreen ? '退出全屏' : '全屏'}
            className="font-[weight:inherit] hidden max-md:inline-flex max-md:h-9 max-md:items-center max-md:gap-1.5 max-md:rounded-md border-transparent max-md:border max-md:border-white/30 max-md:px-2 max-md:text-body max-md:text-white max-md:hover:bg-white/10"
          >
            {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            <span className="max-md:hidden">{fullscreen ? '退出全屏' : '全屏'}</span>
          </button>
        )}
        {/* 手机没有 Win 键，这两个是远程办公最常用的窗口动作，直接给按钮 */}
        {immersive && phase === 'streaming' && (
          <>
            <button
              type="button"
              onClick={() => sendCombo('KeyD')}
              aria-label="显示桌面"
              className="font-[weight:inherit] hidden max-md:inline-flex max-md:h-9 max-md:items-center max-md:gap-1.5 max-md:rounded-md border-transparent max-md:border max-md:border-white/30 max-md:px-2 max-md:text-body max-md:text-white max-md:hover:bg-white/10"
            >
              <AppWindow className="h-4 w-4" />
              <span className="max-md:hidden">桌面</span>
            </button>
            <button
              type="button"
              onClick={() => sendCombo('Tab')}
              aria-label="切换窗口"
              className="font-[weight:inherit] hidden max-md:inline-flex max-md:h-9 max-md:items-center max-md:gap-1.5 max-md:rounded-md border-transparent max-md:border max-md:border-white/30 max-md:px-2 max-md:text-body max-md:text-white max-md:hover:bg-white/10"
            >
              <Layers className="h-4 w-4" />
              <span className="max-md:hidden">窗口</span>
            </button>
            <button
              type="button"
              onClick={() => sendKey('AudioVolumeDown')}
              aria-label="音量减"
              className="hidden max-md:inline-flex max-md:h-9 max-md:items-center max-md:rounded-md border-transparent max-md:border max-md:border-white/30 max-md:px-2 max-md:text-white max-md:hover:bg-white/10"
            >
              <Volume1 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => sendKey('AudioVolumeMute')}
              aria-label="静音"
              className="hidden max-md:inline-flex max-md:h-9 max-md:items-center max-md:rounded-md border-transparent max-md:border max-md:border-white/30 max-md:px-2 max-md:text-white max-md:hover:bg-white/10"
            >
              <VolumeX className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => sendKey('AudioVolumeUp')}
              aria-label="音量加"
              className="hidden max-md:inline-flex max-md:h-9 max-md:items-center max-md:rounded-md border-transparent max-md:border max-md:border-white/30 max-md:px-2 max-md:text-white max-md:hover:bg-white/10"
            >
              <Volume2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !privacyOn
                setPrivacyOn(next)
                sendInput({ type: 'privacy', on: next })
              }}
              aria-label={privacyOn ? '关闭隐私屏幕' : '开启隐私屏幕'}
              aria-pressed={privacyOn}
              className="hidden max-md:inline-flex max-md:h-9 max-md:items-center max-md:rounded-md border-transparent max-md:border max-md:border-white/30 max-md:px-2 max-md:text-white max-md:hover:bg-white/10"
            >
              {privacyOn ? <ShieldOff className="h-4 w-4" /> : <Shield className="h-4 w-4" />}
            </button>
            {/* 自动链路没转成（或想转回来）时的手动开关：整页旋转 90 度 */}
            <button
              type="button"
              onClick={() => setCssRotate((v) => !v)}
              aria-label={cssRotate ? '恢复竖屏方向' : '旋转到横屏'}
              aria-pressed={cssRotate}
              className="hidden max-md:inline-flex max-md:h-9 max-md:items-center max-md:rounded-md border-transparent max-md:border max-md:border-white/30 max-md:px-2 max-md:text-white max-md:hover:bg-white/10"
            >
              <RotateCw className="h-4 w-4" />
            </button>
          </>
        )}
        <span
          className={
            'font-[weight:inherit] inline-flex items-center gap-1.5 text-body text-black/60 dark:text-white/60 ' +
            (immersive
              ? 'font-[weight:inherit] max-md:ml-auto max-md:whitespace-nowrap max-md:text-label max-md:text-white/75'
              : '')
          }
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radio className="h-4 w-4" />}
          {phase === 'idle' && '未连接'}
          {phase === 'connecting' && '正在连接…'}
          {phase === 'waiting' && '等待被控端'}
          {phase === 'streaming' && link === 'p2p' && '直连传输中'}
          {phase === 'streaming' && link !== 'p2p' && '画面传输中'}
          {phase === 'error' && '连接异常'}
        </span>
        {stats.width > 0 && (
          <span
            className={
              'font-[weight:inherit] text-body tabular-nums text-black/60 dark:text-white/60 ' +
              (immersive ? 'max-md:hidden' : '')
            }
          >
            {stats.width}×{stats.height} · {stats.fps} 帧/秒 · {stats.kbps} kbps
            {' · '}
            {link === 'p2p' ? 'P2P 直连' : '中继'}
          </span>
        )}
      </div>

      {showDevicePicker && (
        <div className="flex flex-col gap-2 rounded-lg border border-stroke-subtle p-3">
          <span className="text-body font-medium">同账号在线设备</span>
          <div className="flex flex-wrap gap-2">
            {devices.map((d) => (
              <button
                key={d.deviceId}
                type="button"
                onClick={() => void connect(d.deviceId)}
                className="font-[weight:inherit] flex min-w-[220px] items-center gap-3 rounded-md border border-stroke-strong p-3 text-left text-body transition-colors hover:bg-black/5 dark:hover:bg-white/5"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-black/5 dark:bg-white/10">
                  <MonitorSmartphone className="h-5 w-5" />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex items-center gap-1.5 font-medium">
                    <span
                      className={
                        'inline-block h-2 w-2 rounded-full ' +
                        (d.viewers > 0 ? 'bg-amber-500' : 'bg-emerald-500')
                      }
                    />
                    <span className="truncate">{d.name}</span>
                  </span>
                  <span className="font-[weight:inherit] truncate text-label text-black/60 dark:text-white/60">
                    {d.platform} · {d.width && d.height ? `${d.width}×${d.height} · ` : ''}
                    {d.viewers > 0 ? '正在被控制' : '空闲可连'}
                    {d.connectedAt
                      ? ` · 已在线 ${Math.max(1, Math.round((Date.now() - d.connectedAt) / 60000))} 分钟`
                      : ''}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {!showDevicePicker && devicesKnown && (phase === 'idle' || phase === 'error') && (
        <div className="font-[weight:inherit] flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stroke-subtle px-3 py-2 text-body text-black/60 dark:text-white/60">
          <span>
            账号下还没有在线的电脑。在电脑上打开智汇AI 桌面端并登录，这里就会出现一台可点开的设备。
          </span>
          <AiAssistButton ctx={{ channel: 'list', errorCode: 'remote.no_devices' }} />
        </div>
      )}

      {desktop && (
        <div className="font-[weight:inherit] flex flex-wrap items-center gap-3 rounded-lg border border-stroke-subtle px-3 py-2 text-body">
          <span className="font-medium">本机作为被控端</span>
          {hostState === 'off' && (
            <button
              type="button"
              onClick={() => void hostOnline()}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-stroke-strong px-3 hover:bg-black/5 dark:hover:bg-white/5"
            >
              上线待命
            </button>
          )}
          {hostState === 'connecting' && (
            <span className="inline-flex items-center gap-1.5 text-black/60 dark:text-white/60">
              <Loader2 className="h-4 w-4 animate-spin" />
              正在上线…
            </span>
          )}
          {hostState === 'online' && (
            <>
              <button
                type="button"
                onClick={hostOffline}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-stroke-strong px-3 hover:bg-black/5 dark:hover:bg-white/5"
              >
                下线
              </button>
              <span className="text-emerald-600 dark:text-emerald-400">已连接</span>
              {hostInfo && (
                <span className="tabular-nums text-black/60 dark:text-white/60">
                  {hostInfo.sessionActive ? '推流中' : '待命'} · 已发 {hostInfo.framesSent} 帧 /{' '}
                  {(hostInfo.bytesSent / 1024 / 1024).toFixed(2)} MB
                </span>
              )}
            </>
          )}
          {hostInfo?.lastError && (
            <span className="text-amber-600 dark:text-amber-300">{hostInfo.lastError}</span>
          )}
        </div>
      )}

      {message && (
        <div className="space-y-2">
          <div className="font-[weight:inherit] rounded-md bg-amber-50 px-3 py-2 text-body text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
            {message}
          </div>
          {phase === 'error' && (
            <AiDiagnosisCard
              ctx={{ channel: 'generic', errorCode: 'remote.connect_failed', errorText: message }}
              plan={{
                id: 'remote-reconnect',
                title: '重连远程设备',
                steps: [
                  {
                    id: 'refresh-devices',
                    label: '刷新在线设备列表',
                    kind: 'read',
                    run: async () => {
                      const res = await fetchApi<OnlineDevice[]>('/remote/devices')
                      if (!res.success) throw new Error(res.error || '刷新失败')
                      setDevices(Array.isArray(res.data) ? res.data : [])
                      setDevicesKnown(true)
                    },
                  },
                  { id: 'reconnect', label: '重新发起连接', kind: 'write', run: () => connect() },
                ],
              }}
            />
          )}
        </div>
      )}

      <div
        className={
          immersive
            ? 'relative flex-1 overflow-hidden bg-black max-lg:min-h-0 max-lg:rounded-none max-lg:border-0'
            : 'relative overflow-hidden rounded-xl border border-stroke-default bg-black'
        }
      >
        {/* 缩放/平移只作用于本地画面，被控端分辨率不变；canvas 的 getBoundingClientRect
            会反映变换后的尺寸，所以触摸坐标归一化在放大后依然是准的 */}
        <div
          ref={surfaceRef}
          className={
            immersive
              ? 'absolute inset-0 flex items-center justify-center'
              : 'relative origin-center'
          }
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
        >
          <canvas
            ref={canvasRef}
            tabIndex={0}
            className="block h-auto w-full touch-none outline-none"
            style={{
              display: transport === 'fmp4' ? 'none' : 'block',
              aspectRatio: stats.width > 0 ? `${stats.width} / ${stats.height}` : '16 / 9',
              ...(immersive
                ? { width: '100%', height: '100%', objectFit: 'contain' as const }
                : {}),
            }}
            onMouseMove={(e) => {
              const p = normalized(e)
              sendInput({ type: 'mouse_move', x: p.x, y: p.y })
            }}
            onMouseDown={(e) => {
              const p = normalized(e)
              sendInput({ type: 'mouse_move', x: p.x, y: p.y })
              sendInput({ type: 'mouse_button', button: buttonName(e.button), down: true })
              e.currentTarget.focus()
            }}
            onMouseUp={(e) => {
              sendInput({ type: 'mouse_button', button: buttonName(e.button), down: false })
            }}
            onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => {
              e.preventDefault()
              sendInput({ type: 'key', code: e.code, down: true })
            }}
            onKeyUp={(e) => {
              e.preventDefault()
              sendInput({ type: 'key', code: e.code, down: false })
            }}
          />
          {/* 手机端没有 WebCodecs，画面由 MSE 播 fMP4；video 与 canvas 共用同一套手势层 */}
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className="block h-auto w-full touch-none outline-none"
            style={{
              display: transport === 'fmp4' ? 'block' : 'none',
              aspectRatio: stats.width > 0 ? `${stats.width} / ${stats.height}` : '16 / 9',
              ...(immersive
                ? { width: '100%', height: '100%', objectFit: 'contain' as const }
                : {}),
            }}
          />
        </div>
        {phase !== 'streaming' && (
          <div className="font-[weight:inherit] pointer-events-none absolute inset-0 flex items-center justify-center text-body text-white/50">
            {phase === 'idle' ? '点击上方按钮开始' : '等待画面…'}
          </div>
        )}
      </div>

      {/* 手机上没有鼠标，操作方式必须显式告诉人；手感与 UU 远程一致。
          没画面时（idle/error）这条操作条是纯噪音，还会让人误以为"控制页跟以前一样"，
          所以只在已连上（streaming）或正在等画面（waiting）时才出现。 */}
      {(phase === 'streaming' || phase === 'waiting') && (
        <div
          className={
            immersive
              ? 'font-[weight:inherit] flex flex-wrap items-center justify-between gap-2 text-label absolute inset-x-0 bottom-0 z-20 gap-1.5 bg-black/60 px-2 py-2 [&_button]:border-white/25 [&_button]:text-white/85 max-md:hidden'
              : 'font-[weight:inherit] flex flex-wrap items-center justify-between gap-2 text-label'
          }
        >
          <div className="flex gap-0.5 rounded-md border border-stroke-default p-0.5">
            {(
              [
                ['direct', '屏幕触控'],
                ['trackpad', '鼠标指针'],
                ['vpointer', '虚拟鼠标'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setTouchMode(mode)}
                className={
                  'rounded-md px-2 py-1 transition-colors ' +
                  (touchMode === mode
                    ? 'bg-cta text-cta-foreground'
                    : 'text-black/60 hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10')
                }
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2))))}
              className="rounded-md border border-stroke-default px-2 py-1 text-black/60 transition-colors hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
            >
              缩小
            </button>
            <span className="w-12 text-center tabular-nums text-black/50 dark:text-white/50 max-md:text-white/60">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(2))))}
              className="rounded-md border border-stroke-default px-2 py-1 text-black/60 transition-colors hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
            >
              放大
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1)
                setPan({ x: 0, y: 0 })
              }}
              className="rounded-md border border-stroke-default px-2 py-1 text-black/60 transition-colors hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
            >
              复位
            </button>
            <button
              type="button"
              onClick={() => setKeyboardOpen((v) => !v)}
              className={
                'rounded-md border px-2 py-1 transition-colors ' +
                (keyboardOpen
                  ? 'border-transparent bg-cta text-cta-foreground'
                  : 'border-stroke-default text-black/60 hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10')
              }
            >
              键盘
            </button>
          </div>
        </div>
      )}

      {(phase === 'streaming' || phase === 'waiting') && keyboardOpen && (
        <div
          className={
            'flex flex-col gap-2 rounded-md border border-stroke-default p-2 ' +
            (immersive
              ? 'max-md:absolute max-md:inset-x-0 max-md:bottom-11 max-md:z-30 max-md:border-white/20 max-md:bg-black/85 max-md:[&_button]:border-white/25 max-md:[&_button]:text-white/85'
              : '')
          }
        >
          <textarea
            value={compose}
            onChange={(e) => setCompose(e.target.value)}
            rows={2}
            placeholder="在这里输入文字，点「发送」会原样打字到被控电脑"
            className="font-[weight:inherit] w-full resize-none rounded-md border border-stroke-default bg-transparent px-2 py-1 text-body outline-none focus:border-stroke-focus max-md:border-white/25 max-md:text-white max-md:placeholder:text-white/40"
          />
          <div className="font-[weight:inherit] flex flex-wrap gap-1 text-label">
            <button
              type="button"
              onClick={sendCompose}
              className="rounded-md bg-cta px-3 py-1 text-cta-foreground"
            >
              发送
            </button>
            {(
              [
                ['Enter', '回车'],
                ['Backspace', '退格'],
                ['Tab', 'Tab'],
                ['Escape', 'Esc'],
                ['ArrowUp', '↑'],
                ['ArrowDown', '↓'],
                ['ArrowLeft', '←'],
                ['ArrowRight', '→'],
              ] as const
            ).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  sendInput({ type: 'key', code, down: true })
                  sendInput({ type: 'key', code, down: false })
                }}
                className="rounded-md border border-stroke-default px-2 py-1 text-black/60 transition-colors hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      <p
        className={
          immersive
            ? 'hidden'
            : 'font-[weight:inherit] text-label text-black/50 dark:text-white/50 max-md:hidden'
        }
      >
        手势和 UU 远程一致：触控模式下点哪打哪、单指滑动=滚动、长按=按住左键拖拽、双指轻点=右键、
        双指上下滑=滚动、双指捏合=放大画面、三指轻点=键盘；触控板/虚拟鼠标模式下滑动=推光标。
        画面通过硬件编码实时传输，键盘事件直接送到被控端； 浏览器需要支持 WebCodecs（Chrome 94+ /
        Edge 94+）。
      </p>

      {/* UU 远程同款：侧边悬浮球 + 功能面板。全屏远控时不再常驻工具栏，
          画面本身占满整屏，键鼠模式、缩放、键盘、系统动作全从球里进。 */}
      {immersive && (
        <>
          <button
            type="button"
            aria-label={panelOpen ? '收起遥控面板' : '打开遥控面板'}
            onPointerDown={(e) => {
              // 悬浮球与画面是两个兄弟层：这里必须断掉冒泡，
              // 否则 Android WebView 会把同一次触摸再递给画面手势层，
              // 表现为「点球开面板的同时被控端鼠标也跳一下」（2026-12-07 模拟器实测）。
              e.stopPropagation()
              const d = fabDrag.current
              d.dragging = true
              d.moved = 0
              d.sx = e.clientX
              d.sy = e.clientY
              d.ox = fabPos.x
              d.oy = fabPos.y
              ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              e.stopPropagation()
              const d = fabDrag.current
              if (!d.dragging) return
              const dx = e.clientX - d.sx
              const dy = e.clientY - d.sy
              d.moved = Math.max(d.moved, Math.abs(dx) + Math.abs(dy))
              setFabPos({ x: d.ox + dx, y: d.oy + dy })
            }}
            onPointerUp={(e) => {
              e.stopPropagation()
              fabDrag.current.dragging = false
            }}
            onClick={(e) => {
              e.stopPropagation()
              if (fabDrag.current.moved > 8) return
              setPanelOpen((v) => !v)
            }}
            className="absolute z-[80] hidden h-12 w-12 cursor-grab touch-none select-none items-center justify-center rounded-full border border-white/25 bg-black/70 text-white shadow-[0_4px_16px_rgba(0,0,0,0.5)] backdrop-blur active:cursor-grabbing max-md:flex"
            style={{ right: 14 - fabPos.x, bottom: 88 - fabPos.y }}
          >
            {panelOpen ? <X className="h-5 w-5" /> : <MoreHorizontal className="h-5 w-5" />}
          </button>

          {panelOpen && (
            <div
              className="absolute z-[79] hidden w-[min(19rem,calc(100vw-1.5rem))] flex-col gap-2 rounded-2xl border border-white/20 bg-black/85 p-2.5 text-label text-white shadow-2xl backdrop-blur max-md:flex"
              style={{ right: 12 - fabPos.x, bottom: 150 - fabPos.y }}
            >
              <div className="flex items-center justify-between px-0.5">
                <span className="font-[weight:inherit] text-white/60">鼠标操作</span>
                <button
                  type="button"
                  onClick={() => setPanelOpen(false)}
                  aria-label="收起面板"
                  className="rounded-md p-1 text-white/60 hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ['direct', '触控'],
                    ['trackpad', '触控板'],
                    ['vpointer', '虚拟鼠标'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setTouchMode(mode)}
                    className={
                      'rounded-lg border px-2 py-1.5 transition-colors ' +
                      (touchMode === mode
                        ? 'border-transparent bg-cta text-cta-foreground'
                        : 'border-white/20 text-white/85 hover:bg-white/10')
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-4 gap-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2))))}
                  className="rounded-lg border border-white/20 px-1 py-1.5 hover:bg-white/10"
                >
                  缩小
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1)
                    setPan({ x: 0, y: 0 })
                  }}
                  className="rounded-lg border border-white/20 px-1 py-1.5 tabular-nums hover:bg-white/10"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(2))))}
                  className="rounded-lg border border-white/20 px-1 py-1.5 hover:bg-white/10"
                >
                  放大
                </button>
                <button
                  type="button"
                  onClick={() => setKeyboardOpen((v) => !v)}
                  className={
                    'rounded-lg border px-1 py-1.5 ' +
                    (keyboardOpen
                      ? 'border-transparent bg-cta text-cta-foreground'
                      : 'border-white/20 hover:bg-white/10')
                  }
                >
                  键盘
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1">
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="rounded-lg border border-white/20 px-1 py-1.5 hover:bg-white/10"
                >
                  {fullscreen ? '退出全屏' : '全屏'}
                </button>
                <button
                  type="button"
                  onClick={() => sendCombo('KeyD')}
                  className="rounded-lg border border-white/20 px-1 py-1.5 hover:bg-white/10"
                >
                  桌面
                </button>
                <button
                  type="button"
                  onClick={() => sendCombo('Tab')}
                  className="rounded-lg border border-white/20 px-1 py-1.5 hover:bg-white/10"
                >
                  窗口
                </button>
                <button
                  type="button"
                  onClick={() => setCssRotate((v) => !v)}
                  className="rounded-lg border border-white/20 px-1 py-1.5 hover:bg-white/10"
                >
                  {cssRotate ? '竖屏' : '横屏'}
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1">
                <button
                  type="button"
                  onClick={() => sendKey('AudioVolumeDown')}
                  aria-label="音量减"
                  className="rounded-lg border border-white/20 px-1 py-1.5 hover:bg-white/10"
                >
                  音量-
                </button>
                <button
                  type="button"
                  onClick={() => sendKey('AudioVolumeMute')}
                  aria-label="静音"
                  className="rounded-lg border border-white/20 px-1 py-1.5 hover:bg-white/10"
                >
                  静音
                </button>
                <button
                  type="button"
                  onClick={() => sendKey('AudioVolumeUp')}
                  aria-label="音量加"
                  className="rounded-lg border border-white/20 px-1 py-1.5 hover:bg-white/10"
                >
                  音量+
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !privacyOn
                    setPrivacyOn(next)
                    sendInput({ type: 'privacy', on: next })
                  }}
                  aria-pressed={privacyOn}
                  className={
                    'rounded-lg border px-1 py-1.5 ' +
                    (privacyOn
                      ? 'border-transparent bg-cta text-cta-foreground'
                      : 'border-white/20 hover:bg-white/10')
                  }
                >
                  隐私屏
                </button>
              </div>
              <button
                type="button"
                onClick={disconnect}
                className="mt-0.5 rounded-lg border border-red-400/40 bg-red-500/15 px-2 py-2 text-red-300 hover:bg-red-500/25"
              >
                断开连接
              </button>
            </div>
          )}
        </>
      )}

      {/* 本地光标：手指/触控板推到哪它就出现在哪，让「点哪里」看得见。
          被控端还会再合成一次系统光标，两层叠起来位置一致，不会互相对不上。 */}
      <div
        ref={cursorRef}
        aria-hidden
        className="pointer-events-none fixed left-0 top-0 z-[70]"
        style={{ visibility: 'hidden', willChange: 'transform' }}
      >
        <svg width="20" height="26" viewBox="0 0 20 26" fill="none" aria-hidden>
          <path
            d="M2.5 1.8 L2.5 20.4 L7 15.9 L10.2 23.6 L13.4 22.2 L10.2 14.6 L16.8 14.1 Z"
            fill="#ffffff"
            stroke="#111111"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
