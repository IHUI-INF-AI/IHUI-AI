// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { UploadCloud, X, FileIcon } from 'lucide-react'
import { fetchApi } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useTranslations } from 'next-intl'
import { Tooltip } from '@/components/feedback'
// G-815967:异步回调回来时复核"我等的还是不是原来那个作业"。判据(代次戳 + 作业 id)
// 只有 `@ihui/shared/utils/job-scope` 那一份,本文件只做注入 —— 不在端内另写一个 mounted 位,
// 因为 mounted 只回答"组件还在不在",答不了"用户已切到另一批上传"(那才是本型事故)。
import { useJobScope } from '@ihui/shared/hooks/use-job-scope'
import { Input, Button, Loading } from '@ihui/ui-react'

/**
 * 附件项(与后端 AttachmentItem 一致)。
 */
export interface AttachmentItem {
  url: string
  name: string
  type: string
  size: number
}

interface AttachmentsUploadProps {
  /** 已上传附件列表(受控) */
  value?: AttachmentItem[]
  /** 增量回调:返回完整列表(含新增项) */
  onChange?: (items: AttachmentItem[]) => void
  /** 是否多选(默认 true) */
  multiple?: boolean
  /** 最多允许数量(默认 10) */
  maxCount?: number
  /** 单文件大小上限(字节,默认 50MB) */
  maxSize?: number
  /** 接受的文件类型(HTML accept 字符串,如 'image/*,audio/*,video/*') */
  accept?: string
  /** 上传端点(默认 /api/files/upload/form) */
  endpoint?: string
  /** 占位文案(i18n key 或字面量) */
  placeholder?: string
  /** 自定义类 */
  className?: string
  /** 错误回调 */
  onError?: (err: Error) => void
}

const DEFAULT_MAX_COUNT = 10
const DEFAULT_MAX_SIZE = 50 * 1024 * 1024

/**
 * AttachmentsUpload — 多格式附件上传(图片/音频/视频/文档)
 *
 * 与 ImageUpload 区别:本组件跟踪完整 {url, name, type, size} 元数据,
 * 用于 edu_notes / edu_offline_records 的 attachments jsonb 字段。
 *
 * 上传流程:
 *  1. 用户选择文件 → 立即 POST /api/files/upload/form(multipart)
 *  2. 后端返回 { data: { file: { id, name, size, mimeType } } }
 *  3. 构造公开 URL `/uploads/<file.id>` + 完整 attachment item
 *  4. onChange 回调推送完整列表(受控)
 *
 * 跨端范围:仅 web(desktop/extension/mobile-rn/miniapp-taro 当前未引用,
 * 豁免同步,见 PROJECT_PLAN.md P2 任务标注)。
 */
export function AttachmentsUpload({
  value = [],
  onChange,
  multiple = true,
  maxCount = DEFAULT_MAX_COUNT,
  maxSize = DEFAULT_MAX_SIZE,
  accept = 'image/*,audio/*,video/*,application/pdf',
  endpoint = '/api/files/upload/form',
  placeholder,
  className,
  onError,
}: AttachmentsUploadProps) {
  const t = useTranslations('attachments')
  const tu = useTranslations('upload')
  const [uploading, setUploading] = React.useState(false)
  const [dragOver, setDragOver] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const jobScope = useJobScope()
  /**
   * 合并基准取"当前列表"而不是发起时冻结的闭包:上传期间用户删掉某一项时,
   * 按旧闭包 `[...value, ...ok]` 会把已删的项**复活** —— 那与"迟到的旧批次落进新作业"
   * 是同一件事的两半(一半是身份,一半是基准),只修一半等于没修。
   */
  const valueRef = React.useRef(value)
  valueRef.current = value

  const uploadOne = React.useCallback(
    async (file: File): Promise<AttachmentItem | null> => {
      if (file.size > maxSize) {
        onError?.(new Error(tu('oversizeSingle', { name: file.name })))
        return null
      }
      const formData = new FormData()
      formData.append('file', file, file.name)
      try {
        // 2026-09-09 0-5 直接 fetch 清单化迁移:改走共享 fetchApi。
        // FormData 由共享层透传(不强制 Content-Type,multipart 边界浏览器生成);
        // 鉴权/CSRF/设备指纹/credentials(transport 默认 include)由共享层统一承担。
        // 后端 /files/upload/form 返回 201 + 标准 success 包装,fetchOnce 走 ok + code===0 分支。
        // maxSize 默认 50MB,默认 30s 超时对大文件偏紧,放宽到 120s。
        const res = await fetchApi<{
          file?: { id?: string; name?: string; size?: number; mimeType?: string }
        }>(endpoint, {
          method: 'POST',
          body: formData,
          timeoutMs: 120_000,
        })
        if (!res.success) {
          onError?.(
            new Error(tu('uploadFailedWithReason', { error: res.error ?? tu('unknownError') })),
          )
          return null
        }
        const f = res.data?.file
        if (!f?.id) {
          onError?.(new Error(tu('missingFileId')))
          return null
        }
        return {
          url: `/uploads/${f.id}`,
          name: f.name ?? file.name,
          type: f.mimeType ?? file.type,
          size: f.size ?? file.size,
        }
      } catch (e) {
        onError?.(e instanceof Error ? e : new Error(String(e)))
        return null
      }
    },
    [endpoint, maxSize, onError, tu],
  )

  const handleFiles = React.useCallback(
    async (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return
      const remaining = maxCount - value.length
      if (remaining <= 0) {
        onError?.(new Error(tu('maxAttachmentsReached', { count: maxCount })))
        return
      }
      const files = Array.from(fileList).slice(0, remaining)
      // 身份标记:按批次内容命名(**不是时间戳** —— 同毫秒连点两次会判成同一个作业)。
      const token = jobScope.begin(`batch:${files.map((f) => `${f.name}:${f.size}`).join('|')}`)
      setUploading(true)
      let stillCurrent = true
      try {
        const results = await Promise.all(files.map(uploadOne))
        stillCurrent = jobScope.isCurrent(token)
        if (!stillCurrent) {
          // 迟到批次被拦这件事必须留痕,不许静默:摘要里 stale / unknown 分列计数,不并桶。
          const summary = jobScope.droppedSummary()
          if (summary) console.warn(`[AttachmentsUpload] 迟到的上传批次已丢弃 ${summary}`)
          return
        }
        const ok = results.filter((r): r is AttachmentItem => r !== null)
        if (ok.length > 0) {
          onChange?.([...valueRef.current, ...ok])
        }
      } finally {
        // 只有"仍在位的批次"才熄 spinner:迟到的那一批发熄会把新批次的加载态一起吞掉
        if (stillCurrent) setUploading(false)
      }
    },
    [jobScope, maxCount, onChange, onError, tu, uploadOne, value],
  )

  const handleRemove = React.useCallback(
    (idx: number) => {
      const next = value.filter((_, i) => i !== idx)
      onChange?.(next)
      // 服务端清理孤儿文件(fire-and-forget,失败不阻塞 UI)
      // 复用 ImageUpload 的清理路径:DELETE /api/oss/files { url }
      const removed = value[idx]
      if (removed?.url) {
        fetchApi('/api/oss/files', {
          method: 'DELETE',
          body: JSON.stringify({ url: removed.url }),
        }).catch(() => {})
      }
    },
    [onChange, value],
  )

  const onDrop = React.useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setDragOver(false)
      handleFiles(e.dataTransfer.files)
    },
    [handleFiles],
  )

  const placeholderText = placeholder ?? t('placeholder')

  return (
    <div className={cn('space-y-2', className)}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            inputRef.current?.click()
          }
        }}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-line-container px-4 py-6 text-center transition-colors hover:bg-muted/50',
          dragOver && 'border-line-selected bg-primary/5',
        )}
      >
        <Input
          ref={inputRef}
          type="file"
          multiple={multiple}
          accept={accept}
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files)
            e.target.value = ''
          }}
        />
        {uploading ? (
          <>
            <Loading iconOnly size="md" className="mb-2 text-muted-foreground" />
            <span className="text-label text-muted-foreground">{t('uploading')}</span>
          </>
        ) : (
          <>
            <UploadCloud className="mb-2 h-6 w-6 text-muted-foreground" />
            <span className="text-label text-muted-foreground">{placeholderText}</span>
          </>
        )}
      </div>

      {value.length > 0 && (
        <ul className="space-y-1">
          {value.map((item, idx) => (
            <li
              key={`${item.url}-${idx}`}
              className="flex items-center gap-2 rounded-lg bg-card px-3 py-2 text-body"
            >
              <FileIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
              <Tooltip content={item.name}>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 truncate hover:underline"
                >
                  {item.name}
                </a>
              </Tooltip>
              <span className="shrink-0 text-label text-muted-foreground">
                {(item.size / 1024).toFixed(1)} KB
              </span>
              <Button
                variant="bare"
                size="icon-3xs"
                type="button"
                onClick={(e) => {
                  e.preventDefault()
                  handleRemove(idx)
                }}
                className="shrink-0 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={t('remove')}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
