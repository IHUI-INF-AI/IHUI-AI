// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { Megaphone, MessageSquare, GraduationCap, Palette, Globe } from 'lucide-react'
import { RICH_USE_CASES } from '@ihui/shared/data/use-cases'
import { RichUseCasePage } from '../RichUseCasePage'

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      '@id': 'https://www.aizhs.top/use-cases/ai-marketing#webpage',
      url: 'https://www.aizhs.top/use-cases/ai-marketing',
      name: 'AI 营销内容生成 Agent 用例 — IHUI AI',
      description:
        '基于 IHUI AI 全栈 AI 操作系统搭建的 AI 营销内容生成 Agent:多平台文案(小红书/抖音/微博/公众号/LinkedIn)、SEO 博客、品牌语调统一、A/B 测试、用户画像驱动,30 分钟上线,8 端分发。',
      inLanguage: ['zh-CN', 'zh-TW', 'en', 'ko', 'ja'],
      isPartOf: { '@id': 'https://www.aizhs.top/#website' },
      about: { '@id': 'https://www.aizhs.top/#organization' },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/use-cases/ai-marketing#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.aizhs.top' },
        { '@type': 'ListItem', position: 2, name: '用例', item: 'https://www.aizhs.top/use-cases' },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'AI 营销内容',
          item: 'https://www.aizhs.top/use-cases/ai-marketing',
        },
      ],
    },
    {
      '@type': 'HowTo',
      '@id': 'https://www.aizhs.top/use-cases/ai-marketing#howto',
      name: '30 分钟搭建 AI 营销内容生成 Agent',
      description:
        '基于 IHUI AI 全栈 AI 操作系统搭建 AI 营销内容生成 Agent 的 6 步流程:上传品牌指南 → 训练语调模型 → 接入多平台 API → 配置 A/B 测试 → 导入用户画像 → 启用数据反馈闭环。产能提升 10 倍。',
      inLanguage: ['zh-CN', 'zh-TW', 'en', 'ko', 'ja'],
      totalTime: 'PT30M',
      estimatedCost: { '@type': 'MonetaryAmount', currency: 'CNY', value: '0' },
      supply: [{ '@type': 'HowToSupply', name: '品牌指南/历史爆款文章/产品手册/目标用户画像' }],
      tool: [
        { '@type': 'HowToTool', name: 'IHUI AI 多平台文案改写引擎' },
        { '@type': 'HowToTool', name: 'IHUI AI 品牌语调学习模块' },
      ],
      step: [
        {
          '@type': 'HowToStep',
          position: 1,
          name: '上传品牌指南',
          text: '上传品牌故事/调性文档/历史爆款文章,AI 学习品牌语气与禁忌表达,所有产出符合调性。',
        },
        {
          '@type': 'HowToStep',
          position: 2,
          name: '训练语调模型',
          text: '基于品牌历史内容微调 LLM,确保所有 AI 产出与品牌人设一致,人工审校工作量减少 80%。',
        },
        {
          '@type': 'HowToStep',
          position: 3,
          name: '接入多平台 API',
          text: '一键对接小红书/抖音/微博/公众号/LinkedIn/Twitter 平台 Open API,内容直发,无需切换工具。',
        },
        {
          '@type': 'HowToStep',
          position: 4,
          name: '配置 A/B 测试',
          text: '同一选题自动生成 3-5 个标题与封面变体,Agent 自动跑 A/B 测试,72 小时内识别高 CTR 版本。',
        },
        {
          '@type': 'HowToStep',
          position: 5,
          name: '导入用户画像',
          text: '导入 CRM 用户画像(年龄/地域/消费力/兴趣),Agent 自动匹配调性与内容角度,转化率提升 35%。',
        },
        {
          '@type': 'HowToStep',
          position: 6,
          name: '启用数据反馈',
          text: '接入平台数据(阅读/点赞/转化),AI 自动复盘高表现内容模式,反哺下一轮内容生成。',
        },
      ],
    },
  ],
}

export const metadata: Metadata = {
  title: 'AI 营销内容生成 — 多平台文案/SEO/品牌语调 | IHUI AI',
  description:
    '用 IHUI AI 构建 AI 营销内容生成 Agent:多平台文案 + SEO 博客 + 品牌语调统一 + A/B 测试 + 用户画像驱动。30 分钟上线,8 端分发。',
  alternates: { canonical: '/use-cases/ai-marketing' },
  openGraph: {
    title: 'AI 营销内容生成 Agent — IHUI AI',
    description: '多平台一键改写 + 品牌语调统一 + A/B 测试,30 分钟上线。',
    url: 'https://www.aizhs.top/use-cases/ai-marketing',
    type: 'article',
  },
}

const richCase = RICH_USE_CASES['ai-marketing']!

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

export default function AiMarketingPage() {
  return <RichUseCasePage jsonLd={jsonLd} icon={Megaphone} {...richCase} contacts={contacts} />
}
