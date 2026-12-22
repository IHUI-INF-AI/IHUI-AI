// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-leaderboard-shared-test-20261221

import { describe, expect, it } from 'vitest'
import {
  NEWS_AGENT_API_ROWS,
  NEWS_AGENT_MCP_TOOL_COUNT,
  NEWS_AGENT_MCP_TOOLS,
  NEWS_AGENT_PLAYGROUND_ENDPOINTS,
  buildNewsAgentMcpConfig,
  newsAgentPlaygroundPath,
  newsAgentSiteUrl,
} from '../agent-hub'
import {
  formatLeaderboardContext,
  formatLeaderboardDelta,
  formatLeaderboardTokens,
  leaderboardCategoryLabel,
  normalizeLeaderboardEntry,
  normalizeLeaderboardList,
} from '../leaderboard'

describe('模型榜共享模型', () => {
  it('归一排行榜条目并容错缺字段', () => {
    const entry = normalizeLeaderboardEntry({
      id: 'e1',
      modelName: '模型甲',
      vendor: '厂商甲',
      category: 'llm',
      subcategory: 'coding',
      arenaScore: 1300,
      capabilities: { coding: 90, math: 80, reasoning: 85, creative: 70, chinese: 75 },
    })
    expect(entry?.modelName).toBe('模型甲')
    expect(entry?.category).toBe('llm')
    expect(entry?.license).toBe('—')
    expect(entry?.capabilities?.coding).toBe(90)
    expect(leaderboardCategoryLabel('llm', 'coding')).toBe('语言模型 · 代码')
    expect(normalizeLeaderboardEntry({ vendor: '缺少名称' })).toBeNull()
    expect(normalizeLeaderboardList({ list: [{ modelName: 'A' }, {}] })).toHaveLength(1)
  })

  it('格式化 token、上下文与排名变化', () => {
    expect(formatLeaderboardTokens(2_500_000)).toBe('2.5M')
    expect(formatLeaderboardTokens(null)).toBe('—')
    expect(formatLeaderboardContext(128000)).toBe('128K')
    expect(formatLeaderboardDelta(3)).toBe('↑3')
    expect(formatLeaderboardDelta(-2)).toBe('↓2')
  })
})

describe('Agent 接入共享目录', () => {
  it('MCP 工具计数与接口一致', () => {
    expect(NEWS_AGENT_MCP_TOOL_COUNT).toBe(NEWS_AGENT_MCP_TOOLS.length)
    expect(NEWS_AGENT_MCP_TOOL_COUNT).toBe(20)
    expect(NEWS_AGENT_MCP_TOOLS).toContain('news_resets')
    expect(NEWS_AGENT_MCP_TOOLS).toContain('news_reset')
    expect(NEWS_AGENT_API_ROWS.some((row) => row.key === 'resets')).toBe(true)
    expect(NEWS_AGENT_API_ROWS.some((row) => row.key === 'freeTokens')).toBe(true)
    expect(NEWS_AGENT_API_ROWS.some((row) => row.key === 'leaderboardMd')).toBe(true)
    expect(NEWS_AGENT_API_ROWS.length).toBeGreaterThanOrEqual(12)
    expect(newsAgentSiteUrl('/api/news/mcp')).toBe('https://www.aizhs.top/api/news/mcp')
    expect(buildNewsAgentMcpConfig('https://aizhs.top')).toContain('aizhs.top/api/news/mcp')
  })

  it('试跑路径按端点拼装参数', () => {
    expect(newsAgentPlaygroundPath('latest', '')).toBe('/api/news/agent/latest?window=24h&limit=5')
    expect(newsAgentPlaygroundPath('search', '豆包')).toContain('q=%E8%B1%86%E5%8C%85')
    expect(NEWS_AGENT_PLAYGROUND_ENDPOINTS).toHaveLength(6)
  })
})