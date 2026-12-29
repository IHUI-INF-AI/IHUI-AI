// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「我的智能体」列表卡片（2026-12-10 O76 拆分）：
 * 从 MasterCreatedAgentsPanel.tsx 原样抽出；状态全部由 props 传入，
 * 本文件不持有列表、不做请求，行为与文案不变。类型与空态见 card-meta。
 */
'use client'

import { Copy, MessageCircle, PauseCircle, Pencil, PlayCircle, RotateCcw } from 'lucide-react'
import { Loading, StatusPill } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'

import { Tooltip, TooltipProvider } from '@/components/feedback'
import { agentAvatarStatus } from '@ihui/shared'
import { AgentAvatar } from './agent-avatar'
import { MasterButton, MasterDeleteButton } from './master-button'
import { MasterDispatchButton } from './master-dispatch-composer'
import { masterLastRunLabelKey } from './master-run-label-keys'
import { masterRoleLabelKey } from './master-role-label-keys'
import { judgeAgentHealth } from './master-agent-health'
import {
  SCOPE_LABELS,
  STATUS_STYLES,
  dateText,
  retentionText,
  type AgentDefinitionView,
} from './created-agents-card-meta'

export function AgentDefinitionCard({
  item,
  busy,
  copying,
  deleted,
  selected,
  onToggleSelect,
  onToggle,
  onDelete,
  onRestore,
  onEdit,
  onCopy,
  onChat,
}: {
  item: AgentDefinitionView
  busy: boolean
  copying: boolean
  deleted: boolean
  selected: boolean
  onToggleSelect: () => void
  onToggle: () => void
  onDelete: () => void
  onRestore: () => void
  onEdit: () => void
  onCopy: () => void
  onChat: () => void
}) {
  const t = useTranslations('agentCard')
  const statusT = useTranslations('masterRunLabels')
  const roleT = useTranslations('masterAgentForm')
  const active = item.status === 'active'
  const runsTotal = item.stats?.runsTotal ?? 0
  const runs7d = item.stats?.runs7d ?? 0
  const costPoints7d = Number(item.stats?.costPoints7d ?? 0)
  const costText =
    Number.isFinite(costPoints7d) && costPoints7d > 0 ? String(item.stats?.costPoints7d) : ''
  const lastRunAt = item.stats?.lastRunAt ?? ''
  const lastRunKey = masterLastRunLabelKey(item.stats?.lastRunStatus)
  const lastRunLabel = lastRunKey ? statusT(lastRunKey) : ''
  const retention = item.status === 'deleted' ? retentionText(item.purgeAfter, t) : ''
  const name = item.displayName?.trim() || t('unnamed')
  // 同一个判据（master-agent-health.ts），这一处是"在用的"列表：卡片描边 + 角标一起说。
  const health = judgeAgentHealth({
    runsTotal,
    runs7d,
    successRate: item.stats?.successRate,
    lastRunAt: item.stats?.lastRunAt ?? null,
  })
  return (
    <li
      className={`rounded-lg border border-line-container bg-master-canvas px-4 py-3.5 transition hover:bg-master-surface ${
        selected
          ? ''
          : health
            ? health.borderClass
            : 'border-line-divider hover:border-line-container'
      }`}
    >
      <div className="flex items-start gap-3">
        {!item.isBuiltin && (
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggleSelect}
            aria-label={t('selectAria', { name })}
            className="mt-2 h-3.5 w-3.5 shrink-0 accent-master-gold"
          />
        )}
        <AgentAvatar
          name={name}
          status={agentAvatarStatus({
            status: item.status,
            lastRunStatus: item.stats?.lastRunStatus,
          })}
          size="md"
          className="mt-0.5"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="truncate text-size-body font-semibold text-master-ink">{name}</h4>
            {health && (
              <TooltipProvider>
                <Tooltip content={health.hint}>
                  <StatusPill
                    aria-label={health.hint}
                    className={`rounded-md px-2 py-0.5 text-size-caption ${health.badgeClass}`}
                  >
                    {health.label}
                  </StatusPill>
                </Tooltip>
              </TooltipProvider>
            )}
            <StatusPill
              className={`rounded-md px-2 py-0.5 text-size-caption ${
                STATUS_STYLES[item.status] ?? 'bg-master-soft text-master-ink-muted'
              }`}
            >
              {item.status === 'active'
                ? t('statusActive')
                : item.status === 'disabled'
                  ? t('statusDisabled')
                  : t('statusUnavailable')}
            </StatusPill>
          </div>
          {item.description && (
            <p className="mt-1.5 line-clamp-2 text-size-label leading-5 text-master-ink-muted">
              {item.description}
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-size-caption text-master-ink-faint">
            <span>
              {SCOPE_LABELS[item.scope]
                ? t(SCOPE_LABELS[item.scope] ?? 'unknownScope')
                : t('unknownScope')}
            </span>
            <span data-tooltip={item.id}>· #{item.id.slice(0, 6)}</span>
            <span>· {roleT(masterRoleLabelKey(item.role))}</span>
            <span>· v{item.version}</span>
            <span>· {t('toolsCount', { count: item.tools.length })}</span>
            {item.updatedAt && <span>· {t('updatedAt', { time: dateText(item.updatedAt) })}</span>}
            {retention && <span className="text-master-orange">· {retention}</span>}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-size-caption tabular-nums text-master-ink-subtle">
            <span>
              {runsTotal > 0 ? t('dispatchedTimes', { count: runsTotal }) : t('neverDispatched')}
            </span>
            {runs7d > 0 && <span>· {t('recent7d', { count: runs7d })}</span>}
            {/* 全失败也要给 0%，不能被 successRate>0 挡掉。 */}
            {runs7d > 0 && item.stats && (
              <span>· {t('successRate', { rate: Math.round(item.stats.successRate * 100) })}</span>
            )}
            {costText && <span>· {t('cost7d', { points: costText })}</span>}
            {runsTotal > 0 && lastRunAt && (
              <span>· {t('lastAt', { time: dateText(lastRunAt) })}</span>
            )}
            {lastRunLabel && <span>· {lastRunLabel}</span>}
          </div>
        </div>
      </div>
      {/* 操作区必须横跨整张卡片：它先前被塞在“复选框 + 头像”后面那条
          只剩 156px 的内容列里，260px 宽的卡片上 6 个按钮会被挤成三行；
          移出内容列后同样是 260px，3+3 就能排下。 */}
      <div data-testid="agent-card-actions" className="mt-3 flex flex-wrap items-center gap-2">
        {deleted ? (
          <MasterButton onClick={onRestore} disabled={busy || item.isBuiltin}>
            {busy ? (
              <Loading iconOnly size="md" className="h-3.5 w-3.5" />
            ) : (
              <RotateCcw className="h-3.5 w-3.5" />
            )}
            {t('actionRestore')}
          </MasterButton>
        ) : (
          <>
            <MasterDispatchButton
              agentName={item.displayName?.trim() || item.name}
              disabled={!active}
            />
            <MasterButton onClick={onChat} disabled={!active}>
              <MessageCircle className="h-3.5 w-3.5" />
              {t('actionChat')}
            </MasterButton>
            {/* 内置定义后端只允许启停（改字段直接 AGENT_PROTECTED），
                和「全部（三套）」行同一口径：不给点了必失败的编辑入口。 */}
            {!item.isBuiltin && (
              <MasterButton onClick={onEdit}>
                <Pencil className="h-3.5 w-3.5" />
                {t('actionEdit')}
              </MasterButton>
            )}
            <MasterButton onClick={onCopy} disabled={copying}>
              {copying ? (
                <Loading iconOnly size="md" className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {t('actionCopy')}
            </MasterButton>
            <MasterButton onClick={onToggle} disabled={busy}>
              {busy ? (
                <Loading iconOnly size="md" className="h-3.5 w-3.5" />
              ) : active ? (
                <PauseCircle className="h-3.5 w-3.5" />
              ) : (
                <PlayCircle className="h-3.5 w-3.5" />
              )}
              {active ? t('actionDisable') : t('actionEnable')}
            </MasterButton>
            <MasterDeleteButton onClick={onDelete} disabled={busy || item.isBuiltin}>
              {t('actionDelete')}
            </MasterDeleteButton>
          </>
        )}
      </div>
    </li>
  )
}

export * from './created-agents-card-meta'
