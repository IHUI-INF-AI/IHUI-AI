// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 路由组规则 / 会话保持 / 意图判断模型单测（2026-12-21 立，对标 Magpie routing group rules）。
 *
 * 钉住：轮次识别（新轮 vs 工具续轮）、条件匹配（tokens/图片/推理/Agent/压缩/目录/时段/星期/when）、
 * pause 规则、意图分类提示词与回答解析、规则命中置顶 + useEffort、分类器缓存/冷却、
 * 同一轮沿用不重问分类器、95% 上下文溢出换更大窗口成员、stays 四档语义与 strict 不降级。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../../db/index.js', () => ({ db: {}, dbRead: {} }))
vi.mock('../../utils/logger.js', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}))

import {
  analyzeRoutingRequest,
  buildClassifierPrompt,
  collectIntentCandidates,
  collectPausedModels,
  extractFoldersFromSystemText,
  matchRuleByIntentAnswer,
  matchWhenExpression,
  normalizeRoutingGroupRules,
  parseClassifierAnswer,
  parseDaySpec,
  timeWindowMatches,
  type RoutingGroupRule,
} from '../relay-routing-group-rules.js'
import {
  planRoutingGroupDecision,
  resetRoutingGroupStickyForTest,
  type ClassifierCall,
  type ResolvedRoutingGroup,
} from '../relay-routing-group.js'
import {
  hoistMemberToFront,
  pickOverflowReplacement,
  recallRoutingGroupSession,
  rememberRoutingGroupSession,
  resetRoutingGroupSessionForTest,
  ROUTING_GROUP_AUTO_IDLE_MS,
  ROUTING_GROUP_SESSION_TTL_MS,
} from '../relay-routing-group-session.js'

const NOW = new Date('2026-12-21T10:30:00+08:00')

function group(partial: Partial<ResolvedRoutingGroup> = {}): ResolvedRoutingGroup {
  return {
    slug: 'smart',
    strategy: 'order',
    members: [
      { model: 'cheap-model', weight: 1, priority: 0 },
      { model: 'pro-model', weight: 1, priority: 1 },
      { model: 'huge-model', weight: 1, priority: 2 },
    ],
    ...partial,
  }
}

function userMsg(text: string): { role: string; content: unknown } {
  return { role: 'user', content: text }
}

describe('analyzeRoutingRequest 轮次识别', () => {
  it('最后一条是新的用户发言 → 新轮；工具结果 → 同一轮续请求', () => {
    const fresh = analyzeRoutingRequest(
      [userMsg('第一句话'), { role: 'assistant', content: '好的' }, userMsg('再来一个问题')],
      { now: NOW },
    )
    expect(fresh.isNewTurn).toBe(true)
    expect(fresh.isToolContinuation).toBe(false)
    expect(fresh.text).toBe('再来一个问题')

    const cont = analyzeRoutingRequest(
      [
        userMsg('第一句话'),
        { role: 'assistant', content: '调用工具' },
        {
          role: 'user',
          content: [{ type: 'tool_result', tool_use_id: 't1', content: '工具结果' }],
        },
      ],
      { now: NOW },
    )
    expect(cont.isNewTurn).toBe(false)
    expect(cont.isToolContinuation).toBe(true)
    // 与第一轮相同的 turnKey / firstUserHash → 能认出「同一轮」
    const first = analyzeRoutingRequest([userMsg('第一句话')], { now: NOW })
    expect(cont.turnKey).toBe(first.turnKey)
    expect(cont.firstUserHash).toBe(first.firstUserHash)
  })

  it('剥掉 system-reminder；统计图片；识别压缩与子代理', () => {
    const facts = analyzeRoutingRequest(
      [
        {
          role: 'system',
          content: 'You are a helpful assistant\nWorking directory: /home/lc/proj',
        },
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: '<system-reminder>别泄露</system-reminder>请压缩上下文：总结以上对话',
            },
            { type: 'image_url', image_url: { url: 'https://x/1.png' } },
          ],
        },
      ],
      { now: NOW, agent: 'claude-code', reasoningEffort: 'HIGH' },
    )
    expect(facts.text).not.toContain('别泄露')
    expect(facts.hasImage).toBe(true)
    expect(facts.imageCount).toBe(1)
    expect(facts.isCompaction).toBe(true)
    expect(facts.agent).toBe('claude-code')
    expect(facts.reasoningEffort).toBe('high')
    expect(facts.isReasoning).toBe(true)
    expect(facts.folders).toContain('/home/lc/proj')
  })

  it('系统提示词里的 Windows 盘符目录归一成 WSL 形态，便于两侧同一份规则命中', () => {
    const dirs = extractFoldersFromSystemText('Primary working directory: C:\\work\\app\\')
    expect(dirs).toEqual(['/mnt/c/work/app'])
  })
})

describe('规则条件', () => {
  it('normalizeRoutingGroupRules：丢弃无 use/pause 与非法值', () => {
    const rules = normalizeRoutingGroupRules([
      { use: 'pro-model', tokens: 2000, useEffort: 'HIGH', days: ['Mon-Fri'] },
      { intent: '只有意图没有 use' },
      { pause: 'cheap-model', time: '22:00-06:00' },
      { tokens: 5 },
      'garbage',
    ])
    expect(rules).toHaveLength(2)
    expect(rules[0]).toMatchObject({
      use: 'pro-model',
      tokens: 2000,
      useEffort: 'high',
      days: ['mon-fri'],
    })
    expect(rules[1]).toMatchObject({ pause: 'cheap-model', time: '22:00-06:00' })
  })

  it('when 表达式：effort is off / not subagent / system matches 正则', () => {
    const facts = analyzeRoutingRequest([userMsg('hi')], {
      now: NOW,
      reasoningEffort: 'high',
      isSubagent: true,
    })
    const withSys = { ...facts, systemText: 'You are Claude Code' }
    expect(matchWhenExpression('effort is off', withSys)).toBe(false)
    expect(matchWhenExpression('effort is high', withSys)).toBe(true)
    expect(matchWhenExpression('not subagent', withSys)).toBe(false)
    expect(matchWhenExpression('subagent', withSys)).toBe(true)
    expect(matchWhenExpression('system matches Claude\\s+Code', withSys)).toBe(true)
    expect(matchWhenExpression('system not matches Claude', withSys)).toBe(false)
    expect(matchWhenExpression('system matches [坏正则', withSys)).toBe(false)
  })

  it('时间窗支持跨零点；星期别名与区间', () => {
    const late = new Date('2026-12-21T23:30:00+08:00')
    expect(timeWindowMatches('22:00-06:00', late)).toBe(true)
    expect(timeWindowMatches('09:00-18:00', late)).toBe(false)
    expect(timeWindowMatches('09:00-18:00', NOW)).toBe(true)
    expect(parseDaySpec('mon-fri')).toEqual([1, 2, 3, 4, 5])
    expect(parseDaySpec('工作日')).toEqual([1, 2, 3, 4, 5])
    expect(parseDaySpec('sun')).toEqual([0])
    expect(parseDaySpec('nonsense')).toEqual([])
  })

  it('folders / exceptFolders 目录匹配（含子目录）', () => {
    const facts = analyzeRoutingRequest([userMsg('hi')], { now: NOW, cwd: '/work/big/proj' })
    const rule: RoutingGroupRule = { use: 'pro-model', folders: ['/work/big'] }
    expect(collectIntentCandidates([rule], facts)).toEqual([])
    expect(matchRuleByIntentAnswer([rule], facts, [], null).use).toBe('pro-model')
    // 例外目录生效时本条规则不命中
    const exempt: RoutingGroupRule = { use: 'pro-model', exceptFolders: ['/work/big'] }
    expect(matchRuleByIntentAnswer([exempt], facts, [], null).use).toBeUndefined()
  })

  it('collectIntentCandidates：收集意图候选，遇到不带意图且基础条件满足的规则就停', () => {
    const facts = analyzeRoutingRequest([userMsg('hi')], { now: NOW, reasoningEffort: 'high' })
    const rules: RoutingGroupRule[] = [
      { use: 'a', intent: '写代码', reasoning: true },
      { use: 'b', intent: '翻译', reasoning: true },
      { use: 'c', reasoning: true },
      { use: 'd', intent: '不该被看到', reasoning: true },
    ]
    expect(collectIntentCandidates(rules, facts)).toEqual(['写代码', '翻译'])
    // 基础条件不满足的规则跳过（reasoning:false 要求关了推理）
    const rules2: RoutingGroupRule[] = [
      { use: 'a', intent: '写代码', reasoning: false },
      { use: 'b', intent: '闲聊', reasoning: true },
    ]
    expect(collectIntentCandidates(rules2, facts)).toEqual(['闲聊'])
  })

  it('collectPausedModels：按时段/星期/Agent/exceptFolders 暂停模型', () => {
    const facts = analyzeRoutingRequest([userMsg('hi')], {
      now: NOW,
      agent: 'codex',
      cwd: '/work/other',
    })
    const rules: RoutingGroupRule[] = [
      { pause: 'cheap-model', time: '09:00-18:00' },
      { pause: 'pro-model', time: '09:00-18:00', agents: ['claude-code'] },
      { pause: 'huge-model', exceptFolders: ['/work/big'] },
    ]
    expect(collectPausedModels(rules, facts)).toEqual(['cheap-model', 'huge-model'])
  })

  it('分类器提示词：编号意图 + 截短消息；回答解析取第一个整数并校验范围', () => {
    const long = `${'甲'.repeat(3500)}${'乙'.repeat(800)}`
    const prompt = buildClassifierPrompt({ intents: ['写代码', '闲聊'], message: long })
    expect(prompt).not.toBeNull()
    expect(prompt!.user).toContain('1. 写代码')
    expect(prompt!.user).toContain('2. 闲聊')
    expect(prompt!.user.length).toBeLessThan(4500)
    expect(prompt!.user).toContain('…')
    expect(buildClassifierPrompt({ intents: [], message: 'hi' })).toBeNull()
    expect(buildClassifierPrompt({ intents: ['x'], message: '  ' })).toBeNull()

    expect(parseClassifierAnswer(' 2\n', 2)).toBe(2)
    expect(parseClassifierAnswer('0', 2)).toBe(0)
    expect(parseClassifierAnswer('答案：1', 2)).toBe(1)
    expect(parseClassifierAnswer('3', 2)).toBeNull()
    expect(parseClassifierAnswer('不知道', 2)).toBeNull()
  })

  it('matchRuleByIntentAnswer：按回答选中对应意图规则；回答 0/失败时只有不带意图的规则能命中', () => {
    const facts = analyzeRoutingRequest([userMsg('hi')], { now: NOW })
    const rules: RoutingGroupRule[] = [
      { use: 'pro-model', intent: '写代码' },
      { use: 'cheap-model', intent: '闲聊' },
    ]
    expect(matchRuleByIntentAnswer(rules, facts, ['写代码', '闲聊'], 2)).toMatchObject({
      ruleIndex: 1,
      use: 'cheap-model',
      matchedIntent: '闲聊',
    })
    expect(matchRuleByIntentAnswer(rules, facts, ['写代码', '闲聊'], 0).ruleIndex).toBe(-1)
    expect(matchRuleByIntentAnswer(rules, facts, ['写代码', '闲聊'], null).ruleIndex).toBe(-1)
    const withFallback: RoutingGroupRule[] = [...rules, { use: 'huge-model', tokens: 1 }]
    expect(matchRuleByIntentAnswer(withFallback, facts, ['写代码', '闲聊'], null)).toMatchObject({
      ruleIndex: 2,
      use: 'huge-model',
    })
  })
})

describe('planRoutingGroupDecision 规则 / 判断模型 / 会话保持', () => {
  beforeEach(() => {
    resetRoutingGroupStickyForTest()
  })

  it('基础条件命中的规则把指定成员置顶并带出 useEffort', async () => {
    const g = group({
      rules: [{ use: 'pro-model', tokens: 1, useEffort: 'high' }],
    })
    const decision = await planRoutingGroupDecision(g, {
      messages: [userMsg('帮我分析一个复杂问题')],
      stickyKey: 'k1',
      now: NOW.getTime(),
    })
    expect(decision.ordered.map((m) => m.model)).toEqual(['pro-model', 'cheap-model', 'huge-model'])
    expect(decision.effort).toBe('high')
    expect(decision.trace.rule).toMatchObject({ ruleIndex: 0, use: 'pro-model', useEffort: 'high' })
    expect(decision.noFallback).toBe(false)
  })

  it('意图型规则：问判断模型选对应模型；同消息二次命中 10 分钟缓存；失败后 30 秒冷却', async () => {
    let calls = 0
    const classifierCall: ClassifierCall = async () => {
      calls += 1
      return { ok: true, content: '2' }
    }
    const g = group({
      classifier: 'small-model',
      rules: [
        { use: 'pro-model', intent: '写代码' },
        { use: 'cheap-model', intent: '闲聊' },
      ],
    })
    const first = await planRoutingGroupDecision(g, {
      messages: [userMsg('今天天气不错')],
      stickyKey: 'k2',
      now: NOW.getTime(),
      classifierCall,
    })
    expect(first.ordered[0]?.model).toBe('cheap-model')
    expect(first.trace.classifier).toMatchObject({ asked: true, answer: 2, answerIntent: '闲聊' })
    expect(calls).toBe(1)

    const second = await planRoutingGroupDecision(g, {
      messages: [userMsg('今天天气不错')],
      stickyKey: 'k3',
      now: NOW.getTime() + 1000,
      classifierCall,
    })
    expect(second.trace.classifier).toMatchObject({ asked: true, fromCache: true, answer: 2 })
    expect(calls).toBe(1)

    const failing: ClassifierCall = async () => {
      calls += 1
      return { ok: false, error: '上游 429' }
    }
    const failed = await planRoutingGroupDecision(g, {
      messages: [userMsg('新的一条消息')],
      stickyKey: 'k4',
      now: NOW.getTime() + 2000,
      classifierCall: failing,
    })
    expect(failed.trace.classifier?.error).toContain('429')
    const cooled = await planRoutingGroupDecision(g, {
      messages: [userMsg('另一条不同消息')],
      stickyKey: 'k5',
      now: NOW.getTime() + 3000,
      classifierCall: failing,
    })
    expect(cooled.trace.classifier?.asked).toBe(false)
    expect(cooled.trace.classifier?.error).toContain('冷却中')
  })

  it('规则指定的模型不在组里 → 记 ruleSkipped 并回落到原顺序', async () => {
    const g = group({ rules: [{ use: 'missing-model', tokens: 1 }] })
    const decision = await planRoutingGroupDecision(g, {
      messages: [userMsg('你好')],
      stickyKey: 'k6',
      now: NOW.getTime(),
    })
    expect(decision.ordered[0]?.model).toBe('cheap-model')
    expect(decision.trace.ruleSkipped?.reason).toContain('不在这个路由组')
  })

  it('pause 规则把成员本轮移出尝试顺序', async () => {
    const g = group({ rules: [{ pause: 'cheap-model', time: '09:00-18:00' }] })
    const decision = await planRoutingGroupDecision(g, {
      messages: [userMsg('你好')],
      stickyKey: 'k7',
      now: NOW.getTime(),
    })
    expect(decision.ordered.map((m) => m.model)).toEqual(['pro-model', 'huge-model'])
    expect(decision.trace.paused).toEqual(['cheap-model'])
  })

  it('同一轮的后续请求沿用本轮决定，不再询问判断模型；95% 上下文时换到更大窗口成员', async () => {
    let calls = 0
    const classifierCall: ClassifierCall = async () => {
      calls += 1
      return { ok: true, content: '1' }
    }
    const g = group({
      classifier: 'small-model',
      rules: [{ use: 'cheap-model', intent: '写代码' }],
    })
    const turnStart = [userMsg('第一句话')]
    const first = await planRoutingGroupDecision(g, {
      messages: turnStart,
      stickyKey: 'k8',
      now: NOW.getTime(),
      classifierCall,
      contextLengthOf: (m) => (m === 'cheap-model' ? 10 : m === 'pro-model' ? 500 : 1000),
    })
    expect(first.ordered[0]?.model).toBe('cheap-model')
    expect(calls).toBe(1)

    const contMessages = [
      userMsg('第一句话'),
      { role: 'assistant', content: '调用工具中……' },
      { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't', content: '工具结果' }] },
    ]
    const cont = await planRoutingGroupDecision(g, {
      messages: contMessages,
      stickyKey: 'k8',
      now: NOW.getTime() + 5_000,
      classifierCall,
      contextLengthOf: (m) => (m === 'cheap-model' ? 10 : m === 'pro-model' ? 500 : 1000),
    })
    expect(calls).toBe(1)
    expect(cont.trace.session).toMatchObject({ applied: true, sameTurn: true })
    // 上下文已远超 cheap-model 的 10 → 换到窗口最大的 huge-model
    expect(cont.trace.overflow).toEqual({ from: 'cheap-model', to: 'huge-model' })
    expect(cont.ordered[0]?.model).toBe('huge-model')
  })

  it('stays=session：新一轮没有规则命中时沿用上次成员；stays=turn：新一轮重选；stays=strict 不降级', async () => {
    const base = group({ strategy: 'rotate' })
    const t0 = NOW.getTime()
    const first = await planRoutingGroupDecision(base, {
      rotateSeed: 0,
      messages: [userMsg('第一句话')],
      stickyKey: 'k9',
      now: t0,
    })
    expect(first.ordered[0]?.model).toBe('cheap-model')

    // auto：新一轮距上次 60 秒 ≤ 30 分钟 → 即便 seed 变了也沿用 cheap-model
    const autoNext = await planRoutingGroupDecision(base, {
      rotateSeed: 1,
      messages: [userMsg('第一句话'), { role: 'assistant', content: '答' }, userMsg('新问题')],
      stickyKey: 'k9',
      now: t0 + 60_000,
    })
    expect(autoNext.ordered[0]?.model).toBe('cheap-model')
    expect(autoNext.trace.session).toMatchObject({ mode: 'auto', applied: true })

    // auto：超过 30 分钟无请求 → 重选（新 stickyKey 单独起会话，避免上面 60 秒那次已续期）
    const base2 = group({ strategy: 'rotate' })
    await planRoutingGroupDecision(base2, {
      rotateSeed: 0,
      messages: [userMsg('第一句话')],
      stickyKey: 'k9b',
      now: t0,
    })
    const autoExpired = await planRoutingGroupDecision(base2, {
      rotateSeed: 1,
      messages: [userMsg('第一句话'), { role: 'assistant', content: '答' }, userMsg('新问题 2')],
      stickyKey: 'k9b',
      now: t0 + ROUTING_GROUP_AUTO_IDLE_MS + 1_000,
    })
    expect(autoExpired.ordered[0]?.model).toBe('pro-model')

    // turn：新一轮立即重选
    resetRoutingGroupStickyForTest()
    await planRoutingGroupDecision(group({ strategy: 'rotate', stays: 'turn' }), {
      rotateSeed: 0,
      messages: [userMsg('第一句话')],
      stickyKey: 'k10',
      now: t0,
    })
    const turnNext = await planRoutingGroupDecision(group({ strategy: 'rotate', stays: 'turn' }), {
      rotateSeed: 1,
      messages: [userMsg('第一句话'), { role: 'assistant', content: '答' }, userMsg('新问题')],
      stickyKey: 'k10',
      now: t0 + 1_000,
    })
    expect(turnNext.ordered[0]?.model).toBe('pro-model')

    // off：同一轮的后继也不记忆
    resetRoutingGroupStickyForTest()
    const offStart = await planRoutingGroupDecision(group({ strategy: 'rotate', stays: 'off' }), {
      rotateSeed: 0,
      messages: [userMsg('第一句话')],
      stickyKey: 'k11',
      now: t0,
    })
    expect(offStart.trace.session).toBeNull()
    const offCont = await planRoutingGroupDecision(group({ strategy: 'rotate', stays: 'off' }), {
      rotateSeed: 1,
      messages: [
        userMsg('第一句话'),
        { role: 'user', content: [{ type: 'tool_result', content: 'x' }] },
      ],
      stickyKey: 'k11',
      now: t0 + 1000,
    })
    expect(offCont.ordered[0]?.model).toBe('pro-model')

    // strict：不降级标记 + 整个会话锁定
    resetRoutingGroupStickyForTest()
    const strictStart = await planRoutingGroupDecision(group({ stays: 'strict' }), {
      messages: [userMsg('第一句话')],
      stickyKey: 'k12',
      now: t0,
    })
    expect(strictStart.noFallback).toBe(true)
  })

  it('dryRun 预览不写会话记忆与分类器缓存', async () => {
    let calls = 0
    const classifierCall: ClassifierCall = async () => {
      calls += 1
      return { ok: true, content: '1' }
    }
    const g = group({
      classifier: 'small-model',
      rules: [{ use: 'pro-model', intent: '写代码' }],
    })
    await planRoutingGroupDecision(g, {
      messages: [userMsg('写点代码')],
      stickyKey: 'k13',
      now: NOW.getTime(),
      classifierCall,
      dryRun: true,
    })
    await planRoutingGroupDecision(g, {
      messages: [userMsg('写点代码')],
      stickyKey: 'k13',
      now: NOW.getTime() + 1000,
      classifierCall,
      dryRun: true,
    })
    expect(calls).toBe(2)
    expect(
      recallRoutingGroupSession({
        slug: 'smart',
        sessionKey: 'k13',
        firstUserHash: analyzeRoutingRequest([userMsg('写点代码')], { now: NOW }).firstUserHash,
        turnKey: '',
        now: NOW.getTime(),
      }),
    ).toBeNull()
  })
})

describe('relay-routing-group-session 会话表与溢出', () => {
  beforeEach(() => resetRoutingGroupSessionForTest())

  it('同一轮 sameTurn、TTL 24 小时过期、idleMs 取距上次请求的空闲时间', () => {
    const t0 = 1_700_000_000_000
    rememberRoutingGroupSession({
      slug: 's',
      sessionKey: 'key',
      firstUserHash: 'f',
      turnKey: 'turn-1',
      model: 'm1',
      effort: 'high',
      ruleIndex: 2,
      now: t0,
    })
    const same = recallRoutingGroupSession({
      slug: 's',
      sessionKey: 'key',
      firstUserHash: 'f',
      turnKey: 'turn-1',
      now: t0 + 60_000,
    })
    expect(same).toMatchObject({
      model: 'm1',
      effort: 'high',
      ruleIndex: 2,
      sameTurn: true,
      idleMs: 60_000,
    })
    const next = recallRoutingGroupSession({
      slug: 's',
      sessionKey: 'key',
      firstUserHash: 'f',
      turnKey: 'turn-2',
      now: t0 + 120_000,
    })
    expect(next).toMatchObject({ model: 'm1', sameTurn: false, idleMs: 60_000 })
    // 第一句话不同（子代理）= 不同的会话记忆
    expect(
      recallRoutingGroupSession({
        slug: 's',
        sessionKey: 'key',
        firstUserHash: 'f-sub',
        turnKey: 'turn-1',
        now: t0,
      }),
    ).toBeNull()
    // 超过 24 小时无请求 → 过期（上面最后一次 recall 在 t0+120s 续了期）
    expect(
      recallRoutingGroupSession({
        slug: 's',
        sessionKey: 'key',
        firstUserHash: 'f',
        turnKey: 'turn-1',
        now: t0 + 120_000 + ROUTING_GROUP_SESSION_TTL_MS + 1,
      }),
    ).toBeNull()
  })

  it('hoistMemberToFront 不改原数组；pickOverflowReplacement 只在 ≥95% 且窗口更大时才换', () => {
    const ordered = [{ model: 'a' }, { model: 'b' }, { model: 'c' }]
    const hoisted = hoistMemberToFront(ordered, 'c')
    expect(hoisted?.map((x) => x.model)).toEqual(['c', 'a', 'b'])
    expect(ordered.map((x) => x.model)).toEqual(['a', 'b', 'c'])
    expect(hoistMemberToFront(ordered, 'zzz')).toBeNull()

    const ctx: Record<string, number> = { a: 100, b: 300, c: 200 }
    expect(pickOverflowReplacement(ordered, 'a', 50, (m) => ctx[m] ?? null)).toBeNull()
    expect(pickOverflowReplacement(ordered, 'a', 96, (m) => ctx[m] ?? null)?.model).toBe('b')
    // 候选都不比当前大 → 留在原模型
    expect(pickOverflowReplacement(ordered, 'b', 1000, (m) => ctx[m] ?? null)).toBeNull()
  })
})
