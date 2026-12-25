// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Loader2, RefreshCw } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { useConfirm } from '@/hooks/use-confirm'

type TFn = (key: string, values?: Record<string, string | number>) => string
interface AuthUsageWindowView {
  name: string
  used?: number
  limit?: number
  amount?: number
  unit?: string
  display?: string
  balance?: number
  balanceText?: string
  resetSecs?: number
  span?: number
  resetsAt?: string | number
  aside?: boolean
  free?: boolean
}

interface AuthUsageActionView {
  id: string
  label: string
  confirm?: string
}

export interface AuthUsageView {
  provider: string
  plugin: string
  signedIn: boolean
  supported: boolean
  plan?: string
  user?: string
  until?: string | number
  renew?: string
  balance?: string
  error?: string
  windows: AuthUsageWindowView[]
  actions: AuthUsageActionView[]
}

interface Props {
  usage: AuthUsageView
  loading: boolean
  busy: boolean
  error?: string
  onRefresh: () => void
  onAction: (id: string) => void
}

const TIME_FMT = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

function formatTime(value: string | number): string {
  const t = new Date(value)
  return Number.isNaN(t.getTime()) ? String(value) : TIME_FMT.format(t)
}

function windowText(w: AuthUsageWindowView, t: TFn): string {
  if (w.balance !== undefined)
    return w.balanceText ?? t('remaining', { amount: `${w.balance}${w.unit ? ` ${w.unit}` : ''}` })
  if (w.used !== undefined) return `${w.used}%`
  if (w.amount !== undefined && w.limit !== undefined)
    return `${w.amount} / ${w.limit}${w.unit ? ` ${w.unit}` : ''}`
  return w.display ?? '—'
}

function resetText(w: AuthUsageWindowView, t: TFn): string {
  if (w.resetsAt !== undefined) return t('resetsAt', { time: formatTime(w.resetsAt) })
  if (w.resetSecs !== undefined)
    return t('resetsIn', { minutes: Math.max(1, Math.round(w.resetSecs / 60)) })
  return ''
}

export function PluginAuthUsageCard({ usage, loading, busy, error, onRefresh, onAction }: Props) {
  const t = useTranslations('admin.pluginAuthUsage') as unknown as TFn
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  return (
    <div className="space-y-2 rounded-lg bg-background p-2 text-label">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{t('planUsage')}</span>
          {usage.plan ? <span className="rounded bg-muted px-1.5 py-0.5">{usage.plan}</span> : null}
          {usage.user ? <span className="text-muted-foreground">{usage.user}</span> : null}
          {usage.balance ? <span>{t('balance', { amount: usage.balance })}</span> : null}
          {usage.until ? (
            <span className="text-muted-foreground">
              {t('until', { time: formatTime(usage.until) })}
            </span>
          ) : null}
        </div>
        <Button size="sm" variant="outline" onClick={onRefresh} disabled={loading || busy}>
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" aria-hidden />
          )}
          {t('refreshUsage')}
        </Button>
      </div>

      {error ? <p className="text-destructive">{error}</p> : null}
      {usage.error ? (
        <p className="text-destructive">{t('pluginReturned', { error: usage.error })}</p>
      ) : null}

      {usage.windows.length > 0 ? (
        <div className="space-y-1.5">
          {usage.windows.map((w, idx) => {
            const pct = typeof w.used === 'number' ? Math.min(100, Math.max(0, w.used)) : null
            return (
              <div key={`${w.name}-${idx}`} className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {w.name}
                    {w.aside ? (
                      <span className="text-muted-foreground">{t('notAffectRouting')}</span>
                    ) : null}
                    {w.free ? (
                      <span className="text-emerald-600 dark:text-emerald-400">
                        {t('freeQuota')}
                      </span>
                    ) : null}
                  </span>
                  <span className="text-muted-foreground">
                    {windowText(w, t)}
                    {resetText(w, t) ? ` · ${resetText(w, t)}` : ''}
                  </span>
                </div>
                {pct !== null ? (
                  <div className="h-1.5 overflow-hidden rounded-xs bg-muted">
                    <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      ) : !usage.error ? (
        <p className="text-muted-foreground">{t('noWindows')}</p>
      ) : null}

      {usage.actions.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {usage.actions.map((action) => (
            <Button
              key={action.id}
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={async () => {
                if (action.confirm && !(await confirm({ title: action.confirm }))) return
                onAction(action.id)
              }}
            >
              {action.label}
            </Button>
          ))}
        </div>
      ) : null}
      <ConfirmDialogRenderer />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
