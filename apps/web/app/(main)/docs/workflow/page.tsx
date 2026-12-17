// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import {
  Zap,
  Bot,
  Wrench,
  GitBranch,
  Split,
  RefreshCw,
  Puzzle,
  PauseCircle,
  Plug,
} from 'lucide-react'
import { CodeBlock } from '@/components/docs/code-block'
import { jsonLdHtml } from '@/lib/seo/json-ld'

const SITE_URL = 'https://www.aizhs.top'

const workflowJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'TechArticle',
      '@id': 'https://www.aizhs.top/docs/workflow#article',
      headline: '智汇 AI 工作流编排完整指南',
      description:
        '智汇 AI 工作流编排:可视化节点画布,触发器 + 条件分支 + 循环 + 并行 + 子流程,Agent 编排可视化。',
      author: { '@id': 'https://www.aizhs.top/#organization' },
      publisher: { '@id': 'https://www.aizhs.top/#organization' },
      datePublished: '2024-01-01',
      dateModified: '2026-08-01',
      proficiencyLevel: 'Intermediate',
    },
    {
      '@type': 'BreadcrumbList',
      '@id': 'https://www.aizhs.top/docs/workflow#breadcrumb',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '首页', item: 'https://www.aizhs.top' },
        { '@type': 'ListItem', position: 2, name: '文档', item: 'https://www.aizhs.top/docs' },
        {
          '@type': 'ListItem',
          position: 3,
          name: '工作流编排',
          item: 'https://www.aizhs.top/docs/workflow',
        },
      ],
    },
  ],
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('docs')
  return {
    title: t('meta.workflow.title'),
    description: t('meta.workflow.description'),
    alternates: {
      canonical: '/docs/workflow',
      // hreflang 死链已删(2026-11-02 实测):/zh-cn /zh-tw /ko /ja 目录与 /en 子页均 404,只留 canonical + x-default
      languages: {
        'x-default': '/docs/workflow',
      },
    },
    openGraph: {
      title: t('meta.workflow.title'),
      description: t('meta.workflow.description'),
      url: `${SITE_URL}/docs/workflow`,
      type: 'article',
      images: [
        { url: '/images/logo.png?v=20261021', width: 1200, height: 630, alt: '智汇 AI 工作流' },
      ],
    },
  }
}

export default function WorkflowDocsPage() {
  return (
    <main className="px-4 mx-auto w-full max-w-5xl py-4">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdHtml(workflowJsonLd) }}
      />

      {/* Hero */}
      <header className="space-y-4 text-center">
        <div className="inline-flex items-center gap-2 rounded border border-stroke-default bg-card px-3 py-1 text-label font-medium text-muted-foreground">
          <Zap className="h-3.5 w-3.5" />
          工作流编排
        </div>
        <h1 className="text-display min-[768px]:text-4xl min-[1024px]:text-5xl font-bold tracking-tight">
          工作流编排完整指南
        </h1>
        <p className="mx-auto max-w-3xl text-base text-muted-foreground min-[768px]:text-lg">
          可视化节点画布,可视化编排复杂 AI 流程。 触发器 + 条件分支 + 循环 + 并行 +
          子流程,无需写代码也能搭出企业级 AI Pipeline。
        </p>
      </header>

      {/* 什么是工作流 */}
      <section id="what-is-workflow" className="mt-16 space-y-6">
        <h2 className="page-title">什么是工作流?</h2>
        <div className="rounded-lg border border-stroke-default bg-card p-3 space-y-3">
          <p className="font-[weight:inherit] text-body text-muted-foreground">
            <strong>工作流(Workflow)</strong>是把多个 AI 能力(对话 / 检索 / 工具调用 / 模型调用)
            按特定逻辑串联起来,完成单次对话无法完成的复杂任务。
          </p>
          <p className="font-[weight:inherit] text-body text-muted-foreground">适用场景:</p>
          <ul className="font-[weight:inherit] ml-4 list-disc space-y-1 text-body text-muted-foreground">
            <li>
              <strong>多步骤任务</strong>:客服分流 → 工单创建 → 知识库检索 → 回复 → 满意度回访
            </li>
            <li>
              <strong>定时任务</strong>:每天 9 点抓取行业新闻 → AI 摘要 → 推送企业微信
            </li>
            <li>
              <strong>事件驱动</strong>:GitHub PR 创建 → 代码审查 Agent → 评论结果 → 通知 Slack
            </li>
            <li>
              <strong>批处理</strong>:批量翻译 100 篇文章 → 校对 → 生成摘要 → 归档
            </li>
            <li>
              <strong>人工协同</strong>:AI 起草 → 等待人工审核 → 修改 → 发布
            </li>
          </ul>
        </div>
      </section>

      {/* 节点类型 */}
      <section id="nodes" className="mt-16 space-y-6">
        <h2 className="page-title">节点类型</h2>
        <div className="grid grid-cols-1 gap-4 min-[768px]:grid-cols-2">
          <div className="rounded-lg border border-stroke-default bg-card p-3">
            <p className="section-title-sm">
              <Zap className="mr-1 inline h-4 w-4" />
              触发器(Trigger)
            </p>
            <ul className="font-[weight:inherit] mt-2 ml-4 list-disc space-y-1 text-body text-muted-foreground">
              <li>
                <strong>Manual</strong>:手动点击"运行"触发
              </li>
              <li>
                <strong>Schedule</strong>:Cron 定时(如每天 9 点)
              </li>
              <li>
                <strong>Webhook</strong>:HTTP POST 触发(外部系统调用)
              </li>
              <li>
                <strong>Message</strong>:IM 消息触发(飞书/钉钉/Slack)
              </li>
              <li>
                <strong>File Watch</strong>:文件变更触发(S3/OSS/本地)
              </li>
            </ul>
          </div>
          <div className="rounded-lg border border-stroke-default bg-card p-3">
            <p className="section-title-sm">
              <Bot className="mr-1 inline h-4 w-4" />
              AI 节点
            </p>
            <ul className="font-[weight:inherit] mt-2 ml-4 list-disc space-y-1 text-body text-muted-foreground">
              <li>
                <strong>Chat</strong>:LLM 对话(单轮 / 多轮)
              </li>
              <li>
                <strong>RAG</strong>:知识库检索 + 生成
              </li>
              <li>
                <strong>Agent</strong>:调用已有 Agent
              </li>
              <li>
                <strong>Embedding</strong>:向量化
              </li>
              <li>
                <strong>Vision</strong>:图像理解
              </li>
              <li>
                <strong>TTS / STT</strong>:语音合成 / 识别
              </li>
            </ul>
          </div>
          <div className="rounded-lg border border-stroke-default bg-card p-3">
            <p className="section-title-sm">
              <Wrench className="mr-1 inline h-4 w-4" />
              工具节点
            </p>
            <ul className="font-[weight:inherit] mt-2 ml-4 list-disc space-y-1 text-body text-muted-foreground">
              <li>
                <strong>HTTP Request</strong>:调用任意 API
              </li>
              <li>
                <strong>MCP Tool</strong>:调用 MCP Server 工具
              </li>
              <li>
                <strong>Code</strong>:执行 JS / Python 代码
              </li>
              <li>
                <strong>Database</strong>:SQL 查询
              </li>
              <li>
                <strong>File</strong>:读写文件(S3/OSS/本地)
              </li>
            </ul>
          </div>
          <div className="rounded-lg border border-stroke-default bg-card p-3">
            <p className="section-title-sm">
              <GitBranch className="mr-1 inline h-4 w-4" />
              控制流节点
            </p>
            <ul className="font-[weight:inherit] mt-2 ml-4 list-disc space-y-1 text-body text-muted-foreground">
              <li>
                <strong>If</strong>:条件分支(if / else if / else)
              </li>
              <li>
                <strong>Switch</strong>:多分支选择
              </li>
              <li>
                <strong>Loop</strong>:循环(foreach / while)
              </li>
              <li>
                <strong>Parallel</strong>:并行执行多分支
              </li>
              <li>
                <strong>Wait</strong>:等待(定时 / 事件 / 人工)
              </li>
              <li>
                <strong>Sub-workflow</strong>:调用子工作流
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* 创建工作流 */}
      <section id="create-workflow" className="mt-16 space-y-6">
        <h2 className="page-title">创建第一个工作流</h2>
        <div className="rounded-lg border border-stroke-default bg-card p-3 space-y-4">
          <p className="font-[weight:inherit] text-body text-muted-foreground">
            示例:<strong>每日行业新闻 AI 摘要推送</strong>
          </p>
          <CodeBlock
            language="text"
            code={`┌─────────────┐    ┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│ Schedule    │ →  │ HTTP        │ →  │ AI 摘要     │ →  │ 推送        │
│ 每天 9:00   │    │ 抓取新闻 API │    │ GPT-4o 总结 │    │ 飞书/微信    │
└─────────────┘    └──────────────┘    └──────────────┘    └──────────────┘
                          ↓
                    ┌──────────────┐
                    │ If          │
                    │ 新闻 > 10 条 │ → 是 → 跑批
                    │              │ → 否 → 跳过
                    └──────────────┘`}
          />
          <ol className="font-[weight:inherit] ml-4 list-decimal space-y-2 text-body text-muted-foreground">
            <li>
              访问{' '}
              <a href="https://www.aizhs.top/workflows" className="text-primary underline">
                工作流页面
              </a>
              ,点击"新建工作流"
            </li>
            <li>
              拖入 <strong>Schedule</strong> 节点,设置 Cron:{' '}
              <code className="rounded bg-muted px-1">0 9 * * *</code>
            </li>
            <li>
              拖入 <strong>HTTP Request</strong> 节点,配置新闻 API URL
            </li>
            <li>
              拖入 <strong>If</strong> 节点,条件:
              <code className="rounded bg-muted px-1">data.length &gt; 10</code>
            </li>
            <li>
              拖入 <strong>AI</strong> 节点,选模型 GPT-4o,Prompt: "总结以下新闻为 3 条要点"
            </li>
            <li>
              拖入 <strong>HTTP Request</strong> 节点,POST 到飞书 Webhook
            </li>
            <li>连接节点,点击"测试运行"验证</li>
            <li>保存 + 启用</li>
          </ol>
        </div>
      </section>

      {/* 高级特性 */}
      <section id="advanced" className="mt-16 space-y-6">
        <h2 className="page-title">高级特性</h2>
        <div className="space-y-4">
          <div className="rounded-lg border border-stroke-default bg-card p-3">
            <h3 className="section-title">
              <Split className="mr-1.5 inline h-5 w-5" />
              并行执行
            </h3>
            <p className="font-[weight:inherit] mt-2 text-body text-muted-foreground">
              多个独立分支同时执行,等所有分支完成后再汇聚 — 显著降低延迟。
            </p>
            <CodeBlock
              language="text"
              code={`Parallel:
  ├─ AI 翻译(英文)  ─┐
  ├─ AI 翻译(日文)  ─┤→ 汇总 → 发布
  ├─ AI 翻译(韩文)  ─┤
  └─ AI 翻译(法文)  ─┘
# 4 个翻译并行,总耗时 = max(单次)而非 sum`}
            />
          </div>

          <div className="rounded-lg border border-stroke-default bg-card p-3">
            <h3 className="section-title">
              <RefreshCw className="mr-1.5 inline h-5 w-5" />
              循环 + 批处理
            </h3>
            <p className="font-[weight:inherit] mt-2 text-body text-muted-foreground">
              Foreach 循环处理数组,自动限流避免触发 API Rate Limit。
            </p>
            <CodeBlock
              language="text"
              code={`Loop (foreach articles):
  ├─ AI 摘要
  ├─ AI 分类
  └─ 写入数据库
# concurrency: 5  # 并发 5 个,避免限流`}
            />
          </div>

          <div className="rounded-lg border border-stroke-default bg-card p-3">
            <h3 className="section-title">
              <Puzzle className="mr-1.5 inline h-5 w-5" />
              子工作流
            </h3>
            <p className="font-[weight:inherit] mt-2 text-body text-muted-foreground">
              把常用流程封装为子工作流,主工作流调用 — 复用 + 维护性强。
            </p>
            <CodeBlock
              language="text"
              code={`主工作流:
  ├─ 子工作流: "通用翻译"(输入文本,输出译文)
  ├─ 子工作流: "通用摘要"(输入文本,输出摘要)
  └─ 子工作流: "通用分类"(输入文本,输出标签)

# 修改"通用翻译"一处,所有引用它的主工作流自动生效`}
            />
          </div>

          <div className="rounded-lg border border-stroke-default bg-card p-3">
            <h3 className="section-title">
              <PauseCircle className="mr-1.5 inline h-5 w-5" />
              人工审批
            </h3>
            <p className="font-[weight:inherit] mt-2 text-body text-muted-foreground">
              AI 起草后暂停,等待人工审批通过后继续执行 — 关键场景必备。
            </p>
            <CodeBlock
              language="text"
              code={`Wait (human approval):
  - 通知: 飞书审批消息
  - 超时: 24h 未审批自动拒绝
  - 通过: 继续发布
  - 拒绝: 进入"拒绝"分支`}
            />
          </div>
        </div>
      </section>

      {/* 监控 */}
      <section id="monitoring" className="mt-16 space-y-6">
        <h2 className="page-title">监控与调试</h2>
        <div className="rounded-lg border border-stroke-default bg-card p-3 space-y-3">
          <ul className="font-[weight:inherit] ml-4 list-disc space-y-2 text-body text-muted-foreground">
            <li>
              <strong>实时执行日志</strong>:每个节点的输入 / 输出 / 耗时 / 状态实时显示
            </li>
            <li>
              <strong>断点调试</strong>:在任意节点设置断点,单步执行查看中间结果
            </li>
            <li>
              <strong>历史记录</strong>:每次执行完整快照,可回放复现问题
            </li>
            <li>
              <strong>错误重试</strong>:节点失败自动重试 3 次(可配),仍失败则告警
            </li>
            <li>
              <strong>性能分析</strong>:瓶颈节点自动标红,提示优化
            </li>
            <li>
              <strong>告警</strong>:失败 / 超时 / 死循环自动通知 Admin
            </li>
          </ul>
        </div>
      </section>

      {/* 下一步 */}
      <section className="mt-16 rounded-lg border border-stroke-default bg-gradient-to-br from-primary/5 to-primary/10 p-3">
        <h2 className="section-title">下一步</h2>
        <div className="mt-3 grid grid-cols-1 gap-3 min-[768px]:grid-cols-3">
          <Link
            href="/docs/agent"
            className="font-[weight:inherit] rounded-lg border border-stroke-default bg-card p-3 text-body hover:bg-accent"
          >
            <Bot className="mr-1 inline h-4 w-4" />
            Agent 开发 →<br />
            <span className="font-[weight:inherit] text-label text-muted-foreground">
              工作流内嵌 Agent 节点
            </span>
          </Link>
          <Link
            href="/docs/mcp"
            className="font-[weight:inherit] rounded-lg border border-stroke-default bg-card p-3 text-body hover:bg-accent"
          >
            <Plug className="mr-1 inline h-4 w-4" />
            MCP 工具集成 →<br />
            <span className="font-[weight:inherit] text-label text-muted-foreground">
              工作流调用 MCP 工具
            </span>
          </Link>
          <Link
            href="/docs/api"
            className="font-[weight:inherit] rounded-lg border border-stroke-default bg-card p-3 text-body hover:bg-accent"
          >
            <Wrench className="mr-1 inline h-4 w-4" />
            API 参考 →<br />
            <span className="font-[weight:inherit] text-label text-muted-foreground">
              通过 API 触发工作流
            </span>
          </Link>
        </div>
      </section>
    </main>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
