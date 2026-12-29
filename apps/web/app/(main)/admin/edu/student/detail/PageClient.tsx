// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'

import * as React from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import {
  ChevronLeft,
  TrendingUp,
  BookOpen,
  Award,
  Download,
  FileText,
  FileSpreadsheet,
  FileJson,
} from 'lucide-react'
import { fetchRaw } from '@/lib/api'
import { eduApi } from '@/lib/edu'
import { cn } from '@/lib/utils'
import { Loading, Card, CardContent, Button, StatusPill } from '@ihui/ui-react'
import { DataTable, type Column } from '@/components/data/DataTable'
import { Avatar } from '@/components/data/Avatar'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu'
import { formatDateOnly } from '@/lib/date-utils'
import { toast } from '@/components/common/Toaster'
import { LEVEL_NUM_KEY, STATUS_KEY } from '../helpers'
import { ErrorState } from '@/components/common/ErrorState'
import { PageShell } from '@/components/common'
import { AdminPageTitle } from '@/components/common/AdminPageTitle'

// 后端 GET /api/admin/users/:id 返回 { user: AdminUser },前端解包为 Detail
interface Detail {
  id: string
  nickname: string
  phone: string | null
  email: string | null
  level: number
  status: number
  createdAt: string
  // 聚合字段：由 /api/admin/users/:id/detail 真实查询 certificates/exam_records/user_course_enrollments/user_learn_records
  signupCount?: number
  learnHours?: number
  examCount?: number
  certCount?: number
  lessons?: { id: string; title?: string; progress: number }[]
}

export default function EduStudentDetailPage() {
  const t = useTranslations('admin.edu.student.detail')
  const studentT = useTranslations('admin.edu.student')
  const searchParams = useSearchParams()
  const id = searchParams.get('id') ?? ''
  const encodedId = encodeURIComponent(id)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'student', 'detail', id],
    queryFn: async () => {
      // 后端返回 { user: {...} },这里解包(使用带学习统计聚合的详情端点)
      const wrapped = await eduApi<{ user: Detail }>(`/api/admin/users/${encodedId}/detail`)
      return wrapped.user
    },
    enabled: !!id,
    retry: false,
  })

  const [exporting, setExporting] = React.useState<'pdf' | 'excel' | 'json' | null>(null)

  const handleExport = async (format: 'pdf' | 'excel' | 'json') => {
    if (!id) return
    setExporting(format)
    try {
      // 2026-09-09 0-5 直接 fetch 清单化迁移:blob 下载走共享 fetchRaw,
      // 鉴权/CSRF/设备指纹/超时由共享层统一承担(失败自动抛错,走 catch toast)。
      // 文件名按 format 前端构造(与后端 Content-Disposition 等价,均为 id 前 8 位)。
      const blob = await fetchRaw(
        `/api/admin/edu/students/${encodeURIComponent(id)}/report/export?format=${format}`,
      )
      const ext = format === 'pdf' ? 'pdf' : format === 'excel' ? 'xlsx' : 'json'
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `student-${id.slice(0, 8)}.${ext}`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast.success(t('exportSuccess'))
    } catch (e) {
      toast.error(t('exportFailed', { message: toUserFriendlyMessage(e) }))
    } finally {
      setExporting(null)
    }
  }

  if (!id) {
    return (
      <div className="space-y-sm">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu/student">
            <ChevronLeft className="h-4 w-4" />
            {t('backToList')}
          </Link>
        </Button>
        <p className="text-body text-muted-foreground">{t('enterFromList')}</p>
      </div>
    )
  }

  if (isLoading)
    return (
      <PageShell adminSurface className="space-y-sm">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu/student">
            <ChevronLeft className="h-4 w-4" />
            {t('backToList')}
          </Link>
        </Button>
        <div role="status" className="text-center text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 inline h-4 w-4" />
          {t('loading')}
        </div>
      </PageShell>
    )
  if (error || !data)
    return (
      <div className="space-y-sm">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu/student">
            <ChevronLeft className="h-4 w-4" />
            {t('backToList')}
          </Link>
        </Button>
        <ErrorState
          message={t('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={t('retry')}
        />
      </div>
    )

  const levelLabel = LEVEL_NUM_KEY[data.level]
    ? studentT(LEVEL_NUM_KEY[data.level] ?? 'level.unknown')
    : `L${data.level}`

  const columns: Column<NonNullable<Detail['lessons']>[number]>[] = [
    {
      key: 'c1',
      title: t('colCourse'),
      render: (l) => <>{l.title ?? l.id.slice(0, 8)}</>,
    },
    {
      key: 'c2',
      title: t('colProgress'),
      render: (l) => (
        <>
          <div className="flex items-center gap-2">
            <div className="h-1.5 w-32 overflow-hidden rounded-xs bg-muted">
              <div
                className={cn(
                  'h-full rounded-md',
                  l.progress >= 100
                    ? 'bg-emerald-500'
                    : l.progress >= 50
                      ? 'bg-sky-500'
                      : 'bg-amber-500',
                )}
                style={{ width: `${l.progress}%` }}
              />
            </div>
            <span className="text-label text-muted-foreground">{l.progress}%</span>
          </div>
        </>
      ),
    },
  ]

  return (
    <PageShell adminSurface className="space-y-sm">
      <div className="flex items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu/student">
            <ChevronLeft className="h-4 w-4" />
            {t('backToList')}
          </Link>
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger {...{ asChild: true }}>
            <Button variant="outline" size="sm" disabled={exporting !== null}>
              {exporting !== null ? (
                <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              {exporting !== null ? t('exporting') : t('exportReport')}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem {...{ onClick: () => handleExport('pdf') }}>
              <FileText className="mr-2 h-4 w-4" />
              {t('exportPdf')}
            </DropdownMenuItem>
            <DropdownMenuItem {...{ onClick: () => handleExport('excel') }}>
              <FileSpreadsheet className="mr-2 h-4 w-4" />
              {t('exportExcel')}
            </DropdownMenuItem>
            <DropdownMenuItem {...{ onClick: () => handleExport('json') }}>
              <FileJson className="mr-2 h-4 w-4" />
              {t('exportJson')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="rounded-lg p-3">
        <div className="flex items-center gap-4">
          <Avatar name={data.nickname} size="xl" />
          <div>
            <AdminPageTitle>{data.nickname}</AdminPageTitle>
            <p className="page-subtitle">
              {data.phone ?? t('noPhone')} · {data.email ?? t('noEmail')} ·{' '}
              <StatusPill
                className={cn(
                  'rounded-md px-2 py-0.5 text-label',
                  data.status === 1
                    ? 'bg-emerald-500/10 text-emerald-600'
                    : 'bg-muted text-muted-foreground',
                )}
              >
                {studentT(STATUS_KEY[data.status] ?? 'statusDisabled')}
              </StatusPill>
            </p>
            <p className="mt-1 text-label text-muted-foreground">
              {t('levelLabel', { level: levelLabel })} ·{' '}
              {t('registeredAt', {
                date: formatDateOnly(data.createdAt),
              })}
            </p>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 min-[640px]:grid-cols-4">
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
            <BookOpen className="h-8 w-8 text-sky-500" />
            <div>
              <div className="text-label text-muted-foreground">{t('signupCourses')}</div>
              <div className="text-heading font-semibold">{data.signupCount ?? 0}</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
            <TrendingUp className="h-8 w-8 text-emerald-500" />
            <div>
              <div className="text-label text-muted-foreground">{t('learnHours')}</div>
              <div className="text-heading font-semibold">{data.learnHours ?? 0}h</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
            <Award className="h-8 w-8 text-amber-500" />
            <div>
              <div className="text-label text-muted-foreground">{t('examCount')}</div>
              <div className="text-heading font-semibold">{data.examCount ?? 0}</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
            <Award className="h-8 w-8 text-purple-500" />
            <div>
              <div className="text-label text-muted-foreground">{t('certCount')}</div>
              <div className="text-heading font-semibold">{data.certCount ?? 0}</div>
            </div>
          </CardContent>
        </Card>
      </div>
      <div>
        <h2 className="mb-3 section-title">{t('lessonProgress')}</h2>
        <DataTable<NonNullable<Detail['lessons']>[number]>
          columns={columns}
          data={data.lessons ?? []}
          rowKey={(l, index) => String(l.id ?? index)}
          rowClassName="hover:bg-muted/30"
          emptyState={<span className="text-body text-muted-foreground">{t('noLessons')}</span>}
        />
      </div>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
