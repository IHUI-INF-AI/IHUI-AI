// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import {
  Button,
  Loading,
  MonitorDown,
  Plus,
  RefreshCw,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  ShieldAlert,
  TriangleAlert,
  Users,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { Globe } from 'lucide-react'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { PROVIDER_OPTIONS, selectClass, type AccountRow } from './account-pool-shared'

interface AccountPoolHeaderProps {
  refreshing: boolean
  onRefresh: () => void
  onMatchOpen: () => void
  installing: boolean
  onInstallShortcut: () => void
  onDoubaoOpen: () => void
  onImportOpen: () => void
}

export function AccountPoolHeader(props: AccountPoolHeaderProps) {
  const {
    refreshing,
    onRefresh,
    onMatchOpen,
    installing,
    onInstallShortcut,
    onDoubaoOpen,
    onImportOpen,
  } = props
  const t = useTranslations('admin.accountPoolToolbar')
  return (
    <div className="flex flex-wrap items-end justify-between gap-2">
      <AdminPageHeading
        icon={Users}
        titleClassName="flex items-center gap-2"
        title={t('headingTitle')}
        subtitle={t('headingSubtitle')}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={onRefresh} disabled={refreshing}>
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          {t('refresh')}
        </Button>
        <Button variant="outline" onClick={onMatchOpen}>
          {t('batchMatch')}
        </Button>
        <Button variant="outline" onClick={onInstallShortcut} disabled={installing}>
          <MonitorDown className="h-4 w-4" />
          {installing ? t('installing') : t('installShortcut')}
        </Button>
        <Button variant="outline" onClick={onDoubaoOpen}>
          <Globe className="h-4 w-4" />
          {t('doubaoPlus')}
        </Button>
        <Button onClick={onImportOpen}>
          <Plus className="h-4 w-4" />
          {t('importAccounts')}
        </Button>
      </div>
    </div>
  )
}

interface AccountPoolToolbarProps {
  showRefillBanner: boolean
  poolHealth: { expiredCount?: number | null; availableCount?: number | null } | null
  search: string
  setPage: (page: number | ((prev: number) => number)) => void
  setSearch: (value: string) => void
  provider: string
  setProvider: (value: string) => void
  enabled: 'all' | 'true' | 'false'
  setEnabled: (value: 'all' | 'true' | 'false') => void
  health: 'all' | 'unknown' | 'healthy' | 'degraded' | 'down'
  setHealth: (value: 'all' | 'unknown' | 'healthy' | 'degraded' | 'down') => void
  owner: 'ops' | 'me' | 'all' | 'shared'
  setOwner: (value: 'ops' | 'me' | 'all' | 'shared') => void
  selectedIds: string[]
  setSelectedIds: (ids: string[]) => void
  sweepMut: { isPending: boolean; mutate: (ids: string[]) => void }
  openClaimDialog: (ids: string[], action: 'claim' | 'release') => void
  unshareSelectedMut: { isPending: boolean; mutate: (ids: string[]) => void }
  list: AccountRow[]
  toast: { error: (message: string) => void }
}

export function AccountPoolToolbar(props: AccountPoolToolbarProps) {
  const {
    showRefillBanner,
    poolHealth,
    search,
    setPage,
    setSearch,
    provider,
    setProvider,
    enabled,
    setEnabled,
    health,
    setHealth,
    owner,
    setOwner,
    selectedIds,
    setSelectedIds,
    sweepMut,
    openClaimDialog,
    unshareSelectedMut,
    list,
    toast,
  } = props
  const t = useTranslations('admin.accountPoolToolbar')
  return (
    <>
      {showRefillBanner && (
        <div className="flex items-center gap-2 rounded-lg bg-warning-tint px-3 py-2 text-body text-amber-700 dark:text-amber-400">
          <TriangleAlert className="h-4 w-4 shrink-0" />
          <span>
            {t('refillBanner', { expired: poolHealth?.expiredCount ?? 0, available: poolHealth?.availableCount ?? 0 })}
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={search}
          onChange={(e) => {
            setPage(1)
            setSearch(e.target.value)
          }}
          placeholder={t('searchPlaceholder')}
          wrapperClassName="max-w-xs flex-1"
        />
        <Select
          value={provider || 'all'}
          onValueChange={(v) => {
            setPage(1)
            setProvider(v === 'all' ? '' : v)
          }}
        >
          <SelectTrigger className={selectClass} aria-label={t('platformAria')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('allPlatforms')}</SelectItem>
            {PROVIDER_OPTIONS.map((p) => (
              <SelectItem key={p} value={p}>
                {p}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={enabled}
          onValueChange={(v) => {
            setPage(1)
            setEnabled(v as 'all' | 'true' | 'false')
          }}
        >
          <SelectTrigger className={selectClass} aria-label={t('enabledAria')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('all')}</SelectItem>
            <SelectItem value="true">{t('enabled')}</SelectItem>
            <SelectItem value="false">{t('disabled')}</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={health}
          onValueChange={(v) => {
            setPage(1)
            setHealth(v as typeof health)
          }}
        >
          <SelectTrigger className={selectClass} aria-label={t('healthAria')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('allHealth')}</SelectItem>
            <SelectItem value="unknown">{t('unknown')}</SelectItem>
            <SelectItem value="healthy">{t('healthy')}</SelectItem>
            <SelectItem value="degraded">{t('degraded')}</SelectItem>
            <SelectItem value="down">{t('down')}</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={owner}
          onValueChange={(v) => {
            setPage(1)
            setOwner(v as typeof owner)
          }}
        >
          <SelectTrigger className={selectClass} aria-label={t('ownerAria')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ops">{t('opsPool')}</SelectItem>
            <SelectItem value="me">{t('myPool')}</SelectItem>
            <SelectItem value="shared">{t('shared')}</SelectItem>
            <SelectItem value="all">{t('allOwners')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line-selected bg-muted-soft px-3 py-2 text-body">
          <span className="text-muted-foreground">{t('selectedCount', { count: selectedIds.length })}</span>
          <Button
            size="sm"
            variant="outline"
            disabled={sweepMut.isPending}
            onClick={() => sweepMut.mutate(selectedIds)}
          >
            {sweepMut.isPending ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <ShieldAlert className="h-4 w-4" />
            )}
            {t('batchSweep')}
          </Button>
          <Button size="sm" variant="outline" onClick={() => openClaimDialog(selectedIds, 'claim')}>
            {t('batchClaim')}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => openClaimDialog(selectedIds, 'release')}
          >
            {t('batchRelease')}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={unshareSelectedMut.isPending}
            onClick={() => {
              const ids = list
                .filter((k) => selectedIds.includes(k.id) && k.ownerUserId)
                .map((k) => k.id)
              if (ids.length === 0) {
                toast.error(t('noPersonal'))
                return
              }
              unshareSelectedMut.mutate(ids)
            }}
          >
            {t('batchUnshare')}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>
            {t('clearSelection')}
          </Button>
        </div>
      )}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠