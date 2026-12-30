// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  groupConversationByDate,
  resolveConversationTimestamp,
} from '@ihui/shared/chat/conversation-date-group'
import { getOrgMeta, type ConversationOrgMap } from '@ihui/shared/utils/conversation-org'
import { resolveConversationRemark } from '@ihui/shared/utils/conversation-remark'

type SidebarConversationGroupKey = 'today' | 'thisWeek' | 'thisMonth' | 'earlier'

interface ConversationTimeFields {
  lastMessageAt?: string | null
  createdAt?: string | null
  updatedAt?: string | null
}

/**
 * 侧栏会话日期分桶(2026-11-05 改批,与 sidebar-chat-date-group.test.ts 同源语义)。
 * 切界与分组算法的唯一实现已下沉到 @ihui/shared/chat/conversation-date-group,
 * 本文件只保留「本端字段 → 时间锚点」这一层,行为逐字不变。
 */
export function groupByDate<T extends ConversationTimeFields>(
  items: T[],
): { key: SidebarConversationGroupKey; items: T[] }[] {
  return groupConversationByDate(items, (item) =>
    resolveConversationTimestamp([item.lastMessageAt, item.updatedAt, item.createdAt]),
  )
}

/**
 * 侧栏会话搜索(2026-12-30):给关键词稳定后的服务端搜索拼列表地址。
 * 后端 GET /api/chat/conversations 的 search 参数按标题+备注跨全量历史匹配，
 * 侧栏不再只在“已加载的首页 20 条”里本地过滤（更早的会话原本永远搜不到）。
 */
export function buildConversationsListUrl(
  page: number,
  search = '',
  archivedOnly = false,
  pageSize?: number,
): string {
  const params = new URLSearchParams({ page: String(page) })
  if (pageSize !== undefined) params.set('pageSize', String(pageSize))
  const keyword = search.trim()
  if (keyword) params.set('search', keyword)
  if (archivedOnly) params.set('archivedOnly', '1')
  return `/api/chat/conversations?${params.toString()}`
}

/**
 * 合并「服务端搜索命中」与「本地元数据命中」两份会话列表（按 id 去重，服务端优先）。
 * 本地补的是文件夹/标签客户端元数据（服务端搜不到）以及防抖窗口内的即时结果；
 * 同一会话两边都命中时只保留服务端那一份，避免 React key 重复。
 */
export function mergeSearchConversationSources<T extends { id: string }>(
  serverItems: readonly T[],
  localItems: readonly T[],
): T[] {
  const seen = new Set<string>()
  const merged: T[] = []
  for (const item of [...serverItems, ...localItems]) {
    if (seen.has(item.id)) continue
    seen.add(item.id)
    merged.push(item)
  }
  return merged
}

interface SearchableConversation {
  id: string
  title: string
  metadata?: unknown
}

/**
 * V3 #62:侧栏会话关键词过滤(纯函数,导出供单测)。
 * 匹配面以侧栏真实数据结构为准:会话标题 + 文件夹名 + 标签名(D20 客户端元数据 orgMap)。
 * 关键词为空白时返回原列表的浅拷贝(不返回原引用,保证 React 渲染语义稳定)。
 */
export function filterConversationsByKeyword<T extends SearchableConversation>(
  items: readonly T[],
  keyword: string,
  orgMap?: ConversationOrgMap | null,
): T[] {
  const q = keyword.trim().toLowerCase()
  if (!q) return [...items]
  return items.filter((item) => {
    if (item.title?.toLowerCase().includes(q)) return true
    if (resolveConversationRemark(item.metadata).toLowerCase().includes(q)) return true
    const meta = orgMap ? getOrgMeta(orgMap, item.id) : undefined
    if (meta?.folder?.toLowerCase().includes(q)) return true
    if (meta?.tags?.some((tag) => tag.toLowerCase().includes(q))) return true
    return false
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
