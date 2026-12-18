// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { BookOpen, Clock, Tag, ArrowRight } from 'lucide-react'
import { useTranslations, useLocale } from 'next-intl'

import { Card, CardContent, Badge } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import type { BlogPostMeta } from '@/lib/blog'

/**
 * 博客列表 UI（客户端组件，2026-12-11 立）。
 *
 * 为什么必须客户端化：`output:'export'` + i18n/request.ts 硬编码 locale='zh-CN'，
 * 服务端 `getTranslations()` 永远拿中文词库 ⇒ 英文态切换后列表页仍整页中文。
 * 本组件把 UI 文案（标题/副标题/统计/分类标签/空态/阅读时长/阅读全文）交给客户端
 * provider 的当前 locale；文章标题/摘要/分类值属内容数据，不翻译。
 */
export function BlogList({ posts, categories }: { posts: BlogPostMeta[]; categories: string[] }) {
  const t = useTranslations('blog')
  const locale = useLocale()
  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  return (
    <>
      <header className="space-y-3 text-center min-[768px]:text-left">
        <div className="flex items-center justify-center gap-2 min-[768px]:justify-start">
          <BookOpen className="h-7 w-7 text-primary" />
          <h1 className="text-display min-[768px]:text-3xl min-[1024px]:text-4xl font-bold tracking-tight">
            {t('title')}
          </h1>
        </div>
        <p className="text-base text-muted-foreground min-[768px]:text-lg">{t('subtitle')}</p>
        <p className="text-label text-muted-foreground">{t('stats', { count: posts.length })}</p>
      </header>

      {categories.length > 0 && (
        <nav className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-body text-muted-foreground">
            <Tag className="h-4 w-4" />
            {t('categoryLabel')}:
          </span>
          {categories.map((cat) => (
            <Badge key={cat} variant="secondary" className="whitespace-nowrap font-normal">
              {cat}
            </Badge>
          ))}
        </nav>
      )}

      {posts.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">{t('empty')}</CardContent>
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {posts.map((post) => (
            <li key={post.slug}>
              <Link
                href={`/news/blog/${post.slug}`}
                className="group block h-full focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus rounded-lg"
              >
                <Card
                  className={cn(
                    'h-full overflow-hidden border-line-container bg-card transition-colors',
                    'group-hover:border-line-container-strong group-hover:bg-accent/40',
                  )}
                >
                  <CardContent className="min-[640px]:p-3 flex h-full flex-col gap-3 p-3">
                    <div className="flex items-center gap-2 text-label text-muted-foreground">
                      <Badge variant="outline" className="whitespace-nowrap font-normal">
                        {post.category || t('uncategorized')}
                      </Badge>
                      <span aria-hidden>·</span>
                      <time dateTime={post.date}>{dateFmt.format(new Date(post.date))}</time>
                    </div>

                    <h2 className="line-clamp-2 section-title leading-tight text-foreground group-hover:text-primary">
                      {post.title}
                    </h2>

                    {post.description && (
                      <p className="line-clamp-3 text-body text-muted-foreground">
                        {post.description}
                      </p>
                    )}

                    <div className="mt-auto flex items-center justify-between pt-2">
                      <span className="inline-flex items-center gap-1 text-label text-muted-foreground">
                        <Clock className="h-3.5 w-3.5" />
                        {t('readMinutes', { count: post.readMinutes })}
                      </span>
                      <span className="inline-flex items-center gap-1 text-body font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100">
                        {t('readMore')}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
