// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「全部（三套）」视图（2026-12-10 O76 第八刀）：
 * 注册表/工作台/子智能体角色三处汇总与分组渲染，从 MasterCreatedAgentsPanel.tsx 原样搬出。
 */
'use client'

import Link from 'next/link'
import {
  Copy,
  Loader2,
  MessageCircle,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react'

import { Tooltip, TooltipProvider } from '@/components/feedback'
import { EmptyState, dateText } from './created-agents-card'
import { MasterOrgChart } from './MasterOrgChart'
import { judgeAgentHealth } from './master-agent-health'
import type { UnifiedAgentItem } from './master-types'
import type { CreatedAgentsCtx } from './created-agents-data'

const UNIFIED_SOURCE_ORDER: Array<UnifiedAgentItem['source']> = [
  'registry',
  'workspace',
  'subagent-role',
]

const UNIFIED_SOURCE_HINT: Record<UnifiedAgentItem['source'], string> = {
  registry: '能派单、有版本与运行账本，可直接对话与停用',
  workspace: '上架在智能体市场，编辑与上下架在它自己的页面',
  'subagent-role': '自定义子智能体角色，当前只存在服务进程里',
}

const ACTION_LABELS: Record<string, string> = {
  chat: '对话',
  edit: '编辑',
  toggle: '停用/启用',
  delete: '删除',
  restore: '恢复',
  open: '去原页面',
}

function actionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action
}

const DEGRADED_LABELS: Record<string, string> = {
  registry: '注册表',
  workspace: '工作台',
}

export function CreatedAgentsUnified({ ctx }: { ctx: CreatedAgentsCtx }) {
  const unified = ctx.unified
  const unifiedLoading = ctx.unifiedLoading
  const unifiedError = ctx.unifiedError
  return (
    <div className="pt-5">
      {unifiedLoading && !unified ? (
        <p className="py-16 text-center text-size-label text-master-ink-faint">
          正在把三套体系的智能体汇到一起…
        </p>
      ) : unifiedError ? (
        <div className="rounded-md border border-master-red-soft bg-master-red-soft px-4 py-2.5 text-size-label text-master-red">
          <p>三套体系这次没汇到一起：{unifiedError}</p>
          <p className="mt-1">
            可以先切到「日常」逐个看，修好后这里自动恢复；也可以
            <button
              type="button"
              onClick={() => void ctx.loadUnified(false)}
              className="ml-1 underline underline-offset-2"
            >
              重试
            </button>
            。
          </p>
        </div>
      ) : unified ? (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-master-line bg-master-soft px-3 py-2 text-size-label text-master-ink-muted">
            <span className="font-semibold text-master-ink">共 {unified.counts.total} 个</span>
            <span>注册表 {unified.counts.registry}</span>
            <span className="text-master-ink-faint">·</span>
            <span>工作台 {unified.counts.workspace}</span>
            <span className="text-master-ink-faint">·</span>
            <span>子智能体角色 {unified.counts.subagentRole}</span>
            {/* 两种看法：清单用来操作，组织用来看编制。 */}
            <div className="ml-auto inline-flex rounded-md border border-master-line bg-master-surface p-0.5">
              {(
                [
                  { key: 'list', label: '清单' },
                  { key: 'org', label: '组织' },
                ] as const
              ).map((option) => (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => ctx.setLayout(option.key)}
                  aria-pressed={ctx.layout === option.key}
                  className={`rounded px-2.5 py-0.5 text-size-caption transition ${
                    ctx.layout === option.key
                      ? 'bg-master-soft-3 text-master-ink'
                      : 'text-master-ink-muted hover:text-master-ink'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          {unified.degraded.length > 0 && (
            <p className="mb-4 rounded-md border border-master-orange-soft bg-master-orange-soft px-3 py-2 text-size-label text-master-orange">
              {unified.degraded.map((key) => DEGRADED_LABELS[key] ?? key).join('、')}{' '}
              暂时读不到，下面只显示读到的部分。
            </p>
          )}
          {unified.items.length === 0 ? (
            <EmptyState
              title="三套体系里都还没有智能体"
              body="跟总管说一句“帮我建一个…”，或者去工作台上架一个；建好后这里会一次列全。"
              ctx={{ channel: 'list' }}
            />
          ) : ctx.layout === 'org' ? (
            <MasterOrgChart items={unified.items} />
          ) : (
            UNIFIED_SOURCE_ORDER.map((source) => {
              const group = unified.items.filter((item) => item.source === source)
              if (group.length === 0) return null
              return (
                <section key={source} className="mb-6">
                  <div className="mb-2 flex flex-wrap items-baseline gap-2">
                    <h3 className="text-size-strong font-semibold text-master-ink">
                      {group[0]?.sourceLabel}
                    </h3>
                    <span className="rounded-md bg-master-soft-3 px-2 py-0.5 text-size-caption text-master-ink-subtle">
                      {group.length}
                    </span>
                    <span className="text-size-caption text-master-ink-faint">
                      {UNIFIED_SOURCE_HINT[source]}
                    </span>
                    {source === 'workspace' && (
                      <Link
                        href="/agents/create"
                        className="ml-auto inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2 py-1 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
                      >
                        <Plus className="h-3 w-3" />
                        新建智能体
                      </Link>
                    )}
                  </div>
                  <ul className="grid gap-2.5 md:grid-cols-2">
                    {group.map((item) => {
                      const reg = ctx.defById.get(item.id)
                      // 体检判据早就立好了（master-agent-health.ts），但一直没装车：
                      // 这里按 stats 画角标与描边，让"哪个已经跑不动了"一眼可见。
                      const health = reg
                        ? judgeAgentHealth({
                            runsTotal: reg.stats?.runsTotal ?? 0,
                            runs7d: reg.stats?.runs7d ?? 0,
                            successRate: reg.stats?.successRate,
                            lastRunAt: reg.stats?.lastRunAt ?? null,
                          })
                        : null
                      return (
                        <li
                          key={`${item.source}:${item.id}`}
                          className={`rounded-md border bg-master-surface px-4 py-3 ${
                            health ? health.borderClass : 'border-master-line'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="truncate text-size-label font-semibold text-master-ink">
                                  {item.displayName}
                                </span>
                                {health && (
                                  <TooltipProvider>
                                    <Tooltip content={health.hint}>
                                      <span
                                        aria-label={health.hint}
                                        className={`shrink-0 rounded-md px-1.5 py-0.5 text-size-badge ${health.badgeClass}`}
                                      >
                                        {health.label}
                                      </span>
                                    </Tooltip>
                                  </TooltipProvider>
                                )}
                                <span className="shrink-0 rounded-md bg-master-soft-3 px-1.5 py-0.5 text-size-badge text-master-ink-subtle">
                                  {item.sourceLabel}
                                </span>
                              </div>
                              <p className="mt-1 line-clamp-2 text-size-caption leading-5 text-master-ink-subtle">
                                {item.description || item.name}
                              </p>
                            </div>
                            <span className="shrink-0 text-size-caption text-master-ink-faint">
                              {dateText(item.updatedAt)}
                            </span>
                          </div>
                          {item.source === 'registry' && reg ? (
                            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => ctx.setChatTarget(reg)}
                                disabled={reg.status !== 'active'}
                                className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                对话
                              </button>
                              <button
                                type="button"
                                onClick={() => ctx.setEditingId(reg.id)}
                                className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                编辑
                              </button>
                              <button
                                type="button"
                                onClick={() => void ctx.copyDefinition(reg)}
                                disabled={ctx.copyingId === reg.id}
                                className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                {ctx.copyingId === reg.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                                复制
                              </button>
                              <button
                                type="button"
                                onClick={() => void ctx.toggleDefinition(reg)}
                                disabled={ctx.busyId === reg.id}
                                className="inline-flex items-center gap-1 rounded-md border border-master-line bg-master-surface px-2.5 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft-2 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {ctx.busyId === reg.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : reg.status === 'active' ? (
                                  <PauseCircle className="h-3.5 w-3.5" />
                                ) : (
                                  <PlayCircle className="h-3.5 w-3.5" />
                                )}
                                {reg.status === 'active' ? '停用' : '启用'}
                              </button>
                              <button
                                type="button"
                                onClick={() => ctx.openDelete(reg)}
                                disabled={ctx.busyId === reg.id || reg.isBuiltin}
                                className="inline-flex items-center gap-1 rounded-md border border-master-red-soft bg-master-surface px-2.5 py-1.5 text-size-caption text-master-red transition hover:bg-master-red-soft disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                删除
                              </button>
                            </div>
                          ) : (
                            <div className="mt-2 flex flex-wrap items-center gap-2 text-size-caption text-master-ink-faint">
                              {item.source === 'workspace' ? (
                                <span className="inline-flex flex-wrap items-center gap-2">
                                  {item.dispatchable ? (
                                    <span
                                      className="inline-flex items-center gap-1 rounded-md bg-master-green-soft px-1.5 py-0.5 text-size-caption text-master-green"
                                      data-testid={`workspace-dispatchable-${item.id}`}
                                    >
                                      <Sparkles className="h-3 w-3" />
                                      已接调度 {item.definitionName}
                                    </span>
                                  ) : (
                                    <span className="rounded-md bg-master-soft-3 px-1.5 py-0.5 text-size-caption text-master-ink-subtle">
                                      未接调度
                                    </span>
                                  )}
                                  <Link
                                    href={`/agents/${item.id}`}
                                    className="underline underline-offset-2 transition hover:text-master-ink"
                                  >
                                    去工作台看这个智能体
                                  </Link>
                                  {/*
                                          2026-12-06 修：这里原先指到 /agents/edit/<id>，那是**市场智能体资料**编辑页
                                          （改名字/封面/分类/价格），不是提示词与模型 —— 用户点开改不到提示词。
                                          提示词/模型/温度属于 agent_definitions，正主是面板内的 MasterAgentEditor；
                                          未接调度的条目没有定义可编，不给这个入口。
                                        */}
                                  {item.definitionId ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        ctx.setWorkspaceEditingId(item.definitionId ?? '')
                                      }
                                      className="underline underline-offset-2 transition hover:text-master-ink"
                                    >
                                      编辑提示词与模型
                                    </button>
                                  ) : (
                                    <span className="text-master-ink-faint">
                                      还没接调度，没有可编辑的提示词
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      ctx.setWorkspaceDeleteTarget(item)
                                      ctx.setWorkspaceDeleteError('')
                                    }}
                                    className="inline-flex items-center gap-1 text-master-red transition hover:opacity-80"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                    删除
                                  </button>
                                </span>
                              ) : item.source === 'subagent-role' ? (
                                <span className="inline-flex flex-wrap items-center gap-2">
                                  <Link
                                    href="/subagents"
                                    className="underline underline-offset-2 transition hover:text-master-ink"
                                  >
                                    去子智能体页管理角色
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      ctx.setRoleDeleteTarget(item)
                                      ctx.setRoleDeleteError('')
                                      ctx.setNotice('')
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md border border-master-red-soft bg-master-surface px-2 py-1 text-size-caption text-master-red transition hover:bg-master-red-soft"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                    删除角色
                                  </button>
                                </span>
                              ) : (
                                <span>可做：{item.actions.map(actionLabel).join(' / ')}</span>
                              )}
                            </div>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                </section>
              )
            })
          )}
        </>
      ) : null}
    </div>
  )
}
