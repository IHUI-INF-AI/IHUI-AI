// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 朋友圈归档查询面板：读取数据库 / 桥本地 JSONL 留存的历史动态，只读。
 * 数据库来源按 50 条一页无限翻页，避免 715 条只能看到最新 50 条。
 */

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useTranslations } from 'next-intl'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import type { WechatMomentArchiveView } from '@ihui/types'
import { formatWechatMonthDayTime } from './format-time'
import { wechatHubApi } from './wechat-hub-api'
import { formatMomentComments, dedupeMomentLikeUsers } from './moment-comment-format'
import MomentLocalMedia from './MomentLocalMedia'
import { ErrorState } from '@/components/common/ErrorState'

const ARCHIVE_PAGE_SIZE = 50

type TFn = (key: string, values?: Record<string, string | number>) => string

const STORAGE_KEYS: Record<WechatMomentArchiveView['storage'], 'storageDatabase' | 'storageBridge' | 'storageNone'> = {
  database: 'storageDatabase',
  bridge: 'storageBridge',
  none: 'storageNone',
}

export default function MomentArchivePanel({ accountId }: { accountId: string }) {
  const t = useTranslations('admin.wechatMomentArchive')
  const tf = useTranslations('admin.wechatMomentFormat') as unknown as TFn
  const archiveQuery = useInfiniteQuery({
    queryKey: ['wechat-hub', 'moments-archive', accountId, 'pages'],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      wechatHubApi.fetchMomentArchive(accountId, {
        limit: ARCHIVE_PAGE_SIZE,
        offset: pageParam,
      }),
    getNextPageParam: (lastPage) => {
      const next = lastPage.offset + lastPage.moments.length
      return next < lastPage.total ? next : undefined
    },
  })

  const pages = archiveQuery.data?.pages ?? []
  const archive = pages[0] ?? null
  const moments = pages.flatMap((page) => page.moments)
  const storageLabel = archive ? t(STORAGE_KEYS[archive.storage] ?? 'storageNone') : null
  const canPage = archive?.storage === 'database'

  return (
    <div className="space-y-2 rounded-xl p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-body font-medium">{t('title')}</p>
          <p className="font-[weight:inherit] text-label text-muted-foreground">
            {t('desc')}
          </p>
        </div>
        {archive ? (
          <span className="font-[weight:inherit] text-label text-muted-foreground">
            {t('sourceSummary', { storage: storageLabel ?? '', shown: moments.length, total: archive.total })}
            {archive.mediaStats
              ? t('mediaStats', { available: archive.mediaStats.available, declared: archive.mediaStats.declared, missing: archive.mediaStats.missing })
              : ''}
          </span>
        ) : null}
      </div>

      {archiveQuery.isLoading ? (
        <div className="font-[weight:inherit] flex items-center gap-2 text-label text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{t('loading')}</span>
        </div>
      ) : null}

      {archiveQuery.isError ? (
        <ErrorState
          message={t('loadFailed')}
          hint={toFriendlyOr(archiveQuery.error, t('unknownError'))}
          onRetry={() => void archiveQuery.refetch()}
          retryLabel={t('retry')}
          dense
        />
      ) : null}

      {archive?.reason ? (
        <Alert variant="warning" title={t('degradedTitle')} description={archive.reason} />
      ) : null}

      {archive && moments.length === 0 && !archiveQuery.isLoading ? (
        <p className="font-[weight:inherit] text-label text-muted-foreground">{t('empty')}</p>
      ) : null}

      {archive && moments.length > 0 ? (
        <div className="max-h-64 space-y-2 overflow-auto pr-1">
          {moments.map((moment) => {
            const commentView = formatMomentComments(moment.commentsData, tf)
            const previewLines = commentView.lines.slice(0, 2)
            const likes = dedupeMomentLikeUsers(moment.likeUsers)
            return (
              <div
                key={moment.id}
                className="font-[weight:inherit] rounded-md bg-muted/40 p-2 text-body"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">
                    {moment.authorName.trim() || t('unnamed')}
                    {moment.authorResolved ? null : (
                      <span className="font-[weight:inherit] ml-1 text-label text-muted-foreground">
                        {t('unmapped')}
                      </span>
                    )}
                  </span>
                  <span className="font-[weight:inherit] shrink-0 text-label text-muted-foreground">
                    {formatWechatMonthDayTime(
                      moment.lastSeenAt || moment.firstSeenAt,
                      t('timeUnknown'),
                    )}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-wrap break-words">
                  {moment.content.trim() || t('noContent')}
                </p>
                <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
                  {t('seenCount', { count: moment.seenCount })}
                  {moment.mediaUrls.length > 0
                    ? t('mediaCount', { count: moment.mediaCount ?? moment.mediaUrls.length })
                    : ''}
                  {moment.mediaAvailableCount !== undefined
                    ? t('mediaLocalRead', { available: moment.mediaAvailableCount, total: moment.mediaCount ?? moment.mediaUrls.length })
                    : ''}
                  {likes.length > 0
                    ? t('likes', { count: likes.length, names: likes.slice(0, 6).join(t('listSep')) }) + (likes.length > 6 ? t('likesMore', { count: likes.length }) : '')
                    : ''}
                  {commentView.total > 0
                    ? t('comments', { count: commentView.total, shown: Math.min(commentView.total, previewLines.length) })
                    : ''}
                </p>
                {commentView.total > 0 ? (
                  <div className="font-[weight:inherit] mt-0.5 space-y-0.5 text-label text-muted-foreground">
                    {previewLines.map((line, index) => (
                      <p key={index} className="whitespace-pre-wrap break-words">
                        {line}
                      </p>
                    ))}
                  </div>
                ) : null}
                {moment.mediaMissingCount && moment.mediaMissingCount > 0 ? (
                  <p className="font-[weight:inherit] mt-1 text-label text-amber-700 dark:text-amber-400">
                    {t('mediaExpired', { count: moment.mediaMissingCount })}
                  </p>
                ) : null}
                {moment.mediaLocalDir ? (
                  <p className="font-[weight:inherit] mt-1 break-all text-label text-muted-foreground">
                    {t('localDir', { dir: moment.mediaLocalDir })}
                  </p>
                ) : null}
                {moment.mediaLocalDir ? (
                  <MomentLocalMedia
                    accountId={accountId}
                    momentId={moment.momentKey ?? moment.id}
                  />
                ) : null}
              </div>
            )
          })}
        </div>
      ) : null}

      {canPage && archiveQuery.hasNextPage ? (
        <div className="flex items-center justify-between gap-2">
          <span className="font-[weight:inherit] text-label text-muted-foreground">
            {t('pageHint', { size: ARCHIVE_PAGE_SIZE })}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={archiveQuery.isFetchingNextPage}
            onClick={() => void archiveQuery.fetchNextPage()}
          >
            {archiveQuery.isFetchingNextPage ? t('loadingMore') : t('loadMore')}
          </Button>
        </div>
      ) : null}
      {canPage && !archiveQuery.hasNextPage && moments.length > 0 ? (
        <p className="font-[weight:inherit] text-label text-muted-foreground">
          {t('allShown', { total: archive?.total ?? moments.length })}
        </p>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠