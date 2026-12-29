// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-agent-hub-shared-20261221

/**
 * 资讯 Agent 接入中心共享目录（Web / RN 唯一真相源）。
 *
 * 接口版本、MCP 工具清单、REST 路由、Markdown 短地址、安装与试跑命令
 * 全部从这里取，两端只负责各自的原生展示。
 */
import { NEWS_AGENT_SKILL_DEFAULT_ORIGIN, newsAgentSkillFileUrl } from './agent-skill'

export const NEWS_AGENT_API_VERSION = '3.6.0'
export const NEWS_AGENT_DEFAULT_ORIGIN = NEWS_AGENT_SKILL_DEFAULT_ORIGIN

export const NEWS_AGENT_MCP_TOOLS = [
  'news_latest',
  'news_hot',
  'news_story',
  'news_ask',
  'news_search',
  'news_topics',
  'news_trends',
  'news_daily',
  'news_weekly',
  'news_monthly',
  'news_reports',
  'news_issues',
  'news_issue',
  'news_snapshot',
  'news_ledger',
  'news_changes',
  'news_feeds',
  'news_overview',
  'news_resets',
  'news_reset',
] as const

export const NEWS_AGENT_MCP_TOOL_COUNT = NEWS_AGENT_MCP_TOOLS.length

export const NEWS_AGENT_API_ROWS: readonly { path: string; key: string; label: string }[] = [
  { path: '/api/news/agent', key: 'overview', label: '总览与发现入口' },
  { path: '/api/news/agent/latest', key: 'latest', label: '最新资讯回答' },
  { path: '/api/news/agent/hot', key: 'hot', label: '热点事件榜' },
  { path: '/api/news/agent/search?q=OpenAI', key: 'search', label: '全域检索回答' },
  { path: '/api/news/agent/stories/{id}', key: 'story', label: '事件脉络详情' },
  { path: '/api/news/agent/daily · /weekly · /monthly', key: 'reports', label: '日报 / 周报 / 月报' },
  { path: '/api/news/agent/topics', key: 'topics', label: '主题目录' },
  { path: '/api/news/agent/reports', key: 'archive', label: '报告归档目录' },
  { path: '/api/news/agent/resets · /resets/{provider}', key: 'resets', label: '五家额度重置监控（含 format=json）' },
  { path: '/api/news/free-tokens · /api/news/agent/free-tokens', key: 'freeTokens', label: 'Token 羊毛公开数据与 Markdown' },
  { path: '/api/model-leaderboard/markdown · /prices/markdown · /category/{category}/markdown', key: 'leaderboardMd', label: '模型榜、价格对比与分类榜 Markdown' },
  { path: '/api/news/agent/snapshot · /ledger · /selected/snapshot · /changes', key: 'sync', label: '镜像同步、精选兼容入口与变更账本' },
  { path: '/api/news/engine/issues', key: 'issues', label: '自有引擎自动成刊' },
]

export const NEWS_AGENT_MD_LINKS = [
  '/news/latest.md',
  '/news/hot.md',
  '/news/daily.md',
  '/news/weekly.md',
  '/news/monthly.md',
  '/news/agent.md',
  '/news/reset.md',
  '/news/leaderboard.md',
  '/news/leaderboard/prices.md',
  '/news/leaderboard/category/coding.md',
  '/news/free-tokens.md',
] as const

export type NewsAgentTab = 'skill' | 'mcp' | 'rss' | 'api'

export const NEWS_AGENT_TABS: readonly { id: NewsAgentTab; label: string; desc: string }[] = [
  { id: 'skill', label: 'Agent Skill', desc: '一条命令安装标准 SKILL.md' },
  { id: 'mcp', label: 'MCP 服务', desc: `${NEWS_AGENT_MCP_TOOL_COUNT} 个只读工具，含额度重置监控` },
  { id: 'rss', label: 'RSS / Atom', desc: '多流订阅与 OPML 一键导入' },
  { id: 'api', label: 'REST API', desc: '匿名只读接口与 Markdown 短地址' },
]

export type NewsAgentPlaygroundEndpoint =
  | 'latest'
  | 'hot'
  | 'search'
  | 'daily'
  | 'weekly'
  | 'monthly'

export const NEWS_AGENT_PLAYGROUND_ENDPOINTS: readonly {
  id: NewsAgentPlaygroundEndpoint
  label: string
  labelKey: string
}[] = [
  { id: 'latest', label: '最新', labelKey: 'epLatest' },
  { id: 'hot', label: '热点', labelKey: 'epHot' },
  { id: 'search', label: '搜索', labelKey: 'epSearch' },
  { id: 'daily', label: '日报', labelKey: 'epDaily' },
  { id: 'weekly', label: '周报', labelKey: 'epWeekly' },
  { id: 'monthly', label: '月报', labelKey: 'epMonthly' },
]

export const NEWS_AGENT_RESOURCE_LINKS: readonly { path: string; title: string; desc: string }[] = [
  { path: '/api/news/agent/guide', title: '接入指南', desc: '完整调用顺序与参数说明' },
  { path: '/api/news/agent/openapi', title: 'OpenAPI 3.1', desc: '机器可读接口规范' },
  { path: '/api/news/mcp', title: 'MCP 服务卡片', desc: 'JSON-RPC 工具清单与调用示例' },
  { path: '/api/news/agent/skill', title: 'Agent Skill', desc: '标准 SKILL.md 文件' },
  { path: '/news/subscriptions', title: '订阅中心', desc: 'Atom / RSS / JSON / OPML' },
  { path: '/news/latest.md', title: 'Markdown 短地址', desc: '最新资讯纯文本版' },
  { path: '/news/free-tokens.md', title: 'Token 羊毛', desc: '在架免费额度、折价门槛与领取链接' },
  { path: '/news/leaderboard/prices.md', title: '价格对比', desc: '输入/输出标价、美元折算与倍数' },
  { path: '/news/leaderboard/category/coding.md', title: '分类榜', desc: '编程/通用/推理等分类排名' },
]

export function newsAgentSiteUrl(path: string, origin = NEWS_AGENT_DEFAULT_ORIGIN): string {
  const base = origin.replace(/\/+$/, '')
  return path.startsWith('http') ? path : `${base}${path.startsWith('/') ? '' : '/'}${path}`
}

export function newsAgentMcpUrl(origin = NEWS_AGENT_DEFAULT_ORIGIN): string {
  return newsAgentSiteUrl('/api/news/mcp', origin)
}

export function buildNewsAgentMcpConfig(origin = NEWS_AGENT_DEFAULT_ORIGIN): string {
  return JSON.stringify({ mcpServers: { 'ihui-news': { url: newsAgentMcpUrl(origin) } } }, null, 2)
}

export function buildNewsAgentMcpCli(origin = NEWS_AGENT_DEFAULT_ORIGIN): string {
  return `claude mcp add --transport http ihui-news ${newsAgentMcpUrl(origin)}`
}

export function buildNewsAgentMcpCurl(origin = NEWS_AGENT_DEFAULT_ORIGIN): string {
  return `curl -sS -X POST ${newsAgentMcpUrl(origin)} -H "Content-Type: application/json" -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'`
}

export function newsAgentInstallCommandSh(origin = NEWS_AGENT_DEFAULT_ORIGIN): string {
  return `curl -fsSL ${newsAgentSiteUrl('/news/agent/install.sh', origin)} | sh`
}

export function newsAgentInstallCommandPs(origin = NEWS_AGENT_DEFAULT_ORIGIN): string {
  return `irm ${newsAgentSiteUrl('/news/agent/install.ps1', origin)} | iex`
}

export function newsAgentSkillEndpoint(origin = NEWS_AGENT_DEFAULT_ORIGIN): string {
  return newsAgentSkillFileUrl(origin)
}

export function newsAgentPlaygroundPath(
  endpoint: NewsAgentPlaygroundEndpoint,
  query: string,
): string {
  const limit = 'limit=5'
  if (endpoint === 'latest') return `/api/news/agent/latest?window=24h&${limit}`
  if (endpoint === 'hot') return `/api/news/agent/hot?${limit}`
  if (endpoint === 'search') {
    return `/api/news/agent/search?q=${encodeURIComponent(query.trim())}&window=7d&${limit}`
  }
  return `/api/news/agent/${endpoint}`
}