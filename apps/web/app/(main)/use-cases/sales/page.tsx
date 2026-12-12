// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { TrendingUp } from 'lucide-react'
import { SimpleUseCasePage } from '../SimpleUseCasePage'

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

const capabilities = [
  {
    title: '线索自动分级',
    desc: '基于 BANT/MEDDIC 模型,AI 给每条线索打分,A/B/C/D 自动路由,销售专注高价值客户。',
  },
  {
    title: '话术实时教练',
    desc: '学习销冠通话模式,实时推送话术建议、异议处理、下一步动作,新人 1 周达到老销售 70% 水平。',
  },
  {
    title: 'CRM 自动化',
    desc: '通话/邮件/IM 自动归档到 CRM,客户画像、跟进记录、商机阶段自动更新,告别手工录入。',
  },
  {
    title: '合同一键生成',
    desc: '基于模板 + 谈判记录,AI 生成合同初稿,法务只需 review 关键条款,合同周期从 7 天缩到 1 天。',
  },
  {
    title: '回款预测',
    desc: '基于历史数据 + 当前商机阶段,预测本月/季度回款金额,准确率 90%+,财务规划不再拍脑袋。',
  },
  {
    title: '销售复盘',
    desc: '每周自动生成团队/个人复盘报告,识别话术短板、转化漏斗瓶颈,数据驱动改进。',
  },
]

const steps = [
  { step: 1, title: '接入 CRM', desc: '对接 Salesforce/HubSpot/纷享销客,导入历史线索与成交记录。' },
  { step: 2, title: '训练话术', desc: '上传销冠通话录音,AI 学习 Top Sales 话术模式。' },
  { step: 3, title: '配置分级', desc: 'BANT/MEDDIC 模型自动打分,A/B/C/D 自动路由。' },
  { step: 4, title: '集成渠道', desc: '接入电话/企微/钉钉/邮件,实时话术推送。' },
  { step: 5, title: '自动化合同', desc: 'AI 生成合同初稿,自动跟踪回款节点。' },
  { step: 6, title: '监控优化', desc: '每周自动复盘,识别话术短板与漏斗瓶颈。' },
]

const metrics = [
  { value: '3×', label: '线索转化率' },
  { value: '70%', label: '话术水平提升' },
  { value: '90%', label: '回款预测准确率' },
  { value: '30min', label: '上线时间' },
]

export default function SalesPage() {
  return (
    <SimpleUseCasePage
      jsonLd={jsonLd}
      icon={TrendingUp}
      scenario="销售"
      title="AI 销售助手 Agent:线索分级 + 话术教练 + CRM 自动化"
      metrics={metrics}
      capabilities={capabilities}
      steps={steps}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
