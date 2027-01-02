// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { rpx } from '@/utils/rpx'
import { useI18n } from '@/i18n'
import { logger } from '@/utils/logger'
import { View, Text, Image } from '@tarojs/components'
import { FocusTextarea, OpenTypeButton } from '@/components/FocusField'
import LineIcon from '@/components/LineIcon'
import Taro, { useDidShow, useRouter, useShareAppMessage } from '@tarojs/taro'
import { useState, useCallback } from 'react'
import { fetchModels, generateImage } from '@/api'
import { categoryOf, isHealthyCatalogModel, splitModelCatalog } from '@/utils/model-catalog'
import { isExecutableMediaModel } from '@ihui/shared/constants/model-catalog'
import { EmptyState } from '@/components/ScreenStates.taro'
import { formatAiMessageTime as fmtTime } from './format-time'
import { safeDecodeURIComponent } from '@ihui/shared'
import ThemeRoot from '@/components/ThemeRoot'
import { onToast } from '@/host/on-toast'
import { Tappable, Button as SharedButton } from '@ihui/ui-native'

interface HistoryItem {
  id: string
  prompt: string
  url: string
  size: string
  style: string
  createdAt: number
}

const STORAGE_KEY = 'ihui_image_history'
const FAVORITE_KEY = 'ihui_image_favorites'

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
    Taro.setStorageSync(STORAGE_KEY, items.slice(0, 12))
  } catch {
    // ignore
  }
}

function loadFavorites(): Set<string> {
  try {
    const raw = Taro.getStorageSync(FAVORITE_KEY)
    return Array.isArray(raw) ? new Set(raw as string[]) : new Set()
  } catch {
    return new Set()
  }
}

function saveFavorites(set: Set<string>): void {
  try {
    Taro.setStorageSync(FAVORITE_KEY, Array.from(set).slice(0, 50))
  } catch {
    // ignore
  }
}

export default function ImagePage() {
  const { t, tList } = useI18n()
  const router = useRouter()
  const sizes = [
    { value: '512x512', label: '512' },
    { value: '1024x1024', label: '1024' },
    { value: '1024x1792', label: t('ai.image.vertical') },
  ]
  const examples = tList('ai.image.examples')
  const styles = tList('ai.image.styles')
  const [prompt, setPrompt] = useState('')
  const [size, setSize] = useState('1024x1024')
  const [style, setStyle] = useState(styles[0] || '')
  const [result, setResult] = useState('')
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [favorites, setFavorites] = useState<Set<string>>(new Set())
  const [imageModels, setImageModels] = useState<Array<{ id: string; name: string }>>([])
  const [modelsLoading, setModelsLoading] = useState(true)
  const [modelsError, setModelsError] = useState(false)
  const [modelId, setModelId] = useState('')

  const loadModels = useCallback((force = false) => {
    setModelsLoading(true)
    setModelsError(false)
    return fetchModels({ force })
      .then((res) => {
        const healthy = (res?.models || []).filter(isHealthyCatalogModel)
        const primary = splitModelCatalog(healthy).primary
        const options = primary
          .filter((m) => categoryOf(m) === 'image' && isExecutableMediaModel(m.id, 'image'))
          .map((m) => ({ id: m.id, name: m.name || m.id }))
        setImageModels(options)
        setModelId((prev) =>
          options.some((o) => o.id === prev) ? prev : options[0]?.id || '',
        )
      })
      .catch((e) => {
        logger.error('ai/image', '加载图像模型目录', e)
        setModelsError(true)
      })
      .finally(() => setModelsLoading(false))
  }, [])

  useDidShow(() => {
    setHistory(loadHistory())
    setFavorites(loadFavorites())
    const incoming = router.params.prompt
    if (incoming) setPrompt(safeDecodeURIComponent(incoming))
    void loadModels()
  })

  useShareAppMessage(() => ({
    title: t('ai.image.title'),
    path: '/pkg-ai/ai/image',
  }))

  const onGenerate = useCallback(async () => {
    if (!prompt || loading) return
    if (!modelId) {
      onToast(t('ai.image.emptyModels'), { kind: 'error' })
      return
    }
    setLoading(true)
    try {
      const res = await generateImage({ prompt, size, model: modelId })
      setResult(res.url)
      const item: HistoryItem = {
        id: `${Date.now()}`,
        prompt,
        url: res.url,
        size,
        style,
        createdAt: Date.now(),
      }
      const next = [item, ...loadHistory()].slice(0, 12)
      setHistory(next)
      saveHistory(next)
    } catch (e) {
      logger.error('ai/image', '生成图片', e)
      onToast(t('ai.image.generateFailed'), { kind: 'error' })
    } finally {
      setLoading(false)
    }
  }, [prompt, size, style, loading, t, modelId])

  const onDownload = useCallback(async () => {
    if (!result) return
    try {
      const res = await Taro.downloadFile({ url: result })
      await Taro.saveImageToPhotosAlbum({ filePath: res.tempFilePath })
      onToast(t('ai.image.downloadSuccess'), { kind: 'success' })
    } catch (e) {
      logger.error('ai/image', '下载图片', e)
      onToast(t('ai.image.downloadFailed'), { kind: 'error' })
    }
  }, [result, t])

  const onToggleFavorite = useCallback(() => {
    if (!result) return
    setFavorites((prev) => {
      const next = new Set(prev)
      if (next.has(result)) {
        next.delete(result)
        onToast(t('ai.image.favoriteRemoved'), { kind: 'info' })
      } else {
        next.add(result)
        onToast(t('ai.image.favoriteAdded'), { kind: 'success' })
      }
      saveFavorites(next)
      return next
    })
  }, [result, t])

  const replayHistory = useCallback((item: HistoryItem) => {
    setPrompt(item.prompt)
    setSize(item.size)
    setStyle(item.style)
    setResult(item.url)
  }, [])

  const isFavorited = !!result && favorites.has(result)

  return (
    <ThemeRoot className="min-h-screen bg-[var(--color-screen-canvas)] flex flex-col">
      {result ? (
        <View className="flex-1 flex items-center justify-center p-[32rpx]">
          <Image className="max-w-full max-h-[600rpx] rounded-lg" src={result} mode="aspectFit" />
        </View>
      ) : modelsLoading && !imageModels.length ? (
        <View className="flex-1 flex items-center justify-center p-[32rpx]">
          <Text className="text-body-sm leading-[normal] text-muted-foreground">
            {t('ai.image.loadingModels')}
          </Text>
        </View>
      ) : modelsError && !imageModels.length ? (
        <View className="flex-1 flex items-center justify-center p-[32rpx]">
          <EmptyState
            title={t('ai.image.loadModelsFailed')}
            actionLabel={t('common.retry')}
            onAction={() => void loadModels(true)}
          />
        </View>
      ) : !imageModels.length ? (
        <View className="flex-1 flex items-center justify-center p-[32rpx]">
          <EmptyState title={t('ai.image.emptyModels')} />
        </View>
      ) : (
        <View className="flex-1 flex flex-col items-center justify-center">
          <LineIcon name="palette" size={120} color="var(--color-text-tertiary)" />
          <Text className="text-body-sm leading-[normal] text-muted-foreground mt-[24rpx]">
            {t('ai.image.emptyHint')}
          </Text>
        </View>
      )}
      {result ? (
        <View className="flex gap-[16rpx] px-[32rpx] pb-[16rpx]">
          <OpenTypeButton size="lg" variant="outline" className="flex-1" onClick={onDownload}>
            {t('ai.image.download')}
          </OpenTypeButton>
          <OpenTypeButton size="lg" variant="outline" className="flex-1" openType="share">
            {t('ai.image.share')}
          </OpenTypeButton>
          <SharedButton
            size="lg"
            variant={isFavorited ? 'default' : 'outline'}
            hoverClass="opacity-60"
            className="flex-1"
            onClick={onToggleFavorite}
          >
            {isFavorited ? t('ai.image.favorited') : t('ai.image.favorite')}
          </SharedButton>
        </View>
      ) : null}
      {!result && imageModels.length > 0 ? (
        <View className="px-[32rpx] pb-[24rpx]">
          <Text className="text-label text-muted-foreground">{t('ai.image.tryThese')}</Text>
          <View className="flex flex-wrap gap-[16rpx] mt-[16rpx]">
            {examples.map((ex) => (
              <SharedButton
                size="xs"
                variant="tertiary"
                key={ex}
                className="text-muted-foreground"
                onClick={() => setPrompt(ex)}
                hoverClass="opacity-60"
              >
                {ex}
              </SharedButton>
            ))}
          </View>
        </View>
      ) : null}
      {imageModels.length > 0 ? (
        <View className="py-[24rpx] px-[32rpx]">
          <FocusTextarea
            className="w-full min-h-[192rpx] p-[24rpx] bg-transparent border border-line-container rounded-md text-label box-border"
            value={prompt}
            placeholder={t('ai.image.placeholder')}
            maxlength={500}
            onInput={(e) => setPrompt(e.detail.value)}
          />
        {imageModels.length > 0 ? (
          <View className="flex gap-[12rpx] mt-[16rpx] flex-wrap">
            {imageModels.map((m) => (
              <SharedButton
                size="xs"
                variant={modelId === m.id ? 'default' : 'tertiary'}
                key={m.id}
                className={modelId === m.id ? undefined : 'text-muted-foreground'}
                onClick={() => setModelId(m.id)}
                hoverClass="opacity-60"
              >
                {m.name}
              </SharedButton>
            ))}
          </View>
        ) : null}
        <View className="flex items-center mt-[24rpx] gap-[16rpx]">
          <View className="flex gap-[16rpx] flex-1">
            {sizes.map((s) => (
              <SharedButton
                size="sm"
                variant={size === s.value ? 'default' : 'secondary'}
                key={s.value}
                onClick={() => setSize(s.value)}
                hoverClass="opacity-60"
              >
                {s.label}
              </SharedButton>
            ))}
          </View>
        </View>
        {styles.length ? (
          <View className="flex gap-[16rpx] mt-[16rpx] flex-wrap">
            {styles.map((s) => (
              <SharedButton
                size="xs"
                variant={style === s ? 'default' : 'tertiary'}
                key={s}
                className={style === s ? undefined : 'text-muted-foreground'}
                onClick={() => setStyle(s)}
                hoverClass="opacity-60"
              >
                {s}
              </SharedButton>
            ))}
          </View>
        ) : null}
        <SharedButton
          size="lg"
          variant="default"
          hoverClass="opacity-60"
          className="mt-[32rpx] w-full"
          onClick={onGenerate}
          disabled={!prompt || loading || !modelId}
        >
          {loading ? t('ai.image.generating') : t('ai.image.generate')}
        </SharedButton>
        </View>
      ) : null}

      <View className="mx-[24rpx] mt-[24rpx] mb-[48rpx] bg-card rounded-lg p-[24rpx]">
        <Text className="block text-body font-medium text-foreground mb-[16rpx]">
          {t('ai.image.history')}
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
                <Image
                  className="w-[80rpx] h-[80rpx] rounded-md mr-[16rpx]"
                  src={h.url}
                  mode="aspectFill"
                />
                <Text className="flex-1 text-label text-foreground truncate">{h.prompt}</Text>
                <Text className="text-badge text-[var(--color-text-tertiary)] ml-[16rpx]">
                  {fmtTime(h.createdAt)}
                </Text>
              </Tappable>
            ))}
          </View>
        ) : (
          <EmptyState appearance="inline" title={t('ai.image.empty')} />
        )}
      </View>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
