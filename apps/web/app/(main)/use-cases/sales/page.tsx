// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { TrendingUp } from 'lucide-react'
import { SIMPLE_USE_CASES } from '@ihui/shared/data/use-cases'
import { SimpleUseCasePage } from '../SimpleUseCasePage'

const cfg = SIMPLE_USE_CASES['sales']!

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      '@id': 'https://www.aizhs.top/use-cases/sales#webpage',
      url: 'https://www.aizhs.top/use-cases/sales',
      name: 'AI 销售助手 Agent 用例 — IHUI AI',
      description:
        '基于 IHUI AI 全栈 AI 操作系统搭建的 AI 销售助手 Agent:线索自动分级、话术实时教练、CRM 自动化、合同生成、回款预测,30 分钟上线,6 端分发。',
      inLanguage: ['zh-CN', 'zh-TW', 'en', 'ko', 'ja'],
      isPartOf: { '@id': 'https://www.aizhs.top/#website' },
      about: { '@id': 'https://www.aizhs.top/#organization' },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/use-cases/sales#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.aizhs.top' },
        { '@type': 'ListItem', position: 2, name: '用例', item: 'https://www.aizhs.top/use-cases' },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'AI 销售助手',
          item: 'https://www.aizhs.top/use-cases/sales',
        },
      ],
    },
    {
      '@type': 'HowTo',
      '@id': 'https://www.aizhs.top/use-cases/sales#howto',
      name: '30 分钟搭建 AI 销售助手 Agent',
      description:
        '基于 IHUI AI 全栈 AI 操作系统搭建 AI 销售助手 Agent 的 6 步流程:接入 CRM → 训练话术 → 配置分级 → 集成渠道 → 自动化合同回款 → 监控优化。线索转化率提升 3 倍。',
      inLanguage: ['zh-CN', 'zh-TW', 'en', 'ko', 'ja'],
      totalTime: 'PT30M',
      estimatedCost: { '@type': 'MonetaryAmount', currency: 'CNY', value: '0' },
      supply: [{ '@type': 'HowToSupply', name: 'CRM 历史线索/成交记录/产品话术库' }],
      tool: [
        { '@type': 'HowToTool', name: 'IHUI AI Agent 设计器' },
        { '@type': 'HowToTool', name: 'IHUI AI CRM 集成连接器' },
      ],
      step: [
        {
          '@type': 'HowToStep',
          position: 1,
          name: '接入 CRM 数据',
          text: '对接 Salesforce/HubSpot/纷享销客等 CRM,导入历史线索、成交记录、客户画像。',
        },
        {
          '@type': 'HowToStep',
          position: 2,
          name: '训练话术 Agent',
          text: '上传销冠通话录音与 IM 记录,AI 学习 Top Sales 话术模式,生成教练 Agent。',
        },
        {
          '@type': 'HowToStep',
          position: 3,
          name: '配置线索分级',
          text: '基于 BANT/MEDDIC 模型自动给线索打分,A/B/C/D 级自动路由给对应销售。',
        },
        {
          '@type': 'HowToStep',
          position: 4,
          name: '集成通话与 IM 渠道',
          text: '接入电话/企微/钉钉/邮件,Agent 实时监听对话,推送话术建议与异议处理。',
        },
        {
          '@type': 'HowToStep',
          position: 5,
          name: '自动化合同与回款',
          text: 'AI 生成合同初稿(模板 + 谈判记录),自动跟踪回款节点,逾期预警。',
        },
        {
          '@type': 'HowToStep',
          position: 6,
          name: '监控与优化',
          text: '分析转化漏斗,识别话术短板,每周自动生成销售复盘报告与改进建议。',
        },
      ],
    },
  ],
}

export const metadata: Metadata = {
  title: 'AI 销售助手 Agent — 线索分级/话术教练/CRM 自动化 | IHUI AI',
  description:
    '用 IHUI AI 构建 AI 销售助手:线索自动分级 + 话术实时教练 + CRM 自动化 + 合同生成 + 回款预测。30 分钟上线,6 端分发。',
  alternates: { canonical: '/use-cases/sales' },
  openGraph: {
    title: 'AI 销售助手 Agent — IHUI AI',
    description: '线索分级 + 话术教练 + CRM 自动化,30 分钟上线。',
    url: 'https://www.aizhs.top/use-cases/sales',
    type: 'article',
  },
}

export default function SalesPage() {
  return <SimpleUseCasePage jsonLd={jsonLd} icon={TrendingUp} {...cfg} />
}
