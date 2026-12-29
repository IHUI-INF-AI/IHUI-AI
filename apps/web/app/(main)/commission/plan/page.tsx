// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Gift, Users, TrendingUp, Clock, Copy, Check, Crown } from 'lucide-react'

import { getOverview, getCommissionRates } from '@ihui/api-client'
import { buildInviteRegisterUrl } from '@ihui/shared'
import { Loading, Button, Card, CardContent, CardHeader, CardTitle, Input, StatusPill } from '@ihui/ui-react'
import { Avatar, StatCard } from '@/components/data'
import { AuthGatePrompt } from '@/components/common'
import { MoneyNumberText } from '@/components/common/MoneyNumberText'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { formatYuanMoneyNumber, formatYuanMoneyNumberCount } from '@/lib/display-currency'
import { formatDateTimeYmdHm } from '@/lib/format'
import { SITE_ORIGIN } from '@/lib/site-origin'
import { copyTextToClipboard } from '@/lib/clipboard'
import { apiOrThrow, unwrapApiResult } from '@/lib/api'

const RULES = [
  { key: 'rule1', titleKey: 'rule1Title' },
  { key: 'rule2', titleKey: 'rule2Title' },
  { key: 'rule3', titleKey: 'rule3Title' },
]

interface InvitedRow {
  id: string
  username: string
  nickname: string | null
  avatar: string | null
  createdAt: string
}

interface InvitedData {
  list: InvitedRow[]
  total: number
}

export default function CommissionPlanPage() {
  const t = useTranslations('commissionPlan')
  // 分佣比例真值的空态/标题取自跨端共享词条(shared 词包,web 端由 i18n-provider 深合并)
  const te = useTranslations('earnCommission')
  const ti = useTranslations('invite')
  const tn = useTranslations('nav')
  const locale = useLocale()
  const [copied, setCopied] = React.useState(false)
  // 登录态门:未就绪不闪「请先登录」,未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const overviewQ = useQuery({
    queryKey: ['commission', 'plan', 'overview'],
    queryFn: () => unwrapApiResult(getOverview()),
    enabled: allow,
  })
  const invitedQ = useQuery({
    queryKey: ['commission', 'plan', 'invited-users'],
    queryFn: () => apiOrThrow<InvitedData>('/api/distribution/invited-users?page=1&pageSize=10'),
    enabled: allow,
  })
  // GET /distribution/commission-rates 同挂 distributionRoutes 的 authenticate preHandler ⇒ 挡门后
  const ratesQ = useQuery({
    queryKey: ['commission', 'plan', 'rates'],
    queryFn: () => unwrapApiResult(getCommissionRates()),
    enabled: allow,
  })

  const loading = overviewQ.isLoading
  const inviteCode = overviewQ.data?.inviteCode ?? ''
  // 邀请码以 overview 为准（与 RN/小程序同一真值），链接统一用共享拼法生成。
  const inviteUrl = inviteCode ? buildInviteRegisterUrl(inviteCode, SITE_ORIGIN) : ''
  const invitedRows = invitedQ.data?.list ?? []
  // 空态/错误态都不以硬编比例顶位:键与值原样取自 system_configs(category=distribution)
  const rateRows = Object.entries(ratesQ.data?.rates ?? {}).map(([level, rate]) => ({
    level,
    rate: String(rate ?? ''),
  }))

  const stats = [
    {
      label: t('totalInvites'),
      value: String(overviewQ.data?.invitedCount ?? 0),
      icon: Users,
    },
    {
      label: t('totalEarnings'),
      value: overviewQ.error ? '—' : undefined,
      valueCents: overviewQ.error ? undefined : (overviewQ.data?.totalCommission ?? 0),
      icon: TrendingUp,
    },
    {
      label: t('pendingSettlement'),
      value: overviewQ.error ? '—' : undefined,
      valueCents: overviewQ.error ? undefined : (overviewQ.data?.pendingCommission ?? 0),
      icon: Clock,
    },
  ]

  const handleCopy = async () => {
    if (!inviteUrl) return
    const ok = await copyTextToClipboard(inviteUrl)
    if (!ok) return
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-4 py-4">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 page-heading">
          <Gift className="h-7 w-7 text-primary" />
          {t('title')}
        </h1>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>

      {!ready ? (
        <div className="flex justify-center py-10">
          <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />
        </div>
      ) : allow ? (
        <>
          <div className="grid grid-cols-1 gap-3 min-[768px]:grid-cols-3">
            {stats.map((s) => (
              <StatCard
                key={s.label}
                title={s.label}
                value={
                  s.valueCents !== undefined ? (
                    <MoneyNumberText
                      value={s.valueCents}
                      format={formatYuanMoneyNumber}
                      formatCount={formatYuanMoneyNumberCount}
                      tone="money"
                    />
                  ) : (
                    s.value
                  )
                }
                icon={s.icon}
                loading={loading}
              />
            ))}
          </div>

          <Card>
            <CardContent className="min-[640px]:p-3 space-y-4 p-3">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <Gift className="h-4 w-4 text-primary" />
                  {t('inviteTitle')}
                </h2>
                {inviteCode && (
                  <StatusPill className="rounded-md bg-cta/10 px-2.5 py-0.5 text-label font-medium text-primary">
                    {t('inviteCode')}: {inviteCode}
                  </StatusPill>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={inviteUrl}
                  placeholder={t('inviteLinkPlaceholder')}
                  className="h-9 flex-1 rounded-md border border-line-container bg-muted/40 px-3 text-body text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                />
                <Button onClick={handleCopy} disabled={!inviteUrl}>
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? t('copied') : t('copy')}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="h-4 w-4 text-primary" />
                  {ti('sectionTitle')}
                </CardTitle>
                <Link href="/distribution/team" className="text-body text-primary hover:underline">
                  {tn('distributionTeam')}
                </Link>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {invitedQ.isLoading ? (
                <div className="flex justify-center py-4">
                  <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />
                </div>
              ) : invitedQ.isError ? (
                <p className="text-label text-destructive">
                  {toFriendlyOr(invitedQ.error, ti('empty'))}
                </p>
              ) : invitedRows.length === 0 ? (
                <p className="text-label text-muted-foreground">{ti('empty')}</p>
              ) : (
                <ul className="">
                  {invitedRows.map((u) => (
                    <li key={u.id} className="flex items-center gap-2 py-2.5">
                      <Avatar
                        src={u.avatar ?? undefined}
                        name={u.nickname ?? u.username ?? undefined}
                        size="xs"
                      />
                      <span className="min-w-0 flex-1 truncate text-body font-medium">
                        {u.nickname ?? u.username ?? '-'}
                      </span>
                      <span className="shrink-0 tabular-nums text-label text-muted-foreground">
                        {formatDateTimeYmdHm(u.createdAt, locale)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        <AuthGatePrompt />
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t('rulesTitle')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          {RULES.map((rule, idx) => (
            <div key={rule.key} className="flex items-start gap-3 rounded-lg bg-muted/30 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-cta text-label font-bold text-cta-foreground">
                {idx + 1}
              </span>
              <div className="space-y-0.5">
                <div className="text-body font-medium">{t(rule.titleKey)}</div>
                <p className="text-label text-muted-foreground">{t(rule.key)}</p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* 分佣比例:档位/比例逐行取自 GET /distribution/commission-rates 的在册配置;
          未配置时如实渲染空态,不再以硬编 10/15/20% 顶位(与小程序 distribution/plan 同源) */}
      {allow ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Crown className="h-4 w-4 text-amber-500" />
              {t('levelsTitle')}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {ratesQ.isError ? (
              <p className="text-label text-destructive">
                {toFriendlyOr(ratesQ.error, te('rateEmpty'))}
              </p>
            ) : ratesQ.isLoading ? null : rateRows.length === 0 ? (
              <p className="text-label text-muted-foreground">{te('rateEmpty')}</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 min-[768px]:grid-cols-3">
                {rateRows.map((row) => (
                  <div key={row.level} className="rounded-lg bg-muted/30 p-3">
                    <div className="flex items-center justify-between">
                      <span className="section-title-sm">{row.level}</span>
                      <span className="text-lg font-bold text-primary">{row.rate}</span>
                    </div>
                    <p className="mt-1 text-label text-muted-foreground">{t('commissionRate')}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      <div className="flex justify-center">
        <Link href="/vip">
          <Button size="lg" className="w-full min-[768px]:w-auto">
            <Crown className="h-4 w-4" />
            {t('joinVip')}
          </Button>
        </Link>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
