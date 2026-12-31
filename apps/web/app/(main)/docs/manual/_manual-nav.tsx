// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { MANUAL_CHAPTERS, manualTitleKey, type ManualChapter } from './_manual-chapters'

interface ManualNavProps {
  prev?: ManualChapter
  next?: ManualChapter
  /** 本章对应的开发专题(/docs/* 深化篇):手册讲「怎么用」,专题讲「怎么接」,页尾给一条直达出口 */
  topic?: { href: string; labelKey: string }
}

export async function ManualNav({ prev, next, topic }: ManualNavProps) {
  const t = await getTranslations('docs')
  return (
    <>
      {topic ? (
        <Link
          href={topic.href}
          className="mt-12 flex items-center justify-between gap-3 rounded-lg bg-muted-soft px-4 py-3 text-body transition-colors hover:bg-accent"
        >
          <span>
            <span className="mr-2 text-label text-muted-foreground">{t('common.topicLabel')}</span>
            <span className="font-medium">{t(topic.labelKey)}</span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      ) : null}
      <nav
        className={`${topic ? 'mt-3' : 'mt-12'} grid grid-cols-1 gap-3 min-[768px]:grid-cols-2`}
      >
        {prev ? (
          <Link
            href={prev.href}
            className="group rounded-lg border border-line-container bg-card p-3 transition-colors hover:bg-accent"
          >
            <div className="flex items-center gap-1 font-[weight:inherit] text-label font-mono text-muted-foreground">
              <ChevronLeft className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>{t('common.chapterBadge', { num: prev.num })}</span>
            </div>
            <div className="mt-1 text-body font-medium">{t(manualTitleKey(prev))}</div>
          </Link>
        ) : (
          <div className="rounded-lg bg-muted-soft p-3 opacity-50">
            <div className="flex items-center gap-1 font-[weight:inherit] text-label font-mono text-muted-foreground">
              <ChevronLeft className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>{t('common.firstChapter')}</span>
            </div>
            <div className="mt-1 text-body">无</div>
          </div>
        )}
        {next ? (
          <Link
            href={next.href}
            className="group rounded-lg border border-line-container bg-card p-3 text-right transition-colors hover:bg-accent"
          >
            <div className="flex items-center justify-end gap-1 font-[weight:inherit] text-label font-mono text-muted-foreground">
              <span>{t('common.chapterBadge', { num: next.num })}</span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
            </div>
            <div className="mt-1 text-body font-medium">{t(manualTitleKey(next))}</div>
          </Link>
        ) : (
          <div className="rounded-lg bg-muted-soft p-3 text-right opacity-50">
            <div className="flex items-center justify-end gap-1 font-[weight:inherit] text-label font-mono text-muted-foreground">
              <span>{t('common.lastChapter')}</span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
            </div>
            <div className="mt-1 text-body">无</div>
          </div>
        )}
      </nav>
    </>
  )
}

export const chapters: Record<string, ManualChapter> = Object.fromEntries(
  MANUAL_CHAPTERS.map((ch) => [ch.num, ch]),
)


// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
