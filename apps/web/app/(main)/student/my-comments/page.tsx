// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 我的评论页 — 承载器。
 *
 * 渲染体走共享屏 MyCommentsScreen(与 RN / 小程序同一份):目标类型图标 + 目标标题、
 * 评论正文、类型标签 + 日期、删除、分页。取数 GET /api/comments/mine,
 * 删除 DELETE /api/comments/:id,点行按目标类型跳详情(桌面卡片 → 单列列表,形态降级已定档)。
 * 登录门保留 Web 侧 AuthGatePrompt(平台特有)。
 */

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { apiOrThrow } from '@/lib/api'
import { confirmDialog } from '@/components/feedback'
import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { MyCommentsScreen, type MyCommentItem } from '@ihui/rn-app/pilot'

const PAGE_SIZE = 20

interface CommentsData {
  list: MyCommentItem[]
  total: number
}

function targetHref(comment: MyCommentItem): string {
  switch (comment.targetType) {
    case 'article':
      return `/articles/${comment.targetId}`
    case 'news':
      return `/news/${comment.targetId}`
    case 'resource':
      return `/resources/${comment.targetId}`
    case 'lesson':
      return `/learn/${comment.targetId}`
    case 'ask':
      return `/asks/${comment.targetId}`
    default:
      return '#'
  }
}

export default function MyCommentsPage() {
  const router = useRouter()
  const t = useTranslations()
  const tc = useTranslations('myComments')
  const qc = useQueryClient()
  const { allow } = useAuthGate()
  const [page, setPage] = React.useState(1)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['student', 'my-comments', page],
    queryFn: () =>
      apiOrThrow<CommentsData>(`/api/comments/mine?page=${page}&pageSize=${PAGE_SIZE}`),
    enabled: allow,
  })

  const delMut = useMutation({
    mutationFn: (id: string) => apiOrThrow(`/api/comments/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['student', 'my-comments'] }),
  })

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  if (!allow) {
    return (
      <div className="px-4 py-6">
        <AuthGatePrompt message="请先登录后查看我的评论" />
      </div>
    )
  }

  return (
    <MyCommentsScreen
      t={t}
      onBack={() => router.back()}
      items={list}
      page={page}
      totalPages={totalPages}
      onPageChange={setPage}
      loading={isLoading}
      error={error ? (error as Error).message : null}
      deleting={delMut.isPending}
      onRefresh={() => void refetch()}
      onPressItem={(comment) => {
        const href = targetHref(comment)
        if (href !== '#') router.push(href)
      }}
      onDelete={(comment) => {
        void confirmDialog({ title: tc('deleteConfirm') }).then((ok) => {
          if (ok) delMut.mutate(comment.id)
        })
      }}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
