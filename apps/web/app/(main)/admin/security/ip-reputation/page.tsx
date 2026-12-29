// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { confirmDialog } from '@/components/feedback'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Ban, Search, ShieldAlert, ShieldCheck } from 'lucide-react'
import {
  Loading,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  cn,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { ErrorState } from '@/components/common/ErrorState'
import {
  fetchIpReputation,
  blockIp,
  unblockIp,
  scoreClass,
  scoreLabel,
  DURATION_OPTIONS,
} from './helpers'
import { RowDeleteButton } from '@/components/common/row-delete-button'

const IP_REGEX = /^(\d{1,3}\.){3}\d{1,3}$/

const REASON_CLASS: Record<string, string> = {
  blacklisted: 'bg-red-500/10 text-red-600 dark:text-red-400',
  'tor-exit-node': 'bg-orange-500/10 text-orange-600 dark:text-orange-400',
  'known-proxy': 'bg-orange-500/10 text-orange-600 dark:text-orange-400',
  'datacenter-ip': 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
}

function reasonClass(reason: string): string {
  if (REASON_CLASS[reason]) return REASON_CLASS[reason]
  if (reason.startsWith('bad-events'))
    return 'bg-purple-500/10 text-purple-600 dark:text-purple-400'
  return 'bg-muted text-muted-foreground'
}

export default function IpReputationPage() {
  const t = useTranslations('admin.ipReputation')
  const qc = useQueryClient()
  const [ip, setIp] = React.useState('')
  const [queryIp, setQueryIp] = React.useState('')
  const tf = t as unknown as (key: string) => string
  const [duration, setDuration] = React.useState<number>(DURATION_OPTIONS[0]?.value ?? 3600)
  const [reason, setReason] = React.useState('')

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['admin', 'ip-reputation', queryIp],
    queryFn: () => fetchIpReputation(queryIp),
    enabled: !!queryIp,
  })

  const blocked = data?.reasons.includes('blacklisted') ?? false

  const blockMut = useMutation({
    mutationFn: () => blockIp({ ip: queryIp, duration, reason: reason.trim() || undefined }),
    onSuccess: () => {
      toast.success(t('blockSuccess'))
      setReason('')
      qc.invalidateQueries({ queryKey: ['admin', 'ip-reputation', queryIp] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const unblockMut = useMutation({
    mutationFn: () => unblockIp(queryIp),
    onSuccess: () => {
      toast.success(t('unblockSuccess'))
      qc.invalidateQueries({ queryKey: ['admin', 'ip-reputation', queryIp] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  function handleQuery() {
    const v = ip.trim()
    if (!IP_REGEX.test(v)) {
      toast.error(t('invalidIp'))
      return
    }
    setQueryIp(v)
  }

  const busy = isLoading || isFetching
  const mutPending = blockMut.isPending || unblockMut.isPending

  function handleBlock() {
    void confirmDialog({ title: t('blockConfirm') }).then((ok) => {
      if (ok) blockMut.mutate()
    })
  }
  function handleUnblock() {
    void confirmDialog({ title: t('unblockConfirm') }).then((ok) => {
      if (ok) unblockMut.mutate()
    })
  }

  return (
    <AdminPageContainer>
      <AdminPageHeading icon={ShieldAlert} title={t('title')} subtitle={t('subtitle')} />

      <div className="flex items-center gap-2">
        <SearchInput
          value={ip}
          onChange={(e) => setIp(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleQuery()
          }}
          placeholder={t('searchPlaceholder')}
          wrapperClassName="flex-1 max-w-sm"
        />
        <Button onClick={handleQuery} disabled={busy}>
          {busy ? <Loading iconOnly size="md" className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          {t('query')}
        </Button>
      </div>

      {queryIp && busy && !data && (
        <Card>
          <CardContent className="flex items-center justify-center py-8">
            <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />
          </CardContent>
        </Card>
      )}

      {queryIp && error && !data && (
        <Card>
          <CardContent>
            <ErrorState
              dense
              message={tf('loadFailed')}
              hint={toUserFriendlyMessage(error)}
              onRetry={() => void refetch()}
            />
          </CardContent>
        </Card>
      )}

      {queryIp && data && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="space-y-1.5">
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5" />
                  {queryIp}
                </CardTitle>
                <CardDescription>{t('overview')}</CardDescription>
              </div>
              <Badge variant="secondary">
                {data.source === 'live' ? t('sourceLive') : t('sourceCache')}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-baseline gap-3">
              <span
                className={cn(
                  'text-display min-[768px]:text-4xl font-bold tabular-nums',
                  scoreClass(data.score),
                )}
              >
                {data.score}
              </span>
              <span className={cn('text-body font-medium', scoreClass(data.score))}>
                {tf(scoreLabel(data.score))}
              </span>
            </div>
            <div className="space-y-2">
              <p className="text-body text-muted-foreground">{t('reasons')}</p>
              {data.reasons.length === 0 ? (
                <p className="text-body text-muted-foreground">{t('noReasons')}</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {data.reasons.map((r) => (
                    <Badge
                      key={r}
                      variant="outline"
                      className={cn('border-transparent', reasonClass(r))}
                    >
                      {r}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
          <CardFooter className="flex flex-wrap items-center gap-2">
            {blocked ? (
              <RowDeleteButton
                variant="destructive"
                size="default"
                tone="default"
                onClick={handleUnblock}
                disabled={mutPending || isFetching}
                loading={unblockMut.isPending}
              >
                {t('unblock')}
              </RowDeleteButton>
            ) : (
              <>
                <Select value={String(duration)} onValueChange={(v) => setDuration(Number(v))}>
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DURATION_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={String(o.value)}>
                        {tf(o.labelKey)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={t('blockReasonPlaceholder')}
                  className="min-w-40 flex-1"
                />
                <Button
                  variant="destructive"
                  onClick={handleBlock}
                  disabled={mutPending || isFetching}
                >
                  {blockMut.isPending ? (
                    <Loading iconOnly size="md" className="h-4 w-4" />
                  ) : (
                    <Ban className="h-4 w-4" />
                  )}
                  {t('block')}
                </Button>
              </>
            )}
          </CardFooter>
        </Card>
      )}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠