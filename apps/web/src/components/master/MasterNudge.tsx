// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管主动开口（2026-12-05 立）。
 *
 * 审计里最刺眼的一条：总管只在被问的时候说话，事情卡住了它也沉默。
 * 这里补的是「它先说一句」——两件真会卡住用户的事：
 *  1. 删除申请压着（待确认 > 0）：审批不过，总管动不了手；
 *  2. 本会话派出去的任务 24 小时内失败过：用户可能已经关掉页面走了。
 *
 * 不做第三件（长时间没动静的搭话）：那是噪音，不是提醒。
 * 数据全部复用现成接口，不新开后端：
 *  - 待确认：useMasterPendingCount()（与侧栏角标、托盘徽章同一份）
 *  - 失败：GET /api/agent-registry/runs?sessionId=…&status=failed&limit=1
 */

import * as React from 'react'
import { Bot, ShieldAlert } from 'lucide-react'

import { useMasterPendingCount } from '@/hooks/use-master-pending-count'
import { cn } from '@/lib/utils'
import type { MasterRunView } from './master-types'
import { stripInternalIds } from './master-utils'

const POLL_MS = 30_000
const FAILED_WINDOW_MS = 24 * 60 * 60 * 1000

interface ApiBody<T> {
  code: number
  message?: string
  data?: T
}

async function api<T>(path: string): Promise<T> {
  const response = await fetch(path, {
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  })
  const body = (await response.json().catch(() => ({}))) as ApiBody<T>
  if (!response.ok || body.code !== 0 || body.data === undefined) {
    throw new Error(body.message || '请求失败')
  }
  return body.data
}

function reasonOf(run: MasterRunView): string {
  const raw = (run.errorMessage ?? '').trim()
  if (!raw) return ''
  const oneLine = raw.replace(/\s+/g, ' ')
  return oneLine.length > 48 ? `${oneLine.slice(0, 48)}…` : oneLine
}

interface NudgeProps {
  tone: 'gold' | 'red'
  icon: typeof Bot
  title: string
  body: string
  className?: string
}

/**
 * 一条「留言」而不是一条「状态」：第一人称、说清后果、指明去处。
 * 不给跳转按钮 —— 这个组件同时活在主窗口、420×640 悬浮窗和移动端，
 * 同一个按钮在三种宿主里的导航语义不一样，先不引这个坑；文案里写明去哪。
 */
function Nudge({ tone, icon: Icon, title, body, className }: NudgeProps) {
  return (
    <div
      className={cn(
        'mx-4 mb-1.5 flex gap-2 rounded-lg border border-master-soft-4 px-2.5 py-2',
        tone === 'gold' ? 'bg-master-gold-soft' : 'bg-master-red-soft',
        className,
      )}
    >
      <Icon
        className={cn(
          'mt-[1px] h-3.5 w-3.5 shrink-0',
          tone === 'gold' ? 'text-master-gold' : 'text-master-red',
        )}
        aria-hidden
      />
      <div className="min-w-0">
        <p
          className={cn(
            'text-[11px] font-medium leading-4',
            tone === 'gold' ? 'text-master-gold' : 'text-master-red',
          )}
        >
          {title}
        </p>
        <p className="mt-0.5 break-words text-[11px] leading-4 text-master-ink-muted">{body}</p>
      </div>
    </div>
  )
}

export interface MasterNudgeProps {
  /** 当前总管会话；为空时不查失败任务（待确认是全局量，照常显示）。 */
  sessionId?: string
  className?: string
}

export function MasterNudge({ sessionId, className }: MasterNudgeProps) {
  const pending = useMasterPendingCount()
  const [failed, setFailed] = React.useState<MasterRunView | null>(null)

  React.useEffect(() => {
    if (!sessionId) {
      setFailed(null)
      return
    }
    let cancelled = false
    let timer: number | undefined

    const load = async () => {
      try {
        const data = await api<{ items?: MasterRunView[] }>(
          `/api/agent-registry/runs?sessionId=${encodeURIComponent(sessionId)}&status=failed&limit=1&excludeHidden=1`,
        )
        if (cancelled) return
        const item = (data.items ?? [])[0]
        const at = item ? Date.parse(item.createdAt) : Number.NaN
        const fresh = Boolean(item) && Number.isFinite(at) && Date.now() - at <= FAILED_WINDOW_MS
        if (fresh && item) setFailed(item)
        else setFailed(null)
      } catch {
        // 取不到就保持上一轮：一条已经说过的提醒，不该因为一次网络抖动突然消失。
      }
    }

    const start = () => {
      if (timer !== undefined) return
      void load()
      timer = window.setInterval(() => void load(), POLL_MS)
    }
    const stop = () => {
      if (timer === undefined) return
      window.clearInterval(timer)
      timer = undefined
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        start()
        void load()
      } else {
        stop()
      }
    }

    start()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancelled = true
      stop()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [sessionId])

  const pendingCount = pending ?? 0

  if (pendingCount > 0) {
    return (
      <Nudge
        tone="gold"
        icon={ShieldAlert}
        title="有件事卡在我这了"
        body={`压着 ${pendingCount} 件删除申请，你不点头我不能动手。去主窗口「待你确认」处理一下。`}
        className={className}
      />
    )
  }

  if (failed) {
    const title = stripInternalIds(failed.goal || failed.definitionName || '') || '刚才那件'
    const reason = reasonOf(failed)
    return (
      <Nudge
        tone="red"
        icon={Bot}
        title="刚才那件没跑成"
        body={`「${title}」没跑成${reason ? `：${reason}` : ''}。细节在「我的任务」里，要我换个做法也可以直接说。`}
        className={className}
      />
    )
  }

  return null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
