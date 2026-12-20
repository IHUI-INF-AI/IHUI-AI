// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Check, ClipboardCopy, Download, ExternalLink, Sparkles } from 'lucide-react'
import {
  newsFeedFormatLabel,
  newsFeedOpmlUrl,
  type NewsFeedFormat,
  type NewsFeedsDirectory,
} from '@ihui/shared/news'

interface CopyProps {
  copiedKey: string
  onCopy: (value: string, key: string) => void
  resolveUrl: (path: string) => string
}

/** 复制按钮图标：复制成功短暂切换为对勾。 */
export function SubscriptionCopyIcon({ active }: { active: boolean }) {
  return active ? (
    <Check className="h-3.5 w-3.5" aria-hidden />
  ) : (
    <ClipboardCopy className="h-3.5 w-3.5" aria-hidden />
  )
}

interface OpmlHeroProps extends CopyProps {
  directory: NewsFeedsDirectory
  format: NewsFeedFormat
  opmlPath: string
  allLinks: string
}

/** 订阅页头部：OPML 2.0 全量包下载、复制与全部地址一键复制。 */
export function NewsFeedsOpmlHero({
  directory,
  format,
  opmlPath,
  allLinks,
  copiedKey,
  onCopy,
  resolveUrl,
}: OpmlHeroProps) {
  const formatLabel = newsFeedFormatLabel(format)
  const absoluteOpml = newsFeedOpmlUrl(directory, format) || resolveUrl(opmlPath)
  return (
    <section aria-label="OPML 2.0 全量订阅包" className="rounded-2xl bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/12 px-2 py-0.5 text-badge font-semibold text-sky-700 dark:text-sky-300">
              <Sparkles className="h-3 w-3" aria-hidden />
              OPML 2.0 全量订阅包
            </span>
            <span className="text-caption text-muted-foreground">
              {directory.opml.outlineCount} 条流 · 当前 {formatLabel}
            </span>
          </div>
          <h2 className="text-body font-semibold tracking-tight text-foreground">
            一次导入全部 {directory.streams.length} 个内容流 + {directory.topics.items.length}{' '}
            个主题流
          </h2>
          <p className="max-w-2xl text-caption leading-relaxed text-muted-foreground">
            {directory.opml.description ||
              '可直接导入 Feedly、Inoreader、NetNewsWire 等任意支持 OPML 2.0 的阅读器。'}
          </p>
          <p className="truncate rounded-lg bg-muted/60 px-2.5 py-1.5 font-mono text-caption text-muted-foreground">
            {absoluteOpml || opmlPath}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <a
            href={opmlPath}
            download="ihui-ai-news-feeds.opml"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-foreground px-3 text-caption font-medium text-background transition-opacity hover:opacity-90"
          >
            <Download className="h-3.5 w-3.5" aria-hidden />
            下载 OPML
          </a>
          <button
            type="button"
            onClick={() => onCopy(absoluteOpml, 'opml')}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-muted px-3 text-caption font-medium text-foreground transition-colors hover:bg-accent"
          >
            <SubscriptionCopyIcon active={copiedKey === 'opml'} />
            {copiedKey === 'opml' ? '已复制' : '复制 OPML 地址'}
          </button>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onCopy(allLinks, 'all-links')}
          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-muted px-2.5 text-caption font-medium text-foreground transition-colors hover:bg-accent"
        >
          <SubscriptionCopyIcon active={copiedKey === 'all-links'} />
          {copiedKey === 'all-links'
            ? `已复制 ${directory.opml.outlineCount} 条地址`
            : `复制全部 ${directory.opml.outlineCount} 条流地址`}
        </button>
        <a
          href="/api/news/feeds?format=markdown"
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-caption font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          Markdown 订阅目录
          <ExternalLink className="h-3 w-3" aria-hidden />
        </a>
        <span className="text-caption text-muted-foreground">
          匿名只读 · 无需 API Key · 支持 ETag 304 条件缓存
        </span>
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
