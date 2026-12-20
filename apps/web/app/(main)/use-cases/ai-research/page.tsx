// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 用例页是整页营销长文（标题/正文/问答均为内容资产，非界面 chrome）；词条抽取随内容定稿统一评估

import type { Metadata } from 'next'
import { BookOpen, MessageSquare, GraduationCap, Palette, Globe } from 'lucide-react'
import { RICH_USE_CASES } from '@ihui/shared/data/use-cases'
import { RichUseCasePage } from '../RichUseCasePage'

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      '@id': 'https://www.aizhs.top/use-cases/ai-research#webpage',
      url: 'https://www.aizhs.top/use-cases/ai-research',
      name: 'AI 学术研究助手 Agent 用例 — IHUI AI',
      description:
        '基于 IHUI AI 全栈 AI 操作系统搭建的 AI 学术研究助手:论文检索/综述、PDF 解析、引用管理、研究趋势分析、跨学科知识图谱,30 分钟上线,8 端分发。',
      inLanguage: ['zh-CN', 'zh-TW', 'en', 'ko', 'ja'],
      isPartOf: { '@id': 'https://www.aizhs.top/#website' },
      about: { '@id': 'https://www.aizhs.top/#organization' },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/use-cases/ai-research#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.aizhs.top' },
        { '@type': 'ListItem', position: 2, name: '用例', item: 'https://www.aizhs.top/use-cases' },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'AI 学术研究',
          item: 'https://www.aizhs.top/use-cases/ai-research',
        },
      ],
    },
    {
      '@type': 'HowTo',
      '@id': 'https://www.aizhs.top/use-cases/ai-research#howto',
      name: '30 分钟搭建 AI 学术研究助手',
      description:
        '基于 IHUI AI 全栈 AI 操作系统搭建 AI 学术研究助手的 6 步流程:接入数据库 → 上传文献 → 配置引用样式 → 训练综述模型 → 构建知识图谱 → 输出趋势报告。文献调研效率提升 8 倍。',
      inLanguage: ['zh-CN', 'zh-TW', 'en', 'ko', 'ja'],
      totalTime: 'PT30M',
      estimatedCost: { '@type': 'MonetaryAmount', currency: 'CNY', value: '0' },
      supply: [
        { '@type': 'HowToSupply', name: '研究领域关键词/既往文献 PDF/引用样式(APA/MLA/Chicago)' },
      ],
      tool: [
        { '@type': 'HowToTool', name: 'IHUI AI 文献检索引擎' },
        { '@type': 'HowToTool', name: 'IHUI AI PDF 解析模块' },
      ],
      step: [
        {
          '@type': 'HowToStep',
          position: 1,
          name: '接入学术数据库',
          text: '对接 arXiv/PubMed/IEEE/知网/万方/CNKI 等 30+ 数据库,定时抓取新发表论文。',
        },
        {
          '@type': 'HowToStep',
          position: 2,
          name: '上传文献 PDF',
          text: '批量上传历史 PDF 文献,AI 自动抽取标题/作者/摘要/参考文献,构建本地文献库。',
        },
        {
          '@type': 'HowToStep',
          position: 3,
          name: '配置引用样式',
          text: '选择 APA/MLA/Chicago/GB/T 7714 等主流引用样式,Agent 自动生成符合规范的参考文献。',
        },
        {
          '@type': 'HowToStep',
          position: 4,
          name: '训练综述模型',
          text: 'Agent 学习团队既往综述写作风格,基于本地文献库生成符合学术规范的文献综述。',
        },
        {
          '@type': 'HowToStep',
          position: 5,
          name: '构建知识图谱',
          text: '抽取论文中的实体(作者/机构/方法/数据集)与关系,生成跨学科知识图谱,支持探索性查询。',
        },
        {
          '@type': 'HowToStep',
          position: 6,
          name: '输出趋势报告',
          text: '基于时间序列与主题模型,每周输出研究热点/新兴方法/潜在合作者报告。',
        },
      ],
    },
  ],
}

export const metadata: Metadata = {
  title: 'AI 学术研究助手 — 论文检索/综述/引用管理 | IHUI AI',
  description:
    '用 IHUI AI 构建 AI 学术研究助手:论文检索 + PDF 解析 + 引用管理 + 综述生成 + 知识图谱 + 趋势分析。30 分钟上线,8 端分发,Apache 2.0 开源。',
  alternates: { canonical: '/use-cases/ai-research' },
  openGraph: {
    title: 'AI 学术研究助手 — IHUI AI',
    description: '文献检索 + 综述生成 + 知识图谱,30 分钟上线。',
    url: 'https://www.aizhs.top/use-cases/ai-research',
    type: 'article',
  },
}

const richCase = RICH_USE_CASES['ai-research']!

const contacts = [
  { icon: MessageSquare, label: '咨询入口 8801' },
  { icon: GraduationCap, label: '教学版 8802' },
  { icon: Palette, label: '实验室部署 8803' },
  { icon: Globe, label: '镜像加速 8809' },
]

export default function AiResearchPage() {
  return (
    <RichUseCasePage
      jsonLd={jsonLd}
      icon={BookOpen}
      {...richCase}
      problemTitle="研究者的真实痛点"
      capabilitiesTitle="6 大核心能力"
      casesTitle="客户落地案例"
      toolchainTitle="技术栈与工具链"
      toolchainDescription="基于 IHUI AI 全栈 AI 操作系统,8 端同源,核心组件全部开源。"
      ctaTitle="开始搭建你的 AI 学术研究助手"
      ctaDescription="注册后每天可领免费智汇值,从学术研究场景模板一键 fork,30 分钟体验。"
      ctaPrimaryLabel="免费注册"
      ctaSecondaryLabel="查看其他用例"
      contacts={contacts}
    />
  )
}
