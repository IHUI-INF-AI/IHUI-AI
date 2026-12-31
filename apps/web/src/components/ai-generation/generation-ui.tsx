// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { ReactNode } from 'react'
import Image from 'next/image'
import { Download } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  Loading,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@ihui/ui-react'
import { aiTaskStatusLabel } from '@/lib/ai-task-status-label'
import { toMediaImageUrl, toMediaStreamUrl } from '@/lib/media-proxy'
import { AiDiagnosisCard } from '@/components/ai/ai-assist'

const GENERATION_TEXTAREA_CLS =
  'flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-sm shadow-elevation-sm placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus'

/** AI 生成表单统一卡片外壳:标题 + 说明 + 4 间距内容区。 */
export function AiGenerationCard({
  title,
  subtitle,
  children,
}: {
  title: ReactNode
  subtitle: ReactNode
  children: ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <p className="text-body text-muted-foreground">{subtitle}</p>
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  )
}

/** AI 生成表单共用的提示词输入框。 */
export function AiPromptField({
  id,
  value,
  onChange,
  rows = 3,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  rows?: number
}) {
  const t = useTranslations('aiGeneration')
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{t('prompt')}</Label>
      <Textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t('promptPlaceholder')}
        rows={rows}
        className={GENERATION_TEXTAREA_CLS}
      />
    </div>
  )
}

/** AI 生成表单共用的图生视频图片地址输入框。 */
export function AiImageUrlField({
  id,
  value,
  onChange,
}: {
  id: string
  value: string
  onChange: (value: string) => void
}) {
  const t = useTranslations('aiGeneration')
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{t('imageToVideo')}</Label>
      <Input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t('imageUrlPlaceholder')}
      />
    </div>
  )
}

type AiSelectOption = string | { value: string; label: ReactNode }

/** AI 生成表单共用的下拉选择字段。 */
export function AiSelectField({
  label,
  value,
  onValueChange,
  options,
}: {
  label: ReactNode
  value: string
  onValueChange: (value: string) => void
  options: readonly AiSelectOption[]
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => {
            const optionValue = typeof option === 'string' ? option : option.value
            return (
              <SelectItem key={optionValue} value={optionValue}>
                {typeof option === 'string' ? option : option.label}
              </SelectItem>
            )
          })}
        </SelectContent>
      </Select>
    </div>
  )
}

/** AI 生成表单共用的提交按钮。 */
export function AiGenerateButton({
  pending,
  onClick,
  label,
}: {
  pending: boolean
  onClick: () => void
  label?: string
}) {
  const t = useTranslations('aiGeneration')
  return (
    <Button onClick={onClick} disabled={pending} aria-busy={pending}>
      {pending && <Loading iconOnly size="md" className="h-4 w-4" />}
      {pending ? t('generating') : (label ?? t('generate'))}
    </Button>
  )
}

interface GenerationTask {
  status?: string
  error?: string | null
  message?: string | null
}

/** 视频生成任务结果区：任务号/状态、轮询、失败诊断与视频列表。 */
export function VideoGenTaskResult({
  taskId,
  task,
  videos,
  showEmptyResult = false,
  pollingStatuses = ['pending', 'running'],
  errorSource = 'error',
  showDiagnosis = true,
}: {
  taskId: string | null
  task?: GenerationTask | null
  videos: readonly string[]
  showEmptyResult?: boolean
  pollingStatuses?: readonly string[]
  errorSource?: 'error' | 'message'
  showDiagnosis?: boolean
}) {
  const t = useTranslations('aiGeneration')
  if (!taskId) return null
  const status = task?.status
  const errorText = errorSource === 'message' ? task?.message : task?.error
  const isPolling = status ? pollingStatuses.includes(status) : false
  return (
    <div className="space-y-3">
      <div className="text-body text-muted-foreground">
        {t('taskId')}: {taskId} · {t('status')}: {aiTaskStatusLabel(task?.status, t)}
      </div>
      {isPolling ? (
        <div className="flex items-center gap-2 text-body text-muted-foreground">
          <Loading iconOnly size="md" className="h-4 w-4" />
          {t('polling')}
        </div>
      ) : null}
      {status === 'failed' && errorText ? (
        showDiagnosis ? (
          <div className="space-y-2">
            <p className="text-body text-destructive">{errorText}</p>
            <AiDiagnosisCard
              ctx={{
                channel: 'generic',
                errorCode: 'aiGen.task_failed',
                errorText,
              }}
            />
          </div>
        ) : (
          <p className="text-body text-destructive">{errorText}</p>
        )
      ) : null}
      {showEmptyResult && status === 'succeeded' && videos.length === 0 ? (
        <p className="text-body text-muted-foreground">{t('noResult')}</p>
      ) : null}
      {videos.map((url) => (
        <video key={url} src={toMediaStreamUrl(url)} controls className="w-full rounded-md">
          <track kind="captions" />
        </video>
      ))}
    </div>
  )
}

/** 文本生成结果区。 */
export function AiTextResult({ answer }: { answer: string }) {
  const t = useTranslations('aiGeneration')
  if (!answer) return null
  return (
    <div className="space-y-1">
      <div className="text-body font-medium">{t('result')}</div>
      <div className="whitespace-pre-wrap rounded-md bg-muted-soft p-3 text-body">{answer}</div>
    </div>
  )
}

/** 音乐生成结果列表。 */
export function AiAudioList({ audios }: { audios: readonly string[] }) {
  return (
    <>
      {audios.map((url) => (
        <audio key={url} src={toMediaStreamUrl(url)} controls className="w-full">
          <track kind="captions" />
        </audio>
      ))}
    </>
  )
}

/** 图片生成任务结果区：任务号/状态、轮询、失败诊断、空结果与图片九宫格。 */
export function ImageGenTaskResult({
  taskId,
  task,
  images,
  prompt,
}: {
  taskId: string | null
  task?: GenerationTask | null
  images: readonly string[]
  prompt: string
}) {
  const t = useTranslations('aiGeneration')
  if (!taskId) return null
  const status = task?.status
  return (
    <div className="space-y-3">
      <div className="text-body text-muted-foreground">
        {t('taskId')}: {taskId} · {t('status')}: {aiTaskStatusLabel(task?.status, t)}
      </div>
      {status === 'pending' || status === 'running' ? (
        <div className="flex items-center gap-2 text-body text-muted-foreground">
          <Loading iconOnly size="md" className="h-4 w-4" />
          {t('polling')}
        </div>
      ) : null}
      {status === 'failed' && task?.error ? (
        <div className="space-y-2">
          <p className="text-body text-destructive">{task.error}</p>
          <AiDiagnosisCard
            ctx={{
              channel: 'generic',
              errorCode: 'aiGen.task_failed',
              errorText: task.error,
            }}
          />
        </div>
      ) : null}
      {status === 'succeeded' && images.length === 0 ? (
        <p className="text-body text-muted-foreground">{t('noResult')}</p>
      ) : null}
      <ImageGenGallery images={images} prompt={prompt} />
    </div>
  )
}
/** 图片生成结果九宫格：图片预览与下载入口。 */
export function ImageGenGallery({
  images,
  prompt,
  shortKey = false,
}: {
  images: readonly string[]
  prompt: string
  shortKey?: boolean
}) {
  const t = useTranslations('aiGeneration')
  return (
    <div className="grid grid-cols-2 gap-3">
      {images.map((url) => (
        <div key={shortKey ? url.slice(-24) : url} className="space-y-1">
          <Image
            src={toMediaImageUrl(url)}
            alt={prompt}
            width={800}
            height={600}
            unoptimized
            className="h-auto w-full rounded-md"
          />
          <a
            href={url}
            download
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-label text-primary hover:underline"
          >
            <Download className="h-3 w-3" />
            {t('download')}
          </a>
        </div>
      ))}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠