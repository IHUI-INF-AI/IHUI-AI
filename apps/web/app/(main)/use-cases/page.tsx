// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { localizedMeta } from '@/lib/localized-meta'
import { PUBLIC_PAGE_META } from '@/lib/public-page-meta'
import type { Metadata } from 'next'
import Link from 'next/link'
import {
  Sparkles,
  MessageSquare,
  Database,
  Code,
  FileText,
  ArrowRight,
  BarChart3,
  Users,
  Server,
  LineChart,
  Package,
  TrendingUp,
  PaintBucket,
  Megaphone,
  BookOpen,
  Languages,
  GraduationCap,
} from 'lucide-react'
import { BackButton } from '@/components/common'
import { jsonLdHtml } from '@/lib/seo/json-ld'

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      '@id': 'https://www.aizhs.top/use-cases#webpage',
      url: 'https://www.aizhs.top/use-cases',
      name: 'IHUI AI 用例中心 — 15 个可落地 AI 场景',
      description:
        '覆盖核心业务、岗位提效与行业增强的 15 个 AI 用例:智能客服、知识库、代码助手、内容创作、数据分析、HR 招聘、IT 运维、市场分析、产品分析、销售、设计协作、营销内容、学术研究、多语翻译、智慧教育。',
      inLanguage: ['zh-CN', 'zh-TW', 'en', 'ko', 'ja'],
      isPartOf: { '@id': 'https://www.aizhs.top/#website' },
      about: { '@id': 'https://www.aizhs.top/#organization' },
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.aizhs.top' },
        { '@type': 'ListItem', position: 2, name: '用例', item: 'https://www.aizhs.top/use-cases' },
      ],
    },
  ],
}

export async function generateMetadata(): Promise<Metadata> {
  return localizedMeta(PUBLIC_PAGE_META.useCases)
}

const CORE_USE_CASES = [
  {
    slug: 'customer-support',
    title: 'AI 智能客服 Agent',
    desc: '7×24 智能接待,统一知识库,多模型路由,人机协同',
    icon: MessageSquare,
    metrics: '成本 -70% | 0s 响应 | 80% AI 解决',
  },
  {
    slug: 'knowledge-base',
    title: '企业知识库 RAG',
    desc: '全量文档接入,混合检索,知识图谱,细粒度权限',
    icon: Database,
    metrics: '找信息 -70% | 95% 准确率 | 30+ 数据源',
  },
  {
    slug: 'code-assistant',
    title: 'AI 代码助手 Agent',
    desc: '团队代码库 RAG,智能 Code Review,多 IDE 集成',
    icon: Code,
    metrics: '效率 +50% | 1 周上手 | 0 泄露',
  },
  {
    slug: 'content-generation',
    title: 'AI 内容创作 Agent',
    desc: '一键多平台改写,多语言本地化,品牌调性统一',
    icon: FileText,
    metrics: '产能 ×10 | 多语言 -80% | 5 平台',
  },
]

const ROLE_USE_CASES = [
  {
    slug: 'data-analysis',
    title: 'AI 数据分析 Agent',
    desc: '自然语言取数、报表自动生成、异常检测与归因分析',
    icon: BarChart3,
    metrics: '10× 取数 | 80% 报表自动化 | 90% 异常召回',
  },
  {
    slug: 'hr-recruiting',
    title: 'AI HR 招聘 Agent',
    desc: '简历筛选、面试问题生成、入职引导与员工答疑',
    icon: Users,
    metrics: '80% 筛选自动化 | 50% 周期缩短 | 90% 答疑解决',
  },
  {
    slug: 'it-ops',
    title: 'AI IT 运维 Agent',
    desc: '故障诊断、工单分诊、日志分析与容量预测',
    icon: Server,
    metrics: '70% 自愈 | 80% 分诊 | 60% MTTR 降低',
  },
  {
    slug: 'market-analysis',
    title: 'AI 市场分析 Agent',
    desc: '竞品监控、舆情预警、趋势预测与受众画像',
    icon: LineChart,
    metrics: '360° 竞品 | 5min 预警 | 90% 趋势准确',
  },
  {
    slug: 'product-analysis',
    title: 'AI 产品分析 Agent',
    desc: '用户行为分析、A/B 测试设计、路线图与反馈聚合',
    icon: Package,
    metrics: '5× 决策 | 80% 反馈聚合 | 90% A/B 显著',
  },
  {
    slug: 'sales',
    title: 'AI 销售助手 Agent',
    desc: '线索分级、话术教练、CRM 自动化与回款预测',
    icon: TrendingUp,
    metrics: '3× 转化 | 70% 话术提升 | 90% 回款预测',
  },
]

const ENHANCED_USE_CASES = [
  {
    slug: 'ai-design',
    title: 'AI 设计协作',
    desc: '草图转代码、品牌资产统一管理、设计评审提速',
    icon: PaintBucket,
    metrics: '60% 周期缩短 | 85% 转代码准确 | 5× 资产复用',
  },
  {
    slug: 'ai-marketing',
    title: 'AI 营销内容',
    desc: '多平台一键改写、多语言本地化、品牌调性统一',
    icon: Megaphone,
    metrics: '×10 产能 | 80% 成本降低 | 35% 转化提升',
  },
  {
    slug: 'ai-research',
    title: 'AI 学术研究',
    desc: '文献调研、引用管理、综述生成与学术写作辅助',
    icon: BookOpen,
    metrics: '30+ 数据库 | 8× 调研提速 | 20+ 引用样式',
  },
  {
    slug: 'ai-translation',
    title: 'AI 多语翻译',
    desc: '50+ 语种互译、术语一致性、本地化审校',
    icon: Languages,
    metrics: '50+ 语种 | 6× 效率 | 70% 成本降低',
  },
  {
    slug: 'ai-edu',
    title: 'AI 智慧教育',
    desc: '个性化学习路径、智能答疑、作业批改与学情看板',
    icon: GraduationCap,
    metrics: '60% 辅导减负 | 25% 留存提升 | 8 端同步',
  },
]

const USE_CASE_GROUPS = [
  {
    title: '核心场景',
    subtitle: '直接改善营收、成本与交付效率',
    items: CORE_USE_CASES,
  },
  {
    title: '岗位场景',
    subtitle: '按职能快速落地,让每个岗位都有 AI 助手',
    items: ROLE_USE_CASES,
  },
  {
    title: '行业增强',
    subtitle: '面向设计、营销、科研、翻译与教育的深度方案',
    items: ENHANCED_USE_CASES,
  },
]

export default function UseCasesIndexPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(jsonLd) }} />
      <main className="py-4 mx-auto w-full max-w-6xl px-4">
        <BackButton />
        <section className="space-y-5 text-center">
          <div className="inline-flex items-center gap-2 rounded border bg-card px-3 py-1 text-label font-medium text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            15 个可落地场景
          </div>
          <h1 className="text-4xl font-bold tracking-tight min-[768px]:text-5xl">
            15 个可落地 AI 用例
          </h1>
          <p className="mx-auto max-w-2xl text-base text-muted-foreground min-[768px]:text-lg">
            从核心业务到岗位提效,再到行业增强;每个用例都附带方案、落地步骤与可量化收益。
          </p>
        </section>

        {USE_CASE_GROUPS.map((group) => (
          <section key={group.title} className="mt-12 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-display font-bold tracking-tight">{group.title}</h2>
                <p className="mt-1 text-body text-muted-foreground">{group.subtitle}</p>
              </div>
              <span className="text-label font-medium text-muted-foreground">
                {group.items.length} 个用例
              </span>
            </div>

            <div className="grid grid-cols-1 gap-6 min-[768px]:grid-cols-2 min-[1024px]:grid-cols-3">
              {group.items.map((uc) => {
                const Icon = uc.icon
                return (
                  <Link
                    key={uc.slug}
                    href={`/use-cases/${uc.slug}`}
                    className="group rounded-lg border bg-card p-3 shadow-elevation-sm"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                          <Icon className="h-5 w-5 text-primary" />
                        </div>
                        <h3 className="text-lg font-semibold">{uc.title}</h3>
                      </div>
                      <ArrowRight className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1" />
                    </div>
                    <p className="mt-3 text-body text-muted-foreground">{uc.desc}</p>
                    <div className="mt-4 text-label font-medium text-primary">{uc.metrics}</div>
                  </Link>
                )
              })}
            </div>
          </section>
        ))}
      </main>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
