// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { BarChart3 } from 'lucide-react'
import { SIMPLE_USE_CASES } from '@ihui/shared/data/use-cases'
import { SimpleUseCasePage } from '../SimpleUseCasePage'

const cfg = SIMPLE_USE_CASES['market-analysis']!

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

export default function MarketAnalysisPage() {
  return <SimpleUseCasePage jsonLd={jsonLd} icon={BarChart3} {...cfg} />
}
