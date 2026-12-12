// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 「更多功能」里未归组的后台入口按模块再分节，避免一百多条链接铺成一面墙。
// 纯函数、无 React，便于单测；分组只按 href 首段判断，未知路径落入运营管理兜底。

import type { AdminGroupKey, AdminNavItem } from './admin-nav-groups'

interface MoreSectionRule {
  groupKey: AdminGroupKey
  pattern: RegExp
}

// 顺序即展示顺序：高频业务在前，兜底运营管理最后。
const RULES: MoreSectionRule[] = [
  { groupKey: 'courseExam', pattern: /^\/admin\/(edu|exam|learn|live|student)(\/|$)/ },
  {
    groupKey: 'finance',
    pattern:
      /^\/admin\/(finance|refund|orders?|shop|pricing|model-pricing|topup|settlement|payments?|invoices?|recharge)(\/|$)/,
  },
  {
    groupKey: 'aiAgent',
    pattern:
      /^\/admin\/(agents?|ai|ai-cost|models?|model-pricing-console|relay|skills?|knowledge|prompts?|gen-ui)(\/|$)/,
  },
  {
    groupKey: 'ops',
    pattern:
      /^\/admin\/(system|monitor|backend|database|oss|schedule|backup|configs?|settings|theme|i18n|menu|tool)(\/|$)/,
  },
  {
    groupKey: 'developer',
    pattern: /^\/admin\/(developer|api|oauth|webhooks?|site-map|capabilities|plugins-stats)(\/|$)/,
  },
  {
    groupKey: 'moderation',
    pattern:
      /^\/admin\/(articles?|comments?|asks?|sensitive-word|feedbacks?|video-logs|audit|realname)(\/|$)/,
  },
  {
    groupKey: 'marketing',
    pattern:
      /^\/admin\/(advertise|carousel|announcements?|news|zhs|recommendation|activity|coupons?)(\/|$)/,
  },
  {
    groupKey: 'support',
    pattern:
      /^\/admin\/(tickets?|help|contact|sms|sms-receive|notification|im|message|wechat-hub)(\/|$)/,
  },
  {
    groupKey: 'analytics',
    pattern:
      /^\/admin\/(bi|bi-dashboard|statistics|analytics|visit|behavior|funnel|reports?)(\/|$)/,
  },
  {
    groupKey: 'resource',
    pattern: /^\/admin\/(resources?|files?|oss-files|media|images?|carousel-images)(\/|$)/,
  },
]

export interface MoreNavSection {
  groupKey: AdminGroupKey
  items: AdminNavItem[]
}

export function groupMoreNavItems(items: AdminNavItem[]): MoreNavSection[] {
  const buckets = new Map<AdminGroupKey, AdminNavItem[]>()
  for (const item of items) {
    const rule = RULES.find((r) => r.pattern.test(item.href))
    const key = rule?.groupKey ?? 'operation'
    const bucket = buckets.get(key)
    if (bucket) bucket.push(item)
    else buckets.set(key, [item])
  }
  const ordered: AdminGroupKey[] = [...RULES.map((r) => r.groupKey), 'operation']
  return ordered
    .map((groupKey) => ({ groupKey, items: buckets.get(groupKey) ?? [] }))
    .filter((section) => section.items.length > 0)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
