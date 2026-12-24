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
 * - 匹配面:`<i18n 标签> <动态标签> <href>` 小写包含；
 * - 同一 href 只出一次；若同一 href 在清单里有多个名称（后台分组父项与首子项共用地址等），
 *   组内按「完全相等 > 开头匹配 > 包含 > 仅路径命中」取最贴切的一条，同分时优先叶子页面
 *   （避免只搜路径时展示分组父项名、把具体页面名吞掉）；
 * - 跨入口按匹配度降序、同分保持导航原始顺序，再截断到 limit（2026-12-25 起不再
 *   「先到先得」被前面顺序不相关的包含项挤掉精确匹配）。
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
  // 先按 href 分组并保留首次出现顺序，再在组内逐条评分：任一名称命中都参与比较，
  // 不能像旧实现那样见到第一条命中就返回，否则后登记的页面名永远排不上来。
  const groups = new Map<string, NavItem[]>()
  for (const item of items) {
    const list = groups.get(item.href)
    if (list) list.push(item)
    else groups.set(item.href, [item])
  }
  const ranked: { item: NavItem; label: string; score: number; order: number }[] = []
  let order = 0
  for (const variants of groups.values()) {
    let best: { item: NavItem; label: string; score: number; leaf: number } | null = null
    for (const item of variants) {
      const label = labelOf(item)
      const text = label.trim().toLowerCase()
      const score =
        text === q
          ? 4
          : text.startsWith(q)
            ? 3
            : text.includes(q)
              ? 2
              : item.href.toLowerCase().includes(q)
                ? 1
                : 0
      if (score === 0) continue
      const leaf = item.children && item.children.length > 0 ? 0 : 1
      if (!best || score > best.score || (score === best.score && leaf > best.leaf)) {
        best = { item, label, score, leaf }
      }
    }
    if (best) ranked.push({ item: best.item, label: best.label, score: best.score, order: order++ })
  }
  ranked.sort((a, b) => b.score - a.score || a.order - b.order)
  return ranked.slice(0, limit).map(({ item, label }) => ({ item, label }))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
