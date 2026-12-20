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
import { toMediaStreamUrl } from '@/lib/media-proxy'
import { AiGenerateButton, AiImageUrlField, AiPromptField } from './generation-ui'

const SIZES = ['1920x1080', '1080x1920', '1024x1024'] as const
const MODELS = ['cogvideox-3', 'cogvideox-2', 'cogvideox'] as const

interface ZhipuVideoSubmitResult {
  id?: string
  task_status?: string
}

interface ZhipuVideoTaskResult {
  task_status?: string
}

// 智谱 CogVideoX:POST 返回上游任务 id,GET /zhipu/video/tasks/:id 轮询上游状态
export function VideoGenZhipu() {
  const t = useTranslations('aiGeneration')
  const [prompt, setPrompt] = React.useState('')
  const [model, setModel] = React.useState<string>(MODELS[0])
  const [size, setSize] = React.useState<string>(SIZES[0])
  const [image, setImage] = React.useState('')
  const [upstreamId, setUpstreamId] = React.useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await fetchApi<ZhipuVideoSubmitResult>('/api/ai/zhipu/video', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      if (!res.success) throw new Error(res.error)
      if (!res.data?.id) throw new Error(t('noResult'))
      return res.data.id
    },
    onSuccess: (id) => {
      setUpstreamId(id)
      toast.success(t('taskSubmitted'))
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const { data: task } = useAiTask<ZhipuVideoTaskResult>(upstreamId, {
    key: 'zhipu-video-task',
    path: (id) => `/api/ai/zhipu/video/tasks/${id}`,
    intervalMs: 5000,
    isTerminal: (task) => task.task_status === 'SUCCESS' || task.task_status === 'FAIL',
  })

  const taskStatus = task?.task_status
  const videos = taskStatus === 'SUCCESS' && task ? extractMediaUrls(task) : []

  const statusLabel = (s?: string): string => {
    switch (s) {
      case 'SUCCESS':
        return t('statusSucceeded')
      case 'FAIL':
        return t('statusFailed')
      case 'PROCESSING':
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
    const payload: Record<string, unknown> = { prompt: prompt.trim(), model, size }
    if (image.trim()) payload.image_url = image.trim()
    setUpstreamId(null)
    mutation.mutate(payload)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('zhipuVideoTitle')}</CardTitle>
        <p className="text-body text-muted-foreground">{t('zhipuVideoSubtitle')}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <AiPromptField id="zhipu-video-prompt" value={prompt} onChange={setPrompt} />
        <div className="grid grid-cols-2 gap-4">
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
          <div className="space-y-2">
            <Label>{t('size')}</Label>
            <Select value={size} onValueChange={setSize}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SIZES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <AiImageUrlField id="zhipu-video-image" value={image} onChange={setImage} />
        <AiGenerateButton pending={mutation.isPending} onClick={onSubmit} />

        {upstreamId && (
          <div className="space-y-3">
            <div className="text-body text-muted-foreground">
              {t('taskId')}: {upstreamId} · {t('status')}: {statusLabel(taskStatus)}
            </div>
            {taskStatus !== 'SUCCESS' && taskStatus !== 'FAIL' ? (
              <div className="flex items-center gap-2 text-body text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('polling')}
              </div>
            ) : null}
            {taskStatus === 'FAIL' ? (
              <p className="text-body text-destructive">{t('statusFailed')}</p>
            ) : null}
            {taskStatus === 'SUCCESS' && videos.length === 0 ? (
              <p className="text-body text-muted-foreground">{t('noResult')}</p>
            ) : null}
            {videos.map((url) => (
              <video key={url} src={toMediaStreamUrl(url)} controls className="w-full rounded-md">
                <track kind="captions" />
              </video>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export default VideoGenZhipu
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
