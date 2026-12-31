// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { libraryRequest } from './agent-library-types'

interface RemoteMagpieQuotaCard {
  id: string
  name: string
  provider: string
  kind: string
  plan: string
  status: string
  remainingPercent: number | null
  usedPercent: number | null
  resetsAt: string | null
  window: string | null
  note: string | null
}

type TFn = (key: string, values?: Record<string, string | number>) => string
export interface RemoteMagpieView {
  id: string
  name: string
  baseUrl: string
  rootUrl: string
  enabled: boolean
  exposed: number
  models: string[]
}

/** 单个远程 Magpie Provider 卡片：展示模型摘要，按需读取/刷新远端配额。 */
export function RelayRemoteMagpieCard({ p }: { p: RemoteMagpieView }) {
  const t = useTranslations('admin.relayRemoteMagpie') as unknown as TFn
  const [state, setState] = React.useState<{
    loading: boolean
    cards: RemoteMagpieQuotaCard[]
    loaded: boolean
    error: string
  }>({ loading: false, cards: [], loaded: false, error: '' })

  const loadQuota = async (refresh: boolean) => {
    setState((prev) => ({ ...prev, loading: true, error: '' }))
    try {
      const path = `/api/admin/relay/magpie-remote/${encodeURIComponent(p.id)}/quotas`
      const result = await libraryRequest<{ cards: RemoteMagpieQuotaCard[] }>(
        refresh ? `${path}/refresh` : path,
        refresh
          ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }
          : undefined,
      )
      setState({ loading: false, cards: result.cards, loaded: true, error: '' })
    } catch (e) {
      setState((prev) => ({
        ...prev,
        loading: false,
        loaded: true,
        error: toFriendlyOr(e, t('quotaFetchFailed')),
      }))
    }
  }

  return (
    <div className="space-y-1 rounded-lg bg-muted-soft p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-body font-medium">{p.name}</span>
        <span className="text-label text-muted-foreground">{p.id}</span>
        <span className="text-label text-muted-foreground">{p.enabled ? t('enabled') : t('disabled')}</span>
      </div>
      <p className="truncate text-label text-muted-foreground">{p.rootUrl || p.baseUrl}</p>
      <p className="text-label text-muted-foreground">
        {t('discovered', {
          exposed: p.exposed,
          preview: p.models.length > 0 ? t('preview', { list: p.models.slice(0, 4).join(t('listSep')) }) : '',
          more: p.models.length > 4 ? t('more', { count: p.models.length }) : '',
        })}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => void loadQuota(false)}
          disabled={state.loading}
        >
          {t('viewQuota')}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => void loadQuota(true)}
          disabled={state.loading}
        >
          {t('refreshQuota')}
        </Button>
        {state.loading ? <span className="text-label text-muted-foreground">{t('loading')}</span> : null}
      </div>
      {state.error ? <p className="text-label text-destructive">{state.error}</p> : null}
      {state.cards.length > 0 ? (
        <ul className="space-y-1 text-label text-muted-foreground">
          {state.cards.slice(0, 6).map((c) => (
            <li key={c.id}>
              {c.name}
              {c.plan ? t('planSuffix', { plan: c.plan }) : ''}
              {c.remainingPercent !== null
                ? t('remaining', { percent: c.remainingPercent })
                : c.usedPercent !== null
                  ? t('used', { percent: c.usedPercent })
                  : ''}
              {c.resetsAt ? t('resets', { time: c.resetsAt }) : ''}
              {c.note ? t('noteSuffix', { note: c.note }) : ''}
            </li>
          ))}
        </ul>
      ) : state.loaded && !state.loading && !state.error ? (
        <p className="text-label text-muted-foreground">{t('emptyQuota')}</p>
      ) : null}
    </div>
  )
}