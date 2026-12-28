// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  buildNewsResetCalendar,
  buildNewsResetOverview,
  buildNewsResetStats,
  isNewsResetEventPending,
  normalizeNewsResetDetail,
  normalizeNewsResetOverview,
  normalizeNewsResetProviderId,
  normalizeNewsResetSnapshot,
  predictNextNewsReset,
  renderNewsResetOverviewMarkdown,
  renderNewsResetProviderMarkdown,
  type NewsResetSnapshot,
} from '../resets'

const CODEX_RECENT = {
  schemaVersion: 1,
  timezone: 'Asia/Shanghai',
  today: '2026-12-10',
  checkedAt: '2026-12-10T23:42:11.155+08:00',
  historyFrom: '2026-12-03T00:00:00.000+08:00',
  count: 1,
  events: [
    {
      id: 'reset-2127987172976529572-2-1',
      type: 'direct_reset',
      label: '全员重置',
      displayLabel: '额度重置',
      presentation: { status: 'confirmed', scopeKnown: false, kindExplicit: true },
      status: 'confirmed',
      title: 'Codex 额度重置已完成',
      scope: '',
      createdAt: '2026-12-02T12:44:12.000+08:00',
      updatedAt: '2026-12-03T15:47:17.000+08:00',
      confirmedAt: '2026-12-03T15:47:17.000+08:00',
      occurredOn: null,
      confirmationBasis: 'source_post',
      schedule: {
        precision: 'deadline',
        from: '2026-12-03T16:00:00.000+08:00',
        through: '2026-12-03T16:00:00.000+08:00',
        label: '北京时间预计 12月3日 16:00 前',
      },
      posts: [
        {
          id: '2128395632465576043',
          author: 'thsottiaux',
          publishedAt: '2026-12-03T15:47:17.000+08:00',
          stage: '确认完成',
          text: '我的 dot 刚刚确认重置已经完成',
          originalText: 'My dot just confirmed that the reset is done',
          fullText: '我的 dot 刚刚确认重置已经完成',
          fullOriginalText: 'My dot just confirmed that the reset is done',
          context: [],
          url: 'https://x.com/thsottiaux/status/2128395632465576043',
        },
        {
          id: '2127987172976529572',
          author: 'thsottiaux',
          publishedAt: '2026-12-02T12:44:12.000+08:00',
          stage: '预告',
          text: '明天，我们再重置一次。',
          originalText: 'Tomorrow, we reset again.',
          fullText: '明天，我们再重置一次。',
          fullOriginalText: 'Tomorrow, we reset again.',
          context: [
            {
              id: '2127647342405054646',
              author: 'thsottiaux',
              relation: 'quote',
              text: '明天太平洋时间下午4点左右全球重置。',
              originalText: 'Global reset tomorrow around 4pm PST.',
              url: 'https://x.com/i/status/2127647342405054646',
            },
          ],
          url: 'https://x.com/thsottiaux/status/2127987172976529572',
        },
      ],
      url: 'https://aihot.news/codex-reset',
    },
  ],
  activities: [
    {
      id: '2128395632465576043',
      author: 'thsottiaux',
      publishedAt: '2026-12-03T15:47:17.000+08:00',
      eventIds: ['reset-2127987172976529572-2-1'],
      kind: 'event_update',
      text: '我的 dot 刚刚确认重置已经完成',
      originalText: 'My dot just confirmed that the reset is done',
      statusChanged: true,
      action: 'confirm',
      url: 'https://x.com/thsottiaux/status/2128395632465576043',
    },
  ],
  monitor: {
    status: 'healthy',
    lastAttemptAt: '2026-12-10T23:42:11.155+08:00',
    lastCollectedAt: '2026-12-10T23:42:11.155+08:00',
    pendingCount: 0,
  },
  outage: null,
}

function confirmedReset(id: string, occurredOn: string): Record<string, unknown> {
  return {
    id,
    type: 'direct_reset',
    label: '全员重置',
    displayLabel: '额度重置',
    status: 'confirmed',
    confirmedAt: `${occurredOn}T12:00:00.000+08:00`,
    occurredOn,
  }
}

describe('resets 归一化', () => {
  it('解析 AIHOT 五家快照结构：事件/原帖/引用上下文/动态/监控状态', () => {
    const snapshot = normalizeNewsResetSnapshot(CODEX_RECENT)
    expect(snapshot.events).toHaveLength(1)
    const event = snapshot.events[0]!
    expect(event.id).toBe('reset-2127987172976529572-2-1')
    expect(event.kind).toBe('reset')
    expect(event.statusKey).toBe('confirmed')
    // occurredOn 为空时落到计划时间（+08 的自然日）
    expect(event.day).toBe('2026-12-03')
    expect(event.schedule?.label).toContain('北京时间预计')
    expect(event.posts).toHaveLength(2)
    expect(event.posts[1]!.context[0]).toMatchObject({
      author: 'thsottiaux',
      relation: 'quote',
      text: '明天太平洋时间下午4点左右全球重置。',
    })
    expect(snapshot.activities).toHaveLength(1)
    expect(snapshot.activities[0]!.action).toBe('confirm')
    expect(snapshot.monitor?.status).toBe('healthy')
    expect(snapshot.today).toBe('2026-12-10')
  })

  it('重置卡类型识别（credit_issue → credit），坏数据不抛错', () => {
    const snapshot = normalizeNewsResetSnapshot({
      events: [
        { id: 'c1', type: 'credit_issue', label: '额度重置卡', status: 'confirmed', occurredOn: '2026-12-05' },
        null,
        'bad',
        { id: 'c2', type: 'direct_reset', status: 'rumored', schedule: { from: 'not-a-date' } },
      ],
    })
    expect(snapshot.events.map((e) => e.kind).sort()).toEqual(['credit', 'reset'])
    const credit = snapshot.events.find((e) => e.id === 'c1')
    expect(credit?.day).toBe('2026-12-05')
    const noise = snapshot.events.find((e) => e.id === 'c2')
    expect(noise?.statusKey).toBe('rumored')
    expect(noise?.day).toBeNull()
    expect(normalizeNewsResetSnapshot(undefined).events).toEqual([])
  })

  it('provider slug 宽容归一，未知返回空串', () => {
    expect(normalizeNewsResetProviderId('Grok_Bot')).toBe('grok-bot')
    expect(normalizeNewsResetProviderId(' codex ')).toBe('codex')
    expect(normalizeNewsResetProviderId('unknown')).toBe('')
  })
})

describe('resets 统计与推算', () => {
  const events = normalizeNewsResetSnapshot({
    events: [
      confirmedReset('r1', '2026-10-01'),
      confirmedReset('r2', '2026-10-09'),
      confirmedReset('r3', '2026-10-20'),
      confirmedReset('r4', '2026-11-02'),
      confirmedReset('r5', '2026-11-15'),
      confirmedReset('r6', '2026-12-01'),
      { id: 'c1', type: 'credit_issue', status: 'confirmed', confirmedAt: '2026-11-20T10:00:00.000+08:00' },
    ],
  }).events

  it('90 天统计：重置次数、重置卡次数、平均/中位间隔、上次重置与天数', () => {
    const nowMs = Date.parse('2026-12-21T10:00:00.000+08:00')
    const stats = buildNewsResetStats(events, nowMs)
    expect(stats.resetCount).toBe(6)
    expect(stats.creditCount).toBe(1)
    expect(stats.avgIntervalDays).toBe(12.2)
    expect(stats.medianIntervalDays).toBe(13)
    expect(stats.lastResetDay).toBe('2026-12-01')
    expect(stats.daysSinceLastReset).toBe(20)
  })

  it('下次窗口按 25%/50%/75% 分位推算，样本不足 3 次返回 null', () => {
    const nowMs = Date.parse('2026-12-21T10:00:00.000+08:00')
    const prediction = predictNextNewsReset(events, nowMs)
    expect(prediction).not.toBeNull()
    expect(prediction?.sampleSize).toBe(5)
    // 12-12~12-14 的推算窗口已过（今天是 12-21），按中位间隔 13 天滚动到下一个窗口
    expect(prediction?.windowStartDay).toBe('2026-12-25')
    expect(prediction?.windowEndDay).toBe('2026-12-27')
    expect(prediction?.pointDay).toBe('2026-12-27')
    expect(prediction?.confidence).toBe('medium')

    const tooFew = normalizeNewsResetSnapshot({ events: [confirmedReset('a', '2026-12-01')] }).events
    expect(predictNextNewsReset(tooFew, nowMs)).toBeNull()
  })

  it('待生效判定：未确认且有未走完的计划窗口', () => {
    const [pending, expired] = normalizeNewsResetSnapshot({
      events: [
        { id: 'p', type: 'direct_reset', status: 'scheduled', schedule: { from: '2026-12-20T10:00:00+08:00', through: '2026-12-23T10:00:00+08:00' } },
        { id: 'e', type: 'direct_reset', status: 'scheduled', schedule: { from: '2026-12-01T10:00:00+08:00', through: '2026-12-02T10:00:00+08:00' } },
      ],
    }).events
    const nowMs = Date.parse('2026-12-21T10:00:00.000+08:00')
    expect(isNewsResetEventPending(pending!, nowMs)).toBe(true)
    expect(isNewsResetEventPending(expired!, nowMs)).toBe(false)
  })
})

describe('resets 月历与总览', () => {
  it('月历周一开头：2026 年 12 月首格是 11-30，共 5 周', () => {
    const weeks = buildNewsResetCalendar(2026, 11, '2026-12-21')
    expect(weeks[0]![0]!.date).toBe('2026-11-30')
    expect(weeks[0]![0]!.inMonth).toBe(false)
    expect(weeks[0]![1]!.date).toBe('2026-12-01')
    expect(weeks[0]![1]!.inMonth).toBe(true)
    expect(weeks.length).toBe(5)
    const today = weeks.flat().find((cell) => cell.isToday)
    expect(today?.date).toBe('2026-12-21')
  })

  it('五家总览：统计、待生效预告、时间线倒序与 stale 标记', () => {
    const nowMs = Date.parse('2026-12-21T10:00:00.000+08:00')
    const codexSnapshot: NewsResetSnapshot = normalizeNewsResetSnapshot({
      events: [
        confirmedReset('r6', '2026-12-01'),
        { id: 'p1', type: 'direct_reset', status: 'scheduled', schedule: { from: '2026-12-20T10:00:00+08:00', through: '2026-12-23T10:00:00+08:00' }, displayLabel: '额度重置' },
      ],
    })
    const claudeSnapshot = normalizeNewsResetSnapshot({
      events: [confirmedReset('c1', '2026-12-10')],
    })
    const overview = buildNewsResetOverview(
      [
        { provider: 'codex', snapshot: codexSnapshot, fetchedAt: '2026-12-21T09:30:00.000+08:00', lastError: null },
        { provider: 'claude', snapshot: claudeSnapshot, fetchedAt: '2026-12-20T10:00:00.000+08:00', lastError: 'AIHOT 567' },
      ],
      nowMs,
    )
    expect(overview.providers).toHaveLength(5)
    const codex = overview.providers.find((p) => p.id === 'codex')
    expect(codex?.pendingCount).toBe(1)
    expect(codex?.stale).toBe(false)
    const claude = overview.providers.find((p) => p.id === 'claude')
    expect(claude?.stale).toBe(true)
    expect(claude?.lastError).toBe('AIHOT 567')
    expect(overview.pending.map((p) => p.provider)).toEqual(['codex'])
    expect(overview.timeline[0]?.provider).toBe('claude')
    expect(overview.timeline[0]?.day).toBe('2026-12-10')
  })

  it('客户端兜底归一：缺字段/垃圾输入不白屏', () => {
    const fallback = normalizeNewsResetOverview(null)
    expect(fallback.providers).toHaveLength(5)
    expect(fallback.providers.every((p) => p.available === false)).toBe(true)
    const detail = normalizeNewsResetDetail({ snapshot: CODEX_RECENT }, 'codex')
    expect(detail.provider.id).toBe('codex')
    expect(detail.snapshot.events).toHaveLength(1)
    expect(detail.stats.resetCount).toBe(1)
  })
})

describe('resets Agent Markdown', () => {
  it('单服务 Markdown 带统计、推算说明与事件原帖', () => {
    const detail = normalizeNewsResetDetail(
      { snapshot: CODEX_RECENT, fetchedAt: '2026-12-21T09:30:00.000+08:00' },
      'codex',
    )
    const markdown = renderNewsResetProviderMarkdown(detail)
    expect(markdown).toContain('# OpenAI Codex 额度重置记录')
    expect(markdown).toContain('近 90 天统计')
    expect(markdown).toContain('非官方预告')
    expect(markdown).toContain('2026-12-03')
    expect(markdown).toContain('我的 dot 刚刚确认重置已经完成')
  })

  it('总览 Markdown 列出五家与待生效预告', () => {
    const overview = buildNewsResetOverview(
      [{ provider: 'minimax', snapshot: normalizeNewsResetSnapshot(CODEX_RECENT), fetchedAt: '2026-12-21T09:30:00+08:00', lastError: null }],
      Date.parse('2026-12-21T10:00:00.000+08:00'),
    )
    const markdown = renderNewsResetOverviewMarkdown(overview)
    expect(markdown).toContain('MiniMax')
    expect(markdown).toContain('五家 AI 额度重置监控总览')
  })
})
describe('resets 归一化幂等与 Markdown 稳定性', () => {
  it('已归一化快照二次归一不丢归属日与原帖', () => {
    const once = normalizeNewsResetSnapshot(CODEX_RECENT)
    const rich = {
      ...once,
      events: once.events.map((event) => ({ ...event, day: '2026-12-10', occurredOn: '2026-12-03' })),
    }
    const twice = normalizeNewsResetSnapshot(rich)
    expect(twice.events[0]?.day).toBe('2026-12-10')
    expect(twice.events[0]?.posts.length).toBe(once.events[0]?.posts.length)
    expect(twice.events[0]?.rawType).toBe(once.events[0]?.rawType)
  })

  it('总览 Markdown 时间戳取同步时间而非请求时刻，间隔多次生成内容一致', () => {
    const rows = [{ provider: 'codex' as const, snapshot: normalizeNewsResetSnapshot(CODEX_RECENT), fetchedAt: '2026-12-21T09:30:00+08:00', lastError: null }]
    const a = renderNewsResetOverviewMarkdown(buildNewsResetOverview(rows, Date.parse('2026-12-21T10:00:00+08:00')))
    const b = renderNewsResetOverviewMarkdown(buildNewsResetOverview(rows, Date.parse('2026-12-21T10:25:00+08:00')))
    expect(a).toBe(b)
    expect(a).toContain('2026-12-21T09:30:00+08:00')
  })
})
describe('resets 待生效判定：旧传闻不常驻', () => {
  it('数月前无时间窗的 scheduled/rumored 不算待生效，近 7 天的仍保留', () => {
    const nowMs = Date.parse('2026-12-21T10:00:00+08:00')
    const snap = normalizeNewsResetSnapshot({
      today: '2026-12-21',
      checkedAt: '2026-12-21T09:00:00+08:00',
      events: [
        { id: 'old', type: 'direct_reset', status: 'rumored', occurredOn: '2026-06-29', displayLabel: '旧传闻' },
        { id: 'fresh', type: 'direct_reset', status: 'scheduled', occurredOn: '2026-12-18', displayLabel: '新预告' },
        { id: 'future', type: 'direct_reset', status: 'scheduled', occurredOn: '2026-12-30', displayLabel: '未来预告' },
      ],
    })
    const pendingIds = snap.events.filter((event) => isNewsResetEventPending(event, nowMs)).map((e) => e.id).sort()
    expect(pendingIds).toEqual(['fresh', 'future'])
  })
})
describe('resets 推算窗口过期自动向后滚动', () => {
  it('上次重置很久以前时给出不早于今天的下一个窗口', () => {
    const events = normalizeNewsResetSnapshot({
      today: '2026-12-21',
      checkedAt: '2026-12-21T09:00:00+08:00',
      events: ['2026-10-10', '2026-10-20', '2026-10-30', '2026-11-09', '2026-11-19'].map((day, i) => ({
        id: `old-${i}`,
        type: 'direct_reset',
        status: 'confirmed',
        occurredOn: day,
        confirmedAt: `${day}T12:00:00+08:00`,
      })),
    }).events
    const prediction = predictNextNewsReset(events, Date.parse('2026-12-21T10:00:00+08:00'))
    expect(prediction).not.toBeNull()
    expect(prediction!.windowEndDay >= '2026-12-21').toBe(true)
    expect(prediction!.windowStartDay <= prediction!.windowEndDay).toBe(true)
    expect(prediction!.pointDay >= prediction!.windowStartDay && prediction!.pointDay <= prediction!.windowEndDay).toBe(true)
  })
})
describe('resets 空统计不伪造零值与无近期重置不硬算窗口', () => {
  it('stats 为 null 时归一化后仍为 null（不变成 0 天）', () => {
    const detail = normalizeNewsResetDetail(
      {
        provider: 'claude',
        snapshot: normalizeNewsResetSnapshot({
          today: '2026-12-21',
          checkedAt: '2026-12-21T10:00:00+08:00',
          events: [
            { id: 'c1', type: 'credit_grant', label: '重置卡发放', status: 'confirmed', occurredOn: '2026-11-11' },
          ],
        }),
        stats: {
          windowDays: 90,
          resetCount: 0,
          creditCount: 4,
          avgIntervalDays: null,
          medianIntervalDays: null,
          lastResetDay: null,
          daysSinceLastReset: null,
        },
        prediction: null,
      },
      'claude',
    )
    expect(detail.stats.avgIntervalDays).toBeNull()
    expect(detail.stats.medianIntervalDays).toBeNull()
    expect(detail.stats.daysSinceLastReset).toBeNull()
    expect(detail.prediction).toBeNull()
  })

  it('近 90 天没有 3 次已确认重置时不推算窗口', () => {
    const events = normalizeNewsResetSnapshot({
      today: '2026-12-21',
      checkedAt: '2026-12-21T09:00:00+08:00',
      events: ['2026-02-01', '2026-02-10', '2026-02-20', '2026-03-01'].map((day, i) => ({
        id: `ancient-${i}`,
        type: 'direct_reset',
        status: 'confirmed',
        occurredOn: day,
        confirmedAt: `${day}T12:00:00+08:00`,
      })),
    }).events
    expect(predictNextNewsReset(events, Date.parse('2026-12-21T10:00:00+08:00'))).toBeNull()
  })
})