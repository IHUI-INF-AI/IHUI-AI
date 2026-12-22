// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale } from 'next-intl'
import { History, Loader2, LogIn, FileText, Folder } from 'lucide-react'

import { clearBrowseHistory, listBrowseHistory } from '@ihui/api-client'

import { BackButton } from '@/components/common'
import { useAuthStore } from '@/stores/auth'
import { useAuthBootstrap } from '@/hooks/use-auth-bootstrap'
import { AiAlert } from '@/components/ai/ai-assist'
import { createDateFormatter } from '@/lib/date-format'
import { RowDeleteButton } from '@/components/common/row-delete-button'

// 图标映射按 targetType 取值并带兜底(FileText)：targetType 在共享契约里是开放值域，
// 后端上报白名单只是它的子集，所以这里用 Record<string, …> 而不是再锁一份本地联合类型。
const TYPE_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  project: Folder,
  file: FileText,
  doc: FileText,
  post: FileText,
}

// 界面只展示业务中文，不把 user/post 这类内部类型名直接露给用户；未知类型统一落「内容」。
const TYPE_LABEL: Record<string, string> = {
  project: '项目',
  file: '文件',
  doc: '文档',
  post: '帖子',
  course: '课程',
  article: '文章',
  news: '资讯',
  video: '视频',
  product: '商品',
  activity: '活动',
  user: '用户',
}

export default function MemberHistoryPage() {
  const locale = useLocale()
  const qc = useQueryClient()
  // 2026-09-30 登录态门:与 /chat/history 同型修复。此前匿名访问也发注定 401 的请求
  // (queryFn 静默吞错返回 [],界面显示「暂无浏览记录」而非登录引导)。
  const { ready } = useAuthBootstrap()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  const { data, isLoading, error } = useQuery({
    queryKey: ['member', 'history'],
    queryFn: async () => {
      const r = await listBrowseHistory()
      if (!r.success) throw new Error(r.error)
      return r.data.list ?? []
    },
    enabled: ready && isAuthenticated,
  })

  const clearMut = useMutation({
    mutationFn: async () => {
      const res = await clearBrowseHistory()
      if (!res.success) throw new Error(res.error)
      return res.data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['member', 'history'] }),
  })

  const items = data ?? []
  const dateFmt = createDateFormatter(locale, 'monthDayTime')

  return (
    <div className="px-4 space-y-4">
      <BackButton />
      <div className="flex items-center justify-between">
        <div>
          <h1 className="flex min-w-0 items-center gap-2 text-heading font-bold tracking-tight">
            <History className="h-5 w-5 shrink-0 text-primary" />
            <span className="whitespace-nowrap">浏览历史</span>
          </h1>
          <p className="mt-0.5 text-body text-muted-foreground">最近浏览过的内容</p>
        </div>
        {items.length > 0 && (
          <RowDeleteButton
            variant="outline"
            size="sm"
            onClick={() => clearMut.mutate()}
            disabled={clearMut.isPending}
            className="whitespace-nowrap"
            iconClassName="h-4 w-4 shrink-0"
            loadingIconClassName="h-4 w-4 shrink-0"
          >
            <span className="whitespace-nowrap">清空</span>
          </RowDeleteButton>
        )}
      </div>

      {error && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.member.history.error' }}
          variant="danger"
          description={(error as Error).message}
        />
      )}

      {!ready ? (
        // 「还没查完」≠「确认未登录」(2026-10-26,与 admin/layout 同口径):校验中只给"正在校验…"
        // 同形占位,绝不渲染「请先登录」,否则冷启动静默续期中的已登录用户被画成被踢出。
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 shrink-0 animate-spin" />
          <span className="whitespace-nowrap">正在校验登录状态...</span>
        </div>
      ) : !isAuthenticated ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-muted-foreground">
          <LogIn className="h-8 w-8 opacity-40" />
          <p className="text-body">请先登录后查看浏览历史</p>
        </div>
      ) : isLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 shrink-0 animate-spin" />
          <span className="whitespace-nowrap">加载中...</span>
        </div>
      ) : error ? null : items.length === 0 ? (
        <div className="mx-auto flex max-w-sm flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8 text-center">
          <History className="h-8 w-8 shrink-0 text-muted-foreground opacity-40" />
          <p className="text-body text-muted-foreground">暂无浏览记录</p>
        </div>
      ) : (
        <ul className="space-y-2 rounded-lg border p-2">
          {items.map((item) => {
            const Icon = TYPE_ICON[item.targetType] ?? FileText
            return (
              <li
                key={item.id}
                className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted/30"
              >
                <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="shrink-0 whitespace-nowrap rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground">
                  {TYPE_LABEL[item.targetType] ?? '内容'}
                </span>
                <span className="min-w-0 flex-1 truncate text-body font-medium">
                  {item.title ?? item.targetId}
                </span>
                <span className="shrink-0 whitespace-nowrap tabular-nums text-label text-muted-foreground">
                  {dateFmt.format(new Date(item.visitedAt))}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
