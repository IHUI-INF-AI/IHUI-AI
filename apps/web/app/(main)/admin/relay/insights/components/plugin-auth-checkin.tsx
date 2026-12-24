// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
'use client'

import { useTranslations } from 'next-intl'
import { CalendarCheck, Loader2 } from 'lucide-react'
import { Button } from '@ihui/ui-react'

type TFn = (key: string, values?: Record<string, string | number>) => string
export interface AuthCheckinView {
  date: string
  outcome: string
  credit?: number
  streak?: number
  message?: string
  checkedAt: string
}

interface Props {
  lastCheckin?: AuthCheckinView
  busy: boolean
  onCheckin: () => void
}

const TIME_FMT = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

const OUTCOME_KEYS: Record<string, string> = {
  claimed: 'claimed',
  done: 'done',
  ineligible: 'ineligible',
  inactive: 'inactive',
  captcha: 'captcha',
  action_required: 'actionRequired',
  failed: 'failed',
}

function checkinSummary(c: AuthCheckinView, t: TFn): string {
  const when = Number.isNaN(new Date(c.checkedAt).getTime())
    ? c.date
    : TIME_FMT.format(new Date(c.checkedAt))
  const outcomeKey = OUTCOME_KEYS[c.outcome]
  const label = outcomeKey ? t(outcomeKey) : c.outcome
  const parts = [t('summary', { when, label })]
  if (typeof c.credit === 'number') parts.push(t('credit', { credit: c.credit }))
  if (typeof c.streak === 'number') parts.push(t('streak', { days: c.streak }))
  if (c.message) parts.push(c.message)
  return parts.join(' · ')
}

export function PluginAuthCheckinButton({ lastCheckin, busy, onCheckin }: Props) {
  const t = useTranslations('admin.pluginAuthCheckin') as unknown as TFn
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button size="sm" variant="outline" onClick={onCheckin} disabled={busy}>
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
        ) : (
          <CalendarCheck className="h-3.5 w-3.5" aria-hidden />
        )}
        {t('dailyCheckin')}
      </Button>
      {lastCheckin ? (
        <span className="text-label text-muted-foreground">{checkinSummary(lastCheckin, t)}</span>
      ) : null}
    </span>
  )
}