// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Eye } from '@/components/icons/lucide-safe'
import { toFriendlyOr } from '@ihui/shared/utils'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import dynamic from 'next/dynamic'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ArrowLeft, BookOpen, Download, FileText, Pencil } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { Loading, Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuth } from '@/hooks/use-auth'

/** 图片/代码/富文本三种资源查看器按资源类型按需加载,入口不再预打包全部查看器。 */
const ImageViewer = dynamic(
  () => import('@/components/media/ImageViewer').then((m) => m.ImageViewer),
  { loading: () => null },
)
const CodeViewer = dynamic(
  () => import('@/components/media/CodeViewer').then((m) => m.CodeViewer),
  { loading: () => null },
)
const SafeHtml = dynamic(() => import('@/components/common/SafeHtml').then((m) => m.SafeHtml), {
  loading: () => null,
})
import { formatDateOnly as fmtDate } from '@/lib/date-utils'
import { formatFileSizeOrDash } from '@/lib/file-size'

const CODE_EXTENSIONS = [
  'js',
  'ts',
  'tsx',
  'jsx',
  'py',
  'go',
  'rs',
  'java',
  'c',
  'cpp',
  'cs',
  'rb',
  'php',
  'swift',
  'kt',
  'sh',
  'bash',
  'yaml',
  'yml',
  'json',
  'xml',
  'html',
  'css',
  'scss',
  'sql',
  'vue',
  'svelte',
]

interface ResourceDetail {
  id: string
  title: string
  intro?: string | null
  introduction?: string | null
  coverImage?: string | null
  fileType?: string | null
  fileSize?: number | null
  categoryId?: string | null
  categoryName?: string | null
  viewCount: number
  downloadCount: number
  createdAt?: string | null
}

interface RelatedResource {
  id: string
  title: string
  coverImage?: string | null
  fileType?: string | null
  viewCount: number
  downloadCount: number
}

interface DetailResponse {
  resource: ResourceDetail
  related?: RelatedResource[]
}

export default function ResourceDetailPage() {
  const { id } = useParams<{ id: string }>()
  const t = useTranslations('resources')
  const tc = useTranslations('common')
  const { isAuthenticated, user } = useAuth()
  const isAdmin = (user?.roleId ?? 0) >= 1

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['resources', 'detail', id],
    queryFn: () => apiOrThrow<DetailResponse>(`/api/resources/${id}`),
  })

  if (isLoading)
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )

  if (error || !data)
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
        <Link
          href="/resources"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backToList')}
        </Link>
        {error ? (
          <ErrorState
            message={toFriendlyOr(error, tc('loadFailed'))}
            onRetry={() => void refetch()}
            retryLabel={tc('retry')}
          />
        ) : (
          <Empty icon={FileText} title={t('notFound')} />
        )}
      </div>
    )

  const resource = data.resource
  const related = data.related ?? []

  const fileExt = resource.fileType?.toLowerCase().replace(/^\./, '') ?? ''
  const isCodeResource = CODE_EXTENSIONS.includes(fileExt)

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-4xl space-y-4">
      <Link
        href="/resources"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToList')}
      </Link>

      <header className="space-y-3">
        <h1 className="page-heading">{resource.title}</h1>
        {resource.intro && <p className="text-label text-muted-foreground">{resource.intro}</p>}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-body text-muted-foreground">
          {resource.categoryName && (
            <span className="inline-flex items-center gap-1">
              <BookOpen className="h-4 w-4" />
              {resource.categoryName}
            </span>
          )}
          {resource.fileType && <span>{resource.fileType}</span>}
          {resource.fileSize !== null && <span>{formatFileSizeOrDash(resource.fileSize)}</span>}
          <span className="inline-flex items-center gap-1">
            <Eye className="h-4 w-4" />
            {t('viewCount', { count: resource.viewCount })}
          </span>
          <span className="inline-flex items-center gap-1">
            <Download className="h-4 w-4" />
            {t('downloadCount', { count: resource.downloadCount })}
          </span>
          {resource.createdAt && (
            <span>{t('publishedAt', { date: fmtDate(resource.createdAt) })}</span>
          )}
        </div>
      </header>

      {resource.coverImage && (
        <ImageViewer src={resource.coverImage} alt={resource.title} className="max-h-[420px]" />
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">{t('detailContent')}</CardTitle>
          {resource.id && (
            <div className="flex items-center gap-2">
              {isAdmin && (
                <Button size="sm" variant="outline" asChild>
                  <Link href={`/resources/edit?id=${encodeURIComponent(resource.id)}`}>
                    <Pencil className="mr-1 h-4 w-4" />
                    {t('edit')}
                  </Link>
                </Button>
              )}
              <Button size="sm" asChild>
                {isAuthenticated ? (
                  <a
                    href={`/api/resources/${resource.id}/download`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Download className="mr-1 h-4 w-4" />
                    {t('download')}
                  </a>
                ) : (
                  <Link
                    href={`/sso/login?redirect=${encodeURIComponent(`/resources/${resource.id}`)}`}
                  >
                    <Download className="mr-1 h-4 w-4" />
                    {t('download')}
                  </Link>
                )}
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent>
          {isCodeResource && resource.introduction ? (
            <CodeViewer code={resource.introduction} language={fileExt} showLineNumbers />
          ) : resource.introduction ? (
            <SafeHtml
              html={resource.introduction}
              className="prose prose-sm max-w-none dark:prose-invert"
            />
          ) : (
            <p className="text-body text-muted-foreground">{t('noContent')}</p>
          )}
        </CardContent>
      </Card>

      {related.length > 0 && (
        <div className="space-y-3">
          <h2 className="section-title">{t('relatedResources')}</h2>
          <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
            {related.map((item) => (
              <Link key={item.id} href={`/resources/${item.id}`} className="group block">
                <Card className="h-full overflow-hidden transition-colors hover:bg-accent">
                  <div className="relative flex h-24 items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5">
                    {item.coverImage ? (
                      <Image
                        fill
                        src={item.coverImage}
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <FileText className="h-8 w-8 text-primary/40" />
                    )}
                  </div>
                  <CardContent className="min-[640px]:p-3 space-y-1.5 p-3 text-label text-muted-foreground">
                    <p className="font-medium text-foreground">{item.title}</p>
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1">
                        <Eye className="h-3.5 w-3.5" />
                        {item.viewCount}
                      </span>
                      <span className="flex items-center gap-1">
                        <Download className="h-3.5 w-3.5" />
                        {item.downloadCount}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
