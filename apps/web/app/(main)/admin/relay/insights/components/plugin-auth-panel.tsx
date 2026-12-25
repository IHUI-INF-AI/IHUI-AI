// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { KeyRound } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import { PluginAuthRow, type AuthProviderView, type PendingView } from './plugin-auth-row'
import type { AuthUsageView } from './plugin-auth-usage'

type TFn = (key: string, values?: Record<string, string | number>) => string

const LIST_KEY = ['admin', 'relay', 'plugin-auth-providers'] as const
const USAGE_KEY = ['admin', 'relay', 'plugin-auth-usage'] as const
const BASE = '/api/admin/relay/plugin-auth'

export function PluginAuthPanel() {
  const t = useTranslations('admin.pluginAuthPanel') as unknown as TFn
  const [methodPick, setMethodPick] = React.useState<Record<string, number>>({})
  const [inputs, setInputs] = React.useState<Record<string, Record<string, string>>>({})
  const [pending, setPending] = React.useState<Record<string, PendingView>>({})
  const [codes, setCodes] = React.useState<Record<string, string>>({})
  const [busy, setBusy] = React.useState('')
  const [err, setErr] = React.useState('')

  const q = useQuery({
    queryKey: LIST_KEY,
    queryFn: async () => {
      const r = await fetchApi<{ list: AuthProviderView[] }>(`${BASE}-providers`)
      if (!r.success) throw apiFailureToError(r)
      return r.data.list
    },
  })

  const hasSignedIn = (q.data ?? []).some((x) => x.serves && x.signedIn)
  const uq = useQuery({
    queryKey: USAGE_KEY,
    queryFn: async () => {
      const r = await fetchApi<{ list: AuthUsageView[] }>(`${BASE}-usage`)
      if (!r.success) throw apiFailureToError(r)
      return r.data.list
    },
    enabled: hasSignedIn,
    retry: false,
  })
  const usageByProvider = new Map((uq.data ?? []).map((u) => [u.provider, u]))

  const post = async <T,>(
    action: string,
    path: string,
    body: Record<string, unknown>,
  ): Promise<T | null> => {
    setBusy(action)
    setErr('')
    try {
      const r = await fetchApi<T>(`${BASE}/${path}`, { method: 'POST', body: JSON.stringify(body) })
      if (!r.success) throw apiFailureToError(r)
      return r.data
    } catch (e) {
      setErr(toFriendlyOr(e, t('failed')))
      return null
    } finally {
      setBusy('')
      void q.refetch()
      if (hasSignedIn) void uq.refetch()
    }
  }

  const runUsageAction = async (provider: string, id: string) => {
    const res = await post<{ message?: string; url?: string }>(
      `usage-action:${provider}`,
      'action',
      { provider, id },
    )
    if (res?.url) window.open(res.url, '_blank', 'noopener,noreferrer')
  }

  const runCheckin = async (provider: string) => {
    await post(`checkin:${provider}`, 'checkin', { provider })
  }

  const rowKey = (row: AuthProviderView) => `${row.provider}::${row.plugin}`

  const startLogin = async (row: AuthProviderView) => {
    const rk = rowKey(row)
    const data = await post<
      | { status: 'signed-in' }
      | {
          status: 'pending'
          url: string
          instructions?: string
          requiresCode: boolean
          plugin: string
        }
    >(`start:${rk}`, 'start', {
      provider: row.provider,
      plugin: row.plugin,
      methodIndex: methodPick[rk] ?? 0,
      inputs: inputs[rk] ?? {},
    })
    if (!data || data.status !== 'pending') return
    setPending((prev) => ({
      ...prev,
      [row.provider]: {
        url: data.url,
        ...(data.instructions ? { instructions: data.instructions } : {}),
        requiresCode: data.requiresCode,
        plugin: row.plugin,
      },
    }))
  }

  const completeLogin = async (provider: string) => {
    if (!pending[provider]) return
    const res = await post<{ status: string }>(`complete:${provider}`, 'complete', {
      provider,
      code: codes[provider] ?? '',
    })
    if (!res) return
    setPending((prev) => {
      const next = { ...prev }
      delete next[provider]
      return next
    })
    setCodes((prev) => ({ ...prev, [provider]: '' }))
  }

  const list = q.data ?? []
  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-3 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-body font-medium">
            <KeyRound className="h-4 w-4 text-muted-foreground" aria-hidden />
            {t('title')}
            <span className="rounded bg-muted px-2 py-0.5 text-label text-muted-foreground">
              {q.isLoading
                ? t('loading')
                : t('signedInCount', { count: list.filter((x) => x.serves && x.signedIn).length })}
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void q.refetch()}
            disabled={q.isFetching}
          >
            {t('refresh')}
          </Button>
        </div>

        {q.error ? (
          <p className="text-label text-destructive">{toUserFriendlyMessage(q.error)}</p>
        ) : null}
        {hasSignedIn && uq.error ? (
          <p className="text-label text-destructive">
            {t('usageFailed', { message: toUserFriendlyMessage(uq.error) })}
          </p>
        ) : null}
        {err ? <p className="text-label text-destructive">{err}</p> : null}
        {!q.isLoading && list.length === 0 ? (
          <p className="text-label text-muted-foreground">
            {t('empty')}
          </p>
        ) : null}

        <div className="space-y-2">
          {list.map((row) => {
            const rk = rowKey(row)
            return (
              <PluginAuthRow
                key={rk}
                row={row}
                methodIndex={methodPick[rk] ?? 0}
                methodInputs={inputs[rk] ?? {}}
                pending={pending[row.provider]}
                code={codes[row.provider] ?? ''}
                busy={busy.endsWith(`:${rk}`) || busy.endsWith(`:${row.provider}`)}
                starting={busy.endsWith(`start:${rk}`)}
                onMethodPick={(index) => setMethodPick((prev) => ({ ...prev, [rk]: index }))}
                onInput={(key, value) =>
                  setInputs((prev) => ({ ...prev, [rk]: { ...(prev[rk] ?? {}), [key]: value } }))
                }
                onUse={() =>
                  void post(`use:${rk}`, 'use', { provider: row.provider, plugin: row.plugin })
                }
                onLogout={() =>
                  void post(`logout:${row.provider}`, 'logout', { provider: row.provider })
                }
                onStart={() => void startLogin(row)}
                onCode={(value) => setCodes((prev) => ({ ...prev, [row.provider]: value }))}
                onComplete={() => void completeLogin(row.provider)}
                usage={row.serves ? usageByProvider.get(row.provider) : undefined}
                usageLoading={uq.isFetching}
                usageBusy={busy.startsWith('usage-action:') && busy.endsWith(`:${row.provider}`)}
                usageError={uq.error ? toUserFriendlyMessage(uq.error) : undefined}
                onRefreshUsage={() => void uq.refetch()}
                onUsageAction={(id) => void runUsageAction(row.provider, id)}
                onCheckin={() => void runCheckin(row.provider)}
                checkinBusy={busy === `checkin:${row.provider}`}
              />
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}