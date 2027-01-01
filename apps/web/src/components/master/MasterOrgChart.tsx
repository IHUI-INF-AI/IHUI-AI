// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 · 组织视图（2026-12-06 新增）。
 *
 * 之前「我的智能体」只有平铺清单：看得到 12 张卡，看不出「谁归谁、按什么角色分、
 * 谁在干活谁闲着」。这里把统一清单折成三层——总管 → 体系（注册表/工作台/自定义角色）
 * → 角色分组——每行带近 7 天派单量与最近结局，回答的是「我的编制长什么样」。
 *
 * 点一只智能体直接打开履历抽屉看详情，抽屉底栏里能派活或单聊；
 * 编辑/停用/删除等管理动作仍回清单视图，避免两种视图各长一套管理交互。
 */
'use client'

import { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Bot, ChevronRight, Network } from 'lucide-react'

import type { UnifiedAgentItem } from './master-types'
import { agentAvatarStatus } from '@ihui/shared'
import { Button } from '@ihui/ui-react'
import { AgentAvatar } from './agent-avatar'
import { MasterAgentBriefDrawer } from './MasterAgentBriefDrawer'
import type { CreatedAgentsCtx } from './created-agents-data'
import { masterLastRunLabelKey } from './master-run-label-keys'
import { masterRoleLabelKey } from './master-role-label-keys'
import { unifiedRowLabel, unifiedStatusText, isMasterAgent } from './created-agents-unified-label'
import { MASTER_FOCUS_RING } from './master-form-fields'
import { toggleSetValue } from '@ihui/shared/utils/toggle-set'

/** 每个角色组先露 12 个；126 条工作台全铺开会把组织视图也拉成两万像素。 */
const ORG_PAGE_SIZE = 12

const SOURCE_HINT_KEYS: Record<UnifiedAgentItem['source'], string> = {
  registry: 'sourceRegistryHint',
  workspace: 'sourceWorkspaceHint',
  'subagent-role': 'sourceSubagentHint',
}

const SOURCE_FALLBACK_KEYS: Record<UnifiedAgentItem['source'], string> = {
  registry: 'sourceRegistry',
  workspace: 'sourceWorkspace',
  'subagent-role': 'sourceSubagent',
}

/** 在用不画状态徽章（那是默认态）；其余状态统一走共享的中文映射。 */
function orgStatusText(status: string, translate: (key: string) => string): string {
  return status === 'active' ? '' : unifiedStatusText(status, translate)
}

/** 一条下属：名字 + 角色 + 战绩。没跑过就不画数字，别把「没跑过」写成「0% 失败」。 */
function OrgRow({ item, ctx }: { item: UnifiedAgentItem; ctx: CreatedAgentsCtx }) {
  const t = useTranslations('masterOrg')
  const statusT = useTranslations('agentStatus')
  const runT = useTranslations('masterRunLabels')
  const [briefOpen, setBriefOpen] = useState(false)
  const stats = item.stats
  const label = unifiedRowLabel(item)
  const runs = stats?.runsTotal ?? 0
  const detail: string[] = []
  if (runs > 0) {
    detail.push(t('dispatchedTimes', { count: runs }))
    const runs7d = stats?.runs7d ?? 0
    if (runs7d > 0) {
      detail.push(
        t('recent7d', { count: runs7d, rate: Math.round((stats?.successRate ?? 0) * 100) }),
      )
    }
    const lastKey = masterLastRunLabelKey(stats?.lastRunStatus)
    if (lastKey) detail.push(runT(lastKey))
  } else {
    detail.push(t('neverDispatched'))
  }

  return (
    <li>
      <Button
        type="button"
        variant="ghost"
        size="auto"
        padX="1"
        padY="1.5"
        aria-label={t('rowAria', { name: label.title })}
        onClick={() => setBriefOpen(true)}
        className={`group -mx-1 flex w-auto items-start gap-2 rounded-md text-left transition-colors hover:bg-master-soft hover:text-master-ink focus-visible:bg-master-soft ${MASTER_FOCUS_RING}`}
      >
        <AgentAvatar
          name={label.title}
          status={agentAvatarStatus({
            status: item.status,
            lastRunStatus: item.stats?.lastRunStatus,
          })}
          size="sm"
          className="mt-0.5"
        />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="truncate text-size-label font-medium text-master-ink">
              {label.title}
            </span>
            {orgStatusText(item.status, statusT) && (
              <span className="text-size-badge text-master-ink-faint">
                {orgStatusText(item.status, statusT)}
              </span>
            )}
          </span>
          {/* 组名已经写了角色，行内不再重复一个同样的角色徽章；名字里的技术栈
              也在这里落到描述位，不再顶着标题被截成“……Tailwi…”。 */}
          {label.description && (
            <span className="mt-0.5 line-clamp-2 text-size-badge leading-4 text-master-ink-subtle">
              {label.description}
            </span>
          )}
          <span className="mt-0.5 block text-size-badge tabular-nums text-master-ink-faint">
            {detail.join(' · ')}
          </span>
        </span>
        <ChevronRight
          aria-hidden
          className="mt-1 h-3.5 w-3.5 shrink-0 text-master-ink-faint transition-transform group-hover:translate-x-0.5"
        />
      </Button>
      {briefOpen && (
        <MasterAgentBriefDrawer item={item} ctx={ctx} onClose={() => setBriefOpen(false)} />
      )}
    </li>
  )
}

export function MasterOrgChart({
  items,
  ctx,
  masterName,
  queryActive = false,
}: {
  items: UnifiedAgentItem[]
  ctx: CreatedAgentsCtx
  masterName?: string
  /** 正在按关键字收窄：命中项一次全露出，不给「展开更多」把匹配项藏到第二页。 */
  queryActive?: boolean
}) {
  const t = useTranslations('masterOrg')
  const roleT = useTranslations('masterAgentForm')
  // 总管本人也在统一清单里，但它不可被派发；把它算进「下属」会让页头
  // 写着「手下一共 12 个」，点开自己的行却写着「不可被派发为 worker」。
  const workers = useMemo(() => items.filter((item) => !isMasterAgent(item)), [items])
  const groups = useMemo(() => {
    const bySource = new Map<UnifiedAgentItem['source'], Map<string, UnifiedAgentItem[]>>()
    for (const item of workers) {
      const roles = bySource.get(item.source) ?? new Map<string, UnifiedAgentItem[]>()
      const key = item.role || 'custom'
      roles.set(key, [...(roles.get(key) ?? []), item])
      bySource.set(item.source, roles)
    }
    return bySource
  }, [workers])
  const [expandedRoles, setExpandedRoles] = useState<Set<string>>(new Set())
  const toggleRole = (key: string) =>
    setExpandedRoles((prev) => {
      return toggleSetValue(prev, key)
    })

  const total = workers.length
  const activeCount = workers.filter((item) => item.status === 'active').length
  const ranCount = workers.filter((item) => (item.stats?.runsTotal ?? 0) > 0).length

  return (
    <div className="space-y-3">
      <section className="rounded-lg bg-master-canvas px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-master-soft-3 text-master-ink">
            <Network className="h-4 w-4" />
          </span>
          <span className="text-size-strong font-semibold text-master-ink">
            {masterName ?? t('defaultMasterName')}
          </span>
          <span className="rounded-md bg-master-soft-3 px-1.5 py-0.5 text-size-badge text-master-ink-subtle">
            {t('unifiedDispatch')}
          </span>
        </div>
        <p className="mt-2 text-size-caption text-master-ink-subtle">
          {total === 0
            ? t('emptyDesc')
            : ranCount > 0
              ? t('summaryWithRuns', { total, active: activeCount, ran: ranCount })
              : t('summaryNoRuns', { total, active: activeCount })}
        </p>
      </section>

      {(['registry', 'workspace', 'subagent-role'] as const).map((source) => {
        const roles = groups.get(source)
        if (!roles || roles.size === 0) return null
        const count = Array.from(roles.values()).reduce((sum, list) => sum + list.length, 0)
        return (
          <section key={source} className="rounded-lg bg-master-surface p-3.5">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="inline-flex items-center gap-1.5 text-size-label font-medium text-master-ink">
                <Bot className="h-3.5 w-3.5 text-master-ink-faint" />
                {items.find((item) => item.source === source)?.sourceLabel ??
                  t(SOURCE_FALLBACK_KEYS[source])}
              </span>
              <span className="rounded-md bg-master-soft-3 px-1.5 py-0.5 text-size-badge text-master-ink-subtle">
                {count}
              </span>
              <span className="text-size-badge text-master-ink-faint">
                {t(SOURCE_HINT_KEYS[source])}
              </span>
            </div>

            <div className="mt-2 space-y-2 border-l border-line-container pl-3.5">
              {Array.from(roles.entries()).map(([role, list]) => {
                const key = `${source}:${role}`
                const expanded = expandedRoles.has(key)
                const shown = expanded || queryActive ? list : list.slice(0, ORG_PAGE_SIZE)
                return (
                  <div key={key}>
                    <p className="text-size-caption font-medium text-master-ink-muted">
                      {roleT(masterRoleLabelKey(role))} · {t('roleCount', { count: list.length })}
                    </p>
                    <ul>
                      {shown.map((item) => (
                        <OrgRow key={`${item.source}:${item.id}`} item={item} ctx={ctx} />
                      ))}
                    </ul>
                    {!queryActive && list.length > ORG_PAGE_SIZE && (
                      <Button
                        variant="link"
                        size="auto"
                        type="button"
                        onClick={() => toggleRole(key)}
                        className="mt-1 text-size-badge text-master-ink-subtle"
                      >
                        {expanded
                          ? t('collapse')
                          : t('expandMore', {
                              more: list.length - ORG_PAGE_SIZE,
                              shown: ORG_PAGE_SIZE,
                              total: list.length,
                            })}
                      </Button>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
