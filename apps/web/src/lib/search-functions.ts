// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 功能入口搜索(2026-12-19 立,统一搜索入口的单一事实源)
 *
 * 立因:统一命令面板(顶栏搜索按钮 / Ctrl+K 同一个 CommandPalette)与 /search 搜索结果页
 * 都要"按关键词找功能页面",两边各抄一份匹配逻辑必然漂移(AGENTS §0.6 单一真相源)。
 * 本模块只放纯函数:待检索的扁平清单由调用方传入(已按角色/简洁模式过滤过的可见项),
 * 这里只做「去重 + 关键词匹配 + 截断」。
 */

import {
  ALL_EXTRA_FEATURE_GROUPS,
  DOMAIN_HUB_GROUPS,
  NAV_GROUPS,
  flattenNavItems,
} from '@/components/sidebar/nav-data'
import type { NavItem } from '@/components/sidebar/types'

/** 全站可搜索的功能清单(侧栏分组 + 8 个域清单 + 「全部功能」补录清单,已展平;尚未做可见性过滤) */
export function collectSearchableNavItems(): NavItem[] {
  return [
    ...NAV_GROUPS.flatMap((group) => flattenNavItems(group.items)),
    ...DOMAIN_HUB_GROUPS.flatMap((group) => flattenNavItems(group.items)),
    // 2026-12-24 体检整改·目录归一：`/all` 补录的公开功能页同步进站内搜索，避免「目录里搜得到、
    // 顶栏搜索搜不到」两套口径。补录项展示名在 dynamicLabel 上，调用方的 labelOf 须优先取它。
    ...ALL_EXTRA_FEATURE_GROUPS.flatMap((group) => flattenNavItems(group.items)),
  ]
}

/**
 * 在已过滤的导航项里按关键词匹配功能入口。
 *
 * - 匹配面与旧 /search 页逐字一致:`<i18n 标签> <动态标签> <href>` 小写包含;
 * - 同一 href 只出一次;若同一 href 在清单里有多个名称(后台分组父项与首子项共用地址等),
 *   组内任一名称命中即返回命中的条目与名称,避免后登记的页面名搜不到;
 * - 命中数达到 limit 即停。
 *
 * @param items   已按权限 / 档位过滤后的导航项
 * @param query   用户输入
 * @param labelOf 把 labelKey 解析成当前语言展示文案的回调
 */
export function matchFunctionEntries(
  items: readonly NavItem[],
  query: string,
  labelOf: (item: NavItem) => string,
  limit: number,
): { item: NavItem; label: string }[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  // 同一 href 可能登记多次（后台分组父项与首子项共用地址、域入口与域清单重叠等）。
  // 先按 href 分组并保留首次出现顺序，再在组内逐条尝试：任一名称命中即返回命中的
  // 变体与名称，不能像旧实现那样见到 href 就跳过，否则后面那条的中文名永远搜不到。
  const groups = new Map<string, NavItem[]>()
  for (const item of items) {
    const list = groups.get(item.href)
    if (list) list.push(item)
    else groups.set(item.href, [item])
  }
  const matched: { item: NavItem; label: string }[] = []
  for (const variants of groups.values()) {
    let hit: { item: NavItem; label: string } | null = null
    for (const item of variants) {
      const label = labelOf(item)
      const haystack = `${label} ${item.dynamicLabel ?? ''} ${item.href}`.toLowerCase()
      if (haystack.includes(q)) {
        hit = { item, label }
        break
      }
    }
    if (!hit) continue
    matched.push(hit)
    if (matched.length >= limit) break
  }
  return matched
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
