// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { desc, eq, inArray, sql } from 'drizzle-orm'
import {
  newsCrawlerArticles,
  newsCrawlerSources,
  newsEngineClusterDecisions,
  newsEngineClusterOverrides,
} from '@ihui/database'
import {
  assessNewsEngineClusterPair,
  newsEngineClusterPairKey,
  type NewsEngineClusterRelation,
} from '@ihui/shared/news'
import { db } from '../db/index.js'
import { callNewsPipelineModel } from './news-pipeline.js'

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

export interface NewsClusterOverrideView {
  articleId: string
  articleTitle: string
  sourceName: string
  action: 'force_join' | 'force_isolate'
  anchorArticleId: string | null
  anchorTitle: string | null
  note: string
  updatedAt: string
}

export async function listNewsClusterOverrides(limit = 100): Promise<NewsClusterOverrideView[]> {
  const rows = await db
    .select()
    .from(newsEngineClusterOverrides)
    .orderBy(desc(newsEngineClusterOverrides.updatedAt))
    .limit(Math.max(1, Math.min(300, limit)))
  if (rows.length === 0) return []
  const ids = new Set<string>()
  for (const row of rows) {
    ids.add(row.articleId)
    if (row.anchorArticleId) ids.add(row.anchorArticleId)
  }
  const articleRows = await db
    .select({
      id: newsCrawlerArticles.id,
      title: newsCrawlerArticles.title,
      sourceId: newsCrawlerArticles.sourceId,
    })
    .from(newsCrawlerArticles)
    .where(inArray(newsCrawlerArticles.id, [...ids]))
  const sourceRows = await db.select({ id: newsCrawlerSources.id, name: newsCrawlerSources.name }).from(newsCrawlerSources)
  const sourceNames = new Map(sourceRows.map((row) => [row.id, row.name]))
  const articleMap = new Map(
    articleRows.map((row) => [
      row.id,
      { title: row.title, sourceName: sourceNames.get(row.sourceId) ?? '未知信源' },
    ]),
  )
  return rows.map((row) => {
    const article = articleMap.get(row.articleId)
    const anchor = row.anchorArticleId ? articleMap.get(row.anchorArticleId) : undefined
    return {
      articleId: row.articleId,
      articleTitle: article?.title ?? '已删除文章',
      sourceName: article?.sourceName ?? '未知信源',
      action: row.action === 'force_join' ? 'force_join' : 'force_isolate',
      anchorArticleId: row.anchorArticleId ?? null,
      anchorTitle: anchor?.title ?? null,
      note: row.note ?? '',
      updatedAt: row.updatedAt.toISOString(),
    }
  })
}

export async function upsertNewsClusterOverride(input: {
  articleId: string
  action: 'force_join' | 'force_isolate'
  anchorArticleId?: string | null
  note?: string
  updatedBy?: string
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const articleId = input.articleId.trim()
  const anchorId = input.anchorArticleId?.trim() || null
  if (!articleId) return { ok: false, error: '缺少文章编号' }
  if (input.action === 'force_join') {
    if (!anchorId) return { ok: false, error: '强制合并必须指定锚点文章' }
    if (anchorId === articleId) return { ok: false, error: '锚点不能是文章自身' }
  }
  const ids = anchorId ? [articleId, anchorId] : [articleId]
  const existing = await db
    .select({ id: newsCrawlerArticles.id })
    .from(newsCrawlerArticles)
    .where(inArray(newsCrawlerArticles.id, ids))
  if (existing.length !== ids.length) return { ok: false, error: '文章或锚点文章不存在' }
  const now = new Date()
  await db
    .insert(newsEngineClusterOverrides)
    .values({
      articleId,
      action: input.action,
      anchorArticleId: input.action === 'force_join' ? anchorId : null,
      note: input.note?.slice(0, 500) ?? null,
      updatedBy: input.updatedBy ?? null,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: newsEngineClusterOverrides.articleId,
      set: {
        action: input.action,
        anchorArticleId: input.action === 'force_join' ? anchorId : null,
        note: input.note?.slice(0, 500) ?? null,
        updatedBy: input.updatedBy ?? null,
        updatedAt: now,
      },
    })
  return { ok: true }
}

export async function deleteNewsClusterOverride(articleId: string): Promise<void> {
  await db.delete(newsEngineClusterOverrides).where(eq(newsEngineClusterOverrides.articleId, articleId))
}

export interface NewsClusterCandidateView {
  pairKey: string
  articleAId: string
  articleATitle: string
  articleASource: string
  articleAPublishedAt: string | null
  articleBId: string
  articleBTitle: string
  articleBSource: string
  articleBPublishedAt: string | null
  heuristicRelation: NewsEngineClusterRelation
  similarity: number
  sharedEntities: number
  timeGapHours: number
  confidence: number
  reason: string
  cachedRelation: NewsEngineClusterRelation | null
  cachedReason: string
  reviewed: boolean
}

interface ClusterArticleRow {
  id: string
  sourceId: string
  title: string
  originalUrl: string
  publishedAt: Date | null
  fetchedAt: Date
}

async function loadRecentClusterArticles(days = 7, limit = 300): Promise<{
  rows: ClusterArticleRow[]
  sourceNames: Map<string, string>
}> {
  const sinceIso = new Date(Date.now() - days * 24 * 3_600_000).toISOString()
  const rows = await db
    .select({
      id: newsCrawlerArticles.id,
      sourceId: newsCrawlerArticles.sourceId,
      title: newsCrawlerArticles.title,
      originalUrl: newsCrawlerArticles.originalUrl,
      publishedAt: newsCrawlerArticles.publishedAt,
      fetchedAt: newsCrawlerArticles.fetchedAt,
    })
    .from(newsCrawlerArticles)
    .where(sql`coalesce(${newsCrawlerArticles.publishedAt}, ${newsCrawlerArticles.fetchedAt}) >= ${sinceIso}::timestamptz`)
    .orderBy(desc(sql`coalesce(${newsCrawlerArticles.publishedAt}, ${newsCrawlerArticles.fetchedAt})`))
    .limit(Math.max(20, Math.min(500, limit)))
  const sourceRows = await db
    .select({ id: newsCrawlerSources.id, name: newsCrawlerSources.name })
    .from(newsCrawlerSources)
  return { rows, sourceNames: new Map(sourceRows.map((row) => [row.id, row.name])) }
}

export async function listNewsClusterCandidates(limit = 40): Promise<NewsClusterCandidateView[]> {
  const { rows, sourceNames } = await loadRecentClusterArticles(7, 300)
  const decisionRows = await db
    .select()
    .from(newsEngineClusterDecisions)
    .orderBy(desc(newsEngineClusterDecisions.createdAt))
    .limit(3000)
  const decisions = new Map(decisionRows.map((row) => [row.pairKey, row]))
  const items = rows.map((row) => ({
    id: row.id,
    title: row.title,
    url: row.originalUrl,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    fetchedAt: row.fetchedAt.toISOString(),
  }))
  const candidates: NewsClusterCandidateView[] = []
  for (let i = 0; i < items.length; i += 1) {
    const a = items[i]
    if (!a) continue
    for (let j = i + 1; j < items.length; j += 1) {
      const b = items[j]
      if (!b) continue
      if (a.id === b.id) continue
      const assessment = assessNewsEngineClusterPair(a, b)
      if (assessment.relation === 'unrelated') continue
      if (assessment.similarity < 0.1) continue
      const pairKey = newsEngineClusterPairKey(a.id, b.id)
      const cached = decisions.get(pairKey)
      const rowA = rows[i]
      const rowB = rows[j]
      if (!rowA || !rowB) continue
      candidates.push({
        pairKey,
        articleAId: a.id,
        articleATitle: a.title,
        articleASource: sourceNames.get(rowA.sourceId) ?? '未知信源',
        articleAPublishedAt: a.publishedAt,
        articleBId: b.id,
        articleBTitle: b.title,
        articleBSource: sourceNames.get(rowB.sourceId) ?? '未知信源',
        articleBPublishedAt: b.publishedAt,
        heuristicRelation: assessment.relation,
        similarity: Math.round(assessment.similarity * 100) / 100,
        sharedEntities: assessment.sharedEntities,
        timeGapHours: Math.round(assessment.timeGapHours * 10) / 10,
        confidence: Math.round(assessment.confidence * 100) / 100,
        reason: assessment.reason,
        cachedRelation:
          cached &&
          (cached.relation === 'same_event' ||
            cached.relation === 'follow_up' ||
            cached.relation === 'unrelated' ||
            cached.relation === 'roundup')
            ? cached.relation
            : null,
        cachedReason: cached?.reason ?? '',
        reviewed: cached?.reviewed ?? false,
      })
    }
  }
  candidates.sort((a, b) => b.confidence - a.confidence || b.similarity - a.similarity)
  return candidates.slice(0, Math.max(1, Math.min(200, limit)))
}

function parseRelationPayload(raw: string): { relation: NewsEngineClusterRelation; confidence: number; reason: string } | null {
  const text = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    const parsed = asRecord(JSON.parse(text.slice(start, end + 1)))
    const relationRaw = asString(parsed.relation)
    if (
      relationRaw !== 'same_event' &&
      relationRaw !== 'follow_up' &&
      relationRaw !== 'unrelated' &&
      relationRaw !== 'roundup'
    ) {
      return null
    }
    const confidenceValue = typeof parsed.confidence === 'number' && Number.isFinite(parsed.confidence)
      ? Math.max(0, Math.min(1, parsed.confidence))
      : 0.6
    return {
      relation: relationRaw,
      confidence: confidenceValue,
      reason: asString(parsed.reason).slice(0, 200),
    }
  } catch {
    return null
  }
}

function relationPrompt(a: NewsClusterCandidateView): { system: string; user: string } {
  return {
    system:
      '你是 AI 资讯事件聚簇判定员。判断两篇报道的关系：same_event 表示同一事件同一进展；follow_up 表示同一事件线的后续进展或不同角度；unrelated 表示无关；roundup 表示其中一方或双方是包含多个话题的早报/晚报/周报/盘点/汇总/综述等汇总稿，不并入单一事件。只输出严格 JSON：{"relation":"same_event|follow_up|unrelated|roundup","confidence":0到1小数,"reason":"不超过60字中文理由"}。',
    user: `报道A：${a.articleATitle}\n来源：${a.articleASource} 时间：${a.articleAPublishedAt ?? ''}\n报道B：${a.articleBTitle}\n来源：${a.articleBSource} 时间：${a.articleBPublishedAt ?? ''}\n规则初判：${a.heuristicRelation}（相似度 ${a.similarity}，共享实义词 ${a.sharedEntities}）`,
  }
}

export interface ClusterTriageSummary {
  status: 'completed' | 'skipped'
  candidates: number
  processed: number
  persisted: number
  reviewed: number
  modelCalls: number
  budgetLimit: number
  budgetExceeded: boolean
  errors: string[]
}

export async function runNewsClusterModelTriage(input: {
  classifyModel?: string
  reviewModel?: string
  budgetLimit?: number
  limit?: number
}): Promise<ClusterTriageSummary> {
  const classifyModel = (input.classifyModel ?? '').trim()
  const reviewModel = (input.reviewModel ?? '').trim()
  const budgetLimit = Math.max(1, Math.min(120, Math.round(input.budgetLimit ?? 30)))
  const limit = Math.max(1, Math.min(80, Math.round(input.limit ?? 30)))
  const summary: ClusterTriageSummary = {
    status: 'completed',
    candidates: 0,
    processed: 0,
    persisted: 0,
    reviewed: 0,
    modelCalls: 0,
    budgetLimit,
    budgetExceeded: false,
    errors: [],
  }
  if (!classifyModel) {
    return { ...summary, status: 'skipped', errors: ['未指定聚簇判定模型'] }
  }
  const candidates = (await listNewsClusterCandidates(limit * 2)).filter(
    (candidate) => candidate.cachedRelation === null,
  )
  summary.candidates = candidates.length
  const chosen = candidates.slice(0, limit)
  for (const candidate of chosen) {
    if (summary.modelCalls >= budgetLimit) {
      summary.budgetExceeded = true
      break
    }
    summary.processed += 1
    const prompt = relationPrompt(candidate)
    summary.modelCalls += 1
    const first = await callNewsPipelineModel(classifyModel, prompt.system, prompt.user, 220, 'clusterClassify')
    if (!first) {
      summary.errors.push(`模型调用失败：${candidate.articleATitle.slice(0, 24)}`)
      continue
    }
    let decision = parseRelationPayload(first.text)
    if (!decision) {
      summary.errors.push(`模型输出无法解析：${candidate.articleATitle.slice(0, 24)}`)
      continue
    }
    let finalModel = classifyModel
    let reviewed = false
    if (decision.confidence < 0.68 && reviewModel && summary.modelCalls < budgetLimit) {
      summary.modelCalls += 1
      const second = await callNewsPipelineModel(reviewModel, prompt.system, prompt.user, 220, 'clusterReview')
      const parsedSecond = second ? parseRelationPayload(second.text) : null
      if (parsedSecond) {
        decision = parsedSecond
        finalModel = reviewModel
        reviewed = true
        summary.reviewed += 1
      }
    }
    const now = new Date()
    await db
      .insert(newsEngineClusterDecisions)
      .values({
        pairKey: candidate.pairKey,
        articleAId: candidate.articleAId,
        articleBId: candidate.articleBId,
        relation: decision.relation,
        confidence: decision.confidence,
        reason: decision.reason,
        model: classifyModel,
        reviewerModel: reviewed ? finalModel : null,
        reviewed,
        createdAt: now,
      })
      .onConflictDoUpdate({
        target: newsEngineClusterDecisions.pairKey,
        set: {
          relation: decision.relation,
          confidence: decision.confidence,
          reason: decision.reason,
          model: classifyModel,
          reviewerModel: reviewed ? finalModel : null,
          reviewed,
          createdAt: now,
        },
      })
    summary.persisted += 1
  }
  return summary
}