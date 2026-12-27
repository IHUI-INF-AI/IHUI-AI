// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { MessageSquare, Settings } from 'lucide-react'
import {
  Loading,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@ihui/ui-react'
import { imChannelsApi } from './im-channels-api'
import AdapterConfigForm from './AdapterConfigForm'
import MessageHistory from './MessageHistory'
import PlatformList from './PlatformList'
import type { ImPlatformMeta } from '@ihui/types'
import type { TabKey } from './types'
import { PageShell } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
type TFn = (key: string, values?: Record<string, string | number>) => string
import { ErrorState } from '@/components/common/ErrorState'

export default function PageClient() {
  const t = useTranslations('admin.imChannelsPage') as unknown as TFn
  const qc = useQueryClient()
  const [activeTab, setActiveTab] = React.useState<TabKey>('config')
  const [selectedPlatform, setSelectedPlatform] = React.useState<string | undefined>(undefined)

  const platformsQuery = useQuery({
    queryKey: ['im-channels', 'platforms'],
    queryFn: imChannelsApi.fetchPlatforms,
    staleTime: 5 * 60 * 1000,
  })
  const adaptersQuery = useQuery({
    queryKey: ['im-channels', 'adapters'],
    queryFn: imChannelsApi.fetchAdapters,
    staleTime: 30 * 1000,
  })
  const statusQuery = useQuery({
    queryKey: ['im-channels', 'status'],
    queryFn: imChannelsApi.fetchStatus,
    refetchInterval: 30_000,
  })

  const platforms = React.useMemo<ImPlatformMeta[]>(
    () => platformsQuery.data ?? [],
    [platformsQuery.data],
  )
  const isLoadingMeta = platformsQuery.isLoading || adaptersQuery.isLoading
  const metaError = platformsQuery.error ?? adaptersQuery.error ?? statusQuery.error
  const retryMeta = () => {
    void platformsQuery.refetch()
    void adaptersQuery.refetch()
    void statusQuery.refetch()
  }

  // 默认选中第一个平台
  React.useEffect(() => {
    if (!selectedPlatform && platforms.length > 0) {
      const first = platforms[0]
      if (first) setSelectedPlatform(first.platform)
    }
  }, [platforms, selectedPlatform])

  const selectedMeta = platforms.find((p) => p.platform === selectedPlatform)
  const selectedAdapter = adaptersQuery.data?.find((a) => a.platform === selectedPlatform)

  const invalidateAll = (): void => {
    void qc.invalidateQueries({ queryKey: ['im-channels'] })
  }

  return (
    <PageShell adminSurface className="space-y-sm">
      <AdminPageHeading
        icon={MessageSquare}
        titleClassName="flex items-center gap-2"
        title={<span>{t('imTitle')}</span>}
        subtitle={t('imSubtitle')}
      />

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as TabKey)}>
        <TabsList>
          <TabsTrigger value="config" className="gap-1">
            <Settings className="h-3 w-3" />
            <span>{t('tabConfig')}</span>
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-1">
            <MessageSquare className="h-3 w-3" />
            <span>{t('tabHistory')}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="config" className="mt-4">
          {isLoadingMeta ? (
            <Card>
              <CardContent className="flex items-center gap-2 py-10 text-body text-muted-foreground">
                <Loading iconOnly size="md" className="h-4 w-4" />
                {t('loadingMeta')}
              </CardContent>
            </Card>
          ) : metaError ? (
            <Card>
              <CardContent>
                <ErrorState
                  message={t('metaLoadFailed')}
                  hint={toUserFriendlyMessage(metaError)}
                  onRetry={retryMeta}
                />
              </CardContent>
            </Card>
          ) : platforms.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-body text-muted-foreground">
                {t('emptyMeta')}
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-[320px_1fr]">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-body">{t('platformList')}</CardTitle>
                  <CardDescription className="line-clamp-2 break-words">
                    {t('platformCount', { count: platforms.length })}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <PlatformList
                    platforms={platforms}
                    adapters={adaptersQuery.data ?? []}
                    statuses={statusQuery.data ?? []}
                    selected={selectedPlatform}
                    onSelect={setSelectedPlatform}
                  />
                </CardContent>
              </Card>
              <div>
                {selectedMeta ? (
                  <AdapterConfigForm
                    key={selectedMeta.platform}
                    platform={selectedMeta}
                    adapter={selectedAdapter}
                    onSaved={invalidateAll}
                  />
                ) : (
                  <Card>
                    <CardContent className="py-10 text-center text-body text-muted-foreground">
                      {t('selectPlatform')}
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          {platformsQuery.error ? (
            <Card>
              <CardContent>
                <ErrorState
                  message={t('platformsLoadFailed')}
                  hint={toUserFriendlyMessage(platformsQuery.error)}
                  onRetry={() => void platformsQuery.refetch()}
                />
              </CardContent>
            </Card>
          ) : (
            <MessageHistory platforms={platforms} />
          )}
        </TabsContent>
      </Tabs>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠