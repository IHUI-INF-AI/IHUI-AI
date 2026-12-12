// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { Package } from 'lucide-react'
import { SimpleUseCasePage } from '../SimpleUseCasePage'

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      '@id': 'https://www.aizhs.top/use-cases/product-analysis#webpage',
      url: 'https://www.aizhs.top/use-cases/product-analysis',
      name: 'AI 产品分析 Agent 用例 — IHUI AI',
      description:
        '基于 IHUI AI 全栈 AI 操作系统搭建的 AI 产品分析 Agent:用户行为分析、功能优先级、A/B 测试设计、路线图建议、反馈聚合,30 分钟上线,6 端分发。',
      inLanguage: ['zh-CN', 'zh-TW', 'en', 'ko', 'ja'],
      isPartOf: { '@id': 'https://www.aizhs.top/#website' },
      about: { '@id': 'https://www.aizhs.top/#organization' },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/use-cases/product-analysis#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.aizhs.top' },
        { '@type': 'ListItem', position: 2, name: '用例', item: 'https://www.aizhs.top/use-cases' },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'AI 产品分析',
          item: 'https://www.aizhs.top/use-cases/product-analysis',
        },
      ],
    },
    {
      '@type': 'HowTo',
      '@id': 'https://www.aizhs.top/use-cases/product-analysis#howto',
      name: '30 分钟搭建 AI 产品分析 Agent',
      description:
        '基于 IHUI AI 全栈 AI 操作系统搭建 AI 产品分析 Agent 的 6 步流程:接入埋点 → 配置行为分析 → 设置优先级模型 → 生成 A/B 方案 → 聚合反馈 → 输出路线图。决策速度提升 5 倍。',
      inLanguage: ['zh-CN', 'zh-TW', 'en', 'ko', 'ja'],
      totalTime: 'PT30M',
      estimatedCost: { '@type': 'MonetaryAmount', currency: 'CNY', value: '0' },
      supply: [{ '@type': 'HowToSupply', name: '埋点数据/用户反馈/历史迭代记录' }],
      tool: [
        { '@type': 'HowToTool', name: 'IHUI AI 行为分析引擎' },
        { '@type': 'HowToTool', name: 'IHUI AI 反馈聚合器' },
      ],
      step: [
        {
          '@type': 'HowToStep',
          position: 1,
          name: '接入埋点数据',
          text: '对接 Sensors/Amplitude/Mixpanel/自建埋点,统一数据 schema,Agent 自动发现行为模式。',
        },
        {
          '@type': 'HowToStep',
          position: 2,
          name: '配置行为分析',
          text: '设定关键漏斗与留存指标,Agent 自动识别异常波动,定位流失环节与用户分群。',
        },
        {
          '@type': 'HowToStep',
          position: 3,
          name: '设置优先级模型',
          text: '基于 RICE/KANO 模型,Agent 给需求池打分排序,产品经理专注高 ROI 项。',
        },
        {
          '@type': 'HowToStep',
          position: 4,
          name: '生成 A/B 方案',
          text: '输入实验假设,Agent 自动设计实验分组、样本量、指标体系,显著性达 90%+。',
        },
        {
          '@type': 'HowToStep',
          position: 5,
          name: '聚合用户反馈',
          text: '聚合 App Store/客服/社媒/问卷反馈,Agent 自动分类(BUG/需求/赞美/吐槽),80% 自动归档。',
        },
        {
          '@type': 'HowToStep',
          position: 6,
          name: '输出路线图建议',
          text: '基于数据 + 反馈 + 优先级,Agent 每月生成下季度路线图建议,数据驱动而非拍脑袋。',
        },
      ],
    },
  ],
}

export const metadata: Metadata = {
  title: 'AI 产品分析 Agent — 用户行为/A-B 测试/路线图 | IHUI AI',
  description:
    '用 IHUI AI 构建 AI 产品分析 Agent:用户行为分析 + 功能优先级 + A/B 测试设计 + 路线图建议 + 反馈聚合。30 分钟上线。',
  alternates: { canonical: '/use-cases/product-analysis' },
  openGraph: {
    title: 'AI 产品分析 Agent — IHUI AI',
    description: '行为分析 + A/B 测试 + 路线图建议,30 分钟上线。',
    url: 'https://www.aizhs.top/use-cases/product-analysis',
    type: 'article',
  },
}

const capabilities = [
  {
    title: '用户行为分析',
    desc: '统一埋点数据 schema,自动发现行为模式,识别异常波动与流失环节,定位高价值用户分群。',
  },
  {
    title: '功能优先级',
    desc: '基于 RICE/KANO 模型给需求池打分排序,产品经理专注高 ROI 项,告别拍脑袋决策。',
  },
  {
    title: 'A/B 测试设计',
    desc: '输入实验假设,Agent 自动设计分组、样本量、指标体系,显著性达 90%+,避免假阳性。',
  },
  {
    title: '路线图建议',
    desc: '基于数据 + 反馈 + 优先级,每月生成下季度路线图建议,数据驱动而非拍脑袋。',
  },
  {
    title: '反馈聚合',
    desc: '聚合 App Store/客服/社媒/问卷反馈,自动分类(BUG/需求/赞美/吐槽),80% 自动归档。',
  },
  { title: '产品复盘', desc: '每周生成产品复盘报告,功能使用率/留存/满意度一览,迭代节奏数据可见。' },
]

const steps = [
  { step: 1, title: '接入埋点', desc: '对接 Sensors/Amplitude/Mixpanel,统一 schema。' },
  { step: 2, title: '配置行为分析', desc: '设定漏斗与留存,自动识别异常与流失环节。' },
  { step: 3, title: '设置优先级', desc: 'RICE/KANO 模型给需求池打分排序。' },
  { step: 4, title: '生成 A/B 方案', desc: '自动设计分组、样本量、指标体系。' },
  { step: 5, title: '聚合反馈', desc: '多源反馈自动分类归档,80% 自动化。' },
  { step: 6, title: '输出路线图', desc: '每月生成下季度路线图建议。' },
]

const metrics = [
  { value: '5×', label: '决策速度' },
  { value: '80%', label: '反馈聚合自动化' },
  { value: '90%', label: 'A/B 测试显著率' },
  { value: '30min', label: '上线时间' },
]

export default function ProductAnalysisPage() {
  return (
    <SimpleUseCasePage
      jsonLd={jsonLd}
      icon={Package}
      scenario="产品分析"
      title="AI 产品分析 Agent:行为分析 + A/B 测试 + 路线图"
      metrics={metrics}
      capabilities={capabilities}
      steps={steps}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
