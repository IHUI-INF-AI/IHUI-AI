// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { FlaskConical } from 'lucide-react'

import { cn } from '@/lib/utils'
import { apiOrThrow } from '@/lib/api'
import type { RuleAbTestResult } from './types'
import type { Rule } from '@ihui/types'
import { Button, CloseButton, Textarea, NativeSelect } from '@ihui/ui-react'

interface RuleAbTestDialogProps {
  rules: Rule[]
  onClose: () => void
}

function AbTestSide({
  label,
  data,
}: {
  label: string
  data: { id: string; name: string; matched: boolean; output: string }
}) {
  const t = useTranslations('rules')
  return (
    <div className="space-y-1.5 rounded-md border border-stroke-default bg-background p-2.5">
      <div className="flex items-center gap-1.5">
        <span className="text-size-badge text-muted-foreground">{label}</span>
        <span className="truncate text-label font-medium">{data.name}</span>
        <span
          className={cn(
            'shrink-0 rounded-md px-1 py-0 text-size-badge',
            data.matched ? 'bg-green-500/10 text-green-600' : 'bg-muted text-muted-foreground',
          )}
        >
          {data.matched ? t('hit') : t('noMatch')}
        </span>
      </div>
      {data.output ? (
        <pre className="thin-scroll max-h-40 overflow-auto rounded-md bg-muted/50 p-1.5 text-size-badge leading-relaxed text-muted-foreground">
          {data.output}
        </pre>
      ) : (
        <p className="text-size-badge text-muted-foreground">{t('noMatchNoOutput')}</p>
      )}
    </div>
  )
}

function RuleAbTestDialog({ rules, onClose }: RuleAbTestDialogProps) {
  const t = useTranslations('rules')
  const tCommon = useTranslations('common')
  const [ruleIdA, setRuleIdA] = React.useState('')
  const [ruleIdB, setRuleIdB] = React.useState('')
  const [message, setMessage] = React.useState('')
  const [result, setResult] = React.useState<RuleAbTestResult | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const handleRun = async () => {
    if (!ruleIdA || !ruleIdB || !message.trim()) return
    setLoading(true)
    setError(null)
    setResult(null)
    try {
      const res = await apiOrThrow<RuleAbTestResult>('/api/rules/ab-test', {
        method: 'POST',
        body: JSON.stringify({ ruleIdA, ruleIdB, message }),
      })
      setResult(res)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- 模态遮罩点击外部关闭;键盘用户通过关闭按钮(X)提供等价交互
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-white/40 p-3 dark:bg-black/40"
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col space-y-3 rounded-lg border border-stroke-default bg-card p-3 shadow-elevation-lg">
        <div className="flex items-center justify-between">
          <span className="section-title-sm">
            <FlaskConical className="mr-1 inline h-3.5 w-3.5" />
            {t('abTest')}
          </span>
          <CloseButton aria-label={tCommon('close')} onClick={onClose} />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label htmlFor="rule-cmp-a" className="text-size-badge text-muted-foreground">
              {t('ruleA')}
            </label>
            <NativeSelect
              id="rule-cmp-a"
              value={ruleIdA}
              onChange={(e) => setRuleIdA(e.target.value)}
              className="font-[weight:inherit] w-full rounded-md border border-stroke-default bg-background px-2 py-1 text-label outline-none"
            >
              <option value="">{t('selectRuleA')}</option>
              {rules.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <label htmlFor="rule-cmp-b" className="text-size-badge text-muted-foreground">
              {t('ruleB')}
            </label>
            <NativeSelect
              id="rule-cmp-b"
              value={ruleIdB}
              onChange={(e) => setRuleIdB(e.target.value)}
              className="font-[weight:inherit] w-full rounded-md border border-stroke-default bg-background px-2 py-1 text-label outline-none"
            >
              <option value="">{t('selectRuleB')}</option>
              {rules.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="rule-cmp-msg" className="text-size-badge text-muted-foreground">
            {t('testMessage')}
          </label>
          <Textarea
            id="rule-cmp-msg"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t('inputTestMessage')}
            rows={3}
            className="font-[weight:inherit] thin-scroll w-full resize-none rounded-md border border-stroke-default bg-background px-2 py-1.5 text-label leading-relaxed outline-none focus:border-stroke-focus"
          />
        </div>

        <div className="flex items-center justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            {tCommon('close')}
          </Button>
          <Button
            size="sm"
            onClick={handleRun}
            disabled={loading || !ruleIdA || !ruleIdB || !message.trim()}
          >
            {loading ? t('testing') : t('runTest')}
          </Button>
        </div>

        {error && (
          <div className="font-[weight:inherit] rounded-md border border-stroke-danger/50 bg-destructive/10 px-3 py-2 text-label text-destructive">
            {error}
          </div>
        )}

        {result && (
          <div className="grid grid-cols-2 gap-2">
            <AbTestSide label={t('ruleA')} data={result.ruleA} />
            <AbTestSide label={t('ruleB')} data={result.ruleB} />
          </div>
        )}
      </div>
    </div>
  )
}

export { RuleAbTestDialog }
export type { RuleAbTestDialogProps }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
