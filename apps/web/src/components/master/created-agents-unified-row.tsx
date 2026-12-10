// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「全部（三套）」列表的单个条目（2026-12-10 O76 第九刀）：
 * 从 created-agents-unified.tsx 原样抽出，健康角标、来源操作与删除入口不变。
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
  Sparkles,
  Trash2,
} from 'lucide-react'

import { Tooltip, TooltipProvider } from '@/components/feedback'
import { dateText } from './created-agents-card-meta'
import { judgeAgentHealth } from './master-agent-health'
import { actionLabel } from './created-agents-unified-meta'
import type { UnifiedAgentItem } from './master-types'
import type { CreatedAgentsCtx } from './created-agents-data'

export function UnifiedAgentRow({ item, ctx }: { item: UnifiedAgentItem; ctx: CreatedAgentsCtx }) {
  const reg = ctx.defById.get(item.id)
  // 体检判据早就立好了（master-agent-health.ts），按 stats 画角标与描边。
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
}
