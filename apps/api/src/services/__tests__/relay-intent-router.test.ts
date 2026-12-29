// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 意图路由分类器单测（2026-12-20 立，对标 Magpie intent routing）。
 *
 * 钉住：最后一条 user 文本提取（字符串/数组/跳过非 user）、简单与复杂判定边界、
 * planIntentOrder 简单走最便宜/复杂保优先级顺序、以及 intent 策略接入 planRoutingGroupForRequest。
 */
import { describe, it, expect, vi } from 'vitest'

vi.mock('../../db/index.js', () => ({ db: {}, dbRead: {} }))
vi.mock('../../utils/logger.js', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}))

import {
  classifyIntent,
  classifyIntentAsync,
  classifyIntentWithBuiltinModel,
  extractIntentText,
  scoreBuiltinIntentSmallModel,
} from '../relay-intent-router.js'
import {
  ROUTING_GROUP_STRATEGIES,
  planIntentOrder,
  planRoutingGroupForRequest,
  type ResolvedRoutingGroup,
  type RoutingStrategyMetric,
} from '../relay-routing-group.js'

function metric(partial: Partial<RoutingStrategyMetric>): RoutingStrategyMetric {
  return {
    price: 0,
    latencyMs: 0,
    calls: 0,
    earliestResetAt: null,
    remainingCredit: null,
    ...partial,
  }
}

describe('extractIntentText', () => {
  it('取最后一条 user 字符串 content', () => {
    const messages = [
      { role: 'system', content: '你是助手' },
      { role: 'user', content: '第一条' },
      { role: 'assistant', content: '回复' },
      { role: 'user', content: '最后一条' },
    ]
    expect(extractIntentText(messages)).toBe('最后一条')
  })

  it('content 为数组时拼接 text / input_text 片段并忽略图片', () => {
    const messages = [
      {
        role: 'user',
        content: [
          { type: 'text', text: '看看这张图' },
          { type: 'image_url', image_url: { url: 'https://x/y.png' } },
          { type: 'input_text', text: '补充说明' },
        ],
      },
    ]
    expect(extractIntentText(messages)).toBe('看看这张图\n补充说明')
  })

  it('没有 user 消息或入参不是数组返回空串', () => {
    expect(extractIntentText([{ role: 'assistant', content: 'hi' }])).toBe('')
    expect(extractIntentText(null)).toBe('')
    expect(extractIntentText('字符串')).toBe('')
  })
})

describe('classifyIntent', () => {
  it('空输入与寒暄走 simple', () => {
    expect(classifyIntent('').tier).toBe('simple')
    expect(classifyIntent('你好！').tier).toBe('simple')
    expect(classifyIntent('好的').tier).toBe('simple')
    expect(classifyIntent('thanks').tier).toBe('simple')
  })

  it('短翻译/总结类指令走 simple', () => {
    expect(classifyIntent('帮我把这句话翻译成英文：今天天气很好').tier).toBe('simple')
    expect(classifyIntent('总结一下上面这段内容').tier).toBe('simple')
  })

  it('含代码块与报错的请求走 complex 并给出命中特征', () => {
    const v = classifyIntent('请分析这段代码为什么报错：```ts\nfunction a() { return b }\n```')
    expect(v.tier).toBe('complex')
    expect(v.score).toBeGreaterThanOrEqual(2)
    expect(v.signals).toContain('代码/编程')
    expect(v.signals).toContain('推理/设计类要求')
  })

  it('证明/推导类走 complex', () => {
    expect(classifyIntent('证明勾股定理并推导通项公式').tier).toBe('complex')
  })

  it('写函数/脚本类走 complex', () => {
    expect(classifyIntent('写一个快速排序的函数').tier).toBe('complex')
  })

  it('长输入叠加多问会累加到 complex', () => {
    const long = '我这边有一份运营数据需要整理，'.repeat(12) + '第一问：怎么汇总？第二问：怎么展示？'
    expect(classifyIntent(long).tier).toBe('complex')
  })
})

describe('planIntentOrder', () => {
  const members = [
    { model: 'strong', weight: 1, priority: 0 },
    { model: 'mid', weight: 1, priority: 1 },
    { model: 'cheap', weight: 1, priority: 2 },
  ]
  const prices: Record<string, number> = { strong: 30, mid: 8, cheap: 1 }

  it('simple：按单价升序，最便宜优先；缺价排最后', () => {
    const ordered = planIntentOrder(members, 'simple', (m) =>
      m === 'strong' ? undefined : metric({ price: prices[m] ?? 0 }),
    )
    expect(ordered.map((m) => m.model)).toEqual(['cheap', 'mid', 'strong'])
  })

  it('complex：保持原优先级顺序且返回新数组', () => {
    const ordered = planIntentOrder(members, 'complex', (m) => metric({ price: prices[m] ?? 0 }))
    expect(ordered.map((m) => m.model)).toEqual(['strong', 'mid', 'cheap'])
    expect(ordered).not.toBe(members)
  })
})

describe('intent 策略接入', () => {
  const group: ResolvedRoutingGroup = {
    slug: 'smart-daily',
    strategy: 'intent',
    members: [
      { model: 'strong', weight: 1, priority: 0 },
      { model: 'cheap', weight: 1, priority: 1 },
    ],
  }

  it('策略枚举包含 intent', () => {
    expect(ROUTING_GROUP_STRATEGIES).toContain('intent')
  })

  it('复杂请求直接保持优先级顺序（不查库）', async () => {
    const planned = await planRoutingGroupForRequest(group, {
      messages: [{ role: 'user', content: '请分析这段代码的架构问题并给出重构方案' }],
    })
    expect(planned.map((m) => m.model)).toEqual(['strong', 'cheap'])
  })

  it('简单请求查不到价格指标时回落原顺序（不抛错）', async () => {
    const planned = await planRoutingGroupForRequest(group, {
      messages: [{ role: 'user', content: '你好' }],
    })
    expect(planned.map((m) => m.model)).toEqual(['strong', 'cheap'])
  })
})

describe('意图路由小模型（2026-12-20）', () => {
  it('内置小模型词权重：复杂词正分、寒暄/翻译负分，并合并进分类结果', () => {
    expect(scoreBuiltinIntentSmallModel('请分析这个架构并重构').score).toBeGreaterThan(0)
    expect(scoreBuiltinIntentSmallModel('你好，谢谢').score).toBeLessThan(0)
    const v = classifyIntentWithBuiltinModel('你好，谢谢')
    expect(v.tier).toBe('simple')
    expect(v.source).toBe('builtin_small_model')
    expect(v.signals.some((s) => s.startsWith('小模型词:'))).toBe(true)
  })

  it('配置本机小模型时按小模型输出 tier，请求体带模型名与 prompt', async () => {
    let capturedUrl = ''
    let capturedBody: Record<string, unknown> | null = null
    const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
      capturedUrl = String(url)
      capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>
      return new Response(
        JSON.stringify({
          choices: [{ message: { role: 'assistant', content: '```json\n{"tier":"complex","score":8,"signals":["代码调试"]}\n```' } }],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )
    }) as typeof fetch
    const v = await classifyIntentAsync('看看这个报错', {
      env: { RELAY_INTENT_MODEL_URL: 'http://127.0.0.1:9000/v1', RELAY_INTENT_MODEL_NAME: 'tiny-intent' },
      fetchImpl: fakeFetch,
    })
    expect(capturedUrl).toBe('http://127.0.0.1:9000/v1/chat/completions')
    expect(capturedBody?.['model']).toBe('tiny-intent')
    expect(v.tier).toBe('complex')
    expect(v.score).toBe(8)
    expect(v.source).toBe('small_model')
    expect(v.model).toBe('tiny-intent')
    expect(v.signals).toContain('小模型:tiny-intent')
    expect(v.signals).toContain('代码调试')
  })

  it('小模型返回非法 JSON/不可用时回落内置模型并标注降级，不抛错', async () => {
    const badFetch = (async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: '不是 JSON' } }] }), {
        status: 200,
      })) as typeof fetch
    const bad = await classifyIntentAsync('帮我翻译这段话', {
      env: { RELAY_INTENT_MODEL_URL: 'http://127.0.0.1:9000/v1' },
      fetchImpl: badFetch,
    })
    expect(bad.tier).toBe('simple')
    expect(bad.source).toBe('builtin_small_model')
    expect(bad.signals.some((s) => s.startsWith('小模型降级:'))).toBe(true)

    const downFetch = (async () => {
      throw new Error('ECONNREFUSED')
    }) as typeof fetch
    const down = await classifyIntentAsync('请分析这个架构', {
      env: { RELAY_INTENT_MODEL_URL: 'http://127.0.0.1:9000/v1' },
      fetchImpl: downFetch,
    })
    expect(down.tier).toBe('complex')
    expect(down.signals.some((s) => s.includes('ECONNREFUSED'))).toBe(true)
  })

  it('RELAY_INTENT_SMALL_MODEL=off 时即使配了 URL 也走内置小模型', async () => {
    let called = false
    const fakeFetch = (async () => {
      called = true
      return new Response('{}', { status: 200 })
    }) as typeof fetch
    const v = await classifyIntentAsync('你好', {
      env: { RELAY_INTENT_MODEL_URL: 'http://127.0.0.1:9000/v1', RELAY_INTENT_SMALL_MODEL: 'off' },
      fetchImpl: fakeFetch,
    })
    expect(called).toBe(false)
    expect(v.source).toBe('builtin_small_model')
  })
})
