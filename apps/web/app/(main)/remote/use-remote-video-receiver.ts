// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import type { RemoteP2PState } from './use-remote-control-handler'
import { useRemoteP2PSignaling, type RemoteQualityPreset } from './use-remote-p2p-signaling'

interface RemoteVideoReceiverContext {
  bytesRef: { current: number }
  decoderRef: { current: VideoDecoder | null }
  framesRef: { current: number }
  lastDcAtRef: { current: number }
  lastFrameAtRef: { current: number }
  linkRef: { current: 'relay' | 'trying' | 'p2p' }
  monitorRef: { current: number }
  mseQueueRef: { current: ArrayBuffer[] }
  p2pRef: { current: RemoteP2PState | null }
  qualityRef: { current: RemoteQualityPreset }
  sendStartRef: { current: (force?: boolean, rebuild?: boolean) => void }
  startSentAt: { current: number }
  transportRef: { current: 'avcc' | 'fmp4' }
  wsRef: { current: WebSocket | null }
  flushMse: () => void
  setLatency: (value: number | null) => void
  setLinkState: (next: 'relay' | 'trying' | 'p2p') => void
}

export function useRemoteVideoReceiver(ctx: RemoteVideoReceiverContext) {
  const {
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
    wsRef,
    flushMse,
    setLatency,
    setLinkState,
  } = ctx

  const dropUntilKeyRef = React.useRef(false)

  const handleVideoBinary = React.useCallback(
    (buffer: ArrayBuffer) => {
      if (transportRef.current === 'fmp4') {
        // fMP4 分片：整块 append 给 SourceBuffer，由 MSE 解码播放
        bytesRef.current += buffer.byteLength
        mseQueueRef.current.push(buffer)
        // 最多压 24 片（约 0.4 秒），再多丢最旧的，防止内存被拖爆与延迟累积
        if (mseQueueRef.current.length > 24)
          mseQueueRef.current.splice(0, mseQueueRef.current.length - 24)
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
      const isKey = (flags & 1) !== 0
      // 60fps 基线：公网隧道抖动时帧会先停 1~2 秒再成批到达，解码器本身能快于
      // 实时把积压追回来（实测可到 100fps+）。旧上限 30 帧（0.5 秒）在这种突发下
      // 会误触「丢到下一个关键帧」，之后每个 GOP 都只解到零星几帧，页面长期掉到
      // 17~50fps。把硬上限抬到 240 帧（4 秒），让突发整批进入解码器追帧；只有
      // 真正持续积压超过 4 秒才进入跳过态，等关键帧且队列回落安全线后恢复。
      const DECODE_QUEUE_MAX = 240
      const DECODE_QUEUE_RESUME = 60
      if (dropUntilKeyRef.current) {
        if (!isKey || decoder.decodeQueueSize > DECODE_QUEUE_RESUME) return
        dropUntilKeyRef.current = false
      } else if (decoder.decodeQueueSize > DECODE_QUEUE_MAX) {
        dropUntilKeyRef.current = true
        return
      }
      const ptsMs = Number(view.getBigUint64(1, true))
      const data = new Uint8Array(buffer, 9)
      try {
        decoder.decode(
          new EncodedVideoChunk({
            type: isKey ? 'key' : 'delta',
            timestamp: ptsMs * 1000,
            duration: 16_666,
            data,
          }),
        )
      } catch {
        // 个别坏帧不打断整条流，等下一个关键帧
        dropUntilKeyRef.current = true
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
  const { startP2P, sendStart } = useRemoteP2PSignaling({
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
    setLatency,
    setLinkState,
  })

  return { handleVideoBinary, startP2P, sendStart }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
