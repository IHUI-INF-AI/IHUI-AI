// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import { useDebouncedSearch } from '@/hooks/use-debounce'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { GraduationCap, PlayCircle } from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import { SELECT_CLASS } from '@/lib/select-class'
import { Loading, Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { CourseCard } from '@/components/business'
import { FeaturePageShell } from '@/components/layout'
import { ListPager, Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface Category {
  id: string
  name: string
}
interface LessonItem {
  id: string
  title: string
  instructor: string
  coverImage?: string | null
  price: number
  signupCount: number
}
interface LessonsData {
  list: LessonItem[]
  total: number
  page: number
  pageSize: number
}

const PAGE_SIZE = 20

function fetchLessons(params: {
  page: number
  categoryId: string
  search: string
}): Promise<LessonsData> {
  const qs = new URLSearchParams({ page: String(params.page), pageSize: String(PAGE_SIZE) })
  if (params.categoryId !== 'all') qs.set('categoryId', params.categoryId)
  if (params.search) qs.set('search', params.search)
  return apiOrThrow<LessonsData>(`/api/learn/lessons?${qs.toString()}`)
}

export default function LearnPage() {
  const t = useTranslations('learn')
  const tc = useTranslations('common')
  const tEdu = useTranslations('eduCoursesPage')
  const tStudent = useTranslations('student')
  const [search, setSearch] = React.useState('')
  const [categoryId, setCategoryId] = React.useState('all')
  const [page, setPage] = React.useState(1)

  const debounced = useDebouncedSearch(search, () => setPage(1))
  const { data: categories } = useQuery({
    queryKey: ['learn', 'categories'],
    queryFn: () =>
      apiOrThrow<{ list: Category[] }>(`/api/learn/categories`).then((d) => d.list ?? []),
  })

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['learn', 'lessons', debounced, categoryId, page],
    queryFn: () => fetchLessons({ page, categoryId, search: debounced }),
  })

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const lessons = data?.list ?? []

  return (
    // 2026-11-16 接入统一子功能页外壳:BackButton + 双语 hero banner(内含手写 H1)收编为页头卡,
    // title/subtitle 迁入外壳(取 learn.title/subtitle),自动带上「教育」返回 chip。
    <FeaturePageShell
      title={t('title')}
      description={t('subtitle')}
      icon={GraduationCap}
      domain="edu"
    >
      <div className="rounded-lg bg-card px-3 py-2">
        <p className="body-muted">{tEdu('subtitle')}</p>
      </div>

      {/* 2026-12-24 体检整改(G5):学员个人页此前只在学员中心或顶部跨族入口出现,
          在选课页补一行直达入口,看完课程可直接去我的课程/笔记/证书/错题本。 */}
      <nav
        aria-label={tStudent('title')}
        className="flex flex-wrap items-center gap-1.5 text-label"
      >
        {(
          [
            { href: '/learn/me', labelKey: 'title' },
            { href: '/learn/me/my-lessons', labelKey: 'myLessons' },
            { href: '/learn/me/notes', labelKey: 'myNotes' },
            { href: '/learn/me/certificates', labelKey: 'myCertificates' },
            { href: '/exam/wrong-questions', labelKey: 'wrongBook' },
          ] as const
        ).map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="inline-flex h-7 items-center rounded-md border border-line-divider bg-background px-2.5 font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&>span]:translate-y-[var(--text-vcenter-offset)]"
          >
            <span>{tStudent(item.labelKey)}</span>
          </Link>
        ))}
      </nav>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('search')}
          aria-label={t('search')}
          wrapperClassName="w-full max-w-xs"
        />
        <Select
          value={categoryId}
          onValueChange={(v) => {
            setCategoryId(v)
            setPage(1)
          }}
        >
          <SelectTrigger className={SELECT_CLASS} aria-label={t('category')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('allCategories')}</SelectItem>
            {(categories ?? []).map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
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
          message={toFriendlyOr(error, tc('loadFailed'))}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : lessons.length === 0 ? (
        <Empty icon={PlayCircle} title={t('empty')} />
      ) : (
        <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {lessons.map((lesson) => (
            <CourseCard
              key={lesson.id}
              title={lesson.title}
              cover={lesson.coverImage ?? undefined}
              instructor={lesson.instructor}
              price={lesson.price > 0 ? `¥${lesson.price}` : t('free')}
              href={`/learn/${lesson.id}`}
            />
          ))}
        </div>
      )}

      {total > PAGE_SIZE && (
        <ListPager
          summary={t('total', { total })}
          page={page}
          totalPages={totalPages}
          pageLabel={`${page} / ${totalPages}`}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => p + 1)}
        />
      )}
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
