// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工具检索的语义向量支路（第五轮）。
 *
 * 钉五件事：
 *   1. 向量数学：归一化 / 余弦 / 门槛映射；
 *   2. **全空接管**：词法一条都没命中时，余弦 ≥ 0.30 的工具直接进 hits（第七轮兑现，
 *      此前的实现只有近分微调、注释却声称已接管）；
 *   3. **接管不越界**：低于门槛仍返回空、条数受 3 条与 topK 双重截断；
 *   4. **近分微调有上限**：向量加分不超过 20，结构上抬不进地板，只改同档先后；
 *   5. embedder 客户端：批量、指纹增量、失败退化、维度漂移丢弃、开关关闭。
 *
 * 真实语料上的词法零回归由 `tool-search-quality`（49/49）与
 * `tool-search-natural-phrasings`（48/48）既有棘轮保证，本文件不重复。
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  TOOL_VECTOR_MAX_BONUS,
  TOOL_VECTOR_MIN_COSINE,
  TOOL_VECTOR_TAKEOVER_MAX,
  TOOL_VECTOR_TAKEOVER_MIN_COSINE,
  cosineSimilarity,
  normalizeVector,
  toolEmbeddingsEnabled,
  vectorScoreForCosine,
} from '../src/tools/tool-vectors.js'
import { createToolEmbedder, type ToolEmbedder } from '../src/tools/tool-embedding.js'
import { createToolSearchTool, searchTools, semanticNeighbors } from '../src/tools/tool-search.js'
import type { Tool } from '../src/tools/index.js'

/** 三个"描述里没有任何查询词"的假工具：保证词法分恒为 0，只剩向量。 */
function fakeTool(name: string, description: string): Tool {
  return {
    name,
    description,
    parameters: {},
    required: [],
    dangerLevel: 'read',
    execute: async () => ({ success: true, output: '' }),
  } as never
}

const FAKE_TOOLS = [
  fakeTool('write_file', 'protect the ledger entry'),
  fakeTool('grep', 'scan the orchard rows'),
  fakeTool('read_file', 'measure the orchard fence'),
]

const TOOL_VECTORS = new Map<string, number[]>([
  ['write_file', [0.9, 0.1]],
  ['grep', [0, 1]],
  ['read_file', [0.8, 0.2]],
])

afterEach(() => {
  delete process.env.IHUI_TOOL_EMBEDDINGS
  vi.unstubAllGlobals()
})

describe('tool-vectors：数学', () => {
  it('归一化后自身余弦为 1，正交为 0，反向为 -1', () => {
    const a = normalizeVector([3, 4])
    expect(cosineSimilarity(a, a)).toBeCloseTo(1, 6)
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0, 6)
    expect(cosineSimilarity([1, 0], [-1, 0])).toBeCloseTo(-1, 6)
    expect(cosineSimilarity([0, 0], [1, 0])).toBe(0)
  })

  it('门槛之下 0 分，门槛之上线性到上限', () => {
    expect(vectorScoreForCosine(0.1)).toBe(0)
    expect(vectorScoreForCosine(TOOL_VECTOR_MIN_COSINE)).toBe(0)
    expect(vectorScoreForCosine(1)).toBeCloseTo(TOOL_VECTOR_MAX_BONUS, 6)
    const mid = vectorScoreForCosine((TOOL_VECTOR_MIN_COSINE + 1) / 2)
    expect(mid).toBeGreaterThan(0)
    expect(mid).toBeLessThan(TOOL_VECTOR_MAX_BONUS)
  })

  it('开关默认开启，IHUI_TOOL_EMBEDDINGS=0 时关闭', () => {
    expect(toolEmbeddingsEnabled()).toBe(true)
    process.env.IHUI_TOOL_EMBEDDINGS = '0'
    expect(toolEmbeddingsEnabled()).toBe(false)
  })
})

describe('tool-search：向量支路', () => {
  it('语义近邻：全空查询按余弦给出第一梯队，含接近度百分比', () => {
    const neighbors = semanticNeighbors(
      FAKE_TOOLS,
      { queryVector: [1, 0], toolVectors: TOOL_VECTORS },
      3,
    )
    expect(neighbors.map((item) => item.name)).toEqual(['write_file', 'read_file'])
    expect(neighbors[0]!.cosine).toBeGreaterThan(neighbors[1]!.cosine)
  })

  it('语义近邻：无向量或最高余弦低于地板 ⇒ 空（不硬塞）', () => {
    expect(semanticNeighbors(FAKE_TOOLS, undefined, 3)).toEqual([])
    expect(
      semanticNeighbors(FAKE_TOOLS, { queryVector: [1, 0], toolVectors: new Map([['grep', [0, 1]]]) }, 3),
    ).toEqual([])
  })

  it('主检索：词法全空且余弦达接管门槛 ⇒ 直接进 hits（第七轮全空接管）', () => {
    const hits = searchTools(FAKE_TOOLS, ['帮我弄一下那个东西'], [], 3, {
      queryVector: [1, 0],
      toolVectors: TOOL_VECTORS,
    })
    expect(hits.map((hit) => hit.tool.name)).toEqual(['write_file', 'read_file'])
    // 接管时余弦是唯一信号：分数按百分制给，write_file cos≈0.994 ⇒ 99
    expect(hits[0]!.score).toBeGreaterThanOrEqual(95)
    expect(hits[0]!.score).toBeLessThanOrEqual(100)
  })

  it('主检索：词法全空但余弦低于接管门槛 ⇒ 空（不进主结果，交给参考区）', () => {
    expect(TOOL_VECTOR_TAKEOVER_MIN_COSINE).toBeCloseTo(0.3, 6)
    expect(TOOL_VECTOR_TAKEOVER_MAX).toBe(3)
    expect(searchTools(FAKE_TOOLS, ['帮我弄一下那个东西'], [], 3)).toEqual([])
    // cos([1,0],[0.2,0.98]) ≈ 0.20 < TOOL_VECTOR_TAKEOVER_MIN_COSINE(0.30)
    expect(
      searchTools(FAKE_TOOLS, ['帮我弄一下那个东西'], [], 3, {
        queryVector: [1, 0],
        toolVectors: new Map([['grep', [0.2, 0.98]]]),
      }),
    ).toEqual([])
  })

  it('接管条数受 TOOL_VECTOR_TAKEOVER_MAX 与 topK 双重截断', () => {    const many = [
      fakeTool('t1', 'aaa'),
      fakeTool('t2', 'bbb'),
      fakeTool('t3', 'ccc'),
      fakeTool('t4', 'ddd'),
    ]
    const vectors = new Map<string, number[]>([
      ['t1', [1, 0]],
      ['t2', [0.98, 0.2]],
      ['t3', [0.96, 0.28]],
      ['t4', [0.94, 0.34]],
    ])
    const query = ['这次真的一个字都不沾边']
    expect(searchTools(many, query, [], 5, { queryVector: [1, 0], toolVectors: vectors })).toHaveLength(3)
    expect(searchTools(many, query, [], 2, { queryVector: [1, 0], toolVectors: vectors })).toHaveLength(2)
  })

  it('模型点名了不存在的工具名时不接管（名字写错该走"最接近的名字"）', () => {
    expect(
      searchTools(FAKE_TOOLS, ['帮我弄一下那个东西'], ['git_blame'], 3, {
        queryVector: [1, 0],
        toolVectors: TOOL_VECTORS,
      }),
    ).toEqual([])
  })

  it('tool_search 空结果时输出参考区，且不写 revealed（拒答语义不变）', async () => {
    // 余弦压在 0.12~0.30 之间：够进参考区，不够接管 ⇒ 走"未命中 + 近邻"那条老路。
    const LOW_VECTORS = new Map<string, number[]>([
      ['write_file', [0.15, 0.99]],
      ['grep', [0.1, 0.995]],
      ['read_file', [0.12, 0.993]],
    ])
    const revealed = new Set<string>()
    const embedder: ToolEmbedder = {
      model: 'stub',
      prepare: async () => LOW_VECTORS,
      embedQuery: async () => [1, 0],
      stats: () => ({ requests: 0, failures: 0, cachedTools: 3 }),
    }
    const tool = createToolSearchTool({
      revealed,
      tools: () => FAKE_TOOLS,
      embed: embedder,
    })
    const result = await tool.execute({ queries: ['帮我弄一下那个东西'] }, {} as never)
    expect(result.success).toBe(true)
    expect(result.output).toContain('未命中任何工具')
    expect(result.output).toContain('语义近邻')
    expect(result.output).toContain('write_file')
    expect(revealed.size).toBe(0)
  })

  it('接管命中时直接走命中分支（不再落进空结果分支）', async () => {
    const revealed = new Set<string>()
    const embedder: ToolEmbedder = {
      model: 'stub',
      prepare: async () => TOOL_VECTORS,
      embedQuery: async () => [1, 0],
      stats: () => ({ requests: 0, failures: 0, cachedTools: 3 }),
    }
    const tool = createToolSearchTool({ revealed, tools: () => FAKE_TOOLS, embed: embedder })
    const result = await tool.execute({ queries: ['帮我弄一下那个东西'] }, {} as never)
    expect(result.output).not.toContain('未命中任何工具')
    expect(result.output).toContain('write_file')
  })

  it('词法有命中时向量只加分、上限 20，不引入新的未命中工具', () => {
    // 'ledger' 只在 write_file 描述里 → 词法命中 write_file；给 grep 高余弦也不许它挤进来
    const before = searchTools(FAKE_TOOLS, ['ledger'], [], 3)
    const after = searchTools(FAKE_TOOLS, ['ledger'], [], 3, {
      queryVector: [1, 0],
      toolVectors: new Map([['grep', [1, 0]]]),
    })
    expect(after.map((hit) => hit.tool.name)).toEqual(['write_file'])
    // grep 词法没命中 ⇒ 不在榜；write_file 无向量 ⇒ 分数不变（加分只给"既命中又相似"的工具）
    expect(after[0]!.score).toBeCloseTo(before[0]!.score, 6)

    const boosted = searchTools(FAKE_TOOLS, ['ledger'], [], 3, {
      queryVector: [1, 0],
      toolVectors: new Map([['write_file', [1, 0]]]),
    })
    const delta = boosted[0]!.score - before[0]!.score
    expect(delta).toBeGreaterThan(0)
    expect(delta).toBeLessThanOrEqual(TOOL_VECTOR_MAX_BONUS)
  })
})

describe('tool-embedding：客户端', () => {
  const cacheDir = path.join(os.tmpdir(), `ihui-embed-test-${process.pid}`)

  function stubFetch(handler: (body: { input: string[]; input_type?: string }) => unknown): string[] {
    const calls: string[] = []
    vi.stubGlobal('fetch', async (_url: string, init: { body: string }) => {
      const body = JSON.parse(init.body) as { input: string[]; input_type?: string }
      calls.push(body.input.join('|'))
      const result = handler(body)
      if (result === 'fail') return { ok: false, status: 500, json: async () => ({}) }
      return { ok: true, status: 200, json: async () => result }
    })
    return calls
  }

  it('批量补齐向量并落盘；第二次同工具面不再发请求（指纹命中）', async () => {
    fs.rmSync(cacheDir, { recursive: true, force: true })
    const cachePath = path.join(cacheDir, 'v.json')
    const seen = stubFetch((body) => ({
      data: body.input.map((text) => ({ embedding: text.length > 20 ? [1, 0, 0] : [0, 1, 0] })),
    }))
    const embedder = createToolEmbedder({
      endpoint: 'http://stub/v1/embeddings',
      apiKey: 'k',
      model: 'm1',
      cachePath,
    })!
    const first = await embedder.prepare(FAKE_TOOLS)
    expect(first?.size).toBe(FAKE_TOOLS.length)
    expect(seen.length).toBe(1)
    expect(fs.existsSync(cachePath)).toBe(true)

    // 新进程等价：同工具面直接吃缓存
    const again = createToolEmbedder({ endpoint: 'http://stub/v1/embeddings', apiKey: 'k', model: 'm1', cachePath })!
    expect((await again.prepare(FAKE_TOOLS))?.size).toBe(FAKE_TOOLS.length)
    expect(seen.length).toBe(1)

    // 改一枚工具的描述 ⇒ 只有它重算（1 条 input）
    const drifted = [FAKE_TOOLS[0]!, fakeTool('grep', 'scan the orchard rows (v2)'), FAKE_TOOLS[2]!]
    await again.prepare(drifted)
    expect(seen.length).toBe(2)
    expect(seen[1]!.split('|').length).toBe(1)
  })

  it('端点失败返回 null（调用方退纯词法），不抛错', async () => {
    stubFetch(() => 'fail')
    const embedder = createToolEmbedder({
      endpoint: 'http://stub/v1/embeddings',
      apiKey: 'k',
      model: 'm1',
      cachePath: path.join(cacheDir, 'never.json'),
    })!
    expect(await embedder.prepare(FAKE_TOOLS)).toBeNull()
    expect(await embedder.embedQuery('任意')).toBeNull()
    expect(embedder.stats().failures).toBeGreaterThan(0)
  })

  it('维度漂移整段丢弃并清缓存（换模型不混算）', async () => {
    fs.rmSync(cacheDir, { recursive: true, force: true })
    const cachePath = path.join(cacheDir, 'dim.json')
    let call = 0
    stubFetch(() => {
      call += 1
      return { data: FAKE_TOOLS.map(() => ({ embedding: call === 1 ? [1, 0] : [1, 0, 0] })) }
    })
    const embedder = createToolEmbedder({
      endpoint: 'http://stub/v1/embeddings',
      apiKey: 'k',
      model: 'm1',
      cachePath,
    })!
    expect((await embedder.prepare(FAKE_TOOLS))?.size).toBe(3)
    // 第二次：缓存里是 2 维；改一枚工具的描述迫使重新请求，而请求返回 3 维 ⇒ 整段丢弃
    const second = createToolEmbedder({
      endpoint: 'http://stub/v1/embeddings',
      apiKey: 'k',
      model: 'm1',
      cachePath,
    })!
    const drifted = [FAKE_TOOLS[0]!, fakeTool('grep', 'scan the orchard rows (v2)'), FAKE_TOOLS[2]!]
    expect(await second.prepare(drifted)).toBeNull()
  })

  it('开关关闭时 construct 直接 null；三要素缺失也是 null', () => {
    process.env.IHUI_TOOL_EMBEDDINGS = '0'
    expect(
      createToolEmbedder({ endpoint: 'http://x', apiKey: 'k', model: 'm' }),
    ).toBeNull()
    delete process.env.IHUI_TOOL_EMBEDDINGS
    expect(createToolEmbedder({ endpoint: '', apiKey: 'k', model: 'm' })).toBeNull()
    expect(createToolEmbedder({ endpoint: 'http://x', apiKey: '', model: 'm' })).toBeNull()
  })
})

describe('tool-embedding：ToolEmbedder 契约', () => {
  it('假 embedder 可被 searchTools 消费（注入面可用）', async () => {
    const embedder: ToolEmbedder = {
      model: 'stub',
      prepare: async () => TOOL_VECTORS,
      embedQuery: async () => [1, 0],
      stats: () => ({ requests: 0, failures: 0, cachedTools: 3 }),
    }
    const toolVectors = await embedder.prepare(FAKE_TOOLS)
    const queryVector = await embedder.embedQuery('任意')
    const neighbors = semanticNeighbors(
      FAKE_TOOLS,
      { queryVector: queryVector ?? [], toolVectors: toolVectors ?? new Map() },
      2,
    )
    expect(neighbors[0]?.name).toBe('write_file')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
