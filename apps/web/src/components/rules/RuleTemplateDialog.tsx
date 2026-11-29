// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loader2 } from 'lucide-react'

import { cn } from '@/lib/utils'
import { apiOrThrow } from '@/lib/api'
import type { RuleTemplate, RuleTemplatesResponse } from './types'
import { matchTypeLabel, priorityVariant } from '@/stores/rules'
import { useRules } from '@/hooks/use-rules'
import type { RuleInput } from '@ihui/types'
import { Badge, Button, CloseButton } from '@ihui/ui-react'

interface RuleTemplateDialogProps {
  onClose: () => void
}

function RuleTemplateDialog({ onClose }: RuleTemplateDialogProps) {
  const t = useTranslations('rules')
  const tCommon = useTranslations('common')
  const [templates, setTemplates] = React.useState<RuleTemplate[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [creatingName, setCreatingName] = React.useState<string | null>(null)
  const { createRule } = useRules()

  React.useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    apiOrThrow<RuleTemplatesResponse>('/api/rules/templates')
      .then((res) => {
        if (!cancelled) {
          setTemplates(res.templates)
          setLoading(false)
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setError((e as Error).message)
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  const handleUseTemplate = async (template: RuleTemplate) => {
    setCreatingName(template.name)
    try {
      const input: RuleInput = {
        name: template.name,
        description: template.description,
        content: template.content,
        scope: template.scope,
        priority: template.priority,
        matchType: template.matchType,
        matchPattern: template.pattern,
      }
      await createRule(input)
      onClose()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setCreatingName(null)
    }
  }

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- 模态遮罩点击外部关闭;键盘用户通过关闭按钮(X)提供等价交互
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-white/40 p-3 dark:bg-black/40"
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div className="flex max-h-[80vh] w-full max-w-lg flex-col space-y-3 rounded-lg border border-border bg-card p-3 shadow-elevation-lg">
        <div className="flex items-center justify-between">
          <span className="text-body font-semibold">{t('templateLibraryTitle')}</span>
          <CloseButton aria-label={tCommon('close')} onClick={onClose} />
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {t('loadingTemplates')}
          </div>
        ) : error ? (
          <div className="font-[weight:inherit] rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-label text-destructive">
            {error}
          </div>
        ) : (
          <div className="thin-scroll space-y-2 overflow-y-auto">
            <p className="font-[weight:inherit] text-label text-muted-foreground">
              {t('templateCountHint', { n: templates.length })}
            </p>
            {templates.map((template) => (
              <div
                key={template.name}
                className="space-y-1.5 rounded-md border border-border bg-background px-3 py-2"
              >
                <div className="flex items-center gap-2">
                  <span className="truncate text-body font-medium">{template.name}</span>
                  <span className="shrink-0 rounded-md bg-muted px-2 py-1 text-size-badge text-muted-foreground">
                    {matchTypeLabel(template.matchType)}
                  </span>
                  <Badge
                    variant={priorityVariant(template.priority)}
                    className={cn(
                      'shrink-0 px-2 py-1 text-size-badge',
                      template.priority >= 70 &&
                        'border-transparent bg-green-500/10 text-green-600',
                      template.priority >= 30 &&
                        template.priority < 70 &&
                        'border-transparent bg-yellow-500/10 text-yellow-600',
                      template.priority < 30 && 'border-transparent bg-muted text-muted-foreground',
                    )}
                  >
                    P{template.priority}
                  </Badge>
                </div>
                <p className="font-[weight:inherit] text-label text-muted-foreground">
                  {template.description}
                </p>
                <div className="flex items-center justify-between gap-2">
                  <code className="truncate rounded-md bg-muted px-1.5 py-0.5 text-size-badge text-muted-foreground">
                    {template.pattern}
                  </code>
                  <Button
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                    disabled={creatingName !== null}
                    onClick={() => handleUseTemplate(template)}
                  >
                    {creatingName === template.name ? t('creating') : t('use')}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-end">
          <Button variant="outline" size="sm" onClick={onClose}>
            {tCommon('close')}
          </Button>
        </div>
      </div>
    </div>
  )
}

export { RuleTemplateDialog }
export type { RuleTemplateDialogProps }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
