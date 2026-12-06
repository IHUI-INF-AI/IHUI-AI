// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Loader2, Plus, Pencil, Trash2, Eye, Heart } from 'lucide-react'
import { toast } from '@/components/common/Toaster'

import { deleteArticle, listMyArticles } from '@ihui/api-client'
import { pushError } from '@/stores/error-banner'
import { Button, Card, CardContent } from '@ihui/ui-react'
import type { ArticleItem, MyArticlesData } from '../../articles/types'
import { formatDateOnly } from '@/lib/date-utils'
import { BackButton, AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AiAssistButton } from '@/components/ai/ai-assist'

const STATUS_STYLE: Record<string, string> = {
  draft: 'bg-muted text-muted-foreground',
  published: 'bg-green-500/10 text-green-600',
  reviewing: 'bg-orange-500/10 text-orange-600',
}

export default function MyArticlesPage() {
  const t = useTranslations('user.articles')
  const qc = useQueryClient()
  const STATUS_LABEL: Record<string, string> = {
    draft: t('statusDraft'),
    published: t('statusPublished'),
    reviewing: t('statusReviewing'),
  }
  const [page, setPage] = React.useState(1)

  // 2026-09-30 登录态门
  const { allow } = useAuthGate()

  const { data, isLoading, error } = useQuery({
    queryKey: ['articles', 'my', page],
    queryFn: async () => {
      const r = await listMyArticles<MyArticlesData>({ page, pageSize: 20 })
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    enabled: allow,
  })

  // 2026-08-01 错误推送全局 banner(常驻 + 顶部滑下),替代 inline 英文错误显示
  React.useEffect(() => {
    if (error) pushError(error)
  }, [error])

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const r = await deleteArticle<{ success: boolean }>(id)
      if (!r.success) throw new Error(r.error)
      return r.data
    },
    onSuccess: () => {
      toast.success(t('deleteSuccess', { default: '已删除' }))
      qc.invalidateQueries({ queryKey: ['articles', 'my'] })
    },
    onError: (e: Error) => pushError(e),
  })

  const articles = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / 20))

  return (
    <div className="px-4 space-y-4 py-4">
      <BackButton />
      <header className="flex items-center justify-between">
        <p className="text-label text-muted-foreground">
          {t('total', { default: '共 {n} 篇', n: total })}
        </p>
        <Link href="/articles/edit">
          <Button size="sm">
            <Plus className="mr-1 h-4 w-4" />
            {t('create', { default: '新建文章' })}
          </Button>
        </Link>
      </header>

      {!allow ? (
        <AuthGatePrompt message="请先登录后查看我的文章" />
      ) : isLoading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : articles.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed py-8">
          <p className="text-body text-muted-foreground">{t('empty', { default: '还没有文章' })}</p>
          <Link href="/articles/edit">
            <Button size="sm" variant="outline">
              <Plus className="mr-1 h-4 w-4" />
              {t('createFirst', { default: '写第一篇' })}
            </Button>
          </Link>
          <AiAssistButton ctx={{ channel: 'list', errorCode: 'user.articles_empty' }} />
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {articles.map((a: ArticleItem) => (
              <Card key={a.id}>
                <CardContent className="min-[640px]:p-3 flex items-start gap-3 p-3">
                  {a.coverImage ? (
                    <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-md">
                      <Image src={a.coverImage} alt={a.title} fill className="object-cover" />
                    </div>
                  ) : null}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-body font-semibold">{a.title}</h3>
                      {a.status && (
                        <span
                          className={`shrink-0 rounded-md px-2 py-0.5 text-label ${
                            STATUS_STYLE[a.status] ?? STATUS_STYLE.draft
                          }`}
                        >
                          {STATUS_LABEL[a.status] ?? a.status}
                        </span>
                      )}
                    </div>
                    {a.summary ? (
                      <p className="line-clamp-2 text-label text-muted-foreground">{a.summary}</p>
                    ) : null}
                    <div className="flex items-center gap-3 text-label text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Eye className="h-3 w-3" />
                        {a.viewCount}
                      </span>
                      {typeof a.likeCount === 'number' ? (
                        <span className="inline-flex items-center gap-1">
                          <Heart className="h-3 w-3" />
                          {a.likeCount}
                        </span>
                      ) : null}
                      {a.publishedAt ? <span>{formatDateOnly(a.publishedAt)}</span> : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Link href={`/articles/${a.id}`}>
                      <Button variant="ghost" size="icon-sm">
                        <Eye className="h-4 w-4" />
                      </Button>
                    </Link>
                    <Link href={`/articles/edit?id=${a.id}`}>
                      <Button variant="ghost" size="icon-sm">
                        <Pencil className="h-4 w-4" />
                      </Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="text-destructive hover:bg-destructive/10"
                      onClick={() => deleteMut.mutate(a.id)}
                      disabled={deleteMut.isPending}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                {t('prevPage')}
              </Button>
              <span className="text-body text-muted-foreground">
                {page} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
              >
                {t('nextPage')}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
