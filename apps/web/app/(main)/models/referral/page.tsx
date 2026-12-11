// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { getTranslations } from 'next-intl/server'
import { Copy, Gift, Share2, Users } from 'lucide-react'

import { Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { BackButton } from '@/components/common'

/** i18n 静态映射表 — 用于消除 `t(\`list.statusLabels.${var}\`)` 动态拼接 */
const REFERRAL_STATUS_KEY: Record<string, string> = {
  activated: 'list.statusLabels.activated',
  pending: 'list.statusLabels.pending',
}

export default async function ReferralPage() {
  const t = await getTranslations('modelsReferralPage')

  const stats = [
    { icon: Users, label: t('stats.invited'), value: '24' },
    { icon: CheckCircle2Icon, label: t('stats.activated'), value: '18' },
    { icon: Gift, label: t('stats.reward'), value: '¥ 360.00' },
  ]

  const referrals = [
    { user: '张*明', joined: '2026-07-15', reward: 15, status: 'activated' },
    { user: '李*华', joined: '2026-07-12', reward: 15, status: 'activated' },
    { user: '王*强', joined: '2026-07-10', reward: 15, status: 'activated' },
    { user: '赵*芳', joined: '2026-07-08', reward: 0, status: 'pending' },
    { user: '钱*军', joined: '2026-07-05', reward: 15, status: 'activated' },
    { user: '孙*丽', joined: '2026-07-01', reward: 15, status: 'activated' },
  ]

  const inviteLink = 'https://www.aizhs.top/register?ref=IHUI2026ABC'

  return (
    <div className="px-4 space-y-4 py-4">
      <BackButton />
      <header className="space-y-1">
        <h1 className="text-display font-bold tracking-tight">{t('title')}</h1>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>

      {/* 邀请链接 */}
      <Card className="border-stroke-selected bg-primary/5">
        <CardContent className="min-[640px]:p-3 p-3">
          <div className="flex items-center gap-2 text-body font-semibold">
            <Share2 className="h-4 w-4 text-primary" />
            {t('link.title')}
          </div>
          <p className="mt-1 text-label text-muted-foreground">{t('link.tip')}</p>
          <div className="mt-3 flex flex-col gap-2 min-[640px]:flex-row">
            <div className="flex h-10 flex-1 items-center rounded-md border border-input bg-background px-3 font-mono text-body text-muted-foreground">
              {inviteLink}
            </div>
            <Button className="gap-1.5">
              <Copy className="h-4 w-4" />
              {t('link.copy')}
            </Button>
          </div>
          <div className="mt-3 rounded-lg bg-background p-3 text-label text-muted-foreground">
            {t('link.reward', { amount: '¥ 15.00' })}
          </div>
        </CardContent>
      </Card>

      {/* 统计 */}
      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-3">
        {stats.map((s) => {
          const Icon = s.icon
          return (
            <Card key={s.label}>
              <CardContent className="min-[640px]:p-3 p-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="mt-3 text-display font-bold tracking-tight">{s.value}</div>
                <div className="mt-0.5 text-label text-muted-foreground">{s.label}</div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* 邀请记录 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t('list.title')}</CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          <div className="overflow-x-auto">
            <table className="w-full text-body">
              <thead>
                <tr className="text-left text-label text-muted-foreground">
                  <th className="px-4 py-2 font-medium">{t('list.user')}</th>
                  <th className="px-4 py-2 font-medium">{t('list.joined')}</th>
                  <th className="px-4 py-2 font-medium">{t('list.reward')}</th>
                  <th className="px-4 py-2 font-medium">{t('list.status')}</th>
                </tr>
              </thead>
              <tbody>
                {referrals.map((r, i) => (
                  <tr key={i} className="text-label hover:bg-muted/30">
                    <td className="px-4 py-2.5 font-medium">{r.user}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{r.joined}</td>
                    <td className="px-4 py-2.5 font-medium text-emerald-600 dark:text-emerald-400">
                      {r.reward > 0 ? `+¥ ${r.reward.toFixed(2)}` : '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={
                          r.status === 'activated'
                            ? 'inline-flex items-center rounded bg-emerald-500/10 px-2 py-0.5 text-size-badge font-medium text-emerald-600 dark:text-emerald-400'
                            : 'inline-flex items-center rounded bg-amber-500/10 px-2 py-0.5 text-size-badge font-medium text-amber-600 dark:text-amber-400'
                        }
                      >
                        {t(REFERRAL_STATUS_KEY[r.status] ?? 'list.statusLabels.unknown')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function CheckCircle2Icon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
