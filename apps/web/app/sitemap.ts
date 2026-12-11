// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { MetadataRoute } from 'next'
import { SITE_ORIGIN } from '@/lib/site-origin'

// 动态 sitemap(2026-08-02 修订,GEO 优化):
// - 覆盖 120+ 核心公开页(产品/营销/帮助/法律/资源/文档)
// - hreflang 修正:只声明实际存在的语言路由(zh-CN 主 + 5 个 use-cases 子页的 zh-TW/ja/ko 副本)
//   移除 en 路由声明(/en 只覆盖 5 页,见下方 2026-10-19 补记)
//   〔2026-11-01 更正〕原此处写「移除 en/ko/ja 路由声明(对应路由文件不存在,AI 爬虫访问会 404)」
//   —— ko/ja 那半句是 2026-08-02 的读数,已被现读推翻:app/(main)/{ja,ko}/use-cases/* 各 5 枚
//   page.tsx 在 HEAD 面上,线上这三条语言的同名子页实测 200。已把 ja/ko 一并声明进 hreflang 集群。
// - 补充遗漏公开页:/developers、/products、/services、/docs/* 16 子文档页等
// 2026-10-19 补记:app/en 下现存在 /en、/en/agents、/en/models、/en/pricing、/en/docs
// 五条路由,为避免 /en 单页被爬虫误判为全站 hreflang 基准,本 sitemap 暂不声明 en。
// 同句里「ko/ja 仍无路由文件」这半句已失效(2026-11-01 现读:两种语言各 5 枚 use-cases
// page.tsx 在 HEAD 面上)⇒ ja/ko 自本枚起进集群,见 zhRoutes 内 2026-11-01 更正注释。
// - 优先级 + 更新频率按页面重要度分级
// - 私有页(admin/user/wallet/orders/sso-callback/auth/dashboard/favorites/
//   notifications/messages/following/search/task-receiver)不进 sitemap,
//   由 robots.txt 配合 Disallow 防止被索引

// 2026-07-26 P3-1 修复:output:'export' 模式下 sitemap.xml 路由需要 force-static,
// 否则 Next.js 抛 "export const dynamic = 'force-static' not configured" 错误。
export const dynamic = 'force-static'

const SITE_URL = SITE_ORIGIN

// 实际存在 zh-TW 路由的页面(只有 5 个 use-cases 子页有 zh-TW 版本)
// 其他页面只有 zh-CN 版本,不声明 zh-TW hreflang 避免指向 404
const ZH_TW_PAGES = new Set([
  '/use-cases/ai-translation',
  '/use-cases/ai-research',
  '/use-cases/ai-marketing',
  '/use-cases/ai-edu',
  '/use-cases/ai-design',
])

// 核心公开页面清单
// changeFrequency: 页面更新频率
// priority: 相对优先级(0.0-1.0,首页=1.0)
const PAGES: Array<{
  path: string
  changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency']
  priority: number
}> = [
  // 营销/首页
  { path: '', changeFrequency: 'daily', priority: 1.0 },

  // 产品核心页
  { path: '/agents', changeFrequency: 'daily', priority: 0.9 },
  { path: '/models', changeFrequency: 'daily', priority: 0.9 },
  { path: '/channel-status', changeFrequency: 'hourly', priority: 0.6 },
  { path: '/knowledge-base', changeFrequency: 'weekly', priority: 0.9 },
  { path: '/knowledge-rag', changeFrequency: 'weekly', priority: 0.8 },
  { path: '/workflows', changeFrequency: 'weekly', priority: 0.8 },
  { path: '/mcp-projects', changeFrequency: 'weekly', priority: 0.8 },
  { path: '/ai-generation', changeFrequency: 'weekly', priority: 0.8 },
  { path: '/ai-skills', changeFrequency: 'weekly', priority: 0.7 },
  { path: '/agent-kanban', changeFrequency: 'weekly', priority: 0.7 },
  { path: '/agent-runtime', changeFrequency: 'weekly', priority: 0.7 },
  { path: '/agent-workbench', changeFrequency: 'weekly', priority: 0.7 },

  // 内容/社区
  // /article 是 /articles 的永久跳转别名,不进 sitemap,避免同一内容两条 URL。
  { path: '/articles', changeFrequency: 'daily', priority: 0.8 },
  { path: '/news', changeFrequency: 'daily', priority: 0.8 },
  { path: '/ai-news', changeFrequency: 'daily', priority: 0.7 },
  { path: '/ai-world', changeFrequency: 'daily', priority: 0.7 },
  { path: '/ai-career', changeFrequency: 'weekly', priority: 0.6 },
  { path: '/announcements', changeFrequency: 'weekly', priority: 0.6 },
  { path: '/plaza', changeFrequency: 'daily', priority: 0.7 },
  { path: '/community', changeFrequency: 'daily', priority: 0.8 },
  { path: '/asks', changeFrequency: 'daily', priority: 0.6 },
  { path: '/circles', changeFrequency: 'weekly', priority: 0.6 },
  { path: '/members', changeFrequency: 'weekly', priority: 0.6 },
  { path: '/topics', changeFrequency: 'weekly', priority: 0.5 },
  { path: '/tags', changeFrequency: 'weekly', priority: 0.5 },
  { path: '/blog', changeFrequency: 'weekly', priority: 0.8 },
  { path: '/ranking', changeFrequency: 'daily', priority: 0.6 },
  { path: '/token-value', changeFrequency: 'weekly', priority: 0.6 },

  // 资源/工具
  { path: '/plugins', changeFrequency: 'weekly', priority: 0.7 },
  { path: '/tools', changeFrequency: 'weekly', priority: 0.6 },
  { path: '/subagents', changeFrequency: 'weekly', priority: 0.6 },
  { path: '/hooks', changeFrequency: 'weekly', priority: 0.5 },
  { path: '/registry', changeFrequency: 'weekly', priority: 0.5 },
  { path: '/spec', changeFrequency: 'weekly', priority: 0.5 },
  { path: '/context', changeFrequency: 'weekly', priority: 0.5 },
  { path: '/memory', changeFrequency: 'weekly', priority: 0.5 },
  { path: '/playground', changeFrequency: 'weekly', priority: 0.6 },
  { path: '/products', changeFrequency: 'weekly', priority: 0.7 },
  { path: '/services', changeFrequency: 'weekly', priority: 0.7 },
  { path: '/sponsor', changeFrequency: 'monthly', priority: 0.4 },
  { path: '/distribution', changeFrequency: 'weekly', priority: 0.5 },

  // 公司/服务
  { path: '/about', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/pricing', changeFrequency: 'monthly', priority: 0.9 },
  { path: '/enterprise', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/contact', changeFrequency: 'monthly', priority: 0.6 },
  { path: '/recruitment', changeFrequency: 'weekly', priority: 0.6 },
  { path: '/feedback', changeFrequency: 'weekly', priority: 0.5 },

  // SEO 长尾 — 产品对比(2026-07-26 极端曝光度优化)
  // 这些是高频搜索词:ihui vs dify / ihui vs fastgpt 等,直接进 SEO 第一页
  { path: '/compare', changeFrequency: 'monthly', priority: 0.9 },
  { path: '/compare/ihui-vs-dify', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-fastgpt', changeFrequency: 'monthly', priority: 0.85 },
  // 2026-07-26 阶段 4 新增 3 个高频对比
  { path: '/compare/ihui-vs-openai-agent', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-langchain', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-copilot-studio', changeFrequency: 'monthly', priority: 0.85 },
  // 2026-07-26 阶段 5 新增 2 个现象级 AI Agent 对比
  { path: '/compare/ihui-vs-manus', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-devin', changeFrequency: 'monthly', priority: 0.85 },
  // 2026-07-26 阶段 7 新增 5 个开源生态长尾对比
  { path: '/compare/ihui-vs-autogen', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-crewai', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-llamaindex', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-flowise', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-typebot', changeFrequency: 'monthly', priority: 0.85 },
  // 2026-07-26 阶段 8 新增:国内 AI 平台 8 个(高频搜索长尾)
  { path: '/compare/ihui-vs-ernie', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-qwen-platform', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-kimi-platform', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-doubao', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-deepseek-platform', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-zhipu', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-spark', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-minimax', changeFrequency: 'monthly', priority: 0.85 },
  // 2026-07-26 阶段 8 新增:国际 SaaS 6 个(海外 AI 检索长尾)
  { path: '/compare/ihui-vs-zapier-ai', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-make', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-relevance-ai', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-stack-ai', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-wordware', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-voiceflow', changeFrequency: 'monthly', priority: 0.85 },
  // 2026-07-26 阶段 9 新增:AI 编程助手 8 个(2025-2026 现象级,搜索量极高)
  { path: '/compare/ihui-vs-claude-code', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-cursor', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-github-copilot', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-windsurf', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-bolt-new', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-replit-agent', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-lovable', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/compare/ihui-vs-v0-dev', changeFrequency: 'monthly', priority: 0.85 },

  // SEO 长尾 — 行业用例(2026-07-26 极端曝光度优化)
  // 高频场景搜索:AI 客服 / 企业知识库 / AI 代码助手 / AI 内容创作
  { path: '/use-cases', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/use-cases/customer-support', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/use-cases/knowledge-base', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/use-cases/code-assistant', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/use-cases/content-generation', changeFrequency: 'monthly', priority: 0.8 },
  // 2026-07-26 阶段 8 新增 6 个用例页(场景化长尾覆盖)
  { path: '/use-cases/sales', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/use-cases/hr-recruiting', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/use-cases/market-analysis', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/use-cases/product-analysis', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/use-cases/it-ops', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/use-cases/data-analysis', changeFrequency: 'monthly', priority: 0.8 },
  // 2026-08-02 新增 5 个 AI 场景用例页(同时是 zh-TW 路由存在的页面)
  { path: '/use-cases/ai-translation', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/use-cases/ai-research', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/use-cases/ai-marketing', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/use-cases/ai-edu', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/use-cases/ai-design', changeFrequency: 'monthly', priority: 0.8 },

  // 文档中心(2026-07-26 立,HowTo rich results):
  // 文档中心聚合所有文档入口,提升整站文档页索引
  { path: '/docs', changeFrequency: 'weekly', priority: 0.9 },
  // 快速开始页(HowTo schema,Google Rich Results 优先)
  { path: '/docs/quickstart', changeFrequency: 'weekly', priority: 0.9 },
  // 2026-08-02 补充 16 个文档子页(原 sitemap 只列 /docs + /docs/quickstart)
  { path: '/docs/self-host', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/docs/rag', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/docs/mcp', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/docs/api', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/docs/agent', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/docs/models', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/docs/workflow', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/docs/team', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/docs/manual', changeFrequency: 'weekly', priority: 0.8 },
  { path: '/docs/manual/getting-started', changeFrequency: 'weekly', priority: 0.8 },
  { path: '/docs/manual/account', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/docs/manual/billing', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/docs/manual/knowledge-base', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/docs/manual/agent', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/docs/manual/ai-chat', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/docs/manual/faq', changeFrequency: 'monthly', priority: 0.7 },

  // 帮助/支持
  { path: '/help', changeFrequency: 'weekly', priority: 0.7 },
  { path: '/developer', changeFrequency: 'weekly', priority: 0.8 },
  { path: '/developers', changeFrequency: 'weekly', priority: 0.8 },
  { path: '/support', changeFrequency: 'weekly', priority: 0.5 },

  // 法律
  { path: '/agreement', changeFrequency: 'yearly', priority: 0.3 },
  { path: '/rules', changeFrequency: 'yearly', priority: 0.3 },
  { path: '/refund', changeFrequency: 'yearly', priority: 0.3 },
  { path: '/security-audit', changeFrequency: 'monthly', priority: 0.5 },

  // 2026-09-06 新增:Agent 杀手级功能页(对齐 Claude / Codex / WorkBuddy 的深度能力页)。
  // 这些页面此前未收录 sitemap,且共享 (main) 工作区通用 title;现已有独立 metadata,
  // 加入 sitemap 供搜索引擎索引。均为登录后使用的深度能力页,优先级 0.5-0.6。
  { path: '/deep-research', changeFrequency: 'weekly', priority: 0.6 },
  { path: '/cost-dashboard', changeFrequency: 'weekly', priority: 0.6 },
  { path: '/memory-manager', changeFrequency: 'weekly', priority: 0.6 },
  { path: '/context-compaction', changeFrequency: 'weekly', priority: 0.5 },
  { path: '/computer-use', changeFrequency: 'weekly', priority: 0.6 },
  { path: '/agent-plan', changeFrequency: 'weekly', priority: 0.6 },
  // 2026-12-11 第 41 轮移除 /agent-step-recorder：本批 8 个「深度能力页」里它是唯一需要登录的
  // （未登录 307 → /sso/login，公网与本地 8801 双面实测），sitemap 收录它只会把爬虫送到登录页。
  // 同批 7 条（deep-research / cost-dashboard / memory-manager / context-compaction / computer-use
  // / agent-plan / cloud-run）未登录均 200，保留。
  // /cloud-agent 与 /cloud-run 是同一份 CloudRunsView;/cloud-agent 已永久跳转,只收录规范页。
  { path: '/cloud-run', changeFrequency: 'weekly', priority: 0.6 },
]

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date()

  const zhRoutes = PAGES.map(({ path, changeFrequency, priority }) => {
    // hreflang 策略(2026-08-02 修正):
    // - 所有页面都声明 x-default(指向 zh-CN 主版本)
    // - 只有实际存在 zh-TW 路由的 5 个 use-cases 子页才声明 zh-CN + zh-TW hreflang
    // - 5 个 use-cases 子页在 zh-TW / ja / ko 三种语言下都有实路由文件(2026-11-01 现读
    //   `git ls-tree HEAD -- apps/web/app` 各 5 枚 page.tsx;线上 GET /ja/use-cases/ai-design、
    //   /ko/use-cases/ai-marketing、/zh-TW/use-cases/ai-research 均 200)⇒ 三种一起声明。
    //   旧注释写「ko/ja 路由文件不存在」是 2026-08-02 的读数,已被上面这枚现读推翻;
    //   不声明的代价不是 404,而是这 10 个页面在 sitemap 里不可发现。
    // - /en 路由已存在但仅覆盖 5 页,暂不声明 en hreflang(见文件头 2026-10-19 补记)
    const languages: Record<string, string> = {
      'x-default': `${SITE_URL}${path}`,
    }

    if (ZH_TW_PAGES.has(path)) {
      languages['zh-CN'] = `${SITE_URL}${path}`
      languages['zh-TW'] = `${SITE_URL}/zh-TW${path}`
      languages['ja'] = `${SITE_URL}/ja${path}`
      languages['ko'] = `${SITE_URL}/ko${path}`
    }

    return {
      url: `${SITE_URL}${path}`,
      lastModified,
      changeFrequency,
      priority,
      alternates: {
        languages,
      },
    }
  })

  // 2026-12-11 第 41 轮兜底去重：/developers 原在「资源/工具」(0.6) 与「帮助/支持」(0.8)
  // 两组各登记一次，线上 sitemap.xml 里同 URL 出现两条（重复条目对爬虫是噪音）。
  // 源头那条已删，这里再按 url 兜一层，重复只保留首次出现的一条。
  const seen = new Set<string>()
  return zhRoutes.filter((route) => {
    if (seen.has(route.url)) return false
    seen.add(route.url)
    return true
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
