// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { fetchLeaderboard, fetchLeaderboardEntry } from '@/lib/ai-news-api'
import { fetchAuthoritativeLeaderboard } from '@/lib/ai-news-api/authoritative'
import {
  resolveModelAuthorityProfile,
  type ModelAuthorityProfile,
} from '@/lib/ai-news-api/model-authority'
import { FALLBACK_LEADERBOARD } from '@/lib/ai-news-api/leaderboard'
import type { LeaderboardEntry } from '@/lib/ai-news-api'
import { LazyNewsModelDeskView } from '../NewsDeskViews'

/** 排行榜条目解析：先查接口，再回退内置榜；同时兼容 id 与 modelId 两种地址。 */
export async function resolveNewsModelEntry(modelId: string): Promise<LeaderboardEntry | null> {
  let decoded = modelId
  try {
    decoded = decodeURIComponent(modelId)
  } catch {
    // 保留原样
  }
  const key = decoded.trim()
  if (!key) return null
  const direct = await fetchLeaderboardEntry(key)
  if (direct) return direct
  return FALLBACK_LEADERBOARD.find((item) => item.id === key || item.modelId === key) ?? null
}

/**
 * 模型独立详情页（/news/models/:id）：可分享、可被搜索收录，
 * 聚合 Arena 指标、核心参数、五维能力、同榜 Top 5 与官方接入入口。
 */
export async function NewsModelDesk({ modelId }: { modelId: string }) {
  const entry = await resolveNewsModelEntry(modelId)
  let peers: LeaderboardEntry[] = []
  let authorityProfile: ModelAuthorityProfile | null = null
  let authorityGeneratedAt: string | null = null
  if (entry) {
    const result = await Promise.allSettled([
      fetchLeaderboard(entry.category, entry.subcategory ?? undefined, 10),
      fetchAuthoritativeLeaderboard(),
    ])
    peers = (result[0].status === 'fulfilled' ? result[0].value : [])
      .filter((item) => item.id !== entry.id && item.modelId !== entry.modelId)
      .slice(0, 5)
    if (result[1].status === 'fulfilled' && result[1].value) {
      authorityProfile = resolveModelAuthorityProfile(result[1].value, entry.modelName)
      authorityGeneratedAt = result[1].value.generatedAt ?? null
    }
  }
  return (
    <LazyNewsModelDeskView
      entry={entry}
      peers={peers}
      authorityProfile={authorityProfile}
      authorityGeneratedAt={authorityGeneratedAt}
    />
  )
}
