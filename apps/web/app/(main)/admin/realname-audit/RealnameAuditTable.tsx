// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ShieldCheck, UserCheck, UserX } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { HasPermi } from '@/components/auth/HasPermi'
import { cn } from '@/lib/utils'
import { formatShortDateTime } from '@/lib/date-utils'
import {
  PERM,
  STATUS_CLASS,
  STATUS_LABEL,
  maskIdCard,
  shortUserUuid,
  sourceLabel,
  verificationLabel,
} from './helpers'
import type { AuthItem } from './types'
import { DataTable, type Column } from '@/components/data/DataTable'

interface Props {
  list: AuthItem[]
  isLoading: boolean
  error: Error | null
  auditPending: boolean
  onApprove: (item: AuthItem) => void
  onReject: (item: AuthItem) => void
}

export function RealnameAuditTable({
  list,
  isLoading,
  error,
  auditPending,
  onApprove,
  onReject,
}: Props) {
  const columns: Column<AuthItem>[] = [
    {
      key: 'userUuid',
      title: '用户',
      render: (item) => (
        <span className="font-mono text-label text-muted-foreground">
          {shortUserUuid(item.userUuid)}
        </span>
      ),
    },
    {
      key: 'realName',
      title: '真实姓名',
      render: (item) => <span className="font-medium">{item.realName || '-'}</span>,
    },
    {
      key: 'idCard',
      title: '身份证号',
      render: (item) => <span className="font-mono text-label">{maskIdCard(item.idCard)}</span>,
    },
    {
      key: 'authStatus',
      title: '状态',
      render: (item) => (
        <>
          <span
            className={cn(
              'inline-flex rounded px-1.5 py-0.5 text-label',
              STATUS_CLASS[item.authStatus] ?? STATUS_CLASS.unverified,
            )}
          >
            {STATUS_LABEL[item.authStatus] ?? item.authStatus}
          </span>
          {item.authStatus === 'rejected' && item.rejectReason ? (
            <div className="mt-1 max-w-48 text-label text-muted-foreground">
              {item.rejectReason}
            </div>
          ) : null}
        </>
      ),
    },
    {
      key: 'source',
      title: '来源 / 核验',
      render: (item) => (
        <span className="text-label text-muted-foreground">
          {item.authStatus === 'approved'
            ? verificationLabel(item.authSource)
            : sourceLabel(item.authSource)}
        </span>
      ),
    },
    {
      key: 'createdAt',
      title: '提交时间',
      render: (item) => (
        <span className="text-label text-muted-foreground">
          {formatShortDateTime(item.createdAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      title: '操作',
      align: 'right',
      render: (item) =>
        item.authStatus === 'pending' ? (
          <HasPermi code={PERM + ':edit'}>
            <div className="flex items-center justify-end gap-1">
              <Button
                size="sm"
                variant="ghost"
                disabled={auditPending}
                onClick={() => onApprove(item)}
                className="text-emerald-600 hover:text-emerald-600"
              >
                <UserCheck className="h-4 w-4" />
                通过
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={auditPending}
                onClick={() => onReject(item)}
                className="text-destructive hover:text-destructive"
              >
                <UserX className="h-4 w-4" />
                拒绝
              </Button>
            </div>
          </HasPermi>
        ) : (
          <span className="text-label text-muted-foreground">已处理</span>
        ),
    },
  ]
  return (
    <DataTable
      columns={columns}
      data={list}
      rowKey={(item) => item.userUuid}
      loading={isLoading}
      errorState={error ? error.message : undefined}
      emptyState={
        <span className="inline-flex flex-col items-center gap-2">
          <ShieldCheck className="h-6 w-6 opacity-40" />
          暂无实名认证记录
        </span>
      }
    />
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
