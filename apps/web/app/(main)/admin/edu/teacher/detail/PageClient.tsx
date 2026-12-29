// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ChevronLeft, BookOpen, Users, Star } from 'lucide-react'
import { eduApi } from '@/lib/edu'
import { Loading, Card, CardContent, Button, StatusPill } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Avatar } from '@/components/data/Avatar'
import { PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { AdminPageTitle } from '@/components/common/AdminPageTitle'
import { formatDateOnly } from '@/lib/date-utils'
import { cn } from '@/lib/utils'

interface TeacherDetail {
  id: string
  nickname: string
  username?: string | null
  phone: string | null
  email: string | null
  bio: string | null
  courseCount: number
  studentCount: number
  rating: number
  status: number
  createdAt: string
  courses: { id: string; title: string; signupCount: number; rating: number }[]
}

export default function EduTeacherDetailPage() {
  const t = useTranslations('admin.edu.teacher.detail')
  const teacherT = useTranslations('admin.edu.teacher')
  const searchParams = useSearchParams()
  const id = searchParams.get('id') ?? ''
  const encodedId = encodeURIComponent(id)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'teacher', 'detail', id],
    queryFn: () => eduApi<TeacherDetail>(`/api/admin/edu/teachers/${encodedId}`),
    enabled: !!id,
    retry: false,
  })

  const backButton = (
    <Button asChild variant="ghost" size="sm">
      <Link href="/admin/edu/teacher">
        <ChevronLeft className="h-4 w-4" />
        {t('backToTeacherList')}
      </Link>
    </Button>
  )

  if (!id)
    return (
      <PageShell adminSurface className="space-y-sm">
        {backButton}
        <p className="text-body text-muted-foreground">{t('enterFromList')}</p>
      </PageShell>
    )
  if (isLoading)
    return (
      <PageShell adminSurface className="space-y-sm">
        {backButton}
        <div role="status" className="text-center text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 inline h-4 w-4" />
          {t('loading')}
        </div>
      </PageShell>
    )
  if (error || !data)
    return (
      <PageShell adminSurface className="space-y-sm">
        {backButton}
        <ErrorState
          message={t('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={t('retry')}
        />
      </PageShell>
    )

  const courses = Array.isArray(data.courses) ? data.courses : []
  const contactLine = [data.username ? `@${data.username}` : null, data.email, data.phone]
    .filter(Boolean)
    .join(' · ')

  const columns: Column<TeacherDetail['courses'][number]>[] = [
    {
      key: 'c1',
      title: t('colCourse'),
      render: (c) => <>{c.title}</>,
    },
    {
      key: 'c2',
      title: t('colSignup'),
      render: (c) => <>{c.signupCount}</>,
    },
    {
      key: 'c3',
      title: t('rating'),
      render: (c) => (
        <span className="inline-flex items-center gap-1">
          {Number(c.rating ?? 0).toFixed(1)}
          <Star className="h-3 w-3 fill-current" />
        </span>
      ),
    },
  ]

  return (
    <PageShell adminSurface className="space-y-sm">
      {backButton}
      <div className="rounded-lg p-3">
        <div className="flex items-center gap-4">
          <Avatar name={data.nickname} size="xl" />
          <div>
            <AdminPageTitle>{data.nickname}</AdminPageTitle>
            <p className="page-subtitle">{contactLine || t('noContact')}</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-label text-muted-foreground">
              <StatusPill
                className={cn(
                  '  ',
                  data.status === 1
                    ? 'bg-emerald-500/10 text-emerald-600'
                    : 'bg-muted text-muted-foreground',
                )}
              >
                {teacherT(data.status === 1 ? 'statusActive' : 'statusInactive')}
              </StatusPill>
              <span>{t('joinedAt', { date: formatDateOnly(data.createdAt) })}</span>
            </p>
            {data.bio && <p className="page-subtitle">{data.bio}</p>}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 min-[640px]:grid-cols-3 gap-4">
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
            <BookOpen className="h-8 w-8 text-sky-500" />
            <div>
              <div className="text-label text-muted-foreground">{t('courseCount')}</div>
              <div className="text-heading font-semibold">{Number(data.courseCount ?? 0)}</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
            <Users className="h-8 w-8 text-emerald-500" />
            <div>
              <div className="text-label text-muted-foreground">{t('studentCount')}</div>
              <div className="text-heading font-semibold">{Number(data.studentCount ?? 0)}</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
            <Star className="h-8 w-8 text-amber-500" />
            <div>
              <div className="text-label text-muted-foreground">{t('rating')}</div>
              <div className="text-heading font-semibold">{Number(data.rating ?? 0).toFixed(1)}</div>
            </div>
          </CardContent>
        </Card>
      </div>
      <div>
        <h2 className="mb-3 section-title">{t('courseList')}</h2>
        <DataTable<TeacherDetail['courses'][number]>
          columns={columns}
          data={courses}
          rowKey={(c, index) => String(c.id ?? index)}
          rowClassName="hover:bg-muted/30"
          emptyState={<span className="text-body text-muted-foreground">{t('noCourses')}</span>}
        />
      </div>
    </PageShell>
  )
}