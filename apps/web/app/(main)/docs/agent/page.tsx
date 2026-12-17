// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { Smartphone, Coins } from 'lucide-react'
import { CodeBlock } from '@/components/docs/code-block'
import { jsonLdHtml } from '@/lib/seo/json-ld'

const SITE_URL = 'https://www.aizhs.top'

const agentJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'TechArticle',
      '@id': 'https://www.aizhs.top/docs/agent#article',
      headline: '智汇 AI Agent 开发指南',
      description:
        '可视化编排 + 模板开发 + 最佳实践。从 0 搭建企业级 AI Agent,含提示词工程、工具集成、知识库挂载、六端发布。',
      author: { '@id': 'https://www.aizhs.top/#organization' },
      publisher: { '@id': 'https://www.aizhs.top/#organization' },
      datePublished: '2024-01-01',
      dateModified: '2026-08-01',
      proficiencyLevel: 'Intermediate',
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/docs/agent#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.aizhs.top' },
        { '@type': 'ListItem', position: 2, name: '文档', item: 'https://www.aizhs.top/docs' },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'Agent 开发',
          item: 'https://www.aizhs.top/docs/agent',
        },
      ],
    },
  ],
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('docs')
  return {
    title: t('meta.agent.title'),
    description: t('meta.agent.description'),
    alternates: {
      canonical: '/docs/agent',
      // hreflang 死链已删(2026-11-02 实测):/zh-cn /zh-tw /ko /ja 目录与 /en 子页均 404,只留 canonical + x-default
      languages: {
        'x-default': '/docs/agent',
      },
    },
    openGraph: {
      title: t('meta.agent.title'),
      description: t('meta.agent.description'),
      url: `${SITE_URL}/docs/agent`,
      type: 'article',
    },
  }
}

export default function AgentDocsPage() {
  return (
    <div className="px-4 space-y-4 py-4">
      <h1 className="sr-only">Agent 开发</h1>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(agentJsonLd) }}
      />

      {/* Agent 结构 */}
      <section id="structure" className="space-y-6">
        <h2 className="page-title">Agent 的核心结构</h2>
        <div className="rounded-lg border border-stroke-default bg-card p-3 space-y-3">
          <p className="font-[weight:inherit] text-body text-muted-foreground">
            一个完整的 Agent 由 6 部分组成:
          </p>
          <ol className="font-[weight:inherit] ml-4 list-decimal space-y-2 text-body text-muted-foreground">
            <li>
              <strong>System Prompt(系统提示词)</strong>:定义 Agent 的人格、能力边界、输出格式
            </li>
            <li>
              <strong>Model(模型)</strong>:选择 LLM(GPT-4o / Claude / Qwen 等),可配置 fallback
            </li>
            <li>
              <strong>Knowledge(知识库)</strong>:挂载 RAG 知识库,Agent 自动检索
            </li>
            <li>
              <strong>Tools(工具)</strong>:MCP Server + 内置工具(搜索/代码执行/文件读写)
            </li>
            <li>
              <strong>Workflow(工作流)</strong>:可视化节点编排(可选,复杂场景)
            </li>
            <li>
              <strong>Memory(记忆)</strong>:短期(会话内)+ 长期(跨会话用户画像)
            </li>
          </ol>
        </div>
      </section>

      {/* 可视化编排 */}
      <section id="visual" className="mt-16 space-y-6">
        <h2 className="page-title">可视化编排(零代码)</h2>
        <div className="rounded-lg border border-stroke-default bg-card p-3 space-y-4">
          <p className="font-[weight:inherit] text-body text-muted-foreground">
            适合非开发者:产品经理、运营、客服、教师都能搭建 Agent。
          </p>
          <ol className="font-[weight:inherit] ml-4 list-decimal space-y-2 text-body text-muted-foreground">
            <li>
              进入{' '}
              <a href="https://www.aizhs.top/agent-workbench" className="text-primary underline">
                Agent 工作台
              </a>
              ,点击「新建 Agent」
            </li>
            <li>填写基本信息:名称、头像、描述、分类</li>
            <li>编写 System Prompt(可从 200+ 模板选择)</li>
            <li>选择模型(默认 GPT-4o,可切换 Claude/Gemini/Qwen)</li>
            <li>挂载知识库(可选,支持多个)</li>
            <li>添加工具(MCP Server,可选多个)</li>
            <li>测试对话,调整 Prompt</li>
            <li>点击「发布」,选择目标端(Web/桌面/小程序/插件/移动/CLI)</li>
          </ol>
        </div>
      </section>

      {/* 提示词工程 */}
      <section id="prompt" className="mt-16 space-y-6">
        <h2 className="page-title">提示词工程最佳实践</h2>
        <div className="rounded-lg border border-stroke-default bg-card p-3 space-y-4">
          <h3 className="section-title">CRISPE 框架</h3>
          <ul className="font-[weight:inherit] ml-4 list-disc space-y-1 text-body text-muted-foreground">
            <li>
              <strong>C</strong>apacity(能力):明确 Agent 能做什么、不能做什么
            </li>
            <li>
              <strong>R</strong>ole(角色):设定身份("你是一位资深数据分析师")
            </li>
            <li>
              <strong>I</strong>nstruction(指令):具体任务步骤
            </li>
            <li>
              <strong>S</strong>uggestion(建议):输出风格、格式约束
            </li>
            <li>
              <strong>P</strong>ersonality(个性):语气、口吻
            </li>
            <li>
              <strong>E</strong>xperiment(实验):Few-shot 示例
            </li>
          </ul>

          <h3 className="section-title pt-4">示例:客服 Agent</h3>
          <CodeBlock
            language="markdown"
            code={`# System Prompt
你是一位专业的客服 Agent,服务于智汇 AI 平台。

## 能力边界
- 回答平台功能、定价、使用问题
- 协助用户排查常见错误
- 收集用户反馈并记录
- 无法处理:退款、账户封禁、法律纠纷(转人工)

## 输出格式
- 简洁清晰,不超过 200 字
- 步骤类问题用有序列表
- 附带相关文档链接(如有)

## 语气
专业、友好、有耐心,不卑不亢。

## 知识库
自动检索 /docs/* 和 /faq/* 内容,优先引用。

## 工具
- search_docs: 搜索内部文档
- create_ticket: 创建工单转人工
- get_user_info: 查询用户账户状态(需用户授权)`}
          />
        </div>
      </section>

      {/* 模板开发 */}
      <section id="templates" className="mt-16 space-y-6">
        <h2 className="page-title">模板开发(高级)</h2>
        <div className="rounded-lg border border-stroke-default bg-card p-3 space-y-4">
          <p className="font-[weight:inherit] text-body text-muted-foreground">
            模板 = 可复用的 Agent 配置(Prompt + 工具 + 知识库 + 工作流),用户一键 fork 后自定义。
          </p>
          <CodeBlock
            language="ts"
            code={`// templates/my-agent.template.ts
import { defineAgentTemplate } from '@ihui/agent-sdk'

export default defineAgentTemplate({
  name: '简历优化助手',
  category: 'hr',
  description: '分析简历,给出优化建议,生成优化版本',
  icon: '📄',

  prompt: \`你是一位资深 HR,擅长简历优化...\`,

  model: 'gpt-4o',
  fallbackModels: ['claude-sonnet-4', 'qwen-max'],

  knowledge: ['kb_resume_best_practices'],
  tools: ['file_read', 'file_write', 'web_search'],

  variables: [
    { name: 'targetRole', type: 'string', required: true, label: '目标岗位' },
    { name: 'experience', type: 'number', label: '工作年限' }
  ],

  // 工作流(可选)
  workflow: {
    nodes: [
      { id: 'parse', type: 'file-parse' },
      { id: 'analyze', type: 'llm', prompt: '分析简历...' },
      { id: 'optimize', type: 'llm', prompt: '生成优化版本...' },
      { id: 'export', type: 'file-export', format: 'pdf' }
    ],
    edges: [
      { from: 'parse', to: 'analyze' },
      { from: 'analyze', to: 'optimize' },
      { from: 'optimize', to: 'export' }
    ]
  }
})`}
          />
        </div>
      </section>

      {/* 发布与变现 */}
      <section id="publish" className="mt-16 space-y-6">
        <h2 className="page-title">发布与变现</h2>
        <div className="grid gap-4 min-[768px]:grid-cols-2">
          <div className="rounded-lg border border-stroke-default bg-card p-3">
            <h3 className="flex items-center section-title">
              <Smartphone className="mr-1.5 inline h-5 w-5" />
              六端发布
            </h3>
            <ul className="font-[weight:inherit] ml-4 mt-2 list-disc space-y-1 text-body text-muted-foreground">
              <li>Web(主入口,PWA 离线)</li>
              <li>桌面(Windows/macOS/Linux)</li>
              <li>小程序(微信/支付宝/抖音)</li>
              <li>浏览器插件</li>
              <li>移动 App(iOS/Android)</li>
              <li>CLI(脚本/CI-CD)</li>
            </ul>
          </div>
          <div className="rounded-lg border border-stroke-default bg-card p-3">
            <h3 className="flex items-center section-title">
              <Coins className="mr-1.5 inline h-5 w-5" />
              变现模式
            </h3>
            <ul className="font-[weight:inherit] ml-4 mt-2 list-disc space-y-1 text-body text-muted-foreground">
              <li>
                <strong>免费</strong>:引流,积累用户
              </li>
              <li>
                <strong>按次付费</strong>:¥0.1-1/次,用户买积分
              </li>
              <li>
                <strong>订阅制</strong>:¥29/月,无限使用
              </li>
              <li>
                <strong>企业私有化</strong>:定制报价,数据私有
              </li>
              <li>
                <strong>分成</strong>:平台抽 10%,作者得 90%
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section className="mt-16 rounded-lg border border-stroke-default bg-gradient-to-br from-primary/5 to-primary/10 p-3 text-center">
        <h2 className="page-title">下一步</h2>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/docs/rag"
            className="rounded-lg bg-cta px-4 py-2 text-body font-medium text-cta-foreground hover:bg-cta/90"
          >
            知识库 RAG
          </Link>
          <Link
            href="/docs/workflow"
            className="rounded-lg border border-stroke-default bg-card px-4 py-2 text-body font-medium hover:bg-accent"
          >
            工作流编排
          </Link>
          <Link
            href="/docs/mcp"
            className="rounded-lg border border-stroke-default bg-card px-4 py-2 text-body font-medium hover:bg-accent"
          >
            MCP 工具
          </Link>
        </div>
      </section>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
