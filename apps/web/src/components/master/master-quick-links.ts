// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管快捷入口的 Web 本端映射（2026-12-18 立；2026-12-27 入口唯一性收敛 P1-2 上收共享）。
 *
 * 入口键表、常驻键与「更多」分组已上收 `@ihui/shared/master`（MASTER_QUICK_LINK_KEYS /
 * MASTER_PINNED_KEYS / MASTER_MORE_GROUPS），Web 与 RN / 小程序同读一份，不再各写名单；
 * 这里只保留 Web 特有的部分：每个入口的 href / testId / 图标 / 文案键。
 * 桌面 AI 面板（MasterAssistantPanel）与手机网页版 /m/master 共用这一份：
 * 常驻 4 项（当前对话产物 / 我的智能体 / 我的任务 / 待你确认）+ 「更多」三组
 * （团队与人手 / 智能体运营 / 运营与计划）。新增、改名、改链接：键与分组改 shared，这里补一条映射。
 */
import type { LucideIcon } from 'lucide-react'
import {
  Activity,
  BookOpen,
  CalendarClock,
  History,
  ListTodo,
  PackageOpen,
  Server,
  ShieldCheck,
  Stethoscope,
  Store,
  UserPlus,
  Users,
  UsersRound,
  Workflow,
} from 'lucide-react'
import {
  MASTER_MORE_GROUPS as SHARED_MASTER_MORE_GROUPS,
  MASTER_PINNED_KEYS as SHARED_MASTER_PINNED_KEYS,
  MASTER_QUICK_LINK_KEYS,
  type MasterQuickLinkGroup,
  type MasterQuickLinkKey,
} from '@ihui/shared/master'

export interface MasterQuickLinkDef {
  key: MasterQuickLinkKey
  testId: string
  href: string
  icon: LucideIcon
  labelKey: string
}

type MasterQuickLinkMeta = Omit<MasterQuickLinkDef, 'key'>

// 每个入口只在这里登记一次 Web 侧映射；顺序与分组不在这里写，由 shared 的键表与分组决定。
const MASTER_QUICK_LINK_META: Record<MasterQuickLinkKey, MasterQuickLinkMeta> = {
  artifacts: {
    testId: 'master-open-artifacts',
    href: '/master?view=artifacts',
    icon: PackageOpen,
    labelKey: 'linkArtifacts',
  },
  agents: {
    testId: 'master-open-agents',
    href: '/master',
    icon: Users,
    labelKey: 'linkAgents',
  },
  tasks: {
    testId: 'master-open-tasks',
    href: '/master?view=tasks',
    icon: ListTodo,
    labelKey: 'linkTasks',
  },
  approvals: {
    testId: 'master-open-approvals',
    href: '/master/approvals',
    icon: ShieldCheck,
    labelKey: 'linkApprovals',
  },
  teams: {
    testId: 'master-open-teams',
    href: '/master?view=collab',
    icon: UsersRound,
    labelKey: 'linkTeams',
  },
  health: {
    testId: 'master-open-health',
    href: '/master?view=health',
    icon: Stethoscope,
    labelKey: 'linkHealth',
  },
  ledger: {
    testId: 'master-open-ledger',
    href: '/master?view=ledger',
    icon: BookOpen,
    labelKey: 'linkLedger',
  },
  expand: {
    testId: 'master-open-expand',
    href: '/master?view=expand',
    icon: UserPlus,
    labelKey: 'linkExpand',
  },
  monetize: {
    testId: 'master-open-monetize',
    href: '/master?view=monetize',
    icon: Store,
    labelKey: 'linkMonetize',
  },
  schedule: {
    testId: 'master-open-schedule',
    href: '/master?view=schedule',
    icon: CalendarClock,
    labelKey: 'linkSchedule',
  },
  // 2026-12-27 入口唯一性收敛：智能体运营四页此前只能从侧栏「高级 AI 工具」或「全部功能」找，
  // 收进总管「更多」的「智能体运营」组，从总管一个门就能直达。
  subagents: {
    testId: 'master-open-subagents',
    href: '/subagents',
    icon: Workflow,
    labelKey: 'linkSubagents',
  },
  orchestration: {
    testId: 'master-open-orchestration',
    href: '/orchestration',
    icon: Server,
    labelKey: 'linkOrchestration',
  },
  agentRuntime: {
    testId: 'master-open-agent-runtime',
    href: '/agent-runtime',
    icon: Activity,
    labelKey: 'linkAgentRuntime',
  },
  agentTimeline: {
    testId: 'master-open-agent-timeline',
    href: '/agent-timeline',
    icon: History,
    labelKey: 'linkAgentTimeline',
  },
}

export const MASTER_QUICK_LINKS: readonly MasterQuickLinkDef[] = MASTER_QUICK_LINK_KEYS.map(
  (key) => ({
    key,
    ...MASTER_QUICK_LINK_META[key],
  }),
)

/** 常驻区固定保留的四项；其余进「更多」。带角标的入口由调用方自动晋升。 */
export const MASTER_PINNED_KEYS: ReadonlySet<string> = new Set(SHARED_MASTER_PINNED_KEYS)

/** 「更多」分组菜单的三组；只写 key，图标/链接/文案统一从 MASTER_QUICK_LINKS 取。 */
export const MASTER_MORE_GROUPS: readonly MasterQuickLinkGroup[] = SHARED_MASTER_MORE_GROUPS
