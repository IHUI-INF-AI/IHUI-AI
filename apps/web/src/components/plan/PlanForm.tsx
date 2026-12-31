// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronUp, ChevronDown } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useTranslations } from 'next-intl'
import { Plus } from 'lucide-react'
import { Button, Input, Label, Textarea, NativeSelect } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import type { PlanStepStatus, PlanPriority } from '@ihui/shared/plan/index'
import {
  PLAN_STEP_STATUS_OPTIONS,
  PLAN_PRIORITY_OPTIONS,
  addStepToList,
  makeStepListHandlers,
  updateStepInList,
} from '@ihui/shared/plan/index'

const textareaClass =
  'flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-sm shadow-elevation-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus disabled:cursor-not-allowed disabled:opacity-50'

interface StepDraft {
  title: string
  description: string
  status: PlanStepStatus
  priority: PlanPriority
  estimatedMinutes?: number
}

export interface PlanFormValues {
  title: string
  goal: string
  scope: string
  constraints: string
  tags: string[]
  steps: StepDraft[]
}

interface PlanFormProps {
  initial?: Partial<PlanFormValues>
  submitLabel?: string
  onSubmit: (values: PlanFormValues) => void
  onCancel?: () => void
}

const emptyDraft: StepDraft = {
  title: '',
  description: '',
  status: 'pending',
  priority: 'medium',
}

export function PlanForm({ initial, submitLabel, onSubmit, onCancel }: PlanFormProps) {
  const t = useTranslations('plan')
  const submitLabelText = submitLabel ?? t('form.save')
  const [title, setTitle] = React.useState(initial?.title ?? '')
  const [goal, setGoal] = React.useState(initial?.goal ?? '')
  const [scope, setScope] = React.useState(initial?.scope ?? '')
  const [constraints, setConstraints] = React.useState(initial?.constraints ?? '')
  const [tagsInput, setTagsInput] = React.useState((initial?.tags ?? []).join(', '))
  const [steps, setSteps] = React.useState<StepDraft[]>(
    initial?.steps && initial.steps.length > 0 ? initial.steps : [{ ...emptyDraft }],
  )
  const [error, setError] = React.useState<string | null>(null)

  const addStep = () => setSteps((s) => addStepToList(s, { ...emptyDraft }))
  const { moveStep, removeStep } = makeStepListHandlers(setSteps)
  const updateStep = (i: number, patch: Partial<StepDraft>) =>
    setSteps((s) => updateStepInList(s, i, patch))

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!title.trim()) {
      setError(t('form.requiredTitle'))
      return
    }
    if (!goal.trim()) {
      setError(t('form.requiredGoal'))
      return
    }
    const cleanSteps = steps
      .map((s) => ({ ...s, title: s.title.trim(), description: s.description.trim() }))
      .filter((s) => s.title.length > 0)
    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
    onSubmit({
      title: title.trim(),
      goal: goal.trim(),
      scope: scope.trim(),
      constraints: constraints.trim(),
      tags,
      steps: cleanSteps,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div className="rounded-md bg-destructive-soft px-3 py-2 text-body text-destructive">
          {error}
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="plan-title">{t('form.titleLabel')}</Label>
        <Input
          id="plan-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t('form.titlePlaceholder')}
          maxLength={128}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="plan-goal">{t('form.goalLabel')}</Label>
        <Textarea
          id="plan-goal"
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          placeholder={t('form.goalPlaceholder')}
          rows={3}
          className={textareaClass}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="plan-scope">{t('form.scopeLabel')}</Label>
        <Textarea
          id="plan-scope"
          value={scope}
          onChange={(e) => setScope(e.target.value)}
          placeholder={t('form.scopePlaceholder')}
          rows={3}
          className={textareaClass}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="plan-constraints">{t('form.constraintsLabel')}</Label>
        <Textarea
          id="plan-constraints"
          value={constraints}
          onChange={(e) => setConstraints(e.target.value)}
          placeholder={t('form.constraintsPlaceholder')}
          rows={2}
          className={textareaClass}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="plan-tags">{t('form.tagsLabel')}</Label>
        <Input
          id="plan-tags"
          value={tagsInput}
          onChange={(e) => setTagsInput(e.target.value)}
          placeholder={t('form.tagsPlaceholder')}
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>{t('form.stepsLabel')}</Label>
          <Button type="button" size="sm" variant="outline" onClick={addStep}>
            <Plus className="h-3.5 w-3.5" />
            {t('form.addStep')}
          </Button>
        </div>
        <div className="space-y-2">
          {steps.map((step, i) => (
            <div key={i} className="space-y-2 rounded-lg bg-card p-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded-md bg-muted px-1.5 text-label font-medium text-muted-foreground tabular-nums">
                  {i + 1}
                </span>
                <Input
                  value={step.title}
                  onChange={(e) => updateStep(i, { title: e.target.value })}
                  placeholder={t('form.stepTitlePlaceholder')}
                  className="h-8 flex-1"
                />
                <div className="flex items-center gap-0.5">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => moveStep(i, -1)}
                    disabled={i === 0}
                    aria-label={t('form.moveUp')}
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => moveStep(i, 1)}
                    disabled={i === steps.length - 1}
                    aria-label={t('form.moveDown')}
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </Button>
                  <RowDeleteButton
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => removeStep(i)}
                    aria-label={t('form.removeStep')}
                    tone="default"
                    iconClassName="h-3.5 w-3.5"
                  />
                </div>
              </div>
              <Textarea
                value={step.description}
                onChange={(e) => updateStep(i, { description: e.target.value })}
                placeholder={t('form.stepDescPlaceholder')}
                rows={2}
                className={cn(textareaClass, 'text-label')}
              />
              <div className="flex flex-wrap items-center gap-3 text-label">
                <label className="inline-flex items-center gap-1.5">
                  <span className="text-muted-foreground">{t('form.status')}</span>
                  <NativeSelect
                    value={step.status}
                    onChange={(e) => updateStep(i, { status: e.target.value as PlanStepStatus })}
                    className="rounded-md border border-line-container bg-background px-1.5 py-0.5 text-label outline-none"
                  >
                    {PLAN_STEP_STATUS_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {t(o.labelKey)}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <span className="text-muted-foreground">{t('form.priority')}</span>
                  <NativeSelect
                    value={step.priority}
                    onChange={(e) => updateStep(i, { priority: e.target.value as PlanPriority })}
                    className="rounded-md border border-line-container bg-background px-1.5 py-0.5 text-label outline-none"
                  >
                    {PLAN_PRIORITY_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {t(o.labelKey)}
                      </option>
                    ))}
                  </NativeSelect>
                </label>
              </div>
            </div>
          ))}
          {steps.length === 0 && (
            <div className="rounded-md py-6 text-center text-body text-muted-foreground">
              {t('form.emptySteps')}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            {t('form.cancel')}
          </Button>
        )}
        <Button type="submit">{submitLabelText}</Button>
      </div>
    </form>
  )
}

export default PlanForm
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠