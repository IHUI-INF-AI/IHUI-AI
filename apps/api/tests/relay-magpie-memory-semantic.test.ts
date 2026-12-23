import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  getMemorySemanticEmbeddingProvider,
  isLoopbackEmbeddingUrl,
  type EmbeddingProvider,
} from '../src/services/embedding-provider.js'
import { saveMemoryRecord, searchMemoryRecords } from '../src/services/relay-magpie-memory.js'

let root = ''
let prevFile: string | undefined
let prevUrl: string | undefined
let prevModel: string | undefined

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'magpie-memory-semantic-'))
  prevFile = process.env.RELAY_MAGPIE_MEMORY_FILE
  prevUrl = process.env.MAGPIE_MEMORY_EMBED_URL
  prevModel = process.env.MAGPIE_MEMORY_EMBED_MODEL
  process.env.RELAY_MAGPIE_MEMORY_FILE = join(root, 'memory', 'memory.json')
  delete process.env.MAGPIE_MEMORY_EMBED_URL
  delete process.env.MAGPIE_MEMORY_EMBED_MODEL
})

afterEach(() => {
  vi.unstubAllGlobals()
  if (prevFile === undefined) delete process.env.RELAY_MAGPIE_MEMORY_FILE
  else process.env.RELAY_MAGPIE_MEMORY_FILE = prevFile
  if (prevUrl === undefined) delete process.env.MAGPIE_MEMORY_EMBED_URL
  else process.env.MAGPIE_MEMORY_EMBED_URL = prevUrl
  if (prevModel === undefined) delete process.env.MAGPIE_MEMORY_EMBED_MODEL
  else process.env.MAGPIE_MEMORY_EMBED_MODEL = prevModel
  rmSync(root, { recursive: true, force: true })
})

describe('local loopback memory embeddings', () => {
  it('accepts only loopback http(s) endpoints', () => {
    expect(isLoopbackEmbeddingUrl('http://127.0.0.1:11434/v1/embeddings')).toBe(true)
    expect(isLoopbackEmbeddingUrl('http://localhost:8080/v1/embeddings')).toBe(true)
    expect(isLoopbackEmbeddingUrl('http://[::1]:8080/v1/embeddings')).toBe(true)
    expect(isLoopbackEmbeddingUrl('https://api.openai.com/v1/embeddings')).toBe(false)
    expect(isLoopbackEmbeddingUrl('file:///tmp/embed')).toBe(false)
    expect(isLoopbackEmbeddingUrl('not a url')).toBe(false)
  })

  it('is disabled unless a loopback endpoint is configured, and speaks OpenAI embeddings', async () => {
    expect(getMemorySemanticEmbeddingProvider({})).toBeNull()
    expect(
      getMemorySemanticEmbeddingProvider({ MAGPIE_MEMORY_EMBED_URL: 'https://example.com/v1' }),
    ).toBeNull()

    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        data: [
          { index: 1, embedding: [0, 1] },
          { index: 0, embedding: [1, 0] },
        ],
      }),
    }))
    vi.stubGlobal('fetch', fetchMock)
    process.env.MAGPIE_MEMORY_EMBED_URL = 'http://127.0.0.1:11434/v1/embeddings'
    const provider = getMemorySemanticEmbeddingProvider()
    expect(provider?.name).toBe('loopback')
    expect(await provider!.embed(['甲', '乙'])).toEqual([
      [1, 0],
      [0, 1],
    ])
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('http://127.0.0.1:11434/v1/embeddings')
    expect(JSON.parse(String(init.body))).toEqual({
      model: 'nomic-embed-text',
      input: ['甲', '乙'],
    })
  })

  it('re-ranks by hybrid lexical + cosine and still honors scope filters', async () => {
    await saveMemoryRecord(
      { text: '项目统一使用中文回复', kind: 'preference', scope: 'global' },
      null,
      null,
    )
    await saveMemoryRecord(
      { text: '部署必须上生产服务器', kind: 'fact', scope: 'global' },
      null,
      null,
    )
    const fake: EmbeddingProvider = {
      name: 'fake',
      embed: async (texts) =>
        texts.map((t) => {
          if (t === '语言偏好' || t.startsWith('项目统一使用中文回复')) return [1, 0]
          if (t.startsWith('部署必须上生产服务器')) return [0, 1]
          return [0, 0]
        }),
    }
    const hits = await searchMemoryRecords(
      { text: '语言偏好', scopes: ['global'], kinds: [], tags: [], limit: 10 },
      { semanticProvider: fake },
    )
    expect(hits.map((h) => h.memory.text)).toEqual(['项目统一使用中文回复'])
    expect(hits[0]!.score).toBeGreaterThan(0)

    const filtered = await searchMemoryRecords(
      { text: '语言偏好', scopes: ['project:other'], kinds: [], tags: [], limit: 10 },
      { semanticProvider: fake },
    )
    expect(filtered).toEqual([])
  })

  it('falls back to lexical ranking when the semantic provider throws or answers malformed', async () => {
    await saveMemoryRecord(
      { text: '项目统一使用中文回复', kind: 'rule', tags: ['lang'] },
      null,
      null,
    )
    const broken: EmbeddingProvider = {
      name: 'broken',
      embed: async () => {
        throw new Error('embed down')
      },
    }
    const lexical = await searchMemoryRecords({
      text: '中文回复',
      scopes: ['global'],
      kinds: [],
      tags: [],
      limit: 10,
    })
    const fallback = await searchMemoryRecords(
      { text: '中文回复', scopes: ['global'], kinds: [], tags: [], limit: 10 },
      { semanticProvider: broken },
    )
    expect(fallback[0]!.memory.text).toBe('项目统一使用中文回复')
    expect(fallback[0]!.score).toBe(lexical[0]!.score)

    const malformed: EmbeddingProvider = {
      name: 'malformed',
      embed: async (texts) => texts.map((_, i) => (i === 0 ? [1, 0] : [1])),
    }
    const fallback2 = await searchMemoryRecords(
      { text: '中文回复', scopes: ['global'], kinds: [], tags: [], limit: 10 },
      { semanticProvider: malformed },
    )
    expect(fallback2[0]!.score).toBe(lexical[0]!.score)
  })
})
