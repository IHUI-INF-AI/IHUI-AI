// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { Sparkles } from 'lucide-react'
import { ArrowUpRight, Flame } from '@/components/icons/lucide-safe'
import { newsTopicLabel, type NewsArticleDetail } from '@ihui/shared/news'

export function ArticleInsightPanel({ article }: { article: NewsArticleDetail }) {
  const hasIntel =
    article.aiScore !== null ||
    Boolean(article.recommendReason) ||
    Boolean(article.sourceUrl) ||
    article.topicTags.length > 0 ||
    article.isSelected
  if (!hasIntel) return null

  return (
    <section className="mb-4 rounded-xl bg-muted/40 p-3.5">
      <div className="flex flex-wrap items-center gap-2 text-caption">
        {article.aiScore !== null && (
          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
            AI 评分 {article.aiScore}
            <span className="font-normal opacity-70">/ 100</span>
          </span>
        )}
        {article.isSelected && (
          <span className="inline-flex items-center gap-1 rounded-md bg-indigo-500/10 px-2 py-0.5 font-medium text-indigo-700 dark:text-indigo-300">
            <Sparkles className="h-3 w-3" />
            精选
          </span>
        )}
        {article.topicTags.map((slug) => (
          <span key={slug} className="rounded-md bg-card px-2 py-0.5 text-muted-foreground">
            #{newsTopicLabel(slug)}
          </span>
        ))}
        {article.sourceUrl && (
          <a
            href={article.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto inline-flex items-center gap-1 rounded-md bg-card px-2.5 py-1 font-medium text-foreground transition-colors hover:text-primary"
          >
            查看原文
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
      {article.recommendReason && (
        <div className="mt-3 flex items-start gap-2 text-body-sm leading-relaxed text-foreground/85">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <p>
            <span className="font-semibold text-foreground">推荐理由：</span>
            {article.recommendReason}
          </p>
        </div>
      )}
      {article.storyPublicId && (
        <Link
          href={`/news/story/${encodeURIComponent(article.storyPublicId)}`}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-orange-500/10 px-2.5 py-1.5 text-caption font-medium text-orange-700 transition-colors hover:bg-orange-500/15 dark:text-orange-300"
        >
          <Flame className="h-3.5 w-3.5" aria-hidden />
          查看该事件的完整脉络与多源报道
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      )}
      {article.originalTitle && article.originalTitle !== article.title && (
        <p className="mt-2 text-caption text-muted-foreground">原始标题：{article.originalTitle}</p>
      )}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
