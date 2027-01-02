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
 * 2026-12-19 拆分：运行记录项进 MasterAgentBriefRun，请求形状与结论映射进 master-agent-brief-model。
 */
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Activity, X } from 'lucide-react'

import { Loading, TapTarget, Button } from '@ihui/ui-react'
import { agentAvatarStatus, canDispatchUnifiedAgent } from '@ihui/shared'
import { useAiPanelStore } from '@/stores/ai-panel'
import { setPendingAiPrompt } from '@/lib/ai-handoff-pending'
import { describeMasterError } from './master-error-text'
import { masterAgentSourceLabel } from './master-agent-source'
import { useMasterOverlayTrap } from './use-master-overlay-trap'
import { AgentAvatar } from './agent-avatar'
import { masterApi } from './master-api'
import type { CreatedAgentsCtx } from './created-agents-data'
import { failureBriefPrompt, whenText } from './master-failure-brief'
import { unifiedRowLabel, unifiedStatusText } from './created-agents-unified-label'
import { MasterAgentBriefRun } from './MasterAgentBriefRun'
import { MasterAgentBriefFooter } from './MasterAgentBriefFooter'
import { MasterAgentBriefStats } from './MasterAgentBriefStats'
import type { DefinitionRun } from './master-agent-brief-model'
import type { UnifiedAgentItem } from './master-types'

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
  const tStatus = useTranslations('agentStatus')
  const locale = useLocale()
  const label = unifiedRowLabel(item)
  // registry 项的 id 就是定义 id；工作台项的定义另挂在 definitionId 上。
  // 状态码统一走共享映射（2026-12-16）：工作台 published 显示「已上架」，不把英文状态码露给用户。
  const statusText = (status?: string | null) => unifiedStatusText(status, tStatus)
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
  const canDispatch = canDispatchUnifiedAgent(item)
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
      <TapTarget asChild><button
        
        
        type="button"
        aria-label={t('closeAria')}
        className="absolute inset-0 rounded-none bg-black/35"
        onClick={onClose}
      /></TapTarget>
      <section
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={t('briefAria', { name: label.title })}
        data-testid="agent-brief-drawer"
        className="relative flex h-full w-full max-w-[520px] flex-col bg-master-surface shadow-elevation-xl"
      >
        <header className="flex shrink-0 items-center gap-3 px-4 py-3">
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
              {masterAgentSourceLabel(item.source, tRow)} · {statusText(item.status)}
              {stats?.lastRunAt ? t('lastRun', { time: whenText(stats.lastRunAt, locale) }) : ''}
            </p>
          </div>
          <Button
            variant="icon-muted"
            size="icon-xs"
            type="button"
            aria-label={t('close')}
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </Button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {label.description ? (
            <p className="text-size-label leading-6 text-master-ink-muted">{label.description}</p>
          ) : null}

          <MasterAgentBriefStats stats={stats ?? null} t={t} />

          <div className="mt-4 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-size-caption font-medium text-master-ink-muted">
              <Activity className="h-3.5 w-3.5" aria-hidden />
              {t('recent')}
            </span>
            <Button variant="ghost" size="auto" padX="1" padY="0.5"
              type="button"
              onClick={() => void load()}
              className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal rounded-md .5 text-size-caption text-master-ink-subtle underline underline-offset-2 transition hover:text-master-ink"
            >
              {t('refresh')}
            </Button>
          </div>

          {loading && !runs ? (
            <p className="mt-3 flex items-center gap-1.5 text-size-caption text-master-ink-faint">
              <Loading iconOnly size="md" className="h-3.5 w-3.5" />
              {t('loading')}
            </p>
          ) : error ? (
            <p className="mt-3 text-size-caption text-master-ink-faint">
              {t('loadError', { reason: error })}
              <Button variant="ghost" size="auto" padX="1" padY="0.5"
                type="button"
                onClick={() => void load()}
                className="hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal ml-1 rounded-md .5 underline underline-offset-2 transition hover:text-master-ink"
              >
                {t('retry')}
              </Button>
            </p>
          ) : !definitionId ? (
            <p className="mt-3 text-size-caption leading-6 text-master-ink-faint">
              {item.source === 'subagent-role' ? t('roleNoRuns') : t('notLinked')}
            </p>
          ) : runs && runs.length === 0 ? (
            <p className="mt-3 text-size-caption leading-6 text-master-ink-faint">
              {t('neverRan')}
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {(runs ?? []).map((run) => (
                <MasterAgentBriefRun
                  key={run.id}
                  run={run}
                  agentName={label.title}
                  onReviewFailure={reviewFailure}
                />
              ))}
            </ul>
          )}
        </div>

        <MasterAgentBriefFooter
          canDispatch={canDispatch}
          isRole={item.source === 'subagent-role'}
          hasReg={Boolean(reg)}
          regActive={reg?.status === 'active'}
          title={label.title}
          onDispatchSubmitted={onClose}
          onChat={() => {
            if (!reg) return
            ctx.setChatTarget(reg)
            // 履历抽屉是盖在清单上的模态，点「对话」打开单聊抽屉后要自己先退场，
            // 否则它会继续压在最上面，用户看不到刚打开的对话。
            onClose()
          }}
          t={t}
        />
      </section>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
