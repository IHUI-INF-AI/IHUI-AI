// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'
import { Award } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Avatar } from '@/components/data/Avatar'
import { TruncatedText } from '@/components/common'
import { PointsState } from './PointsState'
import { formatZhihui } from './format'
import type { LeaderboardUser } from './types'

interface Props {
  isLoading: boolean
  error: unknown
  data: LeaderboardUser[] | undefined
}

export function PointsLeaderboard({ isLoading, error, data }: Props) {
  const t = useTranslations('points')

  if (isLoading) return <PointsState kind="loading" text={t('loading')} />
  if (error) return <PointsState kind="error" text={toUserFriendlyMessage(error)} />
  if (!data || data.length === 0) return <PointsState kind="empty" icon={Award} text={t('empty')} />

  return (
    <div className="overflow-hidden rounded-lg">
      <div className="overflow-x-auto">
        <table className="w-full text-body">
          <thead className="bg-muted text-label text-muted-foreground">
            <tr>
              <th className="px-4 py-2 text-left font-medium">{t('rank')}</th>
              <th className="px-4 py-2 text-left font-medium">{t('user')}</th>
              <th className="px-4 py-2 text-right font-medium">{t('pointsLabel')}</th>
              <th className="hidden px-4 py-2 text-right font-medium min-[640px]:table-cell">
                {t('levelLabel')}
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((u, i) => (
              <tr
                key={u.userId}
                className={cn('transition-colors hover:bg-accent/50', u.isMe && 'bg-muted-soft')}
              >
                <td className="px-4 py-2">
                  <span
                    className={cn(
                      'inline-flex h-6 w-6 items-center justify-center rounded-md text-label font-semibold tabular-nums',
                      i < 3
                        ? 'bg-warning-tint text-amber-600 dark:text-amber-400'
                        : 'bg-muted text-muted-foreground',
                    )}
                  >
                    {i + 1}
                  </span>
                </td>
                <td className="px-4 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Avatar src={u.avatar ?? undefined} name={u.nickname ?? 'U'} size="xs" />
                    <TruncatedText value={u.nickname} className="max-w-[140px] font-medium" />
                    {u.isMe && (
                      <span className="shrink-0 whitespace-nowrap text-label text-primary">
                        ({t('you')})
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-2 text-right font-medium tabular-nums">
                  {formatZhihui(u.points)}
                </td>
                <td className="hidden px-4 py-2 text-right tabular-nums text-muted-foreground min-[640px]:table-cell">
                  Lv.{u.level}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
