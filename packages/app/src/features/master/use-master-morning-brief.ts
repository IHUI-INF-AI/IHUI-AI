// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 总管「晨报」移动端接线（2026-12-17，对齐 Web 的 MasterMorningBrief）。
 *
 * 每天第一次进总管，读一次运行账本，把昨天顶层运行的账说一句；当天播过就安静。
 * 判据与话术都在 `@ihui/shared` 的 morning-brief，这里只管取数、水位落盘与状态。
 * 取不到 / 断网：不落水位、不播报，下次进来再试。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  MORNING_BRIEF_STORAGE_KEY,
  MORNING_BRIEF_TITLE_KEY,
  computeMorningBriefStats,
  morningBriefDetail,
  morningDayKey,
  type MorningBriefRunLike,
  type MorningBriefStats,
} from '@ihui/shared'

import type { MasterChatStorage, MasterRequest } from './master-chat-types'
import { useMasterT } from './master-i18n'

interface MasterMorningBriefView {
  title: string
  detail: string
}

interface UseMasterMorningBriefOptions {
  request: MasterRequest
  storage?: MasterChatStorage
  /** 屏幕失焦时传 false：等真正回到总管再判断今天要不要播。 */
  enabled?: boolean
}

export function useMasterMorningBrief({
  request,
  storage,
  enabled = true,
}: UseMasterMorningBriefOptions) {
  const t = useMasterT()
  const [stats, setStats] = useState<MorningBriefStats | null>(null)
  const brief = useMemo<MasterMorningBriefView | null>(
    () =>
      stats ? { title: t(MORNING_BRIEF_TITLE_KEY), detail: morningBriefDetail(stats, t) } : null,
    [stats, t],
  )

  useEffect(() => {
    if (!enabled) return
    let alive = true
    void (async () => {
      const current = new Date()
      const today = morningDayKey(current)
      if (storage) {
        try {
          const seen = await storage.getItem(MORNING_BRIEF_STORAGE_KEY)
          if (seen === today) return
        } catch {
          // 存储读不到：不因为本地存储坏了就吞掉晨报，继续尝试取数。
        }
      }
      try {
        const res = await request<{ items?: MorningBriefRunLike[] }>(
          '/api/agent-registry/runs?limit=40&excludeHidden=1',
        )
        if (!alive) return
        if (!res.success || !Array.isArray(res.data?.items)) return
        if (storage) {
          try {
            await storage.setItem(MORNING_BRIEF_STORAGE_KEY, today)
          } catch {
            /* 写不进水位就本次会话内只播一次，不影响主流程 */
          }
        }
        const nextStats = computeMorningBriefStats(res.data.items, current)
        if (!nextStats) return
        setStats(nextStats)
      } catch {
        // 断网保持沉默，不落水位，下一次再试。
      }
    })()
    return () => {
      alive = false
    }
  }, [request, storage, enabled])

  const dismiss = useCallback(() => setStats(null), [])

  return { brief, dismiss }
}
