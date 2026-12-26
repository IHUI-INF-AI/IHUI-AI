// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { useAuth } from '@/hooks/use-auth'
import {
  REGISTRY_PAGE_SIZE,
  useRegistryItems,
  useRegistrySyncLogs,
  useRegistrySync,
  useRegistryInstall,
  useRegistryUpgradeAll,
  useRegistryConfigDrift,
  useRegistryWorkerStats,
} from '@/hooks/use-registry'
import { RegistryTabs } from '@/components/registry/RegistryTabs'
import { RegistryItemCard } from '@/components/registry/RegistryItemCard'
import { SyncLogPanel } from '@/components/registry/SyncLogPanel'
import { Button, Card, CardContent, TapTarget } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import type {
  RegistrySortKey,
  RegistrySourceType,
  RegistryInstallStatus,
  RegistryItem,
} from '@ihui/types'
import { PageShell } from '@/components/common'

const FILTERS: Array<{ key: RegistrySourceType | 'all'; labelKey: string }> = [
  { key: 'all', labelKey: 'all' },
  { key: 'mcp', labelKey: 'mcp' },
  { key: 'skill', labelKey: 'skill' },
  { key: 'plugin', labelKey: 'plugin' },
]
const FILTER_LABELS: Record<string, string> = { mcp: 'MCP', skill: 'Skill', plugin: 'Plugin' }

export default function RegistryPage() {
  const t = useTranslations('registryPage')
  const tc = useTranslations('common')
  const { user } = useAuth()
  const isAdmin = (user?.roleId ?? 0) >= 1

  const [sort, setSort] = React.useState<RegistrySortKey>('latest')
  const [filter, setFilter] = React.useState<RegistrySourceType | 'all'>('all')

  const sourceType = filter === 'all' ? undefined : filter
  const { items, installedIds, loading, error, total, page, setPage, refresh } = useRegistryItems(
    sort,
    sourceType,
  )
  const install = useRegistryInstall()
  const upgradeAll = useRegistryUpgradeAll()
  const sync = useRegistrySync()
  const syncLogs = useRegistrySyncLogs()
  const refreshSyncLogs = syncLogs.refresh
  const drift = useRegistryConfigDrift()
  const workerStats = useRegistryWorkerStats()

  const upgradableCount = installedIds.length
  const totalPages = Math.max(1, Math.ceil(total / REGISTRY_PAGE_SIZE))
  const actionError =
    install.error ??
    upgradeAll.error ??
    sync.error ??
    drift.error ??
    workerStats.error ??
    syncLogs.error

  const handleSortChange = React.useCallback((next: RegistrySortKey) => {
    setSort(next)
    setPage(1)
  }, [setPage])

  const handleFilterChange = React.useCallback(
    (next: RegistrySourceType | 'all') => {
      setFilter(next)
      setPage(1)
    },
    [setPage],
  )

  const handleInstall = React.useCallback(
    async (item: RegistryItem) => {
      const res = await install.install({ sourceType: item.sourceType, sourceId: item.sourceId })
      if (res) refresh()
    },
    [install, refresh],
  )
  const handleUpgradeAll = React.useCallback(async () => {
    const res = await upgradeAll.upgradeAll({})
    if (res) refresh()
  }, [upgradeAll, refresh])
  const handleSync = React.useCallback(async () => {
    const res = await sync.trigger({})
    if (res) {
      void refreshSyncLogs()
      refresh()
    }
  }, [sync, refreshSyncLogs, refresh])

  React.useEffect(() => {
    if (isAdmin) void refreshSyncLogs()
    // 管理员打开页面时就加载同步日志,不再等手动触发一次同步后才出现。
  }, [isAdmin, refreshSyncLogs])

  const getStatus = (item: RegistryItem): RegistryInstallStatus =>
    installedIds.includes(item.id) ? 'installed' : 'not_installed'

  return (
    <PageShell className="space-y-4">
      <h1 className="section-title">{t('title')}</h1>

      {actionError ? (
        <div role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-body text-destructive">
          {actionError}
        </div>
      ) : null}

      {upgradableCount > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-lg bg-card px-4 py-3">
          <p className="text-body">
            <span>{t('upgradableBefore', { count: upgradableCount })}</span>
          </p>
          <Button size="sm" disabled={upgradeAll.upgrading} onClick={handleUpgradeAll}>
            {upgradeAll.upgrading ? t('upgrading') : t('upgradeAll')}
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <RegistryTabs value={sort} onChange={handleSortChange} />
        <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
          {FILTERS.map((f) => (
            <TapTarget
              key={f.key}
              onClick={() => handleFilterChange(f.key)}
              aria-pressed={filter === f.key}
              className={cn(
                'rounded-md px-3 py-1 text-body font-medium transition-colors',
                filter === f.key
                  ? 'bg-background text-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {f.key === 'all' ? t('all') : FILTER_LABELS[f.key]}
            </TapTarget>
          ))}
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-card p-3 text-body text-destructive"
        >
          <span>{error}</span>
          <Button size="sm" variant="outline" onClick={() => void refresh()}>
            {tc('retry')}
          </Button>
        </div>
      ) : loading ? (
        <div className="py-8 text-center text-body text-muted-foreground">{t('loading')}</div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg bg-card p-3 text-center text-body text-muted-foreground">
          <span>{t('empty')}</span>
          <AiAssistButton ctx={{ channel: 'list', errorCode: 'registry.empty' }} />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {items.map((item) => (
            <RegistryItemCard
              key={item.id}
              item={item}
              installStatus={getStatus(item)}
              installing={install.installing}
              onInstall={handleInstall}
            />
          ))}
        </div>
      )}

      {!loading && !error && total > REGISTRY_PAGE_SIZE ? (
        <div className="flex items-center justify-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={page <= 1 || loading}
            onClick={() => setPage(Math.max(1, page - 1))}
          >
            {tc('prevPage')}
          </Button>
          <span className="text-label text-muted-foreground">
            {tc('pageOf', { page, total: totalPages })}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={page >= totalPages || loading}
            onClick={() => setPage(page + 1)}
          >
            {tc('nextPage')}
          </Button>
        </div>
      ) : null}

      {isAdmin && (
        <Card>
          <CardContent className="min-[640px]:p-3 space-y-3 p-3">
            <h2 className="font-semibold">{t('adminActions')}</h2>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={sync.syncing} onClick={handleSync}>
                {sync.syncing ? t('syncing') : t('triggerSync')}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={drift.loading}
                onClick={() => drift.detect()}
              >
                {drift.loading ? t('detecting') : t('configDrift')}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={workerStats.loading}
                onClick={() => workerStats.refresh()}
              >
                {workerStats.loading ? t('refreshing') : t('refreshWorker')}
              </Button>
            </div>
            {sync.result && (
              <p className="text-label text-muted-foreground">
                {t('syncDone', {
                  synced: sync.result.stats.synced,
                  failed: sync.result.stats.failed,
                  skipped: sync.result.stats.skipped,
                })}
              </p>
            )}
            {drift.report && (
              <div className="rounded-md bg-muted p-3 text-label">
                {drift.report.hasDrift
                  ? t('driftDetected', {
                      count: drift.report.reports.filter((r) => r.drifted).length,
                    })
                  : t('noDrift')}
              </div>
            )}
            {workerStats.stats && (
              <div className="rounded-md bg-muted p-3 text-label space-y-1">
                <p className="font-medium">{t('workerStatus')}</p>
                <p>
                  {t('workerProcessed', {
                    processed: workerStats.stats.processed,
                    failed: workerStats.stats.failed,
                  })}
                </p>
                <p>
                  {t('workerLast', {
                    time: workerStats.stats.lastProcessedAt
                      ? new Date(workerStats.stats.lastProcessedAt).toLocaleString()
                      : t('never'),
                  })}
                </p>
              </div>
            )}
            <SyncLogPanel logs={syncLogs.logs} loading={syncLogs.loading} />
          </CardContent>
        </Card>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
