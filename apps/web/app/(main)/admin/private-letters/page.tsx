// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Mail } from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { DataTable, type Column } from '@/components/data'
import { ErrorState } from '@/components/common/ErrorState'
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@ihui/ui-react'

interface PrivateLetter {
  id: number
  senderId: string
  senderName: string | null
  receiverId: string
  receiverName: string | null
  content: string
  isRead: boolean
  createdAt: string
}

export default function PrivateLettersPage() {
  const t = useTranslations('admin.privateLetters')
  const tc = useTranslations('common')
  const tf = t as unknown as (key: string) => string
  const [detail, setDetail] = React.useState<PrivateLetter | null>(null)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'private-letters'],
    queryFn: () => apiOrThrow<{ list: PrivateLetter[] }>('/api/admin/private-letters'),
  })

  const list = data?.list ?? []

  const columns: Column<PrivateLetter>[] = [
    {
      key: 'senderName',
      title: t('colSender'),
      render: (item) => <span className="font-medium">{item.senderName ?? '-'}</span>,
    },
    { key: 'receiverName', title: t('colReceiver'), render: (item) => item.receiverName ?? '-' },
    {
      key: 'content',
      title: t('colLastMessage'),
      render: (item) => (
        <span className="block max-w-xs break-words text-muted-foreground">{item.content}</span>
      ),
    },
    {
      key: 'createdAt',
      title: t('colUpdatedAt'),
      render: (item) => <span className="text-muted-foreground">{item.createdAt}</span>,
    },
    {
      key: 'actions',
      title: t('colActions'),
      render: (item) => (
        <Button
          variant="bare"
          size="auto"
          className="text-primary hover:underline"
          onClick={() => setDetail(item)}
        >
          {t('view')}
        </Button>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <AdminPageTitle>{t('title')}</AdminPageTitle>
      <DataTable
        columns={columns}
        data={list}
        rowKey={(item) => item.id}
        loading={isLoading}
        errorState={
          error ? (
            <ErrorState
              dense
              message={tf('loadFailed')}
              hint={toUserFriendlyMessage(error)}
              onRetry={() => void refetch()}
            />
          ) : undefined
        }
        emptyState={
          <div className="py-3">
            <Mail className="empty-state-icon" />
            {t('noData')}
          </div>
        }
      />

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{tf('detailTitle')}</DialogTitle>
            <DialogDescription>{tf('detailDesc')}</DialogDescription>
          </DialogHeader>
          {detail && (
            <div className="space-y-3 text-body">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-muted-foreground">{t('colSender')}：</span>
                  <span className="font-medium">{detail.senderName ?? '-'}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">{t('colReceiver')}：</span>
                  <span className="font-medium">{detail.receiverName ?? '-'}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-muted-foreground">{tf('readStatus')}</span>
                  <span className={detail.isRead ? 'text-emerald-600' : 'text-muted-foreground'}>
                    {detail.isRead ? tf('read') : tf('unread')}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">{t('colUpdatedAt')}：</span>
                  <span>{detail.createdAt}</span>
                </div>
              </div>
              <div className="space-y-1">
                <span className="text-muted-foreground">{t('colLastMessage')}：</span>
                <div className="rounded-md bg-muted/30 p-3 whitespace-pre-wrap break-words">
                  {detail.content}
                </div>
              </div>
            </div>
          )}
          <div className="flex justify-end">
            <Button variant="tertiary" onClick={() => setDetail(null)}>
              {tc('close')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
