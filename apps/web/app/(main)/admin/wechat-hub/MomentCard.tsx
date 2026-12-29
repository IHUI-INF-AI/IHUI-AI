// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 朋友圈发布卡：文本 + 最多 9 张图片 URL，仅 bridge 后端；含遍历结果语义展示与归档查询面板。
 */

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Loading,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Textarea,
} from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import type { WechatActionResult, WechatMomentFetchResult } from '@ihui/types'
import { formatWechatMonthDayTime } from './format-time'
import { wechatHubApi } from './wechat-hub-api'
import {
  describeMomentFetchStatus,
  formatMomentExtra,
  formatMomentFields,
  formatMomentMediaStats,
} from './moment-status'
import { formatMomentComments, formatMomentBody } from './moment-comment-format'
import MomentArchivePanel from './MomentArchivePanel'
import MomentLocalMedia from './MomentLocalMedia'
import { AiAlert } from '@/components/ai/ai-assist'

type TFn = (key: string, values?: Record<string, string | number>) => string

export default function MomentCard({
  accountId,
  readOnly = false,
}: {
  accountId: string
  readOnly?: boolean
}) {
  const t = useTranslations('admin.wechatMomentCard')
  const tf = useTranslations('admin.wechatMomentFormat') as unknown as TFn
  const momentTime = (value: number | null): string => {
    if (!value) return t('timeUnknown')
    const ms = value < 1_000_000_000_000 ? value * 1000 : value
    return formatWechatMonthDayTime(ms, t('timeUnknown'))
  }
  const queryClient = useQueryClient()
  const [text, setText] = React.useState('')
  const [media, setMedia] = React.useState('')
  const [result, setResult] = React.useState<WechatActionResult | null>(null)
  const [fetchResult, setFetchResult] = React.useState<WechatMomentFetchResult | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [fetchError, setFetchError] = React.useState<string | null>(null)
  const [fetchPages, setFetchPages] = React.useState('10')
  const [expandedMomentIds, setExpandedMomentIds] = React.useState<Record<string, boolean>>({})

  const toggleMomentBody = (momentId: string) =>
    setExpandedMomentIds((prev) => ({ ...prev, [momentId]: !prev[momentId] }))

  const mutation = useMutation({
    mutationFn: () =>
      wechatHubApi.publishMoment(accountId, {
        text: text.trim(),
        mediaUrls: media
          .split(/[\s,，]+/)
          .map((item) => item.trim())
          .filter(Boolean),
      }),
    onSuccess: (data) => {
      setError(null)
      setResult(data)
    },
    onError: (e) => {
      setResult(null)
      setError(toFriendlyOr(e, t('publishFailed')))
    },
  })

  const fetchMutation = useMutation({
    mutationFn: () => {
      const maxPages = Math.min(Math.max(Number(fetchPages) || 3, 1), 30)
      return wechatHubApi.fetchMoments(accountId, { maxPages })
    },
    onSuccess: (data) => {
      setFetchError(null)
      setFetchResult(data)
      // 抓取成功后归档表已 upsert；让归档面板立即重读，而不是继续显示旧缓存。
      void queryClient.invalidateQueries({
        queryKey: ['wechat-hub', 'moments-archive', accountId],
      })
    },
    onError: (e) => {
      setFetchResult(null)
      setFetchError(toFriendlyOr(e, t('fetchFailed')))
    },
  })

  const fetchStatus = fetchResult
    ? describeMomentFetchStatus(
        {
          stopReason: fetchResult.stopReason,
          limitReached: fetchResult.limitReached,
          occludedBy: fetchResult.occludedBy,
          fetched: fetchResult.fetched,
        },
        tf,
      )
    : null
  const mediaStats = fetchResult ? formatMomentMediaStats(fetchResult, tf) : null

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-body">{t('title')}</CardTitle>
        <CardDescription>{readOnly ? t('descReadOnly') : t('descBridge')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {readOnly ? null : (
          <>
            <div className="space-y-1">
              <Label htmlFor="wechat-moment-text">{t('body')}</Label>
              <Textarea
                id="wechat-moment-text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={4}
                className="font-[weight:inherit] w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body outline-none focus:border-line-focus"
                placeholder={t('bodyPlaceholder')}
              />
              <p className="font-[weight:inherit] text-label text-muted-foreground">
                {text.length} / 5000
              </p>
            </div>
            <div className="space-y-1">
              <Label htmlFor="wechat-moment-media">{t('mediaLabel')}</Label>
              <Input
                id="wechat-moment-media"
                value={media}
                onChange={(e) => setMedia(e.target.value)}
                placeholder="https://…"
              />
            </div>
          </>
        )}
        <div className="space-y-2 rounded-md p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-body font-medium">{t('fetchTitle')}</p>
              <p className="font-[weight:inherit] text-label text-muted-foreground">
                {t('fetchDesc')}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <Label
                  htmlFor="wechat-moment-pages"
                  className="font-[weight:inherit] text-label text-muted-foreground"
                >
                  {t('pages')}
                </Label>
                <Input
                  id="wechat-moment-pages"
                  type="number"
                  min={1}
                  max={30}
                  value={fetchPages}
                  onChange={(e) => setFetchPages(e.target.value)}
                  className="font-[weight:inherit] h-7 w-16 px-2 text-label"
                />
              </div>
            </div>
            <Button
              variant="secondary"
              onClick={() => {
                setFetchResult(null)
                setFetchError(null)
                fetchMutation.mutate()
              }}
              disabled={fetchMutation.isPending}
            >
              {fetchMutation.isPending ? (
                <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
              ) : null}
              <span>{t('fetchBtn')}</span>
            </Button>
          </div>
          {fetchError ? (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.admin.wechat-hub.error' }}
              variant="danger"
              title={t('fetchErrorTitle')}
              description={fetchError}
            />
          ) : null}
          {fetchResult && fetchStatus ? (
            <Alert
              variant={fetchStatus.tone}
              title={fetchStatus.title}
              description={
                <>
                  {fetchStatus.description}
                  {fetchResult.archive
                    ? t('archiveCount', { count: fetchResult.archive.total })
                    : ''}
                </>
              }
            />
          ) : null}
          {fetchResult && fetchResult.fields ? (
            <p className="font-[weight:inherit] text-label text-muted-foreground">
              {formatMomentFields(fetchResult.fields, tf)}
            </p>
          ) : null}
          {mediaStats ? (
            <p className="font-[weight:inherit] text-label text-muted-foreground">{mediaStats}</p>
          ) : null}
          {fetchResult && fetchResult.moments.length > 0 ? (
            <div className="max-h-64 space-y-2 overflow-auto pr-1">
              {fetchResult.moments.map((moment) => {
                const extra = formatMomentExtra(moment, tf)
                const commentView = formatMomentComments(moment.commentsData, tf)
                const body = formatMomentBody(moment.content)
                const expanded = Boolean(expandedMomentIds[moment.id])
                const bodyText = body.collapsed && !expanded ? body.text : moment.content
                return (
                  <div
                    key={moment.id}
                    className="font-[weight:inherit] rounded-md bg-muted/40 p-2 text-body"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{moment.authorName}</span>
                      <span className="font-[weight:inherit] text-label text-muted-foreground">
                        {momentTime(moment.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap break-words">{bodyText}</p>
                    {body.collapsed ? (
                      <Button
                        variant="bare"
                        size="auto"
                        type="button"
                        onClick={() => toggleMomentBody(moment.id)}
                        className="font-[weight:inherit] mt-0.5 text-label text-muted-foreground underline-offset-2 hover:underline"
                      >
                        {expanded ? t('collapse') : t('expand')}
                      </Button>
                    ) : null}
                    {moment.mediaUrls.length > 0 ? (
                      <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
                        {t('mediaCount', { count: moment.mediaUrls.length })}
                        {moment.imageCount ? t('imageCount', { count: moment.imageCount }) : ''}
                        {moment.videoCount ? t('videoCount', { count: moment.videoCount }) : ''}
                      </p>
                    ) : null}
                    {moment.mediaLocalDir ? (
                      <p className="font-[weight:inherit] mt-1 break-all text-label text-muted-foreground">
                        {t('localMedia', { dir: moment.mediaLocalDir })}
                      </p>
                    ) : null}
                    {moment.mediaLocalDir ? (
                      <MomentLocalMedia accountId={accountId} momentId={moment.id} />
                    ) : null}
                    {moment.mediaDownloadError ? (
                      <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
                        {t('downloadError', { error: moment.mediaDownloadError })}
                      </p>
                    ) : null}
                    {moment.likeUsers && moment.likeUsers.length > 0 ? (
                      <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
                        {t('likes', { names: moment.likeUsers.slice(0, 6).join('、') })}
                        {moment.likeUsers.length > 6
                          ? t('likesMore', { count: moment.likeUsers.length })
                          : ''}
                      </p>
                    ) : null}
                    {commentView.total > 0 ? (
                      <div className="font-[weight:inherit] mt-1 space-y-0.5 text-label text-muted-foreground">
                        {commentView.lines.map((line, index) => (
                          <p key={index} className="whitespace-pre-wrap break-words">
                            {index === 0 ? t('comments') : ''}
                            {line}
                          </p>
                        ))}
                        {commentView.total > commentView.lines.length ? (
                          <p className="whitespace-pre-wrap">
                            {t('commentsMore', { count: commentView.total })}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                    {extra ? (
                      <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
                        {extra}
                      </p>
                    ) : null}
                  </div>
                )
              })}
            </div>
          ) : null}
        </div>
        <MomentArchivePanel accountId={accountId} />
        {readOnly ? null : (
          <>
            {result ? (
              <Alert
                variant={
                  result.ok ? 'success' : result.status === 'unsupported' ? 'warning' : 'danger'
                }
                title={
                  result.ok
                    ? t('accepted')
                    : result.status === 'unsupported'
                      ? t('unsupported')
                      : t('publishFailedTitle')
                }
                description={result.reason ?? (result.ok ? t('acceptedDesc') : t('noReason'))}
              />
            ) : null}
            {error ? (
              <AiAlert
                ctx={{ channel: 'list', errorCode: 'page.admin.wechat-hub.error' }}
                variant="danger"
                title={t('requestFailed')}
                description={error}
              />
            ) : null}
            <Button
              onClick={() => {
                setResult(null)
                setError(null)
                mutation.mutate()
              }}
              disabled={mutation.isPending || text.trim().length === 0}
            >
              {mutation.isPending ? <Loading iconOnly size="md" className="mr-2 h-4 w-4" /> : null}
              <span>{t('publish')}</span>
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
