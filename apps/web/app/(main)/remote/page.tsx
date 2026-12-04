// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 远程控制台：浏览器端收流 + 键鼠回传。
// 视频走 WebCodecs 硬解（H.264 AVCC），输入走同一条 WebSocket 回传给被控端。

'use client'

import * as React from 'react'
import { Loader2, MonitorPlay, Power, Radio } from 'lucide-react'
import { invoke } from '@tauri-apps/api/core'

import { fetchApi } from '@/lib/api'
import { DESKTOP_COMMANDS } from '@/lib/desktop-commands'
import { isTauri } from '@/lib/tauri-bridge'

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
  const [hostInfo, setHostInfo] = React.useState<HostStatus | null>(null)

  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const wsRef = React.useRef<WebSocket | null>(null)
  const decoderRef = React.useRef<VideoDecoder | null>(null)
  const framesRef = React.useRef(0)
  const bytesRef = React.useRef(0)
  const phaseRef = React.useRef<Phase>('idle')
  // 同一条连接 1.5 秒内只发一次 start：paired 与 host_online 会相邻到达，
  // 重复发会让被控端重建一次会话，画面上看就是闪一下。
  const startSentAt = React.useRef(0)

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
    if (wsRef.current) {
      wsRef.current.onclose = null
      wsRef.current.close()
      wsRef.current = null
    }
    if (decoderRef.current && decoderRef.current.state !== 'closed') {
      decoderRef.current.close()
    }
    decoderRef.current = null
  }, [])

  React.useEffect(() => () => teardown(), [teardown])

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
    ws.send(JSON.stringify({ type: 'start', codec: 'h264', bitrateMbps: 20, fps: 60 }))
  }, [])

  const handleControl = React.useCallback(
    (msg: Record<string, unknown>) => {
      const kind = String(msg.type ?? '')
      if (kind === 'ready') {
        const codec = String(msg.codec ?? 'avc1.42E01E')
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
        // 被控端上线：立刻补发 start，让它开始推流
        setMessage('')
        setPhase('waiting')
        sendStart(true)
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
    [onFrame, sendStart],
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
    [handleControl],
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
  }, [teardown])

  const sendInput = React.useCallback((event: unknown) => {
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'input', event }))
    }
  }, [])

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

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-lg font-semibold">
          <MonitorPlay className="h-5 w-5" />
          远程控制
        </div>
        {phase === 'idle' || phase === 'error' ? (
          <button
            type="button"
            onClick={() => void connect()}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-black px-4 text-sm font-medium text-white hover:bg-black/80 dark:bg-white dark:text-black"
          >
            <Power className="h-4 w-4" />
            连接本账号的设备
          </button>
        ) : (
          <button
            type="button"
            onClick={disconnect}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-stroke-strong px-4 text-sm hover:bg-black/5 dark:hover:bg-white/5"
          >
            <Power className="h-4 w-4" />
            断开
          </button>
        )}
        <span className="inline-flex items-center gap-1.5 text-sm text-black/60 dark:text-white/60">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radio className="h-4 w-4" />}
          {phase === 'idle' && '未连接'}
          {phase === 'connecting' && '正在连接…'}
          {phase === 'waiting' && '等待被控端'}
          {phase === 'streaming' && '画面传输中'}
          {phase === 'error' && '连接异常'}
        </span>
        {stats.width > 0 && (
          <span className="text-sm tabular-nums text-black/60 dark:text-white/60">
            {stats.width}×{stats.height} · {stats.fps} 帧/秒 · {stats.kbps} kbps
          </span>
        )}
      </div>

      {showDevicePicker && (
        <div className="flex flex-col gap-2 rounded-lg border border-stroke-subtle p-3">
          <span className="text-sm font-medium">同账号在线设备</span>
          <div className="flex flex-wrap gap-2">
            {devices.map((d) => (
              <button
                key={d.deviceId}
                type="button"
                onClick={() => void connect(d.deviceId)}
                className="flex flex-col items-start gap-1 rounded-md border border-stroke-strong px-3 py-2 text-left text-sm hover:bg-black/5 dark:hover:bg-white/5"
              >
                <span className="font-medium">{d.name}</span>
                <span className="text-xs text-black/60 dark:text-white/60">
                  {d.width && d.height ? `${d.width}×${d.height} · ` : ''}
                  {d.viewers > 0 ? '正在被控制' : '空闲可连'}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {!showDevicePicker && devicesKnown && (phase === 'idle' || phase === 'error') && (
        <div className="rounded-lg border border-stroke-subtle px-3 py-2 text-sm text-black/60 dark:text-white/60">
          账号下还没有在线的电脑。在电脑上打开智汇AI 桌面端并登录，这里就会出现一台可点开的设备。
        </div>
      )}

      {desktop && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-stroke-subtle px-3 py-2 text-sm">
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
        <div className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
          {message}
        </div>
      )}

      <div className="relative overflow-hidden rounded-xl border border-stroke-default bg-black">
        <canvas
          ref={canvasRef}
          tabIndex={0}
          className="block h-auto w-full outline-none"
          style={{ aspectRatio: stats.width > 0 ? `${stats.width} / ${stats.height}` : '16 / 9' }}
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
        {phase !== 'streaming' && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-white/50">
            {phase === 'idle' ? '点击上方按钮开始' : '等待画面…'}
          </div>
        )}
      </div>

      <p className="text-xs text-black/50 dark:text-white/50">
        画面通过硬件编码实时传输；点击画面即可接管键鼠，键盘事件会直接送到被控端。 浏览器需要支持
        WebCodecs（Chrome 94+ / Edge 94+）。
      </p>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
