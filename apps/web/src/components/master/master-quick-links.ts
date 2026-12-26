// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 总管快捷入口的单一真相源（2026-12-18 立）。
 *
 * 桌面 AI 面板（MasterAssistantPanel）与手机网页版 /m/master 共用这一份：
 * 常驻 4 项（当前对话产物 / 我的智能体 / 我的任务 / 待你确认）+ 「更多」两组
 * （团队与人手 / 运营与计划）。新增、改名、改链接只改这里，两处一起变。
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

export interface MasterQuickLinkDef {
  key: string
  testId: string
  href: string
  icon: LucideIcon
  labelKey: string
}

export const MASTER_QUICK_LINKS: readonly MasterQuickLinkDef[] = [
  {
    key: 'artifacts',
    testId: 'master-open-artifacts',
    href: '/master?view=artifacts',
    icon: PackageOpen,
    labelKey: 'linkArtifacts',
  },
  {
    key: 'agents',
    testId: 'master-open-agents',
    href: '/master',
    icon: Users,
    labelKey: 'linkAgents',
  },
  {
    key: 'tasks',
    testId: 'master-open-tasks',
    href: '/master?view=tasks',
    icon: ListTodo,
    labelKey: 'linkTasks',
  },
  {
    key: 'approvals',
    testId: 'master-open-approvals',
    href: '/master/approvals',
    icon: ShieldCheck,
    labelKey: 'linkApprovals',
  },
  {
    key: 'teams',
    testId: 'master-open-teams',
    href: '/master?view=collab',
    icon: UsersRound,
    labelKey: 'linkTeams',
  },
  {
    key: 'health',
    testId: 'master-open-health',
    href: '/master?view=health',
    icon: Stethoscope,
    labelKey: 'linkHealth',
  },
  {
    key: 'ledger',
    testId: 'master-open-ledger',
    href: '/master?view=ledger',
    icon: BookOpen,
    labelKey: 'linkLedger',
  },
  {
    key: 'expand',
    testId: 'master-open-expand',
    href: '/master?view=expand',
    icon: UserPlus,
    labelKey: 'linkExpand',
  },
  {
    key: 'monetize',
    testId: 'master-open-monetize',
    href: '/master?view=monetize',
    icon: Store,
    labelKey: 'linkMonetize',
  },
  {
    key: 'schedule',
    testId: 'master-open-schedule',
    href: '/master?view=schedule',
    icon: CalendarClock,
    labelKey: 'linkSchedule',
  },
  // 2026-12-27 入口唯一性收敛：智能体运营四页此前只能从侧栏「高级 AI 工具」或「全部功能」找，
  // 收进总管「更多」的「智能体运营」组，从总管一个门就能直达。
  {
    key: 'subagents',
    testId: 'master-open-subagents',
    href: '/subagents',
    icon: Workflow,
    labelKey: 'linkSubagents',
  },
  {
    key: 'orchestration',
    testId: 'master-open-orchestration',
    href: '/orchestration',
    icon: Server,
    labelKey: 'linkOrchestration',
  },
  {
    key: 'agentRuntime',
    testId: 'master-open-agent-runtime',
    href: '/agent-runtime',
    icon: Activity,
    labelKey: 'linkAgentRuntime',
  },
  {
    key: 'agentTimeline',
    testId: 'master-open-agent-timeline',
    href: '/agent-timeline',
    icon: History,
    labelKey: 'linkAgentTimeline',
  },
]

/** 常驻区固定保留的四项；其余进「更多」。带角标的入口由调用方自动晋升。 */
export const MASTER_PINNED_KEYS: ReadonlySet<string> = new Set([
  'artifacts',
  'agents',
  'tasks',
  'approvals',
])

/** 「更多」分组菜单的三组；只写 key，图标/链接/文案统一从 MASTER_QUICK_LINKS 取。 */
export const MASTER_MORE_GROUPS: ReadonlyArray<{ labelKey: string; keys: readonly string[] }> = [
  { labelKey: 'groupTeam', keys: ['teams', 'expand'] },
  {
    labelKey: 'groupAgentOps',
    keys: ['subagents', 'orchestration', 'agentRuntime', 'agentTimeline'],
  },
  { labelKey: 'groupOps', keys: ['health', 'ledger', 'monetize', 'schedule'] },
]
