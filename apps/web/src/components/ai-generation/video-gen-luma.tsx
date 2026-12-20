// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { unwrapApiResult } from '@/lib/api-result'
import { useAiTask } from '@/lib/ai-task-query'
import * as React from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common'

import { Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { extractMediaUrls } from '@/lib/ai-media'
import {
  AiGenerateButton,
  AiImageUrlField,
  AiPromptField,
  AiSelectField,
  VideoGenTaskResult,
} from './generation-ui'

const DURATIONS = ['5s', '9s'] as const
const RESOLUTIONS = ['720p', '1080p', '4k'] as const
const MODELS = ['ray-2', 'ray-flash-2'] as const

export function VideoGenLuma() {
  const t = useTranslations('aiGeneration')
  const [prompt, setPrompt] = React.useState('')
  const [model, setModel] = React.useState<string>(MODELS[0])
  const [duration, setDuration] = React.useState<string>(DURATIONS[0])
  const [resolution, setResolution] = React.useState<string>(RESOLUTIONS[0])
  const [image, setImage] = React.useState('')
  const [taskId, setTaskId] = React.useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await fetchApi<{ taskId: string; status: string }>('/api/ai/luma/generate', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      return unwrapApiResult(res)
    },
    onSuccess: (data) => {
      setTaskId(data.taskId)
      toast.success(t('taskSubmitted'))
    },
    onError: (err: Error) => toast.error(err.message),
  })

  const { data: task } = useAiTask(taskId, {
    key: 'luma-task',
    path: (id) => `/api/ai/luma/tasks/${id}`,
  })

  const videos = task?.status === 'succeeded' ? extractMediaUrls(task.result) : []

  const onSubmit = () => {
    if (!prompt.trim()) {
      toast.error(t('promptRequired'))
      return
    }
    const payload: Record<string, unknown> = {
      prompt: prompt.trim(),
      model,
      duration,
      resolution,
    }
    if (image.trim()) payload.image = image.trim()
    setTaskId(null)
    mutation.mutate(payload)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('lumaVideoTitle')}</CardTitle>
        <p className="text-body text-muted-foreground">{t('lumaVideoSubtitle')}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <AiPromptField id="luma-prompt" value={prompt} onChange={setPrompt} />
        <div className="grid grid-cols-2 gap-4">
          <AiSelectField
            label={t('model')}
            value={model}
            onValueChange={setModel}
            options={MODELS}
          />
          <AiSelectField
            label={t('duration')}
            value={duration}
            onValueChange={setDuration}
            options={DURATIONS}
          />
          <AiSelectField
            label={t('resolution')}
            value={resolution}
            onValueChange={setResolution}
            options={RESOLUTIONS}
          />
        </div>
        <AiImageUrlField id="luma-image" value={image} onChange={setImage} />
        <AiGenerateButton pending={mutation.isPending} onClick={onSubmit} />

        <VideoGenTaskResult taskId={taskId} task={task} videos={videos} showEmptyResult />
      </CardContent>
    </Card>
  )
}

export default VideoGenLuma
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
