// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { ShieldCheck, TriangleAlert, Info } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, StatusPill } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import type { AiModelGovernance, GovernanceIssue } from './types'
import { Tooltip } from '@/components/feedback'

type TFn = (key: string, values?: Record<string, string | number>) => string

const SEVERITY_STYLE: Record<GovernanceIssue['severity'], { chip: string; icon: React.ReactNode }> =
  {
    critical: {
      chip: 'bg-destructive/10 text-destructive',
      icon: <TriangleAlert className="h-3.5 w-3.5" />,
    },
    warning: {
      chip: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
      icon: <TriangleAlert className="h-3.5 w-3.5" />,
    },
    info: {
      chip: 'border-line-container bg-muted/60 text-muted-foreground',
      icon: <Info className="h-3.5 w-3.5" />,
    },
  }

export function AiModelHealth({ governance }: { governance: AiModelGovernance }) {
  const t = useTranslations('admin.aiModelHealth') as unknown as TFn
  const { summary, issues } = governance
  const actionable = issues.filter((issue) => issue.severity !== 'info')

  return (
    <Card className="border-line-container">
      <CardHeader className="px-4 pb-2 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-title">
            <ShieldCheck className="h-4 w-4 text-muted-foreground" />
            {t('title')}
            <span className="text-label font-normal text-muted-foreground">
              {t('summary', {
                configs: summary.configs,
                models: summary.models,
                providers: summary.providers,
              })}
            </span>
          </CardTitle>
          <StatusPill
            className={cn(
              'inline-flex items-center gap-1 rounded-md border border-line-container px-2 py-0.5 text-size-caption',
              actionable.length > 0
                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
            )}
          >
            {actionable.length > 0 ? (
              <>
                <TriangleAlert className="h-3 w-3" />
                {t('actionable', { count: actionable.length })}
              </>
            ) : (
              <>
                <ShieldCheck className="h-3 w-3" />
                {t('passed')}
              </>
            )}
          </StatusPill>
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-3 pt-1">
        <div className="flex flex-wrap gap-1.5">
          {issues.map((issue) => (
            <Tooltip
              content={
                issue.configIds.length > 0
                  ? t('configId', { ids: issue.configIds.slice(0, 8).join(', ') })
                  : undefined
              }
            >
              <span
                key={issue.code}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md border border-line-container px-2 py-1 text-size-caption',
                  SEVERITY_STYLE[issue.severity].chip,
                )}
              >
                {SEVERITY_STYLE[issue.severity].icon}
                {issue.title}
                {issue.count > 0 && (
                  <span className="font-semibold tabular-nums">{issue.count}</span>
                )}
              </span>
            </Tooltip>
          ))}
          {issues.length === 0 && (
            <span className="text-label text-muted-foreground">{t('empty')}</span>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
