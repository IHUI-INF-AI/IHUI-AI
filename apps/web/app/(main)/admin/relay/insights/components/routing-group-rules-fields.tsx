// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/** 路由组规则与意图分类器字段（2026-12-21）：规则 JSON + 判断模型 / 超时 / 提示词。 */
import { useTranslations } from 'next-intl'
import { Input, Label } from '@ihui/ui-react'
import { ROUTES_RULE_EXAMPLE } from './routing-group-types'

type TFn = (key: string, values?: Record<string, string | number>) => string

export function RoutingGroupRulesFields({
  rulesText,
  onRulesChange,
  classifier,
  onClassifierChange,
  timeout,
  onTimeoutChange,
  prompt,
  onPromptChange,
}: {
  rulesText: string
  onRulesChange: (value: string) => void
  classifier: string
  onClassifierChange: (value: string) => void
  timeout: string
  onTimeoutChange: (value: string) => void
  prompt: string
  onPromptChange: (value: string) => void
}) {
  const t = useTranslations('admin.routingGroupRulesFields') as unknown as TFn
  return (
    <>
      <div className="space-y-1">
        <Label htmlFor="rg-rules">{t('rulesLabel')}</Label>
        <textarea
          id="rg-rules"
          value={rulesText}
          onChange={(e) => onRulesChange(e.target.value)}
          rows={5}
          spellCheck={false}
          placeholder={ROUTES_RULE_EXAMPLE}
          className="w-full rounded-md bg-background p-2 font-mono text-label outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-focus"
        />
        <p className="text-label text-muted-foreground">
          {t('condExample')}
        </p>
      </div>

      <div className="grid gap-2 md:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="rg-classifier">{t('classifierLabel')}</Label>
          <Input
            id="rg-classifier"
            value={classifier}
            onChange={(e) => onClassifierChange(e.target.value)}
            placeholder={t('classifierPlaceholder')}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="rg-timeout">{t('timeoutLabel')}</Label>
          <Input
            id="rg-timeout"
            value={timeout}
            onChange={(e) => onTimeoutChange(e.target.value)}
            inputMode="numeric"
          />
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor="rg-prompt">{t('promptLabel')}</Label>
        <textarea
          id="rg-prompt"
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          rows={2}
          placeholder={t('promptPlaceholder')}
          className="w-full rounded-md bg-background p-2 text-label outline-none ring-1 ring-line-container focus:ring-2 focus:ring-line-focus"
        />
      </div>
    </>
  )
}