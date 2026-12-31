// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Mail, MessageSquare } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { Loading, Card, TapTarget } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'
import { ChatWindow } from './ChatWindow'
import { formatLetterTime } from './helpers'
import type { LetterMember, LetterMembersData } from './types'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

const PAGE_SIZE = 100

export default function LettersPage() {
  const t = useTranslations('eduAi.letters')
  const tc = useTranslations('common')
  const { allow, ready } = useAuthGate()

  const [keyword, setKeyword] = React.useState('')
  const [debounced, setDebounced] = React.useState('')
  const [selectedId, setSelectedId] = React.useState<string | null>(null)

  // 昵称搜索防抖 300ms
  React.useEffect(() => {
    const tm = setTimeout(() => setDebounced(keyword), 300)
    return () => clearTimeout(tm)
  }, [keyword])

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['private-letters', 'members', debounced],
    queryFn: async () => {
      const qs = new URLSearchParams({
        page: '1',
        pageSize: String(PAGE_SIZE),
        memberNameKeyword: debounced,
      })
      const r = await fetchApi<LetterMembersData>(`/api/private-letters/members?${qs.toString()}`)
      return unwrapApiResult(r)
    },
    enabled: allow,
    // 会话列表 15s 自动刷新
    refetchInterval: 15000,
  })

  const members = React.useMemo(() => data?.list ?? [], [data?.list])

  // 保持当前选中会话与列表同步；搜索过滤后若无该会话则右侧展示空态
  const selected = React.useMemo(
    () => members.find((m) => m.counterpartId === selectedId) ?? null,
    [members, selectedId],
  )

  // 未读：该条未读且是对方发来的
  const isUnread = (m: LetterMember) => !m.letter.isRead && m.letter.senderId === m.counterpartId

  return (
    <PageShell className="space-y-4">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 page-title">
          <Mail className="h-7 w-7 text-primary" />
          {t('title')}
        </h1>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>

      {!ready ? (
        <Card className="flex items-center justify-center gap-2 py-12 text-muted-foreground">
          <Loading iconOnly size="md" className="h-4 w-4" />
          {t('loading')}
        </Card>
      ) : !allow ? (
        <Card>
          <AuthGatePrompt message={t('loginRequired')} />
        </Card>
      ) : (
        <Card className="h-[calc(100dvh-11rem)] min-h-[420px] overflow-hidden md:h-[70vh]">
          <div className="flex h-full">
            {/* 左侧会话列表（窄屏选中会话后隐藏，返回时恢复） */}
            <div
              className={cn(
                'flex w-full flex-col md:w-[280px] md:shrink-0',
                selected ? 'hidden md:flex' : 'flex',
              )}
            >
              <div className="bg-muted-soft p-3">
                <SearchInput
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder={t('searchPlaceholder')}
                  aria-label={t('searchPlaceholder')}
                />
              </div>

              <div className="flex-1 overflow-y-auto">
                {isLoading ? (
                  <div className="flex items-center justify-center gap-2 py-8 text-muted-foreground">
                    <Loading iconOnly size="md" className="h-4 w-4" />
                    {t('loading')}
                  </div>
                ) : isError ? (
                  <div className="p-3">
                    <ErrorState
                      message={t('error')}
                      hint={toUserFriendlyMessage(error)}
                      onRetry={() => void refetch()}
                      retryLabel={tc('retry')}
                      dense
                    />
                  </div>
                ) : members.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-2 py-10 text-muted-foreground">
                    <MessageSquare className="h-8 w-8" />
                    <p className="text-body">{t('empty')}</p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {members.map((m) => {
                      const active = selectedId === m.counterpartId
                      return (
                        <TapTarget
                          key={m.counterpartId}
                          type="button"
                          onClick={() => setSelectedId(m.counterpartId)}
                          className={cn(
                            'flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-accent/60',
                            active && 'bg-accent',
                          )}
                        >
                          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted text-body font-medium text-muted-foreground">
                            {(m.counterpartName || '?').slice(0, 1)}
                            {isUnread(m) && (
                              <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-destructive" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-body font-medium">{m.counterpartName}</p>
                              <span className="shrink-0 text-size-caption tabular-nums text-muted-foreground">
                                {formatLetterTime(m.letter.createdAt)}
                              </span>
                            </div>
                            <p className="truncate text-label text-muted-foreground">
                              {m.letter.content}
                            </p>
                          </div>
                        </TapTarget>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* 右侧聊天窗 */}
            <div className={cn('min-w-0 flex-1', selected ? 'block' : 'hidden md:block')}>
              {selected ? (
                <ChatWindow
                  key={selected.counterpartId}
                  memberId={selected.counterpartId}
                  memberName={selected.counterpartName}
                  onBack={() => setSelectedId(null)}
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
                  <MessageSquare className="h-10 w-10" />
                  <p className="text-body">{t('noConversation')}</p>
                </div>
              )}
            </div>
          </div>
        </Card>
      )}
    </PageShell>
  )
}
