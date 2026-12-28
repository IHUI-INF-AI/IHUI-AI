// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
/**
 * 总管全局轻通知(2026-12-09 立)。
 * 消息条(MasterNudge)只在总管会话里说话;人在别的页面时,任务做完没有任何提醒。
 * 本组件挂在全局 provider:离开总管区(/master* 或 AI 面板总管形态)时,
 * 顶层任务到达终态、待确认新增,各弹一条轻通知,点「查看」直达对应视图。
 * 在总管区内整体让位(不请求、不弹),避免与消息条重复播报;
 * 从总管区出来时重置水位基线,只播「离开之后新完成的」,不翻旧账。
 * 水位判据与消息条共用 master-utils 同一份实现。
 */
import * as React from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ACTIVE_RUN_STATUSES } from '@ihui/shared'
import { toast } from '@/components/common/Toaster'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterPendingCount } from '@/hooks/use-master-pending-count'
import { fetchApi } from '@ihui/api-client'
import { isPollingLoggedIn } from '@/lib/auth-poll-guard'
import { useSmartPoll } from './master-poll'
import {
  advanceReportWatermark,
  pickFinishedRunsSince,
  readReportWatermark,
  stripInternalIds,
} from './master-utils'
import { sendDesktopNotification } from './master-desktop-notify'
import type { MasterRunView } from './master-types'

const GLOBAL_REPORT_KEY = 'master:global-report-at'

export function MasterGlobalNotifier() {
  const pathname = usePathname()
  const router = useRouter()
  const t = useTranslations('masterGlobal')
  // 翻译函数走 ref：两条播报副作用只跟数据变化走，不因翻译函数换新重复执行。
  const tRef = React.useRef(t)
  tRef.current = t
  const panelOpen = useAiPanelStore((s) => s.open)
  const masterMode = useAiPanelStore((s) => s.masterMode)
  const inMasterArea = Boolean(pathname?.startsWith('/master')) || (panelOpen && masterMode)
  const pending = useMasterPendingCount()
  const [runs, setRuns] = React.useState<MasterRunView[] | null>(null)
  const prevPending = React.useRef<number | null>(null)
  const suppressedRef = React.useRef(inMasterArea)

  // 从总管区出来:重置基线,只播离开之后新完成的;顺带清掉区内旧快照。
  React.useEffect(() => {
    const was = suppressedRef.current
    suppressedRef.current = inMasterArea
    if (was && !inMasterArea) {
      try {
        window.localStorage.setItem(GLOBAL_REPORT_KEY, new Date().toISOString())
      } catch {
        /* 隐私模式:写不进去就退化成不播 */
      }
      setRuns(null)
    }
  }, [inMasterArea])

  const load = React.useCallback(async () => {
    if (inMasterArea) return
    // 2026-12-14 游客守卫：未登录不拉运行账本（/api/agent-registry/runs 对游客是 401，
    // 且公开页首屏的并发槽位不该被它占掉）。
    if (!isPollingLoggedIn()) {
      setRuns(null)
      return
    }
    try {
      const body = await fetchApi<{ items?: MasterRunView[] }>(
        '/api/agent-registry/runs?limit=20&excludeHidden=1',
        { credentials: 'include' },
      )
      if (!body.success || !Array.isArray(body.data?.items)) return
      const items = body.data.items
      setRuns((prev) => {
        if (
          prev &&
          prev.length === items.length &&
          prev.every(
            (run, i) =>
              run.id === items[i]?.id &&
              run.status === items[i]?.status &&
              run.endedAt === items[i]?.endedAt &&
              run.goal === items[i]?.goal,
          )
        ) {
          return prev
        }
        return items
      })
    } catch {
      /* 断网保持上一轮 */
    }
  }, [inMasterArea])

  const hasActiveRun = Boolean(
    runs?.some(
      (run) => !run.parentRunId && (ACTIVE_RUN_STATUSES as readonly string[]).includes(run.status),
    ),
  )
  // 空闲页面不再每 15 秒拉 37KB 运行账本：无活跃任务时降到 60 秒兜底，
  // 有活跃任务时 4 秒跟手；真实终态通知仍由全局通知/可见时补拍保证及时。
  useSmartPoll(load, {
    active: hasActiveRun,
    activeMs: 4000,
    idleMs: 60000,
    // 全站常驻：首拍让出首屏水合，避免 37KB 运行账本和整批首屏请求一起抢并发。
    initialDelayMs: 1200,
  })

  // 任务终态播报:每拍只播最新一条,水位推进到它的 endedAt。
  React.useEffect(() => {
    if (inMasterArea || !runs) return
    let storage: typeof window.localStorage
    try {
      storage = window.localStorage
    } catch {
      return
    }
    const since = readReportWatermark(storage, GLOBAL_REPORT_KEY)
    if (since === null) return
    const latest = pickFinishedRunsSince(runs, since)[0]
    if (!latest) return
    advanceReportWatermark(storage, GLOBAL_REPORT_KEY, latest.endedAt ?? new Date().toISOString())
    const title =
      stripInternalIds(latest.goal || latest.definitionName || '') || tRef.current('untitled')
    const goTasks = () => router.push('/master?view=tasks')
    const action = { label: tRef.current('view'), onClick: goTasks }
    if (latest.status === 'succeeded') {
      toast.success(title, { description: tRef.current('runDone'), action })
      sendDesktopNotification(title, tRef.current('runDone'), goTasks)
    } else {
      toast.error(title, { description: tRef.current('runFailed'), action })
      sendDesktopNotification(title, tRef.current('runFailed'), goTasks)
    }
  }, [runs, inMasterArea, router])

  // 待确认新增播报:只在数量增加时弹,首次读到不弹(null≠0)。
  React.useEffect(() => {
    if (inMasterArea) {
      prevPending.current = pending
      return
    }
    const prev = prevPending.current
    prevPending.current = pending
    if (prev === null || pending === null) return
    if (pending > prev) {
      toast(tRef.current('approvalTitle'), {
        description: tRef.current('approvalBody', { count: pending }),
        action: { label: tRef.current('view'), onClick: () => router.push('/master/approvals') },
      })
      sendDesktopNotification(
        tRef.current('approvalTitle'),
        tRef.current('approvalBody', { count: pending }),
        () => router.push('/master/approvals'),
      )
    }
  }, [pending, inMasterArea, router])

  return null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
