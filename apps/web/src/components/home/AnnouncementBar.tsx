// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Megaphone } from 'lucide-react'
import {
  Button,
  CloseButton,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@ihui/ui-react'
import { useEducationAnnouncements } from '@/hooks/use-education-announcements'
import {
  educationAnnouncementSignature,
  type EducationAnnouncementKind,
} from '@/lib/education-announcements'

/** 关闭态按当前内容签名记忆：教育内容更新（新公告/新课程/新测验）后公告栏会自动重新出现 */
const STORAGE_KEY = 'home-education-announcement-dismissed'
const ROTATE_INTERVAL_MS = 5000

interface DisplayItem {
  id: string
  kind?: EducationAnnouncementKind
  text: string
  href?: string
  content?: string | null
}

export function AnnouncementBar() {
  const t = useTranslations('home.announcement')
  const tm = useTranslations('home.modules')
  const ta = useTranslations('announcement')
  const feed = useEducationAnnouncements()

  const items = React.useMemo<DisplayItem[]>(() => {
    if (!feed) return []
    if (feed.length === 0) {
      return [{ id: 'welcome', text: t('welcomeMessage') }]
    }
    return feed
  }, [feed, t])

  const signature = React.useMemo(
    () =>
      items.length === 0
        ? ''
        : educationAnnouncementSignature(
            items.map((item) => ({ ...item, kind: item.kind ?? 'notice' })),
          ),
    [items],
  )

  const [hydrated, setHydrated] = React.useState(false)
  const [dismissedSignature, setDismissedSignature] = React.useState<string | null>(null)
  const [index, setIndex] = React.useState(0)
  const [paused, setPaused] = React.useState(false)
  const [openNotice, setOpenNotice] = React.useState<DisplayItem | null>(null)

  React.useEffect(() => {
    try {
      setDismissedSignature(localStorage.getItem(STORAGE_KEY))
    } catch {
      // localStorage 不可用
    }
    setHydrated(true)
  }, [])

  React.useEffect(() => {
    setIndex(0)
    setOpenNotice(null)
  }, [signature])

  const visible = hydrated && signature !== '' && signature !== dismissedSignature
  const safeIndex = items.length > 0 ? Math.min(index, items.length - 1) : 0
  const current = items[safeIndex]

  React.useEffect(() => {
    if (!visible || paused || items.length <= 1) return
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length)
    }, ROTATE_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [visible, paused, items.length, signature])

  const handleClose = () => {
    setDismissedSignature(signature)
    try {
      localStorage.setItem(STORAGE_KEY, signature)
    } catch {
      // localStorage 不可用
    }
  }

  const kindLabel = (kind: EducationAnnouncementKind): string => {
    switch (kind) {
      case 'course':
        return tm('courses')
      case 'live':
        return tm('live')
      case 'exam':
        return tm('exam')
      default:
        return ta('title')
    }
  }

  if (!visible || !current) return null

  const noticeItem = current.kind === 'notice' && current.content ? current : null

  return (
    <>
      <div
        role="region"
        aria-label={ta('title')}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        className="flex w-full items-center gap-2.5 rounded-lg bg-primary/5 px-3 py-2 min-[640px]:w-[380px]"
      >
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {current.kind && (
            <span className="shrink-0 text-label font-medium text-primary">
              {kindLabel(current.kind)}
            </span>
          )}
          {noticeItem ? (
            <Button
              variant="bare"
              size="auto"
              type="button"
              data-tooltip={noticeItem.text}
              onClick={() => setOpenNotice(noticeItem)}
              className="min-w-0 flex-1 truncate text-left text-body-sm text-foreground/80 transition-colors hover:text-primary"
            >
              {noticeItem.text}
            </Button>
          ) : current.href ? (
            <Link
              href={current.href}
              data-tooltip={current.text}
              className="min-w-0 flex-1 truncate text-body-sm text-foreground/80 transition-colors hover:text-primary"
            >
              {current.text}
            </Link>
          ) : (
            <span
              data-tooltip={current.text}
              className="min-w-0 flex-1 truncate text-body-sm text-foreground/80"
            >
              {current.text}
            </span>
          )}
        </div>
        {items.length > 1 && (
          <span
            className="shrink-0 text-label tabular-nums text-muted-foreground/60"
            aria-hidden="true"
          >
            {safeIndex + 1}/{items.length}
          </span>
        )}
        <CloseButton
          aria-label={t('close')}
          onClick={handleClose}
          className="shrink-0 hover:bg-primary/10 hover:text-primary"
        />
      </div>
      <Dialog
        open={!!openNotice}
        onOpenChange={(open) => {
          if (!open) setOpenNotice(null)
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{openNotice?.text}</DialogTitle>
          </DialogHeader>
          {openNotice?.content && (
            <div className="max-h-[60vh] overflow-y-auto whitespace-pre-wrap text-body-sm leading-6 text-foreground/80">
              {openNotice.content}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
