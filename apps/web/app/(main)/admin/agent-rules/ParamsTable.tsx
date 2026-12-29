// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'
import { Shield } from 'lucide-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Tooltip } from '@/components/feedback'
import { badgeToneCls, dotCls } from './helpers'
import type { RuleParam } from './types'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { StatusPill } from '@ihui/ui-react'

interface Props {
  rows: RuleParam[]
  isLoading: boolean
  error: Error | null
  onDelete: (param: RuleParam) => void
  deletePending: boolean
}

export function ParamsTable({ rows, isLoading, error, onDelete, deletePending }: Props) {
  const t = useTranslations('admin.agentRules')
  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'c1',
      title: t('paramId'),
      render: (param) => <>{param.id}</>,
    },
    {
      key: 'c2',
      title: t('paramRuleId'),
      render: (param) => <>{param.ruleId}</>,
    },
    {
      key: 'c3',
      title: t('paramName'),
      render: (param) => <>{param.name}</>,
    },
    {
      key: 'c4',
      title: t('paramCode'),
      render: (param) => <>{param.code}</>,
    },
    {
      key: 'c5',
      title: t('paramType'),
      render: (param) => <>{param.type}</>,
    },
    {
      key: 'c6',
      title: t('paramValue'),
      render: (param) => <>{param.value}</>,
    },
    {
      key: 'c7',
      title: t('status'),
      render: (param) => {
        const enabled = param.status === 1
        return (
          <>
            <StatusPill className={badgeToneCls(enabled)}>
              <span className={dotCls(enabled)} />
              {enabled ? t('enable') : t('disable')}
            </StatusPill>
          </>
        )
      },
    },
    {
      key: 'c8',
      title: t('actions'),
      align: 'right',
      render: (param) => (
        <>
          <div className="flex items-center justify-end gap-1">
            <Tooltip content={t('delete')}>
              <span className="inline-flex">
                <RowDeleteButton onClick={() => onDelete(param)} disabled={deletePending} />
              </span>
            </Tooltip>
          </div>
        </>
      ),
    },
  ]

  return (
    <DataTable<(typeof rows)[number]>
      columns={columns}
      data={rows}
      rowKey={(param, index) => String(param.id ?? index)}
      loading={isLoading}
      errorState={error ? <>{toUserFriendlyMessage(error)}</> : undefined}
      emptyState={
        <>
          <Shield className="empty-state-icon" />
          {t('noData')}
        </>
      }
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
