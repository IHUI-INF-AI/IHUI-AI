// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Power, RefreshCw } from 'lucide-react'
import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ihui/ui-react'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import {
  REMOTE_POWER_ACTIONS,
  REMOTE_POWER_AUDIT_ACTION_LABELS_ZH,
  REMOTE_POWER_AUDIT_STATUSES,
  REMOTE_POWER_AUDIT_STATUS_LABELS_ZH,
  REMOTE_POWER_ERROR_KEYS,
  remotePowerErrorMessageZh,
  type RemotePowerAction,
  type RemotePowerAuditStatus,
} from '@ihui/shared/constants/remote-power'

import { apiOrThrow } from '@/lib/api'
import { selectClassCompactAuto } from '@/lib/form-styles'
import { AdminTablePage } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { DataTable, type Column } from '@/components/data'

interface AuditRecord {
  requestId: string
  userId: string
  deviceId: string
  action: string
  status: string
  errorCode: string | null
  delaySec: number | null
  relayDeviceId: string | null
  finishedAt: number | null
  createdAt: number
}

type TFn = (key: string, values?: Record<string, string | number>) => string

const ACTION_KEYS: Record<RemotePowerAction | 'wake', string> = {
  lock: 'actionLock',
  sleep: 'actionSleep',
  hibernate: 'actionHibernate',
  shutdown: 'actionShutdown',
  reboot: 'actionReboot',
  wake: 'actionWake',
}

const STATUS_KEYS: Record<RemotePowerAuditStatus, string> = {
  pending: 'statusPending',
  accepted: 'statusAccepted',
  countdown: 'statusCountdown',
  executing: 'statusExecuting',
  succeeded: 'statusSucceeded',
  cancelled: 'statusCancelled',
  failed: 'statusFailed',
  rejected: 'statusRejected',
  wake_requested: 'statusWakeRequested',
  wake_sent: 'statusWakeSent',
  wake_succeeded: 'statusWakeSucceeded',
  wake_failed: 'statusWakeFailed',
}

function formatTime(ms: number | null): string {
  if (!ms) return '—'
  try {
    return new Date(ms).toLocaleString('zh-CN', { hour12: false })
  } catch {
    return '—'
  }
}

export default function RemotePowerAuditPage() {
  const t = useTranslations() as unknown as TFn
  const tk = React.useCallback(
    (key: string, values?: Record<string, string | number>) =>
      t(`admin.remotePowerAudit.${key}`, values),
    [t],
  )
  const [actionFilter, setActionFilter] = React.useState('all')
  const [statusFilter, setStatusFilter] = React.useState('all')

  const query = useQuery({
    queryKey: ['admin', 'remote-power-audit', actionFilter, statusFilter],
    queryFn: () => {
      const params = new URLSearchParams({ limit: '200' })
      if (actionFilter !== 'all') params.set('action', actionFilter)
      if (statusFilter !== 'all') params.set('status', statusFilter)
      return apiOrThrow<{ items: AuditRecord[]; total: number }>(
        `/api/admin/remote-power/audit?${params.toString()}`,
      )
    },
  })

  const list = query.data?.items ?? []
  const total = query.data?.total ?? list.length

  const actionLabel = (action: string): string => {
    if (action === 'wake' || REMOTE_POWER_ACTIONS.includes(action as RemotePowerAction)) {
      return tk(ACTION_KEYS[action as RemotePowerAction | 'wake'])
    }
    return REMOTE_POWER_AUDIT_ACTION_LABELS_ZH[action as RemotePowerAction | 'wake'] ?? action
  }

  const statusLabel = (status: string): string => {
    if ((REMOTE_POWER_AUDIT_STATUSES as readonly string[]).includes(status)) {
      return tk(STATUS_KEYS[status as RemotePowerAuditStatus])
    }
    return REMOTE_POWER_AUDIT_STATUS_LABELS_ZH[status as RemotePowerAuditStatus] ?? status
  }

  const errorLabel = (code: string | null): string => {
    if (!code) return '—'
    const fullKey = REMOTE_POWER_ERROR_KEYS[code]
    return fullKey ? t(fullKey) : remotePowerErrorMessageZh(code, tk('unknownError'))
  }

  const columns: Column<AuditRecord>[] = [
    {
      key: 'createdAt',
      title: tk('colTime'),
      render: (item) => <span className="text-muted-foreground">{formatTime(item.createdAt)}</span>,
    },
    {
      key: 'userId',
      title: tk('colUser'),
      render: (item) => <span className="font-[weight:inherit] font-mono text-label">{item.userId}</span>,
    },
    {
      key: 'deviceId',
      title: tk('colDevice'),
      render: (item) => <span className="font-[weight:inherit] font-mono text-label">{item.deviceId}</span>,
    },
    {
      key: 'action',
      title: tk('colAction'),
      render: (item) => <span className="font-medium">{actionLabel(item.action)}</span>,
    },
    {
      key: 'status',
      title: tk('colStatus'),
      render: (item) => <span>{statusLabel(item.status)}</span>,
    },
    {
      key: 'delaySec',
      title: tk('colDelay'),
      render: (item) => (
        <span className="text-muted-foreground">
          {item.delaySec === null || item.delaySec === undefined
            ? tk('delayNone')
            : item.delaySec > 0
              ? tk('seconds', { seconds: item.delaySec })
              : tk('delayNone')}
        </span>
      ),
    },
    {
      key: 'relayDeviceId',
      title: tk('colRelay'),
      render: (item) =>
        item.relayDeviceId ? (
          <span className="font-[weight:inherit] font-mono text-label">{item.relayDeviceId}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: 'errorCode',
      title: tk('colError'),
      render: (item) =>
        item.errorCode ? (
          <span className="font-[weight:inherit] text-label text-muted-foreground">{errorLabel(item.errorCode)}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
  ]

  return (
    <AdminTablePage
      icon={Power}
      title={tk('title')}
      subtitle={tk('subtitle')}
      toolbar={
        <div className="flex flex-wrap items-center gap-2">
          <Select value={actionFilter} onValueChange={setActionFilter}>
            <SelectTrigger className={selectClassCompactAuto} aria-label={tk('colAction')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{tk('allActions')}</SelectItem>
              {[...REMOTE_POWER_ACTIONS, 'wake'].map((action) => (
                <SelectItem key={action} value={action}>
                  {actionLabel(action)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className={selectClassCompactAuto} aria-label={tk('colStatus')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{tk('allStatuses')}</SelectItem>
              {REMOTE_POWER_AUDIT_STATUSES.map((status) => (
                <SelectItem key={status} value={status}>
                  {statusLabel(status)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            {tk('refresh')}
          </Button>
          <span className="font-[weight:inherit] text-label text-muted-foreground">{tk('totalCount', { total })}</span>
        </div>
      }
    >
      <DataTable
        columns={columns}
        data={list}
        rowKey={(item) => item.requestId}
        loading={query.isLoading}
        errorState={
          query.error ? (
            <ErrorState
              dense
              message={tk('loadFailed')}
              hint={toUserFriendlyMessage(query.error)}
              onRetry={() => void query.refetch()}
            />
          ) : undefined
        }
        emptyState={
          <div className="py-3">
            <Power className="empty-state-icon" />
            {tk('noData')}
          </div>
        }
      />
    </AdminTablePage>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
