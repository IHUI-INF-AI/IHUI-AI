// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { safeApi } from './http'
import type { AiLiveChannel } from './types'
import { LIVE_FALLBACK_TEXT, normalizeNewsFallbackLocale } from './fallback-i18n'

const FALLBACK_LIVE_CHANNELS: AiLiveChannel[] = [
  {
    id: 'mock-live-gpt-5-6',
    title: 'GPT-5.6 Sol 首发深度解读:三档分层如何重塑 AI 编程?',
    intro:
      'OpenAI 于 7 月 9 日发布 GPT-5.6 系列,本场拆解 Sol 在 Coding Agent Index 上 80 分的实测表现。',
    coverImage:
      'https://images.ctfassets.net/kftzwdyauwt9/3T0kxQLJk1VcXVxMwXF97J/4345df401f2b08ed6a1eef88c9588d2e/OAI_ChatGPTWork_ModelBlog_OpenGraph_16x9_1200x630.png?w=1600&h=900&fit=fill',
    lecturerName: 'AI 前沿观察',
    categoryName: 'AI 前沿发布',
    isLive: true,
    viewCount: 4280,
    source: 'mock',
  },
  {
    id: 'mock-live-claude-sonnet-5',
    title: 'Claude Sonnet 5 智能体能力实战:从 0 到 1 搭建 Agent 工作流',
    intro: '本场演示 Sonnet 5 在 BrowseComp、OSWorld-Verified 等智能体评测中的突破。',
    coverImage:
      'https://cdn.sanity.io/images/4zrzovbb/website/2039cc549c023bc855671308211d20d3382828a9-2880x1620.jpg',
    lecturerName: '王立铭',
    categoryName: 'AI 工程师实战',
    isLive: true,
    viewCount: 3120,
    source: 'mock',
  },
  {
    id: 'mock-live-kimi-k3',
    title: 'Kimi K3 2.8 万亿参数开源大模型深度拆解',
    intro: '月之暗面 7 月 17 日发布 Kimi K3,本场剖析它在编程、视觉、长程任务上的综合表现。',
    coverImage: 'https://statics.moonshot.cn/kimi-blogs/kimi-k3/game-cases/01-open-world.png',
    lecturerName: 'AI 前沿观察',
    categoryName: 'AI 前沿发布',
    isLive: true,
    viewCount: 5640,
    source: 'mock',
  },
  {
    id: 'mock-live-waic-2026',
    title: 'WAIC 2026 主论坛现场直播:理查德·萨顿强化学习主旨演讲',
    intro: '强化学习之父理查德·萨顿主旨演讲,凯文·凯利、约书亚·本吉奥、姚期智同台。',
    coverImage:
      'https://static.www.tencent.com/uploads/2026/07/06/10c8b5b34b4793c92e448b2656379b6e.png!article.cover',
    lecturerName: 'AI 前沿观察',
    categoryName: 'AI 前沿发布',
    isLive: true,
    viewCount: 8970,
    source: 'mock',
  },
]


interface ApiChannelRaw {
  id: string
  title: string
  intro?: string | null
  coverImage?: string | null
  lecturerName?: string | null
  categoryId?: string | null
  isLive: boolean
  viewCount: number
}

export async function fetchAiLiveChannels(limit = 4, locale = 'zh-CN'): Promise<AiLiveChannel[]> {
  const qs = new URLSearchParams({ page: '1', pageSize: String(limit) })
  const data = await safeApi<{ list: ApiChannelRaw[] }>(`/api/live/channels?${qs.toString()}`)
  if (!data?.list || data.list.length === 0) {
    const l = normalizeNewsFallbackLocale(locale)
    return FALLBACK_LIVE_CHANNELS.slice(0, limit).map((item, index) => ({
      ...item,
      ...(LIVE_FALLBACK_TEXT[l][index] ?? {}),
    }))
  }
  return data.list.slice(0, limit).map((c) => ({
    id: c.id,
    title: c.title,
    intro: c.intro ?? '',
    coverImage: c.coverImage ?? '',
    lecturerName: c.lecturerName ?? 'AI Host',
    categoryName: 'AI Live',
    isLive: c.isLive,
    viewCount: c.viewCount,
    source: 'api' as const,
  }))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
