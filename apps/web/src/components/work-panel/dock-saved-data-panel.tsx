// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { KeyRound, Trash2 } from 'lucide-react'
import { Eye, EyeOff } from '@/components/icons/lucide-safe'
import { Button } from '@ihui/ui-react'
import {
  deleteDockedBrowserAutofill,
  deleteDockedBrowserPassword,
  listDockedBrowserSavedData,
  revealDockedBrowserPassword,
  type DockSavedAutofill,
  type DockSavedPassword,
} from '@/lib/tauri-bridge'

type Translate = (key: string, values?: Record<string, string | number>) => string

interface DockSavedDataPanelDeps {
  list?: typeof listDockedBrowserSavedData
  reveal?: typeof revealDockedBrowserPassword
  deletePassword?: typeof deleteDockedBrowserPassword
  deleteAutofill?: typeof deleteDockedBrowserAutofill
}

function formatOrigin(url: string): string {
  try {
    return new URL(url).host || url
  } catch {
    return url
  }
}

function formatLastUsed(ms: number | null | undefined): string {
  if (!ms || ms <= 0) return ''
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ms))
  } catch {
    return ''
  }
}

/** 停靠浏览器已保存密码与自动填充记录的逐条管理面板（内嵌在设置弹层里）。 */
export function DockSavedDataPanel({
  t,
  deps,
  refreshToken = 0,
}: {
  t: Translate
  deps?: DockSavedDataPanelDeps
  /** 外部批量清理等操作完成后递增，驱动面板重新读取最新资料。 */
  refreshToken?: number
}) {
  const list = deps?.list ?? listDockedBrowserSavedData
  const reveal = deps?.reveal ?? revealDockedBrowserPassword
  const deletePassword = deps?.deletePassword ?? deleteDockedBrowserPassword
  const deleteAutofill = deps?.deleteAutofill ?? deleteDockedBrowserAutofill

  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [feedback, setFeedback] = React.useState<{ ok: boolean; text: string } | null>(null)
  const [passwords, setPasswords] = React.useState<DockSavedPassword[]>([])
  const [autofill, setAutofill] = React.useState<DockSavedAutofill[]>([])
  const [revealed, setRevealed] = React.useState<Record<number, string>>({})
  const [busy, setBusy] = React.useState<string | null>(null)

  const refresh = React.useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    const res = await list()
    if (!res.ok) {
      setLoadError(
        res.error ? `${t('savedDataLoadFailed')}: ${res.error}` : t('savedDataLoadFailed'),
      )
      setPasswords([])
      setAutofill([])
    } else {
      setPasswords(res.passwords)
      setAutofill(res.autofill)
      setRevealed({})
    }
    setLoading(false)
  }, [list, t])

  React.useEffect(() => {
    void refresh()
  }, [refresh, refreshToken])

  const handleReveal = async (item: DockSavedPassword) => {
    if (revealed[item.id] !== undefined) {
      setRevealed((prev) => {
        const next = { ...prev }
        delete next[item.id]
        return next
      })
      return
    }
    setBusy(`reveal:${item.id}`)
    setFeedback(null)
    const res = await reveal(item.id)
    if (res.ok && res.password) {
      setRevealed((prev) => ({ ...prev, [item.id]: res.password as string }))
    } else {
      setFeedback({ ok: false, text: res.error || t('savedDataActionFailed', { error: '' }) })
    }
    setBusy(null)
  }

  const handleDeletePassword = async (item: DockSavedPassword) => {
    setBusy(`password:${item.id}`)
    setFeedback(null)
    const err = await deletePassword(item.id)
    if (err) {
      setFeedback({ ok: false, text: err })
    } else {
      setPasswords((prev) => prev.filter((row) => row.id !== item.id))
      setRevealed((prev) => {
        const next = { ...prev }
        delete next[item.id]
        return next
      })
      setFeedback({ ok: true, text: t('savedDataDeleted') })
    }
    setBusy(null)
  }

  const handleDeleteAutofill = async (item: DockSavedAutofill) => {
    const key = `${item.name}\u0000${item.value}`
    setBusy(`autofill:${key}`)
    setFeedback(null)
    const err = await deleteAutofill(item.name, item.value)
    if (err) {
      setFeedback({ ok: false, text: err })
    } else {
      setAutofill((prev) =>
        prev.filter((row) => !(row.name === item.name && row.value === item.value)),
      )
      setFeedback({ ok: true, text: t('savedDataDeleted') })
    }
    setBusy(null)
  }

  if (loading) {
    return (
      <div
        className="mt-2 rounded-xl border border-line-container bg-background/60 p-3 text-size-badge text-muted-foreground"
        data-testid="dock-saved-data-panel"
      >
        {t('savedDataLoading')}
      </div>
    )
  }

  if (loadError) {
    return (
      <div
        className="mt-2 rounded-xl border border-line-container bg-background/60 p-3"
        role="alert"
        data-testid="dock-saved-data-panel"
      >
        <div className="text-label text-danger">{loadError}</div>
        <Button
          type="button"
          size="2xs"
          variant="tertiary"
          className="mt-2"
          onClick={() => void refresh()}
        >
          {t('savedDataRetry')}
        </Button>
      </div>
    )
  }

  return (
    <div
      className="mt-2 space-y-3 rounded-xl border border-line-container bg-background/60 p-3"
      data-testid="dock-saved-data-panel"
    >
      {feedback ? (
        <div
          role={feedback.ok ? 'status' : 'alert'}
          className={
            feedback.ok ? 'text-size-badge text-muted-foreground' : 'text-size-badge text-danger'
          }
        >
          {feedback.text}
        </div>
      ) : null}

      <div>
        <div className="flex items-center gap-1.5 text-label font-medium text-foreground">
          <KeyRound aria-hidden="true" className="h-3.5 w-3.5" />
          {t('savedDataPasswordsTitle')}
          <span className="text-size-badge font-normal text-muted-foreground">
            {passwords.length}
          </span>
        </div>
        {passwords.length === 0 ? (
          <div className="mt-1.5 text-size-badge text-muted-foreground">
            {t('savedDataNoPasswords')}
          </div>
        ) : (
          <div className="mt-1.5 space-y-1.5">
            {passwords.map((item) => {
              const plain = revealed[item.id]
              const lastUsed = formatLastUsed(item.lastUsedMs)
              return (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-2 rounded-md bg-card px-2.5 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-label text-foreground">
                      {formatOrigin(item.originUrl)}
                    </div>
                    <div className="truncate text-size-badge text-muted-foreground">
                      {item.username || t('savedDataNoUsername')}
                      {lastUsed ? ` · ${t('savedDataLastUsed', { time: lastUsed })}` : ''}
                    </div>
                    {plain !== undefined ? (
                      <div className="mt-1 break-all font-mono text-size-badge text-foreground">
                        {plain}
                      </div>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      size="icon-2xs"
                      variant="icon-muted"
                      aria-label={
                        plain !== undefined
                          ? t('savedDataHidePassword')
                          : t('savedDataShowPassword')
                      }
                      disabled={busy === `reveal:${item.id}`}
                      onClick={() => void handleReveal(item)}
                    >
                      {plain !== undefined ? (
                        <EyeOff aria-hidden="true" />
                      ) : (
                        <Eye aria-hidden="true" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="icon-2xs"
                      variant="icon-muted"
                      aria-label={t('savedDataDeletePassword')}
                      disabled={busy === `password:${item.id}`}
                      onClick={() => void handleDeletePassword(item)}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div>
        <div className="flex items-center gap-1.5 text-label font-medium text-foreground">
          <span>{t('savedDataAutofillTitle')}</span>
          <span className="text-size-badge font-normal text-muted-foreground">
            {autofill.length}
          </span>
        </div>
        {autofill.length === 0 ? (
          <div className="mt-1.5 text-size-badge text-muted-foreground">
            {t('savedDataNoAutofill')}
          </div>
        ) : (
          <div className="mt-1.5 space-y-1.5">
            {autofill.map((item) => {
              const key = `${item.name}\u0000${item.value}`
              const lastUsed = formatLastUsed(item.lastUsedMs)
              return (
                <div
                  key={key}
                  className="flex items-start justify-between gap-2 rounded-md bg-card px-2.5 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-label text-foreground">
                      {item.name || t('savedDataAutofillField')}
                    </div>
                    <div className="break-all text-size-badge text-muted-foreground">
                      {item.value}
                    </div>
                    {lastUsed ? (
                      <div className="text-size-badge text-muted-foreground">
                        {t('savedDataLastUsed', { time: lastUsed })}
                      </div>
                    ) : null}
                  </div>
                  <Button
                    type="button"
                    size="icon-2xs"
                    variant="icon-muted"
                    aria-label={t('savedDataDeleteAutofill')}
                    disabled={busy === `autofill:${key}`}
                    onClick={() => void handleDeleteAutofill(item)}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className="text-size-badge text-muted-foreground">{t('savedDataHint')}</div>
    </div>
  )
}
