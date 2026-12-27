// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import { createDateFormatter, formatWithDateFormatter } from '@/lib/date-format'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { UserPlus, Copy, Gift, Clock, Check, Users } from 'lucide-react'
import { ExternalLink } from '@/components/icons/lucide-safe'

import { apiOrThrow } from '@/lib/api'
import { copyTextToClipboard } from '@/lib/clipboard'
import { Loading, Badge, Button, Card, CardContent } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { Avatar } from '@/components/data/Avatar'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { buildInvitationCodeRegisterUrl } from '@ihui/shared'
import { SITE_ORIGIN } from '@/lib/site-origin'

const INVITATION_STATUS_KEYS: Record<'unused' | 'used' | 'expired', string> = {
  unused: 'status.unused',
  used: 'status.used',
  expired: 'status.expired',
}

interface Invitation {
  id: string
  code: string
  rewardInviter: number
  rewardInvitee: number
  status: 'unused' | 'used' | 'expired'
  expiresAt: string
}

interface Invitee {
  invitationId: string
  inviteeNickname: string | null
  inviteeEmail: string | null
  status: string
  rewardInviter: number
  rewardInvitee: number
  usedAt: string | null
  createdAt: string
}

const STATUS_STYLE: Record<Invitation['status'], string> = {
  unused: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  expired: 'bg-muted text-muted-foreground',
  used: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
}

type CopyTarget = { id: string; kind: 'code' | 'link' }

export default function InvitationsPage() {
  const t = useTranslations('invitations')
  const tc = useTranslations('common')
  const locale = useLocale()
  const qc = useQueryClient()
  const { ready, allow } = useAuthGate()

  const codesQ = useQuery({
    queryKey: ['invitations'],
    queryFn: () => apiOrThrow<{ list: Invitation[] }>('/api/invitations').then((d) => d.list ?? []),
    enabled: allow,
  })
  const inviteesQ = useQuery({
    queryKey: ['invitations', 'invitees'],
    queryFn: () =>
      apiOrThrow<{ list: Invitee[] }>('/api/invitations/invitees').then((d) => d.list ?? []),
    enabled: allow,
  })

  const genMut = useMutation({
    mutationFn: () =>
      apiOrThrow<{ invitation: Invitation }>('/api/invitations', { method: 'POST' }).then(
        (d) => d.invitation,
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['invitations'] }),
  })

  const [copied, setCopied] = React.useState<CopyTarget | null>(null)

  const handleCopy = async (text: string, target: CopyTarget) => {
    if (await copyTextToClipboard(text)) {
      setCopied(target)
      setTimeout(
        () => setCopied((c) => (c?.id === target.id && c.kind === target.kind ? null : c)),
        1500,
      )
    } else {
      setCopied(null)
    }
  }

  if (!ready) {
    return (
      <PageShell className="mx-auto w-full max-w-5xl">
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {tc('loading')}
        </div>
      </PageShell>
    )
  }

  if (!allow) {
    return (
      <PageShell className="mx-auto w-full max-w-5xl">
        <AuthGatePrompt message={t('loginRequired')} actionLabel={tc('login')} />
      </PageShell>
    )
  }

  const dateFmt = createDateFormatter(locale, 'yearMonthDayTime')

  const codes = codesQ.data ?? []
  const invitees = inviteesQ.data ?? []

  return (
    <PageShell className="mx-auto w-full max-w-5xl">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <UserPlus className="h-6 w-6 text-primary" />
            <h1 className="page-heading">{t('title')}</h1>
          </div>
          <p className="text-label text-muted-foreground">{t('subtitle')}</p>
        </div>
        <Button onClick={() => genMut.mutate()} disabled={genMut.isPending}>
          {genMut.isPending ? (
            <Loading iconOnly size="md" className="h-4 w-4" />
          ) : (
            <Gift className="h-4 w-4" />
          )}
          {t('generate')}
        </Button>
      </header>

      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-muted/40 px-3 py-2 text-label text-muted-foreground">
        <span>{t('otherWays')}</span>
        <Link
          href="/vip/referral"
          className="inline-flex items-center gap-1 text-primary hover:underline"
        >
          {t('vipReferral')}
          <ExternalLink className="h-3 w-3" />
        </Link>
        <Link
          href="/commission/plan"
          className="inline-flex items-center gap-1 text-primary hover:underline"
        >
          {t('distributionCenter')}
          <ExternalLink className="h-3 w-3" />
        </Link>
      </p>

      {genMut.isError && (
        <div className="text-label text-destructive">{toUserFriendlyMessage(genMut.error)}</div>
      )}

      <section className="space-y-3">
        <h2 className="section-title-sm text-muted-foreground">{t('myCodes')}</h2>
        {codesQ.isLoading ? (
          <div className="flex items-center justify-center py-10 text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
            {t('loading')}
          </div>
        ) : codesQ.error ? (
          <ErrorState
            message={t('loadError')}
            hint={toUserFriendlyMessage(codesQ.error)}
            onRetry={() => void codesQ.refetch()}
            retryLabel={tc('retry')}
          />
        ) : codes.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
            {codes.map((c) => {
              const inviteUrl = buildInvitationCodeRegisterUrl(c.code, SITE_ORIGIN)
              const disabled = c.status !== 'unused'
              const codeCopied = copied?.id === c.id && copied.kind === 'code'
              const linkCopied = copied?.id === c.id && copied.kind === 'link'
              return (
                <Card key={c.id} className="transition-colors hover:bg-accent">
                  <CardContent className="min-[640px]:p-3 space-y-2 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <code className="rounded bg-muted/50 px-2 py-0.5 font-mono text-body">
                        {c.code}
                      </code>
                      <Badge
                        variant="outline"
                        className={cn(
                          'h-auto border-transparent hover:bg-transparent',
                          cn(
                            'shrink-0 rounded-md px-2 py-0.5 text-label font-medium',
                            STATUS_STYLE[c.status],
                          ),
                        )}
                      >
                        {t(INVITATION_STATUS_KEYS[c.status]!)}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1 text-label text-muted-foreground">
                      <Gift className="h-3.5 w-3.5" />
                      {t('rewardValue', { inviter: c.rewardInviter, invitee: c.rewardInvitee })}
                    </div>
                    <div className="flex items-center gap-1 text-label text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" />
                      {t('expiresAt')}: {formatWithDateFormatter(c.expiresAt, dateFmt)}
                    </div>
                    <p
                      className="truncate rounded bg-muted/30 px-2 py-1 text-label text-muted-foreground"
                      data-tooltip={inviteUrl}
                    >
                      {inviteUrl}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => void handleCopy(c.code, { id: c.id, kind: 'code' })}
                        disabled={disabled}
                      >
                        {codeCopied ? (
                          <Check className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                        {codeCopied ? t('copied') : t('copy')}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => void handleCopy(inviteUrl, { id: c.id, kind: 'link' })}
                        disabled={disabled}
                      >
                        {linkCopied ? (
                          <Check className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                        {linkCopied ? t('copied') : t('copyLink')}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8 text-center">
            <Gift className="h-8 w-8 text-muted-foreground" />
            <p className="text-body text-muted-foreground">{t('emptyCodes')}</p>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-1.5 section-title-sm text-muted-foreground">
          <Users className="h-4 w-4" />
          {t('invitees')}
        </h2>
        {inviteesQ.isLoading ? (
          <div className="flex items-center justify-center py-10 text-muted-foreground">
            <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
            {t('loading')}
          </div>
        ) : inviteesQ.error ? (
          <ErrorState
            message={t('loadError')}
            hint={toUserFriendlyMessage(inviteesQ.error)}
            onRetry={() => void inviteesQ.refetch()}
            retryLabel={tc('retry')}
          />
        ) : invitees.length > 0 ? (
          <div className="overflow-hidden rounded-lg border">
            <div className="overflow-x-auto">
              <table className="w-full text-body">
                <thead className="bg-muted/40 text-label text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 text-left font-medium">{t('user')}</th>
                    <th className="px-4 py-2 text-left font-medium">{t('registeredAt')}</th>
                    <th className="px-4 py-2 text-left font-medium">{t('reward')}</th>
                  </tr>
                </thead>
                <tbody>
                  {invitees.map((u) => {
                    const name = u.inviteeNickname ?? u.inviteeEmail ?? '-'
                    return (
                      <tr key={u.invitationId} className="transition-colors hover:bg-accent/50">
                        <td className="px-4 py-2">
                          <div className="flex items-center gap-2">
                            <Avatar name={name ?? 'U'} size="xs" />
                            <span className="font-medium">{name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-2 text-muted-foreground">
                          {formatWithDateFormatter(u.usedAt ?? u.createdAt, dateFmt)}
                        </td>
                        <td className="px-4 py-2 text-muted-foreground">{u.rewardInvitee}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8 text-center">
            <Users className="h-8 w-8 text-muted-foreground" />
            <p className="text-body text-muted-foreground">{t('emptyInvitees')}</p>
          </div>
        )}
      </section>
    </PageShell>
  )
}
