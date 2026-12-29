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
import { useTranslations } from 'next-intl'
import { Sunrise } from 'lucide-react'

import { fetchApi } from '@ihui/api-client'
import {
  MORNING_BRIEF_STORAGE_KEY,
  MORNING_BRIEF_TITLE_KEY,
  computeMorningBriefStats,
  morningBriefDetail,
  morningDayKey,
  type MorningBriefRunLike,
  type MorningBriefStats,
} from '@ihui/shared'
import type { MasterRunView } from './master-types'
import { Nudge } from './master-nudge-card'

const BRIEF_KEY = MORNING_BRIEF_STORAGE_KEY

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

export function MasterMorningBrief({ className }: { className?: string }) {
  const t = useTranslations()
  const [stats, setStats] = React.useState<MorningBriefStats | null>(null)
  const [dismissed, setDismissed] = React.useState(false)

  React.useEffect(() => {
    const today = morningDayKey(new Date())
    if (readBriefDay() === today) return

    let alive = true
    void (async () => {
      try {
        const body = await fetchApi<{ items?: MasterRunView[] }>(
          '/api/agent-registry/runs?limit=40&excludeHidden=1',
          { credentials: 'include' },
        )
        if (!alive) return
        // 取不到就不落水位：下次打开页面再试，不把「没读到」当成「昨天没事」。
        if (!body.success || !Array.isArray(body.data?.items)) return

        writeBriefDay(today)
        setStats(computeMorningBriefStats(body.data.items as MorningBriefRunLike[], new Date()))
      } catch {
        // 断网保持沉默；不写水位，下一次再试。
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  if (!stats || dismissed) return null

  const title = t(MORNING_BRIEF_TITLE_KEY)
  const detail = morningBriefDetail(stats, t)

  return (
    <Nudge
      tone="green"
      icon={Sunrise}
      title={title}
      body={detail}
      className={className}
      onClose={() => setDismissed(true)}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
