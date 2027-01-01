// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import {
  isRemoteClipboardTextAllowed,
  isRemoteClipboardTextTooLarge,
} from '@ihui/shared/constants/remote-clipboard'
import { createSha256, type Sha256Hasher } from '@ihui/shared/utils/sha256'
import {
  base64ToBytes,
  type MonitorInfo,
  type Phase,
  type RemoteDownloadSink,
  type RemoteUploadAckState,
} from './remote-shared'

export type SetStateLike<T> = (value: T | ((prev: T) => T)) => void

export interface RemoteTermLine {
  id: number
  kind: 'cmd' | 'out' | 'err'
  text: string
}

export interface RemoteTransferState {
  name: string
  pct: number
  note: string
}

export interface RemoteDownloadRefState {
  id: string
  name: string
  size: number
  received: number
  parts: Uint8Array[]
  hasher?: Sha256Hasher
  sink?: RemoteDownloadSink
  writeChain?: Promise<void>
  writeError?: unknown
}

export interface RemoteP2PState {
  pc: RTCPeerConnection
  video: RTCDataChannel
  input: RTCDataChannel
  nonce: string
  segs: Map<number, { parts: Array<Uint8Array | null>; got: number; at: number }>
}

interface RemoteControlHandlerContext {
  audioOnRef: { current: boolean }
  decoderRef: { current: VideoDecoder | null }
  downloadRef: { current: RemoteDownloadRefState | null }
  downloadSinkRef: { current: RemoteDownloadSink | null }
  uploadAckRef: { current: RemoteUploadAckState | null }
  setDownloading: SetStateLike<boolean>
  lastFrameAtRef: { current: number }
  linkRef: { current: 'relay' | 'trying' | 'p2p' }
  monitorRef: { current: number }
  p2pRef: { current: RemoteP2PState | null }
  retryCountRef: { current: number }
  termSeqRef: { current: number }
  transportRef: { current: 'avcc' | 'fmp4' }
  onFrame: (frame: VideoFrame) => void
  onViewerCongested: () => void
  playAudioChunk: (b64: string) => void
  applyHostCursorCapability: (hasSystemCursor: boolean) => void
  sendStart: (force?: boolean, rebuild?: boolean) => void
  setLinkState: (next: 'relay' | 'trying' | 'p2p') => void
  setupMse: (codec: string) => void
  startP2P: () => void
  tr: (key: string, values?: Record<string, string | number>) => string
  setAudioOn: SetStateLike<boolean>
  setCaps: SetStateLike<string[]>
  setLatency: SetStateLike<number | null>
  setMessage: SetStateLike<string>
  setMonitor: SetStateLike<number>
  setMonitors: SetStateLike<MonitorInfo[]>
  setPhase: SetStateLike<Phase>
  setTermLines: SetStateLike<RemoteTermLine[]>
  setTransfer: SetStateLike<RemoteTransferState | null>
}

export function useRemoteControlHandler(ctx: RemoteControlHandlerContext) {
  const {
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
    onViewerCongested,
    playAudioChunk,
    applyHostCursorCapability,
    sendStart,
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
  } = ctx
  // 会话启动合并：先发起同网段快连，500ms 后再补中继 start。同网段 P2P 实测 0.4 秒
  // 内视频通道就绪，video.onopen 会直接按直连高码率发 start，只启动一条 30Mbps 管线；
  // 省掉「先起 8Mbps 中继管线 → 马上拆掉重建 30Mbps」的无谓切换与画面闪断。
  // 非同网段/快连失败时 500ms 后照常按安全档启动中继，用户几乎无感。
  const relayStartTimerRef = React.useRef<number | null>(null)
  const cancelRelayStart = React.useCallback(() => {
    if (relayStartTimerRef.current !== null) {
      window.clearTimeout(relayStartTimerRef.current)
      relayStartTimerRef.current = null
    }
  }, [])
  const startSession = React.useCallback(() => {
    cancelRelayStart()
    startP2P()
    relayStartTimerRef.current = window.setTimeout(() => {
      relayStartTimerRef.current = null
      // P2P 已就绪时 video.onopen 已发过直连高码率 start，不再补发中继安全档。
      if (linkRef.current === 'p2p') return
      sendStart(true, true)
    }, 500)
  }, [cancelRelayStart, linkRef, sendStart, startP2P])
  React.useEffect(() => cancelRelayStart, [cancelRelayStart])
  // 被控端对重复 start 会补发同一份解码参数（ready）。旧逻辑每收到一次 ready 都关掉
  // 旧解码器重建，冻屏看门狗补发 start 时就会变成「重建解码器→等关键帧→4 秒无帧→
  // 再补发 start」的自锁死循环，HUD 只剩 0~1 帧。这里记住当前解码器配置，同一配置的
  // 重复 ready 只刷新状态、不重建解码器，让已建立的解码器继续吃后续帧。
  const decoderConfigRef = React.useRef('')
  // 被控端掉线/重连时旧 P2P 通道已经不可用：必须主动销毁并回到中继态，
  // 否则 host_online 里的 startP2P 会因 linkRef 还是 p2p 直接返回，页面卡在
  // 「等待被控端」而画面其实已经在中继上恢复。
  const closeP2P = React.useCallback(() => {
    const p2p = p2pRef.current
    p2pRef.current = null
    setLinkState('relay')
    setLatency(null)
    if (p2p) {
      try {
        p2p.video.close()
        p2p.input.close()
        p2p.pc.close()
      } catch {
        // 已经关了
      }
    }
  }, [p2pRef, setLatency, setLinkState])
  return React.useCallback(
    (msg: Record<string, unknown>) => {
      const kind = String(msg.type ?? '')
      if (kind === 'ready') {
        // 被控端能力自描述：本机支持哪些远端能力，按它决定面板里哪些按钮可用
        if (Array.isArray(msg.caps)) setCaps((msg.caps as unknown[]).map(String))
        const codec = String(msg.codec ?? 'avc1.42E01E')
        if (String(msg.transport ?? '') === 'fmp4' || transportRef.current === 'fmp4') {
          // 手机端没有 WebCodecs：用 MSE 播被控端打好的 fMP4 分片
          setupMse(codec)
          // 新一轮推流真正开始（重建解码管线）才重置冻屏看门狗基准；重复 ready
          // 紧随 start 补发而来，若每次都重置基准，「4 秒补发 start→收到 ready→
          // 再等 4 秒」会无限续命，8 秒整条重连永远触发不了。
          lastFrameAtRef.current = Date.now()
          retryCountRef.current = 0
          setPhase('streaming')
          setMessage('')
          return
        }
        const description = base64ToBytes(String(msg.description ?? ''))
        const decoderConfig = `${codec}|${String(msg.description ?? '')}`
        const existingDecoder = decoderRef.current
        if (
          existingDecoder &&
          existingDecoder.state === 'configured' &&
          decoderConfigRef.current === decoderConfig
        ) {
          // 主机会在收到重复 start 时原样补发 ready；同一配置不重建解码器，避免把
          // 正在解码的队列清空后一直卡在等关键帧。这里也不重置 lastFrameAtRef：
          // 解码器没换却长期没帧时，必须让 8 秒重连看门狗继续计时。
          setPhase('streaming')
          setMessage('')
          return
        }
        // 重复 ready（主机重建管线/重连）且配置变化时先关掉旧解码器，避免残留硬解实例吃显存与解码队列
        try {
          decoderRef.current?.close()
        } catch {
          /* 已关闭 */
        }
        decoderRef.current = null
        const decoder = new VideoDecoder({
          output: onFrame,
          error: (e) => {
            setPhase('error')
            setMessage(tr('decoderError', { error: String(e) }))
          },
        })
        // VP8/VP9 这类编码不需要 avcC 描述，只有 H.264/HEVC 才带
        decoder.configure({
          codec,
          ...(description.length ? { description } : {}),
          optimizeForLatency: true,
          // 60fps 链路优先交给 GPU 硬件解码，避免软件解码在满负载机器上拖慢队列。
          // 这是偏好项：浏览器没有可用硬解时会自动回退软解，不会配置失败。
          hardwareAcceleration: 'prefer-hardware',
        })
        decoderConfigRef.current = decoderConfig
        decoderRef.current = decoder
        lastFrameAtRef.current = Date.now()
        retryCountRef.current = 0
        setPhase('streaming')
        setMessage('')
        return
      }
      if (kind === 'paired') {
        if (!msg.hostOnline) {
          cancelRelayStart()
          closeP2P()
          setMessage(tr('waitingHost'))
        } else {
          // 老服务端不带 hasSystemCursor 时按桌面被控端处理（显示真实系统光标），
          // 只有明确上报无系统光标的设备才启用控制端虚拟光标。
          applyHostCursorCapability(msg.hasSystemCursor !== false)
          // 被控端可能在我们连上之后才进来，这时必须补发一次 start，
          // 否则最早的 start 会被服务端直接丢掉（被控端还不在房间里）。
          // rebuild=true：若被控端还挂着旧参数管线（如 30fps），连接首帧就纠正到 60fps。
          // 先打洞再延时补 start：同网段直连上直接按直连高码率起唯一一条管线。
          startSession()
        }
        return
      }
      if (kind === 'viewer_joined') {
        // 服务端把"有控制端加入"回推过来时同样补 start（sendStart 内部去重）。
        // 快连尝试进行中时交给 startSession 的定时器/video.onopen，避免抢跑 8Mbps 重建。
        if (linkRef.current !== 'trying') sendStart()
        return
      }
      if (kind === 'host_online') {
        applyHostCursorCapability(msg.hasSystemCursor !== false)
        // 被控端上线：旧直连已随上一轮连接失效，先清掉再立刻补发 start 并重新打洞
        closeP2P()
        setMessage('')
        setPhase('waiting')
        startSession()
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
              // 协商失败也要释放旧连接并立刻恢复中继推流；关掉的 pc 会触发
              // onconnectionstatechange → fallback 自动按退避重新打洞，不能只留空壳。
              try {
                cur.video.close()
                cur.input.close()
                cur.pc.close()
              } catch {
                // 已经关了
              }
              sendStart(true, true)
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
        // 新连接一上线自动挂回）；旧 P2P 一并销毁，回来时重新协商。
        cancelRelayStart()
        closeP2P()
        setMessage(tr('hostOfflineWait'))
        setPhase('waiting')
        return
      }
      if (kind === 'viewer_congested') {
        // 公网中继发送缓冲首次超限：不等帧率连续低两个窗口和冷却，立即按共享 ABR 收缩码率。
        onViewerCongested()
        return
      }
      if (kind === 'pong') {
        // 直连已接管时延迟由 DataChannel 探针回报，中继 WS 的往返时延
        //（经云端中转常达几百毫秒）不能再覆盖真实直连读数。
        if (linkRef.current === 'p2p') return
        const t = Number(msg.t ?? 0)
        if (t > 0) setLatency(Math.max(0, Math.round(performance.now() - t)))
        return
      }
      if (kind === 'monitors') {
        const list = Array.isArray(msg.list) ? (msg.list as MonitorInfo[]) : []
        setMonitors(list)
        // 列表里没有当前选中的那块屏（拔掉外接屏、换了被控设备）就回落到第一块：
        // 否则会一直带着失效的 monitor 发 start，被控端每次都得拒一遍。
        const first = list[0]
        if (first && !list.some((m) => m.index === monitorRef.current)) {
          monitorRef.current = first.index
          setMonitor(first.index)
        }
        return
      }
      if (kind === 'clipboard') {
        const text = String(msg.text ?? '')
        if (isRemoteClipboardTextTooLarge(text)) {
          setMessage(tr('clipboardTooLarge'))
          return
        }
        if (isRemoteClipboardTextAllowed(text)) {
          void navigator.clipboard?.writeText(text).catch(() => {
            setMessage(tr('clipboardWriteBlocked'))
          })
        }
        return
      }
      if (kind === 'clipboard_ack') {
        if (!msg.ok) {
          setMessage(
            msg.error === 'too_large' ? tr('clipboardTooLarge') : tr('clipboardWriteRejected'),
          )
        }
        return
      }
      if (kind === 'audio') {
        playAudioChunk(String(msg.data ?? ''))
        return
      }
      if (kind === 'audio_error') {
        setAudioOn(false)
        audioOnRef.current = false
        setMessage(String(msg.message ?? tr('audioUnavailable')))
        return
      }
      if (kind === 'screen_error') {
        // 被控端如实拒绝（例：Android 只允许共享主屏，切不到第 2 块屏），
        // 不静默吞掉，否则用户点了显示器按钮看不到任何反馈。
        setMessage(String(msg.message ?? tr('screenSwitchRejected')))
        return
      }
      if (kind === 'term_output' || kind === 'term_error') {
        const failed = kind === 'term_error' || !Boolean(msg.ok)
        const body =
          kind === 'term_error' || !Boolean(msg.ok)
            ? String(msg.message ?? tr('termFailed'))
            : [String(msg.stdout ?? ''), String(msg.stderr ?? '')]
                .filter((s) => s.trim())
                .join('\n')
                .trim() || tr('termNoOutput')
        const tail =
          kind === 'term_output' && Boolean(msg.ok)
            ? `\n${tr('termExitSummary', { code: Number(msg.code ?? 0), ms: Number(msg.ms ?? 0) })}`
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
        const name = String(msg.name ?? tr('downloadFile'))
        const size = Number(msg.size ?? 0)
        const sink = downloadSinkRef.current ?? undefined
        downloadSinkRef.current = null
        downloadRef.current = {
          id,
          name,
          size,
          received: 0,
          parts: [],
          hasher: createSha256(),
          sink,
          writeChain: sink ? Promise.resolve() : undefined,
        }
        setTransfer({
          name,
          pct: 0,
          note: tr('receivingFile', { mb: (size / 1024 / 1024).toFixed(1) }),
        })
        setDownloading(true)
        return
      }
      if (kind === 'file_chunk') {
        const cur = downloadRef.current
        if (!cur) return
        const chunk = base64ToBytes(String(msg.data ?? ''))
        cur.received += chunk.length
        cur.hasher?.update(chunk)
        if (cur.sink) {
          const sink = cur.sink
          cur.writeChain = (cur.writeChain ?? Promise.resolve())
            .then(() => sink.writable.write(chunk))
            .catch((err: unknown) => {
              cur.writeError = err
            })
        } else {
          cur.parts.push(chunk)
        }
        const pct = cur.size > 0 ? Math.min(100, Math.round((cur.received / cur.size) * 100)) : 0
        setTransfer({ name: cur.name, pct, note: tr('retrieving') })
        return
      }
      if (kind === 'file_end') {
        const cur = downloadRef.current
        downloadRef.current = null
        if (!cur) return
        void (async () => {
          if (cur.writeChain) {
            try {
              await cur.writeChain
            } catch (err) {
              cur.writeError = cur.writeError ?? err
            }
          }
          const expectedSha = typeof msg.sha256 === 'string' ? msg.sha256.trim().toLowerCase() : ''
          const sizeInvalid = cur.size > 0 && cur.received !== cur.size
          const hashInvalid = Boolean(
            expectedSha && cur.hasher && cur.hasher.digestHex() !== expectedSha,
          )
          if (sizeInvalid || hashInvalid || cur.writeError) {
            if (cur.sink) {
              try {
                await cur.sink.writable.abort()
              } catch {
                // 中止流失败时不覆盖上层校验失败提示
              }
            }
            setTransfer(null)
            setMessage(tr('fileVerifyFailed'))
            setDownloading(false)
            return
          }
          if (cur.sink) {
            try {
              await cur.sink.writable.close()
            } catch {
              setTransfer(null)
              setMessage(tr('fileTransferFailed'))
              setDownloading(false)
              return
            }
            setTransfer({ name: cur.name, pct: 100, note: tr('savedToDisk') })
            window.setTimeout(() => setTransfer(null), 4000)
            setDownloading(false)
            return
          }
          const blob = new Blob(cur.parts as BlobPart[], { type: 'application/octet-stream' })
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = cur.name
          a.click()
          URL.revokeObjectURL(url)
          setTransfer({ name: cur.name, pct: 100, note: tr('savedBrowser') })
          window.setTimeout(() => setTransfer(null), 4000)
          setDownloading(false)
        })()
        return
      }
      if (kind === 'file_begin_ack') {
        const ack = uploadAckRef.current
        if (ack && ack.id === String(msg.id ?? '')) {
          ack.offset = Math.max(0, Number(msg.offset ?? 0))
        }
        return
      }
      if (kind === 'file_progress') {
        const ack = uploadAckRef.current
        if (ack && ack.id === String(msg.id ?? '')) {
          ack.bytes = Math.max(ack.bytes, Number(msg.bytes ?? 0))
        }
        return
      }
      if (kind === 'file_ack') {
        if (!msg.ok) {
          setTransfer(null)
          setMessage(tr('fileTransferFailed'))
          return
        }
        const saved = String(msg.path ?? '')
        setTransfer({
          name: saved.split(/[\\/]/).pop() || tr('fileFallbackName'),
          pct: 100,
          note: tr('savedComputer', { path: saved }),
        })
        window.setTimeout(() => setTransfer(null), 5000)
        return
      }
      if (kind === 'file_error') {
        const cur = downloadRef.current
        downloadRef.current = null
        downloadSinkRef.current = null
        if (cur?.sink) void cur.sink.writable.abort().catch(() => {})
        setDownloading(false)
        setTransfer(null)
        setMessage(String(msg.message ?? tr('fileTransferFailed')))
        return
      }
      if (kind === 'error') {
        setMessage(String(msg.message ?? tr('hostError')))
      }
    },
    [
      cancelRelayStart,
      closeP2P,
      onFrame,
      onViewerCongested,
      playAudioChunk,
      sendStart,
      setupMse,
      setLinkState,
      startP2P,
      startSession,
      tr,
    ],
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
