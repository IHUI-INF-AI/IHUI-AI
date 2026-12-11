// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { HelpCircle, Loader2, Send, MessageCircle } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import {
  Button,
  Card,
  CardContent,
  Input,
  SearchInput,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from '@ihui/ui-react'

import { cn } from '@/lib/utils'
import { AuthGatePrompt } from '@/components/common'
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

const selectClass =
  'h-9 rounded-md border border-input bg-transparent px-2 py-1 text-sm shadow-elevation-sm transition-colors focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus'

export default function EduQAPage() {
  const locale = useLocale()
  const t = useTranslations('edu.qa')
  const qc = useQueryClient()
  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()
  const [search, setSearch] = React.useState('')
  const [debounced, setDebounced] = React.useState('')
  const [status, setStatus] = React.useState('all')
  const [askText, setAskText] = React.useState('')

  React.useEffect(() => {
    const tm = setTimeout(() => setDebounced(search), 300)
    return () => clearTimeout(tm)
  }, [search])

  const { data, isLoading, error } = useQuery({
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

  const dateFmt = new Intl.DateTimeFormat(locale, {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
  const fmt = (v: string) => {
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? '-' : dateFmt.format(d)
  }

  const items = data ?? []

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
              <Loader2 className="h-4 w-4 animate-spin" />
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
          <SelectTrigger className={cn(selectClass, 'w-32')} aria-label={t('statusAria')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('statusAll')}</SelectItem>
            <SelectItem value="answered">{t('statusAnswered')}</SelectItem>
            <SelectItem value="pending">{t('statusPending')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {!allow ? (
        <AuthGatePrompt message="请先登录后查看我的问答" />
      ) : isLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loading')}
        </div>
      ) : error ? (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.edu.qa.error' }}
          variant="danger"
          description={(error as Error).message}
        />
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8">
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
                  <span
                    className={cn(
                      'shrink-0 rounded-md px-2 py-0.5 text-label',
                      item.status === 'answered'
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
                        : 'bg-amber-500/10 text-amber-600 dark:text-amber-500',
                    )}
                  >
                    {item.status === 'answered' ? t('answered') : t('pending')}
                  </span>
                </div>
                {item.answer && (
                  <p className="ml-6 text-body text-muted-foreground">{item.answer}</p>
                )}
                <div className="ml-6 flex items-center gap-3 text-label text-muted-foreground">
                  <span>{item.author}</span>
                  {item.courseName && <span>· {item.courseName}</span>}
                  <span>· {fmt(item.createdAt)}</span>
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
          description={(askMut.error as Error)?.message}
        />
      )}
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
