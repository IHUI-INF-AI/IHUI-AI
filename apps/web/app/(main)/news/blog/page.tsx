// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { cookies } from 'next/headers'

<<<<<<<< HEAD:apps/web/app/(main)/news/blog/page.tsx
import { listBlogPosts, listBlogCategories } from '@/lib/blog'
import { BlogList } from './BlogList'
import { PageShell } from '@/components/common'
========
import { useTranslations } from 'next-intl'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'
import { inputClass } from './helpers'
>>>>>>>> origin/main:apps/web/app/(main)/admin/permissions/PermissionsFilter.tsx

/**
 * 2026-12-11:i18n 收尾 —— 生产是 next start(server 模式),generateMetadata 可以读
 * cookie 里的语言偏好,<title>/description 不再永远是中文。
 * 文案属产品固定短语,五语言各写一份(不改词库:metadata 在 next-intl Provider 之外)。
 */
const ZH_META = {
  title: '技术博客',
  description: 'IHUI AI 团队分享 AI Agent / LLM / RAG / MCP / 多端架构 / 开源商业化等深度技术文章',
} as const
const BLOG_META: Record<string, { title: string; description: string }> = {
  en: {
    title: 'Tech Blog',
    description:
      'Deep-dive engineering articles from IHUI AI: AI Agents, LLM, RAG, MCP, multi-end architecture and open-source monetization.',
  },
  'zh-TW': {
    title: '技術博客',
    description:
      'IHUI AI 團隊分享 AI Agent / LLM / RAG / MCP / 多端架構 / 開源商業化等深度技術文章',
  },
  ja: {
    title: 'テックブログ',
    description:
      'IHUI AI チームによる AI Agent / LLM / RAG / MCP / マルチプラットフォーム設計 / オープンソース収益化などの技術記事',
  },
  ko: {
    title: '테크 블로그',
    description:
      'IHUI AI 팀이 공유하는 AI Agent / LLM / RAG / MCP / 멀티엔드 아키텍처 / 오픈소스 수익화 심층 기술 아티클',
  },
}

export async function generateMetadata(): Promise<Metadata> {
  let locale = 'zh-CN'
  try {
    const value = (await cookies()).get('locale')?.value
    if (value && BLOG_META[value]) locale = value
  } catch {
    // 不支持 cookies() 的场合(如 EXPORT_STATIC 手动入口)保持中文
  }
  const meta = BLOG_META[locale] ?? ZH_META
  return { title: meta.title, description: meta.description }
}

export default async function BlogIndexPage() {
  const posts = listBlogPosts()
  const categories = listBlogCategories()

  return (
    <PageShell className="mx-auto w-full max-w-6xl space-y-4">
      <BlogList posts={posts} categories={categories} />
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
