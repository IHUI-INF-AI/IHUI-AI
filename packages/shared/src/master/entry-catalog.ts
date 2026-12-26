// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管主智能体 · 入口目录单一真相源（2026-12-27 立，入口唯一性收敛 P1-2）。
 *
 * 此前 Web（apps/web/src/components/master/master-quick-links.ts）与手机端
 * （packages/app/src/features/master/master-screen-more-sheet.tsx）各写一份入口键与分组，
 * 同一枚入口在两端换名字、换分组、新增时漏一边都没人拦。现在「键 + 分组」只在这里声明一次：
 *   - Web（桌面 AI 面板总管模式 + 手机网页 /m/master）：MASTER_QUICK_LINK_KEYS / MASTER_PINNED_KEYS / MASTER_MORE_GROUPS；
 *   - 手机端（RN / 小程序 MasterMoreSheet 抽屉）：MASTER_SHEET_GROUPS。
 * 各端只映射自己特有的部分：Web 映射 href / testId / 图标 / 文案键，手机端映射回调 / 图标。
 * 新增总管入口：先在这里补键与分组，再补两端各自的路由/回调和文案。
 */

/** 总管主智能体入口的键全集（Web / RN / 小程序共用同一套键名，20 枚）。 */
export const MASTER_ENTRY_KEYS = [
  'artifacts',
  'agents',
  'tasks',
  'approvals',
  'teams',
  'health',
  'ledger',
  'expand',
  'monetize',
  'schedule',
  'subagents',
  'orchestration',
  'agentRuntime',
  'agentTimeline',
  'reports',
  'org',
  'memory',
  'persona',
  'history',
  'operationLog',
] as const

export type MasterEntryKey = (typeof MASTER_ENTRY_KEYS)[number]

/** Web 总管快捷入口的有序键表（桌面 AI 面板与 /m/master 共用；同档位按此顺序排）。 */
export const MASTER_QUICK_LINK_KEYS = [
  'artifacts',
  'agents',
  'tasks',
  'approvals',
  'teams',
  'health',
  'ledger',
  'expand',
  'monetize',
  'schedule',
  'subagents',
  'orchestration',
  'agentRuntime',
  'agentTimeline',
] as const satisfies readonly MasterEntryKey[]

export type MasterQuickLinkKey = (typeof MASTER_QUICK_LINK_KEYS)[number]

/** 常驻区固定保留的四项；其余进「更多」。带角标的入口由调用方自动晋升。 */
export const MASTER_PINNED_KEYS = [
  'artifacts',
  'agents',
  'tasks',
  'approvals',
] as const satisfies readonly MasterQuickLinkKey[]

/** Web「更多」分组：labelKey 指向 Web i18n 的 masterQuickLinks 命名空间。 */
export type MasterQuickLinkGroupLabelKey = 'groupTeam' | 'groupAgentOps' | 'groupOps'

export interface MasterQuickLinkGroup {
  readonly labelKey: MasterQuickLinkGroupLabelKey
  readonly keys: readonly MasterQuickLinkKey[]
}

/** Web「更多」分组菜单的三组：团队与人手 → 智能体运营 → 运营与计划。 */
export const MASTER_MORE_GROUPS: readonly MasterQuickLinkGroup[] = [
  { labelKey: 'groupTeam', keys: ['teams', 'expand'] },
  {
    labelKey: 'groupAgentOps',
    keys: ['subagents', 'orchestration', 'agentRuntime', 'agentTimeline'],
  },
  { labelKey: 'groupOps', keys: ['health', 'ledger', 'monetize', 'schedule'] },
]

/** 手机端「更多」抽屉分组：labelKey 指向共享 i18n 的 master.more 命名空间。 */
export type MasterSheetGroupLabelKey =
  'groupExec' | 'groupOps' | 'groupReview' | 'groupAgentOps' | 'groupObserve'

export interface MasterSheetGroup {
  readonly labelKey: MasterSheetGroupLabelKey
  readonly keys: readonly MasterEntryKey[]
}

/**
 * 手机端（RN / 小程序）「更多」抽屉的五组：执行 → 一人公司 → 审批与体检 → 智能体运营 → 观察与设置。
 * 手机屏没有 Web 常驻快捷条，所以「执行」组把值班汇报 / 智能体 / 任务 / 定时一并列全；
 * 「当前对话产物（artifacts）」由对话区自己承载，不在抽屉里重复列一项。
 */
export const MASTER_SHEET_GROUPS: readonly MasterSheetGroup[] = [
  { labelKey: 'groupExec', keys: ['reports', 'agents', 'tasks', 'schedule'] },
  { labelKey: 'groupOps', keys: ['ledger', 'expand', 'monetize', 'teams'] },
  { labelKey: 'groupReview', keys: ['approvals', 'health'] },
  {
    labelKey: 'groupAgentOps',
    keys: ['subagents', 'orchestration', 'agentRuntime', 'agentTimeline'],
  },
  { labelKey: 'groupObserve', keys: ['org', 'memory', 'persona', 'history', 'operationLog'] },
]
