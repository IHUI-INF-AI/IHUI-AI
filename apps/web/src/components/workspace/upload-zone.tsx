// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { UploadCloud } from 'lucide-react'
import {
  TapTarget, Input, Loading } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'

import { toast } from '@/components/common'
import { cn } from '@/lib/utils'

/** 默认单文件大小上限:50MB */
const DEFAULT_MAX_SIZE = 50 * 1024 * 1024
/** 默认单次选择数量上限:20 */
const DEFAULT_MAX_COUNT = 20

interface UploadZoneProps {
  uploading?: boolean
  onFiles: (files: File[]) => void
  /** 单文件大小上限(字节),默认 50MB */
  maxSize?: number
  /** 单次选择数量上限,默认 20 */
  maxCount?: number
}

export function UploadZone({
  uploading = false,
  onFiles,
  maxSize = DEFAULT_MAX_SIZE,
  maxCount = DEFAULT_MAX_COUNT,
}: UploadZoneProps) {
  const t = useTranslations('workspace')
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = React.useState(false)

  const handleSelected = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    const arr = Array.from(fileList)
    // 大小校验:防止超大文件透传给 onFiles 导致 OOM / 上传失败
    const oversized = arr.filter((f) => f.size > maxSize)
    if (oversized.length > 0) {
      toast.error(
        t('fileTooLarge', {
          size: Math.floor(maxSize / 1024 / 1024),
          names: oversized.map((f) => f.name).join(', '),
        }),
      )
      // 原实现在此 return ⇒ 一批里只要有一个超限,其余正常文件**一个都不传**,
      // 而提示只点名那个超限文件,用户以为其余 4 个已经在传,列表里也找不到它们。
    }
    const ok = arr.filter((f) => f.size <= maxSize)
    if (ok.length === 0) return
    // 数量校验:单次选择兜底(超出档取前 N 个并报出来,不再整批丢弃)
    let picked = ok
    if (ok.length > maxCount) {
      toast.error(t('maxSelectCount', { count: maxCount }))
      picked = ok.slice(0, maxCount)
    }
    onFiles(picked)
  }

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    if (uploading) return
    handleSelected(e.dataTransfer.files)
  }

  const onDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    if (!dragging) setDragging(true)
  }

  const onDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    // 指针在子元素间移动也会触发 dragleave:relatedTarget 仍在区域内时不算真正离开
    if (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) return
    setDragging(false)
  }

  return (
    <TapTarget asChild><div
      role="button"
      tabIndex={0}
      onClick={() => !uploading && inputRef.current?.click()}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
          e.preventDefault()
          inputRef.current?.click()
        }
      }}
      onDrop={onDrop}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      className={cn(
        'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-3 text-center transition-colors',
        dragging ? 'border-line-selected bg-muted-soft' : 'border-line-container hover:bg-accent',
        uploading && 'pointer-events-none opacity-60',
      )}
    >
      <Input
        ref={inputRef}
        type="file"
        multiple
        // 页面同时挂着 AI 侧栏附件等多个 file input（message-input.tsx），裸选择器
        // `input[type="file"]` 会选错件；验收与自动化一律用这个 testid 定位上传区。
        data-testid="workspace-upload-input"
        className="hidden"
        onChange={(e) => {
          handleSelected(e.target.files)
          // 允许重复选择同名文件
          e.target.value = ''
        }}
      />
      {uploading ? (
        <Loading iconOnly size="md" className="h-8 w-8 text-primary" />
      ) : (
        <UploadCloud className="h-8 w-8 text-muted-foreground" />
      )}
      <div className="font-[weight:inherit] text-body">
        <p className="font-medium">{t('dragUpload')}</p>
        <p className="text-muted-foreground">{t('clickUpload')}</p>
      </div>
    </div></TapTarget>
  )
}

export default UploadZone
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
