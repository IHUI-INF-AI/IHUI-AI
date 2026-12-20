// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
'use client'

import { CalendarCheck, Loader2 } from 'lucide-react'
import { Button } from '@ihui/ui-react'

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

const OUTCOME_LABEL: Record<string, string> = {
  claimed: '已领取',
  done: '今日已完成',
  ineligible: '暂不符合条件',
  inactive: '账号未激活',
  captcha: '需要验证码',
  action_required: '需要手动操作',
  failed: '签到失败',
}

function checkinSummary(c: AuthCheckinView): string {
  const when = Number.isNaN(new Date(c.checkedAt).getTime())
    ? c.date
    : TIME_FMT.format(new Date(c.checkedAt))
  const label = OUTCOME_LABEL[c.outcome] ?? c.outcome
  const parts = [`签到 ${when} · ${label}`]
  if (typeof c.credit === 'number') parts.push(`+${c.credit} 额度`)
  if (typeof c.streak === 'number') parts.push(`连续 ${c.streak} 天`)
  if (c.message) parts.push(c.message)
  return parts.join(' · ')
}

export function PluginAuthCheckinButton({ lastCheckin, busy, onCheckin }: Props) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button size="sm" variant="outline" onClick={onCheckin} disabled={busy}>
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
        ) : (
          <CalendarCheck className="h-3.5 w-3.5" aria-hidden />
        )}
        每日签到
      </Button>
      {lastCheckin ? (
        <span className="text-label text-muted-foreground">{checkinSummary(lastCheckin)}</span>
      ) : null}
    </span>
  )
}
