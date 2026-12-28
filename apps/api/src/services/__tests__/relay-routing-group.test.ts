// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 路由组纯函数单测（2026-12-20 立，对标 Magpie routing group）。
 *
 * 钉住三件事：
 * 1. parseRoutingGroupModel 只认 `group/<合法 slug>`，其它一律 null（不误伤普通模型名）；
 * 2. planRoutingGroupOrder 的 order / rotate / weight 三种排序确定性可复现；
 * 3. 排序函数不修改入参（成员数组是缓存里的共享对象）。
 */
import { describe, it, expect, vi } from 'vitest'

vi.mock('../../db/index.js', () => ({ db: {}, dbRead: {} }))
vi.mock('../../utils/logger.js', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}))

import {
  assertRoutingGroupDecisionConstraints,
  classifyRoutingGroupKind,
  isValidRoutingGroupSlug,
  parseAutoGroupModel,
  parseRoutingGroupModel,
  planRoutingGroupForRequest,
  planRoutingGroupOrder,
  previewRoutingGroupPlan,
  resetRoutingGroupMarkedDecisionCacheForTest,
  resetRoutingGroupStickyForTest,
  sortMembersByMetric,
  strategyScoreOf,
  type ResolvedRoutingGroup,
} from '../relay-routing-group.js'

function group(partial: Partial<ResolvedRoutingGroup> = {}): ResolvedRoutingGroup {
  return {
    slug: 'daily',
    strategy: 'order',
    members: [
      { model: 'deepseek-v3', weight: 1, priority: 0 },
      { model: 'claude-sonnet-4.5', weight: 1, priority: 1 },
      { model: 'gpt-5', weight: 1, priority: 2 },
    ],
    ...partial,
  }
}

describe('parseRoutingGroupModel', () => {
  it('命中 group/<slug> 并返回 slug', () => {
    expect(parseRoutingGroupModel('group/daily')).toBe('daily')
    expect(parseRoutingGroupModel('  group/fast-1  ')).toBe('fast-1')
    expect(parseRoutingGroupModel('group/a.b_c')).toBe('a.b_c')
  })

  it('非 group 前缀 / 非法 slug / 空值一律 null', () => {
    expect(parseRoutingGroupModel('daily')).toBeNull()
    expect(parseRoutingGroupModel('stepfun/group/x')).toBeNull()
    expect(parseRoutingGroupModel('group/')).toBeNull()
    expect(parseRoutingGroupModel('group/BadSlug')).toBeNull()
    expect(parseRoutingGroupModel('group/-lead')).toBeNull()
    expect(parseRoutingGroupModel('')).toBeNull()
    expect(parseRoutingGroupModel(null)).toBeNull()
    expect(parseRoutingGroupModel(undefined)).toBeNull()
  })

  it('slug 最长 64：64 过、65 拒', () => {
    expect(parseRoutingGroupModel(`group/${'a'.repeat(64)}`)).toBe('a'.repeat(64))
    expect(parseRoutingGroupModel(`group/${'a'.repeat(65)}`)).toBeNull()
  })
})

describe('isValidRoutingGroupSlug', () => {
  it('小写字母/数字/._- 合法；大写、空格、中文不合法', () => {
    expect(isValidRoutingGroupSlug('a')).toBe(true)
    expect(isValidRoutingGroupSlug('fast_1.0-beta')).toBe(true)
    expect(isValidRoutingGroupSlug('A')).toBe(false)
    expect(isValidRoutingGroupSlug('.dot')).toBe(false)
    expect(isValidRoutingGroupSlug('有中文')).toBe(false)
  })
})

describe('parseAutoGroupModel（auto/<model> 同名自动组）', () => {
  it('剥 auto/ 前缀返回内部模型名', () => {
    expect(parseAutoGroupModel('auto/claude-sonnet-4.5')).toBe('claude-sonnet-4.5')
    expect(parseAutoGroupModel(' auto/kimi-k2 ')).toBe('kimi-k2')
  })

  it('非 auto 前缀 / 空 / 超长 → null', () => {
    expect(parseAutoGroupModel('group/daily')).toBeNull()
    expect(parseAutoGroupModel('auto/')).toBeNull()
    expect(parseAutoGroupModel('auto/   ')).toBeNull()
    expect(parseAutoGroupModel(`auto/${'x'.repeat(201)}`)).toBeNull()
    expect(parseAutoGroupModel(null)).toBeNull()
  })
})

describe('planRoutingGroupOrder', () => {
  it('order：按 resolve 已排好的 priority 顺序原样返回', () => {
    const g = group()
    const planned = planRoutingGroupOrder(g)
    expect(planned.map((m) => m.model)).toEqual(['deepseek-v3', 'claude-sonnet-4.5', 'gpt-5'])
    expect(planned).not.toBe(g.members)
  })

  it('rotate：按 seed 取模开头、保留相对顺序', () => {
    const g = group({ strategy: 'rotate' })
    expect(planRoutingGroupOrder(g, { rotateSeed: 0 }).map((m) => m.model)).toEqual([
      'deepseek-v3',
      'claude-sonnet-4.5',
      'gpt-5',
    ])
    expect(planRoutingGroupOrder(g, { rotateSeed: 1 }).map((m) => m.model)).toEqual([
      'claude-sonnet-4.5',
      'gpt-5',
      'deepseek-v3',
    ])
    expect(planRoutingGroupOrder(g, { rotateSeed: 4 }).map((m) => m.model)).toEqual([
      'claude-sonnet-4.5',
      'gpt-5',
      'deepseek-v3',
    ])
    expect(planRoutingGroupOrder(g, { rotateSeed: -1 }).map((m) => m.model)).toEqual([
      'gpt-5',
      'deepseek-v3',
      'claude-sonnet-4.5',
    ])
  })

  it('weight：加权无放回抽样——高权重先被抽中，全 0 退化原顺序', () => {
    const g = group({
      strategy: 'weight',
      members: [
        { model: 'a', weight: 9, priority: 0 },
        { model: 'b', weight: 1, priority: 1 },
      ],
    })
    expect(planRoutingGroupOrder(g, { random: () => 0 }).map((m) => m.model)).toEqual(['a', 'b'])
    expect(planRoutingGroupOrder(g, { random: () => 0.95 }).map((m) => m.model)).toEqual(['b', 'a'])
    const zero = group({
      strategy: 'weight',
      members: [
        { model: 'a', weight: 0, priority: 0 },
        { model: 'b', weight: 0, priority: 1 },
      ],
    })
    expect(planRoutingGroupOrder(zero, { random: () => 0.5 }).map((m) => m.model)).toEqual(['a', 'b'])
  })

  it('单成员：直接返回一份拷贝，不修改入参数组', () => {
    const g = group({ strategy: 'rotate', members: [{ model: 'solo', weight: 1, priority: 0 }] })
    const planned = planRoutingGroupOrder(g, { rotateSeed: 3 })
    expect(planned.map((m) => m.model)).toEqual(['solo'])
    expect(g.members.map((m) => m.model)).toEqual(['solo'])
  })
})

describe('sortMembersByMetric（cheap / fast / usage 的排序器）', () => {
  const members = [
    { model: 'a', weight: 1, priority: 0 },
    { model: 'b', weight: 1, priority: 1 },
    { model: 'c', weight: 1, priority: 2 },
  ]

  it('按指标升序、同分保持原顺序', () => {
    const scores: Record<string, number> = { a: 3, b: 1, c: 3 }
    expect(sortMembersByMetric(members, (m) => scores[m] ?? Infinity).map((x) => x.model)).toEqual([
      'b',
      'a',
      'c',
    ])
  })

  it('缺数用 Infinity 排到最后；0 分（usage 无调用）排最前', () => {
    expect(sortMembersByMetric(members, (m) => (m === 'c' ? 0 : Infinity)).map((x) => x.model)).toEqual([
      'c',
      'a',
      'b',
    ])
  })

  it('不修改入参数组', () => {
    sortMembersByMetric(members, () => 0)
    expect(members.map((m) => m.model)).toEqual(['a', 'b', 'c'])
  })
})

describe('strategyScoreOf / manual（对齐 Magpie 的 smart / pace / 手动）', () => {
  const base = {
    price: null,
    latencyMs: null,
    calls: null,
    earliestResetAt: null,
    remainingCredit: null,
  }

  it('smart：额度重置时刻越早分越小；无快照 +∞ 排最后', () => {
    expect(strategyScoreOf('smart', { ...base, earliestResetAt: 1_700_000_000_000 })).toBe(
      1_700_000_000_000,
    )
    expect(strategyScoreOf('smart', { ...base, earliestResetAt: null })).toBe(
      Number.POSITIVE_INFINITY,
    )
    expect(strategyScoreOf('smart', undefined)).toBe(Number.POSITIVE_INFINITY)
  })

  it('pace：剩余额度越高分越小（取负）；未知 +∞ 排最后', () => {
    expect(strategyScoreOf('pace', { ...base, remainingCredit: 50 })).toBe(-50)
    expect(strategyScoreOf('pace', { ...base, remainingCredit: 0 })).toBe(-0)
    expect(strategyScoreOf('pace', { ...base, remainingCredit: null })).toBe(
      Number.POSITIVE_INFINITY,
    )
  })

  it('原有 cheap / fast / usage 打分不变', () => {
    expect(strategyScoreOf('cheap', { ...base, price: 1.5 })).toBe(1.5)
    expect(strategyScoreOf('fast', { ...base, latencyMs: 800 })).toBe(800)
    expect(strategyScoreOf('usage', { ...base, calls: 3 })).toBe(3)
    expect(strategyScoreOf('usage', undefined)).toBe(0)
  })

  it('planRoutingGroupForRequest manual：只返回优先级最高的第一个成员，不切下一个', async () => {
    const planned = await planRoutingGroupForRequest(group({ strategy: 'manual' }))
    expect(planned.map((m) => m.model)).toEqual(['deepseek-v3'])
  })
})

describe('previewRoutingGroupPlan（路由实时预览）', () => {
  it('order 策略：按优先级顺序返回全部成员，不打分、无 intent 判定', async () => {
    const p = await previewRoutingGroupPlan(group({ strategy: 'order' }))
    expect(p.slug).toBe('daily')
    expect(p.strategy).toBe('order')
    expect(p.intent).toBeNull()
    expect(p.ordered.map((m) => m.model)).toEqual(['deepseek-v3', 'claude-sonnet-4.5', 'gpt-5'])
    expect(p.members).toHaveLength(3)
    expect(p.members.every((m) => m.score === null && m.metric === null)).toBe(true)
    expect(p.members.map((m) => m.priority)).toEqual([0, 1, 2])
  })

  it('manual 策略：ordered 只有第一个成员，但 members 仍列出全组', async () => {
    const p = await previewRoutingGroupPlan(group({ strategy: 'manual' }))
    expect(p.ordered.map((m) => m.model)).toEqual(['deepseek-v3'])
    expect(p.members).toHaveLength(3)
    expect(p.members.every((m) => m.score === null)).toBe(true)
  })

  it('intent 策略：带 messages 时返回复杂度判定结果，简单输入尝试顺序回落原顺序（测试环境无指标）', async () => {
    const simple = await previewRoutingGroupPlan(group({ strategy: 'intent' }), {
      messages: [{ role: 'user', content: '你好' }],
    })
    expect(simple.intent?.tier).toBe('simple')
    expect(simple.intent?.signals).toContain('简单指令')
    expect(simple.ordered.map((m) => m.model)).toEqual(['deepseek-v3', 'claude-sonnet-4.5', 'gpt-5'])

    const complex = await previewRoutingGroupPlan(group({ strategy: 'intent' }), {
      messages: [{ role: 'user', content: '请分析这段代码的架构问题并给出重构方案' }],
    })
    expect(complex.intent?.tier).toBe('complex')
    expect(complex.intent?.score).toBeGreaterThanOrEqual(2)
    expect(complex.members.every((m) => m.score === null)).toBe(true)
  })

  it('不带 messages 的 intent 预览按空输入判 simple，不抛错', async () => {
    const p = await previewRoutingGroupPlan(group({ strategy: 'intent' }))
    expect(p.intent?.tier).toBe('simple')
    expect(p.intent?.score).toBe(0)
  })
})

describe('planRoutingGroupForRequest 会话粘性（prompt cache 保护）', () => {
  it('rotate：同一 stickyKey 在 30 分钟内始终把上次选中的成员排到第一', async () => {
    resetRoutingGroupStickyForTest()
    const g = group({ strategy: 'rotate' })
    const t0 = 1_700_000_000_000
    const first = await planRoutingGroupForRequest(g, { rotateSeed: 1, stickyKey: 'key-A', now: t0 })
    expect(first.map((m) => m.model)).toEqual(['claude-sonnet-4.5', 'gpt-5', 'deepseek-v3'])
    // seed=2 基础顺序本应是 gpt-5 开头，粘性把上次的 claude-sonnet-4.5 拉回第一位
    const second = await planRoutingGroupForRequest(g, {
      rotateSeed: 2,
      stickyKey: 'key-A',
      now: t0 + 60_000,
    })
    expect(second.map((m) => m.model)).toEqual(['claude-sonnet-4.5', 'gpt-5', 'deepseek-v3'])
    expect(second).toHaveLength(3)
  })

  it('不同 stickyKey 各自粘各自的，互不影响', async () => {
    resetRoutingGroupStickyForTest()
    const g = group({ strategy: 'rotate' })
    const t0 = 1_700_000_000_000
    await planRoutingGroupForRequest(g, { rotateSeed: 1, stickyKey: 'key-A', now: t0 })
    const b = await planRoutingGroupForRequest(g, { rotateSeed: 2, stickyKey: 'key-B', now: t0 })
    expect(b[0]?.model).toBe('gpt-5')
    const aAgain = await planRoutingGroupForRequest(g, { rotateSeed: 2, stickyKey: 'key-A', now: t0 })
    expect(aAgain[0]?.model).toBe('claude-sonnet-4.5')
  })

  it('超过 30 分钟粘性失效，重新按 rotate 轮转并重新记粘性', async () => {
    resetRoutingGroupStickyForTest()
    const g = group({ strategy: 'rotate' })
    const t0 = 1_700_000_000_000
    const first = await planRoutingGroupForRequest(g, { rotateSeed: 1, stickyKey: 'key-A', now: t0 })
    expect(first[0]?.model).toBe('claude-sonnet-4.5')
    const expired = await planRoutingGroupForRequest(g, {
      rotateSeed: 3,
      stickyKey: 'key-A',
      now: t0 + 31 * 60_000,
    })
    expect(expired[0]?.model).toBe('deepseek-v3')
    // 新粘性已记下：之后即便 seed 变，仍以 deepseek-v3 开头
    const next = await planRoutingGroupForRequest(g, {
      rotateSeed: 1,
      stickyKey: 'key-A',
      now: t0 + 32 * 60_000,
    })
    expect(next[0]?.model).toBe('deepseek-v3')
  })

  it('weight：给了 stickyKey 时同一会话优先复用上次成员', async () => {
    resetRoutingGroupStickyForTest()
    const g = group({ strategy: 'weight' })
    const t0 = 1_700_000_000_000
    const first = await planRoutingGroupForRequest(g, {
      stickyKey: 'key-W',
      now: t0,
      random: () => 0,
    })
    expect(first[0]?.model).toBe('deepseek-v3')
    const second = await planRoutingGroupForRequest(g, {
      stickyKey: 'key-W',
      now: t0 + 1_000,
      random: () => 0.99,
    })
    expect(second[0]?.model).toBe('deepseek-v3')
  })

  it('粘住的成员被移出组后自然回落，不抛错', async () => {
    resetRoutingGroupStickyForTest()
    const g = group({ strategy: 'rotate' })
    const t0 = 1_700_000_000_000
    await planRoutingGroupForRequest(g, { rotateSeed: 1, stickyKey: 'key-R', now: t0 })
    const shrunk = group({
      strategy: 'rotate',
      slug: 'daily',
      members: [
        { model: 'deepseek-v3', weight: 1, priority: 0 },
        { model: 'gpt-5', weight: 1, priority: 2 },
      ],
    })
    const planned = await planRoutingGroupForRequest(shrunk, {
      rotateSeed: 1,
      stickyKey: 'key-R',
      now: t0 + 1_000,
    })
    expect(planned.map((m) => m.model)).toEqual(['gpt-5', 'deepseek-v3'])
  })

  it('order / dynamic 策略不受 stickyKey 影响', async () => {
    resetRoutingGroupStickyForTest()
    const g = group({ strategy: 'order' })
    const t0 = 1_700_000_000_000
    const a = await planRoutingGroupForRequest(g, { rotateSeed: 1, stickyKey: 'key-O', now: t0 })
    const b = await planRoutingGroupForRequest(g, { rotateSeed: 2, stickyKey: 'key-O', now: t0 + 1_000 })
    expect(a.map((m) => m.model)).toEqual(['deepseek-v3', 'claude-sonnet-4.5', 'gpt-5'])
    expect(b.map((m) => m.model)).toEqual(['deepseek-v3', 'claude-sonnet-4.5', 'gpt-5'])
  })
})

describe('决策模型 / 对话模型分组约束（第 236 批）', () => {
  it('按成员判定组类型：全决策 / 全对话 / 混合 / 自定义标记 / 嵌套继承', () => {
    resetRoutingGroupMarkedDecisionCacheForTest()
    expect(classifyRoutingGroupKind(['bailian/decision-model', 'typesafe/jev-latest'])).toBe(
      'decision',
    )
    expect(classifyRoutingGroupKind(['claude-sonnet-4.6', 'gpt-5'])).toBe('chat')
    expect(classifyRoutingGroupKind(['bailian/decision-model', 'claude-sonnet-4.6'])).toBe('mixed')
    expect(
      classifyRoutingGroupKind(['office/custom-rule', 'clef-latest'], {
        markedDecisionModels: new Set(['office/custom-rule']),
      }),
    ).toBe('decision')
    expect(
      classifyRoutingGroupKind(['office/custom-rule'], {
        markedDecisionModels: new Set(['custom-rule']),
      }),
    ).toBe('decision')
    const groupMembersBySlug = new Map<string, string[]>([
      ['deciders', ['bailian/decision-model']],
      ['mixed-inner', ['bailian/decision-model', 'gpt-5']],
      ['chatters', ['gpt-5']],
    ])
    expect(
      classifyRoutingGroupKind(['group/deciders'], { groupMembersBySlug }),
    ).toBe('decision')
    expect(classifyRoutingGroupKind(['group/deciders', 'gpt-5'], { groupMembersBySlug })).toBe(
      'mixed',
    )
    expect(classifyRoutingGroupKind(['group/chatters', 'group/deciders'], { groupMembersBySlug })).toBe(
      'mixed',
    )
    expect(classifyRoutingGroupKind(['group/mixed-inner'], { groupMembersBySlug })).toBe('mixed')
  })

  it('混合成员一律拒绝；决策组禁止规则、判断模型与非 order 策略；对话组不受限', () => {
    expect(() => assertRoutingGroupDecisionConstraints('mixed', {})).toThrow(
      'ROUTING_GROUP_MIXED_MODELS',
    )
    expect(() =>
      assertRoutingGroupDecisionConstraints('decision', {
        rules: [{ use: 'bailian/decision-model' }],
      }),
    ).toThrow('ROUTING_GROUP_DECISION_RESTRICTED:rules')
    expect(() =>
      assertRoutingGroupDecisionConstraints('decision', { classifier: 'gpt-5' }),
    ).toThrow('ROUTING_GROUP_DECISION_RESTRICTED:classifier')
    expect(() =>
      assertRoutingGroupDecisionConstraints('decision', { strategy: 'weight' }),
    ).toThrow('ROUTING_GROUP_DECISION_RESTRICTED:strategy')
    expect(() =>
      assertRoutingGroupDecisionConstraints('decision', {
        rules: [],
        classifier: null,
        strategy: 'order',
      }),
    ).not.toThrow()
    expect(() =>
      assertRoutingGroupDecisionConstraints('chat', {
        rules: [{ use: 'gpt-5' }],
        classifier: 'gpt-5',
        strategy: 'weight',
      }),
    ).not.toThrow()
  })
})
