// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 远程控制台：浏览器端收流 + 键鼠回传。
// button-exempt-file: 整份文件属「远程控制台沉浸黑底视觉域」——工具条/画布内按钮统一为
//   font-[weight:inherit] 继承字重、border-white/30 半透明白描边、hover:bg-white/10 半透明悬停、
//   max-md: 响应式变体（hidden↔inline-flex 切换，Button 基座 inline-flex 会盖掉 hidden）、
//   画布浮层绝对定位；且 61 处里 90% 是 `'…' + (cond ? 'a' : 'b')` 的运行时拼接，静态判据读不到完整外观。
//   迁入 @ihui/ui-react 的 Button 会同时丢字重继承、响应式切换与浮层定位。复核期限 @2027-06-30。
//   （2026-12-12 复核：本域若要统一，须先定义「沉浸域按钮档」＝半透明白描边 + 字重继承 + 浮层定位三件套，
//    属产品视觉语言决策，不由代码整洁度驱动。）
// 视频走 WebCodecs 硬解（H.264 AVCC），输入走同一条 WebSocket 回传给被控端。

'use client'

import * as React from 'react'
import { Button } from '@ihui/ui-react'
import {
  AppWindow,
  Clipboard,
  FolderUp,
  Gamepad2,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  MonitorPlay,
  MonitorSmartphone,
  MoreHorizontal,
  PictureInPicture2,
  Power,
  Radio,
  RotateCw,
  Shield,
  ShieldOff,
  SlidersHorizontal,
  SquareTerminal,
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
  /** 远程开机用：被控端网卡 MAC 与网段广播（被控端没上报时为 null） */
  mac: string | null
  broadcast: string | null
}

/** 远程开机缓存：设备在线时把 MAC/广播记在本机，关机后才能拼出唤醒包。 */
interface KnownDevice {
  deviceId: string
  name: string
  mac: string
  broadcast: string
  lastSeen: number
}

/** 画质档位：控制端只选一档，具体 fps/码率/编码宽度随 start 传给被控端。 */
type QualityKey = 'smooth' | 'hd' | 'uhd' | 'origin' | 'custom'

interface QualityPreset {
  label: string
  fps: number
  bitrateMbps: number
  width: number
  hint: string
}

const QUALITY_PRESETS: Record<Exclude<QualityKey, 'custom'>, QualityPreset> = {
  smooth: { label: '流畅', fps: 30, bitrateMbps: 4, width: 1280, hint: '弱网 / 手机流量' },
  hd: { label: '高清', fps: 30, bitrateMbps: 8, width: 1920, hint: '日常办公' },
  uhd: { label: '超清', fps: 60, bitrateMbps: 20, width: 1920, hint: '看代码 / 剪片' },
  origin: { label: '原画', fps: 60, bitrateMbps: 30, width: 0, hint: '局域网 / 大屏' },
}

interface MonitorInfo {
  index: number
  width: number
  height: number
  left: number
  top: number
}

const DEVICE_ID_KEY = 'ihui.remote.deviceId'
const WOL_CACHE_KEY = 'ihui.remote.wol.devices'

/**
 * 服务端 5xx 的英文原文（Internal Server Error / Bad Gateway…）不能直接甩给用户
 * ——2026-12-10 真机上就出现过页面上孤零零一行 "Internal Server Error"。
 * 连不上时人只需要知道「现在连不上，等会儿自动重试」。
 */
function friendlyError(raw: unknown): string {
  const text = raw instanceof Error ? raw.message : String(raw ?? '')
  const t = text.trim()
  if (!t) return '连接失败，请稍后重试'
  if (
    /^(internal server error|bad gateway|service unavailable|gateway time-?out|failed to fetch|network error)$/i.test(
      t,
    ) ||
    /^error:\s*(internal server error|bad gateway|service unavailable|failed to fetch)$/i.test(t)
  ) {
    return '服务暂时不可用，正在自动重试…'
  }
  return t.length > 120 ? `${t.slice(0, 120)}…` : t
}

// 游戏键位：开启后 WASD 转成方向键，老游戏/模拟器里直接能走位
const GAME_KEY_MAP: Record<string, string> = {
  KeyW: 'ArrowUp',
  KeyA: 'ArrowLeft',
  KeyS: 'ArrowDown',
  KeyD: 'ArrowRight',
}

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

/** 上传分块要转 base64：切片后逐块转，避免 String.fromCharCode 一次吃几十万参数爆栈。 */
function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const step = 0x8000
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step))
  }
  return btoa(binary)
}

/**
 * 触屏设备判据：粗指针 = 手机/平板，细指针 = 鼠标（PC）。
 * 不用视口宽度断点：手机横屏（853×347）会跨过 md(768) 被误判成 PC，
 * 手机 UI（悬浮球）整体消失、PC 大按钮条全冒出来（2026-12-09 真机实拍）。
 */
function useIsCoarsePointer(): boolean {
  const [coarse, setCoarse] = React.useState(false)
  React.useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(pointer: coarse)')
    // 触屏笔记本 pointer 也可能是 coarse，但它是 PC UI 的适用场景：UA 兜底只认移动端。
    const isMobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
    const sync = () => setCoarse(mq.matches || (navigator.maxTouchPoints > 0 && isMobileUa))
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])
  return coarse
}

export default function RemotePage() {
  const [phase, setPhase] = React.useState<Phase>('idle')
  const [message, setMessage] = React.useState('')
  const [stats, setStats] = React.useState<RemoteStats>({ fps: 0, kbps: 0, width: 0, height: 0 })
  const [latency, setLatency] = React.useState<number | null>(null)
  // 画质 / 多屏 / 剪贴板 / 文件传输：入口在会话工具条与悬浮球面板
  const [quality, setQuality] = React.useState<QualityKey>('uhd')
  const [monitor, setMonitor] = React.useState(0)
  const [monitors, setMonitors] = React.useState<MonitorInfo[]>([])
  const [clipboardOn, setClipboardOn] = React.useState(false)
  const [audioOn, setAudioOn] = React.useState(false)
  const [transfer, setTransfer] = React.useState<{
    name: string
    pct: number
    note: string
  } | null>(null)
  const [sessionMenu, setSessionMenu] = React.useState<'' | 'quality' | 'files' | 'more'>('')
  const [downloadPath, setDownloadPath] = React.useState('')
  // 桌面端专属：把本机挂成被控端
  const [desktop, setDesktop] = React.useState(false)
  const [hostState, setHostState] = React.useState<'off' | 'connecting' | 'online'>('off')
  const [pairCode, setPairCode] = React.useState('')
  const [privacyOn, setPrivacyOn] = React.useState(false)
  // 远程终端：对齐 UU 远程的「远程终端」，在被控电脑上逐条执行命令
  const [termOpen, setTermOpen] = React.useState(false)
  const [termLines, setTermLines] = React.useState<
    { id: number; kind: 'cmd' | 'out' | 'err'; text: string }[]
  >([])
  const [termInput, setTermInput] = React.useState('')
  const termSeqRef = React.useRef(1)
  // 小窗模式：对齐 UU 远程「小窗」；优先用文档画中画挂成系统级置顶小窗，
  // 浏览器不支持或用户不授权时回退到页面内右下角小窗。
  const [miniOn, setMiniOn] = React.useState(false)
  const [pipOn, setPipOn] = React.useState(false)
  const miniRef = React.useRef<HTMLCanvasElement>(null)
  const pipWinRef = React.useRef<Window | null>(null)
  const pipCanvasRef = React.useRef<HTMLCanvasElement | null>(null)
  // 游戏模式：手柄映射 + 游戏键位（对齐 UU 远程的游戏键位/手柄）
  const [padOn, setPadOn] = React.useState(false)
  const [padInfo, setPadInfo] = React.useState('')
  const [gameKeys, setGameKeys] = React.useState(false)
  const [padPanel, setPadPanel] = React.useState(false)
  // 竖屏锁定兜底：浏览器不给方向锁（iOS/部分 WebView）或锁了不生效时，
  // 把整个控制台旋转 90 度铺满竖屏，手机横过来拿就是正常横屏布局。
  const [cssRotate, setCssRotate] = React.useState(false)
  const cssRotateRef = React.useRef(false)
  React.useEffect(() => {
    cssRotateRef.current = cssRotate
  }, [cssRotate])
  React.useEffect(() => {
    audioOnRef.current = audioOn
  }, [audioOn])
  const [hostInfo, setHostInfo] = React.useState<HostStatus | null>(null)

  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  // start 的 fps/码率/宽度、当前显示器、延迟心跳：都是事件回调里要读的最新值
  const qualityRef = React.useRef({ fps: 60, bitrateMbps: 20, width: 1920 })
  const monitorRef = React.useRef(0)
  const pingTimerRef = React.useRef(0)
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const downloadRef = React.useRef<{
    id: string
    name: string
    size: number
    received: number
    parts: Uint8Array[]
  } | null>(null)
  // 声音回传：AudioContext 按 24kHz 建（被控端采样后就是 24kHz 单声道），游标记录下一包播放时刻
  const audioCtxRef = React.useRef<AudioContext | null>(null)
  const audioCursorRef = React.useRef(0)
  const audioOnRef = React.useRef(false)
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
  // 帧率/码率按最近 3 秒滑动平均显示：单秒帧计数受采集、编码、网络抖动影响，
  // 会在 30↔60 之间来回窜；平均后读数贴着真实稳定水平，不再秒级跳变。
  const fpsWindowRef = React.useRef<number[]>([])
  const bytesWindowRef = React.useRef<number[]>([])
  const phaseRef = React.useRef<Phase>('idle')
  // 同一条连接 1.5 秒内只发一次 start：paired 与 host_online 会相邻到达，
  // 重复发会让被控端重建一次会话，画面上看就是闪一下。
  const startSentAt = React.useRef(0)

  // ── 断流/冻屏自愈（2026-12-10 李总实报「连上后画面不刷新、帧率 0」）──
  // 症状：UI 挂着「画面传输中」，但一帧都不再进来；Cloudflare 会偶发「连接活着却不传数据」
  // 的假死，页面既收不到 close 也收不到帧，只能靠自己数帧发现。这里用两级自愈：
  // 4 秒无帧先让被控端重发 start（重启推流）；8 秒还没帧就整条重连。
  const lastFrameAtRef = React.useRef(0) // 最近一次真正解出画面的时刻
  const manualCloseRef = React.useRef(false) // 手动断开时置位，阻止自动重连
  const connectModeRef = React.useRef<'ticket' | 'pair'>('ticket')
  const reconnectTimerRef = React.useRef(0)
  // 断线自愈：记住这次连的是哪台设备、重试了几轮，避免重连后连到同账号下另一台机器。
  const targetDeviceIdRef = React.useRef('')
  const retryCountRef = React.useRef(0)
  const lastAttemptAtRef = React.useRef(0)
  const sendStartRef = React.useRef<(force?: boolean) => void>(() => {})
  const connectRef = React.useRef<(targetDeviceId?: string) => Promise<void>>(async () => {})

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
      // 2026-12-09：P2P 真断且中继也不在了（服务端可能先关了中继 WS）⇒
      // 必须显式告诉人，别静默冻屏让用户对着最后一帧猜。
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        setPhase('error')
        setMessage('直连中断，点「重试」重新连接')
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [setLinkState])

  React.useEffect(() => {
    phaseRef.current = phase
  }, [phase])

  React.useEffect(() => {
    const timer = window.setInterval(() => {
      const fpsWin = fpsWindowRef.current
      const bpsWin = bytesWindowRef.current
      fpsWin.push(framesRef.current)
      bpsWin.push(bytesRef.current)
      if (fpsWin.length > 3) fpsWin.shift()
      if (bpsWin.length > 3) bpsWin.shift()
      const secs = fpsWin.length
      const avgFps = fpsWin.reduce((a, b) => a + b, 0) / secs
      const avgKbps = (bpsWin.reduce((a, b) => a + b, 0) * 8) / 1000 / secs
      setStats((prev) => ({
        ...prev,
        fps: Math.round(avgFps),
        kbps: Math.round(avgKbps),
      }))
      framesRef.current = 0
      bytesRef.current = 0
      // 断流/冻屏自愈（2026-12-10 李总实报「连上后画面不刷新、帧率 0」）：状态还挂着
      // 「传输中」但连续收不到新帧 —— 先让被控端重发 start 重建推流，8 秒仍无帧就整条
      // 重连（票据模式可自动，连接码模式只能提示重新输码）。
      if (phaseRef.current === 'streaming') {
        const silent = Date.now() - lastFrameAtRef.current
        if (linkRef.current === 'relay' && silent > 4000) sendStartRef.current(true)
        if (silent > 8000) {
          if (connectModeRef.current === 'pair') {
            setMessage('画面停住了：请重新输入对方屏幕上的连接码')
          } else if (!reconnectTimerRef.current) {
            setMessage('画面停住了，正在自动重连…')
            reconnectTimerRef.current = window.setTimeout(() => {
              reconnectTimerRef.current = 0
              void connectRef.current()
            }, 120)
          }
        }
      }
      // 断线自愈兜底（2026-12-10 李总实报「对面刷新不动」的余波）：票据模式下只要不是
      // 手动断开，通道真的死了就自己重连——别把用户停在一个再也不动的「连接异常」上。
      // 被控端重启属于「通道还活着、对面不在」，那条走服务端等待队列，不在这里重连。
      if (manualCloseRef.current || connectModeRef.current !== 'ticket') return
      if (phaseRef.current === 'idle' || phaseRef.current === 'connecting') return
      const cur = wsRef.current
      const wsAlive =
        Boolean(cur) &&
        (cur!.readyState === WebSocket.OPEN || cur!.readyState === WebSocket.CONNECTING)
      if (wsAlive) {
        // 通道活着但一直等不到被控端：12 秒还没画面就换一条新票据重挂一次
        // （服务端等待队列万一没把我们挂回去，这条腿兜住，最多 12 秒一次，不刷屏）。
        if (
          phaseRef.current === 'waiting' &&
          Date.now() - lastFrameAtRef.current > 12000 &&
          Date.now() - lastAttemptAtRef.current > 12000
        ) {
          lastAttemptAtRef.current = Date.now()
          retryCountRef.current += 1
          void connectRef.current(targetDeviceIdRef.current || undefined)
        }
        return
      }
      if (retryCountRef.current >= 15) {
        if (phaseRef.current !== 'error') {
          setPhase('error')
          setMessage('连接中断，自动重连多次没成功，请点「重试」再试一次')
        }
        return
      }
      if (Date.now() - lastAttemptAtRef.current < 4000) return
      lastAttemptAtRef.current = Date.now()
      retryCountRef.current += 1
      setPhase('waiting')
      setMessage('连接中断，正在自动重连…')
      void connectRef.current(targetDeviceIdRef.current || undefined)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const teardown = React.useCallback(() => {
    // 主动拆连接：置位后 onclose 不再触发自动重连（connect/openViewer 内部会重置回 false）
    manualCloseRef.current = true
    if (pingTimerRef.current) {
      window.clearInterval(pingTimerRef.current)
      pingTimerRef.current = 0
    }
    setLatency(null)
    setTransfer(null)
    downloadRef.current = null
    fpsWindowRef.current = []
    bytesWindowRef.current = []
    framesRef.current = 0
    bytesRef.current = 0
    const audio = audioCtxRef.current
    audioCtxRef.current = null
    audioCursorRef.current = 0
    if (audio) void audio.close().catch(() => undefined)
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
    lastFrameAtRef.current = Date.now()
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
        lastFrameAtRef.current = Date.now()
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
    const nonce = crypto.randomUUID()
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
    const q = qualityRef.current
    ws.send(
      JSON.stringify({
        type: 'start',
        codec: 'h264',
        bitrateMbps: q.bitrateMbps,
        fps: q.fps,
        // 0 = 原画不缩放；其余按宽度等比缩
        width: q.width,
        monitor: monitorRef.current,
        // 被控端据此选封装：avcc 出裸 NAL+9 字节头，fmp4 出 moof+mdat 分片
        transport: transportRef.current,
      }),
    )
  }, [])

  React.useEffect(() => {
    sendStartRef.current = sendStart
  }, [sendStart])

  /** 播放一包系统声音：被控端已降到 24kHz 单声道 s16le，按游标顺序排进 AudioContext。 */
  const playAudioChunk = React.useCallback((b64: string) => {
    if (!audioOnRef.current) return
    let ctx = audioCtxRef.current
    if (!ctx) {
      ctx = new AudioContext({ sampleRate: 24000 })
      audioCtxRef.current = ctx
      audioCursorRef.current = 0
    }
    if (ctx.state === 'suspended') void ctx.resume()
    const bytes = base64ToBytes(b64)
    const count = Math.floor(bytes.length / 2)
    if (count <= 0) return
    const buffer = ctx.createBuffer(1, count, 24000)
    const out = buffer.getChannelData(0)
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
    for (let i = 0; i < count; i += 1) out[i] = view.getInt16(i * 2, true) / 32768
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.connect(ctx.destination)
    const now = ctx.currentTime
    // 正常按游标续播；落后太多（切后台回来）或积压超过 0.9 秒就跳回近实时
    let at = audioCursorRef.current
    if (at < now + 0.02 || at > now + 0.9) at = now + 0.06
    source.start(at)
    audioCursorRef.current = at + buffer.duration
  }, [])

  const handleControl = React.useCallback(
    (msg: Record<string, unknown>) => {
      const kind = String(msg.type ?? '')
      if (kind === 'ready') {
        // 新一轮推流开始：重置冻屏看门狗的基准，避免 start 还没出帧就被判定断流
        lastFrameAtRef.current = Date.now()
        retryCountRef.current = 0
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
        // 被控端重启/断网：通道还活着就等它自己回来（服务端会把我们转回等待队列，
        // 新连接一上线自动挂回）；真掉线由下方每秒巡检兜底重连。
        setMessage('被控端已离线，正在等它重新上线…画面恢复前不用手动操作')
        setPhase('waiting')
        return
      }
      if (kind === 'pong') {
        const t = Number(msg.t ?? 0)
        if (t > 0) setLatency(Math.max(0, Math.round(performance.now() - t)))
        return
      }
      if (kind === 'monitors') {
        const list = Array.isArray(msg.list) ? (msg.list as MonitorInfo[]) : []
        setMonitors(list)
        return
      }
      if (kind === 'clipboard') {
        const text = String(msg.text ?? '')
        if (text) {
          void navigator.clipboard?.writeText(text).catch(() => {
            setMessage('浏览器不允许写剪贴板，内容已收到但没写进本机')
          })
        }
        return
      }
      if (kind === 'clipboard_ack') {
        if (!msg.ok) setMessage('被控电脑拒绝了剪贴板写入')
        return
      }
      if (kind === 'audio') {
        playAudioChunk(String(msg.data ?? ''))
        return
      }
      if (kind === 'audio_error') {
        setAudioOn(false)
        audioOnRef.current = false
        setMessage(String(msg.message ?? '被控端声音不可用'))
        return
      }
      if (kind === 'term_output' || kind === 'term_error') {
        const failed = kind === 'term_error' || !Boolean(msg.ok)
        const body =
          kind === 'term_error' || !Boolean(msg.ok)
            ? String(msg.message ?? '命令没能执行')
            : [String(msg.stdout ?? ''), String(msg.stderr ?? '')]
                .filter((s) => s.trim())
                .join('\n')
                .trim() || '（没有输出）'
        const tail =
          kind === 'term_output' && Boolean(msg.ok)
            ? `\n[退出码 ${Number(msg.code ?? 0)} · ${Number(msg.ms ?? 0)}ms]`
            : ''
        setTermLines((prev) => [
          ...prev.slice(-200),
          {
            id: termSeqRef.current++,
            kind: failed ? ('err' as const) : ('out' as const),
            text: body + tail,
          },
        ])
        return
      }
      if (kind === 'file_begin') {
        const id = String(msg.id ?? '')
        const name = String(msg.name ?? '下载文件')
        const size = Number(msg.size ?? 0)
        downloadRef.current = { id, name, size, received: 0, parts: [] }
        setTransfer({ name, pct: 0, note: `正在接收 ${(size / 1024 / 1024).toFixed(1)}MB…` })
        return
      }
      if (kind === 'file_chunk') {
        const cur = downloadRef.current
        if (!cur) return
        const chunk = base64ToBytes(String(msg.data ?? ''))
        cur.parts.push(chunk)
        cur.received += chunk.length
        const pct = cur.size > 0 ? Math.min(100, Math.round((cur.received / cur.size) * 100)) : 0
        setTransfer({ name: cur.name, pct, note: '正在从电脑取回…' })
        return
      }
      if (kind === 'file_end') {
        const cur = downloadRef.current
        downloadRef.current = null
        if (!cur) return
        const blob = new Blob(cur.parts as BlobPart[], { type: 'application/octet-stream' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = cur.name
        a.click()
        URL.revokeObjectURL(url)
        setTransfer({ name: cur.name, pct: 100, note: '已保存到浏览器下载目录' })
        window.setTimeout(() => setTransfer(null), 4000)
        return
      }
      if (kind === 'file_ack') {
        const saved = String(msg.path ?? '')
        setTransfer({
          name: saved.split(/[\\/]/).pop() || '文件',
          pct: 100,
          note: `已存到电脑：${saved}`,
        })
        window.setTimeout(() => setTransfer(null), 5000)
        return
      }
      if (kind === 'file_error') {
        setTransfer(null)
        setMessage(String(msg.message ?? '文件传输失败'))
        return
      }
      if (kind === 'error') {
        setMessage(String(msg.message ?? '被控端报错'))
      }
    },
    [onFrame, playAudioChunk, sendStart, setupMse, setLinkState, startP2P],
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

  // 控制端通用开流：拿到 URL 就建 WS（票据连与连接码连共用同一套收发）
  const openViewer = React.useCallback(
    (url: string, failHint: string) => {
      // 新连接建立：解除手动标记，允许断线自愈接管
      manualCloseRef.current = false
      const ws = new WebSocket(url)
      ws.binaryType = 'arraybuffer'
      wsRef.current = ws
      ws.onopen = () => {
        setPhase('waiting')
        startSentAt.current = 0
        // 等待画面从这里重新计时：断线巡检别把「刚连上还没出帧」当成等太久
        lastFrameAtRef.current = Date.now()
        sendStart()
        // 连上就问显示器列表，并每 2 秒 ping 一次算往返延迟
        ws.send(JSON.stringify({ type: 'monitors_get' }))
        if (pingTimerRef.current) window.clearInterval(pingTimerRef.current)
        pingTimerRef.current = window.setInterval(() => {
          const cur = wsRef.current
          if (cur && cur.readyState === WebSocket.OPEN) {
            cur.send(JSON.stringify({ type: 'ping', t: performance.now() }))
          }
        }, 2000)
        setLatency(null)
      }
      ws.onmessage = onMessage
      ws.onerror = () => {
        setMessage(failHint)
      }
      ws.onclose = (e) => {
        if (phaseRef.current === 'idle') return
        // P2P 已接管时中继断开不算故障：视频/输入都走 DataChannel，中继只
        // 剩延迟统计。别把正常画面报成「连接已关闭」（2026-12-09 真机实报：
        // 画面在播、UI 却挂着连接异常）。
        if (linkRef.current === 'p2p') return
        // 手动断开（点「断开」）不重连；票据模式断线自动重连 —— Cloudflare 会偶发
        // 502/断流，让用户对着「连接异常」手动点重连本身就不合理。
        if (manualCloseRef.current) return
        if (connectModeRef.current === 'ticket' && !reconnectTimerRef.current) {
          setPhase('waiting')
          setMessage('连接中断，正在自动重连…')
          reconnectTimerRef.current = window.setTimeout(() => {
            reconnectTimerRef.current = 0
            void connectRef.current()
          }, 1500)
          return
        }
        setPhase('error')
        setMessage((prev) => prev || `连接已关闭（${e.code}）`)
      }
    },
    [onMessage, sendStart],
  )

  const connect = React.useCallback(
    async (targetDeviceId?: string) => {
      connectModeRef.current = 'ticket'
      if (targetDeviceId) targetDeviceIdRef.current = targetDeviceId
      teardown()
      // teardown 会把「手动断开」标记置位（用于压住旧 socket 的 onclose），
      // 这次是自动/主动重连，取票据失败时也要让下方巡检能继续接手重试。
      manualCloseRef.current = false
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
        openViewer(
          `${wsBaseUrl()}/ws/remote?role=viewer&token=${encodeURIComponent(res.data.wsToken)}${pick}`,
          '连接出错，检查网络或登录态',
        )
      } catch (e) {
        setPhase('error')
        setMessage(friendlyError(e) || '连接失败')
      }
    },
    [openViewer, teardown],
  )

  React.useEffect(() => {
    connectRef.current = connect
  }, [connect])

  // 免密协助：不登录也能连 —— 用对方屏幕上那组 8 位连接码换通道
  const connectWithCode = React.useCallback(
    (raw: string) => {
      connectModeRef.current = 'pair'
      const code = raw.trim().toUpperCase()
      if (!/^[A-Z0-9]{6,10}$/.test(code)) {
        setPhase('error')
        setMessage('连接码格式不对，应为 6 到 10 位字母或数字')
        return
      }
      teardown()
      setPhase('connecting')
      setMessage('')
      openViewer(
        `${wsBaseUrl()}/ws/remote?role=viewer&pair=${encodeURIComponent(code)}`,
        '连接码无效或已过期，请重新读取对方屏幕上的码',
      )
    },
    [openViewer, teardown],
  )

  const disconnect = React.useCallback(() => {
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'stop' }))
    }
    targetDeviceIdRef.current = ''
    retryCountRef.current = 0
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

  const sendJson = React.useCallback((payload: unknown) => {
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload))
  }, [])

  const applyQuality = React.useCallback(
    (key: QualityKey) => {
      const preset = QUALITY_PRESETS[key as Exclude<QualityKey, 'custom'>]
      if (!preset) return
      qualityRef.current = {
        fps: preset.fps,
        bitrateMbps: preset.bitrateMbps,
        width: preset.width,
      }
      setQuality(key)
      // 档位变了必须重建管线：force=true 跳过 1.5 秒去重
      sendStart(true)
    },
    [sendStart],
  )

  const applyMonitor = React.useCallback(
    (index: number) => {
      monitorRef.current = index
      setMonitor(index)
      sendStart(true)
    },
    [sendStart],
  )

  // 小窗开关：优先系统级画中画（切到别的应用仍置顶可见），不支持则退回页面内小窗
  const toggleMini = React.useCallback(async () => {
    if (miniOn) {
      const win = pipWinRef.current
      pipWinRef.current = null
      pipCanvasRef.current = null
      if (win) {
        try {
          win.close()
        } catch {
          // 系统已关，忽略
        }
      }
      setPipOn(false)
      setMiniOn(false)
      return
    }
    const dpip = (
      window as {
        documentPictureInPicture?: {
          requestWindow?: (o: { width: number; height: number }) => Promise<Window>
        }
      }
    ).documentPictureInPicture
    if (dpip?.requestWindow) {
      try {
        const win = await dpip.requestWindow({ width: 480, height: 320 })
        win.document.body.style.cssText = 'margin:0;background:#000;overflow:hidden'
        win.document.title = 'IHUI 远程小窗'
        const cv = win.document.createElement('canvas')
        cv.width = 960
        cv.height = 540
        cv.style.cssText =
          'display:block;width:100%;height:100%;object-fit:contain;cursor:crosshair'
        cv.addEventListener('pointerdown', (e) => {
          const r = cv.getBoundingClientRect()
          sendInput({
            type: 'mouse_move',
            x: (e.clientX - r.left) / Math.max(1, r.width),
            y: (e.clientY - r.top) / Math.max(1, r.height),
          })
          sendInput({ type: 'mouse_button', button: 'left', down: true })
        })
        cv.addEventListener('pointerup', () =>
          sendInput({ type: 'mouse_button', button: 'left', down: false }),
        )
        cv.addEventListener('pointermove', (e) => {
          if (e.buttons === 0) return
          const r = cv.getBoundingClientRect()
          sendInput({
            type: 'mouse_move',
            x: (e.clientX - r.left) / Math.max(1, r.width),
            y: (e.clientY - r.top) / Math.max(1, r.height),
          })
        })
        win.document.body.appendChild(cv)
        win.addEventListener('pagehide', () => {
          pipWinRef.current = null
          pipCanvasRef.current = null
          setPipOn(false)
          setMiniOn(false)
        })
        pipWinRef.current = win
        pipCanvasRef.current = cv
        setPipOn(true)
        setMiniOn(true)
        return
      } catch {
        // 用户拒绝或浏览器没放开：退回页面内小窗
      }
    }
    setMiniOn(true)
  }, [miniOn, sendInput])

  // 小窗镜像：每帧把主画面（WebCodecs 的 canvas 或 MSE 的 video）画进小窗
  React.useEffect(() => {
    if (!miniOn) return
    let raf = 0
    const tick = () => {
      const mc = pipCanvasRef.current ?? miniRef.current
      const ctx = mc ? mc.getContext('2d') : null
      if (mc && ctx) {
        const src = canvasRef.current
        const video = videoRef.current
        if (src && src.width > 0) ctx.drawImage(src, 0, 0, mc.width, mc.height)
        else if (video && video.videoWidth > 0) ctx.drawImage(video, 0, 0, mc.width, mc.height)
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [miniOn])

  // 手柄映射：左摇杆控光标，A/B/X 对应左/右/中键，LB/RB 滚轮，Start 退格，十字键方向键
  React.useEffect(() => {
    if (!padOn) return
    let raf = 0
    const prev: boolean[] = []
    const cur = { x: 0.5, y: 0.5 }
    const DEAD = 0.18
    const tick = () => {
      const all =
        typeof navigator.getGamepads === 'function' ? Array.from(navigator.getGamepads()) : []
      const gp = all.find((p): p is Gamepad => !!p && p.connected)
      if (!gp) {
        setPadInfo('没检测到手柄：先按一下手柄任意键唤醒，再检查 USB / 蓝牙连接')
      } else {
        setPadInfo(`已连接 ${gp.id.slice(0, 28)}`)
        const ax = gp.axes[0] ?? 0
        const ay = gp.axes[1] ?? 0
        const nx = Math.abs(ax) > DEAD ? ax : 0
        const ny = Math.abs(ay) > DEAD ? ay : 0
        if (nx !== 0 || ny !== 0) {
          cur.x = Math.min(1, Math.max(0, cur.x + nx * 0.014))
          cur.y = Math.min(1, Math.max(0, cur.y + ny * 0.014))
          sendInput({ type: 'mouse_move', x: cur.x, y: cur.y })
        }
        const edge = (i: number, pressed: boolean) => {
          // 首次采样把"当前状态"当作基线：没按下的键不该在开启瞬间补发一次 down=false
          const before = prev[i] ?? false
          prev[i] = pressed
          return before !== pressed
        }
        const btn = (i: number) => gp.buttons[i] ?? null
        const b0 = btn(0)
        if (b0 && edge(0, b0.pressed))
          sendInput({ type: 'mouse_button', button: 'left', down: b0.pressed })
        const b1 = btn(1)
        if (b1 && edge(1, b1.pressed))
          sendInput({ type: 'mouse_button', button: 'right', down: b1.pressed })
        const b2 = btn(2)
        if (b2 && edge(2, b2.pressed))
          sendInput({ type: 'mouse_button', button: 'middle', down: b2.pressed })
        const b4 = btn(4)
        if (b4 && edge(4, b4.pressed))
          sendInput({ type: 'mouse_wheel', delta: b4.pressed ? 1 : -1 })
        const b5 = btn(5)
        if (b5 && edge(5, b5.pressed))
          sendInput({ type: 'mouse_wheel', delta: b5.pressed ? -1 : 1 })
        const b9 = btn(9)
        if (b9 && edge(9, b9.pressed)) sendInput({ type: 'key', code: 'Escape', down: b9.pressed })
        const dpad: Array<[number, string]> = [
          [12, 'ArrowUp'],
          [13, 'ArrowDown'],
          [14, 'ArrowLeft'],
          [15, 'ArrowRight'],
        ]
        for (const [i, code] of dpad) {
          const b = btn(i)
          if (b && edge(i, b.pressed)) sendInput({ type: 'key', code, down: b.pressed })
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    const onConn = () => setPadInfo('手柄已连接，可以直接用了')
    window.addEventListener('gamepadconnected', onConn)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('gamepadconnected', onConn)
    }
  }, [padOn, sendInput])

  const toggleAudio = React.useCallback(() => {
    const next = !audioOn
    setAudioOn(next)
    audioOnRef.current = next
    sendJson({ type: next ? 'audio_start' : 'audio_stop' })
    if (next) {
      // 必须在用户手势里建/恢复 AudioContext，否则浏览器会挂起播放
      const ctx = audioCtxRef.current
      if (!ctx) {
        audioCtxRef.current = new AudioContext({ sampleRate: 24000 })
      } else if (ctx.state === 'suspended') {
        void ctx.resume()
      }
      setMessage('声音已打开：可以听到被控电脑的系统声音')
    } else {
      setMessage('')
    }
  }, [audioOn, sendJson])

  const toggleClipboard = React.useCallback(() => {
    const next = !clipboardOn
    setClipboardOn(next)
    sendJson({ type: 'clipboard_watch', on: next })
    setMessage(next ? '剪贴板同步已开启：电脑复制的内容会同步到本机' : '')
  }, [clipboardOn, sendJson])

  // 远程终端：命令先乐观上屏，被控端执行完再把输出追加进来
  const runTerm = React.useCallback(() => {
    const command = termInput.trim()
    if (!command) return
    setTermLines((prev) => [
      ...prev.slice(-200),
      { id: termSeqRef.current++, kind: 'cmd', text: command },
    ])
    setTermInput('')
    sendJson({ type: 'term_run', command })
  }, [termInput, sendJson])

  const pushClipboard = React.useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (!text) {
        setMessage('本机剪贴板是空的')
        return
      }
      sendJson({ type: 'clipboard_set', text })
      setMessage('已把本机剪贴板内容粘贴到电脑')
    } catch {
      setMessage('浏览器不允许读取剪贴板，请在远端键盘面板里手动输入')
    }
  }, [sendJson])

  const uploadFile = React.useCallback(
    async (file: File) => {
      if (file.size <= 0) return
      if (file.size > 200 * 1024 * 1024) {
        setMessage('文件超过 200MB 上限')
        return
      }
      const id = window.crypto?.randomUUID?.() ?? String(Date.now())
      setTransfer({ name: file.name, pct: 0, note: '正在传到电脑…' })
      sendJson({ type: 'file_begin', id, name: file.name, size: file.size })
      const buffer = new Uint8Array(await file.arrayBuffer())
      const chunk = 128 * 1024
      for (let off = 0; off < buffer.length; off += chunk) {
        sendJson({ type: 'file_chunk', id, data: bytesToBase64(buffer.subarray(off, off + chunk)) })
        setTransfer({
          name: file.name,
          pct: Math.min(99, Math.round(((off + chunk) / buffer.length) * 100)),
          note: '正在传到电脑…',
        })
        // 让出主线程，否则连续 base64 会让画面卡住
        await new Promise((resolve) => window.setTimeout(resolve, 8))
      }
      sendJson({ type: 'file_end', id })
    },
    [sendJson],
  )

  const downloadFile = React.useCallback(() => {
    const path = downloadPath.trim()
    if (!path) {
      setMessage('请输入被控电脑上的文件绝对路径')
      return
    }
    sendJson({ type: 'file_get', id: window.crypto?.randomUUID?.() ?? String(Date.now()), path })
    setTransfer({ name: path.split(/[\\/]/).pop() || '下载中', pct: 0, note: '正在从电脑取回…' })
  }, [downloadPath, sendJson])

  // 手机/平板没有鼠标指针，手指动作必须翻译成鼠标事件才能操作被控电脑。
  // 手势与 UU 远程（网易）通行手感对齐：
  //   单指轻点 = 左键单击              单指拖动 = 移动光标（点按打哪指哪 / 触控板推光标）
  //   双指轻点 = 右键单击              双指上下滑 = 滚轮
  //   双指捏合张开 = 画面放大缩小      放大后双指拖动 = 平移画面
  //   长按 = 按住左键不放（拖拽文件/框选），抬手才松开
  //   三指轻点 = 唤起/收起软键盘
  const [touchMode, setTouchMode] = React.useState<'direct' | 'trackpad' | 'vpointer'>('direct')
  const touchModeRef = React.useRef<'direct' | 'trackpad' | 'vpointer'>('direct')
  // 桌面指针「虚拟鼠标」模式：用事件增量推光标（对齐 UU 触控板语义），
  // 而不是把指针位置当绝对落点（那样等于「鼠标指针」模式，一滑就跳）。
  const lastMouseRef = React.useRef<{ x: number; y: number } | null>(null)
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
      // 视口点 (clientX, clientY) 反解回旋转空间 (cx=clientY, cy=视口宽-clientX)。
      // 2026-12-09 修正：不再假设"画面填满整个旋转容器"——按渲染元素的真实
      // 屏幕矩形反解回本地矩形（本地 left = 屏幕 top，本地 top = 视口宽-屏幕右边界），
      // 再在该矩形内 contain。原来用 100vh/100vw 假设，真机上有工具栏/留白就整体偏。
      if (cssRotateRef.current) {
        const W = window.innerWidth
        const cx = clientY
        const cy = W - clientX
        const canvasR = canvasRef.current
        const videoR = videoRef.current
        const onVideoR = transportRef.current === 'fmp4' && Boolean(videoR)
        const vwR = onVideoR && videoR ? videoR.videoWidth : (canvasR?.width ?? 0)
        const vhR = onVideoR && videoR ? videoR.videoHeight : (canvasR?.height ?? 0)
        const nodeR: HTMLElement | null = (onVideoR ? videoR : canvasR) ?? surface
        const rR = nodeR ? nodeR.getBoundingClientRect() : null
        let oxR = 0
        let oyR = 0
        let dwR = window.innerHeight
        let dhR = W
        if (rR && rR.width > 0 && rR.height > 0) {
          oxR = rR.top
          oyR = W - (rR.left + rR.width)
          dwR = rR.height
          dhR = rR.width
        }
        if (vwR && vhR && dwR > 0 && dhR > 0) {
          const fitR = Math.min(dwR / vwR, dhR / vhR)
          const dwFit = vwR * fitR
          const dhFit = vhR * fitR
          oxR += (dwR - dwFit) / 2
          oyR += (dhR - dhFit) / 2
          dwR = dwFit
          dhR = dhFit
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
      // 2026-12-09 修正：不再假设"画面填满整个旋转容器"——按渲染元素的真实
      // 屏幕矩形反解回本地矩形（本地 left = 屏幕 top，本地 top = 视口宽-屏幕右边界），
      // 再在该矩形内 contain。原来用 100vh/100vw 假设，真机上有工具栏/留白就整体偏。
      if (cssRotateRef.current) {
        const W = window.innerWidth
        const canvasR2 = canvasRef.current
        const videoR2 = videoRef.current
        const onVideoR2 = transportRef.current === 'fmp4' && Boolean(videoR2)
        const vwR2 = onVideoR2 && videoR2 ? videoR2.videoWidth : (canvasR2?.width ?? 0)
        const vhR2 = onVideoR2 && videoR2 ? videoR2.videoHeight : (canvasR2?.height ?? 0)
        const nodeR2: HTMLElement | null = (onVideoR2 ? videoR2 : canvasR2) ?? surface
        const r2 = nodeR2 ? nodeR2.getBoundingClientRect() : null
        let left2 = 0
        let top2 = 0
        let w2 = window.innerHeight
        let h2 = W
        if (r2 && r2.width > 0 && r2.height > 0) {
          left2 = r2.top
          top2 = W - (r2.left + r2.width)
          w2 = r2.height
          h2 = r2.width
        }
        if (vwR2 && vhR2 && w2 > 0 && h2 > 0) {
          const fitR2 = Math.min(w2 / vwR2, h2 / vhR2)
          const dwR2 = vwR2 * fitR2
          const dhR2 = vhR2 * fitR2
          left2 += (w2 - dwR2) / 2
          top2 += (h2 - dhR2) / 2
          w2 = dwR2
          h2 = dhR2
        }
        const cxr = left2 + x * w2
        const cyr = top2 + y * h2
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
        // 虚拟鼠标：手指位移折算成相对移动，光标停在原地不跟手，适合小屏精点。
        // 1:1 映射（手指滑过画面宽度的一半 = 光标走完屏幕一半）—— 之前乘 1.8 再叠加
        // Windows 鼠标加速，实测 Y 轴只走应走路程的 1/4，手感完全不对（2026-12-10 李总实报）。
        const rect = surface.getBoundingClientRect()
        const rx = dx / Math.max(1, rect.width)
        const ry = dy / Math.max(1, rect.height)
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
  // 远程开机：记住曾经在线过的设备（含 MAC），关机后仍能从这里发唤醒包
  const [knownDevices, setKnownDevices] = React.useState<KnownDevice[]>([])
  const [wakeMsg, setWakeMsg] = React.useState('')
  const [wakingId, setWakingId] = React.useState('')
  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(WOL_CACHE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as KnownDevice[]
      if (Array.isArray(parsed)) {
        setKnownDevices(parsed.filter((k) => k && k.deviceId && typeof k.mac === 'string' && k.mac))
      }
    } catch {
      // 缓存坏了就当没有
    }
  }, [])
  React.useEffect(() => {
    try {
      window.localStorage.setItem(WOL_CACHE_KEY, JSON.stringify(knownDevices.slice(0, 20)))
    } catch {
      // 隐私模式写不进 localStorage 也不影响在线功能
    }
  }, [knownDevices])
  React.useEffect(() => {
    let alive = true
    const pull = async () => {
      try {
        const res = await fetchApi<OnlineDevice[]>('/remote/devices')
        if (!alive) return
        if (res.success) {
          const list = Array.isArray(res.data) ? res.data : []
          setDevices(list)
          // 在线设备的 MAC/广播顺手记进缓存：等它关机，开机按钮才有据可依
          if (list.some((d) => d.mac)) {
            setKnownDevices((prev) => {
              const map = new Map(prev.map((k) => [k.deviceId, k]))
              for (const d of list) {
                if (d.mac) {
                  map.set(d.deviceId, {
                    deviceId: d.deviceId,
                    name: d.name,
                    mac: d.mac,
                    broadcast: d.broadcast || '255.255.255.255',
                    lastSeen: Date.now(),
                  })
                }
              }
              return [...map.values()].sort((a, b) => b.lastSeen - a.lastSeen)
            })
          }
        }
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

  // 2026-12-09（真机 K90 Max 横屏实拍）：手机/PC 两套 UI 之前按视口宽度断点切换，
  // 手机一转横屏（853×347）就跨过 md(768)，PC 顶栏工具条 + 底栏全冒出来、APP 外壳
  // 一起叠上来，画面被两排大按钮挤扁。手机横屏本质仍是触屏设备，判据必须看输入类型：
  // 粗指针（触屏）→ 手机 UI（全屏画面 + 悬浮球），细指针（鼠标）→ PC UI（顶栏/底栏）。
  const isPhoneUi = useIsCoarsePointer()

  // 远程开机：缓存里记过 MAC、当前又不在线 = 已关机且可唤醒
  const offlineKnown = React.useMemo(
    () => knownDevices.filter((k) => !devices.some((d) => d.deviceId === k.deviceId)).slice(0, 6),
    [knownDevices, devices],
  )
  const wakeDevice = React.useCallback(async (k: KnownDevice) => {
    setWakingId(k.deviceId)
    setWakeMsg(`正在让同网段的在线设备代发唤醒包给「${k.name}」…`)
    try {
      const res = await fetchApi<{ via: string | null; mac: string | null; online: boolean }>(
        '/remote/wake',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId: k.deviceId }),
        },
      )
      if (res.success) {
        if (res.data?.online) {
          setWakeMsg(`「${k.name}」已经在线了，直接点它连接就行`)
        } else {
          setWakeMsg(
            `已通过「${res.data?.via ?? '同网段设备'}」广播唤醒包（${k.mac}）：目标电脑通常 30-60 秒内开机上线，列表会自动刷新`,
          )
        }
      } else {
        setWakeMsg(
          res.error ? friendlyError(res.error) : '唤醒失败：先打开同网段的另一台电脑并登录被控端',
        )
      }
    } catch (e) {
      setWakeMsg(`唤醒请求没发出去：${friendlyError(e)}`)
    } finally {
      setWakingId('')
    }
  }, [])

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

  // 自动横屏（2026-12-09 李总实报）：竖屏手机连横屏电脑时，进画面就把控制台
  // 顺时针转 90° 铺满整屏，不用再手动点"横屏"。只自动转一次；用户手动切回
  // 竖屏后不再强转，避免"想竖着看却被按回横屏"。断开重连会重新判定。
  // 判据不用 stats：stats 的 width/height 只在 WebCodecs/canvas 路径更新，
  // 手机走 MSE（video）永远是 0，拿它判断等于永不触发（本次实测踩到）。
  // 直接用 video 的真实解码尺寸 videoWidth/videoHeight。
  const autoLandscapeRef = React.useRef(false)
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    if (phase !== 'streaming' && phase !== 'waiting') {
      autoLandscapeRef.current = false
      return
    }
    // 永久强制横屏（2026-12-09 李总定档）：
    //  · 进远控会话（waiting 连接中 / streaming 出画面）即锁 90° 铺满；
    //  · 不再等 video 首帧尺寸——MSE 首帧要 1-3s 才就绪，等它会先露一段竖屏黑边，
    //    真机上表现就是"根本没强制横屏"（2026-12-09 生产版实拍）；
    //  · 系统真横屏（用户把手机横过来）时撤掉 90°，避免双重旋转；
    //  · 转回竖屏自动恢复 90°，怎么拿手机都是横屏画面。
    // 不用 stats（MSE 路径 width/height 恒 0），也不再依赖 video 尺寸。
    const syncOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth
      if (!portrait) {
        autoLandscapeRef.current = false
        if (cssRotateRef.current) setCssRotate(false)
        return
      }
      if (autoLandscapeRef.current) return
      autoLandscapeRef.current = true
      setCssRotate(true)
    }
    syncOrientation()
    // 600ms 轮询兜住"视频头两帧尺寸还没就绪"；15s 后停轮询，
    // 但 resize/orientationchange 监听保留，用户后来怎么转手机都能随时纠正。
    const timer = window.setInterval(syncOrientation, 600)
    const stop = window.setTimeout(() => window.clearInterval(timer), 15000)
    window.addEventListener('resize', syncOrientation)
    window.addEventListener('orientationchange', syncOrientation)
    return () => {
      window.clearInterval(timer)
      window.clearTimeout(stop)
      window.removeEventListener('resize', syncOrientation)
      window.removeEventListener('orientationchange', syncOrientation)
    }
  }, [phase])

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
            ? isPhoneUi
              ? 'hidden'
              : 'absolute inset-x-0 top-0 z-20 flex-nowrap gap-2 bg-black/60 px-3 py-2'
            : 'relative')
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
        {/* 电脑端会话工具条：对齐 UU 远程 PC 顶栏按钮组，画质/文件/剪贴板/更多随手点 */}
        {immersive && phase === 'streaming' && (
          <div className={(isPhoneUi ? 'hidden' : 'flex') + ' items-center gap-1'}>
            <button
              type="button"
              onClick={() => setSessionMenu(sessionMenu === 'quality' ? '' : 'quality')}
              aria-label="画质"
              aria-expanded={sessionMenu === 'quality'}
              className="font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border border-white/30 px-2.5 text-body text-white hover:bg-white/10"
            >
              <SlidersHorizontal className="h-4 w-4" />
              画质
            </button>
            <button
              type="button"
              onClick={() => setSessionMenu(sessionMenu === 'files' ? '' : 'files')}
              aria-label="文件传输"
              aria-expanded={sessionMenu === 'files'}
              className="font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border border-white/30 px-2.5 text-body text-white hover:bg-white/10"
            >
              <FolderUp className="h-4 w-4" />
              文件
            </button>
            <button
              type="button"
              onClick={toggleClipboard}
              aria-label={clipboardOn ? '关闭剪贴板同步' : '开启剪贴板同步'}
              aria-pressed={clipboardOn}
              className={
                'font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-body hover:bg-white/10 ' +
                (clipboardOn ? 'border-white bg-white/20 text-white' : 'border-white/30 text-white')
              }
            >
              <Clipboard className="h-4 w-4" />
              剪贴板
            </button>
            <button
              type="button"
              onClick={toggleAudio}
              aria-label={audioOn ? '关闭声音' : '开启声音'}
              aria-pressed={audioOn}
              className={
                'font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-body hover:bg-white/10 ' +
                (audioOn ? 'border-white bg-white/20 text-white' : 'border-white/30 text-white')
              }
            >
              {audioOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              声音
            </button>
            <button
              type="button"
              onClick={() => setTermOpen((v) => !v)}
              aria-label={termOpen ? '关闭远程终端' : '打开远程终端'}
              aria-pressed={termOpen}
              className={
                'font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-body hover:bg-white/10 ' +
                (termOpen ? 'border-white bg-white/20 text-white' : 'border-white/30 text-white')
              }
            >
              <SquareTerminal className="h-4 w-4" />
              终端
            </button>
            <button
              type="button"
              onClick={() => {
                void toggleMini()
              }}
              aria-label={miniOn ? '退出小窗模式' : '进入小窗模式'}
              aria-pressed={miniOn}
              className={
                'font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-body hover:bg-white/10 ' +
                (miniOn ? 'border-white bg-white/20 text-white' : 'border-white/30 text-white')
              }
            >
              <PictureInPicture2 className="h-4 w-4" />
              小窗
            </button>
            <button
              type="button"
              onClick={() => setPadPanel((v) => !v)}
              aria-label="游戏手柄与键位"
              aria-pressed={padPanel}
              className={
                'font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-body hover:bg-white/10 ' +
                (padPanel ? 'border-white bg-white/20 text-white' : 'border-white/30 text-white')
              }
            >
              <Gamepad2 className="h-4 w-4" />
              手柄
            </button>
            <button
              type="button"
              onClick={() => setSessionMenu(sessionMenu === 'more' ? '' : 'more')}
              aria-label="更多"
              aria-expanded={sessionMenu === 'more'}
              className="font-[weight:inherit] inline-flex h-9 items-center gap-1.5 rounded-md border border-white/30 px-2.5 text-body text-white hover:bg-white/10"
            >
              <MoreHorizontal className="h-4 w-4" />
              更多
            </button>
          </div>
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
            {latency !== null ? ` · 延迟 ${latency}ms` : ''}
            {' · '}
            {link === 'p2p' ? 'P2P 直连' : '中继'}
          </span>
        )}
        {/* 远程终端：对齐 UU 远程的终端窗口，固定右下角，命令在被控电脑上执行 */}
        {termOpen && immersive && phase === 'streaming' && (
          <div className="absolute bottom-3 right-3 z-40 flex h-[min(56vh,420px)] w-[min(92vw,560px)] flex-col overflow-hidden rounded-lg border border-white/20 bg-black/85 text-white shadow-xl backdrop-blur">
            <div className="flex items-center justify-between px-3 py-2">
              <span className="inline-flex items-center gap-1.5 text-body text-white/90">
                <SquareTerminal className="h-4 w-4" />
                远程终端
              </span>
              <button
                type="button"
                onClick={() => setTermOpen(false)}
                aria-label="关闭终端"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-white/70 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto bg-black/40 px-3 py-2 font-mono text-label leading-relaxed">
              {termLines.length === 0 ? (
                <p className="text-white/50">
                  在下面输入命令，回车就在被控电脑上执行。被控端需开启远程终端（环境变量
                  IHUI_REMOTE_ALLOW_TERMINAL=1）。
                </p>
              ) : (
                termLines.map((line) => (
                  <pre
                    key={line.id}
                    className={
                      'whitespace-pre-wrap break-words ' +
                      (line.kind === 'cmd'
                        ? 'text-white'
                        : line.kind === 'err'
                          ? 'text-red-400'
                          : 'text-white/80')
                    }
                  >
                    {line.kind === 'cmd' ? `$ ${line.text}` : line.text}
                  </pre>
                ))
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                runTerm()
              }}
              className="flex items-center gap-2 bg-black/50 px-3 py-2"
            >
              <input
                value={termInput}
                onChange={(e) => setTermInput(e.target.value)}
                placeholder="输入命令，回车执行"
                aria-label="远程命令"
                autoComplete="off"
                spellCheck={false}
                className="h-8 flex-1 rounded-md border border-white/25 bg-white/5 px-2 font-mono text-label text-white outline-none placeholder:text-white/40 focus:border-white/60"
              />
              <Button
                variant="outline"
                type="submit"
                disabled={!termInput.trim()}
                className="inline-flex items-center rounded-md border border-white/30 px-2.5 text-label text-white hover:bg-white/10 disabled:opacity-40"
                size="sm"
              >
                执行
              </Button>
            </form>
          </div>
        )}
        {/* 会话面板：画质档位 / 文件传输 / 更多设置，挂在顶栏下方 */}
        {sessionMenu && immersive && phase === 'streaming' && (
          <div className="absolute right-3 top-full z-30 mt-2 w-[min(92vw,440px)] rounded-lg border border-white/20 bg-black/80 p-3 text-white shadow-xl backdrop-blur">
            {sessionMenu === 'quality' && (
              <div className="flex flex-col gap-2">
                <span className="text-label text-white/70">
                  画质档位（换档会重启编码管线，画面闪一下）
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(QUALITY_PRESETS) as Exclude<QualityKey, 'custom'>[]).map((key) => {
                    const preset = QUALITY_PRESETS[key]
                    const active = quality === key
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => applyQuality(key)}
                        aria-pressed={active}
                        className={
                          'flex flex-col items-start gap-0.5 rounded-md border px-2.5 py-2 text-left text-body hover:bg-white/10 ' +
                          (active ? 'border-white bg-white/20' : 'border-white/25')
                        }
                      >
                        <span className="font-medium">{preset.label}</span>
                        <span className="text-label text-white/65">
                          {preset.fps} 帧 · {preset.bitrateMbps} Mbps
                        </span>
                        <span className="text-label text-white/50">{preset.hint}</span>
                      </button>
                    )
                  })}
                </div>
                <span className="text-label text-white/55">
                  当前{' '}
                  {QUALITY_PRESETS[quality as Exclude<QualityKey, 'custom'>]?.label ?? '自定义'}
                  {latency !== null ? ` · 延迟 ${latency}ms` : ''}
                </span>
              </div>
            )}

            {sessionMenu === 'files' && (
              <div className="flex flex-col gap-2">
                <span className="text-label text-white/70">手机 ↔ 电脑文件</span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-white px-3 text-body font-medium text-black hover:bg-white/90"
                >
                  <FolderUp className="h-4 w-4" />
                  选文件传到电脑
                </button>
                <span className="text-label text-white/50">
                  传到电脑的 ~/Downloads/IHUI-Remote，单个上限 200MB
                </span>
                <div className="flex flex-col gap-1.5">
                  <span className="text-label text-white/70">从电脑取回文件</span>
                  <div className="flex gap-2">
                    <input
                      value={downloadPath}
                      onChange={(e) => setDownloadPath(e.target.value)}
                      placeholder="C:/Users/Administrator/Desktop/a.zip"
                      className="h-9 min-w-0 flex-1 rounded-md border border-white/25 bg-white/10 px-2.5 text-body text-white placeholder:text-white/40 focus:border-white focus:outline-none"
                    />
                    <Button
                      variant="outline"
                      type="button"
                      onClick={downloadFile}
                      className="inline-flex shrink-0 items-center rounded-md border border-white/30 px-2.5 text-body hover:bg-white/10"
                    >
                      取回
                    </Button>
                  </div>
                </div>
                {transfer && (
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-label">
                      <span className="truncate text-white/80">{transfer.name}</span>
                      <span className="tabular-nums text-white/60">{transfer.pct}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
                      <div
                        className="h-full bg-white transition-all"
                        style={{ width: `${transfer.pct}%` }}
                      />
                    </div>
                    <span className="text-label text-white/55">{transfer.note}</span>
                  </div>
                )}
              </div>
            )}

            {sessionMenu === 'more' && (
              <div className="flex flex-col gap-2">
                <span className="text-label text-white/70">会话设置</span>
                <button
                  type="button"
                  onClick={() => {
                    const next = !privacyOn
                    setPrivacyOn(next)
                    sendInput({ type: 'privacy', on: next })
                  }}
                  aria-pressed={privacyOn}
                  className={
                    'inline-flex h-9 items-center justify-between gap-2 rounded-md border px-2.5 text-body hover:bg-white/10 ' +
                    (privacyOn ? 'border-white bg-white/20' : 'border-white/25')
                  }
                >
                  <span className="inline-flex items-center gap-2">
                    {privacyOn ? <ShieldOff className="h-4 w-4" /> : <Shield className="h-4 w-4" />}
                    隐私屏
                  </span>
                  <span className="text-label text-white/60">{privacyOn ? '已开启' : '关闭'}</span>
                </button>
                <div className="flex flex-col gap-1.5">
                  <span className="text-label text-white/70">
                    显示器（共 {monitors.length || 1} 块）
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {monitors.length > 0 ? (
                      monitors.map((m) => (
                        <button
                          key={m.index}
                          type="button"
                          onClick={() => applyMonitor(m.index)}
                          aria-pressed={monitor === m.index}
                          className={
                            'inline-flex h-8 items-center gap-1.5 rounded-md border px-2 text-label hover:bg-white/10 ' +
                            (monitor === m.index ? 'border-white bg-white/20' : 'border-white/25')
                          }
                        >
                          <MonitorSmartphone className="h-3.5 w-3.5" />
                          {m.index + 1} 号 {m.width}×{m.height}
                        </button>
                      ))
                    ) : (
                      <span className="text-label text-white/50">
                        被控端还没回显示器列表（旧版被控端只有主屏）
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={pushClipboard}
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-white/25 text-body hover:bg-white/10"
                >
                  <Clipboard className="h-4 w-4" />
                  本机剪贴板发到电脑
                </button>
              </div>
            )}
          </div>
        )}
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void uploadFile(file)
            e.target.value = ''
          }}
        />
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

      {/* 远程开机：记过 MAC 又不在线的设备，借同网段在线设备发魔术包唤醒 */}
      {offlineKnown.length > 0 && (phase === 'idle' || phase === 'error') && (
        <div className="flex flex-col gap-2 rounded-lg border border-stroke-subtle p-3">
          <span className="text-body font-medium">已关机的设备（可远程开机）</span>
          <div className="flex flex-wrap gap-2">
            {offlineKnown.map((k) => (
              <div
                key={k.deviceId}
                className="flex min-w-[220px] items-center gap-3 rounded-md border border-stroke-strong p-3"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-black/5 dark:bg-white/10">
                  <Power className="h-5 w-5" />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate font-medium">{k.name}</span>
                  <span className="font-[weight:inherit] truncate text-label text-black/60 dark:text-white/60">
                    MAC {k.mac}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void wakeDevice(k)}
                  disabled={wakingId === k.deviceId}
                  className="ml-auto inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-stroke-strong px-3 hover:bg-black/5 disabled:opacity-50 dark:hover:bg-white/5"
                >
                  <Power className="h-4 w-4" />
                  {wakingId === k.deviceId ? '唤醒中…' : '开机'}
                </button>
              </div>
            ))}
          </div>
          {wakeMsg && (
            <span className="font-[weight:inherit] text-label text-black/60 dark:text-white/60">
              {wakeMsg}
            </span>
          )}
          <span className="font-[weight:inherit] text-label text-black/50 dark:text-white/50">
            远程开机要借一台同网段的在线设备代发唤醒包，目标电脑还需在主板/网卡里允许网络唤醒。
          </span>
        </div>
      )}

      {!showDevicePicker && devicesKnown && (phase === 'idle' || phase === 'error') && (
        <div className="font-[weight:inherit] rounded-lg border border-stroke-subtle px-3 py-2 text-body text-black/60 dark:text-white/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              账号下还没有在线的电脑。在电脑上打开智汇AI
              桌面端并登录，这里就会出现一台可点开的设备。
            </span>
            <AiAssistButton ctx={{ channel: 'list', errorCode: 'remote.no_devices' }} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span>对方屏幕上有连接码时，不登录也能直接连过去：</span>
            <input
              value={pairCode}
              onChange={(e) => setPairCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') connectWithCode(pairCode)
              }}
              placeholder="8 位连接码"
              maxLength={10}
              // 2026-12-09 李总真机验收缺陷：手机输入法见到「8 位」就切成数字键盘，
              // 而连接码是字母+数字（如 E82R8EVG），字母键被藏起来 ⇒ 码根本打不全。
              // 显式声明文本键盘 + 字符自动大写，输入法才给字母。
              inputMode="text"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              className="h-8 w-36 rounded-md border border-stroke-field bg-transparent px-2 font-mono tracking-widest"
            />
            <button
              type="button"
              onClick={() => connectWithCode(pairCode)}
              disabled={!/^[A-Z0-9]{6,10}$/.test(pairCode.trim().toUpperCase())}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-stroke-strong px-3 hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
            >
              用连接码连
            </button>
          </div>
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
              <Button
                variant="outline"
                type="button"
                onClick={hostOffline}
                className="inline-flex items-center gap-1.5 rounded-md border border-stroke-strong px-3 hover:bg-black/5 dark:hover:bg-white/5"
                size="sm"
              >
                下线
              </Button>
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
            onMouseEnter={(e) => {
              // 指针进入画面时只重置基准位置，避免「移出再移入」产生一次大跳
              lastMouseRef.current = { x: e.clientX, y: e.clientY }
            }}
            onMouseMove={(e) => {
              if (touchModeRef.current === 'vpointer') {
                const rect = e.currentTarget.getBoundingClientRect()
                const last = lastMouseRef.current
                lastMouseRef.current = { x: e.clientX, y: e.clientY }
                if (!last) return
                const dx = (e.clientX - last.x) / (rect.width || 1)
                const dy = (e.clientY - last.y) / (rect.height || 1)
                if (dx !== 0 || dy !== 0) sendInput({ type: 'mouse_rel', dx, dy })
                return
              }
              const p = normalized(e)
              sendInput({ type: 'mouse_move', x: p.x, y: p.y })
            }}
            onMouseDown={(e) => {
              if (touchModeRef.current === 'vpointer') {
                // 虚拟鼠标：按下不改光标位置，只在当前光标处按键
                lastMouseRef.current = { x: e.clientX, y: e.clientY }
                sendInput({ type: 'mouse_button', button: buttonName(e.button), down: true })
                e.currentTarget.focus()
                return
              }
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
              sendInput({
                type: 'key',
                code: gameKeys ? (GAME_KEY_MAP[e.code] ?? e.code) : e.code,
                down: true,
              })
            }}
            onKeyUp={(e) => {
              e.preventDefault()
              sendInput({
                type: 'key',
                code: gameKeys ? (GAME_KEY_MAP[e.code] ?? e.code) : e.code,
                down: false,
              })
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
              ? isPhoneUi
                ? 'hidden'
                : 'font-[weight:inherit] flex flex-wrap items-center justify-between gap-2 text-label absolute inset-x-0 bottom-0 z-20 gap-1.5 bg-black/60 px-2 py-2 [&_button]:border-white/25 [&_button]:text-white/85'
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
              ? isPhoneUi
                ? 'absolute inset-x-0 bottom-24 z-30 border-white/20 bg-black/85 [&_button]:border-white/25 [&_button]:text-white/85'
                : ''
              : '')
          }
        >
          <textarea
            value={compose}
            onChange={(e) => setCompose(e.target.value)}
            rows={2}
            placeholder="在这里输入文字，点「发送」会原样打字到被控电脑"
            className={
              'font-[weight:inherit] w-full resize-none rounded-md border border-stroke-default bg-transparent px-2 py-1 text-body outline-none focus:border-stroke-focus ' +
              (isPhoneUi ? 'border-white/25 text-white placeholder:text-white/40' : '')
            }
          />
          <div className="font-[weight:inherit] flex flex-wrap gap-1 text-label">
            <Button
              type="button"
              onClick={sendCompose}
              className="rounded-md bg-cta px-3 py-1 text-cta-foreground"
            >
              发送
            </Button>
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

      {/* 游戏模式面板：手柄映射与游戏键位开关（对齐 UU 远程「游戏键位/手柄」） */}
      {padPanel && immersive && (
        <div className="absolute bottom-3 left-3 z-40 w-64 rounded-lg border border-white/20 bg-black/85 p-3 text-label text-white/85 shadow-xl backdrop-blur">
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-medium text-white">
              <Gamepad2 className="h-4 w-4" />
              手柄与键位
            </span>
            <button
              type="button"
              onClick={() => setPadPanel(false)}
              aria-label="关闭手柄面板"
              className="rounded px-1 text-[10px] text-white/60 hover:bg-white/10 hover:text-white"
            >
              关闭
            </button>
          </div>
          <button
            type="button"
            onClick={() => setPadOn((v) => !v)}
            aria-pressed={padOn}
            className={
              'flex w-full items-center justify-between rounded-md border px-2 py-1.5 ' +
              (padOn
                ? 'border-transparent bg-cta text-cta-foreground'
                : 'border-white/25 text-white/85 hover:bg-white/10')
            }
          >
            <span>手柄映射</span>
            <span className="text-[10px]">{padOn ? '已开启' : '已关闭'}</span>
          </button>
          <div className="mt-1 min-h-4 text-[10px] text-white/60">
            {padInfo || '开启后按一下手柄任意键唤醒'}
          </div>
          <div className="mt-1 text-[10px] leading-5 text-white/55">
            左摇杆=光标 · A=左键 · B=右键 · X=中键 · LB/RB=滚轮 · Start=Esc · 十字键=方向键
          </div>
          <button
            type="button"
            onClick={() => setGameKeys((v) => !v)}
            aria-pressed={gameKeys}
            className={
              'mt-2 flex w-full items-center justify-between rounded-md border px-2 py-1.5 ' +
              (gameKeys
                ? 'border-transparent bg-cta text-cta-foreground'
                : 'border-white/25 text-white/85 hover:bg-white/10')
            }
          >
            <span>游戏键位</span>
            <span className="text-[10px]">{gameKeys ? 'WASD=方向键' : '已关闭'}</span>
          </button>
        </div>
      )}
      {/* 小窗模式：对齐 UU 远程「小窗」；支持文档画中画时挂在系统级置顶窗口里，
          浏览器不支持或用户不授权时，退成右下角一枚页面内浮动小窗 */}
      {miniOn && !pipOn && immersive && phase === 'streaming' && (
        <div className="absolute bottom-20 right-3 z-50 overflow-hidden rounded-lg border border-white/30 bg-black shadow-2xl">
          <canvas
            ref={miniRef}
            width={960}
            height={540}
            aria-label="小窗画面"
            className="block w-[min(38vw,320px)] cursor-crosshair touch-none"
            onPointerDown={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              const p = {
                x: (e.clientX - r.left) / r.width,
                y: (e.clientY - r.top) / r.height,
              }
              sendInput({ type: 'mouse_move', x: p.x, y: p.y })
              sendInput({ type: 'mouse_button', button: 'left', down: true })
            }}
            onPointerUp={() => sendInput({ type: 'mouse_button', button: 'left', down: false })}
            onPointerMove={(e) => {
              // 只在按住拖动时推光标，避免鼠标悬停把小窗当触控板乱动
              if (e.buttons === 0) return
              const r = e.currentTarget.getBoundingClientRect()
              sendInput({
                type: 'mouse_move',
                x: (e.clientX - r.left) / r.width,
                y: (e.clientY - r.top) / r.height,
              })
            }}
            onContextMenu={(e) => {
              e.preventDefault()
              sendInput({ type: 'mouse_button', button: 'right', down: true })
              sendInput({ type: 'mouse_button', button: 'right', down: false })
            }}
            onWheel={(e) => {
              e.preventDefault()
              sendInput({ type: 'mouse_wheel', delta: e.deltaY > 0 ? -1 : 1 })
            }}
          />
          <button
            type="button"
            onClick={() => setMiniOn(false)}
            aria-label="还原画面"
            className="absolute right-1 top-1 inline-flex h-6 items-center gap-1 rounded-md bg-black/60 px-1.5 text-[10px] text-white/80 hover:bg-black/80 hover:text-white"
          >
            <Maximize2 className="h-3 w-3" />
            还原
          </button>
        </div>
      )}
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
            className={
              (isPhoneUi ? 'flex' : 'hidden') +
              ' absolute z-[80] h-12 w-12 cursor-grab touch-none select-none items-center justify-center rounded-full border border-white/25 bg-black/70 text-white shadow-[0_4px_16px_rgba(0,0,0,0.5)] backdrop-blur active:cursor-grabbing'
            }
            style={{ right: 14 - fabPos.x, bottom: 88 - fabPos.y }}
          >
            {panelOpen ? <X className="h-5 w-5" /> : <MoreHorizontal className="h-5 w-5" />}
          </button>

          {panelOpen && (
            <div
              className={
                (isPhoneUi ? 'flex' : 'hidden') +
                // 横屏时视口只有三百来像素高，面板内容比屏高，必须限高+可滚（2026-12-09 真机）
                ' absolute z-[79] max-h-[calc(100dvh-170px)] w-[min(19rem,calc(100vw-1.5rem))] flex-col gap-2 overflow-y-auto overscroll-contain rounded-2xl border border-white/20 bg-black/85 p-2.5 text-label text-white shadow-2xl backdrop-blur'
              }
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
                <Button
                  variant="outline"
                  type="button"
                  onClick={toggleFullscreen}
                  className="rounded-lg border border-white/20 px-1 py-1.5 hover:bg-white/10"
                >
                  {fullscreen ? '退出全屏' : '全屏'}
                </Button>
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
              <div className="grid grid-cols-4 gap-1">
                {(Object.keys(QUALITY_PRESETS) as Exclude<QualityKey, 'custom'>[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => applyQuality(key)}
                    aria-pressed={quality === key}
                    className={
                      'rounded-lg border px-1 py-1.5 ' +
                      (quality === key
                        ? 'border-transparent bg-cta text-cta-foreground'
                        : 'border-white/20 hover:bg-white/10')
                    }
                  >
                    {QUALITY_PRESETS[key].label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-5 gap-1">
                <Button
                  type="button"
                  onClick={toggleClipboard}
                  aria-pressed={clipboardOn}
                  className={
                    'rounded-lg border px-1 py-1.5 ' +
                    (clipboardOn
                      ? 'border-transparent bg-cta text-cta-foreground'
                      : 'border-white/20 hover:bg-white/10')
                  }
                >
                  剪贴板{clipboardOn ? '开' : '关'}
                </Button>
                <Button
                  type="button"
                  onClick={toggleAudio}
                  aria-pressed={audioOn}
                  className={
                    'rounded-lg border px-1 py-1.5 ' +
                    (audioOn
                      ? 'border-transparent bg-cta text-cta-foreground'
                      : 'border-white/20 hover:bg-white/10')
                  }
                >
                  声音{audioOn ? '开' : '关'}
                </Button>
                <button
                  type="button"
                  onClick={() => setTermOpen((v) => !v)}
                  aria-pressed={termOpen}
                  className={
                    'rounded-lg border px-1 py-1.5 ' +
                    (termOpen
                      ? 'border-transparent bg-cta text-cta-foreground'
                      : 'border-white/20 hover:bg-white/10')
                  }
                >
                  终端
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-lg border border-white/20 px-1 py-1.5 hover:bg-white/10"
                >
                  传文件
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void toggleMini()
                  }}
                  aria-pressed={miniOn}
                  className={
                    'rounded-lg border px-1 py-1.5 ' +
                    (miniOn
                      ? 'border-transparent bg-cta text-cta-foreground'
                      : 'border-white/20 hover:bg-white/10')
                  }
                >
                  小窗
                </button>
              </div>
              <div className="flex gap-1">
                <input
                  value={downloadPath}
                  onChange={(e) => setDownloadPath(e.target.value)}
                  placeholder="电脑文件路径"
                  className="h-8 min-w-0 flex-1 rounded-md border border-white/20 bg-white/10 px-2 text-label text-white placeholder:text-white/40 focus:border-white focus:outline-none"
                />
                <Button
                  variant="outline"
                  type="button"
                  onClick={downloadFile}
                  className="rounded-md border border-white/20 px-2 text-label hover:bg-white/10"
                >
                  取回
                </Button>
              </div>
              {monitors.length > 1 && (
                <div className="flex flex-wrap gap-1">
                  {monitors.map((m) => (
                    <button
                      key={m.index}
                      type="button"
                      onClick={() => applyMonitor(m.index)}
                      aria-pressed={monitor === m.index}
                      className={
                        'rounded-md border px-1.5 py-1 text-label ' +
                        (monitor === m.index
                          ? 'border-transparent bg-cta text-cta-foreground'
                          : 'border-white/20 hover:bg-white/10')
                      }
                    >
                      屏 {m.index + 1}
                    </button>
                  ))}
                </div>
              )}
              {transfer && (
                <div className="flex flex-col gap-0.5 px-1">
                  <div className="flex items-center justify-between text-label text-white/70">
                    <span className="truncate">{transfer.name}</span>
                    <span className="tabular-nums">{transfer.pct}%</span>
                  </div>
                  <div className="h-1 overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full bg-white transition-all"
                      style={{ width: `${transfer.pct}%` }}
                    />
                  </div>
                  <span className="text-label text-white/45">{transfer.note}</span>
                </div>
              )}
              <div className="flex items-center justify-between px-1 text-label text-white/55">
                <span>延迟 {latency !== null ? `${latency}ms` : '测量中…'}</span>
                <button type="button" onClick={pushClipboard} className="hover:text-white">
                  本机剪贴板 → 电脑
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
