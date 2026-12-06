// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Loader2, ShieldCheck, UserCheck, UserX } from 'lucide-react'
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
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-body">
        <thead className="bg-muted/50 text-left text-label uppercase text-muted-foreground">
          <tr>
            <th className="px-4 py-2.5 font-medium">用户</th>
            <th className="px-4 py-2.5 font-medium">真实姓名</th>
            <th className="px-4 py-2.5 font-medium">身份证号</th>
            <th className="px-4 py-2.5 font-medium">状态</th>
            <th className="px-4 py-2.5 font-medium">来源 / 核验</th>
            <th className="px-4 py-2.5 font-medium">提交时间</th>
            <th className="px-4 py-2.5 text-right font-medium">操作</th>
          </tr>
        </thead>
        <tbody>
          {isLoading ? (
            <tr>
              <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                加载中…
              </td>
            </tr>
          ) : error ? (
            <tr>
              <td colSpan={7} className="px-4 py-10 text-center text-destructive">
                {error.message}
              </td>
            </tr>
          ) : list.length === 0 ? (
            <tr>
              <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                <ShieldCheck className="mx-auto mb-2 h-8 w-8 opacity-40" />
                暂无实名认证记录
              </td>
            </tr>
          ) : (
            list.map((item) => (
              <tr key={item.userUuid} className="transition-colors hover:bg-muted/30">
                <td className="px-4 py-2.5 font-mono text-label text-muted-foreground">
                  {shortUserUuid(item.userUuid)}
                </td>
                <td className="px-4 py-2.5 font-medium">{item.realName || '-'}</td>
                <td className="px-4 py-2.5 font-mono text-label">{maskIdCard(item.idCard)}</td>
                <td className="px-4 py-2.5">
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
                </td>
                <td className="px-4 py-2.5 text-label text-muted-foreground">
                  {item.authStatus === 'approved'
                    ? verificationLabel(item.authSource)
                    : sourceLabel(item.authSource)}
                </td>
                <td className="px-4 py-2.5 text-label text-muted-foreground">
                  {formatShortDateTime(item.createdAt)}
                </td>
                <td className="px-4 py-2.5 text-right">
                  {item.authStatus === 'pending' ? (
                    <HasPermi code={`${PERM}:edit`}>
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
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
