// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { Loader2, LogIn } from 'lucide-react'

import { clearBrowseHistory, listBrowseHistory } from '@ihui/api-client'
import { HistoryScreen } from '@ihui/rn-app/pilot'
import type { HistoryItem } from '@ihui/types'

import { AiAlert } from '@/components/ai/ai-assist'
import { useAuthBootstrap } from '@/hooks/use-auth-bootstrap'
import { useTheme } from '@/hooks/use-theme'
import { useAuthStore } from '@/stores/auth'

/**
 * 浏览历史(web 承载器):渲染体 100% 复用 HistoryScreen,本文件只做四件事 ——
 * 取数与清空 mutation、把 ISO 时间按本端 locale 格式化后注入(共享屏只负责排版)、
 * 登录态门(未就绪 / 未登录不发注定 401 的请求)、返回键。
 *
 * 为什么能收编:该页列表结构(类型 + 标题 + 时间)与共享屏一致;此前共享屏缺
 * 「清空」槽位(2026-12-06 补 onClear),所以这一页长期只能整页手抄。
 */
export default function MemberHistoryPage() {
  const t = useTranslations()
  const locale = useLocale()
  const router = useRouter()
  const { resolvedTheme } = useTheme()
  const qc = useQueryClient()

  // 2026-09-30 登录态门:与 /chat/history 同型修复。未就绪/未登录不发注定 401 的请求,
  // 界面给登录引导而不是「暂无记录」。
  const { ready } = useAuthBootstrap()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['member', 'history'],
    queryFn: () =>
      listBrowseHistory()
        .then((r) => {
          if (!r.success) throw new Error(r.error)
          return r.data.list ?? []
        })
        .catch(() => [] as HistoryItem[]),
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

  const dateFmt = new Intl.DateTimeFormat(locale, {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
  const items = (data ?? []).map((item) => ({
    ...item,
    // 共享屏只排版不格式化时间;ISO 原样传进去会显示成原始串
    visitedAt: Number.isNaN(new Date(item.visitedAt).getTime())
      ? item.visitedAt
      : dateFmt.format(new Date(item.visitedAt)),
  }))

  if (!ready) {
    return (
      <div className="flex items-center justify-center px-4 py-16 text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 shrink-0 animate-spin" />
        <span className="whitespace-nowrap">正在校验登录状态...</span>
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 px-4 py-16 text-center text-muted-foreground">
        <LogIn className="h-8 w-8 opacity-40" />
        <p className="text-body">请先登录后查看浏览历史</p>
      </div>
    )
  }

  return (
    <div className="space-y-3 px-4">
      {error && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.member.history.error' }}
          variant="danger"
          description={(error as Error).message}
        />
      )}
      <HistoryScreen
        t={t}
        items={items}
        loading={isLoading}
        refreshing={false}
        error={error ? (error as Error).message : ''}
        onRefresh={() => void refetch()}
        onPressItem={() => {}}
        onBack={() => router.back()}
        onClear={() => clearMut.mutate()}
        clearing={clearMut.isPending}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      />
    </div>
  )
}


