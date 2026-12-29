// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ExternalLink } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { CATEGORY_ICON, SkillIcon } from './skill-library-meta'
import { useTranslations } from 'next-intl'
import { Pencil, Plus, X } from 'lucide-react'
import { Button, CloseButton, TapTarget, Textarea, NativeSelect, Input } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import {
  getLabelKey,
  getPlaceholderKey,
  getMaxLen,
  isLongText,
  parseVariables,
} from '@/lib/ai-skill-variables'
import {
  type ChatSkill,
  type ChatSkillCategory,
  type ChatSkillInput,
  type ChatSkillScenario,
} from '@ihui/api-client/endpoints/chat-skills'
import {
  type AiSkillMeta,
  type AiSkillInvokeResponse,
  invokeAiSkill,
} from '@ihui/api-client/endpoints/ai-skills'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface CustomSkillItemProps {
  skill: ChatSkill
  onPick: () => void
  onEdit: () => void
  onDelete: () => void
  onToggleEnabled: (enabled: boolean) => void
  scenarioLabel: string
}

export function CustomSkillItem({
  skill,
  onPick,
  onEdit,
  onDelete,
  onToggleEnabled,
  scenarioLabel,
}: CustomSkillItemProps) {
  const t = useTranslations('chat.skillLibrary')
  const Icon = CATEGORY_ICON[skill.category] ?? SkillIcon
  return (
    <div
      className={cn(
        'group flex w-full items-start gap-2 ui-control rounded-md px-2 py-2 transition-colors',
        skill.enabled ? 'hover:bg-accent' : 'opacity-60',
      )}
    >
      <TapTarget
        type="button"
        onClick={onPick}
        disabled={!skill.enabled}
        className="flex flex-1 items-start gap-2 text-left disabled:cursor-not-allowed"
      >
        <Icon className="mt-[calc(var(--spacing-2xs)_-_1px)] h-4 w-4 shrink-0 text-primary" />
        <div className="flex-1 min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5">
            <span className="min-w-0 truncate text-label font-medium">{skill.name}</span>
            <span className="rounded-md bg-muted px-1 text-size-badge text-muted-foreground">
              {scenarioLabel}
            </span>
            {!skill.enabled && (
              <span className="rounded-md bg-muted px-1 text-size-badge text-muted-foreground">
                {t('disabled')}
              </span>
            )}
          </div>
          <div className="line-clamp-2 text-size-caption text-muted-foreground">
            {skill.prompt || t('noContent')}
          </div>
        </div>
      </TapTarget>
      <div className="flex shrink-0 items-center gap-0.5">
        <Button
          variant="bare"
          size="icon-3xs"
          type="button"
          onClick={() => onToggleEnabled(!skill.enabled)}
          aria-label={skill.enabled ? t('disable') : t('enable')}
          className="flex items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {skill.enabled ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
        </Button>
        <Button
          variant="bare"
          size="icon-3xs"
          type="button"
          onClick={onEdit}
          aria-label={t('edit')}
          className="flex items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Pencil className="h-3 w-3" />
        </Button>
        <RowDeleteButton
          variant="bare"
          size="icon-3xs"
          tone="default"
          type="button"
          onClick={onDelete}
          aria-label={t('delete')}
          className="text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
          iconClassName={null}
        />
      </div>
    </div>
  )
}

interface SkillEditDialogProps {
  skill: ChatSkill | null
  onCancel: () => void
  onSave: (input: ChatSkillInput) => Promise<void>
}

export function SkillEditDialog({ skill, onCancel, onSave }: SkillEditDialogProps) {
  const t = useTranslations('chat.skillLibrary')
  const [name, setName] = React.useState(skill?.name ?? '')
  const [category, setCategory] = React.useState<ChatSkillCategory>(skill?.category ?? 'custom')
  const [scenario, setScenario] = React.useState<ChatSkillScenario>(skill?.scenario ?? 'custom')
  const [prompt, setPrompt] = React.useState(skill?.prompt ?? '')
  const [saving, setSaving] = React.useState(false)

  const handleSave = async () => {
    if (!name.trim() || !prompt.trim()) return
    setSaving(true)
    try {
      await onSave({
        name: name.trim(),
        category,
        scenario,
        prompt: prompt.trim(),
        enabled: skill?.enabled ?? true,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-2 rounded-xl bg-card p-2">
      <div className="flex items-center justify-between">
        <span className="text-size-caption font-medium text-foreground">
          {skill ? t('editTitle') : t('createTitle')}
        </span>
        <Button
          variant="bare"
          size="icon-3xs"
          type="button"
          onClick={onCancel}
          aria-label={t('cancel')}
          className="flex text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-3 w-3" />
        </Button>
      </div>
      <Input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value.slice(0, 128))}
        placeholder={t('namePlaceholder')}
        aria-label={t('namePlaceholder')}
        maxLength={128}
        className="w-full rounded-md border border-line-container bg-background px-2 py-1 text-label outline-none focus:border-line-focus h-auto"
      />
      <div className="flex gap-1">
        <NativeSelect
          value={category}
          onChange={(e) => setCategory(e.target.value as ChatSkillCategory)}
          aria-label={t('category')}
          className="flex-1 rounded-md border border-line-container bg-background px-2 py-1 text-label outline-none"
        >
          <option value="custom">{t('tabCustom')}</option>
          <option value="template">{t('tabTemplate')}</option>
          <option value="slash">{t('tabSlash')}</option>
          <option value="self-media">{t('tabSelfMedia')}</option>
          <option value="extension">{t('tabExtension')}</option>
          <option value="mcp">MCP</option>
        </NativeSelect>
        <NativeSelect
          value={scenario}
          onChange={(e) => setScenario(e.target.value as ChatSkillScenario)}
          aria-label={t('scenario')}
          className="flex-1 rounded-md border border-line-container bg-background px-2 py-1 text-label outline-none"
        >
          <option value="custom">{t('scenarioCustom')}</option>
          <option value="writing">{t('scenarioWriting')}</option>
          <option value="coding">{t('scenarioCoding')}</option>
          <option value="media">{t('scenarioMedia')}</option>
          <option value="tool">{t('scenarioTool')}</option>
        </NativeSelect>
      </div>
      <Textarea
        value={prompt}
        onChange={(e) => setPrompt(e.target.value.slice(0, 10000))}
        placeholder={t('promptPlaceholder')}
        aria-label={t('promptPlaceholder')}
        maxLength={10000}
        rows={4}
        className="thin-scroll w-full resize-none rounded-md border border-line-container bg-background px-2 py-1 text-label leading-snug outline-none focus:border-line-focus"
      />
      <div className="flex items-center justify-end gap-1">
        <TapTarget
          type="button"
          onClick={onCancel}
          className="rounded-md px-2 py-1 text-size-caption text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          {t('cancel')}
        </TapTarget>
        <Button
          type="button"
          onClick={handleSave}
          disabled={saving || !name.trim() || !prompt.trim()}
          className={cn(
            'rounded-md px-2 py-1 text-size-caption transition-colors',
            saving || !name.trim() || !prompt.trim()
              ? 'cursor-not-allowed bg-muted text-muted-foreground/50'
              : 'bg-cta text-cta-foreground hover:bg-cta/90',
          )}
        >
          {saving ? t('saving') : t('save')}
        </Button>
      </div>
    </div>
  )
}

// ===== 2026-07-23 新增:AI Skills TOP 19 个列表项 + 调用流程 =====

interface AiSkillItemProps {
  skill: AiSkillMeta
  onPick: () => void
}

export function AiSkillItem({ skill, onPick }: AiSkillItemProps) {
  const t = useTranslations('chat.skillLibrary')
  const tp = useTranslations('aiSkillsPage')
  const categoryLabel =
    skill.category === 'ai-top'
      ? tp('categoryAiTop')
      : skill.category === 'code'
        ? tp('categoryCode')
        : tp('categoryMedia')
  return (
    <TapTarget
      type="button"
      onClick={onPick}
      className={cn(
        'flex w-full items-start gap-2 rounded-md px-2 py-2 text-left transition-colors',
        'hover:bg-accent hover:text-accent-foreground',
      )}
    >
      <div className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-md bg-cta/10 text-size-badge font-bold text-primary">
        AI
      </div>
      <div className="flex-1 min-w-0 space-y-0.5">
        <div className="flex items-center gap-1.5">
          <span className="min-w-0 truncate text-label font-medium">{skill.name}</span>
          <span className="rounded-md bg-muted px-1 text-size-badge text-muted-foreground">
            {categoryLabel}
          </span>
          <span
            className={cn(
              'rounded-md px-1 text-size-badge',
              skill.available
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : 'bg-muted text-muted-foreground',
            )}
          >
            {skill.available ? t('statusAvailable') : t('statusComingSoon')}
          </span>
        </div>
        <div className="line-clamp-2 text-size-caption text-muted-foreground">
          {skill.description}
        </div>
        {skill.tags.length > 0 && (
          <div className="line-clamp-1 text-size-badge text-muted-foreground/70">
            {skill.tags.slice(0, 3).join(' · ')}
          </div>
        )}
      </div>
    </TapTarget>
  )
}

interface AiSkillInvokeDialogProps {
  skill: AiSkillMeta
  error: string | null
  onCancel: () => void
  onSuccess: (result: AiSkillInvokeResponse) => void
  onError: (err: string) => void
}

/** AI Skill 输入参数对话框。
 *  - 真集成 skill: 根据 skill.promptTemplate 解析 {key} 变量,动态渲染对应输入框(支持全部 19 个 skill 的 15 个变量)
 *  - 占位 skill: 显示 skill 介绍 + GitHub 链接 + 关闭按钮
 */
export function AiSkillInvokeDialog({
  skill,
  error,
  onCancel,
  onSuccess,
  onError,
}: AiSkillInvokeDialogProps) {
  const t = useTranslations('chat.skillLibrary')
  const td = useTranslations('aiSkillDetail')
  const [running, setRunning] = React.useState(false)
  // 动态变量态(键为变量名,值为用户输入)
  const [variables, setVariables] = React.useState<Record<string, string>>({})
  // 字段级验证:记录缺失的字段名(2026-08-08 深化)
  const [missingFields, setMissingFields] = React.useState<Set<string>>(new Set())

  // 切换 skill 时重置变量态
  React.useEffect(() => {
    setVariables({})
    setMissingFields(new Set())
  }, [skill.id])

  // 占位 skill:显示引导 + GitHub 链接
  if (!skill.available) {
    return (
      <div className="space-y-2 rounded-xl bg-card p-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="text-size-caption font-medium text-foreground">{skill.name}</span>
            <span className="rounded-md bg-muted px-1 text-size-badge text-muted-foreground">
              {t('statusComingSoon')}
            </span>
          </div>
          <CloseButton aria-label={t('invokeClose')} onClick={onCancel} />
        </div>
        <div className="text-size-caption text-muted-foreground">{skill.description}</div>
        <div className="rounded-md bg-muted/50 px-2 py-1.5 text-size-caption text-muted-foreground">
          {t('comingSoonHint')}
        </div>
        {skill.sourceUrl && (
          <a
            href={skill.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md bg-cta px-2 py-1 text-size-caption text-cta-foreground transition-colors hover:bg-cta/90"
          >
            <ExternalLink className="h-3 w-3" />
            {t('openGitHub')}
          </a>
        )}
      </div>
    )
  }

  // 解析 promptTemplate 得到需要渲染的变量列表
  const renderVars = parseVariables(skill.promptTemplate)
  const fallbackVars = renderVars.length > 0 ? renderVars : ['content']

  // 真集成 skill:动态渲染参数输入
  const handleSubmit = async () => {
    if (running) return
    // 字段级校验:标记所有缺失字段(2026-08-08 深化)
    const newMissing = new Set<string>()
    for (const k of fallbackVars) {
      if (!variables[k]?.trim()) {
        newMissing.add(k)
      }
    }
    if (newMissing.size > 0) {
      setMissingFields(newMissing)
      onError(t('invokeMissingVariable'))
      return
    }
    setMissingFields(new Set())
    setRunning(true)
    try {
      const res = await invokeAiSkill(skill.id, { variables })
      if (res.success && res.data) {
        if (res.data.ok) {
          onSuccess(res.data)
        } else {
          onError(res.data.error || res.data.guidance || t('invokeError'))
        }
      } else {
        onError(t('invokeError'))
      }
    } catch {
      onError(t('invokeError'))
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="space-y-2 rounded-xl bg-card p-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-size-caption font-medium text-foreground">{skill.name}</span>
          <span className="rounded-md bg-emerald-500/10 px-1 text-size-badge text-emerald-600 dark:text-emerald-400">
            {t('statusAvailable')}
          </span>
        </div>
        <CloseButton aria-label={t('invokeClose')} onClick={onCancel} />
      </div>
      <div className="text-size-caption text-muted-foreground">{skill.description}</div>
      {/* 动态渲染变量输入字段(基于 promptTemplate 解析的 {key}) */}
      {fallbackVars.map((key) => {
        const long = isLongText(key)
        const maxLen = getMaxLen(key)
        const labelKey = getLabelKey(key) as 'inputContent'
        const placeholderKey = getPlaceholderKey(key) as 'placeholderContent'
        const isMissing = missingFields.has(key)
        const val = variables[key] ?? ''
        return (
          <div key={key} className="space-y-1">
            <label
              htmlFor={`inv-var-${key}`}
              className={cn(
                'text-size-badge font-medium',
                isMissing ? 'text-destructive' : 'text-foreground',
              )}
            >
              {td(labelKey)}
              {isMissing && (
                <span className="ml-1 text-size-badge text-destructive">
                  *{t('invokeRequired')}
                </span>
              )}
            </label>
            {long ? (
              <Textarea
                id={`inv-var-${key}`}
                value={val}
                onChange={(e) => {
                  setVariables((prev) => ({
                    ...prev,
                    [key]: e.target.value.slice(0, maxLen),
                  }))
                  if (isMissing && e.target.value.trim()) {
                    setMissingFields((prev) => {
                      const next = new Set(prev)
                      next.delete(key)
                      return next
                    })
                  }
                }}
                placeholder={td(placeholderKey)}
                aria-label={td(labelKey)}
                maxLength={maxLen}
                rows={key === 'content' || key === 'text' ? 3 : 2}
                className={cn(
                  'thin-scroll w-full resize-none rounded-md border bg-background px-2 py-1 text-label leading-snug outline-none placeholder:text-muted-foreground/60 focus:border-line-focus focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
                  isMissing
                          ? ''
                          : 'border-line-container focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
                )}
              />
            ) : (
              <Input
                id={`inv-var-${key}`}
                type="text"
                value={val}
                onChange={(e) => {
                  setVariables((prev) => ({
                    ...prev,
                    [key]: e.target.value,
                  }))
                  if (isMissing && e.target.value.trim()) {
                    setMissingFields((prev) => {
                      const next = new Set(prev)
                      next.delete(key)
                      return next
                    })
                  }
                }}
                placeholder={td(placeholderKey)}
                aria-label={td(labelKey)}
                className={`${cn(
                  'w-full rounded-md border bg-background px-2 py-1 text-label outline-none placeholder:text-muted-foreground/60 focus:border-line-focus',
                  isMissing
                          ? ''
                          : 'border-line-container focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
                )} h-auto`}
              />
            )}
          </div>
        )
      })}
      {error && (
        <div className="rounded-md bg-destructive/10 px-2 py-1 text-size-caption text-destructive">
          {error}
        </div>
      )}
      <div className="flex items-center justify-end gap-1">
        <TapTarget
          type="button"
          onClick={onCancel}
          className="rounded-md px-2 py-1 text-size-caption text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          {t('invokeBackToList')}
        </TapTarget>
        <Button
          type="button"
          onClick={handleSubmit}
          disabled={running}
          className={cn(
            'rounded-md px-2 py-1 text-size-caption transition-colors',
            running
              ? 'cursor-not-allowed bg-muted text-muted-foreground/50'
              : 'bg-cta text-cta-foreground hover:bg-cta/90',
          )}
        >
          {running ? t('invokeRunning') : t('invokeButton')}
        </Button>
      </div>
    </div>
  )
}

interface AiSkillResultDialogProps {
  result: AiSkillInvokeResponse
  onClose: () => void
  onFillInput: (text: string) => void
  onSendToChat?: (content: string) => void
}

/** AI Skill 调用结果展示(支持 text/html/json 三种 contentType) */
export function AiSkillResultDialog({
  result,
  onClose,
  onFillInput,
  onSendToChat,
}: AiSkillResultDialogProps) {
  const t = useTranslations('chat.skillLibrary')
  return (
    <div className="space-y-2 rounded-xl bg-card p-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-size-caption font-medium text-foreground">
            {t('invokeResult')} · {result.skillId}
          </span>
          {result.model && (
            <span className="rounded-md bg-muted px-1 text-size-badge text-muted-foreground">
              {result.model}
            </span>
          )}
          <span className="rounded-md bg-muted px-1 text-size-badge text-muted-foreground">
            {result.duration_ms}ms
          </span>
        </div>
        <CloseButton aria-label={t('invokeClose')} onClick={onClose} />
      </div>
      {result.contentType === 'html' ? (
        <iframe
          srcDoc={result.content}
          title={result.skillId}
          sandbox=""
          className="thin-scroll h-[180px] w-full rounded-md bg-background"
        />
      ) : result.contentType === 'json' ? (
        <pre className="thin-scroll max-h-[180px] overflow-auto rounded-md bg-muted/50 p-2 text-size-badge leading-snug">
          {(() => {
            try {
              return JSON.stringify(JSON.parse(result.content), null, 2)
            } catch {
              return result.content
            }
          })()}
        </pre>
      ) : (
        <div className="thin-scroll max-h-[180px] overflow-auto whitespace-pre-wrap rounded-md bg-muted/50 p-2 text-size-caption leading-snug">
          {result.content}
        </div>
      )}
      <div className="flex items-center justify-end gap-1">
        <TapTarget
          type="button"
          onClick={onClose}
          className="rounded-md px-2 py-1 text-size-caption text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          {t('invokeBackToList')}
        </TapTarget>
        {result.ok && onSendToChat && (
          <Button
            type="button"
            onClick={() => {
              onSendToChat(result.content)
              onClose()
            }}
            className="rounded-md bg-cta px-2 py-1 text-size-caption text-cta-foreground transition-colors hover:bg-cta/90"
          >
            {t('invokeSendToChat')}
          </Button>
        )}
        <Button
          type="button"
          onClick={() => onFillInput(result.content)}
          className="rounded-md bg-cta px-2 py-1 text-size-caption text-cta-foreground transition-colors hover:bg-cta/90"
        >
          {t('invokeFillInput')}
        </Button>
      </div>
    </div>
  )
}
