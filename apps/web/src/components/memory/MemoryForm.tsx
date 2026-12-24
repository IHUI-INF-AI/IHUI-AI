// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useId, useState, type FormEvent } from 'react'
import { useTranslations } from 'next-intl'
import { Button, Input, Textarea, NativeSelect } from '@ihui/ui-react'
import { Loader2 } from 'lucide-react'
import { MEMORY_SCOPE_OPTIONS, MEMORY_TYPE_OPTIONS } from '@/lib/memory-api'
import type { MemoryCreateInput } from '@/lib/memory-api'
import type { MemoryScope, MemoryEntryType } from '@ihui/types'
import { cn } from '@/lib/utils'

interface MemoryFormProps {
  initial?: Partial<MemoryCreateInput>
  onSubmit: (input: MemoryCreateInput) => Promise<void>
  submitLabel?: string
}

const fieldCls =
  'flex h-9 w-full rounded-md border border-line-container bg-transparent px-3 py-1 text-sm shadow-elevation-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus'

const textareaCls =
  'flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-sm shadow-elevation-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus resize-y min-h-[100px]'

const labelCls = 'text-xs font-medium text-muted-foreground'

export function MemoryForm({ initial, onSubmit, submitLabel }: MemoryFormProps) {
  const t = useTranslations('memory')
  const submitLabelText = submitLabel ?? t('form.save')
  const scopeLabel: Record<MemoryScope, string> = {
    global: t('scope.global'),
    user: t('scope.user'),
    session: t('scope.session'),
    project: t('scope.project'),
  }
  const scopeDesc: Record<MemoryScope, string> = {
    global: t('scopeDesc.global'),
    user: t('scopeDesc.user'),
    session: t('scopeDesc.session'),
    project: t('scopeDesc.project'),
  }
  const typeLabel: Record<MemoryEntryType, string> = {
    convention: t('type.convention'),
    decision: t('type.decision'),
    fact: t('type.fact'),
    feedback: t('type.feedback'),
    preference: t('type.preference'),
    skill_ref: t('type.skill_ref'),
  }
  const fid = useId()
  const [scope, setScope] = useState<MemoryScope>(initial?.scope ?? 'session')
  const [type, setType] = useState<MemoryEntryType>(initial?.type ?? 'fact')
  const [category, setCategory] = useState(initial?.category ?? '')
  const [text, setText] = useState(initial?.text ?? '')
  const [sessionId, setSessionId] = useState(initial?.sessionId ?? '')
  const [projectKey, setProjectKey] = useState(initial?.projectKey ?? '')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!text.trim()) {
      setError(t('form.requiredText'))
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await onSubmit({
        scope,
        type,
        category: category.trim() || t('form.uncategorized'),
        text: text.trim(),
        source: 'web',
        sessionId: sessionId.trim() || undefined,
        projectKey: projectKey.trim() || undefined,
      })
    } catch (err) {
      setError(toFriendlyOr(err, t('form.saveFailed')))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor={`${fid}-scope`} className={labelCls}>
            {t('form.scope')}
          </label>
          <NativeSelect
            id={`${fid}-scope`}
            value={scope}
            onChange={(e) => setScope(e.target.value as MemoryScope)}
            className={fieldCls}
          >
            {MEMORY_SCOPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {scopeLabel[o.value]} · {scopeDesc[o.value]}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`${fid}-type`} className={labelCls}>
            {t('form.type')}
          </label>
          <NativeSelect
            id={`${fid}-type`}
            value={type}
            onChange={(e) => setType(e.target.value as MemoryEntryType)}
            className={fieldCls}
          >
            {MEMORY_TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {typeLabel[o.value]}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`${fid}-category`} className={labelCls}>
          {t('form.category')}
        </label>
        <Input
          id={`${fid}-category`}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder={t('form.categoryPlaceholder')}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`${fid}-text`} className={cn(labelCls, 'flex items-center gap-1')}>
          {t('form.textLabel')} <span className="text-destructive">*</span>
        </label>
        <Textarea
          id={`${fid}-text`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('form.textPlaceholder')}
          rows={5}
          className={textareaCls}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor={`${fid}-session`} className={labelCls}>
            {t('form.sessionLabel')}
          </label>
          <Input
            id={`${fid}-session`}
            value={sessionId}
            onChange={(e) => setSessionId(e.target.value)}
            placeholder={t('form.sessionPlaceholder')}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`${fid}-project`} className={labelCls}>
            {t('form.projectLabel')}
          </label>
          <Input
            id={`${fid}-project`}
            value={projectKey}
            onChange={(e) => setProjectKey(e.target.value)}
            placeholder={t('form.projectPlaceholder')}
          />
        </div>
      </div>

      {error && <p className="text-label text-destructive">{error}</p>}

      <div className="flex justify-end">
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitLabelText}
        </Button>
      </div>
    </form>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠