// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「让它查这次为什么失败」的文案与时间格式（2026-12-14）。
 *
 * 单独成文件的原因：这是纯函数，测试要能直接 import 断言，不必渲染抽屉。
 * 时间格式也只在这里写一次 —— 抽屉和它对同一批运行记录不能出现两种写法。
 */

/** 后端落库的终态里，这几种算「跑砸了」，值得让人复盘。 */
const FAILURE_STATUSES = new Set(['failed', 'timeout', 'canceled', 'cancelled'])

export function isFailureRun(status: string): boolean {
  return FAILURE_STATUSES.has(status)
}

const timeFmt = new Intl.DateTimeFormat('zh-CN', {
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function whenText(iso: string | null): string {
  if (!iso) return '—'
  const t = new Date(iso)
  return Number.isNaN(t.getTime()) ? '—' : timeFmt.format(t)
}

export function durationText(run: {
  startedAt: string | null
  endedAt: string | null
}): string {
  if (!run.startedAt || !run.endedAt) return ''
  const ms = new Date(run.endedAt).getTime() - new Date(run.startedAt).getTime()
  if (!Number.isFinite(ms) || ms <= 0) return ''
  const sec = Math.round(ms / 1000)
  return sec >= 60 ? `${Math.floor(sec / 60)} 分 ${sec % 60} 秒` : `${sec} 秒`
}

function clip(text: string, max: number): string {
  const one = text.replace(/\s+/g, ' ').trim()
  return one.length > max ? `${one.slice(0, max)}…` : one
}

const BOOL_TAIL = /([:：])\s*(true|false)\s*$/i
const BOOL_ONLY = /^(true|false)$/i
const BOOL_REASON = '上游只回了失败标记、没给具体原因'

/**
 * 把库里已经落下的英文布尔尾巴换成人话（2026-12-14）。
 *
 * 病灶：上游有时只回 `error=True` 不给详情，历史运行里就留下了
 * 「子智能体没有产出结果：True」。编排侧当天已修，但**已经入库的那些记录不会重写**，
 * 用户翻开履历照样看到英文。这里只做展示层清洗，不动库、不改原始字段。
 */
export function humanizeError(raw: string | null): string {
  const one = (raw ?? '').replace(/\s+/g, ' ').trim()
  if (!one) return '当时没有留下报错信息'
  if (BOOL_ONLY.test(one)) return BOOL_REASON
  return one.replace(BOOL_TAIL, `：${BOOL_REASON}`)
}

/**
 * 把一次失败转成一句能直接发出去的话。
 *
 * 三条口径，都是踩过坑之后定的：
 *  1. 点明「读日志、给结论」——只说「为什么失败」，模型容易凭印象编。
 *  2. 明写「别重跑」——不写这句，它常把那条活原样再跑一遍，白烧一轮还多一条失败。
 *  3. 目标和报错都截断——有些目标是一整段粘贴进来的文件内容，原样塞进输入框会撑爆。
 */
export function failureBriefPrompt(input: {
  agentName: string
  run: {
    status: string
    goal: string
    errorMessage: string | null
    startedAt: string | null
    createdAt: string
  }
}): string {
  const { agentName, run } = input
  const when = whenText(run.startedAt ?? run.createdAt)
  const goal = clip(run.goal || '（没说目标）', 90)
  const reason = clip(humanizeError(run.errorMessage), 120)
  return `查一下「${agentName}」${when} 那次运行为什么失败（目标：${goal}；报错：${reason}）。读那次运行的日志给结论，说清卡在哪、下一步怎么修；别重跑同一件活。`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
