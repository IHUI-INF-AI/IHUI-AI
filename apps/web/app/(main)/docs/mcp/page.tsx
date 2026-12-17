// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { Database, FolderOpen, MessageCircle, Monitor } from 'lucide-react'
import { CodeBlock } from '@/components/docs/code-block'
import { jsonLdHtml } from '@/lib/seo/json-ld'

const SITE_URL = 'https://www.aizhs.top'

const mcpJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'TechArticle',
      '@id': 'https://www.aizhs.top/docs/mcp#article',
      headline: '智汇 AI MCP 工具集成指南',
      description:
        'Model Context Protocol 原生支持,100+ 预置 MCP Server,自定义 Server 开发,企业内部系统集成。',
      author: { '@id': 'https://www.aizhs.top/#organization' },
      publisher: { '@id': 'https://www.aizhs.top/#organization' },
      datePublished: '2024-01-01',
      dateModified: '2026-08-01',
      proficiencyLevel: 'Expert',
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/docs/mcp#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.aizhs.top' },
        { '@type': 'ListItem', position: 2, name: '文档', item: 'https://www.aizhs.top/docs' },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'MCP 工具集成',
          item: 'https://www.aizhs.top/docs/mcp',
        },
      ],
    },
  ],
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('docs')
  return {
    title: t('meta.mcp.title'),
    description: t('meta.mcp.description'),
    alternates: {
      canonical: '/docs/mcp',
      // hreflang 死链已删(2026-11-02 实测):/zh-cn /zh-tw /ko /ja 目录与 /en 子页均 404,只留 canonical + x-default
      languages: {
        'x-default': '/docs/mcp',
      },
    },
    openGraph: {
      title: t('meta.mcp.title'),
      description: t('meta.mcp.description'),
      url: `${SITE_URL}/docs/mcp`,
      type: 'article',
    },
  }
}

export default function McpDocsPage() {
  return (
    <div className="px-4 space-y-4 py-4">
      <h1 className="sr-only">MCP 工具集成</h1>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(mcpJsonLd) }}
      />

      {/* 什么是 MCP */}
      <section id="what-is-mcp" className="space-y-6">
        <h2 className="page-title">什么是 MCP?</h2>
        <div className="rounded-lg border border-stroke-default bg-card p-3 space-y-3">
          <p className="font-[weight:inherit] text-body text-muted-foreground">
            <strong>Model Context Protocol(MCP)</strong>是 Anthropic 主导的 AI 工具连接开放标准, 让
            AI 模型能够安全地调用外部工具、读取外部数据、执行外部操作。
          </p>
          <p className="font-[weight:inherit] text-body text-muted-foreground">
            类比:USB-C 让硬件设备即插即用,MCP 让 AI 工具即插即用。
          </p>
          <ul className="font-[weight:inherit] ml-4 list-disc space-y-1 text-body text-muted-foreground">
            <li>
              <strong>标准化</strong>:统一协议,任何 MCP Server 可接入任何 MCP Client
            </li>
            <li>
              <strong>安全</strong>:权限粒度可控,用户显式授权
            </li>
            <li>
              <strong>可组合</strong>:多个 Server 可同时挂载,Agent 按需调用
            </li>
            <li>
              <strong>跨模型</strong>:不绑定特定 LLM,GPT/Claude/Gemini/Qwen 通用
            </li>
          </ul>
        </div>
      </section>

      {/* 预置 Server */}
      <section id="preset-servers" className="mt-16 space-y-6">
        <h2 className="page-title">100+ 预置 MCP Server</h2>
        <div className="grid grid-cols-1 gap-4">
          <div className="rounded-lg border border-stroke-default bg-card p-3">
            <h3 className="flex items-center section-title">
              <FolderOpen className="mr-1.5 inline h-5 w-5" />
              文件与存储
            </h3>
            <ul className="font-[weight:inherit] ml-4 mt-2 list-disc space-y-1 text-body text-muted-foreground">
              <li>本地文件系统(读/写/搜索)</li>
              <li>S3 / OSS / MinIO 对象存储</li>
              <li>Google Drive / OneDrive / Dropbox</li>
              <li>Notion / Obsidian / Logseq</li>
            </ul>
          </div>
          <div className="rounded-lg border border-stroke-default bg-card p-3">
            <h3 className="flex items-center section-title">
              <Monitor className="mr-1.5 inline h-5 w-5" />
              开发工具
            </h3>
            <ul className="font-[weight:inherit] ml-4 mt-2 list-disc space-y-1 text-body text-muted-foreground">
              <li>GitHub(GitLab/Bitbucket)— PR/Issue/代码搜索</li>
              <li>GitLab CI / GitHub Actions</li>
              <li>Linear / Jira / Asana — 项目管理</li>
              <li>Sentry / Datadog — 监控告警</li>
            </ul>
          </div>
          <div className="rounded-lg border border-stroke-default bg-card p-3">
            <h3 className="flex items-center section-title">
              <MessageCircle className="mr-1.5 inline h-5 w-5" />
              通讯协作
            </h3>
            <ul className="font-[weight:inherit] ml-4 mt-2 list-disc space-y-1 text-body text-muted-foreground">
              <li>Slack / Discord / Telegram</li>
              <li>飞书 / 钉钉 / 企业微信</li>
              <li>Email(IMAP/SMTP)</li>
              <li>Zoom / Google Meet</li>
            </ul>
          </div>
          <div className="rounded-lg border border-stroke-default bg-card p-3">
            <h3 className="flex items-center section-title">
              <Database className="mr-1.5 inline h-5 w-5" />
              数据库
            </h3>
            <ul className="font-[weight:inherit] ml-4 mt-2 list-disc space-y-1 text-body text-muted-foreground">
              <li>PostgreSQL / MySQL / SQLite</li>
              <li>MongoDB / Redis / Elasticsearch</li>
              <li>ClickHouse / DuckDB(分析型)</li>
              <li>Salesforce / HubSpot(CRM)</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 接入预置 Server */}
      <section id="use-preset" className="mt-16 space-y-6">
        <h2 className="page-title">接入预置 Server</h2>
        <div className="rounded-lg border border-stroke-default bg-card p-3 space-y-4">
          <p className="font-[weight:inherit] text-body text-muted-foreground">
            在 Agent 编排页面 → 工具 → 添加 MCP Server,选择预置项,填入凭据即可。
          </p>
          <CodeBlock
            language="text"
            code={`# 以 GitHub MCP Server 为例
# 1. 在 GitHub 创建 Personal Access Token
#    Settings → Developer settings → PAT (classic) → 勾选 repo, read:org

# 2. 在智汇 AI 后台填入
Server: GitHub MCP
Token: ghp_xxxxxxxxxxxx

# 3. Agent 自动获得能力:
# - 搜索代码 / 读取文件 / 创建 PR
# - 列出 Issue / 创建 Issue / 评论
# - 查看仓库统计 / 提交历史

# 4. 在对话中直接调用
用户: "帮我看一下 facebook/react 最近的 Issue 有哪些是 bug"
Agent: [调用 GitHub MCP] 找到 23 个 bug 标签的 Issue...`}
          />
        </div>
      </section>

      {/* 自定义 Server */}
      <section id="custom-server" className="mt-16 space-y-6">
        <h2 className="page-title">开发自定义 MCP Server</h2>
        <div className="rounded-lg border border-stroke-default bg-card p-3 space-y-4">
          <p className="font-[weight:inherit] text-body text-muted-foreground">
            企业内部系统(ERP/OA/CRM)可封装为 MCP Server,让 Agent 安全调用。
          </p>
          <CodeBlock
            language="bash"
            code={`# TypeScript SDK
npm create mcp-server@latest my-server

# Python SDK
pip install mcp
mcp create my-server`}
          />

          <p className="section-title-sm pt-2">示例:查询订单的 MCP Server(TypeScript)</p>
          <CodeBlock
            language="ts"
            code={`import { McpServer } from '@modelcontextprotocol/sdk'
import { z } from 'zod'

const server = new McpServer({ name: 'order-query', version: '1.0.0' })

server.tool(
  'get_order',
  { orderId: z.string() },
  async ({ orderId }) => {
    const order = await db.orders.findById(orderId)
    return {
      content: [
        { type: 'text', text: JSON.stringify(order, null, 2) }
      ]
    }
  }
)

server.tool(
  'list_orders',
  { status: z.enum(['pending', 'paid', 'shipped']).optional() },
  async ({ status }) => {
    const orders = await db.orders.findMany({ where: { status } })
    return { content: [{ type: 'text', text: JSON.stringify(orders) }] }
  }
)

await server.connect()`}
          />

          <div className="font-[weight:inherit] rounded-lg border border-stroke-default bg-background p-3 text-body">
            <p className="font-semibold">部署方式</p>
            <ul className="ml-4 mt-2 list-disc space-y-1 text-muted-foreground">
              <li>
                <strong>stdio</strong>:本地运行,Agent 通过子进程调用(开发期)
              </li>
              <li>
                <strong>SSE</strong>:HTTP Server,Agent 远程调用(生产)
              </li>
              <li>
                <strong>WebSocket</strong>:长连接,适合实时推送
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* 安全 */}
      <section id="security" className="mt-16 space-y-6">
        <h2 className="page-title">安全与权限</h2>
        <div className="rounded-lg border border-stroke-default bg-card p-3">
          <ul className="font-[weight:inherit] ml-4 list-disc space-y-2 text-body text-muted-foreground">
            <li>
              <strong>用户显式授权</strong>:Agent 调用工具前,用户必须在 UI 点击允许(除非标记为
              trusted)
            </li>
            <li>
              <strong>权限粒度</strong>:可限制 Server 只读 / 只写 / 特定资源
            </li>
            <li>
              <strong>审计日志</strong>:所有工具调用记录到 audit_logs,可追溯
            </li>
            <li>
              <strong>凭据加密</strong>:API Key / Token 用 AES-256-GCM 加密存储
            </li>
            <li>
              <strong>沙箱隔离</strong>:文件系统 / Shell 类工具有沙箱限制路径
            </li>
          </ul>
        </div>
      </section>

      <section className="mt-16 rounded-lg border border-stroke-default bg-gradient-to-br from-primary/5 to-primary/10 p-3 text-center">
        <h2 className="page-title">下一步</h2>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/docs/agent"
            className="rounded-lg bg-cta px-4 py-2 text-body font-medium text-cta-foreground hover:bg-cta/90"
          >
            Agent 开发
          </Link>
          <Link
            href="/docs/workflow"
            className="rounded-lg border border-stroke-default bg-card px-4 py-2 text-body font-medium hover:bg-accent"
          >
            工作流编排
          </Link>
          <Link
            href="/docs/api"
            className="rounded-lg border border-stroke-default bg-card px-4 py-2 text-body font-medium hover:bg-accent"
          >
            API 参考
          </Link>
        </div>
      </section>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
