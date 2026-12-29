// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { selectClassNarrow } from '@/lib/form-styles'

import { formatMonthDayHm } from '@/lib/format'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { HelpCircle, Send, MessageCircle } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import {
  Loading,
  Button,
  Card,
  CardContent,
  Input,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
  StatusPill,
} from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'
import { AuthGatePrompt } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { FeaturePageShell } from '@/components/layout'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AiAlert } from '@/components/ai/ai-assist'

interface QAItem {
  id: string
  question: string
  answer?: string
  author: string
  courseName?: string
  status: string
  createdAt: string
}

export default function EduQAPage() {
  const locale = useLocale()
  const t = useTranslations('edu.qa')
  const tc = useTranslations('common')
  const qc = useQueryClient()
  // 登录态门：确认中先显加载，确未登录显登录引导，未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()
  const [search, setSearch] = React.useState('')
  const [debounced, setDebounced] = React.useState('')
  const [status, setStatus] = React.useState('all')
  const [askText, setAskText] = React.useState('')

  React.useEffect(() => {
    const tm = setTimeout(() => setDebounced(search), 300)
    return () => clearTimeout(tm)
  }, [search])

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'qa', debounced, status],
    queryFn: () => {
      const qs = new URLSearchParams()
      if (debounced) qs.set('search', debounced)
      if (status !== 'all') qs.set('status', status)
      return apiOrThrow<{ list: QAItem[] }>(`/api/edu/qa?${qs.toString()}`).then(
        (d) => d.list ?? [],
      )
    },
    enabled: allow,
  })

  const askMut = useMutation({
    mutationFn: () =>
      apiOrThrow('/api/edu/qa', {
        method: 'POST',
        // 后端 createQASchema 必填 title(z.string().min(1).max(200)),
        // 原实现发 {question: …} ⇒ title 缺失,问题永远发不出去(必 400)。
        body: JSON.stringify({
          title: askText.trim().slice(0, 200),
          content: askText.trim().length > 200 ? askText.trim() : undefined,
        }),
      }),
    onSuccess: () => {
      setAskText('')
      qc.invalidateQueries({ queryKey: ['edu', 'qa'] })
    },
  })

  const items = data ?? []

  if (!ready) {
    return (
      <FeaturePageShell
        title={t('title')}
        description={t('subtitle')}
        icon={HelpCircle}
        domain="edu"
      >
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('checkingAuth')}
        </div>
      </FeaturePageShell>
    )
  }

  if (!allow) {
    return (
      <FeaturePageShell
        title={t('title')}
        description={t('subtitle')}
        icon={HelpCircle}
        domain="edu"
      >
        <AuthGatePrompt message={t('loginRequired')} />
      </FeaturePageShell>
    )
  }

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + 手写 header 收编为页头卡,
    // 自动带上「教育」返回 chip(取 eduHub.title,与域入口页大标题恒等)。
    <FeaturePageShell title={t('title')} description={t('subtitle')} icon={HelpCircle} domain="edu">
      <Card>
        <CardContent className="min-[640px]:p-3 flex gap-2 p-3">
          <Input
            value={askText}
            onChange={(e) => setAskText(e.target.value)}
            placeholder={t('askPlaceholder')}
            className="h-9"
          />
          <Button
            size="sm"
            disabled={!askText.trim() || askMut.isPending}
            onClick={() => askMut.mutate()}
          >
            {askMut.isPending ? (
              <Loading iconOnly size="md" className="h-4 w-4" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {t('askBtn')}
          </Button>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('searchPlaceholder')}
          size="lg"
          wrapperClassName="w-full max-w-xs"
        />
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className={cn(selectClassNarrow, 'w-32')} aria-label={t('statusAria')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('statusAll')}</SelectItem>
            <SelectItem value="answered">{t('statusAnswered')}</SelectItem>
            <SelectItem value="pending">{t('statusPending')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={t('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8">
          <HelpCircle className="h-8 w-8 text-muted-foreground" />
          <p className="text-body text-muted-foreground">{t('empty')}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card key={item.id} className="transition-colors hover:bg-accent">
              <CardContent className="min-[640px]:p-3 space-y-2 p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="flex items-start gap-2 font-medium">
                    <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    {item.question}
                  </p>
                  <StatusPill
                    className={cn(
                      'shrink-0 rounded-md px-2 py-0.5 text-label',
                      item.status === 'answered'
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                        : 'bg-amber-500/10 text-amber-600 dark:text-amber-500',
                    )}
                  >
                    {item.status === 'answered' ? t('answered') : t('pending')}
                  </StatusPill>
                </div>
                {item.answer && (
                  <p className="ml-6 text-body text-muted-foreground">{item.answer}</p>
                )}
                <div className="ml-6 flex items-center gap-3 text-label text-muted-foreground">
                  <span>{item.author}</span>
                  {item.courseName && <span>· {item.courseName}</span>}
                  <span>· {formatMonthDayHm(item.createdAt, locale)}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {askMut.isError && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.edu.qa.error' }}
          variant="danger"
          description={toUserFriendlyMessage(askMut.error)}
        />
      )}
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
