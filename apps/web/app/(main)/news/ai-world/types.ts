// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { AiWorldCategory } from '@ihui/types'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
}

export type ItemKind = 'news' | 'paper' | 'project' | 'tool' | 'app'

export interface AiWorldItem {
  id: string
  kind: ItemKind
  categoryId: string | null
  title: string
  summary: string | null
  url: string | null
  coverImage: string | null
  source: string
  sourceUrl: string | null
  publishedAt: string | null
  fetchedAt: string | null
  metadata: Record<string, unknown> | null
  viewCount: number
  likeCount: number
  trendingScore: number | null
  trendingMetrics: Record<string, unknown> | null
  trendingUpdatedAt: string | null
}

export interface PaginatedItems {
  items: AiWorldItem[]
  total: number
  limit: number
  offset: number
}

export interface AiWorldData {
  categories: AiWorldCategory[]
  tools: AiWorldItem[]
  apps: AiWorldItem[]
  news: AiWorldItem[]
}

export interface AiWorldHotApp {
  id: string
  name: string
  href: string
}

export type LeaderboardId =
  'lmsys' | 'opencompass' | 'hf-open-llm' | 'superclue' | 'artificial-analysis'

export interface AiWorldRanking {
  id: string
  leaderboard: LeaderboardId
  category: string
  rank: number
  modelName: string
  provider: string | null
  score: string | null
  scores: Record<string, unknown> | null
  metadata: Record<string, unknown> | null
  publishedAt: string | null
  fetchedAt: string | null
}

export interface PaginatedRankings {
  items: AiWorldRanking[]
  total: number
  limit: number
  offset: number
}

export interface LeaderboardInfo {
  leaderboard: LeaderboardId
  categories: string[]
}

export interface AiWorldNewsBrief {
  updatedAt: string
  degraded: boolean
  daily: {
    date: string
    generatedAt: string | null
    url: string
    lead: { title: string; summary: string }
    highlights: Array<{
      id: string
      title: string
      summary: string
      sourceName: string
      url: string
      originalUrl: string
    }>
  } | null
  hotTopics: Array<{
    rank: number
    id: string
    title: string
    sourceName: string
    sourceCount: number
    signalCount?: number
    participantCount?: number
    sourceNames?: string[]
    latestAt: string | null
    url: string
    originalUrl: string
    storyUrl: string
  }>
}

export interface AiWorldNewsFacets {
  total: number
  aihot: number
  selected: number
  aihot24h: number
  today: number
  sources: number
  lastSyncedAt: string | null
  categories: Array<{ key: string; count: number }>
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
