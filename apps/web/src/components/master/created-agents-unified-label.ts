// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「全部（三套）」条目的取名拆分（2026-12-12；2026-12-17 判据上收 `@ihui/shared/master`）。
 * Web 与 RN 共用同一份 `unifiedRowLabel` / `isMasterAgent`，本文件只原样转出。
 */
import { isMasterAgent, unifiedRowLabel } from '@ihui/shared/master'

export { isMasterAgent, unifiedRowLabel }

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

/**
 * 清单与组织两种看法共用的关键字判据（2026-12-19 提取）。
 *
 * 此前关键字筛选只写在清单渲染里，组织视图既不显示搜索框也搜不了；
 * 即便透传也搜不到角色名（组织视图按角色分组）。这里把命中范围收成一处：
 * 展示名、原始名、描述、来源名、原始来源、角色、工具，以及调用方传入的已翻译角色名。
 * 空关键词恒命中，匹配时忽略大小写与首尾空白。
 */
export function matchesUnifiedKeyword(
  input: {
    displayName?: string | null
    name?: string | null
    description?: string | null
    sourceLabel?: string | null
    source?: string | null
    role?: string | null
    tools?: readonly string[] | null
  },
  keyword: string,
  roleLabel?: string | null,
): boolean {
  const needle = keyword.trim().toLowerCase()
  if (!needle) return true
  return [
    input.displayName,
    input.name,
    input.description,
    input.sourceLabel,
    input.source,
    input.role,
    roleLabel ?? '',
    (input.tools ?? []).join(' '),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .includes(needle)
}

/**
 * 定义状态文案键的唯一源（2026-12-16 收敛，2026-12-18 改走五语言词条）。
 *
 * 三套体系的 status 词汇互不相同（注册表 active/disabled/draft，工作台 published/disabled/deleted，
 * 角色 active/archived），此前履历抽屉直接印英文 `item.status`、组织视图另抄一份映射 ——
 * 两处各写一份必然漂移。认不出的状态也不把英文键名甩给用户，统一落到 unknown。
 */
const DEFINITION_STATUS_KEYS: Record<string, string> = {
  active: 'active',
  disabled: 'disabled',
  draft: 'draft',
  published: 'published',
  deleted: 'deleted',
  archived: 'archived',
}

export function unifiedStatusKey(status?: string | null): string {
  const key = (status ?? '').trim().toLowerCase()
  return DEFINITION_STATUS_KEYS[key] ?? 'unknown'
}

export function unifiedStatusText(
  status: string | null | undefined,
  translate: (key: string) => string,
): string {
  return translate(unifiedStatusKey(status))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
