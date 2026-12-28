// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Button } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'

interface ActivePairCode {
  code: string
  expiresAt: number
  deviceId: string
  deviceName: string
}

interface RemoteAssistCodeCardProps {
  show: boolean
  tr: (key: string, values?: Record<string, string | number>) => string
}

/**
 * 被控电脑端的协助码展示：轮询当前账号最新有效协助码并显示剩余有效时间，
 * 便于另一账号的用户直接输入连接；没有有效码时不占位。
 */
export function RemoteAssistCodeCard({ show, tr }: RemoteAssistCodeCardProps) {
  const [active, setActive] = React.useState<ActivePairCode | null>(null)
  const [now, setNow] = React.useState(() => Date.now())
  const [copied, setCopied] = React.useState(false)

  React.useEffect(() => {
    if (!show) {
      setActive(null)
      return
    }
    let alive = true
    const load = async () => {
      try {
        const res = await fetchApi<ActivePairCode | null>('/remote/pair-code/active')
        if (!alive) return
        if (res.success && res.data && res.data.expiresAt > Date.now()) {
          setActive(res.data)
        } else {
          setActive(null)
        }
      } catch {
        // 静默忽略：协助码是辅助信息，不打断主连接流程
      }
    }
    void load()
    const poll = window.setInterval(() => void load(), 5000)
    const tick = window.setInterval(() => setNow(Date.now()), 1000)
    return () => {
      alive = false
      window.clearInterval(poll)
      window.clearInterval(tick)
    }
  }, [show])

  const remaining = active ? Math.max(0, Math.ceil((active.expiresAt - now) / 1000)) : 0
  if (!show || !active || remaining <= 0) return null

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(active.code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // 浏览器拒绝剪贴板权限时仍可直接手动选中复制
    }
  }

  const deviceLabel = active.deviceName || active.deviceId

  return (
    <section
      aria-label={tr('assistCodeTitle')}
      className="flex flex-col gap-2 rounded-xl border border-line-container bg-card p-3 text-body text-black/75 dark:text-white/80"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="font-medium">{tr('assistCodeTitle')}</span>
          {deviceLabel ? (
            <span className="text-label text-black/55 dark:text-white/55">{deviceLabel}</span>
          ) : null}
        </div>
        <span className="text-label text-black/55 dark:text-white/55" aria-live="polite">
          {tr('assistCodeExpires', { sec: remaining })}
        </span>
      </div>
      <div className="flex flex-wrap items-start gap-4">
        <div
          className="inline-flex shrink-0 rounded-lg border border-line-container bg-white p-2"
          aria-label={tr('assistCodeTitle')}
          role="img"
        >
          <QRCodeSVG value={active.code} size={104} level="M" bgColor="#ffffff" fgColor="#111111" />
        </div>
        <div className="flex min-w-[200px] flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <code
              className="select-all rounded-lg border border-line-container-strong px-3 py-1.5 text-display font-semibold tracking-[0.3em]"
              aria-label={tr('assistCodeTitle')}
            >
              {active.code}
            </code>
            <Button
              variant="outline"
              size="xs"
              onClick={() => void copy()}
              className="gap-0 border-line-container-strong text-[length:inherit] shadow-none hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-white/5"
            >
              {copied ? tr('assistCodeCopied') : tr('assistCodeCopy')}
            </Button>
          </div>
          <p className="text-label leading-relaxed text-black/60 dark:text-white/60">
            {tr('assistCodeDesc')}
          </p>
        </div>
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
