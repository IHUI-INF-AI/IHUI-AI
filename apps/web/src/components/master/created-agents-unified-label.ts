// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「全部（三套）」条目的标题/描述拆分（2026-12-12）。
 *
 * 内置注册表定义的 name 常被写成「前端开发专家:React/Next.js/...」，displayName 为空：
 * 直接渲染时整段技术栈会顶在标题位、下面再重复一遍，12 行有 11 行读起来像日志。
 * 这里只在标题位做纯展示拆分，不改任何接口数据。
 */
export function unifiedRowLabel(input: {
  displayName?: string | null
  name?: string | null
  description?: string | null
}): { title: string; description: string } {
  const name = (input.name ?? '').trim()
  const shown = (input.displayName ?? '').trim() || name
  const colon = shown.match(/^([^:：]{2,24})[:：]\s*(.*)$/)
  const title = (colon?.[1] ?? shown).trim() || '未命名智能体'
  const tail = colon ? (colon?.[2] ?? '').trim() : ''
  let description = (input.description ?? '').trim()
  // 总管描述是「总管:唯一有管理权限…」；标题已经写了「总管」，
  // 描述里再重复一遍会让标题和正文读成同句话。只剥标题前缀，保留职责说明。
  if (description.startsWith(`${title}:`) || description.startsWith(`${title}：`)) {
    description = description.slice(title.length + 1).trim()
  }
  if (!description || description === shown || description === name) {
    description = tail || name
  }
  return { title, description }
}

/**
 * 「全部（三套）」的三档看法（2026-12-14）。
 *
 * 为什么要有：三套体系合起来一百三十多条，平铺时想知道「现在谁能派活」
 * 「哪只我给停了」「哪只最近跑挂了」只能下眼扫。判据集中在这一处 ——
 * 三套体系的 status 词汇互不相同（注册表 published/draft/archived，
 * 工作台 active/disabled/deleted），别处再抄一遍必然漂移。
 */
import { isFailureRun } from './master-failure-brief'

/** 这些状态表示「这只已经不能派活了」：归档、软删、被停用。 */
export const HIDDEN_STATUS = new Set(['archived', 'deleted', 'disabled'])

export type UnifiedStatusFilter = 'all' | 'dispatchable' | 'stopped' | 'failed'

/**
 * 一条统一项的三档标记，全部由已有字段推出来，不新增接口字段：
 *  - 可派：注册表项看「没被停」且不是总管本人（接口只给工作台项带 dispatchable）；
 *  - 已停：状态落在 HIDDEN_STATUS；
 *  - 跑挂：最近一次结局属于失败档（failed/timeout/canceled/cancelled）。
 */
export function unifiedStatusOf(input: {
  source?: string | null
  name?: string | null
  status?: string | null
  dispatchable?: boolean
  stats?: { lastRunStatus?: string | null } | null
}): { dispatchable: boolean; stopped: boolean; failed: boolean } {
  const source = input.source ?? ''
  const status = (input.status ?? '').trim().toLowerCase()
  const stopped = HIDDEN_STATUS.has(status)
  const dispatchable =
    source === 'registry'
      ? !stopped && !isMasterAgent(input)
      : source === 'workspace'
        ? input.dispatchable === true
        : false
  return {
    dispatchable,
    stopped,
    failed: isFailureRun(String(input.stats?.lastRunStatus ?? '')),
  }
}

export function matchesUnifiedFilter(
  input: Parameters<typeof unifiedStatusOf>[0],
  filter: UnifiedStatusFilter,
): boolean {
  if (filter === 'all') return true
  const flags = unifiedStatusOf(input)
  if (filter === 'dispatchable') return flags.dispatchable
  if (filter === 'stopped') return flags.stopped
  return flags.failed
}

/** 机器名是 master 的那条就是总管本人；不受显示名本地化影响。 */
export function isMasterAgent(input: { name?: string | null }): boolean {
  return (input.name ?? '').trim().toLowerCase() === 'master'
}

/**
 * 定义状态的中文名唯一源（2026-12-16 收敛）。
 *
 * 三套体系的 status 词汇互不相同（注册表 active/disabled/draft，工作台 published/disabled/deleted，
 * 角色 active/archived），此前履历抽屉直接印英文 `item.status`、组织视图另抄一份映射 ——
 * 两处各写一份必然漂移。认不出的状态也不把英文键名甩给用户，统一说「状态未知」。
 */
const DEFINITION_STATUS_TEXT: Record<string, string> = {
  active: '在用',
  disabled: '未启用',
  draft: '草稿',
  published: '已上架',
  deleted: '已删除',
  archived: '已归档',
}

export function unifiedStatusText(status?: string | null): string {
  const key = (status ?? '').trim().toLowerCase()
  return DEFINITION_STATUS_TEXT[key] ?? '状态未知'
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
