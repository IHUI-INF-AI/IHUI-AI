// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 用例页是整页营销长文（标题/正文/问答均为内容资产，非界面 chrome）；词条抽取随内容定稿统一评估

import type { Metadata } from 'next'
import { Languages, MessageSquare, GraduationCap, Palette, Globe } from 'lucide-react'
import { RICH_USE_CASES } from '@ihui/shared/data/use-cases'
import { RichUseCasePage } from '../RichUseCasePage'

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      '@id': 'https://www.aizhs.top/use-cases/ai-translation#webpage',
      url: 'https://www.aizhs.top/use-cases/ai-translation',
      name: 'AI 多语翻译 Agent 用例 — IHUI AI',
      description:
        '基于 IHUI AI 全栈 AI 操作系统搭建的 AI 多语翻译 Agent:多语种文档翻译、本地化工作流、术语库管理、译文审校、文化适配、字幕翻译,30 分钟上线,8 端分发。',
      inLanguage: ['zh-CN', 'zh-TW', 'en', 'ko', 'ja'],
      isPartOf: { '@id': 'https://www.aizhs.top/#website' },
      about: { '@id': 'https://www.aizhs.top/#organization' },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/use-cases/ai-translation#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.aizhs.top' },
        { '@type': 'ListItem', position: 2, name: '用例', item: 'https://www.aizhs.top/use-cases' },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'AI 多语翻译',
          item: 'https://www.aizhs.top/use-cases/ai-translation',
        },
      ],
    },
    {
      '@type': 'HowTo',
      '@id': 'https://www.aizhs.top/use-cases/ai-translation#howto',
      name: '30 分钟搭建 AI 多语翻译 Agent',
      description:
        '基于 IHUI AI 全栈 AI 操作系统搭建 AI 多语翻译 Agent 的 6 步流程:建立术语库 → 上传历史译文 → 配置语种 → 训练文化适配 → 设置审校规则 → 接入工作流。翻译效率提升 6 倍,成本降低 70%。',
      inLanguage: ['zh-CN', 'zh-TW', 'en', 'ko', 'ja'],
      totalTime: 'PT30M',
      estimatedCost: { '@type': 'MonetaryAmount', currency: 'CNY', value: '0' },
      supply: [{ '@type': 'HowToSupply', name: '术语表/历史译文/品牌调性文档/目标语种列表' }],
      tool: [
        { '@type': 'HowToTool', name: 'IHUI AI 多语翻译引擎' },
        { '@type': 'HowToTool', name: 'IHUI AI 术语库管理模块' },
      ],
      step: [
        {
          '@type': 'HowToStep',
          position: 1,
          name: '建立术语库',
          text: '录入产品/品牌/行业术语(中英日韩繁等 50+ 语种),Agent 严格遵循术语一致性,避免一词多译。',
        },
        {
          '@type': 'HowToStep',
          position: 2,
          name: '上传历史译文',
          text: '上传既往优质双语对照文档,Agent 学习团队译文风格,确保 AI 产出与人工历史风格一致。',
        },
        {
          '@type': 'HowToStep',
          position: 3,
          name: '配置目标语种',
          text: '选择目标语种(支持 50+ 主流语种 + 方言变体如繁体/简体的细分地区版本),批量翻译一键启动。',
        },
        {
          '@type': 'HowToStep',
          position: 4,
          name: '训练文化适配',
          text: '基于目标市场文化习惯微调翻译(如日语敬语/阿拉伯语右起/西语拉美 vs 西班牙变体),避免文化冒犯。',
        },
        {
          '@type': 'HowToStep',
          position: 5,
          name: '设置审校规则',
          text: '配置术语一致性/数字格式/日期格式/单位换算/敏感词检查等审校规则,Agent 自动标记可疑译文。',
        },
        {
          '@type': 'HowToStep',
          position: 6,
          name: '接入工作流',
          text: '对接 Git/CMS/Confluence/Notion/Figma 等内容源,翻译更新自动同步,人工只需终审关键内容。',
        },
      ],
    },
  ],
}

export const metadata: Metadata = {
  title: 'AI 多语翻译 — 文档/本地化/术语库/字幕翻译 | IHUI AI',
  description:
    '用 IHUI AI 构建 AI 多语翻译 Agent:文档翻译 + 本地化工作流 + 术语库管理 + 译文审校 + 文化适配 + 字幕翻译。30 分钟上线,8 端分发。',
  alternates: { canonical: '/use-cases/ai-translation' },
  openGraph: {
    title: 'AI 多语翻译 Agent — IHUI AI',
    description: '多语种翻译 + 术语库 + 文化适配,30 分钟上线。',
    url: 'https://www.aizhs.top/use-cases/ai-translation',
    type: 'article',
  },
}

const richCase = RICH_USE_CASES['ai-translation']!

const contacts = [
  { icon: MessageSquare, label: '翻译咨询 8801' },
  { icon: GraduationCap, label: '术语库培训 8805' },
  { icon: Palette, label: '私有化部署 8806' },
  { icon: Globe, label: '语种扩展 8809' },
]

export default function AiTranslationPage() {
  return (
    <RichUseCasePage
      jsonLd={jsonLd}
      icon={Languages}
      {...richCase}
      problemTitle="出海团队的本地化困境"
      capabilitiesTitle="6 大核心能力"
      casesTitle="客户落地案例"
      toolchainTitle="技术栈与工具链"
      toolchainDescription="基于 IHUI AI 全栈 AI 操作系统,8 端同源,核心组件全部开源,深度对接 Git/CMS/Confluence/Notion。"
      ctaTitle="开始搭建你的 AI 多语翻译助手"
      ctaDescription="注册后每天可领免费智汇值,从翻译场景模板一键 fork,30 分钟体验多语种批量翻译。"
      ctaPrimaryLabel="免费注册"
      ctaSecondaryLabel="查看其他用例"
      contacts={contacts}
    />
  )
}
