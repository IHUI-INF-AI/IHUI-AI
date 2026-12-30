// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ArrowUpRight } from '@/components/icons/lucide-safe'
import { useCallback, useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { AlertTriangle } from 'lucide-react'
import { listBrowserCheckpointAttention, type BrowserCheckpointAttention } from '@ihui/api-client'

import { isTauri } from '@/lib/tauri-bridge'
import { useAuthStore } from '@/stores/auth'
import { useWorkPanelStore } from '@/stores/work-panel'
import { Button } from '@ihui/ui-react'

const ACTIVE_POLL_MS = 5_000
const IDLE_POLL_MS = 20_000

function sameRows(a: BrowserCheckpointAttention[], b: BrowserCheckpointAttention[]): boolean {
  if (a === b) return true
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i]!
    const y = b[i]!
    if (
      x.session_id !== y.session_id ||
      x.url !== y.url ||
      x.title !== y.title ||
      x.goal !== y.goal ||
      x.timed_out !== y.timed_out ||
      x.checkpoint?.label !== y.checkpoint?.label
    ) {
      return false
    }
  }
  return true
}

/**
 * 对话输入区上方的「浏览器检查点等待」提示条 —— 2026-11-26 立。
 *
 * 文章里的 TRAE 会在对话里提示「该你确认了」;IHUI 的检查点原本只在画中画
 * 任务条里出现,用户关掉小窗就看不到。这里由 Browser Hub 的轻量汇总端点
 * 轮询当前用户仍在等待的检查点,在聊天输入区给出可点的一步:
 * 「去处理」直接打开该会话的画中画,处理完点「已处理,继续」任务才继续。
 *
 * 提示条不是主链路:取数失败静默隐藏,不阻塞聊天输入;同一检查点只展示一次
 * 属于同一轮等待,用户处理后下一次轮询自然消失。
 */
export function BrowserCheckpointNotice() {
  const t = useTranslations('aiChat.pictureInPicture')
  const token = useAuthStore((s) => s.token)
  const openPipSession = useWorkPanelStore((s) => s.openPipSession)
  const [rows, setRows] = useState<BrowserCheckpointAttention[]>([])

  useEffect(() => {
    // 2026-12-14 游客守卫：没 token 不轮询（/api/browser/sessions/attention 对游客是 401，
    // 且每 5 秒一次的 401 会顶掉首屏其它请求的并发槽位）。
    if (!token) return
    let cancelled = false
    let timer: number | undefined
    let inFlight = false
    let hasPending = false

    const clearTimer = () => {
      if (timer !== undefined) {
        window.clearTimeout(timer)
        timer = undefined
      }
    }
    const schedule = (delay: number) => {
      clearTimer()
      // 页面隐藏时彻底停表；重新可见由 visibilitychange 立即补一拍。
      if (cancelled || document.visibilityState === 'hidden') return
      timer = window.setTimeout(() => void tick(), delay)
    }

    const tick = async () => {
      if (cancelled || inFlight) return
      if (document.visibilityState === 'hidden') {
        clearTimer()
        return
      }
      inFlight = true
      let next: BrowserCheckpointAttention[] = []
      try {
        const result = await listBrowserCheckpointAttention()
        next = result.success && result.data ? (result.data.sessions ?? []) : []
      } catch {
        // 提示条不是主链路:网络/鉴权失败时不打扰聊天,也不保留过期提示。
        next = []
      }
      inFlight = false
      if (cancelled) return
      hasPending = next.length > 0
      // 空态占绝大多数，20 秒一拍足够；有待处理检查点时回到 5 秒跟手节奏。
      // 内容未变化时复用旧数组，避免每拍都触发一次无意义重渲染。
      setRows((prev) => (sameRows(prev, next) ? prev : next))
      schedule(hasPending ? ACTIVE_POLL_MS : IDLE_POLL_MS)
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') void tick()
      else clearTimer()
    }

    document.addEventListener('visibilitychange', onVisibility)
    void tick()
    return () => {
      cancelled = true
      clearTimer()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [token])

  // 画中画里点「已处理,继续」后，同一窗口立即撤掉提示；失败时下一次轮询会把它带回来。
  // 原生画中画是独立 Tauri 窗口，本地 CustomEvent 出不了那个 webview，所以桌面端
  // 额外通过 Tauri 事件总线把 sessionId 发到 main 窗口，避免多等一轮 5 秒轮询。
  useEffect(() => {
    let disposed = false
    let unlisten: (() => void) | undefined

    const dismiss = (sessionId?: string) => {
      if (!sessionId) return
      setRows((prev) => prev.filter((row) => row.session_id !== sessionId))
    }

    const onResumed = (event: Event) => {
      dismiss((event as CustomEvent<{ sessionId?: string }>).detail?.sessionId)
    }
    window.addEventListener('ihui:browser-checkpoint-resumed', onResumed)

    if (isTauri()) {
      void import('@tauri-apps/api/event')
        .then(({ listen }) =>
          listen<{ sessionId?: string }>('ihui:browser-checkpoint-resumed', (event) => {
            dismiss(event.payload?.sessionId)
          }),
        )
        .then((stop) => {
          if (disposed) stop()
          else unlisten = stop
        })
        .catch(() => {
          // 事件总线不可用时保留轮询兜底，不影响提示条主链路。
        })
    }

    return () => {
      disposed = true
      unlisten?.()
      window.removeEventListener('ihui:browser-checkpoint-resumed', onResumed)
    }
  }, [])

  const onHandle = useCallback(() => {
    const first = rows[0]
    if (!first) return
    // 2026-12-15 五入口收编:桌面端与 web 同一口径 —— 直接在工作面开只读监看 tab。
    // (此前桌面端会开一个置顶画中画窗,与 TRAE 对齐;现在统一收进工作区。)
    openPipSession(
      first.session_id,
      first.url || 'about:blank',
      first.title || first.goal || first.checkpoint.label,
    )
  }, [openPipSession, rows, token])

  if (rows.length === 0) return null
  const first = rows[0]!

  return (
    <div
      data-testid="browser-checkpoint-notice"
      role="status"
      className="mx-3 mb-2 flex items-start gap-2 rounded-xl bg-amber-500/[0.08] px-3 py-2 text-amber-950 dark:text-amber-100"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 flex-none text-amber-500" />
      <div className="min-w-0 flex-1">
        <p className="text-label font-medium">{t('checkpointChatTitle')}</p>
        <p className="mt-0.5 text-size-caption leading-relaxed opacity-80">
          {t('checkpointChatBody', { label: first.checkpoint.label })}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-size-badge opacity-70">
          {first.timed_out && <span>{t('checkpointChatTimeout')}</span>}
          {rows.length > 1 && <span>{t('checkpointChatMore', { count: rows.length - 1 })}</span>}
        </div>
      </div>
      <Button size="auto"
        variant="bare"
        type="button"
        onClick={onHandle}
        className="mt-0.5 inline-flex flex-none items-center gap-1 rounded-lg bg-amber-500/15 px-2 py-1 text-size-caption font-medium text-amber-900 transition-colors hover:bg-amber-500/25 dark:text-amber-50"
      >
        {t('checkpointChatAction')}
        <ArrowUpRight className="h-3 w-3" />
      </Button>
    </div>
  )
}

export default BrowserCheckpointNotice
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
