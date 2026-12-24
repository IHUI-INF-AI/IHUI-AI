// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { Cpu } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import {
  PluginPiRow,
  type PiLoginSnapshot,
  type PiModelView,
  type PiProviderView,
} from './plugin-pi-row'

interface PiProviderList {
  providers: PiProviderView[]
  errors: { plugin: string; error: string }[]
}

type TFn = (key: string, values?: Record<string, string | number>) => string
const BASE = '/api/admin/relay/pi-providers'

export function PluginPiPanel() {
  const t = useTranslations('admin.relayPluginPi') as unknown as TFn
  const [busy, setBusy] = React.useState('')
  const [err, setErr] = React.useState('')
  const [notice, setNotice] = React.useState('')
  const [logins, setLogins] = React.useState<Record<string, PiLoginSnapshot>>({})
  const [answers, setAnswers] = React.useState<Record<string, string>>({})

  const q = useQuery({
    queryKey: ['admin', 'relay', 'pi-providers'],
    queryFn: async () => {
      const r = await fetchApi<PiProviderList>(BASE)
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
  })

  const post = async <T,>(
    action: string,
    path: string,
    body: Record<string, unknown> = {},
  ): Promise<T | null> => {
    setBusy(action)
    setErr('')
    setNotice('')
    try {
      const r = await fetchApi<T>(`${BASE}${path}`, { method: 'POST', body: JSON.stringify(body) })
      if (!r.success) throw apiFailureToError(r)
      return r.data
    } catch (e) {
      setErr(toFriendlyOr(e, t('opFailed')))
      return null
    } finally {
      setBusy('')
    }
  }

  const start = async (id: string) => {
    const snap = await post<PiLoginSnapshot>(
      `start:${id}`,
      `/${encodeURIComponent(id)}/login/start`,
    )
    if (!snap) return
    setLogins((prev) => ({ ...prev, [id]: snap }))
    if (snap.status === 'done') void q.refetch()
  }

  const answer = async (id: string) => {
    const value = (answers[id] ?? '').trim()
    if (!value) return
    const snap = await post<PiLoginSnapshot>(
      `answer:${id}`,
      `/${encodeURIComponent(id)}/login/answer`,
      { value },
    )
    if (!snap) return
    setLogins((prev) => ({ ...prev, [id]: snap }))
    setAnswers((prev) => ({ ...prev, [id]: '' }))
    if (snap.status === 'done') void q.refetch()
  }

  const logout = async (id: string) => {
    const ok = await post<{ removed: boolean }>(`logout:${id}`, `/${encodeURIComponent(id)}/logout`)
    if (!ok) return
    setNotice(ok.removed ? t('loggedOut', { id }) : t('noCredentials', { id }))
    await q.refetch()
  }

  const refreshModels = async (id: string) => {
    const data = await post<{ models: PiModelView[] }>(
      `models:${id}`,
      `/${encodeURIComponent(id)}/models/refresh`,
    )
    if (!data) return
    setNotice(t('modelsRefreshed', { id, count: data.models.length }))
    await q.refetch()
  }

  const runTest = async (id: string) => {
    const res = await post<{ ok: boolean; status: number; body: unknown }>(
      `test:${id}`,
      `/${encodeURIComponent(id)}/test`,
      { prompt: 'ping' },
    )
    if (res)
      setNotice(t('testReturned', { id, status: res.status, body: JSON.stringify(res.body).slice(0, 160) }))
  }

  const providers = q.data?.providers ?? []
  const errors = q.data?.errors ?? []

  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-3 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-body font-medium">
            <Cpu className="h-4 w-4 text-muted-foreground" aria-hidden />
            {t('piProviders')}
            <span className="rounded bg-muted px-2 py-0.5 text-label text-muted-foreground">
              {q.isLoading ? t('loading') : t('providerCount', { count: providers.length })}
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              void post('refresh', '/refresh').then(() => q.refetch())
            }}
            disabled={busy === 'refresh'}
          >
            {t('rescan')}
          </Button>
        </div>

        {err ? <p className="text-label text-destructive">{err}</p> : null}
        {notice ? <p className="text-label text-muted-foreground">{notice}</p> : null}
        {q.error ? (
          <p className="text-label text-destructive">{toUserFriendlyMessage(q.error)}</p>
        ) : null}
        {errors.map((item) => (
          <p key={`${item.plugin}:${item.error}`} className="text-label text-muted-foreground">
            {t('pluginWarn', { plugin: item.plugin, error: item.error })}
          </p>
        ))}
        {!q.isLoading && providers.length === 0 ? (
          <p className="text-label text-muted-foreground">
            {t('emptyPi')}
          </p>
        ) : null}

        <div className="space-y-2">
          {providers.map((p) => (
            <PluginPiRow
              key={p.id}
              provider={p}
              {...(logins[p.id] ? { login: logins[p.id] } : {})}
              answer={answers[p.id] ?? ''}
              busy={busy}
              onAnswerChange={(value) => setAnswers((prev) => ({ ...prev, [p.id]: value }))}
              onStart={() => void start(p.id)}
              onAnswer={() => void answer(p.id)}
              onLogout={() => void logout(p.id)}
              onRefreshModels={() => void refreshModels(p.id)}
              onTest={() => void runTest(p.id)}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  )
}