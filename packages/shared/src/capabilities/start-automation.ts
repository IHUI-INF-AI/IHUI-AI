// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 一句话 → 定时自动化草稿（2026-11-30 立）。
 *
 * 这是 /start 的“自动化编译器”：把自然语言里的执行内容与时间计划拆开，
 * 生成 apps/api /automations 能直接接收的 name/prompt/scheduleType/rrule/scheduledAt。
 * 真正的执行仍由现有 Agent 自动化调度器负责 —— 本模块只做确定性解析，不调模型、不写库。
 *
 * 纪律：
 *  - 没识别出时间计划就返回 needsSchedule，不默认替用户排期；
 *  - 只支持后端 rrule 已支持的 每小时 / 每天 / 每周；
 *  - 一次性计划按 Asia/Shanghai 墙钟计算，输出 UTC ISO，避免宿主时区漂移。
 */

import { makeDateTimePartReader } from '../utils/date-utils'
import { padNumber } from '../utils/pad'

export type StartAutomationScheduleType = 'once' | 'recurring'

export interface StartAutomationDraft {
  readonly name: string
  readonly prompt: string
  readonly scheduleType: StartAutomationScheduleType
  readonly rrule?: string
  readonly scheduledAt?: string
  readonly timezone: string
  /** 给用户看的中文计划，例如“每天 09:00”“每周一、周三 20:00” */
  readonly scheduleLabel: string
}

export interface StartAutomationParseResult {
  readonly draft?: StartAutomationDraft
  /** 有时间意图，但缺具体时间，需要用户补一句 */
  readonly needsSchedule?: boolean
  /** 明确不支持或时间已过去，不能创建 */
  readonly blockedReason?: string
}

const DEFAULT_TIMEZONE = 'Asia/Shanghai'

const WEEKDAY_CODE: Record<string, string> = {
  一: 'MO',
  二: 'TU',
  三: 'WE',
  四: 'TH',
  五: 'FR',
  六: 'SA',
  日: 'SU',
  天: 'SU',
}

const WEEKDAY_LABEL: Record<string, string> = {
  MO: '周一',
  TU: '周二',
  WE: '周三',
  TH: '周四',
  FR: '周五',
  SA: '周六',
  SU: '周日',
}

interface ZonedParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
}

function zonedParts(date: Date, timeZone: string): ZonedParts {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
  const parts = formatter.formatToParts(date)
  const read = makeDateTimePartReader(parts)
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour'),
    minute: read('minute'),
  }
}

/** 某时区在某一刻的 UTC 偏移分钟数（Asia/Shanghai 无夏令时，仍按通用算法求）。 */
function zoneOffsetMinutes(date: Date, timeZone: string): number {
  const parts = zonedParts(date, timeZone)
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute)
  return Math.round((asUtc - date.getTime()) / 60_000)
}

/** 某时区的墙钟时间 → UTC ISO。 */
function zonedDateTimeToIso(
  parts: { year: number; month: number; day: number; hour: number; minute: number },
  timeZone: string,
): string {
  const guess = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute))
  const offset = zoneOffsetMinutes(guess, timeZone)
  return new Date(guess.getTime() - offset * 60_000).toISOString()
}

function addDays(parts: ZonedParts, days: number): ZonedParts {
  const base = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days))
  return {
    year: base.getUTCFullYear(),
    month: base.getUTCMonth() + 1,
    day: base.getUTCDate(),
    hour: parts.hour,
    minute: parts.minute,
  }
}

interface Clock {
  hour: number
  minute: number
}

function parseClock(text: string): Clock | null {
  const colon = text.match(/(\d{1,2})[:：](\d{1,2})/)
  if (colon) {
    const hour = Number(colon[1])
    const minute = Number(colon[2])
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) return { hour, minute }
    return null
  }
  const point = text.match(/(\d{1,2})点(半|(\d{1,2})分?)?/)
  if (point) {
    const hour = Number(point[1])
    const minute = point[2] === '半' ? 30 : Number(point[3] ?? 0)
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) return { hour, minute }
    return null
  }
  return null
}

function adjustPeriodHour(clock: Clock, text: string): Clock {
  let hour = clock.hour
  if (/下午|傍晚|晚上|夜里|晚间/.test(text) && hour < 12) hour += 12
  if (/中午/.test(text) && hour > 0 && hour < 11) hour += 12
  if (/凌晨/.test(text) && hour === 12) hour = 0
  return { hour, minute: clock.minute }
}

function extractWeeklyDays(text: string): string[] {
  const days: string[] = []
  const matches = text.matchAll(/(?:周|星期|礼拜)([一二三四五六日天])/g)
  for (const match of matches) {
    const label = match[1]
    if (!label) continue
    const code = WEEKDAY_CODE[label]
    if (code && !days.includes(code)) days.push(code)
  }
  return days
}

function cleanAutomationName(text: string): string {
  let name = text.trim()
  name = name.replace(/^(请|麻烦|帮我|帮忙|给我|我想|我要|需要)+/u, '')
  // 先整段去掉“每周一/周三”这类星期词，避免只吃掉“每周”留下一个“一”。
  name = name.replace(/每(?:周|星期|礼拜)[一二三四五六日天]/g, ' ')
  name = name.replace(/周[一二三四五六日天]/g, ' ')
  name = name.replace(
    /每(?:周|星期|礼拜|[一二三四五六七八九十\d]+号|月(?:最后一天|月末|月底))/g,
    ' ',
  )
  name = name.replace(/每(?:周|星期|礼拜|天|日|早|晚|小时|个工作日|周末|月)/g, ' ')
  name = name.replace(/工作日|周末/g, ' ')
  name = name.replace(
    /(每天|每日|每早|每晚|每周|每小时|明天|后天|今晚|今天|明晚|早上|上午|中午|下午|傍晚|晚上|凌晨|夜间)/gu,
    ' ',
  )
  name = name.replace(/\d{1,2}[:：]\d{1,2}|\d{1,2}点(?:半|\d{1,2}分?)?/gu, ' ')
  name = name.replace(/每月?\s*\d{1,2}\s*[号日]/gu, ' ')
  name = name.replace(/\d{1,2}\s*[号日]/gu, ' ')
  name = name.replace(/最后一天|月末|月底/gu, ' ')
  // 只在句尾去掉“自动化/任务”这类对象词；任务名中间的“自动化/任务”是内容，不能吃掉。
  name = name.replace(
    /(?:的)?\s*(?:这个|那个|这条|那条|这项|那项)?\s*(?:自动化任务|自动化|定时任务|定时|任务|工作流|机器人|自动执行|自动跑|执行|到点)\s*$/u,
    ' ',
  )
  name = name.replace(/[，。！？、,.!?;；:：\s]+/gu, ' ').trim()
  if (!name) return 'AI 自动化任务'
  return name.slice(0, 40)
}

function scheduleFromDaily(text: string): StartAutomationParseResult {
  const clock = parseClock(text)
  if (!clock) {
    return {
      needsSchedule: true,
      blockedReason: '识别到“每天”，但没看到具体时间。补一句“每天9点”再创建。',
    }
  }
  const adjusted = adjustPeriodHour(clock, text)
  return {
    draft: {
      name: cleanAutomationName(text),
      prompt: text.trim(),
      scheduleType: 'recurring',
      rrule: `FREQ=DAILY;BYHOUR=${adjusted.hour};BYMINUTE=${adjusted.minute}`,
      timezone: DEFAULT_TIMEZONE,
      scheduleLabel: `每天 ${padNumber(adjusted.hour)}:${padNumber(adjusted.minute)}`,
    },
  }
}

function scheduleFromWeekly(text: string): StartAutomationParseResult {
  const days = extractWeeklyDays(text)
  if (days.length === 0) {
    return {
      needsSchedule: true,
      blockedReason: '识别到“每周”，但没看到星期几。补一句“每周一9点”再创建。',
    }
  }
  const clock = parseClock(text) ?? { hour: 9, minute: 0 }
  const adjusted = adjustPeriodHour(clock, text)
  return {
    draft: {
      name: cleanAutomationName(text),
      prompt: text.trim(),
      scheduleType: 'recurring',
      rrule: `FREQ=WEEKLY;BYDAY=${days.join(',')};BYHOUR=${adjusted.hour};BYMINUTE=${adjusted.minute}`,
      timezone: DEFAULT_TIMEZONE,
      scheduleLabel: `每${days.map((day) => WEEKDAY_LABEL[day]).join('、')} ${padNumber(adjusted.hour)}:${padNumber(adjusted.minute)}`,
    },
  }
}

function scheduleFromWeekdays(text: string): StartAutomationParseResult {
  const clock = parseClock(text) ?? { hour: 9, minute: 0 }
  const adjusted = adjustPeriodHour(clock, text)
  return {
    draft: {
      name: cleanAutomationName(text),
      prompt: text.trim(),
      scheduleType: 'recurring',
      rrule: `FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR;BYHOUR=${adjusted.hour};BYMINUTE=${adjusted.minute}`,
      timezone: DEFAULT_TIMEZONE,
      scheduleLabel: `每个工作日 ${padNumber(adjusted.hour)}:${padNumber(adjusted.minute)}`,
    },
  }
}

function scheduleFromWeekend(text: string): StartAutomationParseResult {
  const clock = parseClock(text) ?? { hour: 9, minute: 0 }
  const adjusted = adjustPeriodHour(clock, text)
  return {
    draft: {
      name: cleanAutomationName(text),
      prompt: text.trim(),
      scheduleType: 'recurring',
      rrule: `FREQ=WEEKLY;BYDAY=SA,SU;BYHOUR=${adjusted.hour};BYMINUTE=${adjusted.minute}`,
      timezone: DEFAULT_TIMEZONE,
      scheduleLabel: `每周末 ${padNumber(adjusted.hour)}:${padNumber(adjusted.minute)}`,
    },
  }
}

function scheduleFromMonthly(text: string): StartAutomationParseResult {
  const lastDay = /每月\s*(最后一天|月末|月底)/.test(text)
  const dayMatch = text.match(/每月\s*(\d{1,2})\s*[号日]/)
  if (!lastDay && !dayMatch) {
    return {
      needsSchedule: true,
      blockedReason: '识别到“每月”，但没看到几号。补一句“每月15号9点”或“每月最后一天9点”再创建。',
    }
  }
  const day = lastDay ? -1 : Number(dayMatch?.[1])
  if (!lastDay && (!Number.isInteger(day) || day < 1 || day > 31)) {
    return { blockedReason: '每月日期要在 1 到 31 之间；月末请说“每月最后一天”。' }
  }
  const clock = parseClock(text) ?? { hour: 9, minute: 0 }
  const adjusted = adjustPeriodHour(clock, text)
  return {
    draft: {
      name: cleanAutomationName(text),
      prompt: text.trim(),
      scheduleType: 'recurring',
      rrule: `FREQ=MONTHLY;BYMONTHDAY=${day};BYHOUR=${adjusted.hour};BYMINUTE=${adjusted.minute}`,
      timezone: DEFAULT_TIMEZONE,
      scheduleLabel: `每月${lastDay ? '最后一天' : `${day}号`} ${padNumber(adjusted.hour)}:${padNumber(adjusted.minute)}`,
    },
  }
}

function scheduleFromOnce(text: string, now: Date): StartAutomationParseResult {
  const clock = parseClock(text)
  if (!clock) {
    return {
      needsSchedule: true,
      blockedReason: '识别到一次性提醒，但没看到具体时间。补一句“明天下午3点”再创建。',
    }
  }
  const adjusted = adjustPeriodHour(clock, text)
  const today = zonedParts(now, DEFAULT_TIMEZONE)
  const offsetDays = /后天/.test(text) ? 2 : /明天|明晚/.test(text) ? 1 : 0
  let day = addDays(today, offsetDays)
  let iso = zonedDateTimeToIso(
    { ...day, hour: adjusted.hour, minute: adjusted.minute },
    DEFAULT_TIMEZONE,
  )
  let labelPrefix = offsetDays === 2 ? '后天' : offsetDays === 1 ? '明天' : '今天'
  if (Date.parse(iso) <= now.getTime() && offsetDays === 0) {
    day = addDays(today, 1)
    iso = zonedDateTimeToIso(
      { ...day, hour: adjusted.hour, minute: adjusted.minute },
      DEFAULT_TIMEZONE,
    )
    labelPrefix = '明天'
  }
  return {
    draft: {
      name: cleanAutomationName(text),
      prompt: text.trim(),
      scheduleType: 'once',
      scheduledAt: iso,
      timezone: DEFAULT_TIMEZONE,
      scheduleLabel: `${labelPrefix} ${padNumber(adjusted.hour)}:${padNumber(adjusted.minute)}`,
    },
  }
}

/**
 * 解析一句话里的自动化计划。支持：
 *  - 每小时
 *  - 每天/每日/每晚 + 时间
 *  - 每个工作日 / 周一到周五 + 时间（默认 09:00）
 *  - 每周末 + 时间（默认 09:00）
 *  - 每周一/周三 + 时间（默认 09:00）
 *  - 每月 N 号 / 每月最后一天 + 时间（默认 09:00）
 *  - 今天/今晚/明天/明晚/后天 + 时间
 * 没有时间计划时返回 needsSchedule。
 */
export function parseStartAutomation(
  text: string,
  now: Date = new Date(),
): StartAutomationParseResult {
  const input = text.trim()
  if (!input) return { needsSchedule: true }

  if (/每隔\s*\d+\s*(小时|天|周|月)|每\s*\d+\s*(天|周|月)/.test(input)) {
    return { blockedReason: '目前支持每小时、每天、每周、每月，暂不支持自定义间隔。' }
  }
  if (/每(?:个)?工作日|周[一二三四五]\s*(?:至|到|-)\s*(?:周|星期|礼拜)?[一二三四五]/.test(input)) {
    return scheduleFromWeekdays(input)
  }
  if (/每(?:个)?周末/.test(input)) return scheduleFromWeekend(input)
  if (/每月/.test(input)) return scheduleFromMonthly(input)
  if (/每小时|每个小时|整点/.test(input)) {
    return {
      draft: {
        name: cleanAutomationName(input),
        prompt: input,
        scheduleType: 'recurring',
        rrule: 'FREQ=HOURLY;BYMINUTE=0',
        timezone: DEFAULT_TIMEZONE,
        scheduleLabel: '每小时',
      },
    }
  }
  if (/每(周|星期|礼拜)/.test(input)) return scheduleFromWeekly(input)
  if (/每天|每日|每早|每晚|天天/.test(input)) return scheduleFromDaily(input)
  if (/今天|今晚|明天|明晚|后天/.test(input)) return scheduleFromOnce(input, now)
  return {
    needsSchedule: true,
    blockedReason: '还没说什么时候跑。补一句“每天9点”“每周一9点”或“明天下午3点”再创建。',
  }
}

const AUTOMATION_TASK_VERB =
  /整理|汇总|总结|生成|写|发布|发到|发送|同步|抓取|采集|监控|检查|巡检|提醒|复盘|更新|回复|清理|统计|导出|推送|跑一遍|执行/

/** 一句话控制已有自动化：立即执行 / 暂停 / 恢复 / 删除。 */
export type StartAutomationControlAction = 'run' | 'pause' | 'resume' | 'delete'

export interface StartAutomationControl {
  readonly action: StartAutomationControlAction
  /** 任务名、计划时间或任务说明里的关键词；没指定时为 null，由 UI 列出来让用户自己选。 */
  readonly target: string | null
}

const AUTOMATION_CONTROL_ACTION: ReadonlyArray<{
  action: StartAutomationControlAction
  words: string
}> = [
  {
    action: 'run',
    words:
      '立即执行|马上执行|现在执行|立刻执行|立即跑|马上跑|现在跑|立刻跑|立即运行|马上运行|现在运行|立刻运行|运行一次|跑一次|执行一次|触发一次',
  },
  { action: 'pause', words: '暂停|停止|停掉|停用|先别跑|别跑了|先停' },
  { action: 'resume', words: '恢复|启用|继续跑|重新跑|重启' },
  { action: 'delete', words: '删除|删掉|删了|移除|撤销|清理掉' },
]

const AUTOMATION_CONTROL_PREFIX = /^(?:(?:请|麻烦|帮我|帮忙|给我|把|将|替我|我要|我想|想要)+)?/u
const AUTOMATION_CONTROL_TAIL = /(?:吧|了|呀|啊|嘛|哦|呢|。|！|？|!|\?)*$/u

/**
 * 动作必须出现在“话的开头”或“话的末尾”，不能是任务正文里的一个词。
 * 反例：“明天下午3点提醒我检查自动化删除验收”是在建任务，里面的“删除”不是命令。
 */
function matchControlAction(input: string): {
  action: StartAutomationControlAction
  position: 'start' | 'end'
  re: RegExp
} | null {
  for (const item of AUTOMATION_CONTROL_ACTION) {
    const startRe = new RegExp(`^${AUTOMATION_CONTROL_PREFIX.source}(?:${item.words})`, 'u')
    const endRe = new RegExp(`(?:${item.words})${AUTOMATION_CONTROL_TAIL.source}`, 'u')
    if (startRe.test(input)) {
      return { action: item.action, position: 'start', re: startRe }
    }
    if (endRe.test(input)) {
      return { action: item.action, position: 'end', re: endRe }
    }
  }
  return null
}

function stripAutomationControlTarget(
  input: string,
  matched: { position: 'start' | 'end'; re: RegExp },
): string | null {
  // 只删“被识别为命令”的那一处动作，不能把任务名里的“删除/自动化”也一起吃掉。
  let target = input.replace(matched.re, ' ').trim()
  if (matched.position === 'end') {
    target = target.replace(/^(请|麻烦|帮我|帮忙|给我|把|将|替我|我要|我想|想要)+/u, '').trim()
  }
  // 只清掉句尾的对象词：“每天9点的自动化”→“每天9点”；任务名中间的“自动化”保留。
  target = target.replace(
    /(?:的)?\s*(?:这个|那个|这条|那条|这项|那项)?\s*(?:自动化任务|自动化|定时任务|定时执行|工作流|机器人|任务|计划)\s*$/u,
    '',
  )
  target = target.replace(/^(一个|一条|一项|某个|某条|一下|下)+/u, '')
  target = target.replace(/[的地得]\s*$/u, '')
  target = target.replace(/[吧了呀啊嘛哦呢]\s*$/u, '')
  target = target.replace(/[「」『』“”"']/gu, '')
  target = target.replace(/[，。！？、,.!?;；:：\s]+/gu, ' ').trim()
  return target || null
}

/**
 * 识别“立即执行/暂停/恢复/删除某条自动化”的自然语言。
 *
 * 只有出现“自动化/定时任务/工作流/机器人”这类对象词才接管，避免把普通发布任务
 * 的“暂停/删除”误当成自动化控制。没点名任务时 target=null，UI 必须列候选让用户选，
 * 不允许默默批量操作。
 */
export function parseStartAutomationControl(text: string): StartAutomationControl | null {
  const input = text.trim()
  if (!input) return null
  if (!/自动化|定时任务|定时执行|工作流|机器人/.test(input)) return null
  const matched = matchControlAction(input)
  if (!matched) return null
  return {
    action: matched.action,
    target: stripAutomationControlTarget(input, matched),
  }
}

/** 给 UI 的快速判定：这句话是不是在控制已有自动化。 */
export function looksLikeStartAutomationControl(text: string): boolean {
  return parseStartAutomationControl(text) !== null
}

/**
 * /start 的自动化列表判定。
 *
 * “自动化”这个词既可能是在建任务，也可能是在查任务。只有同时出现“我的/有哪些/
 * 列表/看看/管理”这类查询词时才走列表，避免把“每天9点自动化任务”误判成只读。
 */
export function looksLikeStartAutomationList(text: string): boolean {
  const input = text.trim()
  if (!input) return false
  if (!/自动化|定时任务|定时执行/.test(input)) return false
  return /列表|有哪些|哪些|看看|查看|我的|所有|全部|管理|多少|几个/.test(input)
}

/**
 * /start 的自动化优先判定。
 *
 * 为什么需要它：意图表只能看关键词，无法表达“有时间计划 + 有任务动词”这个组合。
 * 例如“每天早上9点自动整理AI新闻并发到公众号”既像发布分发、又像内容生成；
 * 这里用“能编译出时间计划 + 确有任务动词”做组合判定，避免把普通问答误建成定时任务。
 */
export function looksLikeStartAutomation(text: string, now: Date = new Date()): boolean {
  const input = text.trim()
  if (!input) return false
  if (/自动化|定时任务|定时执行|工作流|机器人|自动跑|自动执行|循环执行|到点执行/.test(input)) {
    return true
  }
  if (!AUTOMATION_TASK_VERB.test(input)) return false
  const scheduleIntent =
    /每小时|每个小时|每天|每日|每早|每晚|每周|每星期|每月|每(?:个)?工作日|每(?:个)?周末|每隔|隔\s*\d+\s*(小时|天|周|月)|今天|明天|后天|今晚|明晚|整点/.test(
      input,
    )
  if (!scheduleIntent) return false
  const parsed = parseStartAutomation(input, now)
  return Boolean(parsed.draft) || Boolean(parsed.blockedReason)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
