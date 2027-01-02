// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/** 注册台装配层：取数层 + 两段动作层 + 导航派生，组合成对外 ctx。 */
'use client'

import { useTranslations } from 'next-intl'
import {
  Activity,
  Gauge,
  LayoutTemplate,
  MessageSquare,
  PackageOpen,
  ShieldCheck,
  Stethoscope,
  Store,
  UserPlus,
  UsersRound,
  Wrench,
} from 'lucide-react'

import type { MasterConsoleNavItem } from './MasterConsoleNav'
import type { AgentCreateDraft } from './MasterAgentCreateForm'
import { isTestDefinition } from './master-utils'
import {
  approvalDisplayName,
  type ApprovalView,
  type DefinitionView,
  type ConsoleView,
} from './registry-console-shared'
import { useRegistryConsoleSource } from './registry-console-source'
import { createRegistryActions } from './registry-console-actions'
import { createRegistryCreateActions } from './registry-console-create-actions'

interface RegistryNavItem {
  key: ConsoleView
  label: string
  icon: typeof MessageSquare
  count?: number
  attention?: boolean
}

export interface RegistryConsoleData {
  items: DefinitionView[]
  approvals: ApprovalView[]
  definitionNames: Record<string, string>
  query: string
  setQuery: (value: string) => void
  status: string
  setStatus: (value: string) => void
  loading: boolean
  error: string
  notice: string
  masterName: string
  masterNameMax: number
  selected: DefinitionView | null
  setSelected: (value: DefinitionView | null) => void
  versions: Array<Record<string, unknown>>
  approval: ApprovalView | null
  setApproval: (value: ApprovalView | null) => void
  deciding: 'approve' | 'reject' | null
  approvalTab: 'pending' | 'history'
  setApprovalTab: (value: 'pending' | 'history') => void
  approvalLimit: number
  setApprovalLimit: (value: number) => void
  pendingApprovalCount: number
  expiredApprovalCount: number
  approvalApiCount: number
  approvalTotal: number
  showCreate: boolean
  setShowCreate: (value: boolean) => void
  creating: boolean
  createError: string
  view: ConsoleView
  setView: (value: ConsoleView) => void
  chatKey: number
  knownTools: string[]
  reload: (silent?: boolean) => Promise<void>
  renameMaster: (next: string) => Promise<void>
  resetMaster: () => Promise<void>
  newConversation: () => void
  toggleCreate: () => void
  inspect: (item: DefinitionView) => Promise<void>
  toggle: (item: DefinitionView) => Promise<void>
  startDelete: (item: DefinitionView) => Promise<void>
  decide: (approved: boolean) => Promise<void>
  createAgent: (draft: AgentCreateDraft) => Promise<void>
  switchApprovalTab: (next: 'pending' | 'history') => void
  navItems: RegistryNavItem[]
  embeddedItems: Array<MasterConsoleNavItem<ConsoleView>>
  visibleItems: DefinitionView[]
  projectItems: DefinitionView[]
  approvalName: (item: ApprovalView) => string
}

export function useRegistryConsole({
  initialView,
  embedded,
}: {
  initialView: ConsoleView
  embedded: boolean
}): RegistryConsoleData {
  const t = useTranslations('registryConsole')
  const src = useRegistryConsoleSource({ initialView, embedded })
  const actions = createRegistryActions(src, t)
  const createActions = createRegistryCreateActions(src, t)
  const { items, definitionNames, masterName, pendingApprovalCount } = src

  const navItems: RegistryNavItem[] = [
    { key: 'artifacts', label: t('navArtifacts'), icon: PackageOpen },
    { key: 'chat', label: masterName, icon: MessageSquare },
    { key: 'registry', label: t('navRegistry'), icon: LayoutTemplate },
    { key: 'tasks', label: t('navTasks'), icon: Activity },
    {
      key: 'approvals',
      label: t('navApprovals'),
      icon: ShieldCheck,
      attention: pendingApprovalCount > 0,
    },
  ]

  // 抽屉只留驾驶舱左栏没有的三块（2026-12-13 收敛）。
  // 「我的智能体」在驾驶舱左栏常驻，抽屉里再列一遍是把同一份清单画两次；
  // 「待你确认」走 /master/approvals 的三端同一份屏（带逐字输入名称闸），
  // 抽屉里那份只点确认的旧列表会让同一件事出现两个安全口径，一律不给入口。
  const embeddedItems: Array<MasterConsoleNavItem<ConsoleView>> = [
    { key: 'artifacts', label: t('navArtifacts'), icon: PackageOpen },
    { key: 'tasks', label: t('navTasks'), icon: Activity },
    { key: 'collab', label: t('navCollab'), icon: UsersRound },
    { key: 'tools', label: t('navTools'), icon: Wrench },
    // 2026-12-18：运营四屏并入同一条页签——从「我的任务」看失败到「体检」查惯犯
    // 再到「经营账本」看成本，原地切换，不必关掉抽屉重开。
    { key: 'health', label: t('navHealth'), icon: Stethoscope, separatorBefore: true },
    { key: 'ledger', label: t('navLedger'), icon: Gauge },
    { key: 'expand', label: t('navExpand'), icon: UserPlus },
    { key: 'monetize', label: t('navMonetize'), icon: Store },
  ]

  const visibleItems = items.filter((item) => !isTestDefinition(item.name))
  const projectItems = visibleItems.slice(0, 4)
  const approvalName = (item: ApprovalView) => approvalDisplayName(item, definitionNames, t)

  return {
    ...src,
    ...actions,
    ...createActions,
    navItems,
    embeddedItems,
    visibleItems,
    projectItems,
    approvalName,
  }
}