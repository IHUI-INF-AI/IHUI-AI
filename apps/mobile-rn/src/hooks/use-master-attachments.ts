// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * AI 总管附件队列（RN，2026-12-23）。
 *
 * 判据/上限来自 `@ihui/shared/master/attachments`，与 Web 聊天附件完全同一份；
 * 本 hook 只负责 RN 端的选文件、上传与状态回落，不重复写白名单或数字。
 */
import { useCallback, useMemo, useRef, useState } from 'react'
import type { UploadedFile } from '@ihui/api-client'
import {
  MASTER_ATTACHMENT_MAX_FILES,
  screenMasterAttachmentCandidates,
  type MasterAttachmentRejection,
} from '@ihui/shared/master/attachments'
import { mimeOfFile } from '@ihui/shared/utils/file-mime'
import type { ChatAttachmentInput } from '@ihui/types'
import { showHostToast } from '@ihui/shared/utils/host-toast'
import * as DocumentPicker from '../platform/document-picker'
// 复用 RN 既有原生 multipart 上传（Expo SDK 54 的 winter fetch 不认 `{ uri }` FormData 分片，
// 会抛 "Unsupported FormDataPart implementation"，见 ProfileScreen 头像上传同款立因）。
import { uploadFileWithProgress } from '../screens/AigcPublishUpload'
import { useI18n } from '../i18n'
import { masterAttachmentText as mat } from '../components/chat/master-attachment-text'

export type MasterAttachmentState = 'uploading' | 'ready' | 'error'

export interface MasterAttachmentItem {
  id: string
  name: string
  mimeType?: string
  size?: number
  uri: string
  uploadState: MasterAttachmentState
  fileId?: string
  error?: string
  retryCount: number
}

export interface UseMasterAttachmentsResult {
  items: MasterAttachmentItem[]
  /** 附件是否都上传完（有上传中或失败项时不允许发送，与 Web canSendReferences 同口径） */
  canSend: boolean
  blockingReason: 'uploading' | 'error' | null
  /** 正在把附件读成正文，期间同样阻发，避免重复触发 */
  converting: boolean
  setConverting: (value: boolean) => void
  pickFiles: () => Promise<void>
  retry: (id: string) => void
  remove: (id: string) => void
  reset: () => void
  /** 取当前全部已就绪附件（发送时快照） */
  readyFiles: () => ChatAttachmentInput[]
}

const genId = (): string => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

export function useMasterAttachments(): UseMasterAttachmentsResult {
  const { locale } = useI18n()
  const [items, setItems] = useState<MasterAttachmentItem[]>([])
  const [converting, setConverting] = useState(false)
  const itemsRef = useRef(items)
  itemsRef.current = items

  const reportRejections = useCallback(
    (rejections: readonly MasterAttachmentRejection[]) => {
      for (const rejection of rejections) {
        const names = rejection.fileNames.join('、')
        const text =
          rejection.code === 'accept'
            ? mat(locale, 'unsupported')
            : rejection.code === 'max_file_size'
              ? mat(locale, 'tooLarge', { size: 50 })
              : mat(locale, 'maxFiles', { max: MASTER_ATTACHMENT_MAX_FILES })
        showHostToast(names ? `${names}：${text}` : text, { kind: 'info' })
      }
    },
    [locale],
  )

  const uploadOne = useCallback(
    async (item: MasterAttachmentItem) => {
      try {
        const res = await uploadFileWithProgress({
          uri: item.uri,
          // 服务端校验 MIME 与扩展名必须匹配；Android 文档选择器常给空/octet-stream，按共享 MIME 唯一源补全
          type: mimeOfFile(item.name, item.mimeType ?? 'application/octet-stream'),
          name: item.name,
        })
        if (!res.success || !res.data) {
          const reason = res.error || mat(locale, 'uploadFailed')
          showHostToast(reason, { kind: 'info' })
          setItems((prev) =>
            prev.map((row) =>
              row.id === item.id
                ? { ...row, uploadState: 'error' as const, error: reason }
                : row,
            ),
          )
          return
        }
        const uploaded: UploadedFile = res.data
        setItems((prev) =>
          prev.map((row) =>
            row.id === item.id
              ? {
                  ...row,
                  uploadState: 'ready' as const,
                  error: undefined,
                  fileId: uploaded.id,
                  // 服务端返回的 name 是落盘文件名（UUID），附件条保留用户选文件时的原名
                  name: row.name,
                  mimeType: uploaded.mimeType || row.mimeType,
                  size: uploaded.size ?? row.size,
                }
              : row,
          ),
        )
      } catch (err) {
        const reason = err instanceof Error ? err.message : ''
        const message = reason || mat(locale, 'uploadFailed')
        showHostToast(message, { kind: 'info' })
        setItems((prev) =>
          prev.map((row) =>
            row.id === item.id
              ? { ...row, uploadState: 'error' as const, error: message }
              : row,
          ),
        )
      }
    },
    [locale],
  )

  const pickFiles = useCallback(async () => {
    const existing = itemsRef.current
    if (existing.length >= MASTER_ATTACHMENT_MAX_FILES) {
      showHostToast(mat(locale, 'maxFiles', { max: MASTER_ATTACHMENT_MAX_FILES }), {
        kind: 'info',
      })
      return
    }
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['*/*'],
        multiple: true,
        copyToCacheDirectory: true,
      })
      if (result.canceled || !result.assets?.length) return
      const candidates = result.assets.map((asset, index) => ({
        id: genId(),
        uri: asset.uri,
        name: asset.name ?? `file-${Date.now()}-${index}`,
        size: asset.size ?? undefined,
        mimeType: asset.mimeType ?? undefined,
      }))
      const { accepted, rejections } = screenMasterAttachmentCandidates(candidates, existing.length)
      reportRejections(rejections)
      if (accepted.length === 0) return
      const next: MasterAttachmentItem[] = accepted.map((asset) => ({
        id: asset.id,
        name: asset.name,
        mimeType: mimeOfFile(asset.name, asset.mimeType ?? 'application/octet-stream'),
        size: asset.size,
        uri: asset.uri,
        uploadState: 'uploading',
        retryCount: 0,
      }))
      setItems((prev) => [...prev, ...next])
      for (const item of next) void uploadOne(item)
    } catch {
      showHostToast(mat(locale, 'uploadFailed'), { kind: 'info' })
    }
  }, [locale, reportRejections, uploadOne])

  const retry = useCallback(
    (id: string) => {
      const item = itemsRef.current.find((row) => row.id === id)
      if (!item) return
      const retrying: MasterAttachmentItem = {
        ...item,
        uploadState: 'uploading',
        error: undefined,
        retryCount: item.retryCount + 1,
      }
      setItems((prev) => prev.map((row) => (row.id === id ? retrying : row)))
      void uploadOne(retrying)
    },
    [uploadOne],
  )

  const remove = useCallback((id: string) => {
    setItems((prev) => prev.filter((row) => row.id !== id))
  }, [])

  const reset = useCallback(() => setItems([]), [])

  const readyFiles = useCallback((): ChatAttachmentInput[] => {
    return itemsRef.current
      .filter((row) => row.uploadState === 'ready' && row.fileId)
      .map((row) => ({
        fileId: row.fileId as string,
        name: row.name,
        ...(row.mimeType ? { mimeType: row.mimeType } : {}),
        ...(typeof row.size === 'number' ? { size: row.size } : {}),
      }))
  }, [])

  const blockingReason = useMemo<'uploading' | 'error' | null>(() => {
    if (items.some((row) => row.uploadState === 'uploading')) return 'uploading'
    if (items.some((row) => row.uploadState === 'error')) return 'error'
    return null
  }, [items])

  return {
    items,
    canSend: blockingReason === null && !converting,
    blockingReason,
    converting,
    setConverting,
    pickFiles,
    retry,
    remove,
    reset,
    readyFiles,
  }
}