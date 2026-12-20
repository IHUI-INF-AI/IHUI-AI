// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * auto/<model> 同名自动组「隐藏 / 恢复」（2026-12-21 立，对标 Magpie auto group hide/restore）。
 *
 * - 隐藏：把内层模型名写入 relay_hidden_auto_groups；转发器看到隐藏项时不再把
 *   auto/<model> 交给自动池，而是按未知模型处理（回退原链路 → 未知模型报错）。
 * - 恢复：删除隐藏记录，重新生效。
 * - 列表：返回全部自动组（模型目录启用别名 ∪ 路由组成员 ∪ 已隐藏）与隐藏集合。
 */
import { asc, eq } from 'drizzle-orm'
import { aiRelayModelCatalog, relayHiddenAutoGroups } from '@ihui/database'
import { db, dbRead } from '../db/index.js'
import { listRoutingGroups } from './relay-routing-group.js'

const HIDDEN_CACHE_TTL_MS = 15_000
const hiddenCache: { loadedAt: number; slugs: Set<string> } = { loadedAt: 0, slugs: new Set() }

/** 归一 auto 组内层模型名：去 `auto/` 前缀、小写、只留合法字符。非法返回 null。 */
export function normalizeAutoGroupSlug(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  let value = raw.trim().toLowerCase()
  if (value.startsWith('auto/')) value = value.slice(5)
  if (!value || value.length > 128) return null
  if (!/^[a-z0-9][a-z0-9._:/-]*$/.test(value)) return null
  return value
}

export async function listHiddenAutoGroups(): Promise<string[]> {
  try {
    const rows = await dbRead
      .select({ slug: relayHiddenAutoGroups.slug })
      .from(relayHiddenAutoGroups)
      .orderBy(asc(relayHiddenAutoGroups.slug))
    return rows.map((r) => r.slug)
  } catch {
    return []
  }
}

export async function isAutoGroupHidden(innerModel: string): Promise<boolean> {
  const slug = normalizeAutoGroupSlug(innerModel)
  if (!slug) return false
  const now = Date.now()
  if (now - hiddenCache.loadedAt > HIDDEN_CACHE_TTL_MS) {
    hiddenCache.slugs = new Set(await listHiddenAutoGroups())
    hiddenCache.loadedAt = now
  }
  return hiddenCache.slugs.has(slug)
}

export function invalidateHiddenAutoGroupCache(): void {
  hiddenCache.loadedAt = 0
}

export async function hideAutoGroup(raw: unknown): Promise<string> {
  const slug = normalizeAutoGroupSlug(raw)
  if (!slug) throw new Error('INVALID_AUTO_GROUP_SLUG')
  await db
    .insert(relayHiddenAutoGroups)
    .values({ slug })
    .onConflictDoNothing({ target: relayHiddenAutoGroups.slug })
  invalidateHiddenAutoGroupCache()
  return slug
}

export async function restoreAutoGroup(raw: unknown): Promise<boolean> {
  const slug = normalizeAutoGroupSlug(raw)
  if (!slug) throw new Error('INVALID_AUTO_GROUP_SLUG')
  const deleted = await db
    .delete(relayHiddenAutoGroups)
    .where(eq(relayHiddenAutoGroups.slug, slug))
    .returning({ slug: relayHiddenAutoGroups.slug })
  invalidateHiddenAutoGroupCache()
  return deleted.length > 0
}

/** 全部自动组视图：可用（未隐藏）与已隐藏两组。 */
export async function listAutoGroupsOverview(): Promise<{ available: string[]; hidden: string[] }> {
  const names = new Set<string>()
  try {
    const catalog = await dbRead
      .select({ alias: aiRelayModelCatalog.alias })
      .from(aiRelayModelCatalog)
      .where(eq(aiRelayModelCatalog.enabled, true))
    for (const row of catalog) {
      const slug = normalizeAutoGroupSlug(row.alias)
      if (slug && !slug.startsWith('group/')) names.add(slug)
    }
  } catch {
    // 目录读失败不阻塞隐藏列表展示
  }
  try {
    const groups = await listRoutingGroups()
    for (const group of groups) {
      for (const member of group.members) {
        const slug = normalizeAutoGroupSlug(member.model)
        if (slug && !slug.startsWith('group/')) names.add(slug)
      }
    }
  } catch {
    // 同上
  }
  const hidden = await listHiddenAutoGroups()
  for (const slug of hidden) names.add(slug)
  const hiddenSet = new Set(hidden)
  const available = [...names].filter((name) => !hiddenSet.has(name)).sort()
  return { available, hidden }
}
