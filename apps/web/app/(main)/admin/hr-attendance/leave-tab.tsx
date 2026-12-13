// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { HasPermi } from '@/components/auth/HasPermi'

import { api, PERM, RESOURCE } from './helpers'
import { Section } from './section'
import type { HrLeaveRequest, ListData } from './types'
import { AdminTable } from '@/components/common'

export function LeaveTab({ t }: { t: ReturnType<typeof useTranslations> }) {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['hr', 'leave'],
    queryFn: () => api<ListData<HrLeaveRequest>>(`${RESOURCE}/leave`),
  })
  const decide = useMutation({
    mutationFn: (p: { id: string; decision: 'approved' | 'rejected' }) =>
      api(`${RESOURCE}/leave/${p.id}/approve`, {
        method: 'PUT',
        body: JSON.stringify({ decision: p.decision }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr', 'leave'] })
      toast.success(t('updateSuccess'))
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const list = data?.list ?? []
  return (
    <Section title={t('tabLeave')}>
      {isLoading ? (
        <p className="text-muted-foreground">{t('loading')}</p>
      ) : list.length === 0 ? (
        <p className="text-muted-foreground">{t('noData')}</p>
      ) : (
        <AdminTable className="font-[weight:inherit] w-full text-body">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="px-2 py-1">{t('colEmployeeNo')}</th>
              <th className="px-2 py-1">{t('colStart')}</th>
              <th className="px-2 py-1">{t('colEnd')}</th>
              <th className="px-2 py-1">{t('colReason')}</th>
              <th className="px-2 py-1">{t('colStatus')}</th>
              <th className="px-2 py-1">{t('colActions')}</th>
            </tr>
          </thead>
          <tbody>
            {list.map((l) => (
              <tr key={l.id} className="even:bg-muted/30">
                <td className="px-2 py-1">{l.employeeId}</td>
                <td className="px-2 py-1">{l.startDate}</td>
                <td className="px-2 py-1">{l.endDate}</td>
                <td className="px-2 py-1">{l.reason}</td>
                <td className="px-2 py-1">
                  {t(
                    `status${l.status.charAt(0).toUpperCase()}${l.status.slice(1)}` as 'statusPending',
                  )}
                </td>
                <td className="px-2 py-1 space-x-2">
                  <HasPermi code={`${PERM}:manage`}>
                    <button
                      className="text-primary hover:underline"
                      onClick={() => decide.mutate({ id: l.id, decision: 'approved' })}
                    >
                      {t('approve')}
                    </button>
                    <button
                      className="text-destructive hover:underline"
                      onClick={() => decide.mutate({ id: l.id, decision: 'rejected' })}
                    >
                      {t('reject')}
                    </button>
                  </HasPermi>
                </td>
              </tr>
            ))}
          </tbody>
        </AdminTable>
      )}
    </Section>
  )
}
