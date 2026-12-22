// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import type { GenerationType, ImageProvider, VideoProvider } from '@/components/ai/types'
import { ResourceLibrary } from '@/components/ai-generation/resource-library'

import { AiGenerationHeader } from './AiGenerationHeader'
import { AiGenerationContent } from './AiGenerationContent'
import { callApi } from './helpers'

/** 生成结果预览(图片查看器/视频播放器)只在拿到产物后按需加载。 */
const AiGenerationPreview = dynamic(
  () => import('./AiGenerationPreview').then((m) => m.AiGenerationPreview),
  { loading: () => null },
)
import type { ResourceType } from './types'
import { fetchApi } from '@/lib/api'
import { extractMediaUrls } from '@/lib/ai-media'
import { PageShell } from '@/components/common'
import { openPaidConsentFromError, takePaidConsentToken } from '@/stores/ai-paid-consent-dialog'

export default function AiGenerationPageClient() {
  const [type, setType] = React.useState<GenerationType>('auto')
  const [autoMode, setAutoMode] = React.useState('text')
  const [imageMode, setImageMode] = React.useState('agnes')
  const [videoMode, setVideoMode] = React.useState('generic')
  const [musicMode, setMusicMode] = React.useState('generic')
  const [model3DMode, setModel3DMode] = React.useState('generic')
  const [lastImage, setLastImage] = React.useState<string | null>(null)
  const [lastVideo, setLastVideo] = React.useState<string | null>(null)

  const resourceType: ResourceType | undefined =
    type === 'image'
      ? 'image'
      : type === 'video'
        ? 'video'
        : type === 'audio' || type === 'music'
          ? 'audio'
          : type === '3d'
            ? '3d'
            : undefined

  const onGenerateText = (prompt: string) =>
    callApi('/api/ai/dashscope/chat', { prompt, model: 'qwen3-max' }, 'text', {
      providerCode: 'dashscope',
      modelId: 'qwen3-max',
    })

  const onGenerateImage = async (prompt: string, provider: ImageProvider, size: string) => {
    const url = await (provider === 'qwen'
      ? callApi('/api/ai/dashscope/image', { prompt, model: 'wan2.6-t2i', size, n: 1 }, 'media', {
          providerCode: 'dashscope',
          modelId: 'wan2.6-t2i',
        })
      : provider === 'doubao'
        ? callApi(
            '/api/ai/doubao/image',
            { prompt, model: 'doubao-seedream-3-0-t2i-250415', size },
            'media',
            { providerCode: 'doubao', modelId: 'doubao-seedream-3-0-t2i-250415' },
          )
        : provider === 'agnes'
          ? callApi('/api/ai/agnes/image', { prompt, size }, 'media') // method: POST
          : callApi('/api/ai/jimeng4/image', { prompt, width: 1024, height: 1024 }, 'media', {
              providerCode: 'jimeng4',
              modelId: 'jimeng-image',
            }))
    setLastImage(url)
    return url
  }

  // Kling 文生视频真腿:POST /api/chat/kling/video/generate 为异步任务(返回 task_id),
  // 需轮询 GET /api/chat/kling/task/:taskId 至终态再取产物 URL。
  // resolution 不在后端 klingVideoSchema 在册字段,按 zod strip 语义不发送。
  const generateKlingVideo = async (prompt: string): Promise<string> => {
    const consentToken = takePaidConsentToken('kling-v3')
    const headers: Record<string, string> = {}
    if (consentToken) headers['x-ihui-paid-consent'] = consentToken
    const submit = await fetchApi<{ task_id?: string }>('/api/chat/kling/video/generate', {
      method: 'POST',
      headers,
      body: JSON.stringify({ prompt, duration: '5' }),
    })
    if (!submit.success) {
      if (submit.errorCode === 'PAID_CHANNEL_NOT_AUTHORIZED' && !consentToken) {
        openPaidConsentFromError(
          submit.errorCode,
          { providerCode: 'kling', modelId: 'kling-v3' },
          submit.error,
          undefined,
          () => generateKlingVideo(prompt).then(() => undefined),
        )
      }
      throw new Error(submit.error || 'Request failed')
    }
    const taskId = submit.data?.task_id
    if (!taskId) throw new Error('No task_id in response')
    for (let attempt = 0; attempt < 100; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 3000))
      const poll = await fetchApi<unknown>(`/api/chat/kling/task/${taskId}`)
      if (!poll.success) throw new Error(poll.error || 'Request failed')
      const status = (poll.data as { task_status?: string } | undefined)?.task_status
      if (status === 'succeed') {
        const url = extractMediaUrls(poll.data)[0]
        if (!url) throw new Error('No media URL in response')
        return url
      }
      if (status === 'fail') throw new Error('Kling 视频生成失败')
    }
    throw new Error('Kling 视频生成超时')
  }

  const onGenerateVideo = async (prompt: string, provider: VideoProvider) => {
    const url = await (provider === 'kling'
      ? generateKlingVideo(prompt)
      : callApi('/api/ai/dashscope/video', { prompt, model: 'wan2.5-t2v-plus' }, 'media', {
          providerCode: 'dashscope',
          modelId: 'wan2.5-t2v-plus',
        }))
    setLastVideo(url)
    return url
  }

  const onGenerateAudio = (prompt: string, voice: string) =>
    callApi('/api/ai/audio/speech', { text: prompt, voice }, 'media', {
      providerCode: 'dashscope',
      modelId: 'cosyvoice-v2',
    })

  const onGenerateMusic = (prompt: string, genre: string, duration: number) =>
    callApi('/api/ai/suno/generate', { prompt: `${genre} ${prompt}`, duration }, 'media', {
      providerCode: 'suno',
      modelId: 'suno',
    })

  const onGenerateCode = (prompt: string, language: string) =>
    callApi(
      '/api/ai/dashscope/chat',
      { prompt: `Generate ${language} code: ${prompt}`, model: 'qwen3-max' },
      'text',
      { providerCode: 'dashscope', modelId: 'qwen3-max' },
    )

  const onGenerate3D = (prompt: string, format: string) =>
    callApi('/api/ai/tencent/hunyuan3d/submit', { Prompt: prompt, ResultFormat: format }, 'media', {
      providerCode: 'tencent',
      modelId: 'hunyuan3d',
    })

  const setters: Partial<Record<GenerationType, (v: string) => void>> = {
    auto: setAutoMode,
    image: setImageMode,
    video: setVideoMode,
    music: setMusicMode,
    '3d': setModel3DMode,
  }
  const modes: Partial<Record<GenerationType, string>> = {
    auto: autoMode,
    image: imageMode,
    video: videoMode,
    music: musicMode,
    '3d': model3DMode,
  }
  const currentMode = modes[type] ?? ''

  return (
    <PageShell className="mx-auto w-full max-w-7xl space-y-4">
      <AiGenerationHeader
        type={type}
        setType={setType}
        currentMode={currentMode}
        onSubTabClick={(v) => setters[type]?.(v)}
      />

      <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-5">
        <div className="min-[1024px]:col-span-3">
          <AiGenerationContent
            type={type}
            autoMode={autoMode}
            imageMode={imageMode}
            videoMode={videoMode}
            musicMode={musicMode}
            model3DMode={model3DMode}
            onGenerateText={onGenerateText}
            onGenerateImage={onGenerateImage}
            onGenerateVideo={onGenerateVideo}
            onGenerateAudio={onGenerateAudio}
            onGenerateMusic={onGenerateMusic}
            onGenerateCode={onGenerateCode}
            onGenerate3D={onGenerate3D}
          />
        </div>
        <div className="min-[1024px]:col-span-2">
          <ResourceLibrary type={resourceType} />
        </div>
      </div>

      {lastImage || lastVideo ? (
        <AiGenerationPreview
          lastImage={lastImage}
          lastVideo={lastVideo}
          onClear={() => {
            setLastImage(null)
            setLastVideo(null)
          }}
        />
      ) : null}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
