// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { Search } from 'lucide-react'
import { Button } from '@ihui/ui-react'

const NewsSearchCommandModal = dynamic(
  () => import('./NewsSearchCommandModal').then((m) => m.NewsSearchCommandModal),
  { ssr: false },
)

export function NewsSearchCommand() {
  const t = useTranslations('aiNews')
  const [open, setOpen] = React.useState(false)

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return
      event.preventDefault()
      setOpen((value) => !value)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <>
      <Button
        size="icon-sm"
        variant="bare"
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('newsDeskTools.searchAria')}
        data-tooltip={`${t('newsDeskTools.search')} (Ctrl K)`}
        className="inline-flex shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <Search className="h-3.5 w-3.5" aria-hidden />
      </Button>
      {open ? <NewsSearchCommandModal open={open} onOpenChange={setOpen} /> : null}
    </>
  )
}
