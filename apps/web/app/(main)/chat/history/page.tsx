// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Archive, Clock, LogIn, Plus, Star } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { buildConversationsListUrl } from '@/components/sidebar-chat-history-model'
import { sortPinnedFirst } from '@ihui/shared'
import { Loading, Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { Tooltip } from '@/components/feedback'
import { ConversationList, type Conversation } from '@/components/chat/conversation-list'
import { useAuthStore } from '@/stores/auth'
import { useAuthBootstrap } from '@/hooks/use-auth-bootstrap'
import { useDebounce } from '@/hooks/use-debounce'
import { ErrorState } from '@/components/common/ErrorState'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { ListPager, PageShell } from '@/components/common'
import { openChatHome } from '@/lib/open-chat-home'

interface ConversationsResponse {
  conversations: Conversation[]
  total: number
  page: number
  pageSize: number
}

const PAGE_SIZE = 20

async function fetchConversations(
  search: string,
  page: number,
  archivedOnly: boolean,
): Promise<ConversationsResponse> {
  // search / archivedOnly 走服务端(GET /chat/conversations 的 querystring 支持按 title 搜索与归档过滤)。
  // 按页拉取,超过 100 条的早期会话也能翻到;搜索命中总数与分页均由服务端返回。
  const res = await fetchApi<ConversationsResponse>(
    buildConversationsListUrl(page, search, archivedOnly, PAGE_SIZE),
  )
  return unwrapApiResult(res)
}

export default function ChatHistoryPage() {
  const t = useTranslations('chatHistory')
  const tChat = useTranslations('chat')
  const tdt = useTranslations('dataTable')
  const router = useRouter()
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [archivedOnly, setArchivedOnly] = useState(false)
  const [viewReady, setViewReady] = useState(false)

  // 2026-12-31:归档视图由 ?archived=1 承载,与侧栏「查看全部」当前视图保持一致。
  // 用 effect 读取 query,避免静态导出页触发 useSearchParams 的 Suspense 边界要求。
  useEffect(() => {
    setArchivedOnly(new URLSearchParams(window.location.search).get('archived') === '1')
    setViewReady(true)
  }, [])

  // 2026-09-30:登录态门。此前 useQuery 无 enabled 门,未登录/会话过期时照样发请求:
  // 401 → TanStack 重试三轮(「加载中...」空转约 8s)→ 落到「操作失败,请稍后重试」,
  // 未登录用户全程得不到任何登录引导。改为 ready+isAuthenticated 双门,
  // 未登录直接渲染登录提示(与 ModelsMarketplace enabled 门、sidebar-chat-history
  // 登录早退同一模式);会话过期 = isAuthenticated=false 同样吃到该分支。
  const { ready } = useAuthBootstrap()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  const keyword = q.trim().toLowerCase()
  const debouncedSearch = useDebounce(q.trim(), 300)
  const viewMode = archivedOnly ? 'archived' : 'active'

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, archivedOnly])

  const { data, isLoading, error, refetch } = useQuery({
    // 前两段 ['chat','conversations'] 是全仓共享的失效契约(行级动作/侧栏同键),
    // invalidateQueries 按前缀匹配 ⇒ 追加后两段仍能被打中。
    queryKey: ['chat', 'conversations', viewMode, debouncedSearch, page],
    queryFn: () => fetchConversations(debouncedSearch, page, archivedOnly),
    enabled: ready && isAuthenticated && viewReady,
    placeholderData: (prev, prevQuery) => (prevQuery?.queryKey[2] === viewMode ? prev : undefined),
  })

  const setArchivedView = (next: boolean) => {
    setArchivedOnly(next)
    router.replace(next ? '/chat/history?archived=1' : '/chat/history', { scroll: false })
  }

  // 列表渲染序必须过唯一排序出口:ConversationList 的置顶乐观更新只翻标记,
  // 不在这里排的话,"取消置顶"那一行会原地停到下次 refetch 才落位。
  const items = sortPinnedFirst(data?.conversations ?? [])
  const total = data?.total ?? items.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  useEffect(() => {
    if (data && page > totalPages) setPage(totalPages)
  }, [data, page, totalPages])

  return (
    <PageShell className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 page-title">
            {archivedOnly ? (
              <Archive className="h-6 w-6 text-primary" />
            ) : (
              <Clock className="h-6 w-6 text-primary" />
            )}
            {archivedOnly ? tChat('archiveTitle') : t('title')}
            {total > 0 && (
              <span className="rounded-md bg-muted px-1.5 py-0.5 text-label font-medium tabular-nums leading-none text-muted-foreground">
                {total}
              </span>
            )}
          </h1>
          <p className="page-subtitle">{t('subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Tooltip content={tChat('viewArchived')}>
            <Button
              variant="outline"
              size="icon"
              type="button"
              aria-label={tChat('viewArchived')}
              aria-pressed={archivedOnly}
              data-testid="chat-history-archive-toggle"
              onClick={() => setArchivedView(!archivedOnly)}
              className={archivedOnly ? 'bg-muted text-primary' : undefined}
            >
              <Archive className="h-4 w-4" />
            </Button>
          </Tooltip>
          <Tooltip content={t('viewFavorites')}>
            <Button variant="outline" size="icon" asChild>
              <Link href="/favorites?tab=chat">
                <Star className="h-4 w-4" />
              </Link>
            </Button>
          </Tooltip>
          <Button size="sm" onClick={() => openChatHome(router)}>
            <Plus className="mr-1.5 h-4 w-4" />
            {t('newChat')}
          </Button>
        </div>
      </div>

      <SearchInput
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t('searchPlaceholder')}
      />

      {!ready ? (
        // 「还没查完」≠「确认未登录」(2026-10-26,与 admin/layout 同口径):冷启动静默续期
        // 进行中的这一格只给加载态,绝不渲染「请先登录」、绝不触发登录弹窗副作用,
        // 否则凭据有效的用户会被画成"被踢出"→ 手动重登。
        <div className="py-10 text-center text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 inline h-4 w-4" />
          {t('loading')}
        </div>
      ) : !isAuthenticated ? (
        // 终态(ready 且未登录/会话确认过期):登录引导,而非发注定 401 的请求再报「操作失败」
        <div className="flex flex-col items-center justify-center gap-3 py-10 text-center text-muted-foreground">
          <LogIn className="h-8 w-8 opacity-40" />
          <p className="text-body">{t('loginRequired')}</p>
          <Button
            size="sm"
            onClick={() =>
              openLoginDialogOnce(archivedOnly ? '/chat/history?archived=1' : '/chat/history')
            }
          >
            {t('loginRequired')}
          </Button>
        </div>
      ) : !viewReady || isLoading ? (
        <div className="py-10 text-center text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 inline h-4 w-4" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message="聊天历史加载失败"
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
        />
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-muted-foreground">
          {archivedOnly ? (
            <Archive className="h-8 w-8 opacity-40" />
          ) : (
            <Clock className="h-8 w-8 opacity-40" />
          )}
          <p className="text-body">
            {keyword ? t('noResults') : archivedOnly ? tChat('archiveEmpty') : t('empty')}
          </p>
        </div>
      ) : (
        <>
          <ConversationList items={items} />
          {totalPages > 1 && (
            <ListPager
              summary={tdt('paginationSummary', { total, page, pageCount: totalPages })}
              page={page}
              totalPages={totalPages}
              onPrev={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
              prevLabel={tdt('prevPageAriaLabel')}
              nextLabel={tdt('nextPageAriaLabel')}
            />
          )}
        </>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
