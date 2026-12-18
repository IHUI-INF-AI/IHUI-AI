// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  ArrowLeft,
  Layers,
  BookOpen,
  Users,
  Loader2,
  PlayCircle,
  Sparkles,
  Info,
} from 'lucide-react'
import Image from 'next/image'

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ihui/ui-react'
import { fetchPremiumLessons, loadTopic, type TopicLesson } from '../helpers'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

export default function LearnTopicDetailPage() {
  const t = useTranslations('learnTopicPage')
  const tc = useTranslations('common')
  const { id } = useParams<{ id: string }>()
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['learn', 'topic', id],
    queryFn: () => loadTopic(id),
  })

  const [premiumLessons, setPremiumLessons] = React.useState<TopicLesson[]>([])
  const [premiumError, setPremiumError] = React.useState(false)
  const [premiumLoading, setPremiumLoading] = React.useState(false)
  const [premiumReloadKey, setPremiumReloadKey] = React.useState(0)

  React.useEffect(() => {
    if (data?.source === 'premium') {
      setPremiumError(false)
      setPremiumLoading(true)
      fetchPremiumLessons(id)
        .then(setPremiumLessons)
        .catch(() => {
          setPremiumLessons([])
          setPremiumError(true)
        })
        .finally(() => setPremiumLoading(false))
    } else {
      setPremiumLessons([])
      setPremiumError(false)
      setPremiumLoading(false)
    }
  }, [data, id, premiumReloadKey])

  if (isLoading)
    return (
      <div className="empty-state-center">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {t('loading')}
      </div>
    )

  if (error || !data)
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
        <Link
          href="/learn/topic"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backToList')}
        </Link>
        {error ? (
          <ErrorState
            message={(error as Error).message || tc('loadFailed')}
            onRetry={() => void refetch()}
            retryLabel={tc('retry')}
          />
        ) : (
          <Empty icon={Layers} title={t('notExists')} />
        )}
      </div>
    )

  const topic = data.topic
  const source = data.source
  const coverImage = topic.coverImage ?? topic.image
  const lessons = source === 'premium' ? premiumLessons : (topic.lessonList ?? topic.lessons ?? [])
  const priceNum = topic.price === undefined ? undefined : Number(topic.price)

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-5xl space-y-4">
      <Link
        href="/learn/topic"
        className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToList')}
      </Link>

      {/* 专题信息 */}
      <Card className="relative overflow-hidden">
        <CardContent className="min-[640px]:p-3 flex flex-col gap-4 p-3 min-[768px]:flex-row">
          <div className="relative flex h-40 w-full items-center justify-center rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 min-[768px]:w-64">
            {coverImage ? (
              <Image src={coverImage} alt={topic.title} fill className="rounded-lg object-cover" />
            ) : (
              <Layers className="h-12 w-12 text-primary/40" />
            )}
            <Tooltip>
              <TooltipTrigger asChild>
                <span
                  className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md border border-stroke-default px-2 py-0.5 text-size-badge font-medium shadow-elevation-sm"
                  aria-label={source === 'premium' ? t('premiumTopic') : t('courseTopic')}
                >
                  {source === 'premium' ? (
                    <span className="inline-flex items-center gap-1 rounded-md border-stroke-warning-soft bg-amber-500/15 text-amber-700 dark:text-amber-300">
                      <Sparkles className="h-3 w-3" />
                      {t('premiumTopic')}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md border-stroke-info-soft bg-sky-500/15 text-sky-700 dark:text-sky-300">
                      <Info className="h-3 w-3" />
                      {t('courseTopic')}
                    </span>
                  )}
                </span>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="max-w-xs text-left leading-relaxed">
                {source === 'premium' ? t('premiumTip') : t('courseTip')}
              </TooltipContent>
            </Tooltip>
          </div>
          <div className="flex-1 min-w-0 space-y-2">
            <h1 className="page-title">{topic.title}</h1>
            {topic.description && (
              <p className="text-body text-muted-foreground">{topic.description}</p>
            )}
            <div className="flex flex-wrap items-center gap-4 text-body text-muted-foreground">
              <span className="flex items-center gap-1">
                <BookOpen className="h-4 w-4" />
                {t('lessonCount', { n: topic.lessonIds?.length ?? lessons.length })}
              </span>
              {typeof topic.learnNum === 'number' && (
                <span className="flex items-center gap-1">
                  <Users className="h-4 w-4" />
                  {t('learnCount', { n: topic.learnNum })}
                </span>
              )}
              {typeof priceNum === 'number' && (
                <span className={priceNum > 0 ? 'font-medium text-primary' : 'text-emerald-600'}>
                  {priceNum > 0 ? `￥${priceNum}` : t('free')}
                </span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 包含的课程列表 */}
      <section className="space-y-3">
        <h2 className="section-title">{t('includes')}</h2>
        {premiumLoading ? (
          <div className="empty-state-center">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            {tc('loading')}
          </div>
        ) : source === 'premium' && premiumError ? (
          <ErrorState
            dense
            message={t('premiumLoadFailed')}
            onRetry={() => setPremiumReloadKey((k) => k + 1)}
            retryLabel={tc('retry')}
          />
        ) : lessons.length === 0 ? (
            <Empty icon={PlayCircle} title={t('noLessons')} />
          ) : (
          <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
            {lessons.map((lesson: TopicLesson) => {
              const title = lesson.title ?? lesson.name ?? ''
              const cover = lesson.coverImage ?? lesson.image ?? lesson.cover
              return (
                <Link key={lesson.id} href={`/learn/${lesson.id}`} className="group block">
                  <Card className="h-full overflow-hidden transition-colors hover:bg-accent">
                    <div className="relative flex h-28 items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5">
                      {cover ? (
                        <Image src={cover} alt={title} fill className="object-cover" />
                      ) : (
                        <PlayCircle className="h-10 w-10 text-primary/40" />
                      )}
                    </div>
                    <CardHeader className="p-3 pb-2">
                      <CardTitle className="text-base">{title}</CardTitle>
                    </CardHeader>
                    <CardContent className="min-[640px]:p-3 space-y-1 p-3 pt-0 text-body">
                      {lesson.instructor && (
                        <p className="text-muted-foreground">{lesson.instructor}</p>
                      )}
                      {typeof lesson.price === 'number' && (
                        <span
                          className={
                            lesson.price > 0 ? 'font-medium text-primary' : 'text-emerald-600'
                          }
                        >
                          {lesson.price > 0 ? `￥${lesson.price}` : t('free')}
                        </span>
                      )}
                    </CardContent>
                  </Card>
                </Link>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
