// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import Link from 'next/link'
import Image from 'next/image'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Layers, BookOpen, Loader2, Users, Sparkles, Info } from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@ihui/ui-react'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'

type TopicType = 'lesson' | 'premium'

/**
 * 学习专题类型 i18n key 静态映射表
 * label 走 learn.topic.type.${type}.label;tip 走 learnTopicPage.*(见下方注释)
 * 覆盖 TopicType 全部 2 个枚值(lesson/premium),Record 已穷举故无需兜底
 */
const TYPE_LABEL_KEY: Record<TopicType, string> = {
  lesson: 'type.lesson.label',
  premium: 'type.premium.label',
}
/** 指向既有 learnTopicPage.*(五语齐备且标点更新),不重复登记同一句提示 */
const TYPE_TIP_KEY: Record<TopicType, string> = {
  lesson: 'courseTip',
  premium: 'premiumTip',
}

interface LessonTopic {
  id: string
  title: string
  coverImage?: string | null
  description?: string | null
  lessonIds?: string[]
  learnNum?: number
  sort?: number
  createdAt?: string
}

interface PremiumTopic {
  id: string
  title: string
  image?: string
  description?: string
  price?: string
  originalPrice?: string | null
  created_at?: string
}

interface UnifiedTopic {
  type: TopicType
  id: string
  title: string
  coverImage: string | null
  description: string | null
  lessonCount: number
  learnNum?: number
  price: number
  originalPrice: number | null
  createdAt: string
}

interface LessonTopicListData {
  list: LessonTopic[]
  total?: number
}
interface PremiumTopicListData {
  list: PremiumTopic[]
}

function normalizeLessonTopic(t: LessonTopic): UnifiedTopic {
  return {
    type: 'lesson',
    id: String(t.id),
    title: t.title,
    coverImage: t.coverImage ?? null,
    description: t.description ?? null,
    lessonCount: t.lessonIds?.length ?? 0,
    learnNum: t.learnNum,
    price: 0,
    originalPrice: null,
    createdAt: t.createdAt ?? '',
  }
}

function normalizePremiumTopic(t: PremiumTopic): UnifiedTopic {
  return {
    type: 'premium',
    id: String(t.id),
    title: t.title,
    coverImage: t.image ?? null,
    description: t.description ?? null,
    lessonCount: 0,
    price: Number(t.price ?? 0),
    originalPrice: t.originalPrice ? Number(t.originalPrice) : null,
    createdAt: t.created_at ?? '',
  }
}

export default function LearnTopicPage() {
  const t = useTranslations('learn.topic')
  const tc = useTranslations('common')
  const tTip = useTranslations('learnTopicPage')

  // 2026-09-30 登录态门:未登录不发注定 401 的请求(仅门付费专题,公开课程列表不受影响)
  const { ready, allow } = useAuthGate()

  const lessonQ = useQuery({
    queryKey: ['learn', 'topics', 'lesson'],
    queryFn: () => apiOrThrow<LessonTopicListData>(`/api/topics`),
  })
  const premiumQ = useQuery({
    queryKey: ['learn', 'topics', 'premium'],
    queryFn: () => apiOrThrow<PremiumTopicListData>(`/api/learn/topics`),
    enabled: allow, // 2026-09-30 登录态门
  })

  const isLoading = !ready || lessonQ.isLoading || (allow && premiumQ.isLoading)
  const error = lessonQ.error ?? premiumQ.error

  const topics: UnifiedTopic[] = React.useMemo(() => {
    const a = (lessonQ.data?.list ?? []).map(normalizeLessonTopic)
    const b = (premiumQ.data?.list ?? []).map(normalizePremiumTopic)
    const merged = [...a, ...b]
    merged.sort((x, y) => {
      const tx = x.createdAt ? Date.parse(x.createdAt) : 0
      const ty = y.createdAt ? Date.parse(y.createdAt) : 0
      if (ty !== tx) return ty - tx
      if (x.type === y.type) return 0
      return x.type === 'premium' ? -1 : 1
    })
    return merged
  }, [lessonQ.data, premiumQ.data])

  return (
    <PageShell className="mx-auto w-full max-w-6xl space-y-4">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 page-heading">
          <Layers className="h-7 w-7 text-primary" />
          {t('title')}
        </h1>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>

      {isLoading ? (
        <div className="empty-state-center">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {t('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={tc('loadFailed')}
          hint={errorMessageOr(error, undefined)}
          onRetry={() => {
            if (lessonQ.isError) void lessonQ.refetch()
            if (allow && premiumQ.isError) void premiumQ.refetch()
          }}
          retryLabel={tc('retry')}
        />
      ) : topics.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8">
          <Layers className="h-8 w-8 text-muted-foreground" />
          <p className="text-body text-muted-foreground">{t('empty')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {topics.map((topic) => (
            <Link
              key={`${topic.type}:${topic.id}`}
              href={`/learn/topic/${topic.id}`}
              className="group block"
            >
              <Card className="relative h-full overflow-hidden transition-colors hover:bg-accent">
                <div className="relative flex h-36 items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5">
                  {topic.coverImage ? (
                    <Image
                      fill
                      src={topic.coverImage}
                      alt={topic.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Layers className="h-10 w-10 text-primary/40" />
                  )}
                  <TooltipProvider delayDuration={200}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span
                          className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md border border-line-container px-2 py-0.5 text-size-badge font-medium shadow-elevation-sm"
                          aria-label={t(TYPE_LABEL_KEY[topic.type])}
                        >
                          {topic.type === 'premium' ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300">
                              <Sparkles className="h-3 w-3" />
                              {t('type.premium.label')}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/15 text-sky-700 dark:text-sky-300">
                              <Info className="h-3 w-3" />
                              {t('type.lesson.label')}
                            </span>
                          )}
                        </span>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="max-w-xs text-left">
                        {tTip(TYPE_TIP_KEY[topic.type])}
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
                <CardHeader className="p-3 pb-2">
                  <CardTitle className="text-base">{topic.title}</CardTitle>
                </CardHeader>
                <CardContent className="min-[640px]:p-3 space-y-1.5 p-3 pt-0 text-label text-muted-foreground">
                  {topic.description && <p className="break-words">{topic.description}</p>}
                  <div className="flex items-center gap-3">
                    {topic.lessonCount > 0 && (
                      <span className="flex items-center gap-1">
                        <BookOpen className="h-3.5 w-3.5" />
                        {t('lessonCount', { count: topic.lessonCount })}
                      </span>
                    )}
                    {typeof topic.learnNum === 'number' && (
                      <span className="flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {t('learnNum', { count: topic.learnNum })}
                      </span>
                    )}
                    <span
                      className={
                        topic.price > 0
                          ? 'ml-auto font-medium text-primary'
                          : 'ml-auto text-emerald-600'
                      }
                    >
                      {topic.price > 0 ? `¥${topic.price}` : t('free')}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {/* 2026-09-30 登录态门:付费专题并入上方列表渲染,未登录时在此提示(公开课程照常显示) */}
      {!allow && <AuthGatePrompt message="请先登录后查看我的付费专题" />}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
