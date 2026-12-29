// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ShieldCheck, ShieldAlert } from 'lucide-react'
import { ChevronDown, ChevronUp } from '@/components/icons/lucide-safe'
import { toast } from '@/components/common/Toaster'
import { Card, CardContent, CardHeader, CardTitle, Button, StatusPill } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'
import { api } from './helpers'

interface AllowEntry {
  providerCode: string
  modelId: string
}
interface PaidPolicy {
  allowPaidChannels: boolean
  allowedModels: AllowEntry[]
  note: string
  updatedAt: string
  updatedBy: string
}
interface PolicyChannel {
  id: number
  name: string
  providerCode: string
  models: Array<{ modelId: string; displayName: string | null }>
}
interface PolicyData {
  policy: PaidPolicy
  channels: PolicyChannel[]
}

const KEY_SEP = '\u0000'
const entryKey = (providerCode: string, modelId: string) =>
  `${providerCode.toLowerCase()}${KEY_SEP}${modelId.toLowerCase()}`

export function AiPaidPolicyCard() {
  const t = useTranslations('admin.aiPaidPolicyCard')
  const qc = useQueryClient()
  const [expanded, setExpanded] = React.useState(false)
  const [search, setSearch] = React.useState('')
  const [draftAllow, setDraftAllow] = React.useState(false)
  const [draftSelected, setDraftSelected] = React.useState<Set<string>>(new Set())

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'ai-paid-channel-policy'],
    queryFn: () => api<PolicyData>('/api/admin/ai-paid-channel-policy'),
    staleTime: 10_000,
  })

  const saveMut = useMutation({
    mutationFn: () => {
      const allowedModels: AllowEntry[] = []
      for (const ch of data?.channels ?? []) {
        for (const m of ch.models) {
          if (draftSelected.has(entryKey(ch.providerCode, m.modelId))) {
            allowedModels.push({ providerCode: ch.providerCode, modelId: m.modelId })
          }
        }
      }
      return api('/api/admin/ai-paid-channel-policy', {
        method: 'PUT',
        body: JSON.stringify({
          allowPaidChannels: draftAllow,
          allowedModels,
        }),
      })
    },
    onSuccess: () => {
      toast.success(draftAllow ? t('savedAllow') : t('savedBlocked'))
      setExpanded(false)
      qc.invalidateQueries({ queryKey: ['admin', 'ai-paid-channel-policy'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  function openEditor() {
    const policy = data?.policy
    setDraftAllow(policy?.allowPaidChannels ?? false)
    setDraftSelected(
      new Set(
        (policy?.allowedModels ?? []).map((entry) => entryKey(entry.providerCode, entry.modelId)),
      ),
    )
    setSearch('')
    setExpanded(true)
  }

  function toggleModel(providerCode: string, modelId: string) {
    const key = entryKey(providerCode, modelId)
    setDraftSelected((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const policy = data?.policy
  const selectedCount = policy?.allowedModels.length ?? 0
  const isEnabled = Boolean(policy?.allowPaidChannels && selectedCount > 0)
  const keyword = search.trim().toLowerCase()
  const channels = (data?.channels ?? [])
    .map((ch) => {
      const models = keyword
        ? ch.models.filter(
            (m) =>
              m.modelId.toLowerCase().includes(keyword) ||
              (m.displayName ?? '').toLowerCase().includes(keyword) ||
              ch.name.toLowerCase().includes(keyword) ||
              ch.providerCode.toLowerCase().includes(keyword),
          )
        : ch.models
      return { ...ch, models }
    })
    .filter((ch) => ch.models.length > 0)
  const draftSelectedCount = draftSelected.size

  return (
    <Card className="border-line-container">
      <CardHeader className="px-4 pb-2 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-title">
            {isEnabled ? (
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-amber-600" />
            )}
            {t('title')}
            <StatusPill
              className={cn(
                'inline-flex items-center rounded-md px-2 py-0.5 text-size-caption font-normal',
                isEnabled
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                  : 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
              )}
            >
              {isEnabled ? t('authorized', { count: selectedCount }) : t('notAuthorized')}
            </StatusPill>
          </CardTitle>
          <Button
            variant="bare"
            type="button"
            onClick={() => (expanded ? setExpanded(false) : openEditor())}
            className="inline-flex items-center gap-1 rounded-md border border-line-container px-2.5 py-1 text-label text-foreground hover:bg-muted"
          >
            {expanded ? t('collapse') : t('configure')}
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-3 pt-1">
        <p className="text-label text-muted-foreground">{t('desc')}</p>
        {policy?.updatedAt && (
          <p className="mt-1 text-size-caption text-muted-foreground">
            {t('updatedAt', { time: new Date(policy.updatedAt).toLocaleString('zh-CN') })}
          </p>
        )}

        {expanded && (
          <div className="mt-3 space-y-3 rounded-lg bg-muted/40 p-3">
            {isLoading ? (
              <div className="text-label text-muted-foreground">{t('loadingChannels')}</div>
            ) : isError ? (
              <div className="space-y-2 rounded-md bg-background p-3 text-label text-destructive">
                <div>{error instanceof Error ? toUserFriendlyMessage(error) : t('loadFailed')}</div>
                <div className="flex flex-wrap items-center gap-3">
                  {error instanceof Error && error.message.includes('两步验证') && (
                    <Link
                      href="/settings/login-security"
                      className="text-foreground underline underline-offset-2"
                    >
                      {t('enable2fa')}
                    </Link>
                  )}
                  <Button
                    variant="bare"
                    type="button"
                    onClick={() => void refetch()}
                    className="rounded-md border border-line-container px-2.5 py-1 text-foreground hover:bg-muted"
                  >
                    {t('reload')}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-start gap-2 rounded-md bg-background p-2.5 text-label">
                  <input
                    id="paid-policy-allow"
                    type="checkbox"
                    className="mt-0.5 h-4 w-4"
                    checked={draftAllow}
                    onChange={(e) => setDraftAllow(e.target.checked)}
                  />
                  <label htmlFor="paid-policy-allow" className="cursor-pointer">
                    <span className="font-medium text-foreground">{t('allowLabel')}</span>
                    <span className="block text-size-caption text-muted-foreground">
                      {t('allowHint')}
                    </span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <SearchInput
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t('searchPlaceholder')}
                    aria-label={t('searchPlaceholder')}
                    wrapperClassName="min-w-[200px] flex-1"
                  />
                  <span className="text-size-caption text-muted-foreground">
                    {t('selectedCount', { count: draftSelectedCount })}
                  </span>
                </div>

                <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                  {channels.length === 0 ? (
                    <div className="rounded-md bg-background p-3 text-label text-muted-foreground">
                      {t('noMatch')}
                    </div>
                  ) : (
                    channels.map((ch) => (
                      <div key={ch.id} className="rounded-md bg-background p-2.5">
                        <div className="mb-1.5 flex flex-wrap items-center gap-2 text-label">
                          <span className="font-medium text-foreground">{ch.name}</span>
                          <span className="text-size-caption text-muted-foreground">
                            {ch.providerCode}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                          {ch.models.map((m) => {
                            const key = entryKey(ch.providerCode, m.modelId)
                            return (
                              <label
                                key={`${ch.id}-${m.modelId}`}
                                className="flex cursor-pointer items-center gap-1.5 text-label text-foreground"
                                data-tooltip={ch.name}
                              >
                                <input
                                  type="checkbox"
                                  className="h-3.5 w-3.5"
                                  checked={draftSelected.has(key)}
                                  onChange={() => toggleModel(ch.providerCode, m.modelId)}
                                />
                                <span>{m.modelId}</span>
                              </label>
                            )
                          })}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button
                    variant="bare"
                    type="button"
                    onClick={() => setExpanded(false)}
                    className="rounded-md border border-line-container px-3 py-1 text-label text-foreground hover:bg-background"
                  >
                    {t('cancel')}
                  </Button>
                  <Button
                    variant="bare"
                    type="button"
                    disabled={saveMut.isPending}
                    onClick={() => saveMut.mutate()}
                    className="rounded-md bg-cta px-3 py-1 text-label text-cta-foreground disabled:opacity-50"
                  >
                    {saveMut.isPending ? t('saving') : t('save')}
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
