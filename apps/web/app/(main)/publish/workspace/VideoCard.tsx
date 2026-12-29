// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 单条抖音作品卡 — 封面/标题/互动数 + 展开官方文本。
 * 官方文本按需拉取(video.text 一次一条),不在列表阶段批量打接口。
 */
import { ExternalLink } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { FileText, Copy, BookMarked } from 'lucide-react'
import { Button, Loading } from '@ihui/ui-react'

import { apiOrThrow } from '@/lib/api'
import { copyTextToClipboard } from '@/lib/clipboard'
import { useToast } from '@/hooks/use-toast'
import { formatCount, formatDate, type DouyinVideo, type TranscriptState } from './types'

interface VideoCardProps {
  video: DouyinVideo
  transcript?: TranscriptState
  onLoadTranscript: (itemId: string) => void
}

/** 从作品描述提取话题，带入新建页时能保留原帖标签；最多 10 个，去重。 */
function extractHashtags(desc: string): string[] {
  const tags = Array.from(desc.matchAll(/#([^\s#]+)/g))
    .map((match) => (match[1] ?? '').replace(/[，。！？、,.!?;；:：]+$/g, '').trim())
    .filter(Boolean)
  return Array.from(new Set(tags)).slice(0, 10)
}

export function VideoCard({ video, transcript, onLoadTranscript }: VideoCardProps) {
  const t = useTranslations('publish.workspace')
  const toast = useToast()
  const expanded = Boolean(transcript)
  const [saving, setSaving] = React.useState(false)
  const [saved, setSaved] = React.useState(false)
  const [coverFailed, setCoverFailed] = React.useState(false)
  const draftTitle = video.title || video.desc.split('\n')[0] || ''
  const draftTags = extractHashtags(video.desc)
  const draftHref = transcript?.text
    ? `/publish/new?prefillTitle=${encodeURIComponent(draftTitle)}&prefillText=${encodeURIComponent(
        transcript.text.slice(0, 4000),
      )}${draftTags.length > 0 ? `&prefillTags=${encodeURIComponent(draftTags.join(','))}` : ''}`
    : null

  const copy = async (): Promise<void> => {
    const text = transcript?.text ?? ''
    if (!text) return
    const ok = await copyTextToClipboard(text)
    if (ok) toast.success(t('copied'))
    else toast.error(t('errLoad'))
  }

  const saveToKnowledge = async (): Promise<void> => {
    const text = transcript?.text ?? ''
    if (!text || saving || saved) return
    setSaving(true)
    try {
      await apiOrThrow<{ chunkCount: number }>('/api/knowledge/ingest', {
        method: 'POST',
        body: JSON.stringify({
          title: `抖音逐字稿 · ${draftTitle || video.itemId}`,
          text,
          collectionName: 'douyin-workspace',
        }),
        headers: { 'Content-Type': 'application/json' },
        timeoutMs: 60_000,
      })
      setSaved(true)
      toast.success(t('savedToKnowledge'))
    } catch (err) {
      toast.error(toUserFriendlyMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="rounded-lg bg-card p-3 shadow-elevation-sm">
      <div className="flex gap-3">
        {video.coverUrl && !coverFailed ? (
          // eslint-disable-next-line @next/next/no-img-element -- 抖音 CDN 封面为动态域名,不经 next/image 优化
          <img
            src={video.coverUrl}
            alt=""
            className="h-24 w-16 shrink-0 rounded-md object-cover"
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setCoverFailed(true)}
          />
        ) : (
          <div className="h-24 w-16 shrink-0 rounded-md bg-muted" />
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <p className="line-clamp-2 text-body font-medium">{video.title || '—'}</p>
          <p className="text-label text-muted-foreground">
            {formatDate(video.createTimeMs)}
            {video.author ? ` · ${video.author}` : ''}
          </p>
          <div className="flex flex-wrap gap-3 text-label text-muted-foreground">
            <span>
              {t('statDigg')} {formatCount(video.digg)}
            </span>
            <span>
              {t('statComment')} {formatCount(video.comment)}
            </span>
            <span>
              {t('statShare')} {formatCount(video.share)}
            </span>
            <span>
              {t('statCollect')} {formatCount(video.collect)}
            </span>
          </div>
          <div className="flex items-center gap-3 pt-1">
            <Button
              variant="bare"
              size="auto"
              type="button"
              className="inline-flex items-center gap-1 text-label text-primary hover:underline"
              onClick={() => onLoadTranscript(video.itemId)}
              disabled={transcript?.loading}
            >
              <FileText className="h-3.5 w-3.5" />
              {t('transcriptTitle')}
            </Button>
            {video.shareUrl && (
              <a
                href={video.shareUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-label text-muted-foreground hover:text-foreground"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Douyin
              </a>
            )}
          </div>
        </div>
      </div>

      {expanded && (
        <div className="mt-3 rounded-md bg-muted/40 p-3">
          {transcript?.loading ? (
            <p className="flex items-center gap-2 text-label text-muted-foreground">
              <Loading iconOnly size="md" className="h-3.5 w-3.5" />
              {t('transcriptLoading')}
            </p>
          ) : transcript?.empty ? (
            <p className="text-label text-muted-foreground">{t('emptyTranscript')}</p>
          ) : (
            <>
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-label font-medium">{t('transcriptTitle')}</span>
                <div className="flex items-center gap-3">
                  <Button
                    variant="bare"
                    size="auto"
                    type="button"
                    className="inline-flex items-center gap-1 text-label text-primary hover:underline"
                    onClick={() => void copy()}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {t('copy')}
                  </Button>
                  <Button
                    variant="bare"
                    size="auto"
                    type="button"
                    className="inline-flex items-center gap-1 text-label text-primary hover:underline disabled:opacity-50"
                    onClick={() => void saveToKnowledge()}
                    disabled={saving || saved}
                  >
                    {saving ? (
                      <Loading iconOnly size="md" className="h-3.5 w-3.5" />
                    ) : (
                      <BookMarked className="h-3.5 w-3.5" />
                    )}
                    {saved ? t('savedToKnowledge') : t('saveToKnowledge')}
                  </Button>
                  {draftHref && (
                    <Link
                      href={draftHref}
                      className="inline-flex items-center gap-1 text-label text-primary hover:underline"
                    >
                      {t('useAsDraft')}
                    </Link>
                  )}
                </div>
              </div>
              <p className="whitespace-pre-wrap text-body leading-relaxed">{transcript?.text}</p>
            </>
          )}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
