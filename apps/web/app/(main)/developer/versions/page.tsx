// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useQuery } from '@tanstack/react-query'
import { formatShortDateWithYear } from '@/lib/date-utils'
import { useLocale, useTranslations } from 'next-intl'
import { GitBranch, CheckCircle, AlertTriangle, XCircle } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Loading, Badge, Card, CardContent } from '@ihui/ui-react'

import { cn } from '@/lib/utils'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { ErrorState } from '@/components/common/ErrorState'

const API_VERSION_STATUS_KEYS: Record<'stable' | 'beta' | 'deprecated' | 'sunset', string> = {
  stable: 'status.stable',
  beta: 'status.beta',
  deprecated: 'status.deprecated',
  sunset: 'status.sunset',
}

interface ApiVersion {
  id: string
  version: string
  status: 'stable' | 'beta' | 'deprecated' | 'sunset'
  releaseDate: string
  deprecateDate?: string
  sunsetDate?: string
  changelog?: string
}

const STATUS_ICON = {
  stable: CheckCircle,
  beta: AlertTriangle,
  deprecated: AlertTriangle,
  sunset: XCircle,
} as const

const STATUS_CLS = {
  stable: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  beta: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  deprecated: 'bg-orange-500/10 text-orange-600 dark:text-orange-400',
  sunset: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
} as const

export default function VersionsPage() {
  const locale = useLocale()
  const t = useTranslations('developerVersionsPage')
  const tc = useTranslations('common')
  // 登录态门：确认中先显加载，确未登录显本页专属引导，未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const {
    data: list = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['developer', 'versions'],
    queryFn: () => apiOrThrow<ApiVersion[]>('/api/developer/versions'),
    enabled: allow,
  })

  if (!ready || !allow) {
    return (
      <PageShell className="space-y-4">
        {!ready ? (
          <p className="flex items-center justify-center gap-2 py-10 text-center text-body text-muted-foreground">
            <Loading iconOnly size="md" className="h-4 w-4" />
            {tc('loading')}
          </p>
        ) : (
          <>
            <div>
              <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
                <GitBranch className="h-5 w-5 text-primary" />
                {t('title')}
              </h1>
              <p className="mt-0.5 text-body text-muted-foreground">{t('subtitle')}</p>
            </div>
            <AuthGatePrompt message={t('loginRequired')} />
          </>
        )}
      </PageShell>
    )
  }

  return (
    <PageShell className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-heading font-bold tracking-tight">
          <GitBranch className="h-5 w-5 text-primary" />
          {t('title')}
        </h1>
        <p className="mt-0.5 text-body text-muted-foreground">{t('subtitle')}</p>
      </div>

      {error && (
        <ErrorState
          message={tc('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      )}

      {isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
          {t('loading')}
        </div>
      ) : list.length === 0 ? (
        <p className="py-8 text-center text-body text-muted-foreground">{t('empty')}</p>
      ) : (
        <div className="space-y-3">
          {list.map((v) => {
            const StatusIcon = STATUS_ICON[v.status]
            const cls = STATUS_CLS[v.status]
            return (
              <Card key={v.id}>
                <CardContent className="min-[640px]:p-3 p-3">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md border border-line-container px-2 py-0.5 font-mono section-title-sm">
                        v{v.version}
                      </span>
                      <Badge
                        variant="outline"
                        className={cn(
                          'h-auto border-transparent hover:bg-transparent',
                          cn(
                            'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                            cls,
                          ),
                        )}
                      >
                        <StatusIcon className="h-3 w-3" />
                        {t(API_VERSION_STATUS_KEYS[v.status]!)}
                      </Badge>
                    </div>
                    <span className="ml-auto text-label text-muted-foreground">
                      {t('releasedAt', { date: formatShortDateWithYear(v.releaseDate, locale) })}
                    </span>
                  </div>

                  {v.changelog && (
                    <p className="mt-2 text-body text-muted-foreground">{v.changelog}</p>
                  )}

                  {(v.deprecateDate || v.sunsetDate) && (
                    <div className="mt-3 flex flex-wrap gap-4 pt-2 text-label">
                      {v.deprecateDate && (
                        <div>
                          <span className="text-muted-foreground">{t('deprecateTime')}</span>{' '}
                          <span className="font-medium text-amber-600 dark:text-amber-400">
                            {formatShortDateWithYear(v.deprecateDate, locale)}
                          </span>
                        </div>
                      )}
                      {v.sunsetDate && (
                        <div>
                          <span className="text-muted-foreground">{t('sunsetTime')}</span>{' '}
                          <span className="font-medium text-rose-600 dark:text-rose-400">
                            {formatShortDateWithYear(v.sunsetDate, locale)}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
