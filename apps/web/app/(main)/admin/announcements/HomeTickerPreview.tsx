// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Button, Card } from '@ihui/ui-react'
import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useHomeTickerItems } from '@/hooks/use-announcements'
import type { TickerKind } from '@/lib/home-ticker'

interface AdminHighlight {
  id: string
  kind: 'app-update' | 'feature'
  text: string
}

interface AdminHighlightsResponse {
  list: AdminHighlight[]
  overrides: { hidden: string[]; pinned: string[] }
}

type KindBadgeKey =
  | 'kinds.update'
  | 'kinds.appUpdate'
  | 'kinds.activityLive'
  | 'kinds.activitySoon'
  | 'kinds.notice'
  | 'kinds.warning'
  | 'kinds.maintenance'

const KIND_BADGE: Record<TickerKind, KindBadgeKey> = {
  update: 'kinds.update',
  'app-update': 'kinds.appUpdate',
  'activity-live': 'kinds.activityLive',
  'activity-soon': 'kinds.activitySoon',
  notice: 'kinds.notice',
  warning: 'kinds.warning',
  maintenance: 'kinds.maintenance',
}

const KIND_CLASS: Record<TickerKind, string> = {
  update: 'bg-success-tint text-success-text',
  'app-update': 'bg-info-tint text-info-text',
  'activity-live': 'bg-danger-tint text-danger-text',
  'activity-soon': 'bg-warning-tint text-warning-text',
  notice: 'bg-muted text-muted-foreground',
  warning: 'bg-warning-tint text-warning-text',
  maintenance: 'bg-warning-tint text-warning-text',
}

/**
 * 公告管理页顶部的首页「动态」播报预览：展示当前真实播报顺序，
 * 自动动态（应用更新 / 能力上新）可置顶或隐藏，保存后首页 60 秒内自动生效。
 */
export function HomeTickerPreview() {
  const t = useTranslations('admin.announcements.homePreview')
  const tm = useTranslations('marketing.marquee')
  const qc = useQueryClient()
  const live = useHomeTickerItems()
  const [err, setErr] = React.useState<string | null>(null)

  const { data, isLoading } = useQuery<AdminHighlightsResponse>({
    queryKey: ['admin', 'home-highlights'],
    queryFn: () => apiOrThrow<AdminHighlightsResponse>('/api/admin/home-highlights'),
    retry: 1,
  })

  const hidden = data?.overrides.hidden ?? []
  const pinned = data?.overrides.pinned ?? []
  const autoList = data?.list ?? []
  const autoTexts = React.useMemo(() => new Set(autoList.map((i) => i.text)), [autoList])
  const hiddenItems = React.useMemo(
    () => autoList.filter((i) => hidden.includes(i.text)),
    [autoList, hidden],
  )

  const saveMut = useMutation({
    mutationFn: (next: { hidden: string[]; pinned: string[] }) =>
      apiOrThrow('/api/admin/home-highlights/overrides', {
        method: 'PUT',
        body: JSON.stringify(next),
      }),
    onSuccess: () => {
      setErr(null)
      void qc.invalidateQueries({ queryKey: ['home-highlights'] })
      void qc.invalidateQueries({ queryKey: ['admin', 'home-highlights'] })
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e) || t('saveFailed')),
  })

  function toggleHide(text: string) {
    if (saveMut.isPending) return
    const isHidden = hidden.includes(text)
    const nextHidden = isHidden ? hidden.filter((h) => h !== text) : [...hidden, text]
    const nextPinned = isHidden ? pinned : pinned.filter((p) => p !== text)
    saveMut.mutate({ hidden: nextHidden, pinned: nextPinned })
  }

  function togglePin(text: string) {
    if (saveMut.isPending) return
    const isPinned = pinned.includes(text)
    const nextPinned = isPinned ? pinned.filter((p) => p !== text) : [text, ...pinned]
    saveMut.mutate({ hidden: hidden.filter((h) => h !== text), pinned: nextPinned })
  }

  return (
    <Card className="p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-body font-semibold">{t('title')}</h2>
          <p className="font-[weight:inherit] text-label text-muted-foreground">{t('desc')}</p>
        </div>
        <Link
          href="/"
          target="_blank"
          rel="noreferrer"
          className="shrink-0 text-label font-medium text-primary hover:underline"
        >
          {t('openHome')}
        </Link>
      </div>

      {err ? (
        <p className="font-[weight:inherit] mt-2 text-label text-danger-text" role="alert">
          {err}
        </p>
      ) : null}

      {isLoading || !live ? (
        <p className="font-[weight:inherit] mt-3 text-label text-muted-foreground">{t('loading')}</p>
      ) : live.length === 0 ? (
        <p className="font-[weight:inherit] mt-3 text-label text-muted-foreground">{t('empty')}</p>
      ) : (
        <div className="mt-3 flex flex-col gap-1.5">
          {live.map((item) => {
            const isAuto = autoTexts.has(item.text)
            const isPinned = pinned.includes(item.text)
            return (
              <div
                key={item.id}
                className="flex items-center gap-2 rounded-md bg-muted-soft px-2.5 py-1.5"
              >
                <span
                  className={cn(
                    'shrink-0 rounded-xs px-1.5 py-0.5 text-size-caption font-medium',
                    KIND_CLASS[item.kind],
                  )}
                >
                  {tm(KIND_BADGE[item.kind])}
                </span>
                <span className="font-[weight:inherit] min-w-0 flex-1 truncate text-body">{item.text}</span>
                {isAuto ? (
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      size="xs"
                      variant="tertiary"
                      disabled={saveMut.isPending}
                      onClick={() => togglePin(item.text)}
                    >
                      {isPinned ? t('unpin') : t('pin')}
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      disabled={saveMut.isPending}
                      onClick={() => toggleHide(item.text)}
                    >
                      {t('hide')}
                    </Button>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      )}

      {hiddenItems.length > 0 ? (
        <div className="mt-3">
          <p className="text-label font-medium text-muted-foreground">{t('hiddenTitle')}</p>
          <div className="mt-1.5 flex flex-col gap-1">
            {hiddenItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-2 rounded-md bg-muted-soft px-2.5 py-1.5"
              >
                <span className="font-[weight:inherit] min-w-0 flex-1 truncate text-label text-muted-foreground">
                  {item.text}
                </span>
                <Button
                  type="button"
                  size="xs"
                  variant="tertiary"
                  disabled={saveMut.isPending}
                  onClick={() => toggleHide(item.text)}
                >
                  {t('restore')}
                </Button>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
