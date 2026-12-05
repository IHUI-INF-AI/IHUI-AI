// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { BackButton } from '@/components/common'
import { PublishedDocsSection } from '@/components/docs/published-docs-section'
import { RepositoryFilesSection } from '@/components/docs/repository-files-section'
import { ProjectFilesSection } from '@/components/docs/project-files-section'
import { BookOpen, Rocket, Container, Wrench, Brain, Files, ArrowRight } from 'lucide-react'
import { jsonLdHtml } from '@/lib/seo/json-ld'

const SITE_URL = 'https://aizhs.top'

const docsJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      '@id': 'https://aizhs.top/docs#webpage',
      url: 'https://aizhs.top/docs',
      name: '智汇 AI 文档中心 — 全栈 AI 操作系统指南',
      description:
        '智汇 AI(IHUI AI)官方文档中心:快速开始、自托管部署、API 参考、MCP 工具集成、Agent 开发、知识库 RAG、多模型调度等完整指南。',
      inLanguage: ['zh-CN', 'en'],
      isPartOf: { '@id': 'https://aizhs.top/#website' },
      about: { '@id': 'https://aizhs.top/#organization' },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://aizhs.top/docs#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: 'https://aizhs.top' },
        { '@type': 'ListItem', position: 2, name: '文档', item: 'https://aizhs.top/docs' },
      ],
    },
    {
      '@type': 'ItemList',
      '@id': 'https://aizhs.top/docs#docs-list',
      name: '智汇 AI 文档列表',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: '使用说明手册(终端用户)',
          url: 'https://aizhs.top/docs/manual',
          description: '面向终端用户的图文教程,8 章覆盖注册、对话、Agent、知识库、积分、账户、FAQ、开发者接入',
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: '快速开始(5 分钟)',
          url: 'https://aizhs.top/docs/quickstart',
          description: '5 分钟从注册到发布第一个 AI Agent',
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: '自托管部署',
          url: 'https://aizhs.top/docs/self-host',
          description: 'Docker Compose / Kubernetes Helm Chart 部署指南',
        },
        {
          '@type': 'ListItem',
          position: 4,
          name: 'API 参考',
          url: 'https://aizhs.top/docs/api',
          description: 'REST API + Webhook + OpenAPI 3.1 规范',
        },
        {
          '@type': 'ListItem',
          position: 5,
          name: 'MCP 工具集成',
          url: 'https://aizhs.top/docs/mcp',
          description: 'Model Context Protocol 接入指南',
        },
        {
          '@type': 'ListItem',
          position: 6,
          name: 'Agent 开发',
          url: 'https://aizhs.top/docs/agent',
          description: '可视化编排 + 模板开发 + 最佳实践',
        },
        {
          '@type': 'ListItem',
          position: 7,
          name: '知识库 RAG',
          url: 'https://aizhs.top/docs/rag',
          description: '文档解析、向量检索、BM25、知识图谱',
        },
        {
          '@type': 'ListItem',
          position: 8,
          name: '多模型调度',
          url: 'https://aizhs.top/docs/models',
          description: '统一 API 接入 100+ 模型,自动 fallback',
        },
        {
          '@type': 'ListItem',
          position: 9,
          name: '工作流编排',
          url: 'https://aizhs.top/docs/workflow',
          description: 'n8n 风格节点画布使用指南',
        },
        {
          '@type': 'ListItem',
          position: 10,
          name: '团队协作',
          url: 'https://aizhs.top/docs/team',
          description: 'RBAC、SSO、审计、积分共享',
        },
      ],
    },
  ],
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('docs')
  return {
    title: t('meta.overview.title'),
    description: t('meta.overview.description'),
    alternates: {
      canonical: '/docs',
      // hreflang 只声明真实存在的路由(2026-11-03 现读 curl):简体中文以外,
      // 繁中/韩/日三种语言前缀的 docs 路由全部 404(app 根无语言前缀目录),已摘掉死声明。
      // en 只声明到 /en/docs 这一层 —— en 下无 docs 子页,给子页声明 en 等于指 404。
      languages: {
        en: '/en/docs',
        'x-default': '/docs',
      },
    },
    openGraph: {
      title: t('meta.overview.title'),
      description: t('meta.overview.description'),
      url: `${SITE_URL}/docs`,
      type: 'website',
      images: [
        {
          url: '/images/logo.png?v=20261021',
          width: 1200,
          height: 630,
          alt: '智汇 AI 文档中心',
        },
      ],
    },
  }
}

const PREVIEW_FORMAT_LABELS = [
  'Markdown',
  'PDF',
  'Word / Excel / PPTX 版式',
  '旧版 Word / PPT 转换',
  'AI 总结 / 要点 / 问答',
  'CSV / TSV',
  '图片',
  '音视频',
  '3D',
  '压缩包',
] as const

const docSections = [
  {
    title: '使用说明手册',
    description: '面向终端用户的图文教程(无需技术背景)',
    icon: BookOpen,
    items: [
      {
        name: '使用说明手册',
        href: '/docs/manual',
        desc: '8 章:注册 / 对话 / Agent / 知识库 / 积分 / 账户 / FAQ / 开发者接入',
      },
    ],
  },
  {
    title: '快速开始',
    description: '5 分钟从注册到发布',
    icon: Rocket,
    items: [{ name: '快速开始', href: '/docs/quickstart', desc: '5 分钟上手,在线版 + 自托管' }],
  },
  {
    title: '部署与运维',
    description: '生产环境部署、监控、扩展',
    icon: Container,
    items: [{ name: '自托管部署', href: '/docs/self-host', desc: 'Docker Compose + K8s Helm' }],
  },
  {
    title: '核心能力',
    description: '深入理解每个模块',
    icon: Brain,
    items: [
      { name: 'Agent 开发', href: '/docs/agent', desc: '可视化编排 + 模板开发' },
      { name: '知识库 RAG', href: '/docs/rag', desc: '向量 + BM25 + 知识图谱' },
      { name: '多模型调度', href: '/docs/models', desc: '100+ 模型统一调度' },
      { name: 'MCP 工具集成', href: '/docs/mcp', desc: '原生 MCP 协议' },
      { name: '工作流编排', href: '/docs/workflow', desc: 'n8n 风格节点画布' },
    ],
  },
  {
    title: '开发者',
    description: 'API、SDK、Webhook',
    icon: Wrench,
    items: [
      {
        name: '开发者接入（API Key / Codex 一键配置）',
        href: '/docs/manual/developer-access',
        desc: '创建 Key + 一行命令配置 Codex，非技术客户也能用',
      },
      { name: 'API 参考', href: '/docs/api', desc: 'REST API + OpenAPI 3.1' },
      { name: '团队协作', href: '/docs/team', desc: 'RBAC + SSO + 审计' },
    ],
  },
]

export default function DocsIndexPage() {
  return (
    <div className="px-4 space-y-4 py-4">
      <BackButton />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(docsJsonLd) }}
      />

      <section className="rounded-xl border bg-gradient-to-br from-primary/5 via-card to-primary/10 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="rounded-lg bg-primary/10 p-2">
              <Files className="h-5 w-5 text-primary" />
            </span>
            <div className="min-w-0">
              <h1 className="text-heading font-semibold">文档中心</h1>
              <p className="font-[weight:inherit] mt-1 text-body text-muted-foreground">
                不下载也能看:Markdown、PDF、Word / Excel / PPTX 版式、旧版 .doc/.ppt 转换预览、CSV、图片、音视频、3D、压缩包统一预览;打开文档即可让 AI 读取正文、生成摘要、提取要点或继续问答,也能一键把文件带入主 AI 对话继续处理,原文件下载与全屏阅读随取随用。
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {PREVIEW_FORMAT_LABELS.map((label) => (
                  <span
                    key={label}
                    className={
                      label.startsWith('AI')
                        ? 'rounded-full border border-violet-300/70 bg-violet-50 px-2 py-0.5 text-label font-medium text-violet-700 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-300'
                        : 'rounded-full border bg-background/70 px-2 py-0.5 text-label text-muted-foreground'
                    }
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {/* 2026-12-06 新增:文档中心一级「开发者接入」入口——非技术客户的 Codex 一键配置全过程 */}
            <Link
              href="/docs/manual/developer-access"
              className="font-[weight:inherit] inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-body font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              开发者接入（Codex 一键配置）
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/feature-center/documents"
              className="font-[weight:inherit] inline-flex items-center gap-1 rounded-md border bg-background px-3 py-1.5 text-body text-foreground transition-colors hover:bg-accent"
            >
              浏览文档集市
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 min-[768px]:grid-cols-2">
        {docSections.map((section) => (
          <section key={section.title} className="rounded-lg border bg-card p-3">
            <div className="flex items-center gap-2">
              <span className="font-[weight:inherit] text-display">
                {typeof section.icon === 'string' ? (
                  section.icon
                ) : (
                  <section.icon className="h-6 w-6" />
                )}
              </span>
              <h2 className="text-lg font-semibold">{section.title}</h2>
            </div>
            <p className="font-[weight:inherit] mt-1 text-label text-muted-foreground">
              {section.description}
            </p>
            <ul className="mt-4 space-y-3">
              {section.items.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="block rounded-lg border bg-background p-3 transition-colors hover:bg-accent"
                  >
                    <div className="font-medium text-body">{item.name}</div>
                    <div className="font-[weight:inherit] text-label text-muted-foreground">
                      {item.desc}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <PublishedDocsSection />
      </div>

      <RepositoryFilesSection />
      <ProjectFilesSection />

      <div className="rounded-lg border bg-gradient-to-br from-primary/5 to-primary/10 p-3 text-center">
        <p className="font-[weight:inherit] text-body text-muted-foreground">
          文档未覆盖到的问题?{' '}
          <a href="https://aizhs.top/faq" className="text-primary underline">
            查看 FAQ
          </a>
          {' 或 '}
          <a href="mailto:lizong@aizhs.top" className="text-primary underline">
            联系技术支持
          </a>
        </p>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
