// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​

'use client'

import * as React from 'react'
import { readTextFromClipboard } from '@/lib/clipboard'
import {
  REMOTE_FILE_CHUNK_BYTES,
  REMOTE_FILE_MAX_BYTES,
  isRemoteFileSizeAllowed,
  sanitizeRemoteFileName,
} from '@ihui/shared/constants/remote-file-transfer'
import {
  isRemoteClipboardTextAllowed,
  isRemoteClipboardTextTooLarge,
} from '@ihui/shared/constants/remote-clipboard'
import { createSha256 } from '@ihui/shared/utils/sha256'
import { bytesToBase64, type RemoteDownloadSink, type RemoteUploadAckState } from './remote-shared'
import type {
  RemoteDownloadRefState,
  RemoteTermLine,
  RemoteTransferState,
  SetStateLike,
} from './use-remote-control-handler'

interface RemoteActionsContext {
  audioOn: boolean
  clipboardOn: boolean
  termInput: string
  downloadPath: string
  audioCtxRef: { current: AudioContext | null }
  audioOnRef: { current: boolean }
  wsRef: { current: WebSocket | null }
  downloadSinkRef: { current: RemoteDownloadSink | null }
  downloadRef: { current: RemoteDownloadRefState | null }
  uploadAckRef: { current: RemoteUploadAckState | null }
  termSeqRef: { current: number }
  sendJson: (payload: unknown) => void
  setMessage: SetStateLike<string>
  setTermInput: SetStateLike<string>
  setTermLines: SetStateLike<RemoteTermLine[]>
  setTransfer: SetStateLike<RemoteTransferState | null>
  setDownloading: SetStateLike<boolean>
  setAudioOn: SetStateLike<boolean>
  setClipboardOn: SetStateLike<boolean>
  tr: (key: string, values?: Record<string, string | number>) => string
}

export function useRemoteActions(ctx: RemoteActionsContext) {
  const {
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
  } = ctx

  const [uploading, setUploading] = React.useState(false)
  const [uploadPaused, setUploadPaused] = React.useState(false)
  const [downloadPaused, setDownloadPaused] = React.useState(false)
  const uploadControlRef = React.useRef<{ id: string; paused: boolean; cancelled: boolean } | null>(
    null,
  )
  const downloadControlRef = React.useRef<{ id: string; cancelled: boolean } | null>(null)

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
      setMessage(tr('audioOnHint'))
    } else {
      setMessage('')
    }
  }, [audioOn, sendJson])

  const toggleClipboard = React.useCallback(() => {
    const next = !clipboardOn
    setClipboardOn(next)
    sendJson({ type: 'clipboard_watch', on: next })
    setMessage(next ? tr('clipboardSyncOn') : '')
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
    const text = await readTextFromClipboard()
    if (text === null) {
      setMessage(tr('clipboardReadDenied'))
      return
    }
    if (!text) {
      setMessage(tr('clipboardEmpty'))
      return
    }
    if (isRemoteClipboardTextTooLarge(text)) {
      setMessage(tr('clipboardTooLarge'))
      return
    }
    if (!isRemoteClipboardTextAllowed(text)) {
      setMessage(tr('clipboardEmpty'))
      return
    }
    sendJson({ type: 'clipboard_set', text })
    setMessage(tr('clipboardPasted'))
  }, [sendJson])

  const uploadFile = React.useCallback(
    async (file: File) => {
      if (!isRemoteFileSizeAllowed(file.size)) {
        if (file.size > REMOTE_FILE_MAX_BYTES) setMessage(tr('fileTooLarge'))
        return
      }
      const safeName = sanitizeRemoteFileName(file.name)
      const id = window.crypto?.randomUUID?.() ?? String(Date.now())
      const resumeKey =
        window.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
      const control = { id, paused: false, cancelled: false }
      uploadControlRef.current = control
      setUploading(true)
      setUploadPaused(false)
      setTransfer({ name: safeName, pct: 0, note: tr('uploading') })
      uploadAckRef.current = { id, bytes: 0, offset: 0 }
      sendJson({ type: 'file_begin', id, name: safeName, size: file.size, resume_key: resumeKey })
      // 逐片从磁盘切片读取，不再把最高 200MB 的整文件一次性读进内存导致标签页卡顿/OOM。
      const chunk = REMOTE_FILE_CHUNK_BYTES
      let hasher = createSha256()
      let pct = 0
      let sentBytes = 0
      let lastAckWait = 0
      let off = 0
      const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms))

      const rebuildHasher = async (upto: number) => {
        const h = createSha256()
        for (let pos = 0; pos < upto; pos += chunk) {
          const part = new Uint8Array(
            await file.slice(pos, Math.min(pos + chunk, upto)).arrayBuffer(),
          )
          h.update(part)
        }
        return h
      }

      const resyncAfterReconnect = async () => {
        const deadline = Date.now() + 60000
        while (Date.now() < deadline && !control.cancelled) {
          const socket = wsRef.current
          if (socket && socket.readyState === WebSocket.OPEN) break
          await sleep(100)
        }
        if (control.cancelled) throw new Error('cancelled')
        const socket = wsRef.current
        if (!socket || socket.readyState !== WebSocket.OPEN) throw new Error('connection closed')
        uploadAckRef.current = { id, bytes: 0, offset: undefined }
        sendJson({ type: 'file_begin', id, name: safeName, size: file.size, resume_key: resumeKey })
        const ackDeadline = Date.now() + 3000
        let resumed = 0
        while (Date.now() < ackDeadline && !control.cancelled) {
          const ack = uploadAckRef.current
          if (ack && ack.id === id && typeof ack.offset === 'number') {
            resumed = ack.offset
            break
          }
          await sleep(50)
        }
        return Math.max(0, Math.min(resumed, file.size))
      }

      const resync = async () => {
        const resumed = await resyncAfterReconnect()
        hasher = await rebuildHasher(resumed)
        off = resumed
        sentBytes = resumed
        lastAckWait = resumed
        uploadAckRef.current = { id, bytes: resumed, offset: resumed }
        pct = file.size > 0 ? Math.min(99, Math.round((off / file.size) * 100)) : 0
        setTransfer({ name: safeName, pct, note: tr('uploading') })
      }

      try {
        while (off < file.size) {
          while (control.paused && !control.cancelled) {
            await sleep(100)
          }
          if (control.cancelled) throw new Error('cancelled')
          const socket = wsRef.current
          if (!socket || socket.readyState !== WebSocket.OPEN) {
            await resync()
            continue
          }
          const part = new Uint8Array(await file.slice(off, off + chunk).arrayBuffer())
          hasher.update(part)
          sendJson({ type: 'file_chunk', id, data: bytesToBase64(part) })
          pct = Math.min(99, Math.round(((off + part.length) / file.size) * 100))
          sentBytes += part.length
          if (!control.paused) {
            setTransfer({ name: safeName, pct, note: tr('uploading') })
          }
          // 服务端窗口 ACK：每约 256KB 等被控端确认已收妥，避免只靠本地发送缓冲判断导致对端积压。
          if (sentBytes - lastAckWait >= chunk * 4) {
            const ackDeadline = Date.now() + 30000
            let resynced = false
            while (Date.now() < ackDeadline && !control.cancelled) {
              const ack = uploadAckRef.current
              if (!ack || ack.id !== id || ack.bytes >= sentBytes) break
              const currentWs = wsRef.current
              if (!currentWs || currentWs.readyState !== WebSocket.OPEN) {
                await resync()
                resynced = true
                break
              }
              await sleep(50)
            }
            if (resynced) continue
            const ack = uploadAckRef.current
            if (!control.cancelled && ack && ack.id === id && ack.bytes < sentBytes) {
              throw new Error('ack timeout')
            }
            lastAckWait = sentBytes
          }
          // WebSocket 发送缓冲背压：弱网时等底层发出去再继续切下一片，避免标签页内存爆涨。
          const ws = wsRef.current
          const deadline = Date.now() + 30000
          while (
            ws &&
            ws.readyState === WebSocket.OPEN &&
            ws.bufferedAmount > 512 * 1024 &&
            Date.now() < deadline
          ) {
            await sleep(16)
          }
          if (!ws || ws.readyState !== WebSocket.OPEN) {
            await resync()
            continue
          }
          if (ws.bufferedAmount > 512 * 1024) {
            throw new Error('send buffer timeout')
          }
          // 让出主线程，否则连续 base64 会让画面卡住
          await sleep(8)
          off += part.length
        }
        if (control.cancelled) throw new Error('cancelled')
        sendJson({ type: 'file_end', id, sha256: hasher.digestHex() })
      } catch (err) {
        const cancelled = err instanceof Error && err.message === 'cancelled'
        sendJson({ type: 'file_cancel', id })
        setTransfer(null)
        if (!cancelled) setMessage(tr('fileTransferFailed'))
      } finally {
        if (uploadControlRef.current === control) uploadControlRef.current = null
        if (uploadAckRef.current?.id === id) uploadAckRef.current = null
        setUploading(false)
        setUploadPaused(false)
      }
    },
    [sendJson, wsRef, uploadAckRef, setTransfer, setMessage, tr],
  )

  const pauseUpload = React.useCallback(() => {
    const control = uploadControlRef.current
    if (!control || control.cancelled) return
    control.paused = true
    setUploadPaused(true)
    sendJson({ type: 'file_pause', id: control.id, paused: true })
    setTransfer((prev) => (prev ? { ...prev, note: tr('uploadPaused') } : prev))
  }, [sendJson, setTransfer, tr])

  const resumeUpload = React.useCallback(() => {
    const control = uploadControlRef.current
    if (!control || control.cancelled) return
    control.paused = false
    setUploadPaused(false)
    sendJson({ type: 'file_pause', id: control.id, paused: false })
    setTransfer((prev) => (prev ? { ...prev, note: tr('uploading') } : prev))
  }, [sendJson, setTransfer, tr])

  const cancelUpload = React.useCallback(() => {
    const control = uploadControlRef.current
    if (!control) return
    control.cancelled = true
    control.paused = false
    setUploadPaused(false)
    sendJson({ type: 'file_cancel', id: control.id })
    setTransfer(null)
  }, [sendJson, setTransfer])

  const downloadFile = React.useCallback(async () => {
    const path = downloadPath.trim()
    if (!path) {
      setMessage(tr('emptyDownloadPath'))
      return
    }
    const id = window.crypto?.randomUUID?.() ?? String(Date.now())
    const fallbackName = path.split(/[\\/]/).pop() || tr('downloadingFallback')
    const control = { id, cancelled: false }
    downloadControlRef.current = control
    downloadSinkRef.current = null
    setDownloadPaused(false)
    // 支持文件系统直写流时，在用户点击的同一手势内选好保存位置，随后边收边写盘，避免整文件堆内存。
    const picker = (
      window as unknown as {
        showSaveFilePicker?: (options: {
          suggestedName?: string
        }) => Promise<{ createWritable: () => Promise<RemoteDownloadSink['writable']> }>
      }
    ).showSaveFilePicker
    if (typeof picker === 'function') {
      try {
        const handle = await picker.call(window, { suggestedName: fallbackName })
        const writable = await handle.createWritable()
        downloadSinkRef.current = { name: fallbackName, writable }
      } catch (err) {
        const name = err && typeof err === 'object' ? (err as { name?: string }).name : ''
        // 用户取消保存位置选择：不发起下载，不报错
        if (name === 'AbortError') return
        // 浏览器不支持/权限限制时退回原来的浏览器内拼 Blob 路径
        downloadSinkRef.current = null
      }
    }
    sendJson({ type: 'file_get', id, path })
    setTransfer({ name: fallbackName, pct: 0, note: tr('retrieving') })
    setDownloading(true)
  }, [downloadPath, sendJson, downloadSinkRef, setMessage, setTransfer, setDownloading, tr])

  const pauseDownload = React.useCallback(() => {
    const control = downloadControlRef.current
    if (!control || control.cancelled) return
    setDownloadPaused(true)
    sendJson({ type: 'file_pause', id: control.id, paused: true })
    setTransfer((prev) => (prev ? { ...prev, note: tr('downloadPaused') } : prev))
  }, [sendJson, setTransfer, tr])

  const resumeDownload = React.useCallback(() => {
    const control = downloadControlRef.current
    if (!control || control.cancelled) return
    setDownloadPaused(false)
    sendJson({ type: 'file_pause', id: control.id, paused: false })
    setTransfer((prev) => (prev ? { ...prev, note: tr('retrieving') } : prev))
  }, [sendJson, setTransfer, tr])

  const cancelDownload = React.useCallback(() => {
    const control = downloadControlRef.current
    if (!control) return
    control.cancelled = true
    downloadControlRef.current = null
    setDownloadPaused(false)
    downloadRef.current = null
    if (downloadSinkRef.current) {
      void downloadSinkRef.current.writable.abort().catch(() => {})
      downloadSinkRef.current = null
    }
    sendJson({ type: 'file_cancel', id: control.id })
    setTransfer(null)
    setDownloading(false)
  }, [downloadRef, downloadSinkRef, sendJson, setDownloading, setTransfer])

  // 手机/平板没有鼠标指针，手指动作必须翻译成鼠标事件才能操作被控电脑。
  // 手势与 UU 远程（网易）通行手感对齐：
  //   单指轻点 = 左键单击              单指拖动 = 移动光标（点按打哪指哪 / 触控板推光标）
  //   双指轻点 = 右键单击              双指上下滑 = 滚轮
  //   双指捏合张开 = 画面放大缩小      放大后双指拖动 = 平移画面
  //   长按 = 按住左键不放（拖拽文件/框选），抬手才松开
  //   三指轻点 = 唤起/收起软键盘

  return {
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
  }
}
