// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 文生图创建（小程序原生宿主，对齐 RN `ImageGenCreateScreen.tsx`）。
 * 同一接口 POST /api/image-gen/generate；生成历史/模板页的「去生成」都落到本页。
 */
import { useState } from 'react'
import { Image, ScrollView, Text, View } from '@tarojs/components'
import { FocusTextarea as Textarea } from '@/components/FocusField'
import { Button as SharedButton } from '@ihui/ui-native'

import { generateImage } from '@ihui/api-client'
import { toFriendlyOr } from '@ihui/shared/utils'

import ThemeRoot from '@/components/ThemeRoot'
import { useTt } from '@/i18n'
import { BASE_URL } from '@/utils/api-config'
import { saveNetworkImageToAlbum } from '@/utils/save-album'

import './index.css'

const SIZES = [
  { value: '1024x1024', labelKey: 'imageGen.sizeSquare', fallback: '方形 1:1' },
  { value: '1024x1792', labelKey: 'imageGen.sizePortrait', fallback: '竖版 9:16' },
  { value: '1792x1024', labelKey: 'imageGen.sizeLandscape', fallback: '横版 16:9' },
] as const

/** 后端可能回相对存储路径；转成可下载的绝对地址（与 RN resolveStoredFileUrl 同口径）。 */
function absoluteImageUrl(raw: string): string {
  const url = String(raw ?? '').trim()
  if (!url) return ''
  if (/^https?:\/\//i.test(url)) return url
  const root = BASE_URL.replace(/\/api\/?$/, '')
  return `${root}${url.startsWith('/') ? '' : '/'}${url}`
}

export default function ImageGenCreatePage() {
  const tt = useTt()
  const [prompt, setPrompt] = useState('')
  const [size, setSize] = useState<string>('1024x1024')
  const [generating, setGenerating] = useState(false)
  const [resultUrl, setResultUrl] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const onGenerate = async () => {
    if (!prompt.trim()) {
      setError(tt('imageGen.promptRequired', '请输入画面描述'))
      return
    }
    setGenerating(true)
    setError('')
    setResultUrl('')
    try {
      const res = await generateImage({ prompt: prompt.trim(), size })
      if (!res.success || !res.data?.imageUrl) throw new Error(res.error || 'generate failed')
      setResultUrl(absoluteImageUrl(res.data.imageUrl))
    } catch (e) {
      setError(toFriendlyOr(e, tt('imageGen.genFailed', '生成失败，请重试')))
    } finally {
      setGenerating(false)
    }
  }

  const onSave = async () => {
    if (!resultUrl) return
    setSaving(true)
    try {
      await saveNetworkImageToAlbum(resultUrl)
    } catch {
      // 保存失败提示由 saveNetworkImageToAlbum 内部 toast 负责
    } finally {
      setSaving(false)
    }
  }

  return (
    <ThemeRoot>
      <ScrollView className="image-gen-create-page" scrollY>
        <View className="image-gen-create-body">
          <Textarea
            className="image-gen-create-prompt"
            value={prompt}
            maxlength={800}
            placeholder={tt('imageGen.promptPlaceholder', '描述你想生成的画面…')}
            onInput={(e) => setPrompt(e.detail.value)}
          />
          <View className="image-gen-create-chips">
            {SIZES.map((item) => (
              <SharedButton
                size="auto"
                variant="bare"
                hoverClass="opacity-60"
                key={item.value}
                className={`image-gen-create-chip${size === item.value ? ' active' : ''}`}
                onClick={() => setSize(item.value)}
              >
                {tt(item.labelKey, item.fallback)}
              </SharedButton>
            ))}
          </View>
          {error ? <Text className="image-gen-create-error">{error}</Text> : null}
          <SharedButton
            size="auto"
            variant="bare"
            hoverClass="opacity-60"
            className="image-gen-create-primary"
            disabled={generating}
            loading={generating}
            onClick={() => void onGenerate()}
          >
            {generating
              ? tt('imageGen.generating', '生成中…')
              : tt('imageGen.generate', '开始生成')}
          </SharedButton>
          {resultUrl ? (
            <View className="image-gen-create-result">
              <Image className="image-gen-create-image" src={resultUrl} mode="widthFix" />
              <SharedButton
                size="auto"
                variant="bare"
                hoverClass="opacity-60"
                className="image-gen-create-secondary"
                disabled={saving}
                onClick={() => void onSave()}
              >
                {saving
                  ? tt('imageGen.saving', '保存中…')
                  : tt('imageGen.saveToAlbum', '保存到相册')}
              </SharedButton>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
