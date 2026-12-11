// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管晨报（2026-12-11 立）。
 *
 * 每天第一次打开总管对话，把昨儿的账主动说一句：跑了几件、几件没成。
 * 这是「留言」不是「统计卡」——挂载在 MasterNudge 之后，优先级最低：
 * 当天已经播过、昨天一件没跑、或数据取不到时都不出声，不拿 0 冒充「昨天很平静」。
 * 数字全部来自运行账本（/api/agent-registry/runs），不做任何估算。
 */

import * as React from 'react'
import { Sunrise } from 'lucide-react'

import type { MasterRunView } from './master-types'
import { Nudge } from './master-nudge-card'

const BRIEF_KEY = 'master:morning-brief-at'
const DAY_MS = 24 * 60 * 60 * 1000

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}

function readBriefDay(): string | null {
  try {
    return window.localStorage.getItem(BRIEF_KEY)
  } catch {
    // 无痕模式：退化成「本次页面不播晨报」，不影响任何其它功能。
    return null
  }
}

function writeBriefDay(value: string): void {
  try {
    window.localStorage.setItem(BRIEF_KEY, value)
  } catch {
    /* 同上，写不进去就算了 */
  }
}

interface MorningStats {
  total: number
  failed: number
}

export function MasterMorningBrief({ className }: { className?: string }) {
  const [stats, setStats] = React.useState<MorningStats | null>(null)
  const [dismissed, setDismissed] = React.useState(false)

  React.useEffect(() => {
    const today = dayKey(new Date())
    if (readBriefDay() === today) return

    let alive = true
    void (async () => {
      try {
        const response = await fetch('/api/agent-registry/runs?limit=40&excludeHidden=1', {
          credentials: 'include',
          headers: { 'X-Requested-With': 'XMLHttpRequest' },
        })
        const body = (await response.json().catch(() => ({}))) as {
          code?: number
          data?: { items?: MasterRunView[] }
        }
        if (!alive) return
        // 取不到就不落水位：下次打开页面再试，不把「没读到」当成「昨天没事」。
        if (!response.ok || body.code !== 0 || !Array.isArray(body.data?.items)) return

        const yesterday = dayKey(new Date(Date.now() - DAY_MS))
        const items = body.data.items.filter((run) => {
          if (run.parentRunId) return false
          const at = Date.parse(run.endedAt ?? '')
          return Number.isFinite(at) && dayKey(new Date(at)) === yesterday
        })
        writeBriefDay(today)
        if (items.length === 0) return
        setStats({
          total: items.length,
          failed: items.filter((run) => run.status !== 'succeeded').length,
        })
      } catch {
        // 断网保持沉默；不写水位，下一次再试。
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  if (!stats || dismissed) return null

  const detail =
    stats.failed > 0
      ? `昨儿跑了 ${stats.total} 件，${stats.failed} 件没成。要细账就说「复盘一下最近七天的运行」。`
      : `昨儿跑了 ${stats.total} 件，全成了。想看得更远就说「复盘一下最近七天的运行」。`

  return (
    <Nudge
      tone="green"
      icon={Sunrise}
      title="早，昨天的账我看过了"
      body={detail}
      className={className}
      onClose={() => setDismissed(true)}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
