// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import type { AiWorldAuthoritativeLeaderboard, AiWorldLeaderboardSourceId } from '@ihui/types'
import type { LeaderboardEntry } from './types'

/**
 * 模型名称归一：只抹平大小写、连字符与「High / Max / xHigh」这类推理档位后缀，
 * 不动版本号与 Thinking 等能力前缀，避免把 5 和 5.1 或普通版与 Thinking 版误并成同一条。
 */
export function normalizeModelName(name: string): string {
  return name
    .normalize('NFKC')
    .toLowerCase()
    .replace(
      /\s*\((?:high|xhigh|max|low|medium|minimal|thinking|thinking high|max thinking)\)\s*$/i,
      ' ',
    )
    .replace(/\s+(?:high|xhigh|max)\s*$/i, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export interface ModelAuthoritySourceRank {
  rank: number
  total: number
  percentile: number
}

export interface ModelAuthorityProfile {
  overall?: {
    model: string
    rank: number
    total: number
    averagePercentile: number
    coverage: number
    tier: 'main' | 'longtail'
    sources: Partial<Record<AiWorldLeaderboardSourceId, ModelAuthoritySourceRank>>
  }
  cross?: {
    model: string
    rank: number
    total: number
    coverage: number
    aa: { rank: number; score: number | null; total: number } | null
    lm: { rank: number; score: number | null; total: number } | null
    or: { rank: number; tokens: number | null; total: number } | null
  }
  aa?: {
    model: string
    rank: number
    total: number
    score: number
    contextWindow: number | null
    inputPrice: number | null
    outputPrice: number | null
  }
  lmarena?: {
    overall?: { model: string; rank: number; total: number; score: number; votes: number | null }
    chinese?: { model: string; rank: number; total: number; score: number; votes: number | null }
  }
  openrouter?: {
    model: string
    rank: number
    total: number
    tokens: number
    share: number
  }
}

function byModel<T extends { model: string }>(rows: T[], modelName: string): T | undefined {
  const key = normalizeModelName(modelName)
  if (!key) return undefined
  return rows.find((row) => normalizeModelName(row.model) === key)
}

function votesOf(
  row: { votes?: number | null; scores?: Record<string, unknown> | null } | undefined,
): number | null {
  if (typeof row?.votes === 'number' && Number.isFinite(row.votes)) return row.votes
  const value = row?.scores?.votes
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/**
 * 从九源权威榜中取某个模型在各来源的位次；未命中返回空对象，由调用方展示空态。
 * 只做名称归一对齐，不跨版本猜测，也不改写任何官方分数。
 */
export function resolveModelAuthorityProfile(
  authority: AiWorldAuthoritativeLeaderboard,
  modelName: string,
): ModelAuthorityProfile {
  const profile: ModelAuthorityProfile = {}

  const overall = byModel(authority.overallAll, modelName)
  if (overall) {
    const sources: Partial<Record<AiWorldLeaderboardSourceId, ModelAuthoritySourceRank>> = {}
    for (const [sourceId, rankInfo] of Object.entries(overall.sources ?? {})) {
      if (!rankInfo) continue
      sources[sourceId as AiWorldLeaderboardSourceId] = {
        rank: rankInfo.rank,
        total: rankInfo.total,
        percentile: rankInfo.percentile,
      }
    }
    profile.overall = {
      model: overall.model,
      rank: overall.rank,
      total: authority.overallAll.length,
      averagePercentile: overall.averagePercentile,
      coverage: overall.coverage,
      tier: overall.tier,
      sources,
    }
  }

  const cross = byModel(authority.cross, modelName)
  if (cross) {
    profile.cross = {
      model: cross.model,
      rank: cross.rank,
      total: authority.cross.length,
      coverage: cross.coverage,
      aa: cross.aa
        ? { rank: cross.aa.rank, score: cross.aa.score ?? null, total: authority.aa.length }
        : null,
      lm: cross.lm
        ? {
            rank: cross.lm.rank,
            score: cross.lm.score ?? null,
            total: authority.lmarena.overallCount ?? authority.lmarena.overall.length,
          }
        : null,
      or: cross.or
        ? {
            rank: cross.or.rank,
            tokens: cross.or.tokens ?? null,
            total: authority.openrouter.length,
          }
        : null,
    }
  }

  const aa = byModel(authority.aa, modelName)
  if (aa) {
    profile.aa = {
      model: aa.model,
      rank: aa.rank,
      total: authority.aa.length,
      score: aa.score,
      contextWindow: typeof aa.contextWindow === 'number' ? aa.contextWindow : null,
      inputPrice: typeof aa.inputPrice === 'number' ? aa.inputPrice : null,
      outputPrice: typeof aa.outputPrice === 'number' ? aa.outputPrice : null,
    }
  }

  const lmOverall = byModel(authority.lmarena.overall, modelName)
  const lmChinese = byModel(authority.lmarena.chinese, modelName)
  if (lmOverall || lmChinese) {
    profile.lmarena = {}
    if (lmOverall) {
      profile.lmarena.overall = {
        model: lmOverall.model,
        rank: lmOverall.rank,
        total: authority.lmarena.overallCount ?? authority.lmarena.overall.length,
        score: lmOverall.score,
        votes: votesOf(lmOverall),
      }
    }
    if (lmChinese) {
      profile.lmarena.chinese = {
        model: lmChinese.model,
        rank: lmChinese.rank,
        total: authority.lmarena.chineseCount ?? authority.lmarena.chinese.length,
        score: lmChinese.score,
        votes: votesOf(lmChinese),
      }
    }
  }

  const openrouter = byModel(authority.openrouter, modelName)
  if (openrouter) {
    profile.openrouter = {
      model: openrouter.model,
      rank: openrouter.rank,
      total: authority.openrouter.length,
      tokens: openrouter.tokens ?? 0,
      share: openrouter.share ?? 0,
    }
  }

  return profile
}

export function hasModelAuthority(profile: ModelAuthorityProfile): boolean {
  return Boolean(
    profile.overall || profile.cross || profile.aa || profile.lmarena || profile.openrouter,
  )
}

/** 权威榜表格 → 站内模型详情页的链接解析器（未命中返回 undefined，由表格保持纯文本）。 */
export function buildModelDetailHrefResolver(
  entries: LeaderboardEntry[],
): (modelName: string) => string | undefined {
  const hrefByKey = new Map<string, string>()
  for (const entry of entries) {
    const key = normalizeModelName(entry.modelName)
    if (!key || hrefByKey.has(key)) continue
    const id = entry.modelId || entry.id
    if (id) hrefByKey.set(key, `/news/models/${encodeURIComponent(id)}`)
  }
  return (modelName) => hrefByKey.get(normalizeModelName(modelName))
}
