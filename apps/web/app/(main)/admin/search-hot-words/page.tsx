// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Button, Input } from '@ihui/ui-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Search } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { AdminPageContainer, AdminPageTitle } from '@/components/common'
import { DataTable, type Column } from '@/components/data'
import { confirmDialog } from '@/components/feedback'

interface HotWord {
  id: string
  word: string
  searchCount?: number
  status: number
}

export default function AdminSearchHotWordsPage() {
  const t = useTranslations('admin.searchHotWords')
  const tc = useTranslations('common')
  const qc = useQueryClient()
  const [newWord, setNewWord] = React.useState('')

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'search-hot-words'],
    queryFn: () => apiOrThrow<{ list: HotWord[] }>('/api/search/hot-words'),
  })

  const addMut = useMutation({
    mutationFn: (word: string) =>
      apiOrThrow<void>('/api/search/hot-words', {
        method: 'POST',
        body: JSON.stringify({ word }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'search-hot-words'] })
      setNewWord('')
      toast.success(t('addSuccess'))
    },
  })

  const toggleMut = useMutation({
    mutationFn: (item: { id: string; status: number }) =>
      apiOrThrow<void>(`/api/search/hot-words/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: item.status === 1 ? 0 : 1 }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'search-hot-words'] })
      toast.success(t('toggleSuccess'))
    },
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) =>
      apiOrThrow<void>(`/api/search/hot-words/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'search-hot-words'] })
      toast.success(t('deleteSuccess'))
    },
  })

  const onAdd = (e: React.FormEvent) => {
    e.preventDefault()
    const w = newWord.trim()
    if (!w) return
    addMut.mutate(w)
  }

  const list = data?.list ?? []

  const columns: Column<HotWord>[] = [
    {
      key: 'word',
      title: t('colWord'),
      render: (item) => <span className="font-medium">{item.word}</span>,
    },
    {
      key: 'searchCount',
      title: t('colSearchCount'),
      render: (item) => item.searchCount ?? '—',
    },
    {
      key: 'status',
      title: t('colStatus'),
      render: (item) => (item.status === 1 ? t('enabled') : t('disabled')),
    },
    {
      key: 'actions',
      title: t('colActions'),
      render: (item) => (
        <div className="space-x-2">
          <Button
            variant="bare"
            size="auto"
            className="text-primary hover:underline"
            onClick={() => toggleMut.mutate(item)}
            disabled={toggleMut.isPending}
          >
            {item.status === 1 ? t('disable') : t('enable')}
          </Button>
          <Button
            variant="bare"
            size="auto"
            className="text-destructive hover:underline"
            onClick={() => {
              void confirmDialog({
                title: tc('delete'),
                content: tc('confirmIrreversibleDesc'),
                confirmText: tc('delete'),
                variant: 'danger',
              }).then((ok) => {
                if (ok) deleteMut.mutate(item.id)
              })
            }}
            disabled={deleteMut.isPending}
          >
            {t('delete')}
          </Button>
        </div>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <AdminPageTitle>{t('title')}</AdminPageTitle>

      <form onSubmit={onAdd} className="flex items-center gap-2">
        <Input
          value={newWord}
          onChange={(e) => setNewWord(e.target.value)}
          placeholder={t('wordPlaceholder')}
          className="h-9 flex-1 max-w-xs rounded-md border border-line-container bg-transparent px-3 py-1 text-body shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
        />
        <Button
          type="submit"
          className="rounded-md bg-cta px-4 text-body font-medium text-cta-foreground hover:bg-cta/90 disabled:opacity-50"
          disabled={addMut.isPending || !newWord.trim()}
        >
          {addMut.isPending ? t('adding') : t('add')}
        </Button>
      </form>

      <DataTable
        columns={columns}
        data={list}
        rowKey={(item) => item.id}
        loading={isLoading}
        emptyState={
          isError ? (
            <div className="py-3">
              <div className="mb-2 text-muted-foreground">{tc('loadFailed')}</div>
              <Button variant="outline" size="sm" onClick={() => void refetch()}>
                {tc('retry')}
              </Button>
            </div>
          ) : (
            <div className="py-3">
              <Search className="empty-state-icon" />
              {t('noData')}
            </div>
          )
        }
      />
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
