// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { Bell } from 'lucide-react'
import { Button } from '@ihui/ui-react'

const NewsAlertCenterModal = dynamic(
  () => import('./NewsAlertCenterModal').then((m) => m.NewsAlertCenterModal),
  { ssr: false },
)

export function NewsAlertCenter() {
  const tAiNews = useTranslations('aiNews')
  const [open, setOpen] = React.useState(false)

  return (
    <>
      <Button
        size="icon-sm"
        variant="bare"
        type="button"
        onClick={() => setOpen(true)}
        aria-label={tAiNews('newsDeskTools.alertAria')}
        data-tooltip={tAiNews('newsDeskTools.alert')}
        className="inline-flex shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <Bell className="h-3.5 w-3.5" aria-hidden />
      </Button>
      {open ? <NewsAlertCenterModal open={open} onOpenChange={setOpen} /> : null}
    </>
  )
}
