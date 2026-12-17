// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 用例页是整页营销长文（标题/正文/问答均为内容资产，非界面 chrome）；词条抽取随内容定稿统一评估

import type { Metadata } from 'next'
import Link from 'next/link'
import {
  Sparkles,
  ArrowRight,
  BookOpen,
  AlertTriangle,
  Wrench,
  MessageSquare,
  GraduationCap,
  Palette,
  Globe,
} from 'lucide-react'
import { jsonLdHtml } from '@/lib/seo/json-ld'
import { PageShell } from '@/components/common'
import { RICH_USE_CASES } from '@ihui/shared/data/use-cases'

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

const airesearchCase = RICH_USE_CASES['ai-research']!

const { problems = [], capabilities = [], cases = [], toolchain = [], metrics } = airesearchCase

export default function AiResearchPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
      <PageShell as="main" className="mx-auto w-full max-w-6xl">
        {/* Hero */}
        <section className="space-y-5 text-center">
          <div className="inline-flex items-center gap-2 rounded border border-stroke-default bg-card px-3 py-1 text-label font-medium text-muted-foreground">
            <BookOpen className="h-3.5 w-3.5 text-primary" />
            {airesearchCase.heroBadge}
          </div>
          <h1 className="text-4xl font-bold tracking-tight min-[768px]:text-5xl">
            {airesearchCase.title}
          </h1>
          <p className="mx-auto max-w-3xl text-base text-muted-foreground min-[768px]:text-lg">
            {airesearchCase.subtitle}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-6 pt-2">
            {metrics.map((m) => (
              <div key={m.label} className="text-center">
                <div className="text-display font-bold text-primary min-[768px]:text-3xl">
                  {m.value}
                </div>
                <div className="mt-1 text-label text-muted-foreground min-[768px]:text-body">
                  {m.label}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 痛点 */}
        <section className="mt-16 rounded-lg border border-stroke-default bg-card p-3">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-6 w-6 text-destructive" />
            <h2 className="page-heading">研究者的真实痛点</h2>
          </div>
          <ul className="mt-6 space-y-3">
            {problems.map((p, i) => (
              <li
                key={i}
                className="flex items-start gap-3 text-body leading-relaxed text-muted-foreground min-[768px]:text-base"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" />
                {p}
              </li>
            ))}
          </ul>
        </section>

        {/* 能力 */}
        <section className="mt-16">
          <h2 className="text-center page-heading">6 大核心能力</h2>
          <div className="mt-8 grid grid-cols-1 gap-6 min-[768px]:grid-cols-2 min-[1024px]:grid-cols-3">
            {capabilities.map((c, i) => (
              <div
                key={c.title}
                className="rounded-lg border border-stroke-default bg-card p-3 shadow-elevation-sm"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-cta/10 section-title-sm text-primary">
                  {i + 1}
                </div>
                <h3 className="mt-4 section-title">{c.title}</h3>
                <p className="mt-2 text-body leading-relaxed text-muted-foreground">{c.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 案例 */}
        <section className="mt-16 rounded-2xl border border-stroke-default bg-cta/5 p-3">
          <h2 className="text-center page-heading">客户落地案例</h2>
          <div className="mt-8 grid grid-cols-1 gap-6 min-[768px]:grid-cols-3">
            {cases.map((cs, i) => (
              <div key={i} className="rounded-lg border border-stroke-default bg-card p-3">
                <h3 className="text-base font-semibold">{cs.title}</h3>
                <p className="mt-2 text-body leading-relaxed text-muted-foreground">{cs.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 工具链 */}
        <section className="mt-16">
          <div className="flex items-center justify-center gap-3">
            <Wrench className="h-6 w-6 text-primary" />
            <h2 className="text-center page-heading">技术栈与工具链</h2>
          </div>
          <p className="mx-auto mt-3 max-w-3xl text-center text-body text-muted-foreground min-[768px]:text-base">
            基于 IHUI AI 全栈 AI 操作系统,8 端同源,核心组件全部开源。
          </p>
          <div className="mt-8 grid grid-cols-1 gap-4 min-[768px]:grid-cols-2 min-[1024px]:grid-cols-4">
            {toolchain.map((t, i) => (
              <div key={i} className="rounded-lg border border-stroke-default bg-card p-3">
                <h3 className="section-title-sm">{t.name}</h3>
                <p className="mt-2 text-label leading-relaxed text-muted-foreground">{t.purpose}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 联系/CTA */}
        <section className="mt-16 rounded-lg border border-stroke-default bg-card p-3 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-primary" />
          <h2 className="mt-4 page-heading">开始搭建你的 AI 学术研究助手</h2>
          <p className="mx-auto mt-2 max-w-xl text-body text-muted-foreground min-[768px]:text-base">
            注册即得 1000 积分,从学术研究场景模板一键 fork,30 分钟体验。
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/sso/register"
              className="inline-flex h-11 items-center justify-center rounded-md bg-cta px-8 text-body font-medium text-cta-foreground hover:bg-cta/90"
            >
              免费注册
            </Link>
            <Link
              href="/use-cases"
              className="inline-flex h-11 items-center justify-center rounded-md border border-stroke-field bg-background px-8 text-body font-medium hover:bg-accent"
            >
              查看其他用例 <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-label text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <MessageSquare className="h-3.5 w-3.5" /> 咨询入口 8801
            </span>
            <span className="flex items-center gap-1.5">
              <GraduationCap className="h-3.5 w-3.5" /> 教学版 8802
            </span>
            <span className="flex items-center gap-1.5">
              <Palette className="h-3.5 w-3.5" /> 实验室部署 8803
            </span>
            <span className="flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5" /> 镜像加速 8809
            </span>
          </div>
        </section>
      </PageShell>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
