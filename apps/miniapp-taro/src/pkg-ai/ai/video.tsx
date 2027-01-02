// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useI18n } from '@/i18n'
import { View, Text, ScrollView } from '@tarojs/components'
import { FocusTextarea, OpenTypeButton } from '@/components/FocusField'
import Taro, { useDidShow, useRouter, useShareAppMessage } from '@tarojs/taro'
import { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import { fetchModels, generateAgnesVideo, getAgnesVideoTask } from '@/api'
import { categoryOf, isHealthyCatalogModel, splitModelCatalog } from '@/utils/model-catalog'
import { isExecutableMediaModel } from '@ihui/shared/constants/model-catalog'
import { logger } from '@/utils/logger'
import VideoPlayer from '@/components/VideoPlayer'
import { EmptyState, ErrorState } from '@/components/ScreenStates.taro'
import { formatAiMessageTime as fmtTime } from './format-time'
import { safeDecodeURIComponent } from '@ihui/shared'
import ThemeRoot from '@/components/ThemeRoot'
import { onToast } from '@/host/on-toast'
import { toFriendlyOr } from '@ihui/shared/utils'
import { resolveWebAssetUrl } from '@/utils/web-asset-url'
import { Tappable, Button as SharedButton } from '@ihui/ui-native'

type Status = 'idle' | 'pending' | 'running' | 'succeeded' | 'failed'

interface VideoModelOption {
  id: string
  name: string
}

const RESOLUTIONS = ['720p', '1080p']
const POLL_INTERVAL_MS = 5000
const POLL_MAX_FAILURES = 3
const STORAGE_KEY = 'ihui_video_history'

interface HistoryItem {
  id: string
  vendor: string
  prompt: string
  videoUrl?: string
  createdAt: number
  status: Status
}
function loadHistory(): HistoryItem[] {
  try {
    const raw = Taro.getStorageSync(STORAGE_KEY)
    return Array.isArray(raw) ? raw : []
  } catch {
    return []
  }
}

function saveHistory(items: HistoryItem[]): void {
  try {
    Taro.setStorageSync(STORAGE_KEY, items.slice(0, 10))
  } catch {
    // ignore
  }
}

function extractVideoUrl(data: unknown): string {
  if (!data || typeof data !== 'object') return ''
  if (Array.isArray(data)) {
    for (const item of data) {
      const url = extractVideoUrl(item)
      if (url) return url
    }
    return ''
  }
  const obj = data as Record<string, unknown>
  for (const key of ['url', 'videoUrl', 'video_url', 'downloadUrl', 'output']) {
    const v = obj[key]
    if (typeof v !== 'string') continue
    const trimmed = v.trim()
    if (!trimmed) continue
    // 本地免费视频通道返回站内 `/uploads/...` 相对路径；只认 http(s) 会把已出片的成片误判为空。
    if (/^https?:\/\//.test(trimmed) || trimmed.startsWith('/')) {
      return resolveWebAssetUrl(trimmed) || trimmed
    }
  }
  for (const key of ['result', 'data', 'output', 'metadata', 'results']) {
    const nested = obj[key]
    if (nested && typeof nested === 'object') {
      const url = extractVideoUrl(nested)
      if (url) return url
    }
  }
  return ''
}

export default function VideoPage() {
  const { t } = useI18n()
  const router = useRouter()
  const [vendor, setVendor] = useState('')
  const [models, setModels] = useState<VideoModelOption[]>([])
  const [modelsLoading, setModelsLoading] = useState(true)
  const [modelsError, setModelsError] = useState(false)
  const [prompt, setPrompt] = useState('')
  const [resolution, setResolution] = useState('720p')
  const [status, setStatus] = useState<Status>('idle')
  const [taskId, setTaskId] = useState('')
  const [resultUrl, setResultUrl] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [history, setHistory] = useState<HistoryItem[]>([])
  const pendingRef = useRef<{ prompt: string; vendor: string } | null>(null)

  const loadModels = useCallback((force = false) => {
    setModelsLoading(true)
    setModelsError(false)
    return fetchModels({ force })
      .then((res) => {
        const healthy = (res?.models || []).filter(isHealthyCatalogModel)
        const primary = splitModelCatalog(healthy).primary
        const options = primary
          .filter((m) => categoryOf(m) === 'video' && isExecutableMediaModel(m.id, 'video'))
          .map((m) => ({ id: m.id, name: m.name || m.id }))
        setModels(options)
        setVendor((prev) => (options.some((o) => o.id === prev) ? prev : options[0]?.id || ''))
      })
      .catch((e) => {
        logger.error('ai/video', '加载视频模型目录', e)
        setModelsError(true)
      })
      .finally(() => setModelsLoading(false))
  }, [])

  useDidShow(() => {
    setHistory(loadHistory())
    const incoming = router.params.prompt
    if (incoming) setPrompt(safeDecodeURIComponent(incoming))
    void loadModels()
  })

  useShareAppMessage(() => ({
    title: t('ai.video.title'),
    path: '/pkg-ai/ai/video',
  }))

  const statusText = useMemo(() => {
    switch (status) {
      case 'pending':
        return t('ai.video.pending')
      case 'running':
        return t('ai.video.generating')
      case 'succeeded':
        return t('ai.video.succeeded')
      case 'failed':
        return t('ai.video.failed')
      default:
        return ''
    }
  }, [status, t])

  const recordSuccess = useCallback((url: string, pending: { prompt: string; vendor: string }) => {
    setResultUrl(url)
    setStatus('succeeded')
    setErrorMsg('')
    const item: HistoryItem = {
      id: `${Date.now()}`,
      vendor: pending.vendor,
      prompt: pending.prompt,
      videoUrl: url,
      createdAt: Date.now(),
      status: 'succeeded',
    }
    const next = [item, ...loadHistory()].slice(0, 10)
    setHistory(next)
    saveHistory(next)
  }, [])

  useEffect(() => {
    if (!taskId) return
    let stopped = false
    let failures = 0
    let timer: ReturnType<typeof setTimeout> | null = null
    const tick = async () => {
      try {
        const task = await getAgnesVideoTask(taskId)
        if (stopped) return
        failures = 0
        const url = extractVideoUrl(task.result) || extractVideoUrl(task)
        if (task.status === 'succeeded') {
          const pending = pendingRef.current
          pendingRef.current = null
          setTaskId('')
          if (url && pending) {
            recordSuccess(url, pending)
          } else {
            setStatus('failed')
            setErrorMsg(t('ai.video.generateFailed'))
          }
          return
        }
        if (task.status === 'failed') {
          pendingRef.current = null
          setTaskId('')
          setStatus('failed')
          setErrorMsg(task.error || t('ai.video.generateFailed'))
          return
        }
        setStatus(task.status === 'running' ? 'running' : 'pending')
        timer = setTimeout(tick, POLL_INTERVAL_MS)
      } catch (e) {
        if (stopped) return
        failures += 1
        if (failures >= POLL_MAX_FAILURES) {
          logger.error('ai/video', '轮询视频任务', e)
          pendingRef.current = null
          setTaskId('')
          setStatus('failed')
          setErrorMsg(toFriendlyOr(e, t('ai.video.generateFailed')))
        } else {
          timer = setTimeout(tick, POLL_INTERVAL_MS)
        }
      }
    }
    void tick()
    return () => {
      stopped = true
      if (timer) clearTimeout(timer)
    }
  }, [taskId, t, recordSuccess])

  const onGenerate = useCallback(async () => {
    if (!prompt || !vendor || status === 'pending' || status === 'running') return
    if (!models.some((m) => m.id === vendor)) {
      onToast(t('ai.video.modelUnavailable'), { kind: 'error' })
      return
    }
    setStatus('pending')
    setErrorMsg('')
    setResultUrl('')
    const pending = { prompt, vendor }
    pendingRef.current = pending
    try {
      const ack = await generateAgnesVideo({
        prompt,
        model: vendor.split('/').pop(),
        mode: 'text',
        size: resolution.toUpperCase(),
      })
      const immediateUrl = extractVideoUrl(ack.raw) || extractVideoUrl(ack)
      if (immediateUrl) {
        pendingRef.current = null
        recordSuccess(immediateUrl, pending)
        return
      }
      if (!ack.taskId) throw new Error('video task returned no taskId')
      setStatus(ack.status === 'running' ? 'running' : 'pending')
      setTaskId(ack.taskId)
    } catch (e) {
      logger.error('ai/video', '生成视频', e)
      pendingRef.current = null
      setStatus('failed')
      setErrorMsg(toFriendlyOr(e, t('ai.video.generateFailed')))
    }
  }, [prompt, vendor, status, models, resolution, t, recordSuccess])

  const replayHistory = useCallback((item: HistoryItem) => {
    setVendor(item.vendor)
    setPrompt(item.prompt)
    if (item.videoUrl) {
      setResultUrl(item.videoUrl)
      setStatus('succeeded')
      setErrorMsg('')
    }
  }, [])

  const modelLabel = useCallback(
    (id: string) => models.find((m) => m.id === id)?.name || id.split('/').pop() || id,
    [models],
  )

  const onDownload = useCallback(async () => {
    if (!resultUrl) return
    try {
      const res = await Taro.downloadFile({ url: resultUrl })
      await Taro.saveVideoToPhotosAlbum({ filePath: res.tempFilePath })
      onToast(t('ai.video.downloadSuccess'), { kind: 'success' })
    } catch (e) {
      logger.error('ai/video', '下载视频', e)
      onToast(t('ai.video.downloadFailed'), { kind: 'error' })
    }
  }, [resultUrl, t])

  const onShare = useCallback(() => {
    Taro.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline'],
    } as Parameters<typeof Taro.showShareMenu>[0])
  }, [])

  return (
    <ThemeRoot className="min-h-screen bg-[var(--color-screen-canvas)]">
      <ScrollView scrollY className="h-screen">
        {models.length ? (
          <View className="flex flex-wrap gap-[16rpx] px-[24rpx] py-[24rpx]">
            {models.map((m) => (
              <SharedButton
                size="default"
                variant={vendor === m.id ? 'default' : 'tertiary'}
                key={m.id}
                className="flex-1"
                onClick={() => setVendor(m.id)}
                hoverClass="opacity-60"
              >
                <Text
                  className={`block text-sm ${vendor === m.id ? 'text-[var(--color-cta-foreground)]' : 'text-muted-foreground'}`}
                >
                  {m.name}
                </Text>
              </SharedButton>
            ))}
          </View>
        ) : null}

        {!modelsLoading && !models.length ? (
          <View className="mx-[24rpx] mt-[16rpx] bg-card rounded-lg p-[24rpx]">
            {modelsError ? (
              <EmptyState
                title={t('ai.video.loadModelsFailed')}
                actionLabel={t('common.retry')}
                onAction={() => void loadModels(true)}
              />
            ) : (
              <EmptyState title={t('ai.video.emptyModels')} />
            )}
          </View>
        ) : null}

        {modelsLoading && !models.length ? (
          <View className="px-[24rpx] py-[24rpx]">
            <Text className="block text-label text-muted-foreground">
              {t('ai.video.loadingModels')}
            </Text>
          </View>
        ) : null}

        {models.length ? (
          <View className="mx-[24rpx] mt-[16rpx] bg-card rounded-lg p-[24rpx]">
            <FocusTextarea
              className="w-full min-h-[192rpx] p-[24rpx] text-label bg-transparent border border-line-container rounded-md box-border"
              placeholder={t('ai.video.promptPlaceholder')}
              maxlength={500}
              value={prompt}
              onInput={(e) => setPrompt(e.detail.value)}
            />
            <View className="flex gap-[16rpx] mt-[24rpx]">
              <View className="flex-1">
                <Text className="block text-badge text-muted-foreground mb-[8rpx]">
                  {t('ai.video.resolution')}
                </Text>
                <View className="flex gap-[8rpx]">
                  {RESOLUTIONS.map((opt) => (
                    <SharedButton
                      size="xs"
                      variant={resolution === opt ? 'default' : 'tertiary'}
                      key={opt}
                      className="flex-1"
                      onClick={() => setResolution(opt)}
                      hoverClass="opacity-60"
                    >
                      {opt}
                    </SharedButton>
                  ))}
                </View>
              </View>
            </View>
            <SharedButton
              size="lg"
              variant="default"
              hoverClass="opacity-60"
              className="mt-[24rpx] w-full"
              disabled={!prompt || !vendor || status === 'pending' || status === 'running'}
              onClick={onGenerate}
            >
              {status === 'pending' || status === 'running' ? statusText : t('ai.video.generate')}
            </SharedButton>
          </View>
        ) : null}

        {status !== 'idle' && status !== 'failed' ? (
          <View className="mx-[24rpx] mt-[16rpx] bg-card rounded-lg p-[24rpx]">
            <Text className="block text-body font-medium text-foreground mb-[16rpx]">
              {statusText}
            </Text>
            {resultUrl ? (
              <VideoPlayer src={resultUrl} />
            ) : (
              <View className="h-[420rpx] flex items-center justify-center bg-[var(--color-black)] rounded-md">
                <Text className="text-label text-[var(--color-text-tertiary)]">{statusText}</Text>
              </View>
            )}
            {resultUrl ? (
              <View className="flex gap-[16rpx] mt-[24rpx]">
                <OpenTypeButton size="lg" variant="outline" className="flex-1" onClick={onDownload}>
                  {t('ai.video.download')}
                </OpenTypeButton>
                <OpenTypeButton
                  size="lg"
                  variant="outline"
                  className="flex-1"
                  onClick={onShare}
                  openType="share"
                >
                  {t('ai.video.share')}
                </OpenTypeButton>
              </View>
            ) : null}
          </View>
        ) : null}

        {status === 'failed' ? (
          <View className="mx-[24rpx] mt-[16rpx]">
            <ErrorState message={t('ai.video.failed')} desc={errorMsg} onRetry={onGenerate} />
          </View>
        ) : null}

        <View className="mx-[24rpx] mt-[24rpx] mb-[48rpx] bg-card rounded-lg p-[24rpx]">
          <Text className="block text-body font-medium text-foreground mb-[16rpx]">
            {t('ai.video.history')}
          </Text>
          {history.length ? (
            <View className="flex flex-col gap-[16rpx]">
              {history.map((h) => (
                <Tappable
                  key={h.id}
                  className="flex items-center py-[16rpx] bg-background rounded-md px-[16rpx]"
                  onClick={() => replayHistory(h)}
                  hoverClass="opacity-60"
                >
                  <Text className="flex-1 text-label text-foreground truncate">{h.prompt}</Text>
                  <Text className="text-badge text-[var(--color-text-tertiary)] ml-[16rpx]">
                    {modelLabel(h.vendor)} · {fmtTime(h.createdAt)}
                  </Text>
                </Tappable>
              ))}
            </View>
          ) : (
            <EmptyState appearance="inline" title={t('ai.video.emptyHistory')} />
          )}
        </View>
      </ScrollView>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
