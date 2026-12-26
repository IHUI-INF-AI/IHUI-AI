// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Loader2, ChevronLeft, BookOpen, Users, Star } from 'lucide-react'
import { eduApi } from '@/lib/edu'
import { Card, CardContent, Button } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Avatar } from '@/components/data/Avatar'
import { PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { AdminPageTitle } from '@/components/common/AdminPageTitle'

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
  const searchParams = useSearchParams()
  const id = searchParams.get('id') ?? ''

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'teacher', 'detail', id],
    queryFn: () => eduApi<TeacherDetail>(`/api/admin/edu/teachers/${encodeURIComponent(id)}`),
    enabled: !!id,
    retry: false,
  })

  if (!id)
    return (
      <div className="space-y-sm">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu/teacher">
            <ChevronLeft className="h-4 w-4" />
            {t('backToTeacherList')}
          </Link>
        </Button>
        <p className="text-body text-muted-foreground">{t('enterFromList')}</p>
      </div>
    )
  if (isLoading)
    return (
      <div className="text-center text-muted-foreground">
        <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
        {t('loading')}
      </div>
    )
  if (error || !data)
    return (
      <div className="space-y-sm">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu/teacher">
            <ChevronLeft className="h-4 w-4" />
            {t('backToTeacherList')}
          </Link>
        </Button>
        <ErrorState
          message={t('loadFailed')}
          hint={toFriendlyOr(error, '')}
          onRetry={() => void refetch()}
          retryLabel={t('retry')}
        />
      </div>
    )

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
        <>
          <span className="inline-flex items-center gap-1">
            {Number(c.rating ?? 0).toFixed(1)}
            <Star className="h-3 w-3 fill-current" />
          </span>
        </>
      ),
    },
  ]

  return (
    <PageShell adminSurface className="space-y-sm">
      <Button asChild variant="ghost" size="sm">
        <Link href="/admin/edu/teacher">
          <ChevronLeft className="h-4 w-4" />
          {t('backToTeacherList')}
        </Link>
      </Button>
      <div className="rounded-lg p-3">
        <div className="flex items-center gap-4">
          <Avatar name={data.nickname} size="xl" />
          <div>
            <AdminPageTitle>{data.nickname}</AdminPageTitle>
            <p className="page-subtitle">
              {[data.email, data.phone].filter(Boolean).join(' · ') || t('noContact')}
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
          data={data.courses}
          rowKey={(c, index) => String(c.id ?? index)}
          rowClassName="hover:bg-muted/30"
        />
      </div>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠