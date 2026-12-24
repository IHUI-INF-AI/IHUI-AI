// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 功能入口搜索(2026-12-19 立,统一搜索入口的单一事实源)
 *
 * 立因:统一命令面板(顶栏搜索按钮 / Ctrl+K 同一个 CommandPalette)、/search 搜索结果页
 * 与「全部功能」页(/all)都要"按关键词找功能页面",三处各抄一份匹配逻辑必然漂移
 * (AGENTS §0.6 单一真相源)。2026-12-25 起三处统一支持「空格分隔多关键词 + 分组名」：
 * 任一关键词缺失即不命中，排序仍按匹配度与导航原序决定。
 */

import { matchesKeywordQuery } from '@ihui/shared/utils'
import {
  ALL_EXTRA_FEATURE_GROUPS,
  DOMAIN_HUB_GROUPS,
  NAV_GROUPS,
  flattenNavItems,
} from '@/components/sidebar/nav-data'
import type { NavItem } from '@/components/sidebar/types'

/** 搜索清单条目：在 NavItem 上附所属分组，供「教育 证书」这类“分组 + 条目”组合词命中。 */
export interface SearchableNavItem extends NavItem {
  /** 分组 i18n key（由调用方用当前语言解析）；与 searchGroupText 同时存在时文案优先。 */
  searchGroupKey?: string
  /** 分组固定文案（「全部功能」补录分组等单语分组）。 */
  searchGroupText?: string
}

function tagGroup(
  items: readonly NavItem[],
  meta: { key?: string; text?: string },
): SearchableNavItem[] {
  const group = meta.text
    ? { searchGroupText: meta.text }
    : meta.key
      ? { searchGroupKey: meta.key }
      : {}
  return items.map((item) => ({ ...item, ...group }))
}

/** 全站可搜索的功能清单(侧栏分组 + 8 个域清单 + 「全部功能」补录清单,已展平;尚未做可见性过滤) */
export function collectSearchableNavItems(): SearchableNavItem[] {
  return [
    ...NAV_GROUPS.flatMap((group) =>
      tagGroup(flattenNavItems(group.items), {
        key: group.label,
        text: group.labelText,
      }),
    ),
    ...DOMAIN_HUB_GROUPS.flatMap((group) =>
      tagGroup(flattenNavItems(group.items), { key: group.labelKey }),
    ),
    // 2026-12-24 体检整改·目录归一：`/all` 补录的公开功能页同步进站内搜索，避免「目录里搜得到、
    // 顶栏搜索搜不到」两套口径。补录项展示名在 dynamicLabel 上，调用方的 labelOf 须优先取它。
    ...ALL_EXTRA_FEATURE_GROUPS.flatMap((group) =>
      tagGroup(flattenNavItems(group.items), {
        key: group.label,
        text: group.labelText,
      }),
    ),
  ]
}

/** matchFunctionEntries 的可选解析配置。 */
export interface MatchFunctionOptions {
  /** 把条目携带的分组 i18n key 解析成当前语言；不传时只匹配固定分组文案。 */
  resolveGroupKey?: (key: string) => string
}

function groupLabelOf(item: NavItem, options: MatchFunctionOptions): string {
  const tagged = item as SearchableNavItem
  if (tagged.searchGroupText) return tagged.searchGroupText
  if (tagged.searchGroupKey && options.resolveGroupKey)
    return options.resolveGroupKey(tagged.searchGroupKey)
  return ''
}

/**
 * 单条功能入口的匹配度评分（0=不命中；4 完全相等 > 3 开头 > 2 包含 > 1 仅分组/路径命中）。
 *
 * 供 matchFunctionEntries 与「全部功能」页共用同一把尺子：多关键词按空白拆分后必须全部命中，
 * 匹配面包含条目名（label / dynamicLabel）、所属分组名与路径。这样搜「学习 证书」时
 * `学习与成长` 分组下的「我的证书」也能在顶栏搜索、/search 与 /all 三处一致检出。
 */
export function scoreFunctionMatch(
  item: NavItem,
  query: string,
  label: string,
  groupLabel = '',
): number {
  const q = query.trim().toLowerCase()
  if (!q) return 0
  if (!matchesKeywordQuery([label, groupLabel, item.dynamicLabel ?? '', item.href], q)) return 0
  const tokens = q.split(/\s+/).filter(Boolean)
  const text = label.trim().toLowerCase()
  if (text === q) return 4
  if (text.startsWith(q)) return 3
  if (tokens.length === 1) return text.includes(q) ? 2 : 1
  return tokens.every((token) => text.includes(token)) ? 2 : 1
}

/**
 * 在已过滤的导航项里按关键词匹配功能入口。
 *
 * - 匹配面：条目名、动态名、所属分组名、href；空格分隔多关键词需全部命中；
 * - 同一 href 只出一次；若同一 href 在清单里有多个名称（后台分组父项与首子项共用地址等），
 *   组内按「完全相等 > 开头匹配 > 包含 > 仅分组/路径命中」取最贴切的一条，同分时优先叶子页面
 *   （避免只搜路径时展示分组父项名、把具体页面名吞掉）；
 * - 跨入口按匹配度降序、同分保持导航原始顺序，再截断到 limit（2026-12-25 起不再
 *   「先到先得」被前面顺序不相关的包含项挤掉精确匹配）。
 *
 * @param items    已按权限 / 档位过滤后的导航项
 * @param query    用户输入
 * @param labelOf  把 labelKey 解析成当前语言展示文案的回调
 * @param limit    最多返回条数
 * @param options  分组 key 解析等可选配置
 */
export function matchFunctionEntries(
  items: readonly NavItem[],
  query: string,
  labelOf: (item: NavItem) => string,
  limit: number,
  options: MatchFunctionOptions = {},
): { item: NavItem; label: string }[] {
  if (!query.trim()) return []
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
      const score = scoreFunctionMatch(item, query, label, groupLabelOf(item, options))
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
