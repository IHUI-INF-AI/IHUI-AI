// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ExternalLink } from '@/components/icons/lucide-safe'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { Globe, Info } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Loading, Card, CardContent, CardHeader, CardTitle, Button } from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { DataTable, type Column } from '@/components/data/DataTable'

interface AiCategory {
  id: string
  name: string
  icon: string
}

interface HotApp {
  id: string
  name: string
  href: string
}

interface AiWorldData {
  categories: AiCategory[]
  hotApps: HotApp[]
}

const ICON_KEYS = [
  'message',
  'palette',
  'video',
  'music',
  'code',
  'briefcase',
  'graduation',
  'megaphone',
] as const

type IconKey = (typeof ICON_KEYS)[number]

function isIconKey(k: string): k is IconKey {
  return (ICON_KEYS as readonly string[]).includes(k)
}

/** i18n 静态映射表 — 用于消除 `t(\`iconLabels.${var}\`)` 动态拼接 */
const ICON_LABEL_KEY: Record<IconKey, string> = {
  message: 'iconLabels.message',
  palette: 'iconLabels.palette',
  video: 'iconLabels.video',
  music: 'iconLabels.music',
  code: 'iconLabels.code',
  briefcase: 'iconLabels.briefcase',
  graduation: 'iconLabels.graduation',
  megaphone: 'iconLabels.megaphone',
}

export default function AdminAiWorldSitesPage() {
  const t = useTranslations('aiWorld.admin.sites')
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'ai-world'],
    queryFn: () => apiOrThrow<AiWorldData>('/api/ai-world'),
  })

  const categories = data?.categories ?? []
  const hotApps = data?.hotApps ?? []

  const columns: Column<HotApp>[] = [
    {
      key: 'name',
      title: t('table.name'),
      render: (app) => <span className="font-medium">{app.name}</span>,
    },
    {
      key: 'id',
      title: t('table.id'),
      render: (app) => <span className="font-mono text-label text-muted-foreground">{app.id}</span>,
    },
    {
      key: 'action',
      title: t('table.action'),
      align: 'right',
      render: () => (
        <Button size="sm" variant="ghost" asChild>
          <Link href="/admin/agents">{t('edit')}</Link>
        </Button>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <div className="flex items-center justify-between">
        <AdminPageTitle className="flex items-center gap-2">
          <Globe className="h-6 w-6 text-primary" />
          {t('title')}
        </AdminPageTitle>
        <Button size="sm" variant="outline" asChild>
          <Link href="/admin/agents">
            <ExternalLink className="h-4 w-4" />
            {t('agentManagerBtn')}
          </Link>
        </Button>
      </div>

      <Alert variant="info" description={t('notice')} />

      {isError && (
        <ErrorState
          message={t('sitesLoadFailed')}
          hint={toFriendlyOr(error, '')}
          onRetry={() => void refetch()}
          retryLabel={t('retry')}
        />
      )}

      {isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
          {t('loading')}
        </div>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {t('categoriesTitle', { count: categories.length })}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-2 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
                {categories.map((cat) => (
                  <div key={cat.id} className="flex items-center gap-2 rounded-lg bg-muted-soft p-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-md bg-muted-soft text-label font-medium text-primary">
                      {isIconKey(cat.icon) ? t(ICON_LABEL_KEY[cat.icon]) : cat.icon}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-body font-medium">{cat.name}</p>
                      <p className="text-label text-muted-foreground">{cat.id}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {t('hotAppsTitle', { count: hotApps.length })}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {hotApps.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-8 text-body text-muted-foreground">
                  <Info className="h-4 w-4" />
                  {t('emptyHotApps')}
                </div>
              ) : (
                <DataTable columns={columns} data={hotApps} rowKey={(app) => app.id} />
              )}
            </CardContent>
          </Card>
        </>
      )}
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠