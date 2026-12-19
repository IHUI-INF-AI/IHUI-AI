// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import Link from 'next/link'
import { getTranslations } from 'next-intl/server'

interface NavChapter {
  href: string
  num: string
  title: string
}

interface ManualNavProps {
  prev?: NavChapter
  next?: NavChapter
  /** 本章对应的开发专题(/docs/* 深化篇):手册讲「怎么用」,专题讲「怎么接」,页尾给一条直达出口 */
  topic?: { href: string; labelKey: string }
}

function titleKey(ch: NavChapter): string {
  return `manual.${ch.href.split('/').pop()}.title`
}

export async function ManualNav({ prev, next, topic }: ManualNavProps) {
  const t = await getTranslations('docs')
  return (
    <>
      {topic ? (
        <Link
          href={topic.href}
          className="mt-12 flex items-center justify-between gap-3 rounded-lg bg-muted/30 px-4 py-3 text-body transition-colors hover:bg-accent"
        >
          <span>
            <span className="mr-2 text-label text-muted-foreground">{t('common.topicLabel')}</span>
            <span className="font-medium">{t(topic.labelKey)}</span>
          </span>
          <span aria-hidden className="text-label text-muted-foreground">
            →
          </span>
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
            <div className="font-[weight:inherit] text-label font-mono text-muted-foreground">
              ← {t('common.chapterBadge', { num: prev.num })}
            </div>
            <div className="mt-1 text-body font-medium">{t(titleKey(prev))}</div>
          </Link>
        ) : (
          <div className="rounded-lg bg-muted/20 p-3 opacity-50">
            <div className="font-[weight:inherit] text-label font-mono text-muted-foreground">
              ← {t('common.firstChapter')}
            </div>
            <div className="mt-1 text-body">无</div>
          </div>
        )}
        {next ? (
          <Link
            href={next.href}
            className="group rounded-lg border border-line-container bg-card p-3 text-right transition-colors hover:bg-accent"
          >
            <div className="font-[weight:inherit] text-label font-mono text-muted-foreground">
              {t('common.chapterBadge', { num: next.num })} →
            </div>
            <div className="mt-1 text-body font-medium">{t(titleKey(next))}</div>
          </Link>
        ) : (
          <div className="rounded-lg bg-muted/20 p-3 text-right opacity-50">
            <div className="font-[weight:inherit] text-label font-mono text-muted-foreground">
              {t('common.lastChapter')} →
            </div>
            <div className="mt-1 text-body">无</div>
          </div>
        )}
      </nav>
    </>
  )
}

export const chapters = {
  '01': { href: '/docs/manual/getting-started', num: '01', title: '开始使用' },
  '02': { href: '/docs/manual/ai-chat', num: '02', title: 'AI 对话' },
  '03': { href: '/docs/manual/agent', num: '03', title: '使用 Agent' },
  '04': { href: '/docs/manual/knowledge-base', num: '04', title: '知识库' },
  '05': { href: '/docs/manual/billing', num: '05', title: '智汇值与订阅' },
  '06': { href: '/docs/manual/account', num: '06', title: '账户设置' },
  '07': { href: '/docs/manual/faq', num: '07', title: '常见问题' },
  '08': { href: '/docs/manual/developer-access', num: '08', title: '开发者接入' },
} as const

export type ChapterKey = keyof typeof chapters
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
