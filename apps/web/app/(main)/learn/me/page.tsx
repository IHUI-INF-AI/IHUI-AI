// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import {
  BookOpen,
  Award,
  BarChart3,
  StickyNote,
  ScrollText,
  FileText,
  CalendarClock,
  XCircle,
  Download,
  FileSpreadsheet,
  FileJson,
  FolderOpen,
  HelpCircle,
  Users,
} from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Loading, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { Button } from '@ihui/ui-react'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu'
import { toast } from '@/components/common/Toaster'
import { useReportGenerator } from '@/hooks/use-report-generator'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'

interface Report {
  lessons: { total: number; completed: number; inProgress: number; avgProgress: number }
  exams: { total: number; passed: number; avgScore: number }
  certificates: { total: number }
}

export default function StudentCenterPage() {
  const t = useTranslations('student')
  const tn = useTranslations('nav')
  const tc = useTranslations('common')
  const { exportReport, generating } = useReportGenerator()

  // 2026-09-30 登录态门
  const { allow } = useAuthGate()

  const {
    data: report,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['student', 'report'],
    queryFn: () => apiOrThrow<Report>('/api/edu/my-report'),
    enabled: allow,
  })

  const handleExport = async (format: 'pdf' | 'excel' | 'json') => {
    const result = await exportReport({ format })
    if (result) {
      toast.success(t('exportSuccess'))
    } else {
      toast.error(t('exportError'))
    }
  }

  const lessons = report?.lessons
  const exams = report?.exams
  const certs = report?.certificates

  const quickLinks = [
    { href: '/learn/me/my-lessons', label: t('myLessons'), icon: BookOpen },
    { href: '/learn/me/notes', label: t('myNotes'), icon: StickyNote },
    { href: '/learn/me/certificates', label: t('myCertificates'), icon: Award },
    // 2026-12-18:两个错题本合并，学员端统一跳教育域唯一错题本页（/learn/me/wrong-book 已删）
    { href: '/exam/wrong-questions', label: t('wrongBook'), icon: XCircle },
    { href: '/learn/me/offline-records', label: t('offlineRecords'), icon: CalendarClock },
    { href: '/learn/me/papers', label: t('myPapers'), icon: FileText },
    // 2026-12-24 体检整改(G5):补齐此前只能从顶部族条进入的四个个人页,
    // 学员中心内十页全部可见可点;文案复用既有 nav 词条,不新增语言包键。
    { href: '/learn/me/my-articles', label: tn('myArticlesNav'), icon: FileText },
    { href: '/learn/me/my-asks', label: tn('myQa'), icon: HelpCircle },
    { href: '/learn/me/my-circles', label: tn('myCircles'), icon: Users },
    { href: '/learn/me/my-resources', label: tn('myResources'), icon: FolderOpen },
  ]

  return (
    <PageShell className="mx-auto w-full max-w-6xl space-y-4">
      <header className="flex items-center justify-between space-y-1">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 page-heading">
            <BarChart3 className="h-7 w-7 text-primary" />
            {t('title')}
          </h1>
          <p className="text-label text-muted-foreground">{t('subtitle')}</p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" disabled={generating}>
              {generating ? (
                <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              {generating ? t('exporting') : t('exportReport')}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => handleExport('pdf')}>
              <FileText className="mr-2 h-4 w-4" />
              {t('exportPdf')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleExport('excel')}>
              <FileSpreadsheet className="mr-2 h-4 w-4" />
              {t('exportExcel')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleExport('json')}>
              <FileJson className="mr-2 h-4 w-4" />
              {t('exportJson')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {!allow ? (
        <AuthGatePrompt message={tc('loginRequired')} />
      ) : isLoading ? (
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
      ) : (
        <>
          {/* 课程统计 */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-primary" />
              <h2 className="section-title">{t('lessons')}</h2>
            </div>
            <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-body font-medium">{t('totalLessons')}</CardTitle>
                  <BookOpen className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-display font-bold">{lessons?.total ?? 0}</div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-body font-medium">{t('completedLessons')}</CardTitle>
                  <Award className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-display font-bold text-emerald-600 dark:text-emerald-400">
                    {lessons?.completed ?? 0}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-body font-medium">{t('inProgressLessons')}</CardTitle>
                  <BarChart3 className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-display font-bold text-primary">
                    {lessons?.inProgress ?? 0}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-body font-medium">{t('avgProgress')}</CardTitle>
                  <BarChart3 className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-display font-bold">{lessons?.avgProgress ?? 0}%</div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* 考试统计 */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              <h2 className="section-title">{t('exams')}</h2>
            </div>
            <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-3">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-body font-medium">{t('totalExams')}</CardTitle>
                  <BarChart3 className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-display font-bold">{exams?.total ?? 0}</div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-body font-medium">{t('passedExams')}</CardTitle>
                  <Award className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-display font-bold text-emerald-600 dark:text-emerald-400">
                    {exams?.passed ?? 0}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-body font-medium">{t('avgScore')}</CardTitle>
                  <BarChart3 className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-display font-bold">{exams?.avgScore ?? 0}</div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* 证书统计 */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-primary" />
              <h2 className="section-title">{t('certificates')}</h2>
            </div>
            <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-3">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-body font-medium">{t('totalCerts')}</CardTitle>
                  <Award className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-display font-bold">{certs?.total ?? 0}</div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* 快捷入口 */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <ScrollText className="h-5 w-5 text-primary" />
              <h2 className="section-title">{t('quickLinks')}</h2>
            </div>
            <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
              {quickLinks.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href}>
                  <Card className="transition-colors hover:bg-accent">
                    <CardContent className="min-[640px]:p-3 flex items-center gap-3 p-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
                        <Icon className="h-5 w-5 text-primary" />
                      </div>
                      <span className="font-medium">{label}</span>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        </>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
