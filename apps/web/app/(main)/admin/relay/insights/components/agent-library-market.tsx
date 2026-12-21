// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Heart, Loader2, Search, Share2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Input } from '@ihui/ui-react'
import { LIBRARY_QUERY_KEY, libraryRequest, type LibraryMarketItem } from './agent-library-types'

const KINDS: Array<{ value: string; label: string }> = [
  { value: '', label: '全部类型' },
  { value: 'instructions', label: '指令' },
  { value: 'mcp', label: 'MCP' },
  { value: 'skills', label: '技能' },
  { value: 'subagents', label: '子代理' },
]

const SORTS: Array<{ value: string; label: string }> = [
  { value: 'popular', label: '最热（综合）' },
  { value: 'most-used', label: '使用最多' },
  { value: 'liked', label: '点赞最多' },
  { value: 'newest', label: '最新' },
]

export function AgentLibraryMarket() {
  const qc = useQueryClient()
  const [tab, setTab] = React.useState<'market' | 'shared'>('market')
  const [kind, setKind] = React.useState('')
  const [sort, setSort] = React.useState('popular')
  const [q, setQ] = React.useState('')

  const listQ = useQuery({
    queryKey: ['admin', 'relay', 'library', 'market', tab, kind, sort, q],
    queryFn: () => {
      const params = new URLSearchParams()
      if (kind) params.set('kind', kind)
      if (sort) params.set('sort', sort)
      if (q.trim()) params.set('q', q.trim())
      const base =
        tab === 'market' ? '/api/admin/relay/library/market' : '/api/admin/relay/library/shares'
      return libraryRequest<{ items: LibraryMarketItem[] }>(`${base}?${params.toString()}`)
    },
  })

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
    void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'library', 'market'] })
  }

  const installMut = useMutation({
    mutationFn: async (item: LibraryMarketItem) => {
      const path =
        tab === 'shared'
          ? `/api/admin/relay/library/shares/${encodeURIComponent(item.id)}/import`
          : `/api/admin/relay/library/market/${encodeURIComponent(item.id)}/install`
      await libraryRequest(path, { method: 'POST' })
      return item
    },
    onSuccess: (item) => {
      toast.success(`已安装到 Library：${item.name}（${item.kind}）`)
      refresh()
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : '安装失败'),
  })

  const shareMut = useMutation({
    mutationFn: async (item: LibraryMarketItem) =>
      libraryRequest('/api/admin/relay/library/shares', {
        method: 'POST',
        body: JSON.stringify({
          kind: item.kind,
          name: item.name,
          description: item.description,
          payload: item.payload ?? {},
        }),
      }),
    onSuccess: () => {
      toast.success('已登记到本地分享')
      refresh()
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : '分享失败'),
  })

  const likeMut = useMutation({
    mutationFn: async (id: string) =>
      libraryRequest(`/api/admin/relay/library/shares/${encodeURIComponent(id)}/like`, {
        method: 'POST',
      }),
    onSuccess: refresh,
    onError: (e) => toast.error(e instanceof Error ? e.message : '点赞失败'),
  })

  const deleteMut = useMutation({
    mutationFn: async (id: string) =>
      libraryRequest(`/api/admin/relay/library/shares/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      toast.success('已删除本地分享')
      refresh()
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : '删除失败'),
  })

  const items = listQ.data?.items ?? []

  return (
    <section className="space-y-3" data-testid="agent-library-market">
      <div>
        <h3 className="flex items-center gap-1.5 text-body font-medium">
          <Share2 className="h-4 w-4" aria-hidden />
          Library 市场与分享
        </h3>
        <p className="text-label text-muted-foreground">
          内置零付费目录（指令 / MCP / 技能 / 子代理）可一键安装；也可把条目登记到本地分享，再导入到
          Library。MCP 分享不会写入密钥或认证头。
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg bg-muted p-0.5">
          {(['market', 'shared'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setTab(v)}
              className={`rounded-md px-3 py-1 text-label ${tab === v ? 'bg-background font-medium shadow-sm' : 'text-muted-foreground'}`}
            >
              {v === 'market' ? '内置市场' : '本地分享'}
            </button>
          ))}
        </div>
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          className="h-8 rounded-lg border border-line-container bg-background px-2 text-label"
          aria-label="筛选类型"
        >
          {KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="h-8 rounded-lg border border-line-container bg-background px-2 text-label"
          aria-label="排序方式"
        >
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <div className="relative min-w-40 flex-1">
          <Search
            className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="搜索市场或分享"
            className="h-8 pl-7 text-label"
          />
        </div>
      </div>

      {listQ.isLoading ? (
        <p className="flex items-center gap-2 text-label text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          读取中…
        </p>
      ) : items.length === 0 ? (
        <p className="text-label text-muted-foreground">
          {tab === 'shared' ? '暂无本地分享，可从内置市场条目点“分享到本地”。' : '没有匹配的条目。'}
        </p>
      ) : (
        <div className="grid gap-2 min-[900px]:grid-cols-2">
          {items.map((item) => (
            <div key={item.id} className="space-y-1.5 rounded-lg bg-muted/40 p-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-body font-medium">{item.name}</span>
                <span className="rounded bg-muted px-1.5 py-0.5 text-label">{item.kind}</span>
                <span className="text-label text-muted-foreground">
                  用 {item.uses ?? 0} · 赞 {item.likes ?? 0}
                </span>
              </div>
              <p className="text-label text-muted-foreground">{item.description}</p>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => installMut.mutate(item)}
                  disabled={installMut.isPending}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden />
                  安装
                </Button>
                {tab === 'market' ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => shareMut.mutate(item)}
                    disabled={shareMut.isPending}
                  >
                    <Share2 className="h-3.5 w-3.5" aria-hidden />
                    分享到本地
                  </Button>
                ) : (
                  <>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => likeMut.mutate(item.id)}
                      disabled={likeMut.isPending}
                    >
                      <Heart className="h-3.5 w-3.5" aria-hidden />
                      点赞
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => deleteMut.mutate(item.id)}
                      disabled={deleteMut.isPending}
                      aria-label={`删除分享 ${item.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
