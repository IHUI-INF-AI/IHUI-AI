// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-topic-overview-20261221

/**
 * 主题总览共享模型（2026-12-21 立，Web / RN 唯一分组、筛选与排序实现）。
 *
 * 输入 /news/trends 的 topicCatalog 与主题目录 NEWS_TOPIC_GROUPS，
 * 输出按分组排列的完整主题卡片列表；只做纯数据计算，界面由两端原生组件承担。
 */
import { NEWS_TOPIC_GROUPS } from './topics'
import {
  buildTopicMomentum,
  type NewsTrendCatalogTopic,
  type NewsTrendRange,
  type NewsTrendsPayload,
} from './trends'

export const NEWS_TOPIC_RANGE_OPTIONS = [7, 14, 30] as const satisfies readonly NewsTrendRange[]

export type NewsTopicSort = 'hot' | 'rising' | 'latest'

export const NEWS_TOPIC_SORT_OPTIONS: readonly { value: NewsTopicSort; label: string }[] = [
  { value: 'hot', label: '最热' },
  { value: 'rising', label: '升温最快' },
  { value: 'latest', label: '最新' },
]

export interface NewsTopicOverviewGroup {
  id: string
  label: string
  description: string
  topics: NewsTrendCatalogTopic[]
}

export interface BuildNewsTopicOverviewInput {
  data: NewsTrendsPayload
  rangeDays: NewsTrendRange
  groupFilter?: string
  keyword?: string
  sort?: NewsTopicSort
  labelFor?: (slug: string, fallback: string) => string
  groupLabelFor?: (id: string, fallback: string) => string
  groupDescriptionFor?: (id: string, fallback: string) => string
}

function latestMs(topic: NewsTrendCatalogTopic): number {
  const ms = Date.parse(topic.latest?.publishedAt ?? '')
  return Number.isFinite(ms) ? ms : 0
}

export function compareNewsTopics(
  a: NewsTrendCatalogTopic,
  b: NewsTrendCatalogTopic,
  sort: NewsTopicSort,
): number {
  if (sort === 'rising') {
    return (
      (b.momentum?.delta ?? 0) - (a.momentum?.delta ?? 0) ||
      (b.momentum?.recentCount ?? 0) - (a.momentum?.recentCount ?? 0) ||
      b.count - a.count ||
      a.slug.localeCompare(b.slug)
    )
  }
  if (sort === 'latest') {
    return latestMs(b) - latestMs(a) || b.count - a.count || a.slug.localeCompare(b.slug)
  }
  return b.count - a.count || b.delta - a.delta || a.slug.localeCompare(b.slug)
}

export function buildNewsTopicOverview({
  data,
  rangeDays,
  groupFilter = 'all',
  keyword = '',
  sort = 'hot',
  labelFor,
  groupLabelFor,
  groupDescriptionFor,
}: BuildNewsTopicOverviewInput): NewsTopicOverviewGroup[] {
  const catalogBySlug = new Map(data.topicCatalog.map((topic) => [topic.slug, topic]))
  const needle = keyword.trim().toLowerCase()
  return NEWS_TOPIC_GROUPS.filter((group) => groupFilter === 'all' || group.id === groupFilter)
    .map((group) => {
      const groupLabel = groupLabelFor ? groupLabelFor(group.id, group.label) : group.label
      const groupDescription = groupDescriptionFor
        ? groupDescriptionFor(group.id, group.description)
        : group.description
      const topics = group.topics
        .map((topic) => ({
          ...topic,
          label: labelFor ? labelFor(topic.slug, topic.label) : topic.label,
        }))
        .filter((topic) => {
          if (!needle) return true
          return (
            topic.label.toLowerCase().includes(needle) ||
            topic.slug.includes(needle) ||
            topic.keywords.some((word) => word.toLowerCase().includes(needle))
          )
        })
        .map<NewsTrendCatalogTopic>((topic) => {
          const existing = catalogBySlug.get(topic.slug)
          if (existing) return { ...existing, label: topic.label }
          const dailyCounts = Array.from({ length: rangeDays }, () => 0)
          return {
            slug: topic.slug,
            label: topic.label,
            count: 0,
            previousCount: 0,
            delta: 0,
            groupId: group.id,
            groupLabel,
            latest: null,
            dailyCounts,
            momentum: buildTopicMomentum(dailyCounts),
          }
        })
        .sort((a, b) => compareNewsTopics(a, b, sort))
      return { ...group, label: groupLabel, description: groupDescription, topics }
    })
    .filter((group) => group.topics.length > 0)
}