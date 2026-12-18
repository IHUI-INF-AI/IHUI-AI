// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import type ReactMarkdown from 'react-markdown'
import {
  AlertTriangle as AlertTriangleIcon,
  Info as InfoIcon,
  Sparkles as SparklesIcon,
  Wrench as WrenchIcon,
} from 'lucide-react'

import { apiOrThrow } from '@/lib/api'

export { apiOrThrow as api }

// ---------------- Announcements ----------------
export type AnnouncementType = 'info' | 'warning' | 'maintenance' | 'update'

export interface Announcement {
  id: string
  type: AnnouncementType
  title: string
  summary: string
  content: string
  publishedAt: string
  isPinned?: boolean
  isRead?: boolean
}

export interface AnnouncementDetail {
  announcement: Announcement
}

export const ANN_TYPE_BADGE: Record<AnnouncementType, string> = {
  info: 'bg-primary/10 text-primary',
  warning: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  maintenance: 'bg-orange-500/10 text-orange-600 dark:text-orange-400',
  update: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
}

/**
 * 公告类型 i18n key 静态映射表:types.${type} — 用于消除 `t(\`types.${var}\`)` 动态拼接
 */
export const ANN_TYPE_KEY: Record<AnnouncementType, string> = {
  info: 'types.info',
  warning: 'types.warning',
  maintenance: 'types.maintenance',
  update: 'types.update',
}

/**
 * 公告类型图标映射(2026-12-08 补):`app/(main)/news/announcements/page.tsx` 一直按
 * `ANN_TYPE_ICON[a.type] ?? Megaphone` 取图标,但本文件从未导出这张表 — 该页因此 typecheck
 * TS2305。补成与 ANN_TYPE_BADGE / ANN_TYPE_KEY 同构的四档,页面回落分支保留。
 */
export const ANN_TYPE_ICON: Record<
  AnnouncementType,
  React.ComponentType<{ className?: string }>
> = {
  info: InfoIcon,
  warning: AlertTriangleIcon,
  maintenance: WrenchIcon,
  update: SparklesIcon,
}

// ---------------- Help ----------------
interface HelpArticleSummary {
  slug: string
  title: string
  /** 摘要：后端 help_articles 表无 summary 列，需从 content 派生（见 excerptFromContent） */
  summary?: string
  content?: string
  category: string
  updatedAt: string
}

export interface HelpArticle extends HelpArticleSummary {
  content: string
  viewCount?: number
}

/** 从 markdown content 派生纯文本摘要（去标记 + 截断）。 */
export function excerptFromContent(content?: string, max = 150): string {
  if (!content) return ''
  return content
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*`>\-_~#!]/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
}

// ---------------- Docs ----------------
export type DocCategory = 'api' | 'guide' | 'development' | 'faq'

export interface DocSummary {
  slug: string
  title: string
  /** 摘要：后端 docs 表无 summary 列，需从 content 派生（见 excerptFromContent） */
  summary?: string
  content?: string
  category: DocCategory
  author?: string
  updatedAt: string
}

export interface Doc extends DocSummary {
  content: string
  viewCount?: number
}

export interface DocDetail {
  doc: Doc
  prev?: { slug: string; title: string }
  next?: { slug: string; title: string }
}

// ---------------- Markdown helpers ----------------
// 使用 Unicode 属性转义 \p{L}\p{N} 保留中日韩字符,避免 CJK 标题锚点退化为空。
export function slugify(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

export interface TocItem {
  id: string
  text: string
  level: number
}

/** Extract h2/h3 headings from raw markdown into a TOC. */
export function extractToc(markdown: string): TocItem[] {
  const items: TocItem[] = []
  for (const line of markdown.split('\n')) {
    const m = /^(#{2,3})\s+(.+?)\s*$/.exec(line)
    if (!m || !m[1] || !m[2]) continue
    const level = m[1].length
    const text = m[2].replace(/[*_`]/g, '')
    items.push({ id: slugify(text), text, level })
  }
  return items
}

export const markdownComponents: React.ComponentProps<typeof ReactMarkdown>['components'] = {
  // §4 禁止 <hr>:Markdown 的 --- 不画线,靠段落间距分层
  hr: () => null,
  h2: ({ children }: { children?: React.ReactNode }) => {
    const text = String(children ?? '')
    return (
      <h2 id={slugify(text)} className="mt-8 scroll-mt-20 text-heading font-semibold">
        {children}
      </h2>
    )
  },
  h3: ({ children }: { children?: React.ReactNode }) => {
    const text = String(children ?? '')
    return (
      <h3 id={slugify(text)} className="mt-6 scroll-mt-20 section-title">
        {children}
      </h3>
    )
  },
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
