// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { LogIn, Star } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { sortPinnedFirst } from '@ihui/shared'
import { Loading, Button } from '@ihui/ui-react'
import { ConversationList, type Conversation } from '@/components/chat/conversation-list'
import { useAuthStore } from '@/stores/auth'
import { useAuthBootstrap } from '@/hooks/use-auth-bootstrap'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { ErrorState } from '@/components/common/ErrorState'

async function fetchFavorites(): Promise<Conversation[]> {
  const res = await fetchApi<{ favorites: Conversation[] }>('/api/chat/favorites')
  if (!res.success) throw new Error(res.error)
  return res.data.favorites
}

/** 会话收藏面板：从旧 /chat/favorites 页迁入统一收藏中心的「会话」页签。 */
export function ChatFavoritesPanel() {
  const t = useTranslations('chatHistory')
  const { ready } = useAuthBootstrap()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['chat', 'favorites'],
    queryFn: fetchFavorites,
    enabled: ready && isAuthenticated,
  })

  const items = sortPinnedFirst(data ?? [])

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" asChild>
          <Link href="/chat/history">{t('backToHistory')}</Link>
        </Button>
      </div>

      {!ready ? (
        <div className="py-10 text-center text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 inline h-4 w-4" />
          {t('loading')}
        </div>
      ) : !isAuthenticated ? (
        <div className="flex flex-col items-center justify-center gap-3 py-10 text-center text-muted-foreground">
          <LogIn className="h-8 w-8 opacity-40" />
          <p className="text-body">{t('loginRequired')}</p>
          <Button size="sm" onClick={() => openLoginDialogOnce('/favorites?tab=chat')}>
            {t('loginRequired')}
          </Button>
        </div>
      ) : isLoading ? (
        <div className="py-10 text-center text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 inline h-4 w-4" />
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
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
