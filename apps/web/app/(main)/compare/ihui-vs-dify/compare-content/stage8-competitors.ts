// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { CellValue, CompetitorConfig } from './types'

function row(
  dimension: string,
  ihui: CellValue,
  competitor: CellValue,
  ihuiDetail?: string,
  competitorDetail?: string,
): CompetitorConfig['rows'][number] {
  return { dimension, ihui, competitor, ihuiDetail, competitorDetail }
}

function competitor(
  id: CompetitorConfig['id'],
  name: string,
  tagline: string,
  verdict: string,
  rows: CompetitorConfig['rows'],
): CompetitorConfig {
  return { id, name, tagline, verdict, rows }
}

/**
 * 阶段 8/9 补齐：此前 13 个对比页只有路由与 SEO 元信息，COMPETITORS 无配置，
 * 用户点进去看到的是「对比页面开发中」。这里用公开定位整理可核查的对比行，
 * 不写具体价格与未公开参数；能力与报价以各产品官方最新说明为准。
 */
export const stage8Competitors: Partial<
  Record<CompetitorConfig['id'], CompetitorConfig>
> = {
  'qwen-platform': competitor(
    'qwen-platform',
    '通义千问 / 阿里百炼',
    '通义千问是阿里云模型与云上应用平台；IHUI AI 是可私有化、跨模型的全栈 Agent 操作系统',
    '需要通义系列模型 API 时，阿里云百炼是直接选择；需要跨模型路由、私有化、六端分发和完整 Agent 工作台时，IHUI AI 更合适。',
    [
      row('定位', '企业级 Agent 操作系统', '模型平台 + 云上应用开发', 'Agent/知识库/工作流/技能市场一体', '以 Qwen 模型与百炼应用编排为主'),
      row('客户端覆盖', '6 端同源', 'Web 控制台 + API', 'Web/桌面/小程序/扩展/移动/CLI', '以阿里云控制台和 API 调用为主'),
      row('开源与私有化', 'Apache 2.0，可全量自托管', '平台闭源，服务绑定阿里云', '代码、数据、模型路由均可本地部署', '模型有开源版本，平台能力仍以云服务为主'),
      row('模型选择', '30+ 模型可路由', '以通义 Qwen 系列为主', '可接多家云模型与本地模型', '模型族相对单一'),
      row('Agent 与工作流', true, '有限', '内置 Agent、RAG、工作流、技能市场', '百炼提供云上应用编排，偏平台内使用'),
      row('数据主权', '可完全留在自有环境', '数据在阿里云侧', '支持内网/离线部署', '依赖云上租户与网络'),
      row('适用场景', '政企私有化、多端业务系统', '通义模型 API、云上 AI 应用', '一套平台覆盖多业务域', '适合已有阿里云体系的团队'),
    ],
  ),
  'kimi-platform': competitor(
    'kimi-platform',
    'Kimi / 月之暗面',
    'Kimi 是长文本 C 端助手与模型 API；IHUI AI 是可私有化的企业级 Agent 操作系统',
    '长文档阅读、写作和联网问答可以直接用 Kimi；需要组织级 Agent、私有数据和六端业务系统时，IHUI AI 更完整。',
    [
      row('定位', '企业级 Agent 操作系统', 'C 端长文本助手 + 模型 API', 'Agent/知识库/工作流/六端', '长上下文对话、阅读与创作'),
      row('客户端覆盖', '6 端同源', 'Web + APP + API', 'Web/桌面/小程序/扩展/移动/CLI', '以官方 Web/APP 为主'),
      row('开源与私有化', 'Apache 2.0，可自托管', '闭源云服务', '可内网部署并保留数据', '以云上服务为主'),
      row('模型选择', '30+ 模型可路由', '以 Kimi 模型为主', '可接多家云模型与本地模型', '模型选择跟随官方'),
      row('Agent 与工作流', true, '有限', '内置 Agent、RAG、工作流、技能市场', '以长文本问答和联网检索为主'),
      row('组织与权限', true, '有限', '多租户、角色、审计、成本管控', '偏个人与团队协作'),
      row('适用场景', '企业知识库、多端业务系统', '长文档、写作、资料阅读', '可把知识库接到业务流程', '适合个人与轻量团队'),
    ],
  ),
  'deepseek-platform': competitor(
    'deepseek-platform',
    'DeepSeek',
    'DeepSeek 以推理模型和 API 见长；IHUI AI 是把多模型接入企业业务的全栈 Agent 操作系统',
    '需要高性价比推理/代码模型 API 时，DeepSeek 很直接；需要跨模型、私有化、六端和完整 Agent 工作台时，IHUI AI 更合适。',
    [
      row('定位', '企业级 Agent 操作系统', '模型 API + C 端对话', 'Agent/知识库/工作流/六端', '以推理与代码模型能力为主'),
      row('客户端覆盖', '6 端同源', 'Web/APP + API', 'Web/桌面/小程序/扩展/移动/CLI', '以官方入口和 API 为主'),
      row('开源与私有化', 'Apache 2.0，可自托管', '官方平台为云服务，部分权重开源', '平台与业务数据可本地部署', '可自行部署开源权重，但无官方一体化 Agent OS'),
      row('模型选择', '30+ 模型可路由', '以 DeepSeek 系列为主', '可接多家云模型与本地模型', '模型族相对集中'),
      row('Agent 与工作流', true, '有限', '内置 Agent、RAG、工作流、技能市场', '以模型调用和对话为主'),
      row('业务域覆盖', true, '有限', '教育、内容、电商、企业中台等', '偏通用推理与代码场景'),
      row('适用场景', '企业多业务 Agent 平台', '推理、代码、低成本模型 API', '可把模型能力接到真实业务', '适合开发者直接调 API'),
    ],
  ),
  'zapier-ai': competitor(
    'zapier-ai',
    'Zapier AI',
    'Zapier 强在跨 SaaS 自动化；IHUI AI 是 AI 原生、可私有化的全栈 Agent 操作系统',
    '已有大量 SaaS 且只需要触发-动作自动化时，Zapier 很成熟；需要 Agent 编排、知识库、私有化和六端业务系统时，IHUI AI 更完整。',
    [
      row('定位', 'AI 原生全栈 Agent OS', '跨 SaaS 自动化平台', 'Agent/知识库/工作流/技能市场', '以触发器和动作连接 SaaS'),
      row('集成方式', true, '强', '内置连接器 + 开放 API + 自定义工具', '数千个 SaaS 连接器是核心优势'),
      row('工作流能力', true, '强', 'Agent 工作流、人工确认、条件分支', '以线性触发-动作和自动化为主'),
      row('AI Agent', true, '有限', '多 Agent、工具调用、记忆、知识库', 'AI 主要用于增强自动化步骤'),
      row('私有化', true, false, '可全量自托管', '以云服务为主'),
      row('客户端覆盖', '6 端同源', 'Web 为主', 'Web/桌面/小程序/扩展/移动/CLI', '以 Web 控制台为主'),
      row('适用场景', '企业 AI 业务系统', '跨 SaaS 数据同步与自动化', '同一平台管理 Agent 与业务', '适合已有成熟 SaaS 栈的团队'),
    ],
  ),
  'relevance-ai': competitor(
    'relevance-ai',
    'Relevance AI',
    'Relevance AI 提供云端 AI Workforce；IHUI AI 是可私有化、六端同源的全栈 Agent 操作系统',
    '想快速搭建云端 AI 员工时，Relevance AI 上手快；需要数据主权、私有化、多端交付和完整业务工作台时，IHUI AI 更合适。',
    [
      row('定位', '全栈 Agent 操作系统', '云端 AI Workforce / Agent 平台', 'Agent/知识库/工作流/技能市场', '以云端 AI 员工和工具编排为主'),
      row('Agent 构建', true, '强', '多 Agent、工具、记忆、知识库', '提供可视化 Agent 与团队编排'),
      row('模型选择', '30+ 模型可路由', '以平台支持的第三方模型为主', '可接多家云模型与本地模型', '模型选择受平台集成范围影响'),
      row('私有化', true, false, '可全量自托管', '以云服务为主'),
      row('客户端覆盖', '6 端同源', 'Web 为主', 'Web/桌面/小程序/扩展/移动/CLI', '以 Web 工作台为主'),
      row('组织与权限', true, '有限', '多租户、角色、审计、成本管控', '团队协作以平台账号体系为主'),
      row('适用场景', '企业多业务 Agent 平台', '销售、营销、运营 AI 员工', '可把 Agent 接到自有业务系统', '适合快速上线云端 AI 团队'),
    ],
  ),
  'stack-ai': competitor(
    'stack-ai',
    'Stack AI',
    'Stack AI 偏企业 AI 编排；IHUI AI 是覆盖 Agent、知识库、工作流与六端交付的全栈操作系统',
    '已有企业数据与合规体系、只需要云端 AI 编排时，Stack AI 可用；需要私有化、跨模型、六端业务系统时，IHUI AI 更完整。',
    [
      row('定位', '全栈 Agent 操作系统', '企业 AI 编排平台', 'Agent/知识库/工作流/技能市场', '以企业知识库和流程编排为主'),
      row('工作流', true, '强', 'Agent 工作流、人工确认、条件分支', '提供企业级 AI 工作流编排'),
      row('部署方式', true, '有限', '可本地/私有云/公有云', '以云上和企业租户为主'),
      row('模型选择', '30+ 模型可路由', '以平台接入的模型为主', '可接多家云模型与本地模型', '模型范围跟随平台集成'),
      row('客户端覆盖', '6 端同源', 'Web 为主', 'Web/桌面/小程序/扩展/移动/CLI', '以 Web 控制台为主'),
      row('生态与扩展', true, '有限', '技能市场、开放 API、插件', '以企业系统集成为主'),
      row('适用场景', '政企私有化、多业务系统', '企业知识库问答与流程自动化', '一套平台覆盖多个业务域', '适合已有云上 AI 预算的团队'),
    ],
  ),
  'claude-code': competitor(
    'claude-code',
    'Claude Code',
    'Claude Code 是终端内的 AI 编程 Agent；IHUI AI 是覆盖业务、知识与六端交付的全栈 AI 操作系统',
    '只做代码库内开发时，Claude Code 的终端体验很强；需要业务 Agent、知识库、私有化和多端交付时，IHUI AI 覆盖更广。',
    [
      row('定位', '全栈 AI 操作系统', '终端内 AI 编程 Agent', '业务 Agent + 知识库 + 工作流 + 六端', '以代码理解、修改和命令执行为主'),
      row('代码能力', true, '强', '可调用代码工具与工程 Agent', '终端内读写代码、运行命令是核心长项'),
      row('项目上下文', true, '强', '知识库、文件、网页、业务数据', '以本地代码库和终端上下文为主'),
      row('模型选择', '30+ 模型可路由', '以 Anthropic 模型为主', '可接多家云模型与本地模型', '模型绑定 Anthropic'),
      row('客户端覆盖', '6 端同源', '终端 CLI', 'Web/桌面/小程序/扩展/移动/CLI', '以终端和 IDE 集成为主'),
      row('组织与权限', true, '有限', '多租户、角色、审计、成本管控', '偏开发者个人与团队使用'),
      row('适用场景', '企业 AI 业务系统', '代码库开发、重构、调试', '可把工程能力接到业务流程', '适合开发者提升编码效率'),
    ],
  ),
  'github-copilot': competitor(
    'github-copilot',
    'GitHub Copilot',
    'GitHub Copilot 是 IDE 内编程助手；IHUI AI 是业务、知识、工作流与六端一体的 AI 操作系统',
    '日常写代码时 Copilot 的 IDE 体验成熟；需要跨业务域 Agent、私有化和多端系统时，IHUI AI 更完整。',
    [
      row('定位', '全栈 AI 操作系统', 'IDE 内 AI 编程助手', '业务 Agent + 知识库 + 工作流 + 六端', '以代码补全、对话和编码 Agent 为主'),
      row('代码能力', true, '强', '可调用代码工具与工程 Agent', 'IDE 补全与 GitHub 集成是核心长项'),
      row('项目上下文', true, '强', '知识库、文件、网页、业务数据', '以代码仓库与 IDE 上下文为主'),
      row('模型选择', '30+ 模型可路由', '多模型可选', '可接多家云模型与本地模型', '模型范围跟随 GitHub 合作方'),
      row('部署方式', true, '有限', '可本地/私有云/公有云', '以 SaaS 与 GitHub Enterprise 为主'),
      row('客户端覆盖', '6 端同源', 'IDE 插件为主', 'Web/桌面/小程序/扩展/移动/CLI', '以 VS Code、JetBrains 等 IDE 为主'),
      row('适用场景', '企业 AI 业务系统', '日常编码与代码审查', '可把工程能力接到业务流程', '适合以 GitHub 为中心的研发团队'),
    ],
  ),
  'bolt-new': competitor(
    'bolt-new',
    'Bolt.new',
    'Bolt.new 强在浏览器内快速生成 Web 应用；IHUI AI 是可私有化、六端同源的全栈 AI 业务操作系统',
    '想快速做 Web 原型时 Bolt.new 很快；需要生产级业务系统、私有化、多端交付和 Agent 平台时，IHUI AI 更合适。',
    [
      row('定位', '全栈 AI 业务操作系统', '浏览器内 AI 应用生成器', 'Agent + 知识库 + 工作流 + 六端', '以快速生成和运行 Web 应用为主'),
      row('交付形态', '6 端同源', 'Web 应用为主', 'Web/桌面/小程序/扩展/移动/CLI', '生成 Web 前端与轻量后端'),
      row('运行环境', '自有/私有云/本地', '云端沙箱', '可部署到自有服务器', '以平台云端运行环境为主'),
      row('业务能力', true, '有限', '账号、权限、支付、内容、教育等业务域', '偏应用原型与前端生成'),
      row('模型选择', '30+ 模型可路由', '以平台接入模型为主', '可接多家云模型与本地模型', '模型范围跟随平台'),
      row('私有化', true, false, '可全量自托管', '以云服务为主'),
      row('适用场景', '生产级多端业务系统', '快速原型、Web 小应用', '可从原型走到生产', '适合快速验证想法'),
    ],
  ),
  'replit-agent': competitor(
    'replit-agent',
    'Replit Agent',
    'Replit Agent 是云端 IDE 里的应用构建 Agent；IHUI AI 是业务、知识、工作流与六端一体的 AI 操作系统',
    '想从浏览器直接写代码并部署小应用时，Replit 很快；需要企业级权限、私有化和多业务域 Agent 时，IHUI AI 更完整。',
    [
      row('定位', '全栈 AI 业务操作系统', '云端 IDE + 应用构建 Agent', 'Agent + 知识库 + 工作流 + 六端', '以云端开发和快速部署为主'),
      row('交付形态', '6 端同源', 'Web 应用 / 云端项目', 'Web/桌面/小程序/扩展/移动/CLI', '以 Web 应用和云端运行环境为主'),
      row('运行环境', '自有/私有云/本地', '云端 IDE 与托管', '可部署到自有服务器', '以 Replit 云端环境为主'),
      row('业务能力', true, '有限', '账号、权限、支付、内容、教育等业务域', '偏开发工具与应用原型'),
      row('模型选择', '30+ 模型可路由', '以平台接入模型为主', '可接多家云模型与本地模型', '模型范围跟随平台'),
      row('私有化', true, '有限', '可全量自托管', '企业版以云上隔离为主'),
      row('适用场景', '生产级多端业务系统', '云端开发、教学、快速部署', '可把应用接到真实业务', '适合开发者与教学场景'),
    ],
  ),
  'v0-dev': competitor(
    'v0-dev',
    'v0.dev',
    'v0.dev 强在生成 React/Tailwind UI；IHUI AI 是覆盖后端、Agent、知识与六端交付的完整 AI 操作系统',
    '只需要生成 UI 组件时 v0.dev 很高效；需要完整业务系统、权限、数据和私有化时，IHUI AI 覆盖更全。',
    [
      row('定位', '全栈 AI 业务操作系统', 'AI UI 组件生成器', 'Agent + 知识库 + 工作流 + 六端', '以 React/Tailwind UI 生成为主'),
      row('交付形态', '6 端同源', 'Web UI 组件', 'Web/桌面/小程序/扩展/移动/CLI', '生成前端组件与页面'),
      row('后端能力', true, '有限', 'API、数据库、权限、支付、任务', '以 UI 生成和前端集成为主'),
      row('业务能力', true, '有限', '账号、权限、支付、内容、教育等业务域', '偏界面原型与设计交付'),
      row('模型选择', '30+ 模型可路由', '以平台接入模型为主', '可接多家云模型与本地模型', '模型范围跟随平台'),
      row('私有化', true, false, '可全量自托管', '以云服务为主'),
      row('适用场景', '生产级多端业务系统', 'UI 原型、组件与页面生成', '可从界面走到完整业务', '适合前端与设计团队'),
    ],
  ),
  'copilot-studio': competitor(
    'copilot-studio',
    'Microsoft Copilot Studio',
    'Copilot Studio 是微软生态内的低代码 Agent 工作室；IHUI AI 是跨云、可私有化的全栈 Agent 操作系统',
    '深度使用 Microsoft 365 与 Azure 时，Copilot Studio 集成顺滑；需要跨云中立、私有化和六端业务系统时，IHUI AI 更合适。',
    [
      row('定位', '全栈 Agent 操作系统', '微软生态低代码 Agent 工作室', 'Agent/知识库/工作流/技能市场', '以 Microsoft 365 与 Azure 集成见长'),
      row('平台绑定', '跨云中立', 'Microsoft 生态', '可接多家云与本地环境', '依赖 Azure/Teams/Power Platform'),
      row('模型选择', '30+ 模型可路由', '以 Azure OpenAI 等微软模型为主', '可接多家云模型与本地模型', '模型范围跟随微软配置'),
      row('私有化', true, '有限', '可全量自托管', '以企业租户和云上隔离为主'),
      row('客户端覆盖', '6 端同源', 'Web/Teams 为主', 'Web/桌面/小程序/扩展/移动/CLI', '以 Teams、Web 和 Microsoft 应用为主'),
      row('生态与扩展', true, '强', '开放 API、连接器、技能市场', 'Power Platform 与 Microsoft 生态集成强'),
      row('适用场景', '跨云多业务 Agent 平台', '微软生态内企业 Agent', '可把 Agent 接到自有业务系统', '适合已深度使用微软云的团队'),
    ],
  ),
  'openai-agent': competitor(
    'openai-agent',
    'OpenAI Agent Builder',
    'OpenAI Agent Builder 是 OpenAI 生态内的 Agent 搭建工具；IHUI AI 是跨模型、可私有化的全栈 Agent 操作系统',
    '只在 OpenAI 生态内做 Agent 时，Agent Builder 上手快；需要多模型、私有化、六端业务系统时，IHUI AI 更完整。',
    [
      row('定位', '全栈 Agent 操作系统', 'OpenAI 生态 Agent 搭建工具', 'Agent/知识库/工作流/技能市场', '以 OpenAI 模型与工具编排为主'),
      row('模型选择', '30+ 模型可路由', '以 OpenAI 模型为主', '可接多家云模型与本地模型', '模型绑定 OpenAI'),
      row('部署方式', true, false, '可本地/私有云/公有云', '以 OpenAI 云服务为主'),
      row('工具与生态', true, '强', '开放 API、连接器、技能市场', 'OpenAI 工具与生态集成强'),
      row('客户端覆盖', '6 端同源', 'Web/API', 'Web/桌面/小程序/扩展/移动/CLI', '以 Web 和 API 为主'),
      row('组织与权限', true, '有限', '多租户、角色、审计、成本管控', '团队管理跟随 OpenAI 账号体系'),
      row('适用场景', '跨模型企业 Agent 平台', 'OpenAI 生态内 Agent 与助手', '可把 Agent 接到自有业务系统', '适合已深度使用 OpenAI 的团队'),
    ],
  ),
}
