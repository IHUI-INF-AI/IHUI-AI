// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * AiInputBar — AI 任务页共用的输入条(2026-12-10 立,首个消费方=教育「拍照批改」)。
 *
 * 为什么单独抽一层:
 *   - 聊天页的 MessageInput 与 chat store(草稿/窗格/斜杠命令)深度耦合,直接搬到
 *     业务页会把业务输入写进聊天草稿、并带出聊天专属控件 —— 那不是"共用",是串台。
 *   - 本组件只保留"AI 任务输入"的最小面:图片(拍照/相册)、文字、模型选择、发送。
 *     视觉语言与聊天输入卡同源(同一套圆角/描边/字号档),后续 AI 功能页可直接复用。
 *
 * 平台能力(选图/拍照/上传)全部由调用方注入:组件内零 fetch、零路由、零平台 API,
 * 与 chat 契约层「平台能力走注入」的口径一致。
 */

import * as React from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { Camera, Check, ChevronDown, ImagePlus, Loader2, Send, Sparkles, X } from 'lucide-react'

import { cn } from '@/lib/utils'
import { Button, Textarea } from '@ihui/ui-react'

export interface AiInputImage {
  url: string
  name?: string
}

export interface AiInputModelOption {
  id: string
  name: string
}

export interface AiInputBarProps {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  placeholder: string
  submitLabel: string
  loading?: boolean
  disabled?: boolean
  /** 已上传图片(缩略图行) */
  images: AiInputImage[]
  /** 选中文件后交给调用方上传;组件不碰网络 */
  onPickFiles: (files: File[]) => void
  onRemoveImage: (index: number) => void
  uploading?: boolean
  maxImages?: number
  /** 视觉可用模型;空数组时模型钮退化为只读标签 */
  models: AiInputModelOption[]
  /** '' = 自动(后端挑多模态档) */
  model: string
  onModelChange: (model: string) => void
  autoLabel: string
  modelLabel: string
  cameraLabel: string
  albumLabel: string
  removeLabel: string
  className?: string
}

export function AiInputBar({
  value,
  onChange,
  onSubmit,
  placeholder,
  submitLabel,
  loading = false,
  disabled = false,
  images,
  onPickFiles,
  onRemoveImage,
  uploading = false,
  maxImages = 6,
  models,
  model,
  onModelChange,
  autoLabel,
  modelLabel,
  cameraLabel,
  albumLabel,
  removeLabel,
  className,
}: AiInputBarProps) {
  const cameraRef = React.useRef<HTMLInputElement>(null)
  const albumRef = React.useRef<HTMLInputElement>(null)

  const atLimit = images.length >= maxImages
  const canSubmit =
    !loading && !disabled && !uploading && (value.trim().length > 0 || images.length > 0)
  const selectedName = models.find((m) => m.id === model)?.name ?? autoLabel

  const handleFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return
    const room = Math.max(0, maxImages - images.length)
    const files = Array.from(list).slice(0, room)
    if (files.length > 0) onPickFiles(files)
  }

  return (
    <div
      className={cn(
        'rounded-xl border border-stroke-default bg-background p-3 shadow-elevation-sm',
        'transition-colors focus-within:border-stroke-focus',
        className,
      )}
    >
      {images.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {images.map((img, index) => (
            <div
              key={`${img.url}-${index}`}
              className="group relative h-20 w-20 overflow-hidden rounded-md bg-muted"
            >
              {/* 缩略图是用户刚刚上传的受控资源:next/image 需要域名白名单,此处用原生 img 更稳 */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt={img.name ?? ''} className="h-full w-full object-cover" />
              <Button
                size="icon-3xs"
                aria-label={removeLabel}
                onClick={() => onRemoveImage(index)}
                className="absolute right-1 top-1 rounded-md bg-black/60 text-white hover:bg-black/70 hover:text-white"
                variant="icon-muted"
              >
                <X />
              </Button>
            </div>
          ))}
          {uploading && (
            <div className="flex h-20 w-20 items-center justify-center rounded-md border border-dashed border-stroke-default text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          )}
        </div>
      )}

      <Textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={2}
        disabled={disabled}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canSubmit) {
            e.preventDefault()
            onSubmit()
          }
        }}
        className={cn(
          // 外层输入条已有唯一 1px 描边与圆角;这里清零共享 Textarea 的默认描边/阴影/聚焦环,避免双圈。
          'min-h-[52px] w-full resize-none rounded-none border-0 bg-transparent text-body leading-relaxed shadow-none',
          'placeholder:text-muted-foreground focus-visible:outline-none',
        )}
      />

      <div className="mt-1 flex items-center gap-1">
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files)
            e.currentTarget.value = ''
          }}
        />
        <input
          ref={albumRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files)
            e.currentTarget.value = ''
          }}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={cameraLabel}
          disabled={disabled || uploading || atLimit}
          onClick={() => cameraRef.current?.click()}
        >
          <Camera className="h-4 w-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={albumLabel}
          disabled={disabled || uploading || atLimit}
          onClick={() => albumRef.current?.click()}
        >
          <ImagePlus className="h-4 w-4" />
        </Button>

        <span className="mx-1 text-label text-muted-foreground tabular-nums">
          {`${images.length}/${maxImages}`}
        </span>

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button
              variant="bare"
              size="sm"
              type="button"
              disabled={disabled || models.length === 0}
              className={cn(
                '',
                'ml-auto inline-flex max-w-[180px] items-center gap-1 rounded-md px-2 text-label',
                'text-foreground transition-colors hover:bg-muted',
                'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus',
              )}
              aria-label={modelLabel}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span className="truncate">{selectedName}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="center"
              sideOffset={6}
              className="z-popover max-h-80 w-64 overflow-y-auto rounded-md border border-stroke-default bg-popover p-1 shadow-elevation-md"
            >
              <DropdownMenu.Label className="px-2 py-1 text-label text-muted-foreground">
                {modelLabel}
              </DropdownMenu.Label>
              <DropdownMenu.Item
                onSelect={() => onModelChange('')}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-body outline-none',
                  'data-[highlighted]:bg-muted',
                )}
              >
                <Check className={cn('h-4 w-4', model === '' ? 'opacity-100' : 'opacity-0')} />
                <span className="truncate">{autoLabel}</span>
              </DropdownMenu.Item>
              {models.map((m) => (
                <DropdownMenu.Item
                  key={m.id}
                  onSelect={() => onModelChange(m.id)}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-body outline-none',
                    'data-[highlighted]:bg-muted',
                  )}
                >
                  <Check className={cn('h-4 w-4', model === m.id ? 'opacity-100' : 'opacity-0')} />
                  <span className="truncate">{m.name}</span>
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        <Button type="button" size="sm" onClick={onSubmit} disabled={!canSubmit}>
          {loading ? (
            <Loader2 className="mr-1 h-4 w-4 animate-spin" />
          ) : (
            <Send className="mr-1 h-4 w-4" />
          )}
          {submitLabel}
        </Button>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
