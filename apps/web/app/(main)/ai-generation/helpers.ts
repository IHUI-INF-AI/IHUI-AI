// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { fetchApi } from '@/lib/api'
import { extractText, extractMediaUrls } from '@/lib/ai-media'
import type { GenerationType } from '@/components/ai/types'
import {
  openPaidConsentFromError,
  takePaidConsentToken,
} from '@/stores/ai-paid-consent-dialog'

export interface PaidCallHint {
  providerCode: string
  modelId: string
}

export async function callApi(
  endpoint: string,
  body: Record<string, unknown>,
  mode: 'text' | 'media',
  paid?: PaidCallHint,
): Promise<string> {
  const headers: Record<string, string> = {}
  if (paid) {
    const token = takePaidConsentToken(paid.modelId)
    if (token) headers['x-ihui-paid-consent'] = token
  }
  const res = await fetchApi<unknown>(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  })
  if (!res.success) {
    if (
      paid &&
      res.errorCode === 'PAID_CHANNEL_NOT_AUTHORIZED' &&
      !headers['x-ihui-paid-consent']
    ) {
      openPaidConsentFromError(res.errorCode, paid, res.error, undefined, () =>
        callApi(endpoint, body, mode, paid).then(() => undefined),
      )
    }
    throw new Error(res.error || 'Request failed')
  }
  if (!res.data) throw new Error('No data in response')
  if (mode === 'media') {
    const url = extractMediaUrls(res.data)[0]
    if (!url) throw new Error('No media URL in response')
    return url
  }
  const text = extractText(res.data)
  if (!text) throw new Error('No text in response')
  return text
}

export const SUB_TABS: Partial<Record<GenerationType, Array<{ value: string; labelKey: string }>>> =
  {
    auto: [
      { value: 'text', labelKey: 'tabText' },
      { value: 'agnes-chat', labelKey: 'tabAgnes' },
      { value: 'openai-compat', labelKey: 'tabOpenAICompat' },
      { value: 'code', labelKey: 'tabCode' },
    ],
    image: [
      // 2026-12-14:普通用户只看到统一「智汇AI 生图」入口;上游厂商(通义/豆包/即梦/
      // Gemini/智谱/Ideogram/Recraft/fal/Freepik/Agnes)一律不出现在前台。
      // 具体模型由 ImageGenAgnes 的 ModelSelect 从 /api/chat/models 动态拉取并白标。
      { value: 'agnes', labelKey: 'agnesImageTitle' },
    ],
    video: [
      { value: 'generic', labelKey: 'tabGeneric' },
      { value: 'kling', labelKey: 'tabKling' },
      { value: 'qwen', labelKey: 'tabQwen' },
      { value: 'jimeng', labelKey: 'tabJimeng' },
      { value: 'vidu', labelKey: 'tabVidu' },
      { value: 'runway', labelKey: 'tabRunway' },
      { value: 'luma', labelKey: 'tabLuma' },
      { value: 'pixverse', labelKey: 'tabPixverse' },
      { value: 'zhipu-video', labelKey: 'tabZhipuVideo' },
      { value: 'veo', labelKey: 'tabVeo' },
      { value: 'one-click', labelKey: 'tabOneClick' },
      { value: 'sora2', labelKey: 'tabSora2' },
      { value: 'agnes', labelKey: 'tabAgnes' },
    ],
    music: [
      { value: 'generic', labelKey: 'tabGeneric' },
      { value: 'suno', labelKey: 'tabSuno' },
      { value: 'mureka', labelKey: 'tabMureka' },
      { value: 'elevenlabs', labelKey: 'tabElevenlabs' },
    ],
    '3d': [
      { value: 'generic', labelKey: 'tabGeneric' },
      { value: 'hunyuan', labelKey: 'tabHunyuan' },
    ],
  }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
