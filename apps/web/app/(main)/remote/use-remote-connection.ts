// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import {
  REMOTE_CONNECT_TIMEOUT_MS,
  REMOTE_PAIR_INVALID_GRACE_MS,
  REMOTE_PING_TIMEOUT_MS,
  drainRemoteInput,
  remoteReconnectDelay,
} from '@ihui/shared/constants/remote-connection'
import {
  isValidRemotePairCode,
  normalizeRemotePairCode,
} from '@ihui/shared/constants/remote-pairing'
import { fetchApi } from '@/lib/api'
import { friendlyError, wsBaseUrl, type Phase } from './remote-shared'
import type { SetStateLike } from './use-remote-control-handler'

interface RemoteConnectionContext {
  connectModeRef: { current: 'ticket' | 'pair' }
  inputQueueRef: { current: unknown[] }
  connectRef: { current: (targetDeviceId?: string) => Promise<void> }
  lastFrameAtRef: { current: number }
  lastPongAtRef: { current: number }
  linkRef: { current: 'relay' | 'trying' | 'p2p' }
  manualCloseRef: { current: boolean }
  phaseRef: { current: Phase }
  pingTimerRef: { current: number }
  reconnectTimerRef: { current: number }
  retryCountRef: { current: number }
  startSentAt: { current: number }
  targetDeviceIdRef: { current: string }
  wsRef: { current: WebSocket | null }
  handleControl: (msg: Record<string, unknown>) => void
  handleVideoBinary: (buffer: ArrayBuffer) => void
  sendStart: (force?: boolean) => void
  teardown: () => void
  tr: (key: string, values?: Record<string, string | number>) => string
  setCssRotate: SetStateLike<boolean>
  setLatency: SetStateLike<number | null>
  setMessage: SetStateLike<string>
  setPhase: SetStateLike<Phase>
}

export function useRemoteConnection(ctx: RemoteConnectionContext) {
  const {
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
  } = ctx

  // 连接码模式断线自愈（2026-12-29）：首次连上以服务端下发 paired 为准确认真的换码成功；
  // 已建立过的连接掉线后，沿同一枚协助码按共享退避自动重连，不再只停在「连接已关闭」。
  const pairEstablishedRef = React.useRef(false)
  const lastPairCodeRef = React.useRef('')
  // 首次连就 4003 也可能只是被控端/API 切流期间还没重新登记同码，给一段宽限自动重试；
  // 只有持续 4003 超过宽限才判定连接码真的失效。
  const pairInvalidSinceRef = React.useRef(0)
  const connectTimeoutRef = React.useRef(0)
  const connectWithCodeRef = React.useRef<(raw: string) => void>(() => {})

  const onMessage = React.useCallback(
    (ev: MessageEvent) => {
      if (typeof ev.data === 'string') {
        try {
          const parsed = JSON.parse(ev.data) as Record<string, unknown>
          if (parsed.type === 'paired' && connectModeRef.current === 'pair') {
            pairEstablishedRef.current = true
            pairInvalidSinceRef.current = 0
            retryCountRef.current = 0
          }
          if (parsed.type === 'pong') lastPongAtRef.current = Date.now()
          handleControl(parsed)
        } catch {
          // 非 JSON 控制消息直接忽略
        }
        return
      }
      const buffer = ev.data as ArrayBuffer
      // P2P 在线时帧只认 DataChannel（WS 上的兜底帧丢掉，避免双解码）
      if (linkRef.current === 'p2p') return
      handleVideoBinary(buffer)
      // 被控端重连后服务端可能漏发 ready，但视频帧已经从中继恢复：收到帧就把
      // 状态从「等待」拉回「传输中」，避免画面已在动、操作台却全部禁用。
      if (phaseRef.current === 'waiting') {
        setPhase('streaming')
        setMessage('')
      }
    },
    [handleControl, handleVideoBinary, setMessage, setPhase],
  )

  // 控制端通用开流：拿到 URL 就建 WS（票据连与连接码连共用同一套收发）
  const openViewer = React.useCallback(
    (url: string, failHint: string) => {
      // 新连接建立：解除手动标记，允许断线自愈接管
      manualCloseRef.current = false
      let ws: WebSocket
      try {
        ws = new WebSocket(url)
      } catch {
        wsRef.current = null
        if (connectModeRef.current === 'pair') {
          // 协助码首次建连时浏览器若瞬时抛错（网络切换等），同样走退避自愈，
          // 不能停在 error 态让连接码模式的巡检停止重试。
          if (!reconnectTimerRef.current) {
            const attempt = retryCountRef.current
            retryCountRef.current = attempt + 1
            setPhase('waiting')
            setMessage(tr('reconnectInProgress'))
            reconnectTimerRef.current = window.setTimeout(() => {
              reconnectTimerRef.current = 0
              void connectRef.current()
            }, remoteReconnectDelay(attempt))
          }
          return
        }
        setPhase('error')
        setMessage(failHint)
        return
      }
      ws.binaryType = 'arraybuffer'
      wsRef.current = ws
      let closeFallbackTimer = 0
      const clearConnectTimeout = () => {
        if (connectTimeoutRef.current) {
          window.clearTimeout(connectTimeoutRef.current)
          connectTimeoutRef.current = 0
        }
        if (closeFallbackTimer) {
          window.clearTimeout(closeFallbackTimer)
          closeFallbackTimer = 0
        }
      }
      clearConnectTimeout()
      // 握手可能被反代/边缘挂住永远不返回 onclose：10 秒仍未 OPEN 就主动放弃，交给 onclose 自愈。
      connectTimeoutRef.current = window.setTimeout(() => {
        connectTimeoutRef.current = 0
        if (wsRef.current === ws && ws.readyState === WebSocket.CONNECTING) {
          try {
            ws.close()
          } catch {
            // 关闭失败由下面的兜底继续处理
          }
          // 极少数环境 close 后不派发 close 事件：2 秒后仍未 OPEN 就人工触发同一条自愈路径
          closeFallbackTimer = window.setTimeout(() => {
            closeFallbackTimer = 0
            if (wsRef.current === ws && ws.readyState !== WebSocket.OPEN) {
              try {
                ws.onclose?.call(ws, new CloseEvent('close', { code: 1006 }))
              } catch {
                // 通知失败由页面巡检兜底
              }
            }
          }, 2000)
        }
      }, REMOTE_CONNECT_TIMEOUT_MS)
      ws.onopen = () => {
        // 旧连接迟到的 open 事件绝不能再改当前界面状态
        if (wsRef.current !== ws) return
        clearConnectTimeout()
        setPhase('waiting')
        startSentAt.current = 0
        // 等待画面从这里重新计时：断线巡检别把「刚连上还没出帧」当成等太久
        lastFrameAtRef.current = Date.now()
        lastPongAtRef.current = Date.now()
        sendStart()
        // 连接恢复后把断线期间按序暂存的输入一次冲刷掉（队列本身有界，最多 200 条）
        const pendingInputs = drainRemoteInput(inputQueueRef.current)
        for (const event of pendingInputs) {
          try {
            ws.send(JSON.stringify({ type: 'input', event }))
          } catch {
            break
          }
        }
        // 连上就问显示器列表，并每 2 秒 ping 一次算往返延迟
        ws.send(JSON.stringify({ type: 'monitors_get' }))
        if (pingTimerRef.current) window.clearInterval(pingTimerRef.current)
        pingTimerRef.current = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping', t: performance.now() }))
          }
        }, 2000)
        setLatency(null)
      }
      ws.onmessage = (ev) => {
        if (wsRef.current !== ws) return
        onMessage(ev)
      }
      ws.onerror = () => {
        if (wsRef.current !== ws) return
        setMessage(failHint)
      }
      ws.onclose = (e) => {
        // 已切到新连接后旧 socket 迟到的 close 不得干扰新连接状态或重复排重连
        if (wsRef.current !== ws) return
        clearConnectTimeout()
        wsRef.current = null
        if (pingTimerRef.current) {
          window.clearInterval(pingTimerRef.current)
          pingTimerRef.current = 0
        }
        if (phaseRef.current === 'idle') return
        // P2P 已接管时中继断开不算故障：视频/输入都走 DataChannel，中继只
        // 剩延迟统计。别把正常画面报成「连接已关闭」（2026-12-09 真机实报：
        // 画面在播、UI 却挂着连接异常）。
        if (linkRef.current === 'p2p') return
        // 手动断开（点「断开」）不重连；票据/连接码两种模式断线都按共享退避自动重连，
        // 不能把用户停在一个不会再动的「连接异常」上（2026-12-29 连接码模式补齐）。
        if (manualCloseRef.current) return
        const mode = connectModeRef.current
        let pairRetryHint = ''
        if (mode === 'pair' && e.code === 4003) {
          // 服务端兑换即删，被控端重启/API 蓝绿切流后重新登记同码需要几秒；
          // 首次打开/刷新撞上切流也会先吃 4003。宽限期内继续自动重试，不能立刻判过期。
          if (!pairInvalidSinceRef.current) pairInvalidSinceRef.current = Date.now()
          if (Date.now() - pairInvalidSinceRef.current >= REMOTE_PAIR_INVALID_GRACE_MS) {
            // 2026-12-29 实修：超过宽限也不能停！被控端重启/长时间部署后同码会重新登记，
            // 页面只要没手动断开就保持 waiting 继续无限重试；仅提示连接码可能已更新。
            pairRetryHint = tr('pairInvalidExpired')
          }
        }
        if (!reconnectTimerRef.current) {
          const attempt = retryCountRef.current
          retryCountRef.current = attempt + 1
          const delay = remoteReconnectDelay(attempt)
          setPhase('waiting')
          setMessage(pairRetryHint || tr('reconnectInProgress'))
          reconnectTimerRef.current = window.setTimeout(() => {
            reconnectTimerRef.current = 0
            void connectRef.current()
          }, delay)
          return
        }
        setPhase('error')
        setMessage((prev) => prev || tr('connectionClosed', { code: e.code }))
      }
    },
    [onMessage, sendStart, tr],
  )

  // 每次 connect/disconnect 递增：取票是异步的，若用户在等待期间点了断开，
  // 迟到的票据不能又偷偷建出一条连接（此前会出现「断开后又连上」的怪现象）。
  const connectSeqRef = React.useRef(0)

  const connect = React.useCallback(
    async (targetDeviceId?: string) => {
      connectModeRef.current = 'ticket'
      pairEstablishedRef.current = false
      pairInvalidSinceRef.current = 0
      lastPairCodeRef.current = ''
      if (targetDeviceId) targetDeviceIdRef.current = targetDeviceId
      connectSeqRef.current += 1
      const seq = connectSeqRef.current
      teardown()
      // teardown 会把「手动断开」标记置位（用于压住旧 socket 的 onclose），
      // 这次是自动/主动重连，取票据失败时也要让下方巡检能继续接手重试。
      manualCloseRef.current = false
      setPhase('connecting')
      setMessage('')
      try {
        const res = await fetchApi<{ wsToken: string; expiresIn: number }>('/ws/ticket', {
          method: 'POST',
          // 切流/上游无响应时不能永远卡在「连接中」：8 秒拿不到票就交给自愈巡检下一轮重试。
          timeoutMs: 8000,
        })
        if (seq !== connectSeqRef.current) return
        // 未登录/票据被拒时后端可能回 `{code:0,data:null}`：必须判空再取，
        // 否则这里抛 `Cannot read properties of null`，界面只剩一句看不懂的英文报错。
        const ticket = res.success ? res.data?.wsToken : undefined
        if (!ticket) {
          throw new Error(res.success ? tr('ticketNeedsLogin') : res.error || tr('ticketFailed'))
        }
        const pick = targetDeviceId ? `&deviceId=${encodeURIComponent(targetDeviceId)}` : ''
        openViewer(
          `${wsBaseUrl()}/ws/remote?role=viewer&token=${encodeURIComponent(ticket)}${pick}`,
          tr('connectionErrorHint'),
        )
      } catch (e) {
        if (seq !== connectSeqRef.current) return
        setPhase('error')
        setMessage(friendlyError(e) || tr('connectFailed'))
      }
    },
    [openViewer, teardown],
  )

  // 免密协助：不登录也能连 —— 用对方屏幕上那组 8 位连接码换通道
  const connectWithCode = React.useCallback(
    (raw: string) => {
      const prevMode = connectModeRef.current
      connectModeRef.current = 'pair'
      connectSeqRef.current += 1
      const code = normalizeRemotePairCode(raw)
      if (!isValidRemotePairCode(code)) {
        lastPairCodeRef.current = ''
        pairEstablishedRef.current = false
        pairInvalidSinceRef.current = 0
        setPhase('error')
        setMessage(tr('pairFormatInvalid'))
        return
      }
      // 同一枚码的自动重连沿用已建立标记与重试计数；换新码或从票据模式切过来时重置
      if (prevMode !== 'pair' || lastPairCodeRef.current !== code) {
        pairEstablishedRef.current = false
        pairInvalidSinceRef.current = 0
        retryCountRef.current = 0
      }
      lastPairCodeRef.current = code
      teardown()
      setPhase('connecting')
      setMessage('')
      openViewer(
        `${wsBaseUrl()}/ws/remote?role=viewer&pair=${encodeURIComponent(code)}`,
        tr('pairInvalidExpired'),
      )
    },
    [openViewer, teardown],
  )

  React.useEffect(() => {
    connectWithCodeRef.current = connectWithCode
  }, [connectWithCode])

  // 统一重连入口：页面上的冻屏/回前台/网络恢复巡检只调 connectRef.current()，
  // 由这里按当前模式分发到票据连接或同一枚协助码连接，避免连接码模式被误切回票据。
  React.useEffect(() => {
    connectRef.current = async (targetDeviceId?: string) => {
      if (connectModeRef.current === 'pair' && lastPairCodeRef.current) {
        connectWithCodeRef.current(lastPairCodeRef.current)
        return
      }
      await connect(targetDeviceId)
    }
  }, [connect])

  const disconnect = React.useCallback(() => {
    connectSeqRef.current += 1
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'stop' }))
    }
    if (reconnectTimerRef.current) {
      window.clearTimeout(reconnectTimerRef.current)
      reconnectTimerRef.current = 0
    }
    if (connectTimeoutRef.current) {
      window.clearTimeout(connectTimeoutRef.current)
      connectTimeoutRef.current = 0
    }
    targetDeviceIdRef.current = ''
    retryCountRef.current = 0
    inputQueueRef.current.length = 0
    pairEstablishedRef.current = false
    pairInvalidSinceRef.current = 0
    lastPairCodeRef.current = ''
    teardown()
    setPhase('idle')
    setMessage('')
    setCssRotate(false)
  }, [teardown])

  // 心跳超时：票据模式通道 OPEN 但超过阈值没有任何 pong，判定为假死连接并主动关闭，
  // 让 onclose 统一走退避重连；P2P 已接管时仅信令卡住不影响直连画面，不误杀。
  React.useEffect(() => {
    const timer = window.setInterval(() => {
      if (manualCloseRef.current) return
      if (linkRef.current === 'p2p') return
      if (phaseRef.current === 'idle' || phaseRef.current === 'connecting') return
      const ws = wsRef.current
      if (!ws || ws.readyState !== WebSocket.OPEN) return
      const last = Math.max(lastPongAtRef.current, lastFrameAtRef.current)
      if (!last || Date.now() - last <= REMOTE_PING_TIMEOUT_MS) return
      try {
        ws.close()
      } catch {
        // 已关闭则由巡检兜底
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  React.useEffect(
    () => () => {
      if (connectTimeoutRef.current) {
        window.clearTimeout(connectTimeoutRef.current)
        connectTimeoutRef.current = 0
      }
    },
    [],
  )

  return { connect, connectWithCode, disconnect }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
