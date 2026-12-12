// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import * as React from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import {
  FileText,
  Link as LinkIcon,
  Type,
  ImageIcon,
  Film,
  ChevronDown,
  X,
  Loader2,
  TriangleAlert,
  RotateCw,
  Pencil,
} from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { toMediaImageUrl, toMediaStreamUrl } from '@/lib/media-proxy'
import { Tooltip } from '@/components/feedback'
import type { ReferenceType, ReferenceItem } from '@/hooks/use-message-references'
const MagicIcon = semanticIconComponent('aiMagic')

interface ContextReferencePanelProps {
  references: ReferenceItem[]
  onRemove?: (id: string) => void
  /** b75-5#1:失败附件重试回调 */
  onRetry?: (id: string) => void
  /** D124:打开位图标注编辑器(仅图片附件;标注结果由宿主回填为发送附件) */
  onAnnotate?: (id: string) => void
  /** 对话侧「AI 修订」入口(仅文档类附件;宿主负责取原始 File 与输入区正文) */
  onRevise?: (id: string) => void
}

/** 与 /api/office/revise 的正文抽取面保持一致(docx/pdf/文本类;xlsx/pptx 走导出兜底不限). */
const REVISE_EXTS = new Set([
  'doc',
  'docx',
  'pdf',
  'txt',
  'md',
  'markdown',
  'csv',
  'tsv',
  'json',
  'html',
  'htm',
])

function canReviseName(name: string): boolean {
  return REVISE_EXTS.has(name.split('.').pop()?.toLowerCase() ?? '')
}

const TYPE_META: Record<
  ReferenceType,
  { icon: React.ComponentType<{ className?: string }>; cls: string }
> = {
  file: { icon: FileText, cls: 'text-primary' },
  url: { icon: LinkIcon, cls: 'text-purple-500' },
  text: { icon: Type, cls: 'text-emerald-500' },
  image: { icon: ImageIcon, cls: 'text-amber-500' },
  video: { icon: Film, cls: 'text-rose-500' },
}

export function ContextReferencePanel({
  references,
  onRemove,
  onRetry,
  onAnnotate,
  onRevise,
}: ContextReferencePanelProps) {
  const t = useTranslations('chat')
  const td = useTranslations('docs.projectFiles')
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set())

  const toggle = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className="rounded-xl border bg-card">
      <div className="bg-muted/40 px-4 py-2.5">
        <h3 className="text-body font-semibold">{t('contextUsage.referenceTitle')}</h3>
      </div>
      <ul className="space-y-1">
        {references.length === 0 ? (
          <p className="py-8 text-center text-body text-muted-foreground">
            {t('contextUsage.noReferences')}
          </p>
        ) : (
          references.map((ref) => {
            const meta = TYPE_META[ref.type]
            const Icon = ref.icon ?? meta.icon
            const isOpen = expanded.has(ref.id)
            const hasPreview = Boolean(ref.preview) || Boolean(ref.thumbnail)
            const hasThumbnail = Boolean(ref.thumbnail)
            return (
              <li key={ref.id} className="px-4 py-2.5">
                <div className="flex items-center gap-2">
                  {/* 图片/视频缩略图优先显示(覆盖默认图标) */}
                  {hasThumbnail && ref.type === 'image' ? (
                    <Image
                      src={toMediaImageUrl(ref.thumbnail as string)}
                      alt={ref.label}
                      width={40}
                      height={40}
                      className="h-10 w-10 shrink-0 rounded-md border object-cover"
                    />
                  ) : hasThumbnail && ref.type === 'video' ? (
                    <video
                      src={toMediaStreamUrl(ref.thumbnail)}
                      className="h-10 w-10 shrink-0 rounded-md border bg-black object-cover"
                      muted
                      preload="metadata"
                    />
                  ) : (
                    <Icon className={cn('h-4 w-4 shrink-0', ref.iconColor ?? meta.cls)} />
                  )}
                  <button
                    type="button"
                    onClick={() => hasPreview && toggle(ref.id)}
                    className={cn(
                      'min-w-0 flex-1 text-left text-body',
                      hasPreview && 'cursor-pointer hover:text-primary',
                    )}
                  >
                    <span className="break-words">{ref.label}</span>
                  </button>
                  {/* 矩阵 A #19:附件上传状态指示(uploading 转圈 / error 红色警示)。
                      文案走 chat 命名空间取词,SVG 无原生 title 提示,外包一层 span 承载 */}
                  {ref.uploadState === 'uploading' && (
                    <Tooltip content={t('contextUsage.uploading')}>
                      <span className="shrink-0">
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin text-muted-foreground"
                          aria-label={t('contextUsage.uploading')}
                        />
                      </span>
                    </Tooltip>
                  )}
                  {ref.uploadState === 'error' && (
                    <span className="flex shrink-0 items-center gap-1" role="alert">
                      <Tooltip content={t('attachUploadFailed')}>
                        <TriangleAlert
                          className="h-3.5 w-3.5 text-destructive"
                          aria-label={t('contextUsage.uploadFailed')}
                        />
                      </Tooltip>
                      {onRetry && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 shrink-0 text-destructive hover:text-destructive/80"
                          onClick={() => onRetry(ref.id)}
                          aria-label={t('attachRetry', { defaultValue: '重试上传' })}
                        >
                          <RotateCw className="h-3 w-3" />
                        </Button>
                      )}
                    </span>
                  )}
                  {ref.uploadState === 'terminal' && (
                    <Tooltip
                      content={t('attachRetryExhausted', {
                        defaultValue: '重试次数已达上限,请删除后重新添加',
                      })}
                    >
                      <span className="shrink-0">
                        <TriangleAlert
                          className="h-3.5 w-3.5 text-destructive/60"
                          aria-label={t('attachRetryExhausted', {
                            defaultValue: '重试次数已达上限',
                          })}
                        />
                      </span>
                    </Tooltip>
                  )}
                  {hasPreview && (
                    <ChevronDown
                      className={cn(
                        'h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform',
                        isOpen && 'rotate-180',
                      )}
                    />
                  )}
                  {/* D124:图片附件在发送前可进位图标注编辑器(圈选框/箭头/画笔/文字),
                      结果由宿主回填为新的图片附件,复用既有上传通道 */}
                  {onAnnotate && ref.type === 'image' && ref.thumbnail && (
                    <Tooltip content={t('contextUsage.annotateImage')}>
                      <Button
                        variant="ghost"
                        size="icon-2xs"
                        className="text-muted-foreground hover:text-primary"
                        onClick={() => onAnnotate(ref.id)}
                        aria-label={t('contextUsage.annotateImage')}
                        data-testid={`annotate-image-${ref.id}`}
                      >
                        <Pencil className="h-3 w-3" />
                      </Button>
                    </Tooltip>
                  )}
                  {onRevise && ref.type === 'file' && canReviseName(ref.label) && (
                    <Tooltip content={td('aiRevise')}>
                      <Button
                        variant="ghost"
                        size="icon-2xs"
                        className="text-muted-foreground hover:text-primary"
                        onClick={() => onRevise(ref.id)}
                        aria-label={td('aiRevise')}
                        data-testid={`revise-reference-${ref.id}`}
                      >
                        <MagicIcon className="h-3 w-3" />
                      </Button>
                    </Tooltip>
                  )}
                  {onRemove && (
                    <Button aria-label="关闭"
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => onRemove(ref.id)}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}
                </div>
                {hasThumbnail && isOpen && (
                  <div className="mt-2 overflow-hidden rounded-md bg-muted/40 p-2">
                    {ref.type === 'image' ? (
                      <div className="relative h-64 w-full">
                        <Image
                          src={toMediaImageUrl(ref.thumbnail as string)}
                          alt={ref.label}
                          fill
                          className="rounded-md object-contain"
                        />
                      </div>
                    ) : (
                      <video
                        src={toMediaStreamUrl(ref.thumbnail)}
                        className="max-h-64 w-full rounded-md"
                        controls
                        preload="metadata"
                      >
                        <track kind="captions" />
                      </video>
                    )}
                  </div>
                )}
                {!hasThumbnail && ref.preview && isOpen && (
                  <p className="mt-1.5 whitespace-pre-wrap rounded-md bg-muted/40 px-2.5 py-1.5 text-label text-muted-foreground">
                    {ref.preview}
                  </p>
                )}
              </li>
            )
          })
        )}
      </ul>
    </div>
  )
}

export default ContextReferencePanel
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
