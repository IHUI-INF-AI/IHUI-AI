// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 「全部（三套）」列表的单个条目（2026-12-10 O76 第九刀）：
 * 从 created-agents-unified.tsx 原样抽出，健康角标、来源操作与删除入口不变。
 * 2026-12-19 拆分：操作区与「管理」菜单条目构建进 created-agents-unified-row-actions，
 * 本文件只留一行条的骨架、标识与战绩。
 */

import { useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Tooltip, TooltipProvider } from '@/components/feedback'
import { agentAvatarStatus } from '@ihui/shared'
import { MasterAgentBriefDrawer } from './MasterAgentBriefDrawer'
import { AgentAvatar } from './agent-avatar'
import { dateText, statsLineOf } from './created-agents-card-meta'
import { isMasterAgent, unifiedRowLabel } from './created-agents-unified-label'
import { UnifiedRowActions, buildUnifiedRowMoreItems } from './created-agents-unified-row-actions'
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
  const moreItems = buildUnifiedRowMoreItems({ reg, isMaster, ctx, t })

  return (
    <li
      key={`${item.source}:${item.id}`}
      data-testid={`unified-row-${item.source}-${item.id}`}
      className={`rounded-md border border-line-container bg-master-surface px-3 py-2.5 ${
        health ? health.borderClass : 'border-line-container'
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
      <UnifiedRowActions
        item={item}
        reg={reg}
        title={label.title}
        isMaster={isMaster}
        linkedDefinition={linkedDefinition}
        moreItems={moreItems}
        ctx={ctx}
        t={t}
      />
      {briefOpen ? (
        <MasterAgentBriefDrawer item={item} ctx={ctx} onClose={() => setBriefOpen(false)} />
      ) : null}
    </li>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
