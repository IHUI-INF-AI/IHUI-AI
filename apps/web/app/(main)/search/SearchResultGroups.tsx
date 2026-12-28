// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { escapeRegExp } from '@ihui/shared/utils/escape-regexp'
import * as React from 'react'
import Link from 'next/link'
import { useTranslations, useLocale } from 'next-intl'
import { Search, User, FolderOpen, FileText } from 'lucide-react'
import { Loading, Card, CardHeader, CardTitle, CardContent, CardDescription } from '@ihui/ui-react'
import { AiAssistButton, AiDiagnosisCard } from '@/components/ai/ai-assist'
import { formatSize } from './helpers'
import type { UserResult, ProjectResult, FileResult, TabKey } from './types'
import { createDateFormatter } from '@/lib/date-format'

type IconType = React.ComponentType<{ className?: string }>

function Highlight({ text, keyword }: { text: string; keyword: string }) {
  const kw = keyword.trim()
  if (!kw) return <>{text}</>
  const parts = text.split(new RegExp(`(${escapeRegExp(kw)})`, 'gi'))
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === kw.toLowerCase() ? (
          <mark key={`part-${i}`} className="rounded bg-primary/20 px-0.5 text-inherit">
            {part}
          </mark>
        ) : (
          <React.Fragment key={`part-${i}`}>{part}</React.Fragment>
        ),
      )}
    </>
  )
}

function EmptyState({
  icon: Icon,
  text,
  action,
}: {
  icon: IconType
  text: string
  action?: React.ReactNode
}) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center justify-center gap-2 py-8 text-center text-muted-foreground">
      <Icon className="h-8 w-8 opacity-40" />
      <p className="text-body">{text}</p>
      {action}
    </div>
  )
}

function ResultGroup({
  icon: Icon,
  title,
  count,
  children,
}: {
  icon: IconType
  title: string
  count: number
  children: React.ReactNode
}) {
  return (
    <section className="space-y-2">
      <h2 className="flex min-w-0 items-center gap-2 section-title-sm">
        <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="truncate whitespace-nowrap">{title}</span>
        <span className="shrink-0 whitespace-nowrap tabular-nums text-muted-foreground">
          ({count})
        </span>
      </h2>
      {children}
    </section>
  )
}

interface Props {
  q: string
  tab: TabKey
  isLoading: boolean
  error: unknown
  users: UserResult[]
  projects: ProjectResult[]
  files: FileResult[]
  /** 页面顶部已有「功能直达」结果时，零内容结果不再误报成整页「未找到匹配结果」。 */
  hasFunctionResults?: boolean
}

export function SearchResultGroups({
  q,
  tab,
  isLoading,
  error,
  users,
  projects,
  files,
  hasFunctionResults = false,
}: Props) {
  const t = useTranslations('search')
  const locale = useLocale()
  const dateFmt = createDateFormatter(locale, 'monthDayTime')
  const total = users.length + projects.length + files.length
  const showGroup = (key: TabKey) => tab === 'all' || tab === key

  if (!q.trim()) return <EmptyState icon={Search} text={t('emptyKeyword')} />
  if (isLoading)
    return (
      <div className="whitespace-nowrap py-10 text-center text-muted-foreground">
        <Loading iconOnly size="md" className="mr-2 inline h-4 w-4" />
        {t('loading')}
      </div>
    )
  // O37/O38:搜索失败给页内 AI 诊断(原因+下一步);零结果空态给「交给 AI」接力
  if (error)
    return (
      <div className="space-y-4">
        <div className="py-10 text-center text-destructive">{toUserFriendlyMessage(error)}</div>
        <AiDiagnosisCard
          className="mx-auto max-w-md"
          ctx={{ channel: 'search', errorText: toUserFriendlyMessage(error) }}
        />
      </div>
    )
  if (total === 0)
    return (
      <EmptyState
        icon={Search}
        text={hasFunctionResults ? t('contentEmpty') : t('emptyResult')}
        action={<AiAssistButton ctx={{ channel: 'search', errorCode: 'empty' }} />}
      />
    )

  return (
    <div
      key={tab}
      className="space-y-6 animate-in fade-in-0 duration-(--duration-unified) ease-unified"
    >
      {showGroup('user') && users.length > 0 && (
        <ResultGroup icon={User} title={t('tabs.users')} count={users.length}>
          <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
            {users.map((u) => (
              <Link key={u.id} href={`/user/${u.id}`} className="group block">
                <Card className="transition-colors hover:bg-accent">
                  <CardHeader className="flex-row items-center gap-3 space-y-0 p-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <User className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <CardTitle className="truncate text-body">
                        <Highlight text={u.nickname} keyword={q} />
                      </CardTitle>
                      {u.bio && (
                        <CardDescription className="line-clamp-2 text-label">
                          <Highlight text={u.bio} keyword={q} />
                        </CardDescription>
                      )}
                    </div>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        </ResultGroup>
      )}

      {showGroup('project') && projects.length > 0 && (
        <ResultGroup icon={FolderOpen} title={t('tabs.projects')} count={projects.length}>
          <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
            {projects.map((p) => (
              <Link key={p.id} href={`/workspace/${p.id}`} className="group block">
                <Card className="transition-colors hover:bg-accent">
                  <CardHeader className="p-3">
                    <CardTitle className="text-body">
                      <Highlight text={p.name} keyword={q} />
                    </CardTitle>
                    <CardDescription className="text-label">
                      <Highlight text={p.description} keyword={q} />
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="min-[640px]:p-3 p-3 pt-0 text-label text-muted-foreground">
                    {t('fileCount', { count: p.fileCount })} ·{' '}
                    {dateFmt.format(new Date(p.updatedAt))}
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </ResultGroup>
      )}

      {showGroup('file') && files.length > 0 && (
        <ResultGroup icon={FileText} title={t('tabs.files')} count={files.length}>
          <ul className="space-y-2 rounded-lg p-2">
            {files.map((f) => (
              <li
                key={f.id}
                className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/30"
              >
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-body font-medium">
                    <Highlight text={f.name} keyword={q} />
                  </p>
                  <p className="text-label text-muted-foreground">
                    {formatSize(f.size)} · {dateFmt.format(new Date(f.createdAt))}
                  </p>
                </div>
                <Link
                  href={`/workspace/${f.projectId}?file=${f.id}`}
                  className="shrink-0 text-label text-primary hover:underline"
                >
                  {t('open')}
                </Link>
              </li>
            ))}
          </ul>
        </ResultGroup>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
