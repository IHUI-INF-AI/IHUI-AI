// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管派单方案卡（2026-12-09 立）。
 *
 * 派单前先预演：用户看到的不是 single / hierarchical 这种黑话，而是
 * 「几个人、各自干什么、大概跑几次」。确认后把方案原话送回总管再真派。
 * 方案只来自 `agent_ops` 的 planOnly 回执，不从正文里猜。
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Check, Copy, Layers, Sparkles, Users } from 'lucide-react'

import { cn } from '@/lib/utils'
import { TapTarget, Button } from '@ihui/ui-react'

export interface DispatchPlanParticipant {
  id: string
  name: string
  displayName: string
  role: string
  tools: string[]
}

export interface DispatchPlanStep {
  index: number
  name: string
  displayName: string
  goal: string
}

export interface DispatchPlan {
  mode: string
  modeLabel: string
  goal: string
  participants: DispatchPlanParticipant[]
  lead?: DispatchPlanParticipant
  steps?: DispatchPlanStep[]
  estimatedRuns: number
  notes: string[]
}

/** 用户点「按这个方案执行」时广播的事件名；由总管对话面板接收后发回总管。 */
export const CONFIRM_PLAN_EVENT = 'master:confirm-plan'

/**
 * 从 `agent_ops` 回执里提取预演方案。
 * 兼容两层形状：工具回执 `{data:{planOnly,plan}}` 与直接 `{planOnly,plan}`。
 */
export function extractDispatchPlan(result: unknown): DispatchPlan | null {
  if (!result || typeof result !== 'object') return null
  const root = result as { data?: unknown; plan?: unknown; planOnly?: unknown }
  const data = (root.data && typeof root.data === 'object' ? root.data : root) as {
    planOnly?: unknown
    plan?: unknown
  }
  if (!data.planOnly || !data.plan || typeof data.plan !== 'object') return null
  const plan = data.plan as Partial<DispatchPlan>
  if (!plan.mode || !Array.isArray(plan.participants)) return null
  return {
    mode: plan.mode,
    modeLabel: plan.modeLabel || plan.mode,
    goal: plan.goal || '',
    participants: plan.participants,
    ...(plan.lead ? { lead: plan.lead } : {}),
    ...(Array.isArray(plan.steps) ? { steps: plan.steps } : {}),
    estimatedRuns: typeof plan.estimatedRuns === 'number' ? plan.estimatedRuns : 1,
    notes: Array.isArray(plan.notes) ? plan.notes : [],
  }
}

/** 确认语：只带人能看懂的信息，不带 definitionId 这类内部标识。 */
export function buildPlanConfirmText(
  plan: DispatchPlan,
  translate: (key: string, values?: Record<string, string | number>) => string,
): string {
  const people = plan.participants.map((item) => item.displayName || item.name).join('、')
  const steps = (plan.steps ?? [])
    .map((step) =>
      translate('confirmStepLine', {
        index: step.index,
        name: step.displayName || step.name,
        goal: step.goal,
      }),
    )
    .join('；')
  return [
    translate('confirmLead', { mode: plan.modeLabel }),
    translate('confirmGoal', { goal: plan.goal }),
    translate('confirmPeople', { people }),
    ...(steps ? [translate('confirmSteps', { steps })] : []),
  ].join('\n')
}

export function MasterDispatchPlanCard({ plan }: { plan: DispatchPlan }) {
  const t = useTranslations('masterDispatch')
  const [copied, setCopied] = React.useState(false)
  const confirmText = React.useMemo(() => buildPlanConfirmText(plan, t), [plan, t])

  const confirm = React.useCallback(() => {
    if (typeof window === 'undefined') return
    window.dispatchEvent(new CustomEvent(CONFIRM_PLAN_EVENT, { detail: { plan } }))
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }, [plan])

  return (
    <div
      className="rounded-xl bg-master-surface p-3 text-master-ink"
      data-testid="master-dispatch-plan"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 section-title-sm">
          <Layers className="h-4 w-4 text-master-gold" aria-hidden />
          {t('planTitle')}
        </span>
        <span className="rounded-md bg-master-soft px-2 py-0.5 text-label font-medium text-master-ink-muted">
          {plan.modeLabel}
        </span>
        <span className="font-[weight:inherit] ml-auto inline-flex items-center gap-1 text-label text-master-ink-subtle">
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          {t('estimatedRuns', { count: plan.estimatedRuns })}
        </span>
      </div>

      {plan.goal ? (
        <p className="font-[weight:inherit] mt-2 text-body leading-6 text-master-ink">
          {plan.goal}
        </p>
      ) : null}

      {plan.lead ? (
        <p className="font-[weight:inherit] mt-2 text-label text-master-ink-muted">
          {t('leadLine', {
            name: plan.lead.displayName || plan.lead.name,
            role: plan.lead.role || t('roleUnlabeled'),
          })}
        </p>
      ) : null}

      <div className="mt-2 flex flex-wrap gap-1.5">
        {plan.participants.map((item) => (
          <span
            key={`${item.id}-${item.name}`}
            className="font-[weight:inherit] inline-flex items-center gap-1 rounded-md bg-master-soft px-2 py-1 text-label text-master-ink"
          >
            <Users className="h-3 w-3 text-master-ink-subtle" aria-hidden />
            {item.displayName || item.name}
            {item.role ? <span className="text-master-ink-subtle">· {item.role}</span> : null}
          </span>
        ))}
      </div>

      {plan.steps && plan.steps.length > 0 ? (
        <ol className="mt-2 space-y-1">
          {plan.steps.map((step) => (
            <li
              key={`${step.index}-${step.name}`}
              className="font-[weight:inherit] text-label leading-5 text-master-ink-muted"
            >
              <span className="font-medium text-master-ink">
                {step.index}. {step.displayName || step.name}
              </span>
              <span className="ml-1">{step.goal}</span>
            </li>
          ))}
        </ol>
      ) : null}

      {plan.notes.length > 0 ? (
        <p className="font-[weight:inherit] mt-2 text-label leading-5 text-master-ink-subtle">
          {plan.notes[0]}
        </p>
      ) : null}

      <div className="mt-3 flex items-center gap-2">
        <Button
          variant="bare"
          size="sm"
          type="button"
          onClick={confirm}
          className={cn(
            '',
            'inline-flex items-center gap-1 rounded-md px-3 text-body font-medium',
            copied
              ? 'bg-master-green-soft text-master-green'
              : 'bg-master-gold-soft text-master-gold hover:bg-master-gold-soft/80',
          )}
        >
          {copied ? <Check className="h-4 w-4" aria-hidden /> : null}
          {copied ? t('confirmDone') : t('confirmRun')}
        </Button>
        <TapTarget
          type="button"
          onClick={() => {
            if (typeof navigator === 'undefined' || !navigator.clipboard) return
            void navigator.clipboard.writeText(confirmText).then(() => {
              setCopied(true)
              window.setTimeout(() => setCopied(false), 1600)
            })
          }}
          className="font-[weight:inherit] inline-flex h-8 items-center gap-1 rounded-md px-2 text-label text-master-ink-muted hover:text-master-ink"
        >
          <Copy className="h-3.5 w-3.5" aria-hidden />
          {t('copyConfirm')}
        </TapTarget>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
