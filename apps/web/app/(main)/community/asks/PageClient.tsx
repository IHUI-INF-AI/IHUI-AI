// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { HelpCircle, Plus } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { createAsk, getAsks } from '@ihui/api-client'

import { FeaturePageShell } from '@/components/layout'
import { AsksFilter } from './AsksFilter'
import { AsksList } from './AsksList'
import { AsksDialog } from './AsksDialog'
import { PAGE_SIZE } from './helpers'
import type { AskItem, AsksData, Filter } from './types'

export default function AsksPageClient() {
  const t = useTranslations('asks')
  const qc = useQueryClient()

  const [search, setSearch] = React.useState('')
  const [debounced, setDebounced] = React.useState('')
  const [filter, setFilter] = React.useState<Filter>('all')
  const [open, setOpen] = React.useState(false)
  const [title, setTitle] = React.useState('')
  const [content, setContent] = React.useState('')
  const [formError, setFormError] = React.useState<string | null>(null)

  React.useEffect(() => {
    const tm = setTimeout(() => setDebounced(search), 300)
    return () => clearTimeout(tm)
  }, [search])

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['asks', debounced],
    queryFn: async (): Promise<AsksData> => {
      const r = await getAsks({ page: 1, pageSize: PAGE_SIZE, search: debounced })
      if (!r.success) throw new Error(r.error)
      return r.data as unknown as AsksData
    },
  })

  const createMut = useMutation({
    mutationFn: async (payload: { title: string; content: string }): Promise<{ ask: AskItem }> => {
      const r = await createAsk(payload)
      if (!r.success) throw new Error(r.error)
      return r.data as unknown as { ask: AskItem }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['asks'] })
      setOpen(false)
      setTitle('')
      setContent('')
      setFormError(null)
    },
    onError: (e: Error) => setFormError(e.message),
  })

  const list = (data?.list ?? []).filter((a) =>
    filter === 'all' ? true : filter === 'resolved' ? a.isResolved : !a.isResolved,
  )

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    if (!title.trim() || !content.trim()) {
      setFormError(t('required'))
      return
    }
    createMut.mutate({ title: title.trim(), content: content.trim() })
  }

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + 手写 header 收编为页头卡,
    // 页头右侧发布操作迁入外壳 actions 槽;自动带上「教育」返回 chip。
    <FeaturePageShell
      title={t('title')}
      description={t('subtitle')}
      icon={HelpCircle}
      domain="edu"
      actions={
        <>
          <Link href="/community/asks/edit">
            <Button variant="outline">
              <Plus className="h-4 w-4" />
              发布需求
            </Button>
          </Link>
          <AsksDialog
            open={open}
            setOpen={(o) => {
              if (!o && createMut.isPending) return
              setOpen(o)
              if (!o) setFormError(null)
            }}
            title={title}
            setTitle={setTitle}
            content={content}
            setContent={setContent}
            formError={formError}
            pending={createMut.isPending}
            onSubmit={handleSubmit}
          />
        </>
      }
    >
      <AsksFilter search={search} setSearch={setSearch} filter={filter} setFilter={setFilter} />

      <AsksList list={list} isLoading={isLoading} error={error} onRetry={() => void refetch()} />
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
