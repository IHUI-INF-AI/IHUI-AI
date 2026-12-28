// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { ArrowLeft, Calendar, Clock, Tag, BookOpen } from 'lucide-react'
import { useTranslations, useLocale } from 'next-intl'

import { Badge, Card, CardContent } from '@ihui/ui-react'
import type { BlogPost, BlogPostMeta } from '@/lib/blog'
import { createDateFormatter } from '@/lib/date-format'

/** 博客正文 Markdown 栈按需加载,文章壳与标题信息先行渲染。 */
const BlogPostContent = dynamic(() => import('./BlogPostContent').then((m) => m.BlogPostContent), {
  loading: () => null,
})

/**
 * 博客详情 UI（客户端组件，2026-12-11 立）。
 * 与 BlogList 同理：服务端 getTranslations 恒中文，UI 文案交给客户端 locale；
 * 文章标题/描述/tags/正文/相关文章标题摘要属内容数据，不翻译。
 */
export function BlogPostDetail({ post, related }: { post: BlogPost; related: BlogPostMeta[] }) {
  const t = useTranslations('blog')
  const locale = useLocale()
  const dateFmt = createDateFormatter(locale, 'longDate')

  return (
    <>
      <Link
        href="/news/blog"
        className="font-[weight:inherit] inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToList')}
      </Link>

      <header className="space-y-4 pb-8">
        <div className="font-[weight:inherit] flex flex-wrap items-center gap-2 text-body text-muted-foreground">
          <Badge variant="outline" className="whitespace-nowrap font-normal">
            {post.category || t('uncategorized')}
          </Badge>
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            <time dateTime={post.date}>{dateFmt.format(new Date(post.date))}</time>
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {t('readMinutes', { count: post.readMinutes })}
          </span>
        </div>

        <h1 className="text-display min-[768px]:text-3xl min-[1024px]:text-4xl font-bold leading-tight tracking-tight">
          {post.title}
        </h1>

        {post.description && <p className="text-lg text-muted-foreground">{post.description}</p>}

        {post.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Tag className="h-4 w-4 text-muted-foreground" />
            {post.tags.map((tag) => (
              <Badge key={tag} variant="secondary" className="font-normal">
                {tag}
              </Badge>
            ))}
          </div>
        )}
      </header>

      <BlogPostContent content={post.content} />

      {related.length > 0 && (
        <section className="space-y-3 pt-8">
          <h2 className="flex items-center gap-2 text-heading font-semibold">
            <BookOpen className="h-5 w-5 text-primary" />
            {t('relatedTitle')}
          </h2>
          <ul className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
            {related.map((p) => (
              <li key={p.slug}>
                <Link
                  href={`/news/blog/${p.slug}`}
                  className="block rounded-lg focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                >
                  <Card className="h-full transition-colors hover:bg-accent/40 hover:border-line-container-strong">
                    <CardContent className="min-[640px]:p-3 space-y-2 p-3">
                      <div className="font-[weight:inherit] text-label text-muted-foreground">
                        <time dateTime={p.date}>{dateFmt.format(new Date(p.date))}</time>
                        {' · '}
                        {t('readMinutes', { count: p.readMinutes })}
                      </div>
                      <h3 className="line-clamp-2 font-semibold text-foreground">{p.title}</h3>
                      {p.description && (
                        <p className="font-[weight:inherit] line-clamp-2 text-label text-muted-foreground">
                          {p.description}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
