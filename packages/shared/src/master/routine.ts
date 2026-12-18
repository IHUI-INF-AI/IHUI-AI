// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 一人公司 · 扩编后一键 7×24 常驻开工（2026-12-17 立）。
 *
 * AI 员工不是按钟点上下班的打工人，建好后应该全天候自己转起来：
 * 老板刚补齐一套班组或按目标招完一批岗位后，不必再去定时任务里填「每天几点」。
 * 这里把「7×24 常驻开工」拼成 `/api/master/schedule` 的请求体：
 *  - 触发用 `everyMinutes: 5`（后端允许的最小间隔）：不分昼夜、没有上下班钟点，
 *    每约 5 分钟自动接一轮；若上一轮还在跑，调度器不会叠跑，等它干完再接下一轮；
 *  - `startNow: true`：建完立刻先跑第一轮，不让老板等第一个间隔；
 *  - 只建好 1 个岗位：走单人自动派活（dispatchTo + task）；
 *  - 建好多个岗位：走 team 团队协作工作流（两轮研讨），一条常驻排班只占 1 个配额：
 *    首轮各人按岗位职责并行产出，系统把聚合摘要回传给每位成员，第二轮自动接着
 *    别人的结论补位、质疑与交接；跑完由调度器把最终结果回报到总管会话；
 *  - 岗位职责、团队名、目标都先清洗与截断，空名/重名按在位口径收口，最多 9 人（调度器上限）。
 *
 * 只生成请求体，不替老板发请求：开不开启由人决定，开启后可在「待办」里暂停或撤销。
 */

/** 后端 `everyMinutes` 允许的最小值：作为 7×24 常驻接班的节奏（约每 5 分钟一轮）。 */
export const ALWAYS_ON_INTERVAL_MINUTES = 5
/** 常驻任务标题前缀：列表与回报文案据此识别 7×24 常驻值班。 */
export const ALWAYS_ON_TITLE_PREFIX = '7×24 常驻'
/** `/api/master/schedule` 的 agents 最多 9 个参与者（与 master_schedule 工具 schema 同源）。 */
export const ALWAYS_ON_MAX_MEMBERS = 9
const MAX_TITLE = 80
const MAX_TASK = 500
const MAX_NOTE = 500
const MAX_AGENT_GOAL = 4000
const SAFETY_TAIL = '涉及对外发送、付款、上架或改账号只给方案，不直接执行。'

export interface AlwaysOnMember {
  name: string
  duty: string
}

export interface AlwaysOnScheduleInput {
  /** 这一批来自哪套班组/目标，用来写清常驻任务标题。 */
  teamName?: string
  /** 这一批要办成的事，作为 7×24 常驻运转的总目标。 */
  goal?: string
  members: readonly AlwaysOnMember[]
}

export interface AlwaysOnSchedulePayload {
  /** 调度器回执与总管会话里显示的备注文案（至少一句人话，接口上限 500 字）。 */
  text: string
  title: string
  /** 约每多少分钟接一轮；7×24 常驻固定取后端允许的最小值 5。 */
  everyMinutes: number
  /** 建完立刻先跑第一轮（后端负责马上派第一单，不等第一个间隔）。 */
  startNow: true
  dispatchTo?: string
  mode?: 'team'
  /** 团队协作多轮研讨轮数：两轮让上一轮摘要回传给每位成员，自动补位交接。 */
  maxRounds?: number
  task: string
  agents?: Array<{ name: string; goal: string }>
}

function cleanText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : ''
}

function withSafetyTail(body: string, max: number): string {
  const cleaned = cleanText(body, max)
  if (!cleaned) return SAFETY_TAIL
  if (cleaned.includes(SAFETY_TAIL) || cleaned.includes('交老板在页面上确认')) return cleaned
  const room = Math.max(0, max - SAFETY_TAIL.length)
  return `${cleaned.slice(0, room)}${SAFETY_TAIL}`
}

/** 每个岗位每一轮都要知道自己是 7×24 常驻值班：接续上一轮、推进最值得做的事、不凑数。 */
function alwaysOnDutyBrief(duty: string, goal: string, max: number): string {
  return withSafetyTail(
    `7×24 常驻值班：你的岗位职责是「${duty}」。围绕「${goal}」主动推进：每轮先接续上一轮没做完的事，再挑一件最值得做的推进；有结果就交付可直接使用的内容和下一步动作，没新进展就直说，不要凑数。`,
    max,
  )
}

/**
 * 把刚建好的一批岗位拼成 7×24 常驻开工请求；没有可用岗位时返回 null（不建空任务）。
 */
export function buildAlwaysOnSchedule(
  input: AlwaysOnScheduleInput,
): AlwaysOnSchedulePayload | null {
  const seen = new Set<string>()
  const members: AlwaysOnMember[] = []
  for (const item of input.members) {
    const name = cleanText(item?.name, 120)
    if (!name || seen.has(name)) continue
    seen.add(name)
    const duty =
      cleanText(item?.duty, 4000) ||
      `负责「${name}」岗位的日常工作：直接给结论、给可用产出、给下一步。`
    members.push({ name, duty })
    if (members.length >= ALWAYS_ON_MAX_MEMBERS) break
  }
  if (members.length === 0) return null

  const teamName = cleanText(input.teamName, 40) || '新班子'
  const goal = cleanText(input.goal, 300) || `${teamName}的日常经营`
  const title = cleanText(`${ALWAYS_ON_TITLE_PREFIX}运转 · ${teamName}`, MAX_TITLE)
  const text = cleanText(
    `已开启 7×24 常驻运转：全天候不分时段，约每 ${ALWAYS_ON_INTERVAL_MINUTES} 分钟自动接一轮，干完接着下一轮；结果回报总管对话，可在「待办」暂停或撤销。涉及对外发送、付款、上架或改账号只给方案，交老板在页面上确认。`,
    MAX_NOTE,
  )

  if (members.length === 1) {
    const only = members[0]
    if (!only) return null
    return {
      text,
      title,
      everyMinutes: ALWAYS_ON_INTERVAL_MINUTES,
      startNow: true,
      dispatchTo: only.name,
      task: alwaysOnDutyBrief(only.duty, goal, MAX_TASK),
    }
  }

  return {
    text,
    title,
    everyMinutes: ALWAYS_ON_INTERVAL_MINUTES,
    startNow: true,
    mode: 'team',
    maxRounds: 2,
    task: withSafetyTail(
      `7×24 常驻值班：围绕「${goal}」各人按岗位职责主动推进。每轮先看上一轮汇总，接续别人没做完或交接给你的事，再挑一件最值得做的推进；两轮研讨内彼此补位、质疑与交接，别重复劳动。有产出交可直接使用的结果和下一步，没新进展就直说，不要凑数。`,
      MAX_TASK,
    ),
    agents: members.map((member) => ({
      name: member.name,
      goal: alwaysOnDutyBrief(member.duty, goal, MAX_AGENT_GOAL),
    })),
  }
}
