// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it } from 'vitest'
import {
  buildSchedulePayload,
  describeScheduleError,
  emptyScheduleDraft,
  scheduleDraftOf,
  scheduleTriggerText,
  sortScheduleItems,
  type MasterScheduleItem,
} from '../master-schedule-meta'

function item(patch: Partial<MasterScheduleItem>): MasterScheduleItem {
  return {
    taskId: 't1',
    kind: 'remind',
    target: null,
    title: null,
    text: '喝水',
    triggerType: 'cron',
    triggerConfig: { hour: '9', minute: '0' },
    nextRunAt: '2026-12-17T01:00:00Z',
    createdAt: '2026-12-16T00:00:00Z',
    enabled: true,
    ...patch,
  }
}

describe('master-schedule-meta', () => {
  it('触发规则翻人话：每天/每周/每 N 分钟/每 N 小时/一次性/未知', () => {
    expect(
      scheduleTriggerText({ triggerType: 'cron', triggerConfig: { hour: '9', minute: '5' } }),
    ).toBe('每天 9:05')
    expect(
      scheduleTriggerText({
        triggerType: 'cron',
        triggerConfig: { hour: '8', minute: '0', day_of_week: '1' },
      }),
    ).toBe('周一 8:00')
    expect(scheduleTriggerText({ triggerType: 'interval', triggerConfig: { minutes: 90 } })).toBe(
      '每 90 分钟',
    )
    expect(scheduleTriggerText({ triggerType: 'interval', triggerConfig: { minutes: 120 } })).toBe(
      '每 2 小时',
    )
    expect(scheduleTriggerText({ triggerType: 'interval', triggerConfig: { minutes: 5 } })).toBe(
      '7×24 常驻（约每 5 分钟一轮）',
    )
    expect(
      scheduleTriggerText({
        triggerType: 'date',
        triggerConfig: { run_date: '2026-12-16T01:00:00.000Z' },
      }),
    ).toMatch(/^一次性 · \d{2}-\d{2} \d{2}:\d{2}$/)
    expect(scheduleTriggerText({ triggerType: 'weird', triggerConfig: {} })).toBe('weird')
  })

  it('列表按下次触发先后排，没有下次的按创建时间倒序兜底', () => {
    const sorted = sortScheduleItems([
      item({ taskId: 'none-old', nextRunAt: null, createdAt: '2026-12-01T00:00:00Z' }),
      item({ taskId: 'late', nextRunAt: '2026-12-18T00:00:00Z' }),
      item({ taskId: 'early', nextRunAt: '2026-12-17T00:00:00Z' }),
      item({ taskId: 'none-new', nextRunAt: null, createdAt: '2026-12-10T00:00:00Z' }),
    ])
    expect(sorted.map((row) => row.taskId)).toEqual(['early', 'late', 'none-new', 'none-old'])
  })

  it('新建表单：内容必填、每日时刻校验、间隔 5–1440、一次性时刻转 ISO', () => {
    expect(buildSchedulePayload(emptyScheduleDraft())).toEqual({
      ok: false,
      error: '先写一句要提醒什么',
    })

    const daily = buildSchedulePayload({
      ...emptyScheduleDraft(),
      text: '  写日报  ',
      dailyAt: '9:05',
      agent: ' 办公助手 ',
    })
    expect(daily).toEqual({
      ok: true,
      payload: { text: '写日报', dailyAt: '09:05', dispatchTo: '办公助手', task: '写日报' },
    })

    expect(buildSchedulePayload({ ...emptyScheduleDraft(), text: 'x', dailyAt: '25:00' }).ok).toBe(
      false,
    )
    expect(
      buildSchedulePayload({ ...emptyScheduleDraft(), text: 'x', kind: 'interval', minutes: '4' })
        .ok,
    ).toBe(false)
    expect(
      buildSchedulePayload({ ...emptyScheduleDraft(), text: 'x', kind: 'interval', minutes: '30' }),
    ).toEqual({
      ok: true,
      payload: { text: 'x', everyMinutes: 30 },
    })
    expect(
      buildSchedulePayload({ ...emptyScheduleDraft(), text: 'x', kind: 'once', at: '不是时间' }).ok,
    ).toBe(false)

    const once = buildSchedulePayload({
      ...emptyScheduleDraft(),
      text: '交材料',
      kind: 'once',
      at: '2026-12-16 09:00',
    })
    expect(once.ok).toBe(true)
    if (once.ok) {
      const parsed = new Date(once.payload.at ?? '')
      expect(parsed.getFullYear()).toBe(2026)
      expect(parsed.getMonth()).toBe(11)
      expect(parsed.getDate()).toBe(16)
      expect(parsed.getHours()).toBe(9)
    }
  })

  it('编辑：清空智能体名明确改回纯提醒，工作流条目不动编排字段', () => {
    const dispatch = item({
      kind: 'dispatch',
      target: '办公助手',
      text: '查库存',
      triggerType: 'cron',
    })
    const draft = scheduleDraftOf(dispatch)
    expect(draft.agent).toBe('办公助手')
    const cleared = buildSchedulePayload({ ...draft, agent: '' }, dispatch)
    expect(cleared).toEqual({
      ok: true,
      payload: { text: '查库存', dailyAt: '09:00', dispatchTo: '' },
    })

    const workflow = item({
      kind: 'dispatch',
      mode: 'workflow',
      target: '内容线',
      text: '出周报',
      triggerType: 'cron',
    })
    const workflowDraft = scheduleDraftOf(workflow)
    expect(workflowDraft.isWorkflow).toBe(true)
    expect(workflowDraft.agent).toBe('')
    const saved = buildSchedulePayload({ ...workflowDraft, text: '出周报2' }, workflow)
    expect(saved).toEqual({ ok: true, payload: { text: '出周报2', dailyAt: '09:00' } })
  })

  it('错误码翻成可行动的下一步，未知码保留上游原文', () => {
    expect(describeScheduleError('SCHEDULE_QUOTA_REACHED', 'x')).toContain('20 条')
    expect(describeScheduleError('SCHEDULER_UNAVAILABLE', 'x')).toContain('不会触发')
    expect(describeScheduleError('UNKNOWN', '上游原话')).toBe('上游原话')
    expect(describeScheduleError(undefined, '')).toBe('操作没成，稍后再试')
  })

  it('回填现有条目：每日/间隔/一次性都能还原', () => {
    expect(scheduleDraftOf(item({ triggerConfig: { hour: '7', minute: '30' } })).dailyAt).toBe(
      '07:30',
    )
    expect(
      scheduleDraftOf(item({ triggerType: 'interval', triggerConfig: { minutes: 45 } })).minutes,
    ).toBe('45')
    const once = scheduleDraftOf(
      item({ triggerType: 'date', triggerConfig: { run_date: '2026-12-16T09:00:00' } }),
    )
    expect(once.kind).toBe('once')
    expect(once.at).toMatch(/^2026-12-16 \d{2}:\d{2}$/)
    expect(
      scheduleDraftOf(item({ triggerType: 'interval', triggerConfig: { minutes: 5 } })).kind,
    ).toBe('always')
  })

  it('7×24 常驻：必须先选智能体，新建带 startNow 立即跑首轮，编辑不重复带', () => {
    const missing = buildSchedulePayload({
      ...emptyScheduleDraft(),
      kind: 'always',
      text: '一直帮我涨粉',
    })
    expect(missing).toEqual({ ok: false, error: '7×24 常驻要先选一个要干活的智能体' })

    const created = buildSchedulePayload({
      ...emptyScheduleDraft(),
      kind: 'always',
      text: '一直帮我涨粉',
      agent: '账号运营',
    })
    expect(created).toEqual({
      ok: true,
      payload: {
        text: '一直帮我涨粉',
        everyMinutes: 5,
        startNow: true,
        dispatchTo: '账号运营',
        task: '一直帮我涨粉',
      },
    })

    const existing = item({
      kind: 'dispatch',
      target: '账号运营',
      text: '一直帮我涨粉',
      triggerType: 'interval',
      triggerConfig: { minutes: 5 },
    })
    const edited = buildSchedulePayload(
      { ...scheduleDraftOf(existing), text: '继续涨粉' },
      existing,
    )
    expect(edited).toEqual({
      ok: true,
      payload: { text: '继续涨粉', everyMinutes: 5, dispatchTo: '账号运营', task: '继续涨粉' },
    })
  })
})
