// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { confirmDialog } from '@/components/feedback'
import { useParams, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { ArrowLeft, Pencil, Plus } from 'lucide-react'
import { Button, NativeSelect } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/date-utils'
import { usePlanStore, generateId } from '@/lib/plan-store'
import { ProgressStats } from '@/components/plan/ProgressStats'
import { StepList } from '@/components/plan/StepList'
import { PlanVersionSwitcher } from '@/components/plan/PlanVersionSwitcher'
import { PlanVersionDiff } from '@/components/plan/PlanVersionDiff'
import {
  appendVersion,
  loadPlanVersions,
  savePlanVersions,
  shouldRecordVersion,
  snapshotPlan,
  type PlanVersionSnapshot,
} from '@/lib/plan-version-history'
import { PlanForm, type PlanFormValues } from '@/components/plan/PlanForm'
import { Empty } from '@/components/common'
import type { PlanDocument, PlanStep, PlanStepStatus, PlanPriority } from '@ihui/shared/plan/index'

const PLAN_STATUS_COLOR: Record<PlanDocument['status'], string> = {
  draft: 'bg-slate-100 text-slate-700',
  active: 'bg-blue-100 text-blue-700',
  completed: 'bg-emerald-100 text-emerald-700',
  archived: 'bg-amber-100 text-amber-700',
}

const PLAN_STATUS_OPTIONS: Array<{ value: PlanDocument['status']; labelKey: string }> = [
  { value: 'draft', labelKey: 'statusDraft' },
  { value: 'active', labelKey: 'statusInProgress' },
  { value: 'completed', labelKey: 'statusCompleted' },
  { value: 'archived', labelKey: 'statusArchived' },
]

export default function PlanDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const t = useTranslations('plan')
  const tc = useTranslations('common')
  const planId = params.id

  const [mounted, setMounted] = React.useState(false)
  const [editing, setEditing] = React.useState(false)
  React.useEffect(() => {
    setMounted(true)
  }, [])

  const plan = usePlanStore((s) => s.plans.find((p) => p.id === planId) ?? null)
  const update = usePlanStore((s) => s.update)
  const remove = usePlanStore((s) => s.remove)
  const getStats = usePlanStore((s) => s.getStats)
  const addStep = usePlanStore((s) => s.addStep)
  const updateStep = usePlanStore((s) => s.updateStep)
  const removeStep = usePlanStore((s) => s.removeStep)
  const reorderSteps = usePlanStore((s) => s.reorderSteps)

  const stats = React.useMemo(() => (plan ? getStats(plan.id) : null), [plan, getStats])

  // D93 历史版本(按轮):内存 state + localStorage,不新建表,不改其他 store
  // D93 英文过渡(词表释放后换中文键 planVersion*):liveSnapshot 标签先用 'Latest' 过渡
  const [versions, setVersions] = React.useState<PlanVersionSnapshot[]>([])
  const [selectedVersion, setSelectedVersion] = React.useState<number | null>(null)
  const [diffOpen, setDiffOpen] = React.useState(false)
  const firstRecordRef = React.useRef(true)

  React.useEffect(() => {
    setVersions(loadPlanVersions(planId))
    setSelectedVersion(null)
    setDiffOpen(false)
    firstRecordRef.current = true
  }, [planId])

  // 每次 plan 结构变化记一版(首轮挂载只建基线引用,不记版 → 新计划自然呈现空态)
  React.useEffect(() => {
    if (!plan) return
    if (firstRecordRef.current) {
      firstRecordRef.current = false
      return
    }
    const last = versions.at(-1) ?? null
    if (!shouldRecordVersion(last, plan)) return
    const next = appendVersion(versions, snapshotPlan(plan, (last?.version ?? 0) + 1))
    savePlanVersions(planId, next)
    setVersions(next)
  }, [plan, planId, versions])

  const selectedSnap = React.useMemo(
    () =>
      selectedVersion === null
        ? null
        : (versions.find((v) => v.version === selectedVersion) ?? null),
    [versions, selectedVersion],
  )
  const viewingHistory = selectedSnap !== null
  const displaySteps: PlanStep[] = React.useMemo(() => {
    if (!plan) return []
    if (selectedSnap === null) return plan.steps
    return selectedSnap.steps.map((s) => ({
      id: s.id,
      title: s.title,
      description: s.description,
      status: s.status,
      priority: s.priority,
      order: s.order,
    }))
  }, [plan, selectedSnap])
  const liveSnapshot = React.useMemo(
    () => (plan ? snapshotPlan(plan, (versions.at(-1)?.version ?? 0) + 1, 'Latest') : null),
    [plan, versions],
  )

  const handleStatusChange = (stepId: string, status: PlanStepStatus) => {
    updateStep(planId, stepId, {
      status,
      completedAt: status === 'completed' ? new Date().toISOString() : undefined,
    })
  }
  const handlePriorityChange = (stepId: string, priority: PlanPriority) => {
    updateStep(planId, stepId, { priority })
  }
  const swap = (stepId: string, dir: -1 | 1) => {
    if (!plan) return
    const ids = plan.steps.map((s) => s.id)
    const idx = ids.indexOf(stepId)
    const target = idx + dir
    if (idx < 0 || target < 0 || target >= ids.length) return
    const next = [...ids]
    const a = next[target]
    const b = next[idx]
    if (a === undefined || b === undefined) return
    next[target] = b
    next[idx] = a
    reorderSteps(planId, next)
  }
  const handleAddStep = () => {
    addStep(planId, {
      title: t('stepNewTitle'),
      description: '',
      status: 'pending',
      priority: 'medium',
    })
  }
  const handleDelete = () => {
    if (!plan) return
    void confirmDialog({ title: t('deleteConfirm', { title: plan.title }) }).then((ok) => {
      if (ok) {
        remove(planId)
        router.push('/plan')
      }
    })
  }
  const handlePlanStatusChange = (status: PlanDocument['status']) => {
    update(planId, {
      status,
      completedAt: status === 'completed' ? new Date().toISOString() : undefined,
    })
  }
  const handleEditSubmit = (values: PlanFormValues) => {
    update(planId, {
      title: values.title,
      goal: values.goal,
      scope: values.scope,
      constraints: values.constraints,
      tags: values.tags,
      steps: values.steps.map((s, i) => ({
        id: generateId(),
        title: s.title,
        description: s.description,
        status: s.status,
        priority: s.priority,
        order: i,
        estimatedMinutes: s.estimatedMinutes,
      })),
    })
    setEditing(false)
  }

  if (!mounted) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="h-64 animate-pulse rounded-lg border border-line-container bg-muted-soft" />
      </div>
    )
  }

  if (!plan) {
    return (
      <div className="mx-auto w-full max-w-4xl">
        <Empty
          title={t('notFoundTitle')}
          description={t('notFoundDesc')}
          action={
            <Button asChild>
              <Link href="/plan">{t('newPage.backAria')}</Link>
            </Button>
          }
        />
      </div>
    )
  }

  if (editing) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setEditing(false)}
            aria-label={tc('back')}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <h1 className="page-title">{t('editTitle')}</h1>
        </div>
        <div className="rounded-lg bg-card p-3">
          <PlanForm
            initial={{
              title: plan.title,
              goal: plan.goal,
              scope: plan.scope,
              constraints: plan.constraints,
              tags: plan.tags ?? [],
              steps: plan.steps.map((s) => ({
                title: s.title,
                description: s.description,
                status: s.status,
                priority: s.priority,
                estimatedMinutes: s.estimatedMinutes,
              })),
            }}
            submitLabel={t('saveChanges')}
            onSubmit={handleEditSubmit}
            onCancel={() => setEditing(false)}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-4xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Button aria-label={t('copyLink')} asChild variant="ghost" size="icon">
            <Link href="/plan" aria-label={t('newPage.backAria')}>
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <h1 className="truncate page-title">{plan.title}</h1>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            <Pencil className="h-3.5 w-3.5" />
            {tc('edit')}
          </Button>
          <RowDeleteButton
            variant="outline"
            size="sm"
            className="text-muted-foreground hover:text-destructive"
            onClick={handleDelete}
            tone="default"
            iconClassName="h-3.5 w-3.5"
          >
            {tc('delete')}
          </RowDeleteButton>
        </div>
      </div>

      <div className="space-y-4 rounded-lg bg-card p-3">
        <div className="flex flex-wrap items-center gap-3">
          <NativeSelect
            value={plan.status}
            onChange={(e) => handlePlanStatusChange(e.target.value as PlanDocument['status'])}
            className={cn(
              'h-7 cursor-pointer rounded-md border-0 px-2.5 text-label font-medium outline-none',
              PLAN_STATUS_COLOR[plan.status],
            )}
            aria-label={t('planStatusAria')}
          >
            {PLAN_STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {t(o.labelKey)}
              </option>
            ))}
          </NativeSelect>
          <span className="text-label text-muted-foreground">
            {t('createdUpdated', {
              created: formatDate(plan.createdAt),
              updated: formatDate(plan.updatedAt),
            })}
          </span>
        </div>

        <div className="space-y-3">
          <Field label={t('fieldGoal')} content={plan.goal} />
          {plan.scope && <Field label={t('form.scopeLabel')} content={plan.scope} />}
          {plan.constraints && (
            <Field label={t('form.constraintsLabel')} content={plan.constraints} />
          )}
          {plan.tags && plan.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-label font-medium text-muted-foreground">{t('fieldTags')}</span>
              {plan.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-muted px-1.5 py-0.5 text-label text-muted-foreground"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {stats && <ProgressStats stats={stats} />}
      </div>

      <div className="space-y-3">
        <PlanVersionSwitcher
          versions={versions}
          selectedVersion={selectedVersion}
          onSelect={setSelectedVersion}
          onOpenDiff={() => setDiffOpen(true)}
        />
        {diffOpen && liveSnapshot !== null && (
          <PlanVersionDiff
            versions={versions}
            liveSnapshot={liveSnapshot}
            initialFrom={selectedVersion ?? versions.at(-1)?.version ?? null}
            initialTo={null}
            onClose={() => setDiffOpen(false)}
          />
        )}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="section-title">Steps ({displaySteps.length})</h2>
          {!viewingHistory && (
            <Button size="sm" variant="outline" onClick={handleAddStep}>
              <Plus className="h-3.5 w-3.5" />
              <span>Add step</span>
            </Button>
          )}
        </div>
        <StepList
          steps={viewingHistory ? displaySteps : plan.steps}
          onStatusChange={viewingHistory ? () => noop() : handleStatusChange}
          onPriorityChange={viewingHistory ? () => noop() : handlePriorityChange}
          onMoveUp={viewingHistory ? () => noop() : (id) => swap(id, -1)}
          onMoveDown={viewingHistory ? () => noop() : (id) => swap(id, 1)}
          onRemove={viewingHistory ? () => noop() : (id) => removeStep(planId, id)}
          onReorder={viewingHistory ? () => noop() : (ids) => reorderSteps(planId, ids)}
          draggable={!viewingHistory}
        />
      </div>
    </div>
  )
}

/** 历史版本只读态:步骤写操作统一忽略(避免误改实时 plan) */
function noop(): void {
  return undefined
}

function Field({ label, content }: { label: string; content: string }) {
  return (
    <div className="space-y-1">
      <span className="text-label font-medium text-muted-foreground">{label}</span>
      <p className="whitespace-pre-wrap text-body">{content}</p>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
