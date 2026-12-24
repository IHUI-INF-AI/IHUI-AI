// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Loader2, Users, ShieldCheck, ShieldAlert, Clock } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import type { MemberItem } from './types'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

function StatusBadge({ status, t }: { status: number; t: (k: string) => string }) {
  if (status === 1) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-label font-medium text-emerald-600">
        <ShieldCheck className="h-3 w-3" />
        {t('statusActive')}
      </span>
    )
  }
  if (status === 2) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-red-500/10 px-2 py-0.5 text-label font-medium text-red-600">
        <ShieldAlert className="h-3 w-3" />
        {t('statusSealed')}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-2 py-0.5 text-label font-medium text-amber-600">
      <Clock className="h-3 w-3" />
      {t('statusPending')}
    </span>
  )
}

interface Props {
  members: MemberItem[]
  isLoading: boolean
  error: Error | null
  levelMap: Map<string, string>
  onRetry?: () => void
}

export function MembersList({ members, isLoading, error, levelMap, onRetry }: Props) {
  const t = useTranslations('members')
  const tc = useTranslations('common')

  if (isLoading) {
    return (
      <div className="empty-state-center">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {t('loading')}
      </div>
    )
  }
  if (error) {
    return (
      <ErrorState
        message={toUserFriendlyMessage(error) || tc('loadFailed')}
        onRetry={onRetry}
        retryLabel={tc('retry')}
      />
    )
  }
  if (members.length === 0) {
    return <Empty icon={Users} title={t('empty')} />
  }
  return (
    <div className="grid grid-cols-1 gap-3">
      {members.map((member) => (
        <Card key={member.id} className="transition-colors hover:bg-accent">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-3 pb-2">
            <CardTitle className="text-base">
              {member.nickname ?? member.username ?? t('unnamed')}
            </CardTitle>
            <StatusBadge status={member.status} t={t} />
          </CardHeader>
          <CardContent className="min-[640px]:p-3 grid grid-cols-2 gap-2 p-3 pt-0 text-body min-[640px]:grid-cols-4">
            <div>
              <p className="text-label text-muted-foreground">{t('username')}</p>
              <p className="break-words">{member.username ?? '-'}</p>
            </div>
            <div>
              <p className="text-label text-muted-foreground">{t('mobile')}</p>
              <p className="break-words">{member.mobile ?? '-'}</p>
            </div>
            <div>
              <p className="text-label text-muted-foreground">{t('level')}</p>
              <p className="break-words">
                {member.levelId ? (levelMap.get(member.levelId) ?? '-') : '-'}
              </p>
            </div>
            <div>
              <p className="text-label text-muted-foreground">{t('growthValue')}</p>
              <p className="break-words">{member.growthValue}</p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
