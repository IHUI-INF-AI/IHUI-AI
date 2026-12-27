// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​

'use client'

import * as React from 'react'
import { createSecureClientId } from '@ihui/shared/utils/client-id'
import { REMOTE_P2P_DISCONNECT_GRACE_MS } from '@ihui/shared/constants/remote-connection'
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
  sendStartRef: { current: (force?: boolean) => void }
  startSentAt: { current: number }
  transportRef: { current: 'avcc' | 'fmp4' }
  wsRef: { current: WebSocket | null }
  onDcUnit: (buffer: ArrayBuffer) => void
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
    wsRef,
    onDcUnit,
    setLinkState,
  } = ctx

  const startP2P = React.useCallback(() => {
    const ws = wsRef.current
    if (!ws || ws.readyState !== WebSocket.OPEN) return
    if (linkRef.current !== 'relay') return
    if (typeof RTCPeerConnection === 'undefined') return
    setLinkState('trying')
    const nonce = createSecureClientId()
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
    let disconnectTimer = 0
    const clearDisconnectTimer = () => {
      if (disconnectTimer) {
        window.clearTimeout(disconnectTimer)
        disconnectTimer = 0
      }
    }
    const fallback = () => {
      clearDisconnectTimer()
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
        clearDisconnectTimer()
        // 从连上这一刻重新计时：第一帧还在等关键帧，别让看门狗一上来就判死
        lastDcAtRef.current = Date.now()
        setLinkState('p2p')
      } else if (st === 'failed' || st === 'closed') {
        fallback()
      } else if (st === 'disconnected') {
        // 弱网抖动给 2 秒自愈宽限；期间恢复 connected 不回落中继，超时仍断开再回退
        if (!disconnectTimer) {
          disconnectTimer = window.setTimeout(() => {
            disconnectTimer = 0
            if (p2pRef.current?.pc === pc && pc.connectionState !== 'connected') fallback()
          }, REMOTE_P2P_DISCONNECT_GRACE_MS)
        }
      }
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

  return { startP2P, sendStart }
}
