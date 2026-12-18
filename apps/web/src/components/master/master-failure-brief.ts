// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「让它查这次为什么失败」的文案与时间格式（2026-12-14）。
 *
 * 单独成文件的原因：这是纯函数，测试要能直接 import 断言，不必渲染抽屉。
 * 时间格式也只在这里写一次 —— 抽屉和它对同一批运行记录不能出现两种写法。
 */
import { humanizeRunError } from '@ihui/shared'

/** 后端落库的终态里，这几种算「跑砸了」，值得让人复盘。 */
const FAILURE_STATUSES = new Set(['failed', 'timeout', 'canceled', 'cancelled'])

export function isFailureRun(status: string): boolean {
  return FAILURE_STATUSES.has(status)
}

const timeFmtCache = new Map<string, Intl.DateTimeFormat>()
const timeFmt = new Intl.DateTimeFormat('zh-CN', {
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function whenText(iso: string | null, locale = 'zh-CN'): string {
  if (!iso) return '—'
  const t = new Date(iso)
  if (Number.isNaN(t.getTime())) return '—'
  if (locale === 'zh-CN') return timeFmt.format(t)
  let fmt = timeFmtCache.get(locale)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locale, {
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
    timeFmtCache.set(locale, fmt)
  }
  return fmt.format(t)
}

/** 时长文案：传 t 时按词条出（agentBrief.durationMin/durationSec），不传保持旧中文口径。 */
export function durationText(
  run: {
    startedAt: string | null
    endedAt: string | null
  },
  t?: (key: string, values?: Record<string, string | number>) => string,
): string {
  if (!run.startedAt || !run.endedAt) return ''
  const ms = new Date(run.endedAt).getTime() - new Date(run.startedAt).getTime()
  if (!Number.isFinite(ms) || ms <= 0) return ''
  const sec = Math.round(ms / 1000)
  if (t) {
    return sec >= 60
      ? t('durationMin', { m: Math.floor(sec / 60), s: sec % 60 })
      : t('durationSec', { s: sec })
  }
  return sec >= 60 ? `${Math.floor(sec / 60)} 分 ${sec % 60} 秒` : `${sec} 秒`
}

function clip(text: string, max: number): string {
  const one = text.replace(/\s+/g, ' ').trim()
  return one.length > max ? `${one.slice(0, max)}…` : one
}

/**
 * 把库里已经落下的英文布尔尾巴换成人话（2026-12-14）。
 *
 * 实现唯一源在 `@ihui/shared` 的 humanizeRunError —— 共享屏（RN/Web 同一份）
 * 也在用同一句文案。这里只保留薄委托，避免两端各写一份正则。
 */
export function humanizeError(raw: string | null): string {
  return humanizeRunError(raw)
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
