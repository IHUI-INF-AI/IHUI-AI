// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import { useAiTask } from '@/lib/ai-task-query'
import * as React from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common'

import { fetchApi } from '@/lib/api'
import { extractMediaUrls } from '@/lib/ai-media'
import { bareMediaModelId } from '@ihui/shared'
import { openPaidConsentFromError, takePaidConsentToken } from '@/stores/ai-paid-consent-dialog'
import { ModelSelect, NumImagesSelect, usePublicImageModels } from './vendor-models'
import {
  AiGenerateButton,
  AiGenerationCard,
  AiPromptField,
  AiSelectField,
  ImageGenTaskResult,
} from './generation-ui'

// 生图模型 fallback(动态目录失败时使用):GPT Image 六档(2026-12-14 实测)
// + Agnes 两档(历史通道保留可用)。标签原样使用模型 ID,不改名。
const MODELS = [
  { value: 'gpt-image-2.5', label: 'gpt-image-2.5' },
  { value: 'gpt-image-2.6-flare', label: 'gpt-image-2.6-flare' },
  { value: 'gpt-image-2.5-flare', label: 'gpt-image-2.5-flare' },
  { value: 'gpt-image-2.5-sunburst', label: 'gpt-image-2.5-sunburst' },
  { value: 'gpt-image-2', label: 'gpt-image-2' },
  { value: 'gpt-image-2.6-sunburst', label: 'gpt-image-2.6-sunburst' },
  { value: 'agnes-image-2.5-flash', label: 'agnes-image-2.5-flash' },
  { value: 'agnes-image-2.1-flash', label: 'agnes-image-2.1-flash' },
] as const
// Agnes 官方推荐 size 档位(1K/2K/3K/4K)
const SIZES = ['1K', '2K', '3K', '4K'] as const
// Agnes 支持的宽高比
const RATIOS = ['1:1', '16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '21:9'] as const

export const ImageGenAgnes = React.memo(function ImageGenAgnes() {
  const t = useTranslations('aiGeneration')
  const [prompt, setPrompt] = React.useState('')
  const [model, setModel] = React.useState<string>(MODELS[0].value)
  const [size, setSize] = React.useState<string>(SIZES[0])
  const [ratio, setRatio] = React.useState<string>(RATIOS[0])
  const [numImages, setNumImages] = React.useState<string>('1')
  const [taskId, setTaskId] = React.useState<string | null>(null)
  const { options: modelOptions, isDynamic, isLoading } = usePublicImageModels(MODELS)

  const mutation = useMutation({
    mutationFn: async (payload: {
      prompt: string
      model: string
      size: string
      ratio: string
      n?: number
    }) => {
      // 2026-12-14:GPT Image 走 SwiftAPI 通道,Agnes 仍走原端点。
      const bareModel = bareMediaModelId(payload.model)
      const endpoint = bareModel.startsWith('gpt-image-')
        ? '/api/ai/swiftapi/image'
        : '/api/ai/agnes/image'
      const paidConsent =
        endpoint === '/api/ai/swiftapi/image' ? takePaidConsentToken(bareModel) : undefined
      const res = await fetchApi<{ taskId: string; status: string }>(endpoint, {
        method: 'POST',
        headers: paidConsent ? { 'x-ihui-paid-consent': paidConsent } : undefined,
        body: JSON.stringify(payload),
      })
      if (!res.success && res.errorCode === 'PAID_CHANNEL_NOT_AUTHORIZED') {
        const err = new Error(res.error) as Error & {
          errorCode?: string
          payload?: typeof payload
          modelId?: string
        }
        err.errorCode = res.errorCode
        err.payload = payload
        err.modelId = bareModel
        throw err
      }
      return unwrapApiResult(res)
    },
    onSuccess: (data) => {
      setTaskId(data.taskId)
      toast.success(t('taskSubmitted'))
    },
    onError: (
      err: Error & {
        errorCode?: string
        payload?: { prompt: string; model: string; size: string; ratio: string; n?: number }
        modelId?: string
      },
    ) => {
      const opened = openPaidConsentFromError(
        err.errorCode,
        { providerCode: 'swiftapi_image', modelId: err.modelId },
        err.message,
        undefined,
        err.payload ? () => mutation.mutate(err.payload!) : undefined,
      )
      if (!opened) toast.error(toUserFriendlyMessage(err))
    },
  })

  const { data: task } = useAiTask(taskId)

  const images = task?.status === 'succeeded' ? extractMediaUrls(task.result) : []

  const onSubmit = () => {
    if (!prompt.trim()) {
      toast.error(t('promptRequired'))
      return
    }
    setTaskId(null)
    const n = Number(numImages)
    mutation.mutate({
      prompt: prompt.trim(),
      model,
      size,
      ratio,
      ...(Number.isFinite(n) && n > 1 ? { n: Math.min(4, Math.floor(n)) } : {}),
    })
  }

  return (
    <AiGenerationCard title={t('agnesImageTitle')} subtitle={t('agnesImageSubtitle')}>
      <AiPromptField id="agnes-img-prompt" value={prompt} onChange={setPrompt} />
      <ModelSelect
        options={modelOptions}
        value={model}
        onChange={setModel}
        isDynamic={isDynamic}
        isLoading={isLoading}
      />
      <div className="grid grid-cols-3 gap-4">
        <AiSelectField label={t('size')} value={size} onValueChange={setSize} options={SIZES} />
        <AiSelectField
          label={t('aspectRatio')}
          value={ratio}
          onValueChange={setRatio}
          options={RATIOS}
        />
        <NumImagesSelect value={numImages} onChange={setNumImages} />
      </div>
      <AiGenerateButton pending={mutation.isPending} onClick={onSubmit} />

      <ImageGenTaskResult taskId={taskId} task={task} images={images} prompt={prompt} />
    </AiGenerationCard>
  )
})

export default ImageGenAgnes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
