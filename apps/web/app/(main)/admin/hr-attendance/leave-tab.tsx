// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { useTranslations } from 'next-intl'
import { Button } from '@ihui/ui-react'
import { toast } from '@/components/common/Toaster'

import { HasPermi } from '@/components/auth/HasPermi'

import { api, PERM, RESOURCE } from './helpers'
import { Section } from './section'
import type { HrLeaveRequest, ListData } from './types'
import { DataTable, type Column } from '@/components/data/DataTable'

export function LeaveTab({ t }: { t: ReturnType<typeof useTranslations> }) {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['hr', 'leave'],
    queryFn: () => api<ListData<HrLeaveRequest>>(RESOURCE + '/leave'),
  })
  const decide = useMutation({
    mutationFn: (p: { id: string; decision: 'approved' | 'rejected' }) =>
      api(RESOURCE + '/leave/' + p.id + '/approve', {
        method: 'PUT',
        body: JSON.stringify({ decision: p.decision }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr', 'leave'] })
      toast.success(t('updateSuccess'))
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })
  const list = data?.list ?? []

  const columns: Column<HrLeaveRequest>[] = [
    { key: 'employeeId', title: t('colEmployeeNo'), render: (l) => l.employeeId },
    { key: 'startDate', title: t('colStart'), render: (l) => l.startDate },
    { key: 'endDate', title: t('colEnd'), render: (l) => l.endDate },
    { key: 'reason', title: t('colReason'), render: (l) => l.reason },
    {
      key: 'status',
      title: t('colStatus'),
      render: (l) =>
        t(`status${l.status.charAt(0).toUpperCase()}${l.status.slice(1)}` as 'statusPending'),
    },
    {
      key: 'actions',
      title: t('colActions'),
      render: (l) => (
        <HasPermi code={PERM + ':manage'}>
          <div className="flex items-center gap-3">
            <Button
              variant="bare"
              size="auto"
              className="text-primary hover:underline"
              onClick={() => decide.mutate({ id: l.id, decision: 'approved' })}
            >
              {t('approve')}
            </Button>
            <Button
              variant="bare"
              size="auto"
              className="text-destructive hover:underline"
              onClick={() => decide.mutate({ id: l.id, decision: 'rejected' })}
            >
              {t('reject')}
            </Button>
          </div>
        </HasPermi>
      ),
    },
  ]

  return (
    <Section title={t('tabLeave')}>
      <DataTable
        columns={columns}
        data={list}
        rowKey={(l) => l.id}
        loading={isLoading}
        emptyState={t('noData')}
      />
    </Section>
  )
}
