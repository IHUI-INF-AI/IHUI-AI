// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { BarChart3 } from 'lucide-react'
import { SimpleUseCasePage } from '../SimpleUseCasePage'

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      '@id': 'https://www.aizhs.top/use-cases/market-analysis#webpage',
      url: 'https://www.aizhs.top/use-cases/market-analysis',
      name: 'AI 市场分析 Agent 用例 — IHUI AI',
      description:
        '基于 IHUI AI 全栈 AI 操作系统搭建的 AI 市场分析 Agent:竞品监控、舆情分析、趋势预测、受众画像、SEO 建议,30 分钟上线,6 端分发。',
      inLanguage: ['zh-CN', 'zh-TW', 'en', 'ko', 'ja'],
      isPartOf: { '@id': 'https://www.aizhs.top/#website' },
      about: { '@id': 'https://www.aizhs.top/#organization' },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/use-cases/market-analysis#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.aizhs.top' },
        { '@type': 'ListItem', position: 2, name: '用例', item: 'https://www.aizhs.top/use-cases' },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'AI 市场分析',
          item: 'https://www.aizhs.top/use-cases/market-analysis',
        },
      ],
    },
    {
      '@type': 'HowTo',
      '@id': 'https://www.aizhs.top/use-cases/market-analysis#howto',
      name: '30 分钟搭建 AI 市场分析 Agent',
      description:
        '基于 IHUI AI 全栈 AI 操作系统搭建 AI 市场分析 Agent 的 6 步流程:接入数据源 → 配置竞品监控 → 设置舆情关键词 → 训练趋势模型 → 生成受众画像 → 输出 SEO 建议。趋势预测准确率 90%+。',
      inLanguage: ['zh-CN', 'zh-TW', 'en', 'ko', 'ja'],
      totalTime: 'PT30M',
      estimatedCost: { '@type': 'MonetaryAmount', currency: 'CNY', value: '0' },
      supply: [{ '@type': 'HowToSupply', name: '竞品清单/行业关键词/历史市场数据' }],
      tool: [
        { '@type': 'HowToTool', name: 'IHUI AI 数据采集引擎' },
        { '@type': 'HowToTool', name: 'IHUI AI 趋势预测模型' },
      ],
      step: [
        {
          '@type': 'HowToStep',
          position: 1,
          name: '接入数据源',
          text: '对接新闻 API/社媒(微博/小红书/抖音)/竞品官网/搜索引擎,全量采集市场信号。',
        },
        {
          '@type': 'HowToStep',
          position: 2,
          name: '配置竞品监控',
          text: '录入竞品清单,Agent 监控产品发布/定价/营销活动/招聘动态,日报自动推送。',
        },
        {
          '@type': 'HowToStep',
          position: 3,
          name: '设置舆情关键词',
          text: '配置品牌/产品/行业关键词,Agent 实时抓取舆情,负面情绪 5 分钟内预警。',
        },
        {
          '@type': 'HowToStep',
          position: 4,
          name: '训练趋势模型',
          text: '基于历史数据训练趋势预测模型,提前 90 天预测品类热度走势,准确率 90%+。',
        },
        {
          '@type': 'HowToStep',
          position: 5,
          name: '生成受众画像',
          text: '聚合社媒/搜索/电商数据,AI 自动生成受众画像(兴趣/消费力/决策路径),指导精准投放。',
        },
        {
          '@type': 'HowToStep',
          position: 6,
          name: '输出 SEO 建议',
          text: '基于关键词趋势与竞品内容差距,Agent 每周输出选题与 SEO 优化建议,流量提升 40%。',
        },
      ],
    },
  ],
}

export const metadata: Metadata = {
  title: 'AI 市场分析 Agent — 竞品监控/舆情/趋势预测 | IHUI AI',
  description:
    '用 IHUI AI 构建 AI 市场分析 Agent:竞品监控 + 舆情分析 + 趋势预测 + 受众画像 + SEO 建议。30 分钟上线,6 端分发。',
  alternates: { canonical: '/use-cases/market-analysis' },
  openGraph: {
    title: 'AI 市场分析 Agent — IHUI AI',
    description: '竞品监控 + 舆情预警 + 趋势预测,30 分钟上线。',
    url: 'https://www.aizhs.top/use-cases/market-analysis',
    type: 'article',
  },
}

const capabilities = [
  {
    title: '360° 竞品监控',
    desc: '监控竞品产品/定价/营销/招聘动态,日报自动推送,新动作 1 小时内预警。',
  },
  {
    title: '实时舆情预警',
    desc: '全网抓取品牌/产品/行业关键词,负面情绪 5 分钟内预警,危机公关抢占黄金窗口。',
  },
  {
    title: '趋势预测',
    desc: '基于历史数据训练模型,提前 90 天预测品类热度走势,准确率 90%+,产能规划不再拍脑袋。',
  },
  {
    title: '受众画像',
    desc: '聚合社媒/搜索/电商数据,AI 自动生成受众画像(兴趣/消费力/决策路径),指导精准投放。',
  },
  {
    title: 'SEO 建议',
    desc: '基于关键词趋势与竞品内容差距,每周输出选题与 SEO 优化建议,自然流量提升 40%。',
  },
  {
    title: '市场复盘',
    desc: '每月自动生成市场复盘报告,品牌声量/份额变化/机会威胁一览,数据驱动决策。',
  },
]

const steps = [
  { step: 1, title: '接入数据源', desc: '对接新闻/社媒/竞品官网/搜索引擎,全量采集。' },
  { step: 2, title: '配置竞品监控', desc: '录入竞品清单,日报自动推送产品/定价/营销动态。' },
  { step: 3, title: '设置舆情关键词', desc: '配置品牌/产品关键词,负面 5 分钟预警。' },
  { step: 4, title: '训练趋势模型', desc: '基于历史数据,提前 90 天预测品类热度。' },
  { step: 5, title: '生成受众画像', desc: '聚合多源数据,输出兴趣/消费力/决策路径画像。' },
  { step: 6, title: '输出 SEO 建议', desc: '每周选题与优化建议,自然流量提升 40%。' },
]

const metrics = [
  { value: '360°', label: '竞品视角' },
  { value: '5min', label: '舆情预警' },
  { value: '90%', label: '趋势预测准确率' },
  { value: '40%', label: '自然流量提升' },
]

export default function MarketAnalysisPage() {
  return (
    <SimpleUseCasePage
      jsonLd={jsonLd}
      icon={BarChart3}
      scenario="市场分析"
      title="AI 市场分析 Agent:竞品监控 + 舆情预警 + 趋势预测"
      metrics={metrics}
      capabilities={capabilities}
      steps={steps}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
