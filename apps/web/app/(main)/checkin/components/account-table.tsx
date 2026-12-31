// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { formatLocalYmd as localDateStr } from '@ihui/shared/utils/date-utils'

// 签到账号表:平台/分组筛选、勾选批量、行内重命名、积分与操作列全部内聚。
// 页面只保留数据与动作,不再重复写表格结构。

import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useTranslations } from 'next-intl'
import { FolderPen, KeyRound, Laptop } from 'lucide-react'
import {
  Loading,
  Button,
  Input,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  NativeSelect,
  StatusPill,
} from '@ihui/ui-react'
import type { CheckinAccount } from '@ihui/api-client'
import { CHECKIN_PLATFORMS } from '@ihui/types'
import { formatIsoDateTimeText } from '@ihui/shared/utils/date-utils'
import { TruncatedText } from '@/components/common/TruncatedText'
import { useCheckinResultLabel } from './use-checkin-result-label'
import { Tooltip } from '@/components/feedback'
import { Checkbox } from '@/components/form'
import { toggleSetValue } from '@ihui/shared/utils/toggle-set'

const DAY_MS = 86_400_000

type PlatformFilter = 'all' | (typeof CHECKIN_PLATFORMS)[number]

const PLATFORM_OPTION_LABEL_KEY: Record<(typeof CHECKIN_PLATFORMS)[number], string> = {
  trae: 'platformTrae',
  workbuddy: 'platformWorkbuddy',
  qoder: 'platformQoder',
  minimax: 'platformMinimax',
  loomy: 'platformLoomy',
  raccoon: 'platformRaccoon',
}

const PLATFORM_BADGES: Record<string, { label: string; tone: string }> = {
  qoder: { label: 'Qoder', tone: 'bg-purple-500/10 text-purple-600' },
  workbuddy: { label: 'WorkBuddy', tone: 'bg-emerald-500/10 text-emerald-600' },
  minimax: { label: 'MiniMax', tone: 'bg-teal-500/10 text-teal-600' },
  doubao: { label: 'Doubao', tone: 'bg-sky-500/10 text-sky-600' },
  loomy: { label: 'Loomy', tone: 'bg-indigo-500/10 text-indigo-600' },
  raccoon: { label: '小浣熊', tone: 'bg-amber-500/10 text-amber-600' },
  trae: { label: 'TRAE', tone: 'bg-orange-500/10 text-orange-600' },
}

interface CreditInfo {
  remaining: number | null
  error?: string
  delta?: number
  ts: number
}

interface AccountTableProps {
  accounts: CheckinAccount[]
  platformFilter: PlatformFilter
  onPlatformFilterChange: (value: PlatformFilter) => void
  groupFilter: string
  onGroupFilterChange: (value: string) => void
  selectedIds: Set<number>
  onSelectedIdsChange: React.Dispatch<React.SetStateAction<Set<number>>>
  renamingId: number | null
  renameDraft: string
  onRenameDraftChange: (value: string) => void
  renameInputRef: React.RefObject<HTMLInputElement | null>
  renaming: boolean
  onStartRename: (account: CheckinAccount) => void
  onCommitRename: (account: CheckinAccount) => void
  onCancelRename: () => void
  creditsInfo: Record<number, CreditInfo>
  creditsRefreshing: Set<number>
  checkingId: number | null
  allChecking: boolean
  onToggleEnabled: (account: CheckinAccount, enabled: boolean) => void
  onManualCheckin: (account: CheckinAccount) => void
  onEditJwt: (account: CheckinAccount) => void
  onEditGroup: (account: CheckinAccount) => void
  onEditDeviceMap: (account: CheckinAccount) => void
  onDelete: (account: CheckinAccount) => void
}

// 今日是否已签到:最近一次记录成功且发生在本地今天。今日失败不算已签,允许当天重试。
const isCheckedInToday = (account: CheckinAccount) => {
  const last = account.last_record
  if (!last || last.ok !== true || !last.created_at) return false
  return localDateStr(new Date(last.created_at)) === localDateStr(new Date())
}

export function AccountTable({
  accounts,
  platformFilter,
  onPlatformFilterChange,
  groupFilter,
  onGroupFilterChange,
  selectedIds,
  onSelectedIdsChange,
  renamingId,
  renameDraft,
  onRenameDraftChange,
  renameInputRef,
  renaming,
  onStartRename,
  onCommitRename,
  onCancelRename,
  creditsInfo,
  creditsRefreshing,
  checkingId,
  allChecking,
  onToggleEnabled,
  onManualCheckin,
  onEditJwt,
  onEditGroup,
  onEditDeviceMap,
  onDelete,
}: AccountTableProps) {
  const t = useTranslations('checkinAssistant')

  // 短时间:MM-DD HH:mm
  const formatShortTime = (iso: string) => iso.slice(5, 16).replace('T', ' ')

  // JWT 到期徽章:过期红色 / 7 天内琥珀(含剩余天数) / 正常灰色小字到期日 / null 不显示
  const renderJwtBadge = (jwtExp: string | null) => {
    if (!jwtExp) return null
    const expMs = Date.parse(jwtExp)
    if (Number.isNaN(expMs)) return null
    const remainingMs = expMs - Date.now()
    if (remainingMs <= 0) {
      return (
        <StatusPill tone="danger" className="text-size-badge">
          {t('jwtExpired')}
        </StatusPill>
      )
    }
    const days = Math.ceil(remainingMs / DAY_MS)
    if (days <= 7) {
      return (
        <StatusPill tone="warning" className="text-size-badge">
          {t('jwtExpiresSoon', { days })}
        </StatusPill>
      )
    }
    return <span className="text-size-badge text-muted-foreground">{jwtExp.slice(0, 10)}</span>
  }

  // 冷却徽章:cooldown_until 为未来时间时显示琥珀色到期时刻
  const renderCooldownBadge = (cooldownUntil: string | null) => {
    if (!cooldownUntil) return null
    const untilMs = Date.parse(cooldownUntil)
    if (Number.isNaN(untilMs) || untilMs <= Date.now()) return null
    return (
      <StatusPill tone="warning" className="text-size-badge">
        {t('cooldownUntil', { time: formatShortTime(cooldownUntil) })}
      </StatusPill>
    )
  }

  const renderResult = useCheckinResultLabel()

  // 平台徽章(品牌名不进 i18n):qoder 紫 / trae 橙 / workbuddy 绿 / minimax 青 / loomy 靛 / 小浣熊 琥珀
  const renderPlatformBadge = (platform: string | undefined) => {
    const badge = PLATFORM_BADGES[platform ?? 'trae'] ?? PLATFORM_BADGES.trae
    if (!badge) return null
    return (
      <StatusPill
        className="text-size-badge"
        toneClassName={`border border-line-container ${badge.tone}`}
      >
        {badge.label}
      </StatusPill>
    )
  }

  const renderGroupBadge = (group: string) =>
    group ? (
      <StatusPill tone="info" className="text-size-badge">
        {group}
      </StatusPill>
    ) : null

  const distinctGroups = React.useMemo(
    () => Array.from(new Set(accounts.map((a) => a.group ?? '').filter((g) => g !== ''))).sort(),
    [accounts],
  )

  const visibleAccounts = React.useMemo(
    () =>
      accounts.filter(
        (a) =>
          (groupFilter === 'all' ? true : (a.group ?? '') === groupFilter) &&
          (platformFilter === 'all' ? true : (a.platform ?? 'trae') === platformFilter),
      ),
    [accounts, groupFilter, platformFilter],
  )

  const allVisibleSelected =
    visibleAccounts.length > 0 && visibleAccounts.every((a) => selectedIds.has(a.id))

  const toggleSelected = (id: number) => {
    onSelectedIdsChange((prev) => {
      return toggleSetValue(prev, id)
    })
  }

  const toggleSelectAllVisible = () => {
    onSelectedIdsChange((prev) => {
      const next = new Set(prev)
      if (allVisibleSelected) visibleAccounts.forEach((a) => next.delete(a.id))
      else visibleAccounts.forEach((a) => next.add(a.id))
      return next
    })
  }

  return (
    <>
      {/* 平台筛选(恒显)+ 分组筛选(有分组才显示);窄工作区换行不溢出 */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <NativeSelect
          data-testid="platform-filter"
          aria-label={t('platformAll')}
          value={platformFilter}
          onChange={(e) => onPlatformFilterChange(e.target.value as PlatformFilter)}
          className="h-8 rounded-md border border-line-container bg-background px-2 text-label"
        >
          <option value="all">{t('platformAll')}</option>
          {CHECKIN_PLATFORMS.map((platform) => (
            <option key={platform} value={platform}>
              {t(PLATFORM_OPTION_LABEL_KEY[platform])}
            </option>
          ))}
        </NativeSelect>
        {distinctGroups.length > 0 && (
          <NativeSelect
            data-testid="group-filter"
            aria-label={t('filterGroupAll')}
            value={groupFilter}
            onChange={(e) => onGroupFilterChange(e.target.value)}
            className="h-8 rounded-md border border-line-container bg-background px-2 text-label"
          >
            <option value="all">{t('filterGroupAll')}</option>
            {distinctGroups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
            <option value="">{t('groupUngrouped')}</option>
          </NativeSelect>
        )}
      </div>
      <div className="overflow-x-auto rounded-xl">
        {/* min-w only floors the narrowest usable width; column show/hide is driven by the
            container-query ladder in globals.css. table-fixed pins declared widths so an
            overlong UUID account name no longer squeezes the rest into slivers. */}
        <Table className="min-w-[380px] table-fixed">
          <TableHeader>
            <TableRow>
              <TableHead className="w-8">
                <Checkbox
                  aria-label={t('selectAllVisible')}
                  checked={allVisibleSelected}
                  onChange={() => toggleSelectAllVisible()}
                />
              </TableHead>
              <TableHead>{t('colName')}</TableHead>
              <TableHead className="w-[72px]">{t('colEnabled')}</TableHead>
              <TableHead className="checkin-col-last-checkin w-[148px]">
                {t('colLastCheckin')}
              </TableHead>
              <TableHead className="checkin-col-credits w-[88px]">{t('colCredits')}</TableHead>
              <TableHead className="checkin-col-actions w-[272px] text-right">
                {t('colActions')}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleAccounts.map((account) => (
              <TableRow key={account.id}>
                <TableCell>
                  <Checkbox
                    aria-label={t('selectAccount', { name: account.name })}
                    checked={selectedIds.has(account.id)}
                    onChange={() => toggleSelected(account.id)}
                  />
                </TableCell>
                <TableCell>
                  {/* UUID-shaped account name: truncate + hover;点击即行内重命名 */}
                  {renamingId === account.id ? (
                    <Input
                      ref={renameInputRef}
                      value={renameDraft}
                      aria-label={t('rename')}
                      onChange={(e) => onRenameDraftChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') onCommitRename(account)
                        if (e.key === 'Escape') onCancelRename()
                      }}
                      onBlur={() => onCommitRename(account)}
                      disabled={renaming}
                      className="h-7 max-w-[420px] text-body"
                    />
                  ) : (
                    <Tooltip content={t('rename')}>
                      <Button
                        variant="bare"
                        size="auto"
                        type="button"
                        aria-label={t('rename')}
                        onClick={() => onStartRename(account)}
                        className="block max-w-full cursor-text text-left"
                      >
                        <TruncatedText value={account.name} className="max-w-[420px] font-medium" />
                      </Button>
                    </Tooltip>
                  )}
                  <div className="mt-1 flex flex-wrap items-center gap-1">
                    {renderPlatformBadge(account.platform)}
                    {renderGroupBadge(account.group)}
                    {renderJwtBadge(account.jwt_exp)}
                    {renderCooldownBadge(account.cooldown_until)}
                    {isCheckedInToday(account) && (
                      <StatusPill tone="success" className="text-size-badge">
                        {t('checkedInToday')}
                      </StatusPill>
                    )}
                  </div>
                  {/* Fallback slot for the last-checkin column: strictly complementary to that
                      column's visibility, never duplicated nor lost. See globals.css .checkin-page. */}
                  <div className="checkin-name-last-checkin mt-1 text-size-badge text-muted-foreground">
                    {account.last_record
                      ? `${renderResult(account.last_record.ok)} · ${formatIsoDateTimeText(account.last_record.created_at, t('none'))}`
                      : t('none')}
                  </div>
                </TableCell>
                <TableCell>
                  <Switch
                    checked={account.enabled}
                    onCheckedChange={(checked) => onToggleEnabled(account, checked)}
                    aria-label={t('colEnabled')}
                  />
                </TableCell>
                <TableCell className="checkin-col-last-checkin">
                  {account.last_record ? (
                    <div className="text-label">
                      <div>{renderResult(account.last_record.ok)}</div>
                      <div className="text-muted-foreground">
                        {formatIsoDateTimeText(account.last_record.created_at, t('none'))}
                      </div>
                      {account.last_record.ok === false && account.last_record.message && (
                        <TruncatedText
                          value={account.last_record.message}
                          className="mt-0.5 text-size-badge text-muted-foreground"
                        />
                      )}
                    </div>
                  ) : (
                    <span className="text-label text-muted-foreground">{t('none')}</span>
                  )}
                </TableCell>
                <TableCell className="checkin-col-credits">
                  {(() => {
                    const info = creditsInfo[account.id]
                    if (creditsRefreshing.has(account.id)) {
                      return (
                        <span className="flex items-center gap-1 text-label text-muted-foreground">
                          <Loading iconOnly size="md" className="h-3 w-3" />
                          {t('creditRefreshing')}
                        </span>
                      )
                    }
                    if (info) {
                      return (
                        <div className="text-label">
                          {info.error ? (
                            <span className="text-amber-600">{t('creditQueryFail')}</span>
                          ) : (
                            <>
                              <div className="font-medium">{info.remaining ?? '-'}</div>
                              {typeof info.delta === 'number' && info.delta !== 0 && (
                                <div
                                  className={info.delta > 0 ? 'text-green-600' : 'text-destructive'}
                                >
                                  {info.delta > 0 ? `+${info.delta}` : info.delta}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      )
                    }
                    return (
                      account.last_record?.credits ?? (
                        <span className="text-label text-muted-foreground">{t('none')}</span>
                      )
                    )
                  })()}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={checkingId !== null || allChecking || isCheckedInToday(account)}
                      aria-label={
                        isCheckedInToday(account)
                          ? t('checkedInToday')
                          : checkingId === account.id
                            ? t('checking')
                            : t('manualCheckin')
                      }
                      onClick={() => onManualCheckin(account)}
                    >
                      {checkingId === account.id && (
                        <Loading iconOnly size="md" className="mr-1 h-3 w-3" />
                      )}
                      {/* Label hidden below 459px content width by container query; accessible
                          name comes from aria-label */}
                      <span className="checkin-manual-label">
                        {isCheckedInToday(account)
                          ? t('checkedInToday')
                          : checkingId === account.id
                            ? t('checking')
                            : t('manualCheckin')}
                      </span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t('editJwt')}
                      onClick={() => onEditJwt(account)}
                    >
                      <KeyRound className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t('editGroup')}
                      onClick={() => onEditGroup(account)}
                    >
                      <FolderPen className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t('editDeviceMap')}
                      onClick={() => onEditDeviceMap(account)}
                    >
                      <Laptop className="h-4 w-4" />
                    </Button>
                    <RowDeleteButton
                      variant="ghost"
                      size="sm"
                      aria-label={t('delete')}
                      onClick={() => onDelete(account)}
                      tone="default"
                      iconClassName="h-4 w-4 text-destructive"
                    />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
