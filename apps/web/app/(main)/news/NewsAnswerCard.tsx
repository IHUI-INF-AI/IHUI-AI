// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { RefreshCw, Search, Sparkles } from 'lucide-react'
import { ArrowUpRight } from '@/components/icons/lucide-safe'
import { useNewsAsk } from '@ihui/shared/hooks/use-news-ask'
import { createDateFormatter } from '@/lib/date-format'
import { Button, StatusPill } from '@ihui/ui-react'

function formatSourceDate(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  try {
    return createDateFormatter('zh-CN', 'monthNumericDay').format(date)
  } catch {
    return iso.slice(0, 10)
  }
}

interface Props {
  /** 已生效的搜索词(与资讯列表同一来源,Web / RN 共用 useNewsAsk) */
  query: string
  onOpen?: (articleId: string) => void
  /** 点击延伸追问：以该问句重新提交检索（与 RN 共用同一交互语义） */
  onAsk?: (query: string) => void
}

/**
 * 情报直答卡片:搜索态出现在资讯流顶部。
 * 数据来自 `GET /news/ask`(共享模型排序 + 抽取式综述),结论只引用站内真实标题与摘要,
 * 每条来源都能点开原文核对;普通资讯列表继续在其下方展示,互不替代。
 */
export function NewsAnswerCard({ query, onOpen, onAsk }: Props) {
  const { data, isLoading, error, retry } = useNewsAsk(query)

  return (
    <section aria-label="情报直答" className="rounded-lg bg-card p-4 shadow-elevation-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-muted text-foreground">
          <Sparkles className="h-4 w-4" aria-hidden />
        </span>
        <h2 className="section-title-sm text-foreground">情报直答</h2>
        <StatusPill toneClassName="bg-muted text-caption text-muted-foreground font-normal whitespace-normal">
          基于站内资讯自动汇总 · 附原文来源
        </StatusPill>
        {data && data.searchedCount > 0 && (
          <span className="ml-auto text-caption text-muted-foreground">
            已检索 {data.searchedCount} 条
          </span>
        )}
      </div>

      {isLoading && (
        <div className="mt-3 space-y-2" aria-live="polite">
          <div className="h-4 w-2/3 animate-pulse rounded-md bg-muted" />
          <div className="h-3.5 w-full animate-pulse rounded-md bg-muted" />
          <div className="h-3.5 w-5/6 animate-pulse rounded-md bg-muted" />
          <p className="pt-1 text-caption text-muted-foreground">正在检索站内资讯…</p>
        </div>
      )}

      {!isLoading && error && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-body-sm text-muted-foreground">
          <span>情报直答暂时不可用，下方普通搜索结果仍可查看。</span>
          <Button
            variant="bare"
            type="button"
            onClick={retry}
            className="inline-flex items-center gap-1 rounded-md bg-muted px-2.5 py-1 text-caption font-medium text-foreground transition-colors hover:bg-muted/80"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden />
            重试
          </Button>
        </div>
      )}

      {!isLoading && !error && data && (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-body-sm font-semibold text-foreground">{data.headline}</h3>
            {data.matchedTopics.map((topic) => (
              <StatusPill
                key={topic.slug}
                toneClassName="bg-muted text-caption text-muted-foreground font-normal whitespace-normal"
              >
                #{topic.label}
              </StatusPill>
            ))}
          </div>

          <p className="text-body-sm leading-relaxed text-foreground/85">{data.answer}</p>

          {data.bullets.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-caption text-muted-foreground">
              <StatusPill toneClassName="bg-muted font-normal whitespace-normal">
                覆盖 {data.stats.sourceCount} 个信源
              </StatusPill>
              {data.stats.topicCount > 0 && (
                <StatusPill toneClassName="bg-muted font-normal whitespace-normal">
                  {data.stats.topicCount} 个主题
                </StatusPill>
              )}
              {data.stats.latestAt && (
                <StatusPill toneClassName="bg-muted font-normal whitespace-normal">
                  最新 {formatSourceDate(data.stats.latestAt)}
                </StatusPill>
              )}
              {data.stats.avgScore !== null && (
                <StatusPill toneClassName="bg-muted tabular-nums font-normal whitespace-normal">
                  平均 AI 评分 {data.stats.avgScore}
                </StatusPill>
              )}
            </div>
          )}

          {data.bullets.length > 0 ? (
            <ol className="space-y-2">
              {data.bullets.map((bullet, index) => (
                <li key={bullet.id}>
                  <Link
                    href={bullet.url}
                    onClick={() => onOpen?.(bullet.id)}
                    className="group flex items-start gap-3 rounded-lg bg-muted/50 p-3 transition-colors hover:bg-muted"
                  >
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-lg bg-card text-caption font-semibold tabular-nums text-muted-foreground">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start gap-1.5 text-body-sm font-medium leading-snug text-foreground group-hover:text-primary">
                        <span className="line-clamp-2">{bullet.title}</span>
                        <ArrowUpRight
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-60"
                          aria-hidden
                        />
                      </span>
                      {bullet.summary && (
                        <span className="mt-1 line-clamp-2 block text-caption leading-relaxed text-muted-foreground">
                          {bullet.summary}
                        </span>
                      )}
                      <span className="mt-1 flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
                        {bullet.sourceName && <span>{bullet.sourceName}</span>}
                        {bullet.publishedAt && <span>{formatSourceDate(bullet.publishedAt)}</span>}
                        {bullet.aiScore !== null && (
                          <span className="tabular-nums">AI 评分 {bullet.aiScore}</span>
                        )}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <div className="flex items-center gap-2 rounded-lg bg-muted/50 p-3 text-body-sm text-muted-foreground">
              <Search className="h-4 w-4 shrink-0" aria-hidden />
              换个更短的公司名、模型名或事件关键词试试，例如「OpenAI」「Gemini」「智能体」。
            </div>
          )}

          {data.followUps.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-caption text-muted-foreground">继续追问</span>
              {data.followUps.map((followUp) => (
                <Button
                  variant="bare"
                  key={followUp.query}
                  type="button"
                  disabled={!onAsk}
                  onClick={() => onAsk?.(followUp.query)}
                  className="rounded-md bg-muted px-2.5 py-1 text-caption font-medium text-foreground transition-colors enabled:hover:bg-muted/80 disabled:cursor-default"
                >
                  {followUp.label}
                </Button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-muted-foreground">
            <span>以上结论仅引用站内已发布资讯的标题与摘要，请点击来源核对原文。</span>
            <Button
              variant="bare"
              type="button"
              onClick={retry}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-foreground transition-colors hover:bg-muted"
            >
              <RefreshCw className="h-3 w-3" aria-hidden />
              刷新直答
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
