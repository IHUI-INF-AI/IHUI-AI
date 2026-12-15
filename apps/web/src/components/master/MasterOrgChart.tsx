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
 * 刻意只读：操作仍回清单视图（那里有对话/编辑/停用/删除的完整按钮），
 * 避免同一件事在两种视图里各长一套交互。
 */
'use client'

import { useMemo, useState } from 'react'
import { Bot, Eye, Network } from 'lucide-react'

import type { UnifiedAgentItem } from './master-types'
import { agentAvatarStatus } from '@ihui/shared'
import { Button } from '@ihui/ui-react'
import { AgentAvatar } from './agent-avatar'
import { MasterAgentBriefDrawer } from './MasterAgentBriefDrawer'
import type { CreatedAgentsCtx } from './created-agents-data'
import { masterLastRunLabel, masterRoleLabel } from './master-utils'
import { unifiedRowLabel, isMasterAgent } from './created-agents-unified-label'

/** 每个角色组先露 12 个；126 条工作台全铺开会把组织视图也拉成两万像素。 */
const ORG_PAGE_SIZE = 12

const SOURCE_HINTS: Record<UnifiedAgentItem['source'], string> = {
  registry: '能派单、有版本与运行账本',
  workspace: '上架在市场，接进派单面后才归总管调度',
  'subagent-role': '自定义子智能体角色（只存在服务进程里）',
}

/** 三套体系的状态词不同（注册表 active/disabled/draft，工作台 published…），
 *  组织视图统一翻成人话；认不出的也不把英文键名直接甩给用户。 */
const ORG_STATUS_TEXT: Record<string, string> = {
  disabled: '未启用',
  draft: '草稿',
  published: '已上架',
  deleted: '已删除',
  archived: '已归档',
}

function orgStatusText(status: string): string {
  if (status === 'active') return ''
  return ORG_STATUS_TEXT[status] ?? '状态未知'
}

/** 一条下属：名字 + 角色 + 战绩。没跑过就不画数字，别把「没跑过」写成「0% 失败」。 */
function OrgRow({ item, ctx }: { item: UnifiedAgentItem; ctx: CreatedAgentsCtx }) {
  const [briefOpen, setBriefOpen] = useState(false)
  const stats = item.stats
  const label = unifiedRowLabel(item)
  const runs = stats?.runsTotal ?? 0
  const detail: string[] = []
  if (runs > 0) {
    detail.push(`派过 ${runs} 次`)
    const runs7d = stats?.runs7d ?? 0
    if (runs7d > 0) {
      detail.push(`近 7 天 ${runs7d} 次 · 成功率 ${Math.round((stats?.successRate ?? 0) * 100)}%`)
    }
    const last = masterLastRunLabel(stats?.lastRunStatus)
    if (last) detail.push(last)
  } else {
    detail.push('还没派过活')
  }

  return (
    <li className="flex items-start gap-2 py-1.5">
      <AgentAvatar
        name={label.title}
        status={agentAvatarStatus({
          status: item.status,
          lastRunStatus: item.stats?.lastRunStatus,
        })}
        size="sm"
        className="mt-0.5"
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="truncate text-size-label font-medium text-master-ink">
            {label.title}
          </span>
          {orgStatusText(item.status) && (
            <span className="text-size-badge text-master-ink-faint">
              {orgStatusText(item.status)}
            </span>
          )}
        </div>
        {/* 组名已经写了角色，行内不再重复一个同样的角色徽章；名字里的技术栈
            也在这里落到描述位，不再顶着标题被截成“……Tailwi…”。 */}
        {label.description && (
          <p className="mt-0.5 line-clamp-2 text-size-badge leading-4 text-master-ink-subtle">
            {label.description}
          </p>
        )}
        <p className="mt-0.5 text-size-badge tabular-nums text-master-ink-faint">
          {detail.join(' · ')}
        </p>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon-3xs"
        aria-label={`查看${label.title}的履历与最近运行`}
        onClick={() => setBriefOpen(true)}
        className="ml-auto shrink-0 [&_svg]:size-3.5"
      >
        <Eye aria-hidden />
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
  masterName = '总管',
}: {
  items: UnifiedAgentItem[]
  ctx: CreatedAgentsCtx
  masterName?: string
}) {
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
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const total = workers.length
  const activeCount = workers.filter((item) => item.status === 'active').length
  const ranCount = workers.filter((item) => (item.stats?.runsTotal ?? 0) > 0).length

  return (
    <div className="space-y-3">
      <section className="rounded-lg border border-master-line bg-master-canvas px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-master-soft-3 text-master-ink">
            <Network className="h-4 w-4" />
          </span>
          <span className="text-size-strong font-semibold text-master-ink">{masterName}</span>
          <span className="rounded bg-master-soft-3 px-1.5 py-0.5 text-size-badge text-master-ink-subtle">
            统一调度
          </span>
        </div>
        <p className="mt-2 text-size-caption text-master-ink-subtle">
          {total === 0
            ? '现在还没有能被调度的下属智能体。去「新建智能体」或在「全部」里把工作台条目接进总管调度。'
            : `手下一共 ${total} 个：${activeCount} 个在用${
                ranCount > 0 ? `，${ranCount} 个真跑过活` : '，都还没跑过活'
              }。下面按「体系 → 角色」排，点回清单视图可对话、编辑、停用或删除。`}
        </p>
      </section>

      {(['registry', 'workspace', 'subagent-role'] as const).map((source) => {
        const roles = groups.get(source)
        if (!roles || roles.size === 0) return null
        const count = Array.from(roles.values()).reduce((sum, list) => sum + list.length, 0)
        return (
          <section
            key={source}
            className="rounded-lg border border-master-line bg-master-surface p-3.5"
          >
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="inline-flex items-center gap-1.5 text-size-label font-medium text-master-ink">
                <Bot className="h-3.5 w-3.5 text-master-ink-faint" />
                {items.find((item) => item.source === source)?.sourceLabel ?? source}
              </span>
              <span className="rounded bg-master-soft-3 px-1.5 py-0.5 text-size-badge text-master-ink-subtle">
                {count}
              </span>
              <span className="text-size-badge text-master-ink-faint">{SOURCE_HINTS[source]}</span>
            </div>

            <div className="mt-2 space-y-2 border-l border-master-line pl-3.5">
              {Array.from(roles.entries()).map(([role, list]) => {
                const key = `${source}:${role}`
                const expanded = expandedRoles.has(key)
                const shown = expanded ? list : list.slice(0, ORG_PAGE_SIZE)
                return (
                  <div key={key}>
                    <p className="text-size-caption font-medium text-master-ink-muted">
                      {masterRoleLabel(role)} · {list.length} 个
                    </p>
                    <ul>
                      {shown.map((item) => (
                        <OrgRow key={`${item.source}:${item.id}`} item={item} ctx={ctx} />
                      ))}
                    </ul>
                    {list.length > ORG_PAGE_SIZE && (
                      <button
                        type="button"
                        onClick={() => toggleRole(key)}
                        className="mt-1 text-size-badge text-master-ink-subtle underline underline-offset-2 transition hover:text-master-ink"
                      >
                        {expanded
                          ? '收起'
                          : `再显示 ${list.length - ORG_PAGE_SIZE} 个（已显示 ${ORG_PAGE_SIZE}/${list.length}）`}
                      </button>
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
