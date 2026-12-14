// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { useTranslations } from 'next-intl'
import { Edit, Trash2, CheckCircle, XCircle, ClipboardList } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { HasPermi } from '@/components/auth/HasPermi'
import { Tooltip } from '@/components/feedback'
import { STATUS_STYLE, STATUS_KEY } from './helpers'
import type { AgentTask } from './types'

interface Props {
  list: AgentTask[]
  isLoading: boolean
  onApprove: (id: string) => void
  onReject: (id: string) => void
  onEdit: (item: AgentTask) => void
  onDelete: (item: AgentTask) => void
}

export function AgentTaskTable({ list, isLoading, onApprove, onReject, onEdit, onDelete }: Props) {
  const t = useTranslations('admin.agentTask')
  const columns: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: t('colTitle'),
      render: (item) => <>{item.title || '-'}</>,
    },
    {
      key: 'c2',
      title: t('colCreator'),
      render: (item) => <>{item.createdName || '-'}</>,
    },
    {
      key: 'c3',
      title: t('colClosingTime'),
      render: (item) => <>{item.closingTime || '-'}</>,
    },
    {
      key: 'c4',
      title: t('colCycle'),
      render: (item) => <>{item.cycle ? `${item.cycle}${item.cycleUnit || ''}` : '-'}</>,
    },
    {
      key: 'c5',
      title: t('colPriceRange'),
      render: (item) => (
        <>
          {item.lowestPrice || item.peakPrice
            ? `${item.lowestPrice || '-'} - ${item.peakPrice || '-'}`
            : '-'}
        </>
      ),
    },
    {
      key: 'c6',
      title: t('colStatus'),
      render: (item) => (
        <>
          <span
            className={`inline-flex items-center rounded-md px-2 py-0.5 text-label font-medium ${STATUS_STYLE[item.status] ?? 'bg-muted text-muted-foreground'}`}
          >
            {t(STATUS_KEY[item.status] ?? 'statusUnknown')}
          </span>
        </>
      ),
    },
    {
      key: 'c7',
      title: t('colActions'),
      align: 'right',
      render: (item) => (
        <>
          <div className="flex justify-end gap-1">
            {item.status === 0 && (
              <>
                <HasPermi code="ai:agenttask:edit">
                  <Tooltip content={t('approve')}>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onApprove(item.id)}
                      className="text-emerald-600"
                    >
                      <CheckCircle className="h-4 w-4" />
                    </Button>
                  </Tooltip>
                </HasPermi>
                <HasPermi code="ai:agenttask:edit">
                  <Tooltip content={t('reject')}>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onReject(item.id)}
                      className="text-amber-600"
                    >
                      <XCircle className="h-4 w-4" />
                    </Button>
                  </Tooltip>
                </HasPermi>
              </>
            )}
            <HasPermi code="ai:agenttask:edit">
              <Tooltip content={t('edit')}>
                <Button variant="ghost" size="sm" onClick={() => onEdit(item)}>
                  <Edit className="h-4 w-4" />
                </Button>
              </Tooltip>
            </HasPermi>
            <HasPermi code="ai:agenttask:remove">
              <Tooltip content={t('delete')}>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onDelete(item)}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </Tooltip>
            </HasPermi>
          </div>
        </>
      ),
    },
  ]

  return (
    <DataTable<(typeof list)[number]>
      columns={columns}
      data={list}
      rowKey={(item, index) => String(item.id ?? index)}
      loading={isLoading}
      emptyState={
        <>
          <ClipboardList className="empty-state-icon" />
          {t('empty')}
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
