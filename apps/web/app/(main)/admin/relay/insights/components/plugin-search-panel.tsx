// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { Puzzle } from 'lucide-react'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import {
  PluginSearchRow,
  type PluginSearchApiView,
  type PluginSearchDraft,
  type PluginSearchResult,
} from './plugin-search-row'

type TFn = (key: string, values?: Record<string, string | number>) => string

const LIST_KEY = ['admin', 'relay', 'plugin-search-apis'] as const
const BASE = '/api/admin/relay/plugin-search-apis'
const EMPTY_DRAFT: PluginSearchDraft = { key: '', url: '', query: '' }

export function PluginSearchPanel() {
  const t = useTranslations('admin.pluginSearchPanel') as unknown as TFn
  const [drafts, setDrafts] = React.useState<Record<string, PluginSearchDraft>>({})
  const [results, setResults] = React.useState<Record<string, PluginSearchResult[]>>({})
  const [busyKey, setBusyKey] = React.useState('')
  const [err, setErr] = React.useState('')

  const q = useQuery({
    queryKey: LIST_KEY,
    queryFn: async () => {
      const r = await fetchApi<{ list: PluginSearchApiView[] }>(BASE)
      if (!r.success) throw apiFailureToError(r)
      return r.data.list
    },
  })

  const draftOf = (key: string) => drafts[key] ?? EMPTY_DRAFT
  const patchDraft = (key: string, patch: Partial<PluginSearchDraft>) => {
    setDrafts((prev) => ({ ...prev, [key]: { ...draftOf(key), ...patch } }))
  }

  const call = async (
    key: string,
    path: string,
    body: Record<string, unknown>,
  ): Promise<unknown> => {
    setBusyKey(key)
    setErr('')
    try {
      const r = await fetchApi<unknown>(`${BASE}/${path}`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
      if (!r.success) throw apiFailureToError(r)
      return r.data
    } catch (e) {
      setErr(toFriendlyOr(e, t('failed')))
      return null
    } finally {
      setBusyKey('')
      void q.refetch()
    }
  }

  const configure = async (
    api: PluginSearchApiView,
    patch: { enabled?: boolean; key?: string; url?: string },
  ) => {
    const body: Record<string, unknown> = { id: api.key }
    if (patch.enabled !== undefined) body.enabled = patch.enabled
    if (patch.key) body.key = patch.key
    if (patch.url !== undefined && api.urlMode) body.url = patch.url
    if (!(await call(api.key, 'configure', body))) return
    setDrafts((prev) => ({
      ...prev,
      [api.key]: { ...draftOf(api.key), key: '', url: api.urlMode ? draftOf(api.key).url : '' },
    }))
  }

  const runTest = async (api: PluginSearchApiView) => {
    const query = draftOf(api.key).query.trim()
    if (!query) return
    const data = (await call(api.key, 'test', { id: api.key, query, count: 5 })) as {
      results: PluginSearchResult[]
    } | null
    if (data) setResults((prev) => ({ ...prev, [api.key]: data.results }))
  }

  const list = q.data ?? []
  return (
    <Card>
      <CardContent className="min-[640px]:p-3 space-y-3 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-body font-medium">
            <Puzzle className="h-4 w-4 text-muted-foreground" aria-hidden />
            {t('title')}
            <span className="rounded bg-muted px-2 py-0.5 text-label text-muted-foreground">
              {q.isLoading
                ? t('loading')
                : t('enabledCount', {
                    enabled: list.filter((x) => x.enabled).length,
                    total: list.length,
                  })}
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
        {err ? <p className="text-label text-destructive">{err}</p> : null}
        {!q.isLoading && list.length === 0 ? (
          <p className="text-label text-muted-foreground">
            {t('empty')}
          </p>
        ) : null}

        <div className="space-y-2">
          {list.map((api) => (
            <PluginSearchRow
              key={api.key}
              api={api}
              draft={draftOf(api.key)}
              rows={results[api.key]}
              busy={busyKey === api.key}
              onDraft={(patch) => patchDraft(api.key, patch)}
              onConfigure={(patch) => void configure(api, patch)}
              onRemove={() => void call(api.key, 'remove', { id: api.key })}
              onTest={() => void runTest(api)}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  )
}