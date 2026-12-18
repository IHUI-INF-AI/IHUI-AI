// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 智能体履历抽屉（2026-12-14）。
 *
 * 为什么要有：清单里每只智能体只有「名字 + 一句话 + 跑了多少次」，
 * 用户想判断「这只到底靠不靠得住」时无处可点 —— 要么去任务页（137 条混在一起翻），
 * 要么干脆不敢派活。这里把它自己最近跑过什么、卡在哪，一次摆清。
 *
 * 不做的事：不在这里改配置（那是 MasterAgentEditor），不在这里看运行日志全文
 * （那是任务详情）。这一层只回答「它靠谱吗、上次为什么失败」。
 */
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { Activity, ArrowRight, Loader2, MessageCircle, X } from 'lucide-react'

import { TapTarget } from '@ihui/ui-react'
import { agentAvatarStatus } from '@ihui/shared'
import { useAiPanelStore } from '@/stores/ai-panel'
import { setPendingAiPrompt } from '@/lib/ai-handoff-pending'
import { describeMasterError } from './master-error-text'
import { useMasterOverlayTrap } from './use-master-overlay-trap'
import { AgentAvatar } from './agent-avatar'
import { masterApi } from './master-api'
import type { CreatedAgentsCtx } from './created-agents-data'
import { durationText, failureBriefPrompt, isFailureRun, whenText } from './master-failure-brief'
import { MasterRunErrorNotice } from './master-run-error'
import { unifiedRowLabel } from './created-agents-unified-label'
import { MasterButton } from './master-button'
import { MasterDispatchButton } from './master-dispatch-composer'
import type { UnifiedAgentItem } from './master-types'

/** 后端 `/definitions/:id/runs` 的形状（只取这里用得到的字段）。 */
interface DefinitionRun {
  id: string
  status: string
  goal: string
  startedAt: string | null
  endedAt: string | null
  errorMessage: string | null
  createdAt: string
  /** 这一次落下了几件产物（文件/链接）。0 件时不显示 —— 有些任务本来就是只回话。 */
  artifactCount?: number
}

/** 结论 → 词条键 + 颜色。没登记的结论原样显示，不吞掉信息。 */
const STATUS_KEYS: Record<string, { key: string; tone: string }> = {
  succeeded: { key: 'statusSucceeded', tone: 'text-master-green' },
  failed: { key: 'statusFailed', tone: 'text-master-red' },
  timeout: { key: 'statusTimeout', tone: 'text-master-red' },
  // 后端落库用的是单 l 的 `canceled`（见 agent-registry-runs-service 的终态集合），
  // 写 `cancelled` 会漏成一个英文原文，实测踩到过一次。
  canceled: { key: 'statusCanceled', tone: 'text-master-ink-faint' },
  cancelled: { key: 'statusCanceled', tone: 'text-master-ink-faint' },
  running: { key: 'statusRunning', tone: 'text-master-gold' },
  queued: { key: 'statusQueued', tone: 'text-master-ink-subtle' },
  paused: { key: 'statusPaused', tone: 'text-master-gold' },
  blocked: { key: 'statusBlocked', tone: 'text-master-gold' },
}

export function MasterAgentBriefDrawer({
  item,
  ctx,
  onClose,
}: {
  item: UnifiedAgentItem
  ctx: CreatedAgentsCtx
  onClose: () => void
}) {
  const t = useTranslations('agentBrief')
  const tRow = useTranslations('createdAgentsRow')
  const locale = useLocale()
  const label = unifiedRowLabel(item)
  // registry 项的 id 就是定义 id；工作台项的定义另挂在 definitionId 上。
  const sourceLabel = (source: string) =>
    source === 'registry'
      ? tRow('sourceRegistry')
      : source === 'workspace'
        ? tRow('sourceWorkspace')
        : source === 'subagent-role'
          ? tRow('sourceRole')
          : source
  const statusTextOf = (status?: string | null) => {
    const key = (status ?? '').trim().toLowerCase()
    return key === 'active'
      ? t('statusActive')
      : key === 'disabled'
        ? t('statusDisabled')
        : key === 'deleted'
          ? t('statusDeleted')
          : t('statusUnknown')
  }
  const definitionId = item.source === 'registry' ? item.id : (item.definitionId ?? '')
  const reg = ctx.defById.get(definitionId) ?? ctx.defById.get(item.id)

  // 键盘可达（2026-12-14）：抽屉视觉上是「盖住整页」的模态，就得真按模态来 ——
  // Esc 关不掉、Tab 会跑到背后的清单上、关掉后焦点掉回页面顶部，键盘用户每看一次履历都要重新摸一遍位置。
  // 2026-12-18 收口到共享 useMasterOverlayTrap：Esc 在捕获阶段截断，关本层不再连带关掉底层 AI 面板。
  const panelRef = useRef<HTMLElement | null>(null)
  const stackId = `agent-brief:${useId()}`
  useMasterOverlayTrap(stackId, panelRef, onClose)

  const [runs, setRuns] = useState<DefinitionRun[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!definitionId) return
    setLoading(true)
    setError('')
    try {
      const payload = await masterApi<{ items: DefinitionRun[] }>(
        `/api/agent-registry/definitions/${encodeURIComponent(definitionId)}/runs?limit=12`,
      )
      setRuns(Array.isArray(payload?.items) ? payload.items : [])
    } catch (err) {
      // 履历读不到不影响别的操作：说清原因、给重试，不挡「派一件活」。
      setError(describeMasterError(err, t('readError')))
    } finally {
      setLoading(false)
    }
  }, [definitionId])

  useEffect(() => {
    void load()
  }, [load])

  const stats = item.stats ?? reg?.stats
  /**
   * 未接调度的工作台智能体派不了：统一清单行已经不给「派活」入口，
   * 履历抽屉也不该留一枚点了只换来总管「找不到这个人」的按钮。
   * 子智能体角色（落库保存、不是注册表定义）同样派不了 —— 它没有定义可派，
   * 2026-12-16 补：此前这里按「不是 workspace 就能派」放行，角色抽屉也会长出「派一件活」。
   */
  const canDispatch =
    item.source === 'registry' || (item.source === 'workspace' && item.dispatchable === true)
  /**
   * 失败的那几次给一条「能动手」的出口（2026-12-14）：
   * 光看着「失败 · 子智能体没有产出结果」只能干着急，让总管去读日志说清卡在哪。
   * 同样只预填不发 —— 人可能想把「别重跑」改成「允许重跑一次」。
   */
  const reviewFailure = (run: DefinitionRun) => {
    setPendingAiPrompt(
      failureBriefPrompt({
        agentName: label.title,
        run: {
          status: run.status,
          goal: run.goal,
          errorMessage: run.errorMessage,
          startedAt: run.startedAt,
          createdAt: run.createdAt,
        },
      }),
    )
    useAiPanelStore.getState().openMaster()
    onClose()
  }

  return (
    <div className="fixed inset-0 z-modal flex justify-end">
      <button
        type="button"
        aria-label={t('closeAria')}
        className="absolute inset-0 bg-black/35"
        onClick={onClose}
      />
      <section
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={t('briefAria', { name: label.title })}
        data-testid="agent-brief-drawer"
        className="relative flex h-full w-full max-w-[520px] flex-col border-l border-stroke-subtle bg-master-surface shadow-elevation-xl"
      >
        <header className="flex shrink-0 items-center gap-3 border-b border-stroke-subtle px-4 py-3">
          <AgentAvatar
            name={label.title}
            status={agentAvatarStatus({
              status: item.status,
              lastRunStatus: stats?.lastRunStatus,
            })}
            size="md"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-size-body font-semibold text-master-ink">{label.title}</p>
            <p className="truncate text-size-caption text-master-ink-subtle">
              {sourceLabel(item.source)} · {statusTextOf(item.status)}
              {stats?.lastRunAt ? t('lastRun', { time: whenText(stats.lastRunAt, locale) }) : ''}
            </p>
          </div>
          <TapTarget
            type="button"
            aria-label={t('close')}
            onClick={onClose}
            className="rounded-md p-1 text-master-ink-subtle transition hover:bg-master-soft hover:text-master-ink"
          >
            <X className="h-4 w-4" />
          </TapTarget>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {label.description ? (
            <p className="text-size-label leading-6 text-master-ink-muted">{label.description}</p>
          ) : null}

          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="rounded-md bg-master-canvas px-2.5 py-2">
              <p className="text-size-badge text-master-ink-faint">{t('totalRuns')}</p>
              <p className="mt-0.5 text-size-strong font-semibold tabular-nums text-master-ink">
                {stats ? t('runsCount', { count: stats.runsTotal }) : '—'}
              </p>
            </div>
            <div className="rounded-md bg-master-canvas px-2.5 py-2">
              <p className="text-size-badge text-master-ink-faint">{t('last7d')}</p>
              <p className="mt-0.5 text-size-strong font-semibold tabular-nums text-master-ink">
                {stats ? t('runsCount', { count: stats.runs7d }) : '—'}
              </p>
            </div>
            <div className="rounded-md bg-master-canvas px-2.5 py-2">
              <p className="text-size-badge text-master-ink-faint">{t('successRate7d')}</p>
              <p className="mt-0.5 text-size-strong font-semibold tabular-nums text-master-ink">
                {stats && stats.runs7d > 0 ? `${Math.round(stats.successRate * 100)}%` : '—'}
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-size-caption font-medium text-master-ink-muted">
              <Activity className="h-3.5 w-3.5" aria-hidden />
              {t('recent')}
            </span>
            <TapTarget
              type="button"
              onClick={() => void load()}
              className="rounded-md px-1 py-0.5 text-size-caption text-master-ink-subtle underline underline-offset-2 transition hover:text-master-ink"
            >
              {t('refresh')}
            </TapTarget>
          </div>

          {loading && !runs ? (
            <p className="mt-3 flex items-center gap-1.5 text-size-caption text-master-ink-faint">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {t('loading')}
            </p>
          ) : error ? (
            <p className="mt-3 text-size-caption text-master-ink-faint">
              {t('loadError', { reason: error })}
              <TapTarget
                type="button"
                onClick={() => void load()}
                className="ml-1 rounded-md px-1 py-0.5 underline underline-offset-2 transition hover:text-master-ink"
              >
                {t('retry')}
              </TapTarget>
            </p>
          ) : !definitionId ? (
            <p className="mt-3 text-size-caption leading-6 text-master-ink-faint">
              {item.source === 'subagent-role'
? t('roleNoRuns')
                : t('notLinked')}
            </p>
          ) : runs && runs.length === 0 ? (
            <p className="mt-3 text-size-caption leading-6 text-master-ink-faint">
              {t('neverRan')}
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {(runs ?? []).map((run) => {
                const meta = STATUS_KEYS[run.status] ?? {
                  key: '',
                  tone: 'text-master-ink-subtle',
                }
                return (
                  <li
                    key={run.id}
                    data-testid={`brief-run-${run.id}`}
                    className="rounded-md border border-stroke-default bg-master-canvas px-2.5 py-2"
                  >
                    <div className="flex items-center gap-2 text-size-caption">
                      <span className={`shrink-0 font-medium ${meta.tone}`}>{meta.key ? t(meta.key) : run.status}</span>
                      <span className="shrink-0 text-master-ink-faint">
                        {whenText(run.startedAt ?? run.createdAt, locale)}
                      </span>
                      {durationText(run, t) ? (
                        <span className="shrink-0 text-master-ink-faint">{durationText(run, t)}</span>
                      ) : null}
                      {(run.artifactCount ?? 0) > 0 ? (
                        <span className="shrink-0 text-master-ink-faint">
                          {t('artifactCount', { count: run.artifactCount ?? 0 })}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-size-caption leading-5 text-master-ink-muted">
                      {run.goal || t('noGoal')}
                    </p>
                    <MasterRunErrorNotice message={run.errorMessage} lines={2} className="mt-1" />
                    {isFailureRun(run.status) ? (
                      <TapTarget
                        type="button"
                        onClick={() => reviewFailure(run)}
                        aria-label={t('whyFailedAria', { name: label.title })}
                        className="mt-1 inline-flex items-center gap-0.5 rounded-md px-1 py-0.5 text-size-caption text-master-gold transition hover:underline"
                      >
                        {t('whyFailed')}
                        <ArrowRight className="h-3 w-3" aria-hidden />
                      </TapTarget>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <footer className="flex shrink-0 flex-wrap items-center gap-2 border-t border-stroke-subtle px-4 py-3">
          {canDispatch ? (
            <MasterDispatchButton
              agentName={label.title}
              tone="inkSolid"
              label={t('dispatch')}
              onSubmitted={onClose}
            />
          ) : item.source === 'subagent-role' ? (
            <span className="text-size-caption leading-5 text-master-ink-faint">
              {t('roleCantDispatch')}
            </span>
          ) : (
            <span className="text-size-caption leading-5 text-master-ink-faint">
              {t('linkFirst')}
            </span>
          )}
          {reg ? (
            <MasterButton
              onClick={() => {
                ctx.setChatTarget(reg)
                // 履历抽屉是盖在清单上的模态，点「对话」打开单聊抽屉后要自己先退场，
                // 否则它会继续压在最上面，用户看不到刚打开的对话。
                onClose()
              }}
              disabled={reg.status !== 'active'}
            >
              <MessageCircle className="h-3.5 w-3.5" />
              {t('chat')}
            </MasterButton>
          ) : null}
          <Link
            href="/master?view=tasks"
            className="rounded-md px-1 py-0.5 text-size-caption text-master-ink-subtle underline underline-offset-2 transition hover:text-master-ink"
          >
            {t('openTasks')}
          </Link>
        </footer>
      </section>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
