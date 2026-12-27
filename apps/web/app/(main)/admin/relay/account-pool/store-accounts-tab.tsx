// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Button, Loading, MonitorDown, Plus, RefreshCw } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { STORE_CATEGORY_LABEL, STORE_PLATFORMS } from '@ihui/shared/constants/store-platforms'
import type { StoreProbeReport } from '@/lib/tauri-bridge'
import { type AccountRow } from './account-pool-shared'
import { StoreAddDialog, StoreProbeDialog } from './components/store-account-dialogs'

type TFn = (key: string, values?: Record<string, string | number>) => string

interface StoreAccountsTabProps {
  storeColumns: Column<AccountRow>[]
  storeList: AccountRow[]
  storeQuery: { refetch: () => unknown; isFetching: boolean; isLoading: boolean }
  storeSessionQuery: { refetch: () => unknown }
  storeAddOpen: boolean
  onStoreAddOpenChange: (open: boolean) => void
  storeProbe: { title: string; report: StoreProbeReport } | null
  onStoreProbeChange: (probe: { title: string; report: StoreProbeReport } | null) => void
  seedPending: boolean
  onSeed: () => void
}

export function StoreAccountsTab(props: StoreAccountsTabProps) {
  const {
    storeColumns,
    storeList,
    storeQuery,
    storeSessionQuery,
    storeAddOpen,
    onStoreAddOpenChange,
    storeProbe,
    onStoreProbeChange,
    seedPending,
    onSeed,
  } = props
  const t = useTranslations('admin.apStoreAccounts') as unknown as TFn
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg bg-card px-4 py-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-body font-medium">
            <MonitorDown className="h-4 w-4 text-primary" />

            {STORE_CATEGORY_LABEL}
          </div>

          <p className="max-w-3xl text-label text-muted-foreground">{t('desc')}</p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => onStoreAddOpenChange(true)}>
            <Plus className="h-4 w-4" />
            {t('addAccount')}
          </Button>

          <Button
            variant="outline"

            onClick={() => {
              void storeQuery.refetch()

              void storeSessionQuery.refetch()
            }}

            disabled={storeQuery.isFetching}
          >
            <RefreshCw className={`h-4 w-4 ${storeQuery.isFetching ? 'animate-spin' : ''}`} />
            {t('refresh')}
          </Button>
        </div>
      </div>

      <DataTable
        columns={storeColumns}

        data={storeList}

        rowKey={(k) => k.id}

        loading={storeQuery.isLoading}

        loadingRows={7}

        emptyState={
          <div className="py-4 text-center">
            <p className="text-muted-foreground">
              {STORE_CATEGORY_LABEL}{t('emptySuffix', { count: STORE_PLATFORMS.length })}
            </p>

            <Button
              className="mt-3"

              disabled={seedPending}

              onClick={onSeed}
            >
              {seedPending ? (
                <Loading iconOnly size="md" className="h-4 w-4" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {t('seed', { count: STORE_PLATFORMS.length })}
            </Button>
          </div>
        }
      />

      <StoreAddDialog open={storeAddOpen} onOpenChange={onStoreAddOpenChange} />

      <StoreProbeDialog
        probe={storeProbe}

        onOpenChange={(o) => {
          if (!o) onStoreProbeChange(null)
        }}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠