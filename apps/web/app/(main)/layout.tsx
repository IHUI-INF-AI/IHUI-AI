// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import type { Metadata } from 'next'
import { SkipToMainLink } from './skip-to-main-link'
import { MainShell } from '@/components/layout/MainShell'
import { GlobalSearchPaletteHost } from '@/components/search/global-search-palette-host'
import { MasterPageBroadcaster } from '@/components/master/master-page-broadcaster'
import { AutoHostStandby } from '@/components/remote/auto-host-standby'
import { readPreferredLocale, type LocaleKey } from '@/lib/localized-meta'

// 2026-07-28 P1-4 SEO 资产补全:
// (main) 路由组下没有 page.tsx,根页面由 (marketing) 路由组提供。
// 此处为 (main) 路由组所有页面提供 page-specific 默认 metadata:
// - AI 对话 / Agent 工作台 / 内容创作 / 教育学习 / 社区互动等高频场景
// - 关键词覆盖 Agent 市场 / RAG / MCP / 多模型调度 / 知识库
// - keywords 与根 layout 互补,定向 (main) 工作区场景
// 子页面(如 about/page.tsx / pricing/page.tsx)继承 template '%s | IHUI AI'。
const WORKSPACE_TITLES: Record<LocaleKey, string> = {
  zh: '工作区 — AI 对话 / Agent / RAG / 内容创作 | IHUI AI',
  'zh-TW': '工作區 — AI 對話 / Agent / RAG / 內容創作 | IHUI AI',
  en: 'Workspace — Chat / Agents / RAG / Creation | IHUI AI',
  ja: 'ワークスペース — AI チャット / エージェント / RAG / 制作 | IHUI AI',
  ko: '워크스페이스 — AI 채팅 / 에이전트 / RAG / 제작 | IHUI AI',
}

const WORKSPACE_DESCRIPTIONS: Record<LocaleKey, string> = {
  zh: 'IHUI AI 工作区 — 集成 AI 对话、Agent 工作台、知识库 RAG、内容创作、教育学习、社区互动的一站式 AI 操作系统。支持 Web / API / CLI / Desktop / Extension / Mobile / Miniapp 8 端同源,Apache 2.0 开源,支持私有化部署。',
  'zh-TW':
    'IHUI AI 工作區 — 整合 AI 對話、Agent 工作台、知識庫 RAG、內容創作、教育學習、社群互動的一站式 AI 作業系統。支援 Web / API / CLI / Desktop / Extension / Mobile / Miniapp 8 端同源,Apache 2.0 開源,支援私有化部署。',
  en: 'IHUI AI Workspace — an all-in-one AI OS with chat, agent studio, knowledge-base RAG, content creation, learning and community. One codebase across Web / API / CLI / Desktop / Extension / Mobile.',
  ja: 'IHUI AI ワークスペース — AI チャット、エージェントスタジオ、知識ベース RAG、コンテンツ制作、学習、コミュニティを統合したオールインワン AI OS。Web / API / CLI / Desktop / Extension / Mobile に対応。',
  ko: 'IHUI AI 워크스페이스 — AI 채팅, 에이전트 스튜디오, 지식 베이스 RAG, 콘텐츠 제작, 학습, 커뮤니티를 하나로 담은 올인원 AI OS. Web / API / CLI / Desktop / Extension / Mobile 지원.',
}

// 2026-12-11 第二批:静态 metadata → generateMetadata。
// 原静态 title.absolute 会压住 (main) 下所有公开页自己的 generateMetadata,
// 导致 /news、/about 等页面换成英文/日文/韩文 cookie 后标题仍是中文。
export async function generateMetadata(): Promise<Metadata> {
  const locale = await readPreferredLocale()
  const title = WORKSPACE_TITLES[locale] ?? WORKSPACE_TITLES.zh
  const description = WORKSPACE_DESCRIPTIONS[locale] ?? WORKSPACE_DESCRIPTIONS.zh
  return {
    title: { absolute: title },
    description,
    keywords: [
      'AI 工作区',
      'AI 对话',
      'AI 智能体工作台',
      'Agent 工作台',
      '知识库 RAG',
      '内容创作 AI',
      '教育学习 AI',
      '社区 AI 互动',
      'AI Agent',
      'AI 智能体',
      'MCP 工具',
      '多模型调度',
      'AI 工作流',
      '团队协作',
      'AI 操作系统',
    ],
    openGraph: {
      type: 'website',
      title,
      description,
      images: [{ url: '/og-image.png', width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ['/og-image.png'],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
  }
}

// 同步布局(2026-12-10):原 async + await getTranslations 会把整站 (main) 页面推进
// 流式渲染,页面内容延后补流、水合时机随之推迟到客户端已恢复登录态之后,
// 服务端未登录态与客户端登录态文本不一致 -> React #418 整树重建。
// 「跳到主内容」文案改由客户端组件 SkipToMainLink 提供,布局恢复同步。
export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SkipToMainLink />
      <MainShell>{children}</MainShell>
      {/* 全局快捷检索：任何 (main) 页面 Ctrl/Cmd+K 唤起，只读离线 BM25。 */}
      <GlobalSearchPaletteHost />
      {/* 页面广播：工作区走到哪一页，桌面端 AI 总管悬浮窗就跟到哪一页。
          只在 (main) 挂 —— 悬浮窗要知道的是"用户在办事的那一页"，不是登录页。 */}
      <MasterPageBroadcaster />
      {/* 桌面端登录即待命：Tauri 壳在任何工作区页面都自挂为被控端，
          手机或另一台电脑在远程控制页即可看到这台机器。
          浏览器访客不受影响（组件内部按 isTauri 短路）。 */}
      <AutoHostStandby />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
