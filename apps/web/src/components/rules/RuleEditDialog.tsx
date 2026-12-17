// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { clampPercent } from '@ihui/shared/utils/clamp-percent'

import { useRules } from '@/hooks/use-rules'
import { useRulesStore } from '@/stores/rules'
import type { RuleInput, RuleMatchType, RuleScope } from '@ihui/types'
import { Button, CloseButton, Input, Textarea, NativeSelect } from '@ihui/ui-react'

const SCOPE_OPTIONS = [
  { value: 'global', labelKey: 'scopeGlobal' },
  { value: 'workspace', labelKey: 'scopeWorkspace' },
] as const

const MATCH_TYPE_OPTIONS = [
  { value: 'always', labelKey: 'matchAlways' },
  { value: 'keyword', labelKey: 'matchKeyword' },
  { value: 'regex', labelKey: 'matchRegex' },
  { value: 'semantic', labelKey: 'matchSemantic' },
] as const

const MATCH_PATTERN_PLACEHOLDER_KEYS = {
  keyword: 'matchPatternKeywordPlaceholder',
  regex: 'matchPatternRegexPlaceholder',
  semantic: 'matchPatternSemanticPlaceholder',
} as const

function RuleEditDialog() {
  const t = useTranslations('rules')
  const tCommon = useTranslations('common')
  const { editingRule, isCreating, closeEditor } = useRulesStore()
  const { createRule, updateRule, isPending } = useRules()
  const open = isCreating || editingRule !== null

  const [name, setName] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [content, setContent] = React.useState('')
  const [scope, setScope] = React.useState<RuleScope>('global')
  const [priority, setPriority] = React.useState(50)
  const [matchType, setMatchType] = React.useState<RuleMatchType>('always')
  const [matchPattern, setMatchPattern] = React.useState('')

  React.useEffect(() => {
    if (editingRule) {
      setName(editingRule.name)
      setDescription(editingRule.description ?? '')
      setContent(editingRule.content)
      setScope(editingRule.scope)
      setPriority(editingRule.priority)
      setMatchType(editingRule.matchType)
      setMatchPattern(editingRule.matchPattern ?? '')
    } else if (isCreating) {
      setName('')
      setDescription('')
      setContent('')
      setScope('global')
      setPriority(50)
      setMatchType('always')
      setMatchPattern('')
    }
  }, [editingRule, isCreating])

  if (!open) return null

  const handleSave = async () => {
    if (!name.trim() || !content.trim()) return
    const input: RuleInput = {
      name: name.trim(),
      description: description.trim() || undefined,
      content: content.trim(),
      scope,
      priority,
      matchType,
      matchPattern: matchPattern.trim() || undefined,
    }
    if (editingRule) {
      await updateRule({ id: editingRule.id, patch: input })
    } else {
      await createRule(input)
    }
    closeEditor()
  }

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- 模态遮罩点击外部关闭;键盘用户通过关闭按钮(X)提供等价交互
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-white/40 p-3 dark:bg-black/40"
      onClick={(e) => e.target === e.currentTarget && closeEditor()}
    >
      <div className="w-full max-w-lg space-y-3 rounded-lg border border-stroke-default bg-card p-3 shadow-elevation-lg">
        <div className="flex items-center justify-between">
          <span className="section-title-sm">
            {editingRule ? t('editRuleTitle') : t('newRule')}
          </span>
          <CloseButton aria-label={tCommon('close')} onClick={closeEditor} />
        </div>
        <div className="space-y-2">
          <label
            htmlFor="rule-name"
            className="font-[weight:inherit] text-label text-muted-foreground"
          >
            {t('fieldLabelName')}
          </label>
          <Input
            id="rule-name"
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, 128))}
            placeholder={t('ruleNamePlaceholder')}
            className="font-[weight:inherit] h-8 text-body"
          />
          <label
            htmlFor="rule-desc"
            className="font-[weight:inherit] text-label text-muted-foreground"
          >
            {t('fieldLabelDescription')}
          </label>
          <Input
            id="rule-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value.slice(0, 256))}
            placeholder={t('briefDescriptionPlaceholder')}
            className="font-[weight:inherit] h-8 text-body"
          />
          <div className="flex gap-2">
            <div className="flex-1 min-w-0">
              <label
                htmlFor="rule-scope"
                className="font-[weight:inherit] text-label text-muted-foreground"
              >
                {t('fieldLabelScope')}
              </label>
              <NativeSelect
                id="rule-scope"
                value={scope}
                onChange={(e) => setScope(e.target.value as RuleScope)}
                className="font-[weight:inherit] mt-0.5 w-full rounded-md border border-stroke-default bg-background px-2 py-1 text-label outline-none"
              >
                {SCOPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {t(opt.labelKey)}
                  </option>
                ))}
                <option value="agent">{t('scopeAgent')}</option>
              </NativeSelect>
            </div>
            <div className="w-24">
              <label
                htmlFor="rule-priority"
                className="font-[weight:inherit] text-label text-muted-foreground"
              >
                {t('fieldLabelPriority')}
              </label>
              <Input
                id="rule-priority"
                type="number"
                min={0}
                max={100}
                value={priority}
                onChange={(e) => setPriority(clampPercent(Number(e.target.value) || 0))}
                className="font-[weight:inherit] mt-0.5 h-8 text-body"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <div className="flex-1 min-w-0">
              <label
                htmlFor="rule-match-type"
                className="font-[weight:inherit] text-label text-muted-foreground"
              >
                {t('fieldLabelMatchType')}
              </label>
              <NativeSelect
                id="rule-match-type"
                value={matchType}
                onChange={(e) => setMatchType(e.target.value as RuleMatchType)}
                className="font-[weight:inherit] mt-0.5 w-full rounded-md border border-stroke-default bg-background px-2 py-1 text-label outline-none"
              >
                {MATCH_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {t(opt.labelKey)}
                  </option>
                ))}
              </NativeSelect>
            </div>
            {matchType !== 'always' && (
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="rule-match-pattern"
                  className="font-[weight:inherit] text-label text-muted-foreground"
                >
                  {t('fieldLabelMatchPattern')}
                </label>
                <Input
                  id="rule-match-pattern"
                  value={matchPattern}
                  onChange={(e) => setMatchPattern(e.target.value)}
                  placeholder={t(MATCH_PATTERN_PLACEHOLDER_KEYS[matchType])}
                  className="font-[weight:inherit] mt-0.5 h-8 text-body"
                />
              </div>
            )}
          </div>
          <label
            htmlFor="rule-content"
            className="font-[weight:inherit] text-label text-muted-foreground"
          >
            {t('fieldLabelContent')}
          </label>
          <Textarea
            id="rule-content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={t('contentPlaceholder')}
            rows={6}
            className="font-[weight:inherit] thin-scroll w-full resize-none rounded-md border border-stroke-default bg-background px-2 py-1.5 text-label leading-relaxed outline-none focus:border-stroke-focus"
          />
        </div>
        <div className="flex items-center justify-end gap-2">
          <Button variant="outline" size="sm" onClick={closeEditor}>
            {tCommon('cancel')}
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            disabled={isPending.create || isPending.update || !name.trim() || !content.trim()}
          >
            {isPending.create || isPending.update ? t('saving') : tCommon('save')}
          </Button>
        </div>
      </div>
    </div>
  )
}

export { RuleEditDialog }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
