module.exports=[658456,a=>{"use strict";var b=a.i(617804),c=a.i(822383),d=a.i(100291),e=a.i(253871),f=a.i(175815),g=a.i(419925),h=a.i(141942);let i={"@context":"https://schema.org","@graph":[{"@type":"TechArticle","@id":"https://aizhs.top/docs/agent#article",headline:"智汇 AI Agent 开发指南",description:"可视化编排 + 模板开发 + 最佳实践。从 0 搭建企业级 AI Agent,含提示词工程、工具集成、知识库挂载、六端发布。",author:{"@id":"https://aizhs.top/#organization"},publisher:{"@id":"https://aizhs.top/#organization"},datePublished:"2024-01-01",dateModified:"2026-08-01",proficiencyLevel:"Intermediate"},{"@type":"BreadcrumbList","@id":"https://aizhs.top/docs/agent#breadcrumb",itemListElement:[{"@type":"ListItem",position:1,name:"首页",item:"https://aizhs.top"},{"@type":"ListItem",position:2,name:"文档",item:"https://aizhs.top/docs"},{"@type":"ListItem",position:3,name:"Agent 开发",item:"https://aizhs.top/docs/agent"}]}]};async function j(){let a=await (0,c.f)("docs");return{title:a("meta.agent.title"),description:a("meta.agent.description"),alternates:{canonical:"/docs/agent",languages:{"x-default":"/docs/agent"}},openGraph:{title:a("meta.agent.title"),description:a("meta.agent.description"),url:"https://aizhs.top/docs/agent",type:"article"}}}a.s(["default",0,function(){return(0,b.jsxs)("div",{className:"px-4 space-y-4 py-4",children:[(0,b.jsx)("script",{type:"application/ld+json",dangerouslySetInnerHTML:{__html:(0,h.f)(i)}}),(0,b.jsxs)("section",{id:"structure",className:"space-y-6",children:[(0,b.jsx)("h2",{className:"text-display font-bold tracking-tight",children:"Agent 的核心结构"}),(0,b.jsxs)("div",{className:"rounded-lg border bg-card p-3 space-y-3",children:[(0,b.jsx)("p",{className:"font-[weight:inherit] text-body text-muted-foreground",children:"一个完整的 Agent 由 6 部分组成:"}),(0,b.jsxs)("ol",{className:"font-[weight:inherit] ml-4 list-decimal space-y-2 text-body text-muted-foreground",children:[(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"System Prompt(系统提示词)"}),":定义 Agent 的人格、能力边界、输出格式"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"Model(模型)"}),":选择 LLM(GPT-4o / Claude / Qwen 等),可配置 fallback"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"Knowledge(知识库)"}),":挂载 RAG 知识库,Agent 自动检索"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"Tools(工具)"}),":MCP Server + 内置工具(搜索/代码执行/文件读写)"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"Workflow(工作流)"}),":n8n 风格节点编排(可选,复杂场景)"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"Memory(记忆)"}),":短期(会话内)+ 长期(跨会话用户画像)"]})]})]})]}),(0,b.jsxs)("section",{id:"visual",className:"mt-16 space-y-6",children:[(0,b.jsx)("h2",{className:"text-display font-bold tracking-tight",children:"可视化编排(零代码)"}),(0,b.jsxs)("div",{className:"rounded-lg border bg-card p-3 space-y-4",children:[(0,b.jsx)("p",{className:"font-[weight:inherit] text-body text-muted-foreground",children:"适合非开发者:产品经理、运营、客服、教师都能搭建 Agent。"}),(0,b.jsxs)("ol",{className:"font-[weight:inherit] ml-4 list-decimal space-y-2 text-body text-muted-foreground",children:[(0,b.jsxs)("li",{children:["进入"," ",(0,b.jsx)("a",{href:"https://aizhs.top/agent-workbench",className:"text-primary underline",children:"Agent 工作台"}),",点击「新建 Agent」"]}),(0,b.jsx)("li",{children:"填写基本信息:名称、头像、描述、分类"}),(0,b.jsx)("li",{children:"编写 System Prompt(可从 200+ 模板选择)"}),(0,b.jsx)("li",{children:"选择模型(默认 GPT-4o,可切换 Claude/Gemini/Qwen)"}),(0,b.jsx)("li",{children:"挂载知识库(可选,支持多个)"}),(0,b.jsx)("li",{children:"添加工具(MCP Server,可选多个)"}),(0,b.jsx)("li",{children:"测试对话,调整 Prompt"}),(0,b.jsx)("li",{children:"点击「发布」,选择目标端(Web/桌面/小程序/插件/移动/CLI)"})]})]})]}),(0,b.jsxs)("section",{id:"prompt",className:"mt-16 space-y-6",children:[(0,b.jsx)("h2",{className:"text-display font-bold tracking-tight",children:"提示词工程最佳实践"}),(0,b.jsxs)("div",{className:"rounded-lg border bg-card p-3 space-y-4",children:[(0,b.jsx)("h3",{className:"text-lg font-semibold",children:"CRISPE 框架"}),(0,b.jsxs)("ul",{className:"font-[weight:inherit] ml-4 list-disc space-y-1 text-body text-muted-foreground",children:[(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"C"}),"apacity(能力):明确 Agent 能做什么、不能做什么"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"R"}),'ole(角色):设定身份("你是一位资深数据分析师")']}),(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"I"}),"nstruction(指令):具体任务步骤"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"S"}),"uggestion(建议):输出风格、格式约束"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"P"}),"ersonality(个性):语气、口吻"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"E"}),"xperiment(实验):Few-shot 示例"]})]}),(0,b.jsx)("h3",{className:"text-lg font-semibold pt-4",children:"示例:客服 Agent"}),(0,b.jsx)(g.CodeBlock,{language:"markdown",code:`# System Prompt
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
- get_user_info: 查询用户账户状态(需用户授权)`})]})]}),(0,b.jsxs)("section",{id:"templates",className:"mt-16 space-y-6",children:[(0,b.jsx)("h2",{className:"text-display font-bold tracking-tight",children:"模板开发(高级)"}),(0,b.jsxs)("div",{className:"rounded-lg border bg-card p-3 space-y-4",children:[(0,b.jsx)("p",{className:"font-[weight:inherit] text-body text-muted-foreground",children:"模板 = 可复用的 Agent 配置(Prompt + 工具 + 知识库 + 工作流),用户一键 fork 后自定义。"}),(0,b.jsx)(g.CodeBlock,{language:"ts",code:`// templates/my-agent.template.ts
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
})`})]})]}),(0,b.jsxs)("section",{id:"publish",className:"mt-16 space-y-6",children:[(0,b.jsx)("h2",{className:"text-display font-bold tracking-tight",children:"发布与变现"}),(0,b.jsxs)("div",{className:"grid gap-4 min-[768px]:grid-cols-2",children:[(0,b.jsxs)("div",{className:"rounded-lg border bg-card p-3",children:[(0,b.jsxs)("h3",{className:"flex items-center text-lg font-semibold",children:[(0,b.jsx)(e.f,{className:"mr-1.5 inline h-5 w-5"}),"六端发布"]}),(0,b.jsxs)("ul",{className:"font-[weight:inherit] ml-4 mt-2 list-disc space-y-1 text-body text-muted-foreground",children:[(0,b.jsx)("li",{children:"Web(主入口,PWA 离线)"}),(0,b.jsx)("li",{children:"桌面(Windows/macOS/Linux)"}),(0,b.jsx)("li",{children:"小程序(微信/支付宝/抖音)"}),(0,b.jsx)("li",{children:"浏览器插件"}),(0,b.jsx)("li",{children:"移动 App(iOS/Android)"}),(0,b.jsx)("li",{children:"CLI(脚本/CI-CD)"})]})]}),(0,b.jsxs)("div",{className:"rounded-lg border bg-card p-3",children:[(0,b.jsxs)("h3",{className:"flex items-center text-lg font-semibold",children:[(0,b.jsx)(f.f,{className:"mr-1.5 inline h-5 w-5"}),"变现模式"]}),(0,b.jsxs)("ul",{className:"font-[weight:inherit] ml-4 mt-2 list-disc space-y-1 text-body text-muted-foreground",children:[(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"免费"}),":引流,积累用户"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"按次付费"}),":¥0.1-1/次,用户买积分"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"订阅制"}),":¥29/月,无限使用"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"企业私有化"}),":定制报价,数据私有"]}),(0,b.jsxs)("li",{children:[(0,b.jsx)("strong",{children:"分成"}),":平台抽 10%,作者得 90%"]})]})]})]})]}),(0,b.jsxs)("section",{className:"mt-16 rounded-lg border bg-gradient-to-br from-primary/5 to-primary/10 p-3 text-center",children:[(0,b.jsx)("h2",{className:"text-display font-bold tracking-tight",children:"下一步"}),(0,b.jsxs)("div",{className:"mt-6 flex flex-wrap items-center justify-center gap-3",children:[(0,b.jsx)(d.default,{href:"/docs/rag",className:"rounded-lg bg-cta px-4 py-2 text-body font-medium text-cta-foreground hover:bg-cta/90",children:"知识库 RAG"}),(0,b.jsx)(d.default,{href:"/docs/workflow",className:"rounded-lg border bg-card px-4 py-2 text-body font-medium hover:bg-accent",children:"工作流编排"}),(0,b.jsx)(d.default,{href:"/docs/mcp",className:"rounded-lg border bg-card px-4 py-2 text-body font-medium hover:bg-accent",children:"MCP 工具"})]})]})]})},"generateMetadata",0,j])},364080,function(a){a.n(a.i(658456))}];