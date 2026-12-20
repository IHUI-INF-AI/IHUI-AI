// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import {
  Button,
  Loader2,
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

export interface AccountPoolHeaderProps {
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
  return (
    <div className="flex items-end justify-between">
      <AdminPageHeading
        icon={Users}
        titleClassName="flex items-center gap-2"
        title="账号池管理"
        subtitle="第三方 AI IDE 账号导入、调度与健康检查"
      />
      <div className="flex items-center gap-2">
        <Button variant="outline" onClick={onRefresh} disabled={refreshing}>
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          刷新
        </Button>
        <Button variant="outline" onClick={onMatchOpen}>
          批量归位
        </Button>
        <Button variant="outline" onClick={onInstallShortcut} disabled={installing}>
          <MonitorDown className="h-4 w-4" />
          {installing ? '安装中…' : '安装桌面切号'}
        </Button>
        <Button variant="outline" onClick={onDoubaoOpen}>
          <Globe className="h-4 w-4" />
          豆包网页加号
        </Button>
        <Button onClick={onImportOpen}>
          <Plus className="h-4 w-4" />
          导入账号
        </Button>
      </div>
    </div>
  )
}

export interface AccountPoolToolbarProps {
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
  return (
    <>
      {showRefillBanner && (
        <div className="flex items-center gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-body text-amber-700 dark:text-amber-400">
          <TriangleAlert className="h-4 w-4 shrink-0" />
          <span>
            已过期 {poolHealth?.expiredCount ?? 0} 个,可用 {poolHealth?.availableCount ?? 0}{' '}
            个,建议补池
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
          placeholder="搜索 name / uid / deviceId"
          wrapperClassName="max-w-xs flex-1"
        />
        <Select
          value={provider || 'all'}
          onValueChange={(v) => {
            setPage(1)
            setProvider(v === 'all' ? '' : v)
          }}
        >
          <SelectTrigger className={selectClass} aria-label="平台">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部平台</SelectItem>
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
          <SelectTrigger className={selectClass} aria-label="启用状态">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部</SelectItem>
            <SelectItem value="true">已启用</SelectItem>
            <SelectItem value="false">已禁用</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={health}
          onValueChange={(v) => {
            setPage(1)
            setHealth(v as typeof health)
          }}
        >
          <SelectTrigger className={selectClass} aria-label="健康状态">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部健康</SelectItem>
            <SelectItem value="unknown">未知</SelectItem>
            <SelectItem value="healthy">健康</SelectItem>
            <SelectItem value="degraded">降级</SelectItem>
            <SelectItem value="down">异常</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={owner}
          onValueChange={(v) => {
            setPage(1)
            setOwner(v as typeof owner)
          }}
        >
          <SelectTrigger className={selectClass} aria-label="归属">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ops">运营池</SelectItem>
            <SelectItem value="me">我的个人池</SelectItem>
            <SelectItem value="shared">已共享</SelectItem>
            <SelectItem value="all">全部归属</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line-selected bg-primary/5 px-3 py-2 text-body">
          <span className="text-muted-foreground">已选 {selectedIds.length} 项</span>
          <Button
            size="sm"
            variant="outline"
            disabled={sweepMut.isPending}
            onClick={() => sweepMut.mutate(selectedIds)}
          >
            {sweepMut.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldAlert className="h-4 w-4" />
            )}
            批量巡检
          </Button>
          <Button size="sm" variant="outline" onClick={() => openClaimDialog(selectedIds, 'claim')}>
            批量认领
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => openClaimDialog(selectedIds, 'release')}
          >
            批量释放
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
                toast.error('选中项里没有个人池账号（运营池账号本来就全局可用）')
                return
              }
              unshareSelectedMut.mutate(ids)
            }}
          >
            批量取消共享
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>
            取消选择
          </Button>
        </div>
      )}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
