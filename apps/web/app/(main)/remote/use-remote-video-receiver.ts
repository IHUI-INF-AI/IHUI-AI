// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { fmp4FragmentKind } from './remote-shared'
import type { RemoteP2PState } from './use-remote-control-handler'
import { useRemoteP2PSignaling, type RemoteQualityPreset } from './use-remote-p2p-signaling'

// fMP4 分片约 60 片/秒：120 片（约 2 秒）与 8MB 双上限，吸收手机主线程/GC 卡顿，
// 同时把排队字节控制在一部手机 MSE 配额的安全范围内。
const MSE_QUEUE_MAX_FRAGMENTS = 120
const MSE_QUEUE_MAX_BYTES = 8 * 1024 * 1024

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
  virtualCursorRef: { current: boolean }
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
    virtualCursorRef,
    wsRef,
    flushMse,
    setLatency,
    setLinkState,
  } = ctx

  const dropUntilKeyRef = React.useRef(false)
  const mseDropUntilKeyRef = React.useRef(false)
  const lastDecoderRef = React.useRef<VideoDecoder | null>(null)
  const lastKeyframeReqAtRef = React.useRef(0)

  // 被控端 AVCC 已改用 intra-refresh，不再有每秒周期 IDR：解码器新配、丢参考或队列
  // 超限时主动请求下一帧强制 IDR。P2P 就绪走 input 数据通道，否则走中继 WS；250ms
  // 节流只保留一条在途请求，等待期间继续逐帧重试防止请求丢失后永久等不到关键帧。
  const requestKeyframe = React.useCallback(() => {
    const now = Date.now()
    if (now - lastKeyframeReqAtRef.current < 250) return
    lastKeyframeReqAtRef.current = now
    const cur = p2pRef.current
    try {
      if (cur?.input?.readyState === 'open') {
        cur.input.send(JSON.stringify({ type: '__keyframe_req' }))
        return
      }
    } catch {
      /* P2P 通道刚断，回落到 WS 请求 */
    }
    try {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'keyframe_req' }))
      }
    } catch {
      /* WS 也不可用时等下一帧重试 */
    }
  }, [p2pRef, wsRef])

  const handleVideoBinary = React.useCallback(
    (buffer: ArrayBuffer) => {
      if (transportRef.current === 'fmp4') {
        // fMP4 分片：整块 append 给 SourceBuffer，由 MSE 解码播放
        bytesRef.current += buffer.byteLength
        const queue = mseQueueRef.current
        const kind = fmp4FragmentKind(buffer)
        if (kind === 'init') {
          // 初始化段永远排在队首；新一轮 init 到来时重置等关键帧状态
          mseDropUntilKeyRef.current = false
          queue.length = 0
          queue.push(buffer)
          flushMse()
        } else if (mseDropUntilKeyRef.current) {
          // 进入等关键帧态后继续跳过普通 P 帧，直到下一个关键帧重建参考链
          if (kind === 'key') {
            mseDropUntilKeyRef.current = false
            queue.push(buffer)
            flushMse()
          }
        } else {
          queue.push(buffer)
          let queuedBytes = 0
          for (const frag of queue) queuedBytes += frag.byteLength
          if (queue.length > MSE_QUEUE_MAX_FRAGMENTS || queuedBytes > MSE_QUEUE_MAX_BYTES) {
            // 旧逻辑超过 24 片（0.4 秒）就直接丢弃最旧分片：一旦丢的是关键帧或参考帧，
            // 后续整段 GOP 都缺参考，手机卡到下一秒关键帧。这里改为整段清空（保留尚未
            // append 的初始化段），从下一个关键帧重新建立参考链，绝不把半截 GOP 硬塞给 MSE。
            const pendingInit = queue.find((frag) => fmp4FragmentKind(frag) === 'init')
            queue.length = 0
            if (pendingInit) queue.push(pendingInit)
            if (kind === 'key') {
              queue.push(buffer)
            } else {
              mseDropUntilKeyRef.current = true
            }
            flushMse()
          } else {
            flushMse()
          }
        }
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
      if (lastDecoderRef.current !== decoder) {
        // 刚配好（或主机重建管线换了）的新解码器必须先拿到 IDR，不能喂 delta。
        lastDecoderRef.current = decoder
        dropUntilKeyRef.current = true
      }
      if (dropUntilKeyRef.current) {
        if (!isKey || decoder.decodeQueueSize > DECODE_QUEUE_RESUME) {
          requestKeyframe()
          return
        }
        dropUntilKeyRef.current = false
      } else if (decoder.decodeQueueSize > DECODE_QUEUE_MAX) {
        dropUntilKeyRef.current = true
        requestKeyframe()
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
        // 个别坏帧不打断整条流，等关键帧并向被控端请求新 IDR
        dropUntilKeyRef.current = true
        requestKeyframe()
      }
    },
    [flushMse, requestKeyframe],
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
      // 零拷贝：直接持有原分片缓冲的 8 字节后视图，收齐时只做一次整帧拼接；
      // 旧写法每个 4KB 分片都 slice 复制一份，30Mbps 下每秒近千次额外分配会拖慢手机主线程。
      entry.parts[idx] = new Uint8Array(buffer, 8)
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
    virtualCursorRef,
    wsRef,
    onDcUnit,
    setLatency,
    setLinkState,
  })

  return { handleVideoBinary, startP2P, sendStart }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
