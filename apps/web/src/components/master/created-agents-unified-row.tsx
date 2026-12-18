// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「全部（三套）」列表的单个条目（2026-12-10 O76 第九刀）：
 * 从 created-agents-unified.tsx 原样抽出，健康角标、来源操作与删除入口不变。
 */
'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  Copy,
  Loader2,
  MessageCircle,
  PauseCircle,
  Pencil,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { ExternalLink, Eye } from '@/components/icons/lucide-safe'

import { useTranslations } from 'next-intl'
import { Tooltip, TooltipProvider } from '@/components/feedback'
import { agentAvatarStatus } from '@ihui/shared'
import { MasterAgentBriefDrawer } from './MasterAgentBriefDrawer'
import { AgentAvatar } from './agent-avatar'
import { dateText, statsLineOf } from './created-agents-card-meta'
import { isMasterAgent, unifiedRowLabel } from './created-agents-unified-label'
import { MasterButton, masterButtonVariants } from './master-button'
import { MasterDispatchButton } from './master-dispatch-composer'
import { judgeAgentHealth } from './master-agent-health'
import { healthHintTextOf, healthLabelTextOf } from './master-health-text'
import type { UnifiedAgentItem } from './master-types'
import { Checkbox, TapTarget } from '@ihui/ui-react'
import type { CreatedAgentsCtx } from './created-agents-data'

export function UnifiedAgentRow({
  item,
  ctx,
  pick,
}: {
  item: UnifiedAgentItem
  ctx: CreatedAgentsCtx
  /** 勾选它去做批量启停（2026-12-14）。不传 = 这一行不参与批量，也不画勾。 */
  pick?: { checked: boolean; onToggle: () => void }
}) {
  const t = useTranslations('createdAgentsRow')
  const tCard = useTranslations('agentCard')
  const reg = ctx.defById.get(item.id)
  const healthLabelText = (h: NonNullable<ReturnType<typeof judgeAgentHealth>>) =>
    healthLabelTextOf(tCard, h)
  const healthHintText = (h: NonNullable<ReturnType<typeof judgeAgentHealth>>) =>
    healthHintTextOf(tCard, h)
  const sourceLabel = (source: string) =>
    source === 'registry'
      ? t('sourceRegistry')
      : source === 'workspace'
        ? t('sourceWorkspace')
        : source === 'subagent-role'
          ? t('sourceRole')
          : source
  /** 点名字看履历（2026-12-14）：这只最近跑过什么、卡在哪。 */
  const [briefOpen, setBriefOpen] = useState(false)
  // 已接调度的工作台智能体，其定义详情会随统一清单一起补进来；
  // 这里直接用同一份详情开对话，不必让用户再回到上面注册表分组找同一个智能体。
  const linkedDefinition = item.definitionId ? ctx.defById.get(item.definitionId) : undefined
  // 内置定义常把「名字:技术栈」整段塞在 name 里，displayName 为空；
  // 拆开只影响这一行的标题/描述，不改接口数据（详见 created-agents-unified-label.ts）。
  const label = unifiedRowLabel(item)
  const isMaster = isMasterAgent({ name: reg?.name ?? item.name })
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
      data-testid={`unified-row-${item.source}-${item.id}`}
      className={`rounded-md border border-stroke-default bg-master-surface px-3 py-2.5 ${
        health ? health.borderClass : 'border-stroke-default'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2">
          {pick ? (
            <Checkbox
              checked={pick.checked}
              onCheckedChange={() => pick.onToggle()}
              aria-label={t('selectAria', { name: label.title })}
              className="mt-0.5"
            />
          ) : null}
          <AgentAvatar
            name={label.title}
            status={agentAvatarStatus({
              status: item.status,
              lastRunStatus: item.stats?.lastRunStatus ?? reg?.stats?.lastRunStatus,
            })}
            size="sm"
            className="mt-0.5"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <TapTarget
                type="button"
                onClick={() => setBriefOpen(true)}
                aria-label={t('briefAria', { name: label.title })}
                className="truncate text-size-label font-semibold text-master-ink underline-offset-2 transition hover:underline"
              >
                {label.title}
              </TapTarget>
              {isMaster && (
                <span
                  data-testid="master-self-badge"
                  className="inline-flex shrink-0 items-center gap-1 rounded-md bg-master-gold-soft px-1.5 py-0.5 text-size-badge text-master-gold"
                >
                  <ShieldCheck className="h-3 w-3" />
                  {t('masterSelf')}
                </span>
              )}
              {health && (
                <TooltipProvider>
                  <Tooltip content={healthHintText(health)}>
                    <span
                      aria-label={healthHintText(health)}
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-size-badge ${health.badgeClass}`}
                    >
                      {healthLabelText(health)}
                    </span>
                  </Tooltip>
                </TooltipProvider>
              )}
              <span className="shrink-0 rounded-md bg-master-soft-3 px-1.5 py-0.5 text-size-badge text-master-ink-subtle">
                {sourceLabel(item.source)}
              </span>
            </div>
            <p className="mt-1 line-clamp-1 text-size-caption leading-5 text-master-ink-subtle">
              {label.description || item.name}
            </p>
            {/* 战绩单独一行（2026-12-14）：一屏里最该被扫到的是「谁在干活、谁一直闲着」，
              原来这条信息只藏在描边颜色里；跑没跑过直接写字，不靠颜色猜。
              数据优先取统一清单自带的 stats（只给跑过活的条目），再退回定义详情里的同一份。 */}
            {item.source === 'registry' ? (
              <p
                data-testid={`unified-stats-${item.id}`}
                className="mt-0.5 text-size-badge tabular-nums text-master-ink-faint"
              >
                {statsLineOf(item.stats ?? reg?.stats, tCard)}
              </p>
            ) : null}
          </div>
        </div>
        <span className="shrink-0 text-size-badge text-master-ink-faint">
          {t('updatedAt', { time: dateText(item.updatedAt) })}
        </span>
      </div>
      {item.source === 'registry' && reg ? (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {/* 派活＝就地弹一个小输入框，写完「要它做什么」回车直接交给总管派发（2026-12-16），
              与「在用的」卡片、空态清单、履历抽屉同一条出口；停用或总管本人不能派，不给点不动的入口。 */}
          {reg.status === 'active' && !isMaster ? (
            <MasterDispatchButton agentName={label.title} />
          ) : null}
          <MasterButton onClick={() => ctx.setChatTarget(reg)} disabled={reg.status !== 'active'}>
            <MessageCircle className="h-3.5 w-3.5" />
            {t('chat')}
          </MasterButton>
          {/* 内置定义后端只允许启停（改字段直接 AGENT_PROTECTED），
                                  不给「编辑」这个点了必失败的入口；但提示词/模型/工具
                                  是用户最想看的内容，给「查看」只读打开同一抽屉。 */}
          {reg.isBuiltin ? (
            <MasterButton onClick={() => ctx.setViewingId(reg.id)}>
              <Eye className="h-3.5 w-3.5" />
              {t('view')}
            </MasterButton>
          ) : (
            <MasterButton onClick={() => ctx.setEditingId(reg.id)}>
              <Pencil className="h-3.5 w-3.5" />
              {t('edit')}
            </MasterButton>
          )}
          <MasterButton
            onClick={() => void ctx.copyDefinition(reg)}
            disabled={ctx.copyingId === reg.id}
          >
            {ctx.copyingId === reg.id ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {t('copy')}
          </MasterButton>
          {isMaster ? (
            <span
              data-testid="master-permanent"
              className="inline-flex items-center gap-1 rounded-md bg-master-gold-soft px-2 py-1 text-size-caption text-master-gold"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {t('neverStop')}
            </span>
          ) : (
            <MasterButton
              onClick={() => void ctx.toggleDefinition(reg)}
              disabled={ctx.busyId === reg.id}
            >
              {ctx.busyId === reg.id ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : reg.status === 'active' ? (
                <PauseCircle className="h-3.5 w-3.5" />
              ) : (
                <PlayCircle className="h-3.5 w-3.5" />
              )}
              {reg.status === 'active' ? t('disable') : t('enable')}
            </MasterButton>
          )}
          {reg.isBuiltin ? null : (
            <MasterButton
              onClick={() => ctx.openDelete(reg)}
              disabled={ctx.busyId === reg.id}
              tone="danger"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t('delete')}
            </MasterButton>
          )}
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-size-caption text-master-ink-faint">
          {item.source === 'workspace' ? (
            /* 2026-12-16 收口：这一组的操作原先是一半文字链一半按钮（且大小不一），
               与注册表行并排看像两种东西。现在统一成同组 MasterButton 按钮：
               派活（新弹层）/ 对话 / 接进调度 / 去工作台 / 编辑提示词与模型 / 删除。 */
            <span className="inline-flex flex-wrap items-center gap-1.5">
              {item.dispatchable ? (
                <span
                  className="inline-flex items-center gap-1 rounded-md bg-master-green-soft px-1.5 py-0.5 text-size-caption text-master-green"
                  data-testid={`workspace-dispatchable-${item.id}`}
                >
                  <Sparkles className="h-3 w-3" />
                  {t('attached')}
                </span>
              ) : (
                <span className="rounded-md bg-master-soft-3 px-1.5 py-0.5 text-size-caption text-master-ink-subtle">
                  {t('notAttached')}
                </span>
              )}
              {item.dispatchable && linkedDefinition?.status === 'active' && (
                <>
                  <MasterDispatchButton agentName={label.title} />
                  <MasterButton onClick={() => ctx.setChatTarget(linkedDefinition)}>
                    <MessageCircle className="h-3.5 w-3.5" />
                    {t('chat')}
                  </MasterButton>
                </>
              )}
              {/* 未接调度时给一条真出口：服务端幂等建 personal 定义，
                                      接上后本行会变成「已接调度」，并可编辑提示词/模型。 */}
              {!item.dispatchable && (
                <MasterButton
                  onClick={() => void ctx.linkWorkspace(item)}
                  disabled={ctx.busyId === item.id}
                >
                  {ctx.busyId === item.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  {t('attach')}
                </MasterButton>
              )}
              <Link
                href={`/agents/${item.id}`}
                className={masterButtonVariants({ tone: 'neutral', size: 'caption' })}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {t('openWorkspace')}
              </Link>
              {/*
                                          2026-12-06 修：这里原先指到 /agents/edit/<id>，那是**市场智能体资料**编辑页
                                          （改名字/封面/分类/价格），不是提示词与模型 —— 用户点开改不到提示词。
                                          提示词/模型/温度属于 agent_definitions，正主是面板内的 MasterAgentEditor；
                                          未接调度的条目没有定义可编，不给这个入口。
                                        */}
              {item.definitionId ? (
                <MasterButton onClick={() => ctx.setWorkspaceEditingId(item.definitionId ?? '')}>
                  <Pencil className="h-3.5 w-3.5" />
                  {t('editPrompt')}
                </MasterButton>
              ) : null}
              <MasterButton
                tone="danger"
                onClick={() => {
                  ctx.setWorkspaceDeleteTarget(item)
                  ctx.setWorkspaceDeleteError('')
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t('delete')}
              </MasterButton>
            </span>
          ) : item.source === 'subagent-role' ? (
            <span className="inline-flex flex-wrap items-center gap-1.5">
              {/* 原来的「去子智能体页管理角色」指向 /subagents（那是派单页、不是角色管理），
                  文案与去处对不上；角色能改什么就地给弹层：显示名、提示词、能力、擅长任务。 */}
              <MasterButton
                onClick={() => {
                  ctx.setRoleEditTarget(item)
                  ctx.setNotice('')
                }}
              >
                <Pencil className="h-3.5 w-3.5" />
                {t('editRole')}
              </MasterButton>
              <MasterButton
                tone="danger"
                onClick={() => {
                  ctx.setRoleDeleteTarget(item)
                  ctx.setRoleDeleteError('')
                  ctx.setNotice('')
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t('deleteRole')}
              </MasterButton>
            </span>
          ) : (
            /* 明细没取到时不罗列「可做」——那会承诺点不了的按钮。
                                   给一个真能重试的入口，取到后本行自动换成操作按钮。 */
            <span className="inline-flex flex-wrap items-center gap-1.5">
              {t('detailMissing')}
              <TapTarget
                type="button"
                onClick={() => void ctx.loadUnified(false)}
                className="underline underline-offset-2 transition hover:text-master-ink"
              >
                {t('retry')}
              </TapTarget>
            </span>
          )}
        </div>
      )}
      {briefOpen ? (
        <MasterAgentBriefDrawer item={item} ctx={ctx} onClose={() => setBriefOpen(false)} />
      ) : null}
    </li>
  )
}
