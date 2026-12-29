// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  looksLikeStartAutomation,
  looksLikeStartAutomationControl,
  looksLikeStartAutomationList,
  parseStartAutomation,
  parseStartAutomationControl,
} from '../start-automation'

const NOW = new Date('2026-11-30T02:30:00+08:00')

describe('parseStartAutomation', () => {
  it('每天固定时间 → DAILY rrule', () => {
    const result = parseStartAutomation('每天早上9点自动整理AI新闻并发到公众号', NOW)
    expect(result.draft).toMatchObject({
      scheduleType: 'recurring',
      rrule: 'FREQ=DAILY;BYHOUR=9;BYMINUTE=0',
      timezone: 'Asia/Shanghai',
      scheduleLabel: '每天 09:00',
    })
    expect(result.draft?.name).toContain('整理AI新闻')
  })

  it('任务名中间含“自动化/删除” → 只去时间，不破坏正文', () => {
    const result = parseStartAutomation('明天下午3点提醒我检查自动化删除验收', NOW)
    expect(result.draft).toMatchObject({
      scheduleType: 'once',
      name: '提醒我检查自动化删除验收',
      scheduledAt: '2026-12-01T07:00:00.000Z',
    })
  })

  it('每周多天 + 晚上时间 → WEEKLY rrule', () => {
    const result = parseStartAutomation('每周一、周三晚上8点复盘发布数据', NOW)
    expect(result.draft).toMatchObject({
      scheduleType: 'recurring',
      rrule: 'FREQ=WEEKLY;BYDAY=MO,WE;BYHOUR=20;BYMINUTE=0',
      scheduleLabel: '每周一、周三 20:00',
    })
    expect(result.draft?.name).toBe('复盘发布数据')
  })

  it('每小时 → HOURLY rrule', () => {
    const result = parseStartAutomation('每小时抓取一次AI热点', NOW)
    expect(result.draft).toMatchObject({
      scheduleType: 'recurring',
      rrule: 'FREQ=HOURLY;BYMINUTE=0',
      scheduleLabel: '每小时',
    })
  })

  it('明天下午 → 一次性 UTC 时间', () => {
    const result = parseStartAutomation('明天下午3点提醒我检查账号池', NOW)
    expect(result.draft).toMatchObject({
      scheduleType: 'once',
      scheduledAt: '2026-12-01T07:00:00.000Z',
      scheduleLabel: '明天 15:00',
    })
  })

  it('今天已过点 → 自动顺延到明天，不创建过去任务', () => {
    const result = parseStartAutomation('今天凌晨1点发一条提醒', NOW)
    expect(result.draft).toMatchObject({
      scheduleType: 'once',
      scheduledAt: '2026-11-30T17:00:00.000Z',
      scheduleLabel: '明天 01:00',
    })
  })

  it('每个工作日 → WEEKLY + MO..FR', () => {
    const result = parseStartAutomation('每个工作日9点半检查账号池', NOW)
    expect(result.draft).toMatchObject({
      scheduleType: 'recurring',
      rrule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR;BYHOUR=9;BYMINUTE=30',
      scheduleLabel: '每个工作日 09:30',
    })
  })

  it('每月 15 号 → MONTHLY', () => {
    const result = parseStartAutomation('每月15号上午10点提醒我报税', NOW)
    expect(result.draft).toMatchObject({
      scheduleType: 'recurring',
      rrule: 'FREQ=MONTHLY;BYMONTHDAY=15;BYHOUR=10;BYMINUTE=0',
      scheduleLabel: '每月15号 10:00',
    })
    expect(result.draft?.name).toBe('提醒我报税')
  })

  it('每月最后一天 → BYMONTHDAY=-1', () => {
    const result = parseStartAutomation('每月最后一天晚上8点复盘支出', NOW)
    expect(result.draft?.rrule).toBe('FREQ=MONTHLY;BYMONTHDAY=-1;BYHOUR=20;BYMINUTE=0')
  })

  it('自定义间隔天/周 → 明确拒绝', () => {
    const result = parseStartAutomation('每2天检查一次', NOW)
    expect(result.blockedReason).toContain('暂不支持自定义间隔')
  })

  it('每月没写几号 → 提示补日期', () => {
    const result = parseStartAutomation('每月自动整理账单', NOW)
    expect(result.draft).toBeUndefined()
    expect(result.blockedReason).toContain('没看到几号')
  })

  it('有时间意图但缺具体时间 → 不默认排期', () => {
    const result = parseStartAutomation('每天自动整理AI新闻', NOW)
    expect(result.draft).toBeUndefined()
    expect(result.blockedReason).toContain('没看到具体时间')
  })

  it('自定义间隔小时 → 明确拒绝，不假装支持', () => {
    const result = parseStartAutomation('每隔2小时检查一次', NOW)
    expect(result.blockedReason).toContain('暂不支持自定义间隔')
  })
})

describe('looksLikeStartAutomationList', () => {
  it('查询我的自动化 → 走列表', () => {
    expect(looksLikeStartAutomationList('看看我的自动化任务')).toBe(true)
    expect(looksLikeStartAutomationList('自动化任务有哪些')).toBe(true)
  })

  it('带时间的创建句 → 不误判成列表', () => {
    expect(looksLikeStartAutomationList('每天9点自动化任务')).toBe(false)
    expect(looksLikeStartAutomationList('每天早上9点自动整理AI新闻')).toBe(false)
  })
})

describe('parseStartAutomationControl', () => {
  it('暂停每天9点的自动化 → 识别动作并保留时间关键词', () => {
    expect(parseStartAutomationControl('暂停每天9点的自动化')).toEqual({
      action: 'pause',
      target: '每天9点',
    })
  })

  it('恢复指定任务名 → 保留任务名', () => {
    expect(parseStartAutomationControl('把「Trae 3枚废号」自动化恢复')).toEqual({
      action: 'resume',
      target: 'Trae 3枚废号',
    })
  })

  it('删除自动化 → 识别删除动作', () => {
    expect(parseStartAutomationControl('把提醒我检查验收结果的自动化删掉')).toEqual({
      action: 'delete',
      target: '提醒我检查验收结果',
    })
  })

  it('任务名中间含“自动化/删除” → 命令只去掉句尾对象词，不破坏任务名', () => {
    expect(parseStartAutomationControl('把提醒我检查自动化删除验收的自动化删掉')).toEqual({
      action: 'delete',
      target: '提醒我检查自动化删除验收',
    })
  })

  it('立即执行指定任务 → 识别 run 并保留任务名', () => {
    expect(
      parseStartAutomationControl('立即执行 Trae 3枚废号 12-01 额度复查与签到恢复 这条自动化'),
    ).toEqual({
      action: 'run',
      target: 'Trae 3枚废号 12-01 额度复查与签到恢复',
    })
  })

  it('没点名任务 → target 为空，交给 UI 列候选', () => {
    expect(parseStartAutomationControl('暂停一个自动化任务')).toEqual({
      action: 'pause',
      target: null,
    })
  })

  it('查列表 / 普通发布任务 / 含“删除”的任务描述 → 不误判成控制', () => {
    expect(parseStartAutomationControl('看看我的自动化任务')).toBeNull()
    expect(parseStartAutomationControl('删除一篇草稿')).toBeNull()
    expect(parseStartAutomationControl('明天下午3点提醒我检查自动化删除验收')).toBeNull()
    expect(looksLikeStartAutomationControl('每天9点自动化任务')).toBe(false)
  })
})

describe('looksLikeStartAutomation', () => {
  it('时间计划 + 任务动词 → 走自动化', () => {
    expect(looksLikeStartAutomation('每天早上9点自动整理AI新闻并发到公众号', NOW)).toBe(true)
    expect(looksLikeStartAutomation('每天9点写一篇公众号文章', NOW)).toBe(true)
  })

  it('有时间但只是查询 → 不误建任务', () => {
    expect(looksLikeStartAutomation('每天9点AI新闻有哪些', NOW)).toBe(false)
    expect(looksLikeStartAutomation('帮我看看上周发布数据', NOW)).toBe(false)
  })

  it('缺具体时间但确有任务意图 → 仍走自动化，提示补时间', () => {
    expect(looksLikeStartAutomation('每天自动整理AI新闻', NOW)).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
