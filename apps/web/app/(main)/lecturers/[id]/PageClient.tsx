// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { PlayCircle, ArrowLeft } from 'lucide-react'
import { Eye } from '@/components/icons/lucide-safe'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { apiOrThrow } from '@/lib/api'
import {
  Loading,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  StatusPill,
} from '@ihui/ui-react'
import { Avatar } from '@/components/data/Avatar'

interface Lecturer {
  id: string
  name: string
  avatar: string | null
  title: string | null
  intro: string | null
  sort: number
  status: number
}
interface LecturerResp {
  lecturer: Lecturer | null
}

interface ChannelItem {
  id: string
  title: string
  coverImage: string | null
  lecturerName: string | null
  isLive: boolean
  viewCount: number
  intro: string | null
}
interface ChannelsResp {
  list: ChannelItem[]
  total: number
  page: number
  pageSize: number
}

export default function LecturerDetailPageClient() {
  const { id } = useParams<{ id: string }>()
  const t = useTranslations('lecturer')
  const tl = useTranslations('live')
  const tCommon = useTranslations('common')

  const lecturerQuery = useQuery({
    queryKey: ['live', 'lecturer', id],
    queryFn: () => apiOrThrow<LecturerResp>(`/api/live/lecturers/${id}`),
  })

  const lecturer = lecturerQuery.data?.lecturer ?? null

  const channelsQuery = useQuery({
    queryKey: ['live', 'channels', 'lecturer', id],
    queryFn: () =>
      apiOrThrow<ChannelsResp>(`/api/live/channels?lecturerId=${encodeURIComponent(id)}`),
  })

  const channels = channelsQuery.data?.list ?? []

  if (lecturerQuery.isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-6xl items-center justify-center py-12">
        <Loading iconOnly size="md" className="h-6 w-6 text-muted-foreground" />
      </div>
    )
  }

  const lecturerError = lecturerQuery.error as (Error & { status?: number }) | null
  if (lecturerError && lecturerError.status !== 404) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-4 py-12 text-center">
        <PlayCircle className="mx-auto h-10 w-10 text-muted-foreground" />
        <p className="text-body text-destructive">
          {toUserFriendlyMessage(lecturerError) || tCommon('loadFailed')}
        </p>
        <div className="flex items-center justify-center gap-2">
          <Button size="sm" variant="outline" onClick={() => void lecturerQuery.refetch()}>
            {tCommon('retry')}
          </Button>
          <Link
            href="/lecturers"
            className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            {t('backToList')}
          </Link>
        </div>
      </div>
    )
  }

  if (!lecturer) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-4 py-12 text-center">
        <PlayCircle className="mx-auto h-10 w-10 text-muted-foreground" />
        <p className="text-body text-muted-foreground">{t('notFound')}</p>
        <Link
          href="/lecturers"
          className="inline-flex items-center gap-1 text-body text-primary transition-colors hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backToList')}
        </Link>
      </div>
    )
  }

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-6xl space-y-4">
      <Link
        href="/lecturers"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToList')}
      </Link>

      <Card>
        <CardContent className="min-[640px]:p-3 flex flex-col items-center gap-4 p-3 text-center min-[640px]:flex-row min-[640px]:text-left">
          <Avatar
            src={lecturer.avatar ?? undefined}
            name={lecturer.name}
            size="xl"
            className="h-20 w-20 text-display"
          />
          <div className="min-w-0 space-y-1">
            <h1 className="page-title">{lecturer.name}</h1>
            {lecturer.title ? <p className="text-body text-primary">{lecturer.title}</p> : null}
            {lecturer.intro ? (
              <p className="whitespace-pre-line text-body leading-6 text-muted-foreground">
                {lecturer.intro}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h2 className="section-title tracking-tight">{t('courses')}</h2>
        {channelsQuery.isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />
          </div>
        ) : channelsQuery.error ? (
          <div className="form-error-box flex flex-wrap items-center justify-between gap-2">
            <span>{toUserFriendlyMessage(channelsQuery.error) || tCommon('loadFailed')}</span>
            <Button size="sm" variant="outline" onClick={() => void channelsQuery.refetch()}>
              {tCommon('retry')}
            </Button>
          </div>
        ) : channels.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8">
            <PlayCircle className="h-8 w-8 text-muted-foreground" />
            <p className="text-body text-muted-foreground">{t('noCourses')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
            {channels.map((channel) => (
              <Link key={channel.id} href={`/live/${channel.id}`} className="group block">
                <Card className="h-full overflow-hidden transition-colors hover:bg-accent">
                  <div className="relative flex h-32 items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5">
                    <PlayCircle className="h-10 w-10 text-primary/40" />
                    {channel.isLive && (
                      <StatusPill className="absolute left-2 top-2 flex items-center gap-1 rounded-md bg-red-500 px-2 py-0.5 text-label font-medium text-white">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                        {tl('liveNow')}
                      </StatusPill>
                    )}
                  </div>
                  <CardHeader className="p-3 pb-2">
                    <CardTitle className="text-base">{channel.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-1.5 p-3 pt-0 min-[640px]:pt-0 text-body">
                    <p className="text-muted-foreground">
                      {channel.lecturerName ?? tl('unknownLecturer')}
                    </p>
                    <div className="flex items-center gap-1 text-label text-muted-foreground">
                      <Eye className="h-3.5 w-3.5" />
                      {tl('viewCount', { count: channel.viewCount })}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
