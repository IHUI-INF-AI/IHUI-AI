// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-hub-boards-rn-test-20261221

import { createElement, type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { NewsAgentBoard } from '../src/features/news/NewsAgentBoard'
import { NewsLeaderboardBoard } from '../src/features/news/NewsLeaderboardBoard'
import zhCN from '../../i18n/messages/mobile-rn/zh-CN.json'

const dict = zhCN as Record<string, unknown>
const t = (key: string, params?: Record<string, string | number>): string => {
  let cur: unknown = dict
  for (const part of key.split('.'))
    cur = cur && typeof cur === 'object' ? (cur as Record<string, unknown>)[part] : undefined
  const raw = typeof cur === 'string' ? cur : key
  if (!params) return raw
  return raw.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`))
}

const boardEntry = {
  id: 'entry-1',
  modelId: 'claude-4.5',
  modelName: 'Claude 4.5',
  vendor: 'Anthropic',
  category: 'overall',
  subcategory: null,
  arenaScore: 1420,
  arenaRank: 1,
  rankDelta: 2,
  rankSpreadLow: 1,
  rankSpreadHigh: 3,
  scoreCi: 5,
  winRate: 0.72,
  voteCount: 12000,
  contextWindow: '200K',
  maxOutput: '64K',
  inputPrice: '$3',
  outputPrice: '$15',
  releaseDate: '2026-12-01',
  highlight: '综合能力均衡',
  capabilities: { coding: 95, math: 90, reasoning: 92, creative: 88, chinese: 86 },
  license: '闭源',
  isOverall: true,
  sortOrder: 1,
}

const authority = {
  schemaVersion: 1,
  generatedAt: '2026-12-21T08:00:00Z',
  title: '九源全球权威模型榜',
  subtitle: '聚合九家官方榜单',
  methodology: '按覆盖度与百分位等权',
  sources: [
    {
      id: 'aa',
      name: 'Artificial Analysis',
      metric: '综合',
      url: 'https://example.com/aa',
      asOf: '2026-12-20',
      boardSize: 10,
      note: '',
    },
  ],
  cross: [
    {
      rank: 1,
      key: 'gpt-5',
      model: 'GPT-5',
      vendor: 'OpenAI',
      cn: false,
      openWeights: false,
      coverage: 3,
      aa: { rank: 1, score: 90 },
      lm: { rank: 2 },
      or: { rank: 1 },
    },
  ],
  overallAll: [
    {
      rank: 1,
      key: 'gpt-5',
      model: 'GPT-5',
      vendor: 'OpenAI',
      cn: false,
      openWeights: false,
      coverage: 9,
      tier: 'main',
      averagePercentile: 98.5,
      sources: {
        aa: { rank: 1, total: 10, percentile: 100 },
        lmarena: { rank: 2, total: 20, percentile: 95 },
      },
    },
  ],
  aa: [
    {
      rank: 1,
      model: 'GPT-5',
      vendor: 'OpenAI',
      score: 90,
      openWeights: false,
      cn: false,
      reasoning: true,
      contextWindow: 400000,
      inputPrice: 2.5,
      outputPrice: 10,
    },
  ],
  lmarena: {
    overall: [
      {
        rank: 1,
        model: 'GPT-5',
        vendor: 'OpenAI',
        score: 1450,
        ci: 5,
        votes: 10000,
        license: '闭源',
        open: false,
      },
    ],
    chinese: [],
    overallVotes: 10000,
    chineseVotes: 0,
    overallCount: 10,
    chineseCount: 0,
  },
  openrouter: [
    {
      rank: 1,
      model: 'GPT-5',
      vendor: 'OpenAI',
      tokens: 1000000000,
      share: 0.25,
      slug: 'gpt-5',
      build: null,
      free: false,
    },
  ],
  boards: [
    {
      id: 'helm',
      sourceId: 'helm',
      name: 'HELM 平台榜',
      shortName: 'HELM',
      metric: '综合均分',
      description: '测试',
      url: 'https://example.com/helm',
      asOf: '2026-12-20',
      boardSize: 20,
      live: true,
      note: '',
      columns: [],
      rows: [{ rank: 1, model: 'GPT-5', vendor: 'OpenAI', score: 88, values: { score: 88 } }],
    },
  ],
  refresh: {
    mode: 'auto',
    schedule: '0 6 * * *',
    timezone: 'Asia/Shanghai',
    lastSuccessAt: '2026-12-21T06:00:00Z',
    stale: false,
  },
}

vi.mock('@ihui/shared/hooks/use-news-leaderboard', () => ({
  useNewsLeaderboard: () => ({
    data: [boardEntry],
    isLoading: false,
    error: null,
    refresh: vi.fn(),
  }),
}))

vi.mock('@ihui/shared/hooks/use-news-authoritative-leaderboard', () => ({
  useNewsAuthoritativeLeaderboard: () => ({
    data: authority,
    isLoading: false,
    error: null,
    refresh: vi.fn(),
  }),
}))

vi.mock('@ihui/shared/hooks/use-news-feeds', () => ({
  useNewsFeeds: () => ({
    data: { streams: [], channels: { items: [] }, topics: { items: [] } },
    isLoading: false,
    error: null,
    refresh: vi.fn(),
  }),
}))

vi.mock('@ihui/ui-native', () => ({
  Button: (p: { children?: ReactNode; onPress?: () => void }) =>
    createElement('button', { onClick: p.onPress }, p.children),
  OptionChip: (p: { label: string; onPress?: () => void }) =>
    createElement('button', { onClick: p.onPress }, p.label),
  Refreshable: () => null,
  PressScale: (p: { children?: ReactNode; onPress?: () => void }) =>
    createElement('button', { onClick: p.onPress }, p.children),
  useReduceMotionEnabled: () => true,
  badgeBox: {},
  badgeTextStyle: {},
  cardSurface: () => ({}),
  buttonForeground: () => '#111111',
  openExternal: vi.fn(),
}))

vi.mock('react-native', () => ({
  Platform: {
    OS: 'ios',
    select: (choices: Record<string, string>) => choices.default ?? choices.ios ?? '',
  },
  View: (p: { children?: ReactNode }) => createElement('div', null, p.children),
  Text: (p: { children?: ReactNode }) => createElement('span', null, p.children),
  TextInput: (p: { value?: string; placeholder?: string }) =>
    createElement('input', { value: p.value, placeholder: p.placeholder }),
  ScrollView: (p: { children?: ReactNode }) => createElement('div', null, p.children),
  StyleSheet: { create: (styles: unknown) => styles },
  Animated: {
    Value: class {
      setValue() {}
      interpolate() {
        return 0
      }
    },
    View: (p: { children?: ReactNode }) => createElement('div', null, p.children),
    timing: () => ({ start: () => ({ stop() {} }) }),
    loop: () => ({ start() {}, stop() {} }),
    sequence: () => ({ start() {} }),
  },
  Easing: {
    inOut: (f: unknown) => f,
    ease: (v: number) => v,
    out: (f: unknown) => f,
    quad: (v: number) => v,
  },
}))

describe('RN Agent 接入中心与 AI 模型榜', () => {
  it('Agent 接入中心展示版本与 MCP 工具数，切换面板并复制命令', () => {
    const onCopy = vi.fn(() => true)
    const { container } = render(createElement(NewsAgentBoard, { onCopy, t }))
    const text = container.textContent || ''
    expect(text).toContain('Agent 接入中心')
    expect(text).toContain('API v3.6.0')
    expect(text).toContain('MCP 20 工具')

    const copyBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent === '复制',
    )
    expect(copyBtn).toBeTruthy()
    fireEvent.click(copyBtn as Element)
    expect(onCopy).toHaveBeenCalled()
    expect(String(onCopy.mock.calls[0]?.[0])).toContain('/news/agent/install.sh')

    const mcpTab = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent === 'MCP',
    )
    expect(mcpTab).toBeTruthy()
    fireEvent.click(mcpTab as Element)
    const nextText = container.textContent || ''
    expect(nextText).toContain('mcpServers')
    expect(nextText).toContain('claude mcp add --transport http ihui-news')
  })

  it('AI 模型榜展示综合榜、能力画像与九源权威榜', () => {
    const { container } = render(createElement(NewsLeaderboardBoard, { t }))
    let text = container.textContent || ''
    expect(text).toContain('模型榜')
    expect(text).toContain('Claude 4.5')
    expect(text).toContain('#1')
    expect(text).toContain('Anthropic')

    const expandBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent === '展开能力画像',
    )
    expect(expandBtn).toBeTruthy()
    fireEvent.click(expandBtn as Element)
    text = container.textContent || ''
    expect(text).toContain('代码')
    expect(text).toContain('95')

    const authTab = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent === '全球权威榜',
    )
    expect(authTab).toBeTruthy()
    fireEvent.click(authTab as Element)
    text = container.textContent || ''
    expect(text).toContain('全球模型榜')
    expect(text).toContain('GPT-5')
    expect(text).toContain('98.5')

    const boardTab = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent === '更多分榜',
    )
    expect(boardTab).toBeTruthy()
    fireEvent.click(boardTab as Element)
    text = container.textContent || ''
    expect(text).toContain('HELM 平台榜')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
