// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { createSecureClientId } from '@ihui/shared/utils/client-id'
import { REMOTE_P2P_DISCONNECT_GRACE_MS } from '@ihui/shared/constants/remote-connection'
import { remoteEffectiveBitrateMbps } from '@ihui/shared/constants/remote-quality-controller'
import type { RemoteP2PState } from './use-remote-control-handler'

export interface RemoteQualityPreset {
  fps: number
  bitrateMbps: number
  width: number
}

interface RemoteP2PSignalingContext {
  lastDcAtRef: { current: number }
  linkRef: { current: 'relay' | 'trying' | 'p2p' }
  monitorRef: { current: number }
  p2pRef: { current: RemoteP2PState | null }
  qualityRef: { current: RemoteQualityPreset }
  sendStartRef: { current: (force?: boolean, rebuild?: boolean) => void }
  startSentAt: { current: number }
  transportRef: { current: 'avcc' | 'fmp4' }
  virtualCursorRef: { current: boolean }
  wsRef: { current: WebSocket | null }
  onDcUnit: (buffer: ArrayBuffer) => void
  setLatency: (value: number | null) => void
  setLinkState: (next: 'relay' | 'trying' | 'p2p') => void
}

export function useRemoteP2PSignaling(ctx: RemoteP2PSignalingContext) {
  const {
    lastDcAtRef,
    linkRef,
    monitorRef,
    p2pRef,
    qualityRef,
    sendStartRef,
    startSentAt,
    transportRef,
    virtualCursorRef,
    wsRef,
    onDcUnit,
    setLatency,
    setLinkState,
  } = ctx

  // P2P 首次打洞失败，或曾直连成功后偶发断开，都不能永久滞留在 WS 中继（中继单通道只有 25~30 帧）：
  // 2s→4s→8s→15s 退避自动重连直连，成功后清空计时与退避；用户重连/关页时由 WS
  // readyState 守卫自动失效，避免在旧连接上发送 p2p_offer。首次失败也必须重试：
  // 网络瞬时抖动/打洞偶发失败时，否则用户会一直停在高延迟中继上直到手动刷新。
  const p2pRetryTimerRef = React.useRef(0)
  const p2pRetryDelayRef = React.useRef(2000)
  const startP2PRef = React.useRef<() => void>(() => {})
  const clearP2PRetry = React.useCallback(() => {
    if (p2pRetryTimerRef.current) {
      window.clearTimeout(p2pRetryTimerRef.current)
      p2pRetryTimerRef.current = 0
    }
  }, [])
  const noteDirectConnected = React.useCallback(() => {
    p2pRetryDelayRef.current = 2000
    clearP2PRetry()
  }, [clearP2PRetry])
  const scheduleP2PRetry = React.useCallback(() => {
    if (p2pRetryTimerRef.current) return
    const delay = p2pRetryDelayRef.current
    p2pRetryTimerRef.current = window.setTimeout(() => {
      p2pRetryTimerRef.current = 0
      p2pRetryDelayRef.current = Math.min(delay * 2, 15000)
      const ws = wsRef.current
      if (!ws || ws.readyState !== WebSocket.OPEN) return
      if (linkRef.current !== 'relay') return
      startP2PRef.current()
    }, delay)
  }, [linkRef, wsRef])
  React.useEffect(() => clearP2PRetry, [clearP2PRetry])

  const startP2P = React.useCallback(() => {
    const ws = wsRef.current
    if (!ws || ws.readyState !== WebSocket.OPEN) return
    if (linkRef.current !== 'relay') return
    if (typeof RTCPeerConnection === 'undefined') return
    setLinkState('trying')

    const runAttempt = (fastLan: boolean) => {
      const activeWs = wsRef.current
      if (!activeWs || activeWs.readyState !== WebSocket.OPEN) {
        setLinkState('relay')
        return
      }
      const nonce = createSecureClientId()
      let pc: RTCPeerConnection
      try {
        pc = new RTCPeerConnection({
          // 快连尝试不带 STUN：同网段/同 Wi-Fi 下 host 候选毫秒级收齐、立即交换 SDP，
          // 直连从 6~9 秒压到 1 秒内；1.2 秒没连上再走带 STUN 的公网打洞，不丢蜂窝可用性。
          // STUN 只用国内可达的免费服务：海外 STUN 在部分网络超时会把收集拖满 3 秒。
          iceServers: fastLan
            ? []
            : [
                {
                  urls: [
                    'stun:stun.chat.bilibili.com:3478',
                    'stun:stun.miwifi.com:3478',
                    'stun:stun.douyucdn.cn:18000',
                  ],
                },
              ],
        })
      } catch {
        if (fastLan) {
          runAttempt(false)
          return
        }
        setLinkState('relay')
        scheduleP2PRetry()
        return
      }
      const video = pc.createDataChannel('video', { ordered: true })
      video.binaryType = 'arraybuffer'
      let settled = false
      let everConnected = false
      let lanTimer = 0
      let connectTimer = 0
      let directQualityAsked = false
      let rttTimer = 0
      let disconnectTimer = 0
      const clearLanTimer = () => {
        if (lanTimer) {
          window.clearTimeout(lanTimer)
          lanTimer = 0
        }
      }
      const clearConnectTimer = () => {
        if (connectTimer) {
          window.clearTimeout(connectTimer)
          connectTimer = 0
        }
      }
      const stopRttProbe = () => {
        if (rttTimer) {
          window.clearInterval(rttTimer)
          rttTimer = 0
        }
      }
      const clearDisconnectTimer = () => {
        if (disconnectTimer) {
          window.clearTimeout(disconnectTimer)
          disconnectTimer = 0
        }
      }
      const teardown = () => {
        settled = true
        clearLanTimer()
        clearConnectTimer()
        clearDisconnectTimer()
        stopRttProbe()
        if (p2pRef.current?.pc === pc) p2pRef.current = null
        try {
          video.close()
          input.close()
          pc.close()
        } catch {
          // 已经关了
        }
      }
      const upgradeToWan = () => {
        if (settled) return
        teardown()
        runAttempt(false)
      }
      const fallback = () => {
        if (settled) return
        // 直连首次打洞失败或偶发断开/假死后都在后台继续打洞，避免永远卡在
        // 25~30 帧的 WS 单通道中继。放在 p2pRef 归属检查之前：页面假死看门狗
        // 先清空 p2pRef 再关 pc，也要能触发恢复。
        scheduleP2PRetry()
        if (p2pRef.current?.pc !== pc) return
        teardown()
        setLatency(null)
        setLinkState('relay')
        // 曾经启用过高码率直连管线：回落中继必须立刻请求按安全档重建，防止继续硬推。
        if (directQualityAsked) {
          directQualityAsked = false
          sendStartRef.current(true, true)
        }
      }
      video.onmessage = (ev: MessageEvent) => {
        if (typeof ev.data !== 'string') onDcUnit(ev.data as ArrayBuffer)
      }
      const input = pc.createDataChannel('input', { ordered: true })
      p2pRef.current = { pc, video, input, nonce, segs: new Map() }
      // 直连通道真正打开后，再让被控端按当前档位重建高码率管线（原画 30Mbps）；
      // 协商/连接阶段先沿用中继安全档，避免失败回退时把 30Mbps 倒灌服务器。
      video.onopen = () => {
        if (settled || p2pRef.current?.pc !== pc || directQualityAsked) return
        everConnected = true
        noteDirectConnected()
        clearLanTimer()
        clearConnectTimer()
        directQualityAsked = true
        setLinkState('p2p')
        sendStartRef.current(true, true)
      }
      const probeRtt = () => {
        if (input.readyState !== 'open') return
        try {
          input.send(JSON.stringify({ type: '__rtt_ping', t: performance.now() }))
        } catch {
          // 通道刚断时发送失败，下一次状态回调会清理探针
        }
      }
      const rttSamples: number[] = []
      input.onmessage = (ev: MessageEvent) => {
        if (typeof ev.data !== 'string') return
        try {
          const msg = JSON.parse(ev.data) as { type?: string; t?: number }
          if (msg.type === '__rtt_pong' && typeof msg.t === 'number') {
            rttSamples.push(Math.max(0, Math.round(performance.now() - msg.t)))
            if (rttSamples.length > 3) rttSamples.shift()
            // 取最近 3 次的中位数：偶发一次调度毛刺不把显示数字顶到两位数，
            // 真实持续变慢时两次采样内仍会如实反映。
            const sorted = [...rttSamples].sort((a, b) => a - b)
            const median = sorted[(sorted.length - 1) >> 1]
            if (median !== undefined) setLatency(median)
          }
        } catch {
          // 非协议消息忽略
        }
      }
      pc.onconnectionstatechange = () => {
        if (settled) return
        const st = pc.connectionState
        if (st === 'connected') {
          everConnected = true
          noteDirectConnected()
          clearLanTimer()
          clearConnectTimer()
          clearDisconnectTimer()
          stopRttProbe()
          // 从连上这一刻重新计时：第一帧还在等关键帧，别让看门狗一上来就判死
          lastDcAtRef.current = Date.now()
          setLinkState('p2p')
          // 直连成功后用 DataChannel 探针显示真实 UDP 往返延迟，避免继续拿
          // 中继 WS ping 的几百毫秒数字误导用户；新采样前先清掉旧的中继读数。
          rttSamples.length = 0
          setLatency(null)
          probeRtt()
          rttTimer = window.setInterval(probeRtt, 1000)
        } else {
          stopRttProbe()
          if (st === 'failed' || st === 'closed') {
            if (fastLan && !everConnected) upgradeToWan()
            else fallback()
          } else if (st === 'disconnected') {
            // 弱网抖动给 2 秒自愈宽限；期间恢复 connected 不回落中继，超时仍断开再回退
            if (!disconnectTimer) {
              disconnectTimer = window.setTimeout(() => {
                disconnectTimer = 0
                if (!settled && p2pRef.current?.pc === pc && pc.connectionState !== 'connected') {
                  if (fastLan && !everConnected) upgradeToWan()
                  else fallback()
                }
              }, REMOTE_P2P_DISCONNECT_GRACE_MS)
            }
          }
        }
      }
      pc.onicecandidate = (ev) => {
        if (!ev.candidate || activeWs.readyState !== WebSocket.OPEN) return
        activeWs.send(JSON.stringify({ type: 'p2p_ice', nonce, candidate: ev.candidate.toJSON() }))
      }
      if (fastLan) {
        lanTimer = window.setTimeout(() => {
          lanTimer = 0
          if (!settled && !everConnected) upgradeToWan()
        }, 1200)
      } else {
        // 公网打洞 ICE 可能一直停在 connecting（既连不上也不报 failed），没有超时
        // 就会让 linkRef 永远停在 trying，后台重试也不再调度。6 秒未连通按失败回落。
        connectTimer = window.setTimeout(() => {
          connectTimer = 0
          if (!settled && !everConnected) fallback()
        }, 6000)
      }
      void (async () => {
        try {
          await pc.setLocalDescription(await pc.createOffer())
          const waitMs = fastLan ? 120 : 1500
          const stepMs = fastLan ? 20 : 50
          const deadline = Date.now() + waitMs
          while (pc.iceGatheringState !== 'complete' && Date.now() < deadline) {
            await new Promise((r) => setTimeout(r, stepMs))
          }
          if (settled || activeWs.readyState !== WebSocket.OPEN) return
          activeWs.send(
            JSON.stringify({
              type: 'p2p_offer',
              nonce,
              sdp: pc.localDescription?.sdp ?? '',
              ...(fastLan ? { fast: true } : {}),
            }),
          )
        } catch {
          if (fastLan && !everConnected) upgradeToWan()
          else fallback()
        }
      })()
    }

    runAttempt(true)
  }, [noteDirectConnected, onDcUnit, scheduleP2PRetry, setLatency, setLinkState])

  React.useEffect(() => {
    startP2PRef.current = startP2P
  }, [startP2P])

  /**
   * 发 start。force=false 时 1.5 秒内只发一次（paired 与 host_online 相邻到达会重复）；
   * force=true 用于"确认被控端已在房间里"的时机，必须真正发出去。
   * rebuild=true 表示请求被控端真正应用参数变化：AVCC 仅码率变化时由编码线程原地换编码器、
   * 不拆采集/缩放/转色管线；切画质/帧率/屏幕或连接首帧纠正旧管线参数时才停旧管线重建，
   * 避免切 60 帧被旧 30 帧管线挡住。
   */
  const sendStart = React.useCallback((force = false, rebuild = false) => {
    const ws = wsRef.current
    if (!ws || ws.readyState !== WebSocket.OPEN) return
    const now = Date.now()
    if (!force && now - startSentAt.current < 1500) return
    startSentAt.current = now
    const q = qualityRef.current
    // 链路封顶单一出口：只有确实处于 P2P 直连才按档位完整码率（原画 30Mbps）发 start，
    // 中继/协商中/回落一律压到共享安全档 8Mbps，避免被控端实际只按 8Mbps 编码而 ABR 还从 30 收缩。
    ws.send(
      JSON.stringify({
        type: 'start',
        codec: 'h264',
        bitrateMbps: remoteEffectiveBitrateMbps(q.bitrateMbps, linkRef.current === 'p2p'),
        fps: q.fps,
        // 0 = 原画不缩放；其余按宽度等比缩
        width: q.width,
        monitor: monitorRef.current,
        // 被控端据此选封装：avcc 出裸 NAL+9 字节头，fmp4 出 moof+mdat 分片
        transport: transportRef.current,
        // 光标模式只看被控端能力：被控电脑有真实系统鼠标时必须由被控端叠真实光标，
        // 只有被控端没有系统光标（非电脑设备）时，控制端才接管虚拟光标。
        clientCursor: virtualCursorRef.current,
        cursorMode: virtualCursorRef.current ? 'virtual' : 'system',
        // 只有当前确实处于 P2P 直连时，被控端才放开高码率档；中继端/回退态始终按安全档。
        direct: linkRef.current === 'p2p',
        // 声明支持按需关键帧请求：被控端才对 AVCC 启用帧内刷新（去掉每秒大 IDR 尖峰）；
        // fMP4 走 MSE 分片自带索引，不参与该协议，不发此标记兼容老被控端。
        ...(transportRef.current === 'avcc' ? { keyframeReq: true } : {}),
        ...(rebuild ? { rebuild: true } : {}),
      }),
    )
  }, [])

  React.useEffect(() => {
    sendStartRef.current = sendStart
  }, [sendStart])

  /** 播放一包系统声音：被控端已降到 24kHz 单声道 s16le，按游标顺序排进 AudioContext。 */

  return { startP2P, sendStart }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
