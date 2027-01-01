// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 远程控制台：浏览器端收流 + 键鼠回传。
// 列表/提示条按钮统一走 @ihui/ui-react 的 Button（本页无手写原生按钮）。
// 视频走 WebCodecs 硬解（H.264 AVCC），输入走同一条 WebSocket 回传给被控端。

'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'

import { isTauri } from '@/lib/tauri-bridge'
import { DIRECT_KEEP_ROUTE_FLAG } from '@/lib/direct-route'
import { runBackOr } from '@/lib/browser-back'
import {
  createWebviewBridgeEvent,
  postWebviewBridgeEvent,
} from '@ihui/shared/constants/webview-bridge'
import { enqueueRemoteInput } from '@ihui/shared/constants/remote-connection'
import {
  isValidRemotePairCode,
  normalizeRemotePairCode,
} from '@ihui/shared/constants/remote-pairing'
import {
  REMOTE_BITRATE_EVAL_INTERVAL_MS,
  REMOTE_BITRATE_WARMUP_MS,
  createRemoteBitrateState,
  createRemoteQualityState,
  evaluateRemoteBitrate,
  evaluateRemoteQuality,
  lockRemoteQuality,
  reduceRemoteBitrateNow,
  remoteEffectiveBitrateMbps,
  type RemoteQualityTier,
} from '@ihui/shared/constants/remote-quality-controller'
import {
  REMOTE_UI_PREFS_STORAGE_KEY,
  mergeRemoteUiPreferences,
  parseRemoteUiPreferences,
  serializeRemoteUiPreferences,
  type RemoteUiPreferences,
} from '@ihui/shared/constants/remote-preferences'
import {
  QUALITY_PRESETS,
  base64ToBytes,
  type MonitorInfo,
  type Phase,
  type QualityKey,
  type RemoteDownloadSink,
  type RemoteStats,
  type RemoteUploadAckState,
  type TouchMode,
} from './remote-shared'
import { useIsCoarsePointer } from './use-is-coarse-pointer'
import { useRemoteGestures } from './use-remote-gestures'
import { useRemoteMiniWindow } from './use-remote-mini-window'
import { useRemoteControlHandler } from './use-remote-control-handler'
import { useRemoteHostDevices } from './use-remote-host-devices'
import { useRemoteConnection } from './use-remote-connection'
import { useRemoteGamepad } from './use-remote-gamepad'
import { useRemoteMseDecoder } from './use-remote-mse-decoder'
import { useRemoteActions } from './use-remote-actions'
import { useRemoteVideoReceiver } from './use-remote-video-receiver'
import type { SessionMenu } from './components/remote-session-panel'
import { RemoteHeaderSection } from './components/remote-header-section'
import { RemoteDeviceSections } from './components/remote-device-sections'
import { RemoteHostStandbyPanel, RemoteMessageBanner } from './components/remote-host-panels'
import { RemoteConnectGuide } from './components/remote-connect-guide'
import { RemoteAssistCodeCard } from './components/remote-assist-code-card'
import { RemoteConnectionStatusBar } from './components/remote-connection-status-bar'
import { RemoteStage } from './components/remote-stage'
import { RemoteStageControls } from './components/remote-stage-controls'
import { RemoteOverlays } from './components/remote-overlays'

export default function RemotePage() {
  const tr = useTranslations('remoteUi')
  const router = useRouter()
  const [phase, setPhase] = React.useState<Phase>('idle')
  const [message, setMessage] = React.useState('')
  const [stats, setStats] = React.useState<RemoteStats>({ fps: 0, kbps: 0, width: 0, height: 0 })
  const [latency, setLatency] = React.useState<number | null>(null)
  // 画质 / 多屏 / 剪贴板 / 文件传输：入口在会话工具条与悬浮球面板
  // 默认直接给 1080p60 超清（8Mbps），不再从 540p 流畅档慢慢爬档；桌面端把超清档
  // 设为自动降档的下限，网络的短时抖动只影响瞬时帧，不再把清晰度降到 720p/540p。
  const [quality, setQuality] = React.useState<QualityKey>('uhd')
  // 自动画质从超清档起步、上限与下限都为超清档（2026-12-30 李总反馈「差太远」后收口，
  // 修复 RTT 抖动/起播低帧触发自动降档后永久钉在 540p 的问题）；用户手动选档仍锁定为手动。
  const qualityAutoRef = React.useRef(createRemoteQualityState('uhd', 'uhd', false, 'uhd'))
  // 同档位内 ABR：Web 默认把像素下限锁在 1080p60，弱网时档位控制器不再降分辨率，
  // 由这套与 RN 共用的码率控制器在超清档内收缩/抬回码率；中继报告发送缓冲拥塞时不等预热立即收一档。
  // 原画档 30Mbps 只有 P2P 直连才放开，公网中继先按共享安全档 8Mbps 起播，ABR 也从这个真实上限收缩。
  const qualityPresetMaxRef = React.useRef(QUALITY_PRESETS.uhd.bitrateMbps)
  const bitrateStateRef = React.useRef(
    createRemoteBitrateState(remoteEffectiveBitrateMbps(QUALITY_PRESETS.uhd.bitrateMbps, false)),
  )
  const bitrateWarmupAtRef = React.useRef(0)
  const bitrateEvalAtRef = React.useRef(0)
  // 起播预热与自动评估节拍：前 6 秒统计窗里混有连接前的 0 帧读数，绝不能拿来降档，
  // 否则默认 1080p60 会在刚出画面时被误判成「低帧」永久降到 720p。latency 与 stats
  // 分开到达，评估也只允许每秒一次，避免同一秒内连记两个低帧窗口。
  const qualityWarmupAtRef = React.useRef(0)
  const qualityEvalAtRef = React.useRef(0)
  const persistUiPrefs = React.useCallback((patch: RemoteUiPreferences) => {
    try {
      const current = parseRemoteUiPreferences(
        window.localStorage.getItem(REMOTE_UI_PREFS_STORAGE_KEY),
      )
      const next = mergeRemoteUiPreferences(current, patch)
      window.localStorage.setItem(REMOTE_UI_PREFS_STORAGE_KEY, serializeRemoteUiPreferences(next))
    } catch {
      // 隐私模式/禁用存储时静默降级，不影响远程控制
    }
  }, [])
  const [monitor, setMonitor] = React.useState(0)
  const [monitors, setMonitors] = React.useState<MonitorInfo[]>([])
  // 被控端自报的能力表（ready.caps）。空数组 = 旧版被控端没报，按"全都试"处理，不藏按钮。
  const [caps, setCaps] = React.useState<string[]>([])
  const [clipboardOn, setClipboardOn] = React.useState(false)
  const [audioOn, setAudioOn] = React.useState(false)
  const [transfer, setTransfer] = React.useState<{
    name: string
    pct: number
    note: string
  } | null>(null)
  const [downloading, setDownloading] = React.useState(false)
  const [sessionMenu, setSessionMenu] = React.useState<SessionMenu>('')
  const [downloadPath, setDownloadPath] = React.useState('')
  // 桌面端专属：把本机挂成被控端
  const [desktop, setDesktop] = React.useState(false)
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

  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  // start 的 fps/码率/宽度、当前显示器、延迟心跳：都是事件回调里要读的最新值
  const qualityRef = React.useRef({
    fps: QUALITY_PRESETS.uhd.fps,
    bitrateMbps: QUALITY_PRESETS.uhd.bitrateMbps,
    width: QUALITY_PRESETS.uhd.width,
  })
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
  const downloadSinkRef = React.useRef<RemoteDownloadSink | null>(null)
  const uploadAckRef = React.useRef<RemoteUploadAckState | null>(null)
  // 声音回传：AudioContext 按 24kHz 建（被控端采样后就是 24kHz 单声道），游标记录下一包播放时刻
  const audioCtxRef = React.useRef<AudioContext | null>(null)
  const audioCursorRef = React.useRef(0)
  const audioOnRef = React.useRef(false)
  const videoRef = React.useRef<HTMLVideoElement>(null)
  // 触摸/鼠标坐标统一相对外层画面容器算：canvas 与 video 两种渲染面共用一套手势
  const surfaceRef = React.useRef<HTMLDivElement>(null)
  // 虚拟光标只给没有系统真实鼠标的被控设备使用：被控电脑有真实光标时由被控端叠进画面，
  // 控制端（手机/电脑）都不再画自己的箭头，避免两个鼠标位置不一致。
  const cursorRef = React.useRef<HTMLDivElement>(null)
  const virtualCursorRef = React.useRef(false)
  const [virtualCursor, setVirtualCursor] = React.useState(false)
  // 手机浏览器里「全屏」必须由用户手势发起，脚本不能自己调，所以挂在触摸落下那一刻。
  // 布局本身已经按 immersive 铺满整屏，全屏 API 只是额外把地址栏也收掉；
  // 拿不到权限时画面照样满屏，不会退回半屏。
  const rootRef = React.useRef<HTMLDivElement>(null)
  // 被控端能力在 paired / host_online 里到达：同步更新 ref（供紧随其后的 start 使用）与界面显示。
  const applyHostCursorCapability = React.useCallback((hasSystemCursor: boolean) => {
    const virtual = !hasSystemCursor
    virtualCursorRef.current = virtual
    setVirtualCursor(virtual)
  }, [])
  React.useEffect(() => {
    if (virtualCursor) return
    const el = cursorRef.current
    if (el) el.style.visibility = 'hidden'
  }, [virtualCursor])
  // 旋转兜底态的根节点是 fixed：工作区卡片已是封闭画框(isolate+translateZ(0))，卡内 fixed 的包含块
  // 变成卡片而非视口 —— 写死 100vh/100vw 会让旋转后的画面按卡片原点伸出右下角、被 overflow-hidden 裁掉。
  // 量卡片自身尺寸：未旋转宽 = 卡片高、未旋转高 = 卡片宽，绕左上角顺时针转 90° 后正好铺满工作区卡片。
  const [rotateBox, setRotateBox] = React.useState<{ width: number; height: number } | null>(null)
  React.useEffect(() => {
    if (!cssRotate) {
      setRotateBox(null)
      return
    }
    const host = rootRef.current?.closest<HTMLElement>('[data-workspace-card]')
    if (!host) return
    const measure = () => {
      const r = host.getBoundingClientRect()
      if (r.width <= 0 || r.height <= 0) return
      const width = Math.round(r.width)
      const height = Math.round(r.height)
      setRotateBox((prev) =>
        prev && prev.width === width && prev.height === height ? prev : { width, height },
      )
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(host)
    return () => ro.disconnect()
  }, [cssRotate])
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
  // 帧率/码率按最近 3 个采样窗口滑动平均显示。每个窗口按真实墙钟耗时归一化：
  // 页面被系统短暂挂起/卡顿后定时器会晚触发，若仍把「本窗口累计帧数」当成 1 秒，
  // 会误报出 130 帧或 11Mbps 的假读数，并触发自适应画质误降档。
  const fpsWindowRef = React.useRef<number[]>([])
  const bytesWindowRef = React.useRef<number[]>([])
  const lastStatsTickAtRef = React.useRef(0)
  const phaseRef = React.useRef<Phase>('idle')
  // 同一条连接 1.5 秒内只发一次 start：paired 与 host_online 会相邻到达，
  // 重复发会让被控端重建一次会话，画面上看就是闪一下。
  const startSentAt = React.useRef(0)
  // 断线期间暂存的输入事件（最多 REMOTE_INPUT_QUEUE_MAX 条），连接恢复后由连接 hook 按序冲刷。
  const inputQueueRef = React.useRef<unknown[]>([])

  // ── 断流/冻屏自愈（2026-12-10 李总实报「连上后画面不刷新、帧率 0」）──
  // 症状：UI 挂着「画面传输中」，但一帧都不再进来；Cloudflare 会偶发「连接活着却不传数据」
  // 的假死，页面既收不到 close 也收不到帧，只能靠自己数帧发现。这里用两级自愈：
  // 4 秒无帧先让被控端重发 start（重启推流）；8 秒还没帧就整条重连。
  // Last time a frame was actually decoded.
  const lastFrameAtRef = React.useRef(0)
  // 冻屏自愈补发 start 的节流时间：被控端收到重复 start 会补发 ready，若不节流会
  // 每秒触发一次重建/补参，把正常的解码恢复也拖成反复抖动。
  const lastFrozenRestartAtRef = React.useRef(0)
  // 最近一次收到 pong 的时刻：静屏时被控端只在画面变化才出帧，帧率会自然降到 0，
  // 但每 2 秒一次的 ping/pong 仍在；判「连接假死」必须同时看通道心跳，不能只数帧。
  const lastPongAtRef = React.useRef(0)
  // Set on manual disconnect to block auto-reconnect.
  const manualCloseRef = React.useRef(false)
  const connectModeRef = React.useRef<'ticket' | 'pair'>('ticket')
  const reconnectTimerRef = React.useRef(0)
  // 断线自愈：记住这次连的是哪台设备、重试了几轮，避免重连后连到同账号下另一台机器。
  const targetDeviceIdRef = React.useRef('')
  const retryCountRef = React.useRef(0)
  const lastAttemptAtRef = React.useRef(0)
  const sendStartRef = React.useRef<(force?: boolean, rebuild?: boolean) => void>(() => {})
  const connectRef = React.useRef<(targetDeviceId?: string) => Promise<void>>(async () => {})
  const trRef = React.useRef(tr)
  trRef.current = tr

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
    const prev = linkRef.current
    linkRef.current = next
    setLink(next)
    if (prev === next) return
    // 链路切换时同步重置 ABR 上限，必须赶在紧随其后的 sendStart 之前完成：
    // 直连成功 → 放开当前档位完整码率（原画 30Mbps）并重新预热；
    // 直连失败/回落 → 封顶到中继安全档 8Mbps，继续沿用已收下来的更低码率，避免降级后反被抬高。
    if (next === 'p2p') {
      const max = remoteEffectiveBitrateMbps(qualityPresetMaxRef.current, true)
      qualityRef.current = { ...qualityRef.current, bitrateMbps: max }
      bitrateStateRef.current = createRemoteBitrateState(max)
      bitrateWarmupAtRef.current = 0
      bitrateEvalAtRef.current = 0
    } else if (prev === 'p2p') {
      const max = remoteEffectiveBitrateMbps(qualityPresetMaxRef.current, false)
      const cap = Math.min(qualityRef.current.bitrateMbps, max)
      qualityRef.current = { ...qualityRef.current, bitrateMbps: cap }
      bitrateStateRef.current = { ...createRemoteBitrateState(max), capMbps: cap }
      bitrateWarmupAtRef.current = 0
      bitrateEvalAtRef.current = 0
    }
  }, [])

  // P2P 假死看门狗：链路显示连着却 3.5 秒收不到一帧（编码器在持续出帧），
  // 判定直连已死并回落中继——否则会出现「状态 connected、画面永久冻住」。
  React.useEffect(() => {
    const timer = window.setInterval(() => {
      if (linkRef.current !== 'p2p') return
      // 后台标签页浏览器会冻结/节流定时器，回前台时 lastDcAtRef 已经过时；
      // 此时直接按假死拆直连会把刚恢复的正常直连误杀成 30 帧中继。
      if (document.visibilityState === 'hidden') return
      if (Date.now() - lastDcAtRef.current < 3500) return
      const p2p = p2pRef.current
      p2pRef.current = null
      setLinkState('relay')
      // 直连假死回落中继后，立即请求按中继安全档重建；否则被控端高码率管线不敢往
      // WS 回灌（防 30Mbps 打满服务器上行），页面会一帧也收不到。这里同步记下补发
      // 时刻，避免主看门狗紧接着再补发一次重复 start。
      lastFrozenRestartAtRef.current = Date.now()
      sendStartRef.current(true, true)
      try {
        p2p?.video.close()
        p2p?.input.close()
        p2p?.pc.close()
      } catch {
        // 已经关了
      }
      // 2026-12-09：P2P 真断且中继 WS 也不在了（服务端可能先关了中继 WS）⇒
      // 不能停在 error 让连接码模式巡检放弃重试；立刻按当前模式自动重连。
      const curWs = wsRef.current
      const wsDead =
        !curWs || curWs.readyState === WebSocket.CLOSED || curWs.readyState === WebSocket.CLOSING
      if (wsDead) {
        setPhase('waiting')
        setMessage(trRef.current('reconnectInProgress'))
        lastAttemptAtRef.current = Date.now()
        void connectRef.current(targetDeviceIdRef.current || undefined)
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [setLinkState])

  React.useEffect(() => {
    phaseRef.current = phase
  }, [phase])

  // 远控会话进行中禁止直连路由探活把整页踢回 www：探活只是一次 HTTP 探测，
  // 页面加载/切前台抖动时曾误判并触发整页跳转，正在跑的 P2P/中继远控会瞬间断开。
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    const flagHost = window as unknown as Record<string, unknown>
    flagHost[DIRECT_KEEP_ROUTE_FLAG] =
      phase === 'streaming' || phase === 'waiting' || phase === 'connecting'
    return () => {
      flagHost[DIRECT_KEEP_ROUTE_FLAG] = false
    }
  }, [phase])

  // 统计窗口只在真正出画面的 streaming 阶段喂样本：握手/等待期的空窗口和不足一秒的残窗
  // 不能进入 3 窗滑动平均，否则刚连上 HUD 会先闪「帧率 0 / 10」再慢慢爬到 60。
  React.useEffect(() => {
    framesRef.current = 0
    bytesRef.current = 0
    fpsWindowRef.current = []
    bytesWindowRef.current = []
    if (phase === 'streaming') {
      lastStatsTickAtRef.current = performance.now()
      return
    }
    lastStatsTickAtRef.current = 0
    setStats((prev) => (prev.fps === 0 && prev.kbps === 0 ? prev : { ...prev, fps: 0, kbps: 0 }))
  }, [phase])

  React.useEffect(() => {
    const timer = window.setInterval(() => {
      const nowTick = performance.now()
      if (phaseRef.current !== 'streaming') {
        fpsWindowRef.current = []
        bytesWindowRef.current = []
        framesRef.current = 0
        bytesRef.current = 0
        lastStatsTickAtRef.current = nowTick
      } else {
        const prevTick = lastStatsTickAtRef.current
        const elapsedRaw = prevTick > 0 ? (nowTick - prevTick) / 1000 : 0
        // 阶段切换后的半截窗口丢掉（不清 frames，等下一满窗一起算），避免 0.1 秒窗口被 0.2 秒下限放大成假低帧率。
        if (elapsedRaw >= 0.5) {
          const elapsedSec = Math.max(0.2, elapsedRaw)
          const fpsWin = fpsWindowRef.current
          const bpsWin = bytesWindowRef.current
          fpsWin.push(framesRef.current / elapsedSec)
          bpsWin.push((bytesRef.current * 8) / 1000 / elapsedSec)
          if (fpsWin.length > 3) fpsWin.shift()
          if (bpsWin.length > 3) bpsWin.shift()
          // 帧率取三窗中位数：单个窗口偶发抖动不把 HUD 拉成低帧率，持续掉帧仍如实反映。
          const sortedFps = [...fpsWin].sort((a, b) => a - b)
          const medianFps = sortedFps[Math.floor(sortedFps.length / 2)] ?? 0
          const avgKbps = bpsWin.reduce((a, b) => a + b, 0) / bpsWin.length
          // 解码器追帧突发时单窗可超过 60 帧（实测 170+）；HUD 按目标帧率封顶，
          // 不把追帧尖峰显示成异常高帧率。低于目标值时仍如实显示。
          const targetFps = Math.max(1, qualityRef.current.fps)
          setStats((prev) => ({
            ...prev,
            fps: Math.min(targetFps, Math.round(medianFps)),
            kbps: Math.round(avgKbps),
          }))
          framesRef.current = 0
          bytesRef.current = 0
          lastStatsTickAtRef.current = nowTick
        }
      }
      // 断流/冻屏自愈（2026-12-10 李总实报「连上后画面不刷新、帧率 0」）：状态还挂着
      // 「传输中」但连续收不到新帧 —— 先让被控端重发 start 重建推流，8 秒仍无帧就整条
      // 重连（票据与连接码两种模式都自动按当前模式重连）。
      if (phaseRef.current === 'streaming') {
        const now = Date.now()
        const silent = now - lastFrameAtRef.current
        // 被控端静屏时也会按帧率补发上一帧，所以「还在 pong 但连续 8 秒没有新帧」
        // 是推流管线停了/解码卡死，不是静屏健康状态；页面可见时不能因为心跳正常就放着冻屏不管。
        const visible = document.visibilityState !== 'hidden'
        if (
          visible &&
          linkRef.current !== 'p2p' &&
          silent > 4000 &&
          now - lastFrozenRestartAtRef.current > 4000
        ) {
          lastFrozenRestartAtRef.current = now
          sendStartRef.current(true)
        }
        if (visible && silent > 8000) {
          if (!reconnectTimerRef.current) {
            setMessage(tr('frozenReconnect'))
            reconnectTimerRef.current = window.setTimeout(() => {
              reconnectTimerRef.current = 0
              void connectRef.current(targetDeviceIdRef.current || undefined)
            }, 120)
          }
        }
      }
      // 断线自愈兜底（2026-12-10 李总实报「对面刷新不动」的余波）：只要不是
      // 手动断开，通道真的死了就自己重连——别把用户停在一个再也不动的「连接异常」上。
      // 被控端重启属于「通道还活着、对面不在」，那条走服务端等待队列，不在这里重连。
      if (manualCloseRef.current) return
      if (phaseRef.current === 'idle' || phaseRef.current === 'connecting') return
      const cur = wsRef.current
      const wsAlive =
        Boolean(cur) &&
        (cur!.readyState === WebSocket.OPEN || cur!.readyState === WebSocket.CONNECTING)
      if (wsAlive) {
        // 票据模式通道活着但一直等不到被控端：12 秒还没画面就换一条新票据重挂一次
        // （服务端等待队列万一没把我们挂回去，这条腿兜住，最多 12 秒一次，不刷屏）。
        // 连接码模式在等待队列里由服务端配对通知唤醒，不能主动换码重复消费协助码。
        if (
          String(connectModeRef.current) === 'ticket' &&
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
      if (String(connectModeRef.current) === 'pair') {
        // 连接码模式最后一道兜底：onclose 没排上定时器或握手超时也按 4 秒节拍重连；
        // 已判定过期（phase=error）时不再打扰用户。
        if (reconnectTimerRef.current || phaseRef.current === 'error') return
        if (Date.now() - lastAttemptAtRef.current < 4000) return
        lastAttemptAtRef.current = Date.now()
        setPhase('waiting')
        setMessage(tr('reconnectInProgress'))
        void connectRef.current(targetDeviceIdRef.current || undefined)
        return
      }
      if (Date.now() - lastAttemptAtRef.current < 4000) return
      lastAttemptAtRef.current = Date.now()
      retryCountRef.current += 1
      setPhase('waiting')
      setMessage(tr('reconnectInProgress'))
      void connectRef.current(targetDeviceIdRef.current || undefined)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  // 回前台/网络恢复时立刻自愈：WebView 在后台会暂停或节流定时器，回到前台若
  // 此时连接已断或画面已静默，不等下一个定时器节拍，马上换票重连。
  React.useEffect(() => {
    const wake = () => {
      if (document.visibilityState === 'hidden') return
      if (manualCloseRef.current) return
      if (phaseRef.current === 'idle' || phaseRef.current === 'connecting') return
      // 切后台期间 DataChannel 的帧时间可能停在旧值，回前台先给 3.5 秒真帧宽限，
      // 避免 P2P 看门狗在页面刚恢复时把健康直连误判为假死。
      if (linkRef.current === 'p2p') lastDcAtRef.current = Date.now()
      const cur = wsRef.current
      const wsDead =
        !cur || cur.readyState === WebSocket.CLOSED || cur.readyState === WebSocket.CLOSING
      const wakeNow = Date.now()
      const silentlyFrozen =
        phaseRef.current === 'streaming' &&
        linkRef.current !== 'p2p' &&
        wakeNow - lastFrameAtRef.current > 8000
      // 回到前台/网络恢复时若画面已超过 8 秒没更新就立刻重建连接（切后台期间帧断流同理）；
      // 不再要求 pong 同时静默：pong 正常但推流管线停了时画面同样是冻的。
      if (!wsDead && !silentlyFrozen) return
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current)
        reconnectTimerRef.current = 0
      }
      lastAttemptAtRef.current = Date.now()
      setPhase('waiting')
      setMessage(trRef.current('reconnectInProgress'))
      void connectRef.current(targetDeviceIdRef.current || undefined)
    }
    window.addEventListener('online', wake)
    window.addEventListener('focus', wake)
    document.addEventListener('visibilitychange', wake)
    return () => {
      window.removeEventListener('online', wake)
      window.removeEventListener('focus', wake)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [])

  const teardown = React.useCallback(() => {
    // 主动拆连接：置位后 onclose 不再触发自动重连（connect/openViewer 内部会重置回 false）
    manualCloseRef.current = true
    if (reconnectTimerRef.current) {
      window.clearTimeout(reconnectTimerRef.current)
      reconnectTimerRef.current = 0
    }
    if (pingTimerRef.current) {
      window.clearInterval(pingTimerRef.current)
      pingTimerRef.current = 0
    }
    setLatency(null)
    setTransfer(null)
    downloadRef.current = null
    if (downloadSinkRef.current) {
      void downloadSinkRef.current.writable.abort().catch(() => {})
      downloadSinkRef.current = null
    }
    uploadAckRef.current = null
    setDownloading(false)
    fpsWindowRef.current = []
    bytesWindowRef.current = []
    lastStatsTickAtRef.current = 0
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
    // 断开会话后下次连接从当前档位在中继链路下的起播码率重新起步，不把上一轮的 ABR 低码率带进新会话。
    bitrateStateRef.current = createRemoteBitrateState(
      remoteEffectiveBitrateMbps(qualityPresetMaxRef.current, false),
    )
    bitrateWarmupAtRef.current = 0
    bitrateEvalAtRef.current = 0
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

  const { flushMse, setupMse, onFrame } = useRemoteMseDecoder({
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
  })

  const { handleVideoBinary, startP2P, sendStart } = useRemoteVideoReceiver({
    bytesRef,
    decoderRef,
    framesRef,
    lastDcAtRef,
    lastFrameAtRef,
    linkRef,
    monitorRef,
    mseQueueRef,
    p2pRef,
    qualityRef,
    sendStartRef,
    startSentAt,
    transportRef,
    virtualCursorRef,
    wsRef,
    flushMse,
    setLatency,
    setLinkState,
  })

  // 同档内收放码率：只改 start 的 bitrateMbps，fps/分辨率/当前画质档位保持不变；
  // rebuild=true 让被控端真正应用变化：AVCC 码率单变时由编码线程原地换编码器、不重建采集管线。
  const applyBitrateCap = React.useCallback(
    (capMbps: number) => {
      // 发送前再按当前链路封顶一次：非 P2P 直连（中继/协商中/回落）绝不把原画 30Mbps 发给被控端。
      const nextCap = remoteEffectiveBitrateMbps(capMbps, linkRef.current === 'p2p')
      if (Math.abs(qualityRef.current.bitrateMbps - nextCap) < 0.01) return
      qualityRef.current = { ...qualityRef.current, bitrateMbps: nextCap }
      bitrateWarmupAtRef.current = 0
      bitrateEvalAtRef.current = 0
      sendStart(true, true)
    },
    [sendStart],
  )

  // 服务端 viewer_congested 是公网中继发送缓冲已经超限的明确信号：不等 10 秒预热和 8 秒冷却，
  // 立即按共享控制器的收缩因子降一档码率，先保住 60 帧流畅。
  const reduceBitrateNow = React.useCallback(() => {
    const evaluated = reduceRemoteBitrateNow(bitrateStateRef.current, Date.now())
    bitrateStateRef.current = evaluated.state
    if (evaluated.action === 'none') return
    applyBitrateCap(evaluated.capMbps)
  }, [applyBitrateCap])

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

  const handleControl = useRemoteControlHandler({
    audioOnRef,
    decoderRef,
    downloadRef,
    downloadSinkRef,
    uploadAckRef,
    lastFrameAtRef,
    linkRef,
    monitorRef,
    p2pRef,
    retryCountRef,
    termSeqRef,
    transportRef,
    onFrame,
    playAudioChunk,
    applyHostCursorCapability,
    sendStart,
    onViewerCongested: reduceBitrateNow,
    setLinkState,
    setupMse,
    startP2P,
    tr,
    setAudioOn,
    setCaps,
    setLatency,
    setMessage,
    setMonitor,
    setMonitors,
    setPhase,
    setTermLines,
    setTransfer,
    setDownloading,
  })

  const { connect, connectWithCode, disconnect } = useRemoteConnection({
    connectModeRef,
    inputQueueRef,
    connectRef,
    lastFrameAtRef,
    lastPongAtRef,
    linkRef,
    manualCloseRef,
    phaseRef,
    pingTimerRef,
    reconnectTimerRef,
    retryCountRef,
    startSentAt,
    targetDeviceIdRef,
    wsRef,
    handleControl,
    handleVideoBinary,
    sendStart,
    teardown,
    tr,
    setCssRotate,
    setLatency,
    setMessage,
    setPhase,
  })

  // 移动端「退出远控」：与旧原生悬浮返回键同义——先断开并停流，再离开远控屏。
  // 在智汇AI App 的 WebView 里通过统一桥通知原生 goBack（卸载本屏、恢复竖屏）；
  // 普通手机浏览器没有桥，退回上一页，直接打开无站内历史时回首页。
  const exitRemote = React.useCallback(() => {
    const bridged = postWebviewBridgeEvent(
      createWebviewBridgeEvent({ type: 'nav', action: 'back', status: 'ok' }),
    )
    disconnect()
    if (bridged) return
    runBackOr(router, () => router.replace('/'))
  }, [disconnect, router])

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
      return
    }
    // 断线重连期间暂存输入（有界队列丢最旧），连上后由连接 hook 一次按序冲刷。
    if (!manualCloseRef.current) enqueueRemoteInput(inputQueueRef.current, event)
  }, [])

  const sendJson = React.useCallback((payload: unknown) => {
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload))
  }, [])

  const applyPreset = React.useCallback(
    (key: Exclude<QualityKey, 'custom'>, markManual: boolean) => {
      const preset = QUALITY_PRESETS[key]
      if (!preset) return
      const startMbps = remoteEffectiveBitrateMbps(preset.bitrateMbps, linkRef.current === 'p2p')
      qualityPresetMaxRef.current = preset.bitrateMbps
      qualityRef.current = {
        fps: preset.fps,
        bitrateMbps: startMbps,
        width: preset.width,
      }
      bitrateStateRef.current = createRemoteBitrateState(startMbps)
      bitrateWarmupAtRef.current = 0
      bitrateEvalAtRef.current = 0
      if (markManual) {
        qualityAutoRef.current = lockRemoteQuality(qualityAutoRef.current, key as RemoteQualityTier)
        persistUiPrefs({ quality: key as RemoteQualityTier })
      }
      setQuality(key)
      // 档位变了必须重建管线：force=true 跳过 1.5 秒去重，rebuild=true 让被控端
      // 停掉旧 30fps/旧码率管线并按新档位重建（否则被控端沿用旧管线永远不变）。
      sendStart(true, true)
    },
    [persistUiPrefs, sendStart],
  )

  const applyQuality = React.useCallback(
    (key: QualityKey) => {
      if (key === 'custom') return
      applyPreset(key, true)
    },
    [applyPreset],
  )

  // 自适应画质：每秒用最新 fps / RTT 采样评估一次，连续低质量降档、连续健康升档，
  // 切换后 8 秒冷却防抖；用户手动选择后 manual=true，自动评估全部跳过。
  React.useEffect(() => {
    if (phase !== 'streaming') {
      qualityWarmupAtRef.current = 0
      qualityEvalAtRef.current = 0
      return
    }
    if (document.hidden) return
    const now = Date.now()
    if (!qualityWarmupAtRef.current) qualityWarmupAtRef.current = now
    // 起播预热 6 秒：等三窗统计全部换成真实推流读数后再允许自动降档/升档。
    if (now - qualityWarmupAtRef.current < 6000) return
    if (now - qualityEvalAtRef.current < 950) return
    qualityEvalAtRef.current = now
    if (qualityAutoRef.current.manual) return
    const evaluated = evaluateRemoteQuality(
      qualityAutoRef.current,
      { fps: stats.fps, kbps: stats.kbps, rttMs: latency },
      now,
    )
    qualityAutoRef.current = evaluated.state
    if (evaluated.action === 'none') return
    applyPreset(evaluated.key, false)
  }, [applyPreset, latency, phase, stats])

  // 同档位内自适应码率（ABR）：不改分辨率/帧率档位，只在统计帧率持续偏低时收缩码率、
  // 恢复稳定后再逐级抬回；与 RN 共用同一套共享控制器、预热窗口和评估节拍。页面隐藏时不评估。
  React.useEffect(() => {
    if (phase !== 'streaming') {
      bitrateWarmupAtRef.current = 0
      bitrateEvalAtRef.current = 0
      return
    }
    if (document.hidden) return
    const now = Date.now()
    if (!bitrateWarmupAtRef.current) bitrateWarmupAtRef.current = now
    if (now - bitrateWarmupAtRef.current < REMOTE_BITRATE_WARMUP_MS) return
    if (now - bitrateEvalAtRef.current < REMOTE_BITRATE_EVAL_INTERVAL_MS) return
    bitrateEvalAtRef.current = now
    const evaluated = evaluateRemoteBitrate(bitrateStateRef.current, { fps: stats.fps }, now)
    bitrateStateRef.current = evaluated.state
    if (evaluated.action === 'none') return
    applyBitrateCap(evaluated.capMbps)
  }, [applyBitrateCap, phase, stats])

  const applyMonitor = React.useCallback(
    (index: number) => {
      monitorRef.current = index
      setMonitor(index)
      sendStart(true, true)
    },
    [sendStart],
  )

  // 小窗开关：优先系统级画中画（切到别的应用仍置顶可见），不支持则退回页面内小窗
  const toggleMini = useRemoteMiniWindow({
    miniOn,
    pipWinRef,
    pipCanvasRef,
    sendInput,
    setMiniOn,
    setPipOn,
    tr,
  })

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
  useRemoteGamepad({ padOn, sendInput, tr, setPadInfo })

  const {
    toggleAudio,
    toggleClipboard,
    runTerm,
    pushClipboard,
    uploadFile,
    downloadFile,
    cancelDownload,
    downloadPaused,
    pauseDownload,
    resumeDownload,
    uploading,
    uploadPaused,
    pauseUpload,
    resumeUpload,
    cancelUpload,
  } = useRemoteActions({
    audioOn,
    clipboardOn,
    termInput,
    downloadPath,
    audioCtxRef,
    audioOnRef,
    wsRef,
    downloadSinkRef,
    downloadRef,
    uploadAckRef,
    termSeqRef,
    sendJson,
    setMessage,
    setTermInput,
    setTermLines,
    setTransfer,
    setDownloading,
    setAudioOn,
    setClipboardOn,
    tr,
  })

  const [touchMode, setTouchMode] = React.useState<TouchMode>('direct')
  const touchModeRef = React.useRef<TouchMode>('direct')
  // 桌面指针「虚拟鼠标」模式：用事件增量推光标（对齐 UU 触控板语义），
  // 而不是把指针位置当绝对落点（那样等于「鼠标指针」模式，一滑就跳）。
  const lastMouseRef = React.useRef<{ x: number; y: number } | null>(null)
  const [zoom, setZoom] = React.useState(1)
  const zoomRef = React.useRef(1)
  React.useEffect(() => {
    zoomRef.current = zoom
  }, [zoom])
  const [pan, setPan] = React.useState({ x: 0, y: 0 })
  const [panMode, setPanMode] = React.useState(false)
  const [keyboardOpen, setKeyboardOpen] = React.useState(false)
  const [compose, setCompose] = React.useState('')
  // 手机横屏操作台：右侧常驻工具栏 + 控制中心面板，点画面时自动收起面板。
  const [panelOpen, setPanelOpen] = React.useState(false)
  React.useEffect(() => {
    touchModeRef.current = touchMode
  }, [touchMode])
  // 缩放回 100% 时归位并退出拖动模式；缩小时把平移量收回到仍可覆盖的范围内。
  React.useEffect(() => {
    if (zoom <= 1) {
      setPan((prev) => (prev.x === 0 && prev.y === 0 ? prev : { x: 0, y: 0 }))
      setPanMode(false)
      return
    }
    const el = surfaceRef.current
    if (!el) return
    const maxX = Math.max(0, (el.offsetWidth * (zoom - 1)) / 2)
    const maxY = Math.max(0, (el.offsetHeight * (zoom - 1)) / 2)
    setPan((prev) => {
      const x = Math.max(-maxX, Math.min(maxX, prev.x))
      const y = Math.max(-maxY, Math.min(maxY, prev.y))
      return x === prev.x && y === prev.y ? prev : { x, y }
    })
  }, [zoom])
  // 恢复上次手动选定的画质与触控模式；只读白名单字段，不涉及登录凭据。
  React.useEffect(() => {
    try {
      const saved = parseRemoteUiPreferences(
        window.localStorage.getItem(REMOTE_UI_PREFS_STORAGE_KEY),
      )
      if (saved.quality) {
        const preset = QUALITY_PRESETS[saved.quality]
        if (preset) {
          const startMbps = remoteEffectiveBitrateMbps(
            preset.bitrateMbps,
            linkRef.current === 'p2p',
          )
          qualityPresetMaxRef.current = preset.bitrateMbps
          qualityRef.current = {
            fps: preset.fps,
            bitrateMbps: startMbps,
            width: preset.width,
          }
          bitrateStateRef.current = createRemoteBitrateState(startMbps)
          bitrateWarmupAtRef.current = 0
          bitrateEvalAtRef.current = 0
          qualityAutoRef.current = lockRemoteQuality(
            createRemoteQualityState(saved.quality, saved.quality),
            saved.quality as RemoteQualityTier,
          )
          setQuality(saved.quality)
        }
      }
      if (saved.touchMode) setTouchMode(saved.touchMode)
    } catch {
      // 存储不可用按默认值
    }
  }, [])
  const changeTouchMode = React.useCallback(
    (mode: TouchMode) => {
      setTouchMode(mode)
      persistUiPrefs({ touchMode: mode })
    },
    [persistUiPrefs],
  )
  useRemoteGestures({
    canvasRef,
    videoRef,
    surfaceRef,
    cursorRef,
    virtualCursorRef,
    cssRotateRef,
    touchModeRef,
    transportRef,
    zoomRef,
    sendInput,
    enterFullscreen,
    setKeyboardOpen,
    setZoom,
    setPan,
    setPanelOpen,
  })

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

  // wheel 挂在整个画面舞台（surface）而不是 canvas：手机/无 WebCodecs 的浏览器走 fmp4
  // 时 canvas 是 display:none，事件只会落到 video 上，挂 canvas 会导致滚轮完全失效。
  React.useEffect(() => {
    const surface = surfaceRef.current
    if (!surface) return
    const handler = (e: WheelEvent) => {
      e.preventDefault()
      sendInput({ type: 'mouse_wheel', delta: e.deltaY > 0 ? -1 : 1 })
    }
    surface.addEventListener('wheel', handler, { passive: false })
    return () => surface.removeEventListener('wheel', handler)
  }, [sendInput])

  // 桌面端专属：检测 Tauri 注入（webview 加载后约 100-500ms 到位）
  React.useEffect(() => {
    const timer = window.setTimeout(() => setDesktop(isTauri()), 400)
    return () => window.clearTimeout(timer)
  }, [])

  const {
    hostState,
    hostInfo,
    hostOnline,
    hostOffline,
    devices,
    setDevices,
    devicesKnown,
    setDevicesKnown,
    devicesError,
    refreshDevices,
    offlineKnown,
    wakeDevice,
    wakeMsg,
    wakingId,
    powerMsg,
    powerBusyId,
    cancellingId,
    submitPower,
    cancelPower,
  } = useRemoteHostDevices({ tr, setMessage })
  // 手机扫码后进入 /remote?pairCode=XXXX：自动填充并连接一次，用户无需再手输。
  const autoPairRef = React.useRef('')
  React.useEffect(() => {
    if (autoPairRef.current || typeof window === 'undefined') return
    const normalized = normalizeRemotePairCode(
      new URLSearchParams(window.location.search).get('pairCode'),
    )
    if (!isValidRemotePairCode(normalized)) return
    autoPairRef.current = normalized
    setPairCode(normalized)
    void connectWithCode(normalized)
  }, [connectWithCode])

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

  const busy = phase === 'connecting' || phase === 'waiting'
  const showDevicePicker = (phase === 'idle' || phase === 'error') && devices.length > 0
  const immersive = phase === 'streaming' || phase === 'waiting'
  const isPhoneUi = useIsCoarsePointer()

  // 离开会话（断开/错误/重连）时收起所有会话浮层，避免菜单、键盘条、终端面板残留到下一次连接。
  React.useEffect(() => {
    if (phase === 'streaming' || phase === 'waiting') return
    setSessionMenu('')
    setKeyboardOpen(false)
    setZoom(1)
    setPan({ x: 0, y: 0 })
    setPanMode(false)
    setTermOpen(false)
    setPadPanel(false)
    setPanelOpen(false)
    setPadOn(false)
    setPadInfo('')
    setGameKeys(false)
    setCompose('')
  }, [phase])

  // 会话彻底结束（手动断开或失败）：关闭画中画小窗并复位隐私屏/剪贴板/声音开关，防止小窗继续显示冻结画面。
  React.useEffect(() => {
    if (phase !== 'idle' && phase !== 'error') return
    setPrivacyOn(false)
    setClipboardOn(false)
    setAudioOn(false)
    audioOnRef.current = false
    setMiniOn(false)
    setPipOn(false)
    // 清掉画布上最后一帧，避免下一次进入等待画面时先露出上一次会话的冻结桌面。
    const cv = canvasRef.current
    if (cv) {
      const ctx = cv.getContext('2d')
      ctx?.clearRect(0, 0, cv.width, cv.height)
    }
    const win = pipWinRef.current
    pipWinRef.current = null
    pipCanvasRef.current = null
    if (win) {
      try {
        win.close()
      } catch {
        // 系统已关闭画中画，忽略
      }
    }
  }, [phase])

  // 断开后解码器可能还有已排队的一帧在下一帧才落到画布，只清一次会被重新覆写。
  // 非 streaming 阶段（含等待新画面）连续清几次，保证画布纯黑、不闪回上一次会话的冻结画面。
  React.useEffect(() => {
    if (phase === 'streaming') return
    const cv = canvasRef.current
    if (!cv) return
    const clear = () => {
      const ctx = cv.getContext('2d')
      ctx?.clearRect(0, 0, cv.width, cv.height)
    }
    clear()
    let raf2 = 0
    const raf1 = window.requestAnimationFrame(() => {
      clear()
      raf2 = window.requestAnimationFrame(clear)
    })
    const timer = window.setTimeout(clear, 120)
    return () => {
      window.cancelAnimationFrame(raf1)
      if (raf2) window.cancelAnimationFrame(raf2)
      window.clearTimeout(timer)
    }
  }, [phase])

  // 会话菜单点外部或按 Esc 关闭，不再一直挡着画面。
  React.useEffect(() => {
    if (!sessionMenu) return
    const onPointerDown = (e: PointerEvent) => {
      const root = document.querySelector('[data-remote-session-menu-root]')
      if (!(e.target instanceof Node) || !root?.contains(e.target)) setSessionMenu('')
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSessionMenu('')
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [sessionMenu])

  return (
    // 层级取 z-sticky(990)：工作区([data-workspace-card])已是封闭画框(isolate+translateZ(0))，
    // 卡片内层级只在卡片内比较，不再需要靠 1005 去压 AI 面板；且 1005 会压过工作区文件预览
    // (z-overlay 1000)与弹窗(z-modal 2000)。取 990 使预览/登录弹窗/确认框都能正常盖在页面上。
    // cssRotate 时：宽取卡片高、高取卡片宽(量不到卡片才退回视口高/宽)，绕左上角顺时针转 90 度后正好铺满工作区卡片。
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
              width: rotateBox ? rotateBox.height : '100vh',
              height: rotateBox ? rotateBox.width : '100vw',
              transform: 'rotate(90deg) translateY(-100%)',
              transformOrigin: 'top left',
              zIndex: 990,
              background: '#000',
            }
          : undefined
      }
      className={
        'relative mx-auto flex w-full max-w-6xl flex-col gap-4 p-4 ' +
        'max-md:fixed max-md:inset-0 max-md:z-sticky max-md:mx-0 max-md:max-w-none ' +
        (immersive
          ? 'max-xl:fixed max-xl:inset-0 max-xl:z-sticky max-xl:mx-0 max-xl:max-w-none max-xl:gap-0 max-xl:overflow-hidden max-xl:bg-black max-xl:p-0 '
          : 'max-md:overflow-y-auto max-md:bg-background')
      }
    >
      <RemoteHeaderSection
        bar={{
          immersive,
          isPhoneUi,
          phase,
          busy,
          link,
          stats,
          latency,
          fullscreen,
          privacyOn,
          cssRotate,
          sessionMenu,
          clipboardOn,
          audioOn,
          // 终端/小窗/手柄已收进「更多」面板，顶栏只留高频工具，窄屏更清爽
          onConnect: () => {
            const only = devices.length === 1 ? devices[0] : undefined
            if (only) return void connect(only.deviceId)
            if (devices.length > 1) return setMessage(tr('multiDevicePick'))
            void connect()
          },
          onDisconnect: disconnect,
          onToggleFullscreen: toggleFullscreen,
          onSendCombo: sendCombo,
          onSendKey: sendKey,
          onTogglePrivacy: () => {
            const next = !privacyOn
            setPrivacyOn(next)
            sendInput({ type: 'privacy', on: next })
          },
          onToggleRotate: () => setCssRotate((v) => !v),
          onToggleSessionMenu: (menu) => setSessionMenu(sessionMenu === menu ? '' : menu),
          onToggleClipboard: toggleClipboard,
          onToggleAudio: toggleAudio,
        }}
        terminal={
          termOpen && immersive && phase === 'streaming'
            ? {
                lines: termLines,
                input: termInput,
                onInputChange: setTermInput,
                onSubmit: runTerm,
                onClose: () => setTermOpen(false),
              }
            : null
        }
        session={
          sessionMenu && immersive && phase === 'streaming'
            ? {
                menu: sessionMenu,
                quality,
                latency,
                monitors,
                monitor,
                caps,
                privacyOn,
                termOpen,
                miniOn,
                padPanel,
                transfer,
                downloadPath,
                fileInputRef,
                onApplyQuality: applyQuality,
                onApplyMonitor: applyMonitor,
                onToggleTerm: () => {
                  setTermOpen((v) => !v)
                  setSessionMenu('')
                },
                onToggleMini: () => {
                  setSessionMenu('')
                  void toggleMini()
                },
                onTogglePad: () => {
                  setPadPanel((v) => !v)
                  setSessionMenu('')
                },
                onTogglePrivacy: () => {
                  const next = !privacyOn
                  setPrivacyOn(next)
                  sendInput({ type: 'privacy', on: next })
                },
                onPushClipboard: () => void pushClipboard(),
                onDownloadPathChange: setDownloadPath,
                onDownloadFile: downloadFile,
              }
            : null
        }
        fileInputRef={fileInputRef}
        onPickFile={(file) => void uploadFile(file)}
      />

      {(phase === 'idle' || phase === 'error') && !devicesKnown && devicesError && (
        <div
          role="status"
          aria-live="polite"
          className="font-[weight:inherit] flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-2 text-body text-amber-800 dark:bg-amber-950 dark:text-amber-200"
        >
          <span>{tr('devicesListStale')}</span>
          <Button
            variant="outline"
            size="xs"
            type="button"
            onClick={refreshDevices}
            className="items-center gap-1.5 text-inherit"
          >
            {tr('refreshDevicesLabel')}
          </Button>
        </div>
      )}

      <RemoteDeviceSections
        showDevicePicker={showDevicePicker}
        devices={devices}
        devicesKnown={devicesKnown}
        devicesError={devicesError}
        offlineKnown={offlineKnown}
        phase={phase}
        pairCode={pairCode}
        setPairCode={setPairCode}
        connect={connect}
        connectWithCode={connectWithCode}
        wakeDevice={wakeDevice}
        wakeMsg={wakeMsg}
        wakingId={wakingId}
        powerMsg={powerMsg}
        powerBusyId={powerBusyId}
        cancellingId={cancellingId}
        submitPower={submitPower}
        cancelPower={cancelPower}
        tr={tr}
      />

      <RemoteConnectGuide
        show={(phase === 'idle' || phase === 'error') && devices.length === 0}
        onRefresh={refreshDevices}
        tr={tr}
      />

      <RemoteAssistCodeCard show={desktop} tr={tr} />

      {desktop && (
        <RemoteHostStandbyPanel
          hostState={hostState}
          hostInfo={hostInfo}
          hostOnline={hostOnline}
          hostOffline={hostOffline}
          tr={tr}
        />
      )}

      <RemoteMessageBanner
        message={message}
        phase={phase}
        floating={immersive && isPhoneUi}
        connect={connect}
        setDevices={setDevices}
        setDevicesKnown={setDevicesKnown}
        tr={tr}
      />

      {!immersive && (
        <RemoteConnectionStatusBar
          phase={phase}
          link={link}
          latency={latency}
          quality={quality}
          transfer={transfer}
          uploading={uploading}
          downloading={downloading}
          downloadPaused={downloadPaused}
          uploadPaused={uploadPaused}
          onPauseUpload={pauseUpload}
          onResumeUpload={resumeUpload}
          onCancelUpload={cancelUpload}
          onPauseDownload={pauseDownload}
          onResumeDownload={resumeDownload}
          onCancelDownload={cancelDownload}
          tr={tr}
        />
      )}

      {/* 未连接/错误态保留画布挂载（解码 ref 不断链），但不再把上一帧冻结画面露给用户 */}
      <div className={immersive ? 'contents' : 'hidden'}>
        <RemoteStage
          immersive={immersive}
          isPhoneUi={isPhoneUi}
          pan={pan}
          setPan={setPan}
          panMode={panMode}
          zoom={zoom}
          transport={transport}
          stats={stats}
          phase={phase}
          gameKeys={gameKeys}
          surfaceRef={surfaceRef}
          canvasRef={canvasRef}
          videoRef={videoRef}
          touchModeRef={touchModeRef}
          lastMouseRef={lastMouseRef}
          sendInput={sendInput}
          tr={tr}
        />
      </div>

      <RemoteStageControls
        phase={phase}
        immersive={immersive}
        isPhoneUi={isPhoneUi}
        touchMode={touchMode}
        setTouchMode={changeTouchMode}
        zoom={zoom}
        setZoom={setZoom}
        panMode={panMode}
        setPanMode={setPanMode}
        setPan={setPan}
        keyboardOpen={keyboardOpen}
        setKeyboardOpen={setKeyboardOpen}
        compose={compose}
        setCompose={setCompose}
        sendCompose={sendCompose}
        sendInput={sendInput}
        tr={tr}
      />

      <RemoteOverlays
        cursorRef={cursorRef}
        game={
          padPanel && immersive
            ? {
                padOn,
                padInfo,
                gameKeys,
                onTogglePad: () => setPadOn((v) => !v),
                onToggleGameKeys: () => setGameKeys((v) => !v),
                onClose: () => setPadPanel(false),
              }
            : null
        }
        mini={
          miniOn && !pipOn && immersive && phase === 'streaming'
            ? { canvasRef: miniRef, onInput: sendInput, onClose: () => setMiniOn(false) }
            : null
        }
        floating={{
          // 连接码/扫码远控（移动端 App 固定全屏 WebView 的入口）在连接中、失败、手动断开后
          // 也必须保留右侧小菜单，否则原生悬浮返回键撤掉后用户没有可见的「退出远控」出口。
          visible: isPhoneUi && (immersive || Boolean(pairCode) || phase === 'connecting'),
          panelOpen,
          onPanelOpenChange: setPanelOpen,
          phase,
          link,
          stats,
          touchMode,
          onTouchModeChange: changeTouchMode,
          zoom,
          onZoomChange: setZoom,
          onResetView: () => {
            setZoom(1)
            setPan({ x: 0, y: 0 })
          },
          keyboardOpen,
          onToggleKeyboard: () => setKeyboardOpen((v) => !v),
          fullscreen,
          onToggleFullscreen: toggleFullscreen,
          onSendCombo: sendCombo,
          onSendKey: sendKey,
          cssRotate,
          onToggleRotate: () => setCssRotate((v) => !v),
          privacyOn,
          onTogglePrivacy: () => {
            const next = !privacyOn
            setPrivacyOn(next)
            sendInput({ type: 'privacy', on: next })
          },
          quality,
          onApplyQuality: applyQuality,
          clipboardOn,
          onToggleClipboard: toggleClipboard,
          audioOn,
          onToggleAudio: toggleAudio,
          padPanel,
          onTogglePad: () => setPadPanel((v) => !v),
          termOpen,
          onToggleTerm: () => setTermOpen((v) => !v),
          fileInputRef,
          miniOn,
          onToggleMini: () => void toggleMini(),
          downloadPath,
          onDownloadPathChange: setDownloadPath,
          onDownloadFile: downloadFile,
          monitors,
          monitor,
          onApplyMonitor: applyMonitor,
          transfer,
          latency,
          onPushClipboard: () => void pushClipboard(),
          onDisconnect: disconnect,
          onExitRemote: exitRemote,
        }}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
