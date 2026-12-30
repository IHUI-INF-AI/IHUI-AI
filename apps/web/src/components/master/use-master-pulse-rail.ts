// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管动态栏的数据与动作（2026-12-18 从 MasterPulseRail.tsx 拆出）。
 *
 * 数据取不到就显示「未同步」，不拿 0 冒充「一切正常」；
 * 在跑条目的暂停/停止/补一句话/查原因都走同一条控制面（master-run-control.ts）。
 */

import * as React from 'react'
import { useTranslations } from 'next-intl'

import { toast } from '@/components/common/Toaster'
import { useMasterPendingCount } from '@/hooks/use-master-pending-count'
import { refreshMasterRunPulse, useMasterRunPulse } from '@/hooks/use-master-run-pulse'
import { useMasterHealth } from '@/hooks/use-master-health'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'
import {
  controlMasterRun,
  describeRunControlError,
  describeRunControlResult,
  isPositiveRunOutcome,
} from './master-run-control'
import {
  desktopNotifyActive,
  desktopNotifySupported,
  readDesktopNotifyPreference,
  requestDesktopNotifyPermission,
  setDesktopNotifyPreference,
} from './master-desktop-notify'
import { ACTIVE } from './master-pulse-helpers'

export interface MasterPulseRailProps {
  /**
   * 打开完整工作区（任务 / 审批 / 产物都由同一个抽屉承载，最多一层）。
   * 第二参带「只看哪一组任务」：点「失败」进去就该只看到失败，而不是全部。
   */
  onOpen?: (
    view: 'tasks' | 'approvals' | 'artifacts',
    opts?: { statusGroup?: 'active' | 'running' | 'failed'; runId?: string },
  ) => void
  /** 打开全员体检（2026-12-14）：只读账本，独立一档，不混进注册台那几个视图。 */
  onOpenHealth?: () => void
  /** 打开经营账本（2026-12-17）：产出与成本一屏，独立一档，同体检。 */
  onOpenLedger?: () => void
  /** 打开扩编（2026-12-18）：现成班组套件一键补齐缺岗，与体检/账本同属运营四屏。 */
  onOpenExpand?: () => void
  /** 打开变现路径（2026-12-18）：盘点产出 → 出变现方案 → 去落地。 */
  onOpenMonetize?: () => void
  className?: string
}

export function useMasterPulseRail(onOpen: MasterPulseRailProps['onOpen']) {
  const t = useTranslations('masterPulse')
  // 运行控制的结果码/失败码文案在 masterRunControl 命名空间里（2026-12-19 修：
  // 此前拿 masterPulse 的 t 去查 outcomePaused 等键，键不在这个命名空间，查不到）。
  const tRun = useTranslations('masterRunControl')
  const pending = useMasterPendingCount()
  const pulse = useMasterRunPulse()
  const guest = pulse.guest === true
  const [scheduleOpen, setScheduleOpen] = React.useState(false)
  // 桌面通知开关：初值按「已授权 + 偏好开」判断，首帧不读浏览器对象以免 SSR 不一致。
  const [notifyOn, setNotifyOn] = React.useState(false)
  React.useEffect(() => {
    setNotifyOn(desktopNotifyActive())
  }, [])

  const toggleNotify = React.useCallback(async () => {
    if (guest) {
      toast(t('guestNotifyTitle'), { description: t('guestNotifyDesc') })
      return
    }
    if (!desktopNotifySupported()) {
      toast(t('notifyUnsupportedTitle'), { description: t('notifyUnsupportedDesc') })
      return
    }
    if (notifyOn) {
      setDesktopNotifyPreference(false)
      setNotifyOn(false)
      toast.success(t('notifyOffDone'))
      return
    }
    if (readDesktopNotifyPreference() === 'off') setDesktopNotifyPreference(true)
    const permission = await requestDesktopNotifyPermission()
    if (permission !== 'granted') {
      toast.error(t('notifyDeniedTitle'), {
        description: t('notifyDeniedDesc'),
      })
      return
    }
    setNotifyOn(true)
    toast.success(t('notifyOnDoneTitle'), { description: t('notifyOnDoneDesc') })
  }, [guest, notifyOn, t])

  /**
   * 在跑条目就地控制（2026-12-16）：暂停 / 停止 / 查原因不用再跳任务页。
   * 请求走与 MasterRunControlPanel 同一条控制面（master-run-control.ts），
   * 结果码→人话也在那一处翻译，动态栏只负责弹提示与补一拍读数。
   */
  const [controllingRunId, setControllingRunId] = React.useState('')
  const controlRun = React.useCallback(
    async (runId: string, action: 'pause' | 'resume' | 'stop') => {
      if (controllingRunId) return
      setControllingRunId(runId)
      try {
        const result = await controlMasterRun(runId, action, undefined, tRun)
        const text = describeRunControlResult(result, tRun)
        if (isPositiveRunOutcome(result)) toast.success(text)
        else toast.error(text)
        refreshMasterRunPulse()
      } catch (err) {
        const { text } = describeRunControlError(err, tRun)
        toast.error(t('controlFailedTitle'), { description: text })
      } finally {
        setControllingRunId('')
      }
    },
    [controllingRunId, t, tRun],
  )
  /**
   * 在跑条目就地「补一句话」（2026-12-16）：run_talk 不再只藏在「任务运行」面板里
   * 等人手粘运行编号。展开就在这条旁边，回车发出、Esc 收起；发出后点刷新读数。
   */
  const [talkRunId, setTalkRunId] = React.useState('')
  const [talkText, setTalkText] = React.useState('')
  const submitTalk = React.useCallback(
    async (event: React.FormEvent<HTMLFormElement>, runId: string) => {
      event.preventDefault()
      const message = talkText.trim()
      if (!message || controllingRunId) return
      setControllingRunId(runId)
      try {
        const result = await controlMasterRun(runId, 'talk', { message }, tRun)
        const text = describeRunControlResult(result, tRun)
        if (isPositiveRunOutcome(result)) {
          toast.success(text)
          setTalkRunId('')
          setTalkText('')
        } else {
          toast.error(text)
        }
        refreshMasterRunPulse()
      } catch (err) {
        const { text } = describeRunControlError(err, tRun)
        toast.error(t('talkFailedTitle'), { description: text })
      } finally {
        setControllingRunId('')
      }
    },
    [controllingRunId, talkText, t, tRun],
  )
  const toggleTalk = React.useCallback(
    (runId: string) => {
      if (talkRunId === runId) {
        setTalkRunId('')
        setTalkText('')
      } else {
        setTalkRunId(runId)
        setTalkText('')
      }
    },
    [talkRunId],
  )
  /** 查原因：把运行编号交给总管对话，让它去读日志讲清楚卡在哪、为什么。 */
  const askWhyRun = React.useCallback(
    (runId: string, agentName: string) => {
      useAiPanelStore.getState().openMaster()
      useMasterFollowupStore.getState().enqueue(t('askWhyPrompt', { runId, agentName }))
    },
    [t],
  )

  const unavailable = pulse.unavailable
  const loading = pulse.settled === false
  const activeCount = pulse.active
  const failedCount = pulse.failed
  // 体检角标（2026-12-14）：只取「需处置」这一个数，够了。
  // 红点比「差 3 个红」更该被看见；具体是谁病了，点开体检面板看明细。
  const health = useMasterHealth()
  const sickCount = health.unavailable ? null : health.counts.critical
  // 在跑的单独起一段（2026-12-13）：原先把 running 混在「最近运行」里，
  // 用户只看到一个绿点，读不出「现在谁在跑、跑了多久」。分开后上面是进行时、下面是已结束。
  const activeRuns = pulse.items.filter((run) => ACTIVE.has(run.status))
  const recent = pulse.items.filter((run) => !ACTIVE.has(run.status)).slice(0, 6)

  return {
    onOpen,
    guest,
    pending,
    unavailable,
    loading,
    activeCount,
    failedCount,
    sickCount,
    activeRuns,
    recent,
    scheduleOpen,
    setScheduleOpen,
    notifyOn,
    toggleNotify,
    controllingRunId,
    controlRun,
    talkRunId,
    talkText,
    setTalkText,
    submitTalk,
    toggleTalk,
    askWhyRun,
  }
}
