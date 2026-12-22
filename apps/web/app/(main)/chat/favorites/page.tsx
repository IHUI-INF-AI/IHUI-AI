// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Loader2, LogIn, Star } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { sortPinnedFirst } from '@ihui/shared'
import { Button } from '@ihui/ui-react'
import { ConversationList, type Conversation } from '@/components/chat/conversation-list'
import { useAuthStore } from '@/stores/auth'
import { useAuthBootstrap } from '@/hooks/use-auth-bootstrap'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

async function fetchFavorites(): Promise<Conversation[]> {
  const res = await fetchApi<{ favorites: Conversation[] }>('/api/chat/favorites')
  if (!res.success) throw new Error(res.error)
  return res.data.favorites
}

export default function ChatFavoritesPage() {
  const t = useTranslations('chatHistory')
  // 2026-09-30 登录态门:与 /chat/history 同型修复(见该页注释),未登录不发注定 401 的请求
  const { ready } = useAuthBootstrap()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['chat', 'favorites'],
    queryFn: fetchFavorites,
    enabled: ready && isAuthenticated,
  })

  const items = sortPinnedFirst(data ?? [])

  return (
    <PageShell className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 page-title">
            <Star className="h-6 w-6 text-primary" />
            {t('favoritesTitle')}
          </h1>
          <p className="page-subtitle">{t('favoritesSubtitle')}</p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/chat/history">{t('backToHistory')}</Link>
        </Button>
      </div>

      {!ready ? (
        // 「还没查完」≠「确认未登录」(2026-10-26,与 /chat/history 同型修复):校验中只给加载态
        <div className="py-10 text-center text-muted-foreground">
          <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
          {t('loading')}
        </div>
      ) : !isAuthenticated ? (
        // 终态(ready 且未登录/会话确认过期):登录引导
        <div className="flex flex-col items-center justify-center gap-3 py-10 text-center text-muted-foreground">
          <LogIn className="h-8 w-8 opacity-40" />
          <p className="text-body">{t('loginRequired')}</p>
          <Button size="sm" onClick={() => openLoginDialogOnce('/chat/favorites')}>
            {t('loginRequired')}
          </Button>
        </div>
      ) : isLoading ? (
        <div className="py-10 text-center text-muted-foreground">
          <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message="收藏会话加载失败"
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
        />
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-muted-foreground">
          <Star className="h-8 w-8 opacity-40" />
          <p className="text-body">{t('favoritesEmpty')}</p>
        </div>
      ) : (
        <ConversationList items={items} />
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
