// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { PaintBucket, MessageSquare, GraduationCap, Palette, Globe } from 'lucide-react'
import { RICH_USE_CASES } from '@ihui/shared/data/use-cases'
import { RichUseCasePage } from '../RichUseCasePage'

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      '@id': 'https://www.aizhs.top/use-cases/ai-design#webpage',
      url: 'https://www.aizhs.top/use-cases/ai-design',
      name: 'AI 设计协作 Agent 用例 — IHUI AI',
      description:
        '基于 IHUI AI 全栈 AI 操作系统搭建的 AI 设计协作 Agent:海报/Logo 概念、UI 草图转代码、品牌资产管理、设计稿评审、设计系统检索,30 分钟上线,8 端分发。',
      inLanguage: ['zh-CN', 'zh-TW', 'en', 'ko', 'ja'],
      isPartOf: { '@id': 'https://www.aizhs.top/#website' },
      about: { '@id': 'https://www.aizhs.top/#organization' },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/use-cases/ai-design#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.aizhs.top' },
        { '@type': 'ListItem', position: 2, name: '用例', item: 'https://www.aizhs.top/use-cases' },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'AI 设计协作',
          item: 'https://www.aizhs.top/use-cases/ai-design',
        },
      ],
    },
    {
      '@type': 'HowTo',
      '@id': 'https://www.aizhs.top/use-cases/ai-design#howto',
      name: '30 分钟搭建 AI 设计协作 Agent',
      description:
        '基于 IHUI AI 全栈 AI 操作系统搭建 AI 设计协作 Agent 的 6 步流程:上传品牌资产 → 配置设计系统 → 训练概念生成 → 启用草图转代码 → 设置评审规则 → 接入协作工具。设计周期缩短 60%。',
      inLanguage: ['zh-CN', 'zh-TW', 'en', 'ko', 'ja'],
      totalTime: 'PT30M',
      estimatedCost: { '@type': 'MonetaryAmount', currency: 'CNY', value: '0' },
      supply: [{ '@type': 'HowToSupply', name: '品牌 VI 手册/历史设计稿/设计系统 tokens' }],
      tool: [
        { '@type': 'HowToTool', name: 'IHUI AI 设计概念生成引擎' },
        { '@type': 'HowToTool', name: 'IHUI AI 草图转代码模块' },
      ],
      step: [
        {
          '@type': 'HowToStep',
          position: 1,
          name: '上传品牌资产',
          text: '上传品牌 VI/历史海报/Logo/设计系统 tokens,AI 自动抽取色板/字体/版式,构建品牌设计语言模型。',
        },
        {
          '@type': 'HowToStep',
          position: 2,
          name: '配置设计系统',
          text: '录入 Figma Tokens(颜色/字号/间距/圆角/阴影),Agent 后续生成严格遵循设计系统,设计师无需返工。',
        },
        {
          '@type': 'HowToStep',
          position: 3,
          name: '训练概念生成',
          text: '基于品牌历史爆款海报/Logo 训练概念模型,AI 自动生成符合品牌调性的 3-5 个创意方向,设计师挑选深化。',
        },
        {
          '@type': 'HowToStep',
          position: 4,
          name: '草图转代码',
          text: '上传手绘 UI 草图(白板/纸笔),Agent 自动识别组件结构并生成 React + Tailwind 代码,准确率 85%+。',
        },
        {
          '@type': 'HowToStep',
          position: 5,
          name: '设置评审规则',
          text: '配置可访问性(a11y)规则/品牌一致性规则/响应式规则,Agent 自动评审设计稿,标记需修改项。',
        },
        {
          '@type': 'HowToStep',
          position: 6,
          name: '接入协作工具',
          text: '对接 Figma/Sketch/即时设计/蓝湖/Notion,设计师无需切换工具,AI 嵌入工作流。',
        },
      ],
    },
  ],
}

export const metadata: Metadata = {
  title: 'AI 设计协作 — 海报/Logo/草图转代码/设计系统 | IHUI AI',
  description:
    '用 IHUI AI 构建 AI 设计协作 Agent:海报 Logo 概念 + UI 草图转代码 + 品牌资产管理 + 设计稿评审 + 设计系统检索。30 分钟上线,8 端分发。',
  alternates: { canonical: '/use-cases/ai-design' },
  openGraph: {
    title: 'AI 设计协作 Agent — IHUI AI',
    description: '草图转代码 + 品牌资产 + 设计评审,30 分钟上线。',
    url: 'https://www.aizhs.top/use-cases/ai-design',
    type: 'article',
  },
}

const richCase = RICH_USE_CASES['ai-design']!

const CONTACT_ICONS: Record<string, typeof Globe> = {
  MessageSquare,
  GraduationCap,
  Palette,
  Globe,
}

const contacts = (richCase.contacts ?? []).map((c) => ({
  icon: CONTACT_ICONS[c.iconName] ?? Globe,
  label: c.label,
}))

export default function AiDesignPage() {
  return <RichUseCasePage jsonLd={jsonLd} icon={PaintBucket} {...richCase} contacts={contacts} />
}
