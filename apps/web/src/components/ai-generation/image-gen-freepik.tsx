// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useAiTask } from '@/lib/ai-task-query'
import * as React from 'react'
import { Loader2 } from 'lucide-react'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common'

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { extractMediaUrls } from '@/lib/ai-media'
import { AiGenerateButton, AiPromptField, ImageGenGallery } from './generation-ui'

const MODELS = ['mystic', 'classic', 'realism'] as const

interface FreepikSubmitResult {
  data?: { task_id?: string }
  poll_model?: string
}

interface FreepikTaskResult {
  data?: { status?: string }
}

export function ImageGenFreepik() {
  const t = useTranslations('aiGeneration')
  const [prompt, setPrompt] = React.useState('')
  const [model, setModel] = React.useState<string>(MODELS[0])
  const [poll, setPoll] = React.useState<{ taskId: string; model: string } | null>(null)

  const mutation = useMutation({
    mutationFn: async (payload: { prompt: string; model: string }) => {
      const res = await fetchApi<FreepikSubmitResult>('/api/ai/freepik/generate', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      if (!res.success) throw new Error(res.error)
      const taskId = res.data?.data?.task_id
      if (!taskId) throw new Error(t('noResult'))
      return { taskId, model: res.data?.poll_model ?? payload.model }
    },
    onSuccess: ({ taskId, model: pollModel }) => {
      setPoll({ taskId, model: pollModel })
      toast.success(t('taskSubmitted'))
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const { data: task } = useAiTask<FreepikTaskResult>(poll?.taskId ?? null, {
    key: 'freepik-task',
    extraKey: poll?.model,
    path: () =>
      `/api/ai/freepik/tasks/${poll?.taskId}?model=${encodeURIComponent(poll?.model ?? '')}`,
    intervalMs: 5000,
    isTerminal: (result) => {
      const status = result.data?.status
      return status === 'COMPLETED' || status === 'FAILED'
    },
  })

  const status = task?.data?.status
  const images = status === 'COMPLETED' && task ? extractMediaUrls(task) : []

  const statusLabel = (s?: string): string => {
    switch (s) {
      case 'COMPLETED':
        return t('statusSucceeded')
      case 'FAILED':
        return t('statusFailed')
      case 'CREATED':
      case 'IN_PROGRESS':
        return t('statusRunning')
      default:
        return t('polling')
    }
  }

  const onSubmit = () => {
    if (!prompt.trim()) {
      toast.error(t('promptRequired'))
      return
    }
    setPoll(null)
    mutation.mutate({ prompt: prompt.trim(), model })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('freepikImageTitle')}</CardTitle>
        <p className="text-body text-muted-foreground">{t('freepikImageSubtitle')}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <AiPromptField id="freepik-img-prompt" value={prompt} onChange={setPrompt} />
        <div className="space-y-2">
          <Label>{t('model')}</Label>
          <Select value={model} onValueChange={setModel}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MODELS.map((m) => (
                <SelectItem key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <AiGenerateButton pending={mutation.isPending} onClick={onSubmit} />

        {poll && (
          <div className="space-y-3">
            <div className="text-body text-muted-foreground">
              {t('taskId')}: {poll.taskId} · {t('status')}: {statusLabel(status)}
            </div>
            {status !== 'COMPLETED' && status !== 'FAILED' ? (
              <div className="flex items-center gap-2 text-body text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('polling')}
              </div>
            ) : null}
            {status === 'FAILED' ? (
              <p className="text-body text-destructive">{t('statusFailed')}</p>
            ) : null}
            {status === 'COMPLETED' && images.length === 0 ? (
              <p className="text-body text-muted-foreground">{t('noResult')}</p>
            ) : null}
            <ImageGenGallery images={images} prompt={prompt} />
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default ImageGenFreepik
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
