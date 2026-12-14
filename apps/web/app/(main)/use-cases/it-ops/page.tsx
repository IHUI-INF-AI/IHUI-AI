// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { Server } from 'lucide-react'
import { SIMPLE_USE_CASES } from '@ihui/shared/data/use-cases'
import { SimpleUseCasePage } from '../SimpleUseCasePage'

const cfg = SIMPLE_USE_CASES['it-ops']!

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      '@id': 'https://www.aizhs.top/use-cases/it-ops#webpage',
      url: 'https://www.aizhs.top/use-cases/it-ops',
      name: 'AI IT 运维 Agent 用例 — IHUI AI',
      description:
        '基于 IHUI AI 全栈 AI 操作系统搭建的 AI IT 运维 Agent:故障诊断、工单分诊、日志分析、变更审核、容量预测,30 分钟上线,6 端分发。',
      inLanguage: ['zh-CN', 'zh-TW', 'en', 'ko', 'ja'],
      isPartOf: { '@id': 'https://www.aizhs.top/#website' },
      about: { '@id': 'https://www.aizhs.top/#organization' },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/use-cases/it-ops#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.aizhs.top' },
        { '@type': 'ListItem', position: 2, name: '用例', item: 'https://www.aizhs.top/use-cases' },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'AI IT 运维',
          item: 'https://www.aizhs.top/use-cases/it-ops',
        },
      ],
    },
    {
      '@type': 'HowTo',
      '@id': 'https://www.aizhs.top/use-cases/it-ops#howto',
      name: '30 分钟搭建 AI IT 运维 Agent',
      description:
        '基于 IHUI AI 全栈 AI 操作系统搭建 AI IT 运维 Agent 的 6 步流程:接入监控 → 训练诊断 Agent → 配置工单分诊 → 集成日志分析 → 设置变更审核 → 启用容量预测。故障自愈率 70%。',
      inLanguage: ['zh-CN', 'zh-TW', 'en', 'ko', 'ja'],
      totalTime: 'PT30M',
      estimatedCost: { '@type': 'MonetaryAmount', currency: 'CNY', value: '0' },
      supply: [{ '@type': 'HowToSupply', name: '监控指标/历史工单/日志归档/变更记录' }],
      tool: [
        { '@type': 'HowToTool', name: 'IHUI AI 故障诊断引擎' },
        { '@type': 'HowToTool', name: 'IHUI AI 日志分析器' },
      ],
      step: [
        {
          '@type': 'HowToStep',
          position: 1,
          name: '接入监控系统',
          text: '对接 Prometheus/Zabbix/Datadog/云监控,统一告警 schema,Agent 接收所有告警事件。',
        },
        {
          '@type': 'HowToStep',
          position: 2,
          name: '训练诊断 Agent',
          text: '导入历史故障工单与解决方案,Agent 学习根因分析模式,新故障 30 秒内给出定位建议。',
        },
        {
          '@type': 'HowToStep',
          position: 3,
          name: '配置工单分诊',
          text: '基于故障类型/影响范围/紧急度,Agent 自动分诊到对应团队,80% 工单无需人工分流。',
        },
        {
          '@type': 'HowToStep',
          position: 4,
          name: '集成日志分析',
          text: '对接 ELK/Loki/Splunk,Agent 自动关联多服务日志,定位异常 span,日志分析准确率 90%+。',
        },
        {
          '@type': 'HowToStep',
          position: 5,
          name: '设置变更审核',
          text: 'PR/变更单提交时,Agent 基于历史故障库自动识别高风险变更,阻塞或要求二次 review。',
        },
        {
          '@type': 'HowToStep',
          position: 6,
          name: '启用容量预测',
          text: '基于历史资源使用趋势,Agent 预测 30/60/90 天容量瓶颈,提前扩容,避免雪崩。',
        },
      ],
    },
  ],
}

export const metadata: Metadata = {
  title: 'AI IT 运维 Agent — 故障诊断/工单分诊/日志分析 | IHUI AI',
  description:
    '用 IHUI AI 构建 AI IT 运维 Agent:故障诊断 + 工单分诊 + 日志分析 + 变更审核 + 容量预测。30 分钟上线,6 端分发。',
  alternates: { canonical: '/use-cases/it-ops' },
  openGraph: {
    title: 'AI IT 运维 Agent — IHUI AI',
    description: '故障诊断 + 工单分诊 + 日志分析,30 分钟上线。',
    url: 'https://www.aizhs.top/use-cases/it-ops',
    type: 'article',
  },
}

export default function ItOpsPage() {
  return <SimpleUseCasePage jsonLd={jsonLd} icon={Server} {...cfg} />
}
