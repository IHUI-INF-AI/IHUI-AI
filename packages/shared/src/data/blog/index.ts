// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 本文件由 scripts/sync-blog-data.mjs 从 docs/blog/*.md 自动生成，请勿手改。
// 内容改动请编辑 docs/blog 下的 Markdown 后重新运行生成脚本（Web 与 RN 共用这一份）。

export interface BlogPostMeta {
  slug: string
  title: string
  date: string
  tags: string[]
  category: string
  description: string
  readMinutes: number
  charCount: number
}

export interface BlogPost extends BlogPostMeta {
  content: string
}

export const BLOG_POSTS: BlogPost[] = [
  {
    "slug": "monorepo-8-platforms-turborepo-pnpm",
    "title": "Monorepo 8 端同步开发:Turborepo + pnpm Workspace 实战",
    "date": "2026-07-27",
    "tags": [
      "Monorepo",
      "Turborepo",
      "pnpm",
      "Multi-platform",
      "Build",
      "DevOps"
    ],
    "category": "工程实践",
    "description": "用 Turborepo + pnpm Workspace 管理 8 端 monorepo(web/api/ai-service/cli/desktop/extension/mobile/miniapp),包含构建编排、依赖管理、CI 优化。",
    "readMinutes": 5,
    "charCount": 13586,
  },
  {
    "slug": "litellm-adapter-176-llms-unified",
    "title": "LiteLLM 适配 176 个大模型:构建统一 LLM Gateway 实践",
    "date": "2026-07-27",
    "tags": [
      "LiteLLM",
      "LLM Gateway",
      "OpenAI",
      "Multi-model",
      "Cost Optimization",
      "Python"
    ],
    "category": "AI 工程",
    "description": "用 LiteLLM 统一适配 176 个大模型(OpenAI/Anthropic/Gemini/DeepSeek/Qwen/GLM/豆包/Kimi/Ollama),构建生产级 LLM Gateway。",
    "readMinutes": 7,
    "charCount": 15966,
  },
  {
    "slug": "langgraph-agent-orchestration-patterns",
    "title": "LangGraph Agent 编排模式:6 种生产级 Multi-Agent 架构",
    "date": "2026-07-27",
    "tags": [
      "LangGraph",
      "LangChain",
      "Multi-Agent",
      "Orchestration",
      "State Machine",
      "Python"
    ],
    "category": "AI 工程",
    "description": "用 LangGraph 实现 6 种生产级 multi-agent 编排模式:序列 / 并行 / 路由 / 协作 / 监督 / 层级,含完整代码示例。",
    "readMinutes": 8,
    "charCount": 16110,
  },
  {
    "slug": "multi-tenant-rls-postgresql-drizzle",
    "title": "PostgreSQL 多租户行级安全:340 张表的生产级 RLS 实践",
    "date": "2026-07-27",
    "tags": [
      "PostgreSQL",
      "RLS",
      "Multi-tenant",
      "Drizzle ORM",
      "SaaS",
      "Security"
    ],
    "category": "后端架构",
    "description": "用 Drizzle ORM + PostgreSQL RLS 实现 340 张表的多租户行级隔离,包含策略设计、性能调优、迁移管理实战。",
    "readMinutes": 8,
    "charCount": 15523,
  },
  {
    "slug": "mcp-protocol-implementation-guide",
    "title": "MCP 协议实现指南:从零构建生产级 AI 工具生态",
    "date": "2026-07-27",
    "tags": [
      "MCP",
      "Model Context Protocol",
      "AI Tools",
      "Anthropic",
      "Claude",
      "Integration"
    ],
    "category": "AI 工程",
    "description": "深入解析 Model Context Protocol (MCP) 协议设计、server/client 实现、与 LangGraph 集成模式,包含 IHUI-AI 实战经验。",
    "readMinutes": 9,
    "charCount": 19932,
  },
  {
    "slug": "open-source-saas-monetization",
    "title": "开源项目的 7 种 SaaS 变现模式:从 Open Core 到 API 计费",
    "date": "2026-07-27",
    "tags": [
      "开源变现",
      "SaaS 订阅",
      "open core",
      "商业化",
      "Apache 2.0 商用"
    ],
    "category": "开源商业化",
    "description": "开源不是免费。本文系统梳理 7 种被验证过的开源项目 SaaS 变现模式,从 Open Core、托管 SaaS、企业版到 API 计费、市场抽成、咨询定制、认证培训,并拆解 IHUI-AI 的实践组合。",
    "readMinutes": 3,
    "charCount": 4059,
  },
  {
    "slug": "ai-agent-marketplace-design",
    "title": "AI Agent 市场设计:让 Agent 像 App 一样被交易与编排",
    "date": "2026-07-27",
    "tags": [
      "AI Agent",
      "Agent 市场",
      "Agent 交易",
      "Agent 编排",
      "LangGraph Agent"
    ],
    "category": "AI 产品",
    "description": "AI Agent 不再是写死在某个产品里的功能,而是可以被定价、上架、订阅、编排的数字商品。本文拆解 Agent 市场的产品设计与 IHUI-AI 的市场架构。",
    "readMinutes": 3,
    "charCount": 4917,
  },
  {
    "slug": "multi-end-architecture-design",
    "title": "8 端同源架构设计模式:Monorepo + 共享包的工程方法论",
    "date": "2026-07-27",
    "tags": [
      "多端架构",
      "Monorepo",
      "Turborepo",
      "同源代码",
      "跨端开发",
      "8 端"
    ],
    "category": "前端架构",
    "description": "用 pnpm workspace + Turborepo 把 Web/API/AI-service/桌面/扩展/移动/小程序/CLI 8 端代码合并到同一仓库,本文拆解端特定隔离、共享契约、构建优化三类设计模式。",
    "readMinutes": 3,
    "charCount": 5162,
  },
  {
    "slug": "rag-knowledge-base-implementation",
    "title": "RAG 知识库从零到一实现:5 步把文档变成可对话的 AI 大脑",
    "date": "2026-07-27",
    "tags": [
      "RAG",
      "检索增强生成",
      "向量数据库",
      "知识库",
      "embedding",
      "RAG 架构"
    ],
    "category": "AI 工程",
    "description": "从文档解析、chunking、向量嵌入、检索策略到引用追溯,完整拆解一个生产级 RAG 知识库的 5 步实现,内含 IHUI-AI 的工程实践代码片段。",
    "readMinutes": 3,
    "charCount": 4464,
  },
  {
    "slug": "mcp-protocol-deep-dive",
    "title": "MCP 协议深度解析:从 Function Call 到通用工具调用标准",
    "date": "2026-07-27",
    "tags": [
      "MCP",
      "Model Context Protocol",
      "AI 工具集成",
      "Anthropic MCP",
      "MCP server"
    ],
    "category": "AI 协议",
    "description": "深度剖析 Model Context Protocol 协议设计理念、JSON-RPC 传输层、与 OpenAI Function Call 的本质差异,以及 IHUI-AI 如何同时实现 MCP 客户端与服务端。",
    "readMinutes": 3,
    "charCount": 4056,
  },
  {
    "slug": "open-source-monetization",
    "title": "开源项目如何挣钱:IHUI AI 的 7 大盈利模式设计",
    "date": "2026-07-26",
    "tags": [
      "AI",
      "开源",
      "商业化",
      "SaaS",
      "创业"
    ],
    "category": "AI 商业",
    "description": "Apache 2.0 开源 + SaaS 订阅 + 私有化 + API 计费 + 企业定制 + Agent 市场分成 + 培训认证,IHUI AI 的 7 大盈利模式实战设计。",
    "readMinutes": 6,
    "charCount": 11254,
  },
  {
    "slug": "rag-knowledge-base-pgvector",
    "title": "从 0 到 1 构建企业级 RAG 知识库:pgvector + 文档切片 + 混合检索",
    "date": "2026-07-26",
    "tags": [
      "AI",
      "RAG",
      "pgvector",
      "PostgreSQL",
      "开源"
    ],
    "category": "AI 工程",
    "description": "用 PostgreSQL + pgvector 构建企业级 RAG 知识库,IHUI AI 实战分享智能切片、混合检索(向量+全文+重排)与引用溯源。",
    "readMinutes": 7,
    "charCount": 15731,
  },
  {
    "slug": "mcp-protocol-integration",
    "title": "MCP 协议集成实战:让 AI Agent 调用任意工具",
    "date": "2026-07-26",
    "tags": [
      "AI",
      "MCP",
      "Agent",
      "LangGraph",
      "开源"
    ],
    "category": "AI 工程",
    "description": "用 Model Context Protocol 标准化 AI Agent 工具调用,IHUI AI 实战分享 MCP server 架构、工具注册、权限控制与沙箱执行。",
    "readMinutes": 5,
    "charCount": 12677,
  },
  {
    "slug": "176-models-unified-dispatch",
    "title": "176 大模型统一调度:LiteLLM + LangGraph 如何让 OpenAI/Claude/Qwen/DeepSeek 一键切换",
    "date": "2026-07-26",
    "tags": [
      "AI",
      "LLM",
      "LangGraph",
      "LiteLLM",
      "开源"
    ],
    "category": "AI 工程",
    "description": "用 LiteLLM 统一 176 个大模型接口 + LangGraph 编排多步推理,IHUI AI 实战分享模型字典化、自动路由、降级策略与成本控制。",
    "readMinutes": 5,
    "charCount": 11729,
  },
  {
    "slug": "8-ends-same-source-architecture",
    "title": "8 端同源架构:一个 TypeScript Monorepo 如何同时输出 Web/API/CLI/Desktop/Extension/Mobile/Miniapp",
    "date": "2026-07-26",
    "tags": [
      "AI",
      "LLM",
      "TypeScript",
      "Monorepo",
      "开源"
    ],
    "category": "AI 工程",
    "description": "用 pnpm workspace + Turborepo 在一个仓库里同时交付 8 个端,IHUI AI 实战分享 340 表 / 144 迁移 / 1300+ API 的同源架构设计。",
    "readMinutes": 4,
    "charCount": 10485,
  }
] as BlogPost[]

const POST_BY_SLUG = new Map(BLOG_POSTS.map((post) => [post.slug, post]))

export function listBlogPosts(): BlogPostMeta[] {
  return BLOG_POSTS.map(({ content: _content, ...meta }) => meta)
}

export function getBlogPost(slug: string): BlogPost | null {
  return POST_BY_SLUG.get(slug) ?? null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
