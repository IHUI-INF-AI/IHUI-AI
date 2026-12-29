// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { Power, ShieldCheck } from 'lucide-react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { Button, StatusPill } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { cn } from '@/lib/utils'
import { STATUS_LABEL_KEY, STATUS_STYLE } from './helpers'
import type { OAuthApp } from './types'

interface Props {
  list: OAuthApp[]
  isLoading: boolean
  togglePending: boolean
  onToggle: (a: OAuthApp) => void
  onDelete: (a: OAuthApp) => void
}

export function OauthAppTable({ list, isLoading, togglePending, onToggle, onDelete }: Props) {
  const t = useTranslations('admin.oauthApps')
  const columns: Column<(typeof list)[number]>[] = [
    {
      key: 'c1',
      title: t('colName'),
      render: (a) => <>{a.name}</>,
    },
    {
      key: 'c2',
      title: 'ClientID',
      render: (a) => <>{a.clientId}</>,
    },
    {
      key: 'c3',
      title: t('colOwner'),
      render: (a) => <>{a.ownerName || a.ownerId}</>,
    },
    {
      key: 'c4',
      title: t('colRedirect'),
      render: (a) => (
        <>
          <div className="space-y-0.5 text-label text-muted-foreground">
            {(a.redirectUris ?? []).slice(0, 2).map((u) => (
              <div key={u} className="break-words">
                {u}
              </div>
            ))}
            {a.redirectUris.length > 2 && (
              <div className="text-label">+{a.redirectUris.length - 2}</div>
            )}
          </div>
        </>
      ),
    },
    {
      key: 'c5',
      title: t('colScopes'),
      render: (a) => (
        <>
          <div className="flex flex-wrap gap-1">
            {(a.scopes ?? []).slice(0, 3).map((s) => (
              <span key={s} className="rounded bg-muted px-1.5 py-0.5 text-label">
                {s}
              </span>
            ))}
          </div>
        </>
      ),
    },
    {
      key: 'c6',
      title: t('colStatus'),
      render: (a) => (
        <>
          <StatusPill
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-label',
              STATUS_STYLE[a.status],
            )}
          >
            <ShieldCheck className="h-3 w-3" />
            {t(STATUS_LABEL_KEY[a.status])}
          </StatusPill>
        </>
      ),
    },
    {
      key: 'c7',
      title: t('colActions'),
      align: 'right',
      render: (a) => (
        <>
          <div className="flex justify-end gap-1">
            <Button size="sm" variant="ghost" onClick={() => onToggle(a)} disabled={togglePending}>
              <Power className="h-3.5 w-3.5" />
              {a.status === 'active' ? t('disable') : t('enable')}
            </Button>
            <RowDeleteButton
              aria-label={t('deleteApp')}
              size="sm"
              variant="ghost"
              onClick={() => onDelete(a)}
              tone="default"
              iconClassName="h-3.5 w-3.5"
            />
          </div>
        </>
      ),
    },
  ]

  return (
    <DataTable<(typeof list)[number]>
      columns={columns}
      data={list}
      rowKey={(a, index) => String(a.id ?? index)}
      loading={isLoading}
      emptyState={<>{t('empty')}</>}
      rowClassName="hover:bg-muted/30"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
