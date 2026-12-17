// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 一人公司 · 扩编后一键排早班（2026-12-17 立）。
 *
 * 扩编把岗位建出来只是「有人」，排上班才是「员工开始干活」：
 * 老板刚补齐一套班组或按目标招完一批岗位后，不必再手动去定时任务里逐个填。
 * 这里把「每天几点、派给谁、干什么」拼成 `/api/master/schedule` 的请求体：
 *  - 只建好 1 个岗位：走单人自动派活（dispatchTo + task）；
 *  - 建好多个岗位：走 parallel 工作流，一条排班只占 1 个配额，各人按岗位职责并行产出，
 *    跑完由调度器把结果回报到总管会话；
 *  - 岗位职责、团队名、时间都先清洗与截断，空名/重名按在位口径收口，最多 9 人（调度器上限）。
 *
 * 只生成请求体，不替老板发请求：点不点按钮由人决定，建好后可在「待办」里改时间或撤销。
 */

export const ROUTINE_SCHEDULE_TIME = '09:00'
/** `/api/master/schedule` 的 agents 最多 9 个参与者（与 master_schedule 工具 schema 同源）。 */
export const ROUTINE_MAX_MEMBERS = 9
const MAX_TITLE = 80
const MAX_TASK = 500
const MAX_NOTE = 2000
const SAFETY_TAIL = '涉及对外发送、付款、上架或改账号只给方案，不直接执行。'

export interface RoutineMember {
  name: string
  duty: string
}

export interface RoutineScheduleInput {
  /** 这一批来自哪套班组/目标，用来写清排班标题。 */
  teamName?: string
  /** 这一批要办成的事，作为每日早班的总目标。 */
  goal?: string
  members: readonly RoutineMember[]
  /** 每天几点触发，默认 09:00；格式不对回落到 09:00。 */
  time?: string
}

export interface RoutineSchedulePayload {
  /** 调度器回执与总管会话里显示的备注文案（至少一句人话）。 */
  text: string
  title: string
  dailyAt: string
  dispatchTo?: string
  mode?: 'parallel'
  task: string
  agents?: Array<{ name: string; goal: string }>
}

const TIME_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/

function cleanText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : ''
}

function cleanTime(value: unknown): string {
  if (typeof value !== 'string') return ROUTINE_SCHEDULE_TIME
  const match = TIME_RE.exec(value.trim())
  if (!match) return ROUTINE_SCHEDULE_TIME
  const hour = match[1] ?? '00'
  const minute = match[2] ?? '00'
  return `${hour.padStart(2, '0')}:${minute}`
}

function withSafetyTail(body: string): string {
  const cleaned = cleanText(body, MAX_TASK)
  if (!cleaned) return SAFETY_TAIL
  if (cleaned.includes(SAFETY_TAIL) || cleaned.includes('交老板在页面上确认')) return cleaned
  const room = Math.max(0, MAX_TASK - SAFETY_TAIL.length)
  return `${cleaned.slice(0, room)}${SAFETY_TAIL}`
}

/**
 * 把刚建好的一批岗位拼成每日早班排班请求；没有可用岗位时返回 null（不建空任务）。
 */
export function buildRoutineSchedule(input: RoutineScheduleInput): RoutineSchedulePayload | null {
  const seen = new Set<string>()
  const members: RoutineMember[] = []
  for (const item of input.members) {
    const name = cleanText(item?.name, 120)
    if (!name || seen.has(name)) continue
    seen.add(name)
    const duty =
      cleanText(item?.duty, 4000) ||
      `负责「${name}」岗位的日常工作：直接给结论、给可用产出、给下一步。`
    members.push({ name, duty })
    if (members.length >= ROUTINE_MAX_MEMBERS) break
  }
  if (members.length === 0) return null

  const time = cleanTime(input.time)
  const teamName = cleanText(input.teamName, 40) || '新班子'
  const goal = cleanText(input.goal, 300) || `${teamName}的日常经营`
  const title = cleanText(`每天 ${time} 早班 · ${teamName}`, MAX_TITLE)
  const text = cleanText(
    `每天 ${time} 让新同事按岗位职责各交一份今日产出；涉及对外发送、付款、上架或改账号只给方案，交老板在页面上确认。`,
    MAX_NOTE,
  )

  if (members.length === 1) {
    const only = members[0]
    if (!only) return null
    return {
      text,
      title,
      dailyAt: time,
      dispatchTo: only.name,
      task: withSafetyTail(
        `你的岗位职责：${only.duty}。围绕「${goal}」完成今天的例行工作，交出可直接使用的结果和下一步动作。`,
      ),
    }
  }

  return {
    text,
    title,
    dailyAt: time,
    mode: 'parallel',
    task: withSafetyTail(
      `围绕「${goal}」完成今天的例行工作：各人按岗位职责交出可直接使用的结果和下一步动作。`,
    ),
    agents: members.map((member) => ({ name: member.name, goal: member.duty })),
  }
}
