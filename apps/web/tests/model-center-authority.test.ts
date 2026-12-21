import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { AiWorldAuthoritativeLeaderboard } from '@ihui/types'
import type { LeaderboardEntry } from '@/lib/ai-news-api'
import {
  buildModelDetailHrefResolver,
  hasModelAuthority,
  normalizeModelName,
  resolveModelAuthorityProfile,
} from '@/lib/ai-news-api/model-authority'
import {
  AA_BENCH_KEYS,
  BOARD_KEYS,
  CELL_VALUE_KEYS,
  COLUMN_KEYS,
  LM_CATEGORY_KEYS,
  SOURCE_METRIC_KEYS,
} from '../app/(main)/news/ai-world/authority-labels'

const CJK = /[\u3400-\u9fff]/
const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const
const TRANSLATED_PREFIXES = [
  'lmCat.',
  'boardDesc.',
  'boardNote.',
  'colLabel.',
  'benchLabel.',
  'cellValue.',
  'sourceMetric.',
  'sourceName.',
]

const authority = JSON.parse(
  readFileSync(resolve(__dirname, '../src/data/authoritative-leaderboard.json'), 'utf8'),
) as AiWorldAuthoritativeLeaderboard

function entry(overrides: Partial<LeaderboardEntry>): LeaderboardEntry {
  return {
    id: 'demo',
    modelId: 'demo',
    modelName: 'Demo',
    vendor: 'Demo',
    category: 'llm',
    ...overrides,
  } as unknown as LeaderboardEntry
}

describe('normalizeModelName', () => {
  it('抹平大小写、连字符和 High / Max 档位后缀', () => {
    expect(normalizeModelName('Claude Fable 5 (High)')).toBe(normalizeModelName('claude-fable-5'))
    expect(normalizeModelName('Kimi K3 (Max)')).toBe(normalizeModelName('Kimi K3'))
    expect(normalizeModelName('GPT-5.6 Sol xHigh')).toBe(normalizeModelName('GPT 5.6 Sol'))
  })

  it('不合并不同版本与 Thinking 变体', () => {
    expect(normalizeModelName('Claude Fable 5.2')).not.toBe(normalizeModelName('Claude Fable 5'))
    expect(normalizeModelName('Kimi K3 Thinking')).not.toBe(normalizeModelName('Kimi K3'))
    expect(normalizeModelName('GLM-5.2')).not.toBe(normalizeModelName('GLM-5'))
  })
})

describe('resolveModelAuthorityProfile', () => {
  it('站内模型可解析出全源平均、交叉榜、AA、LMArena 与 OpenRouter 坐标', () => {
    const profile = resolveModelAuthorityProfile(authority, 'Claude Fable 5.2')
    expect(hasModelAuthority(profile)).toBe(true)
    expect(profile.overall?.model).toBe('Claude Fable 5.2')
    expect(profile.overall?.total).toBe(authority.overallAll.length)
    expect(profile.overall?.rank).toBeGreaterThan(0)
    expect(Object.keys(profile.overall?.sources ?? {}).length).toBeGreaterThan(0)
    expect(profile.cross?.rank).toBeGreaterThan(0)
    expect(profile.cross?.aa?.rank).toBeGreaterThan(0)
    expect(profile.aa?.rank).toBeGreaterThan(0)
    expect(profile.aa?.total).toBe(authority.aa.length)
    expect(profile.lmarena?.overall?.rank).toBeGreaterThan(0)
    expect(profile.lmarena?.overall?.votes).toBeGreaterThan(0)
    expect(profile.openrouter?.rank).toBeGreaterThan(0)
    expect(profile.openrouter?.tokens).toBeGreaterThan(0)
  })

  it('只有部分来源收录的模型只返回已命中的坐标', () => {
    const profile = resolveModelAuthorityProfile(authority, 'Claude Fable 5')
    expect(profile.overall?.model).toBe('Claude Fable 5')
    expect(profile.lmarena?.overall?.model).toBe('Claude Fable 5 (High)')
    expect(profile.aa).toBeUndefined()
    expect(profile.openrouter).toBeUndefined()
  })

  it('带档位后缀的名称按同一模型命中', () => {
    const plain = resolveModelAuthorityProfile(authority, 'GLM-5.2')
    const suffixed = resolveModelAuthorityProfile(authority, 'GLM-5.2 (Max)')
    expect(plain.overall?.rank).toBe(suffixed.overall?.rank)
    expect(plain.overall?.model).toBe(suffixed.overall?.model)
  })

  it('权威榜未收录的模型返回空坐标，由页面展示空态', () => {
    const profile = resolveModelAuthorityProfile(authority, 'Not A Real Model 999')
    expect(profile).toEqual({})
    expect(hasModelAuthority(profile)).toBe(false)
  })
})

describe('buildModelDetailHrefResolver', () => {
  it('按归一名称匹配站内模型详情页并做 URL 编码', () => {
    const resolve = buildModelDetailHrefResolver([
      entry({ id: 'glm-5-2', modelId: 'glm-5-2', modelName: 'GLM-5.2' }),
      entry({ id: 'slash', modelId: 'vendor/model', modelName: 'Vendor/Model' }),
    ])
    expect(resolve('GLM 5.2')).toBe('/news/models/glm-5-2')
    expect(resolve('GLM-5.2 (High)')).toBe('/news/models/glm-5-2')
    expect(resolve('Vendor / Model')).toBe('/news/models/vendor%2Fmodel')
    expect(resolve('Unknown Model')).toBeUndefined()
  })

  it('同系列不同版本不会串到别的详情页', () => {
    const resolve = buildModelDetailHrefResolver([
      entry({ id: 'fable-5', modelId: 'fable-5', modelName: 'Claude Fable 5' }),
    ])
    expect(resolve('Claude Fable 5.2')).toBeUndefined()
  })
})

describe('权威榜五语覆盖', () => {
  const raw = authority as unknown as {
    boards?: Array<{
      id: string
      columns: Array<{ label: string }>
      rows: Array<{ values: Record<string, unknown> }>
    }>
    lmarena?: { categories?: Array<{ id: string }> }
    aa?: Array<{ benchmarks?: Array<{ label: string }> }>
    sources?: Array<{ id: string }>
  }
  const messages = Object.fromEntries(
    LOCALES.map((locale) => [
      locale,
      (
        JSON.parse(
          readFileSync(
            resolve(__dirname, `../../../packages/i18n/messages/web/${locale}.json`),
            'utf8',
          ),
        ) as { aiNews: { authority: Record<string, unknown> } }
      ).aiNews.authority,
    ]),
  ) as Record<(typeof LOCALES)[number], Record<string, unknown>>
  const resolveMessage = (tree: Record<string, unknown>, key: string): unknown =>
    key.split('.').reduce<unknown>((node, part) => {
      if (!node || typeof node !== 'object') return undefined
      return (node as Record<string, unknown>)[part]
    }, tree)
  const flatStrings = (node: Record<string, unknown>, prefix = ''): Array<[string, string]> =>
    Object.entries(node).flatMap(([key, value]) => {
      const path = prefix ? `${prefix}.${key}` : key
      if (typeof value === 'string') return [[path, value] as [string, string]]
      if (value && typeof value === 'object') {
        return flatStrings(value as Record<string, unknown>, path)
      }
      return []
    })

  it('分榜、列名、分类、单元格与来源指标在五种语言都有译文', () => {
    const needed = new Set<string>()
    for (const board of raw.boards ?? []) {
      const boardKey = BOARD_KEYS[board.id]
      expect(boardKey, `board ${board.id}`).toBeTruthy()
      needed.add(`boardDesc.${boardKey}`)
      needed.add(`boardNote.${boardKey}`)
      for (const column of board.columns) {
        if (!CJK.test(column.label)) continue
        const key = COLUMN_KEYS[column.label]
        expect(key, `column ${column.label}`).toBeTruthy()
        needed.add(`colLabel.${key}`)
      }
      for (const row of board.rows) {
        for (const value of Object.values(row.values)) {
          if (typeof value !== 'string' || !CJK.test(value)) continue
          const key = CELL_VALUE_KEYS[value]
          expect(key, `cell ${value}`).toBeTruthy()
          needed.add(`cellValue.${key}`)
        }
      }
    }
    for (const category of raw.lmarena?.categories ?? []) {
      const key = LM_CATEGORY_KEYS[category.id]
      expect(key, `lm category ${category.id}`).toBeTruthy()
      needed.add(`lmCat.${key}`)
    }
    for (const row of raw.aa ?? []) {
      for (const bench of row.benchmarks ?? []) {
        if (!CJK.test(bench.label)) continue
        const key = AA_BENCH_KEYS[bench.label]
        expect(key, `bench ${bench.label}`).toBeTruthy()
        needed.add(`benchLabel.${key}`)
      }
    }
    for (const source of raw.sources ?? []) {
      const key = SOURCE_METRIC_KEYS[source.id]
      expect(key, `source ${source.id}`).toBeTruthy()
      needed.add(`sourceMetric.${key}`)
    }
    needed.add('sourceName.opencompass')

    for (const locale of LOCALES) {
      for (const key of needed) {
        const value = resolveMessage(messages[locale], key)
        expect(typeof value === 'string' && value.trim(), `${locale} ${key}`).toBeTruthy()
      }
      expect(Object.keys(messages[locale]).filter((key) => key.includes('.'))).toEqual([])
    }
    for (const [key, value] of flatStrings(messages.en)) {
      if (!TRANSLATED_PREFIXES.some((prefix) => key.startsWith(prefix))) continue
      expect(CJK.test(value), `en ${key} should not contain CJK`).toBe(false)
    }
  })
})
