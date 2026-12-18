// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管 · 组织视图与单只履历」的纯数据判据（2026-12-16 立）。
 *
 * 组织视图回答「我的编制长什么样」：总管 → 来源体系 → 角色分组；
 * 履历回答「这只靠不靠得住」：最近 12 次运行的状态、目标与报错。
 * 判据放这里，屏只负责画，单测直接钉本文件。
 */
import { masterLastRunLabel, masterRoleLabel } from '@ihui/shared'
import type { MasterAgentSummary } from './master-screen-types'

/** 机器名是 master 的那条就是总管本人；不算进「下属」。 */
export function isMasterAgentRow(item: { name?: string | null }): boolean {
  return (item.name ?? '').trim().toLowerCase() === 'master'
}

/** 定义状态的中文名（与 Web 同一套映射；认不出的说「状态未知」，不甩英文键）。 */
const STATUS_TEXT: Record<string, string> = {
  active: '在用',
  disabled: '未启用',
  draft: '草稿',
  published: '已上架',
  deleted: '已删除',
  archived: '已归档',
}

export function orgStatusText(status?: string | null): string {
  return STATUS_TEXT[(status ?? '').trim().toLowerCase()] ?? '状态未知'
}

/** 大标题位拆分：内置定义的名字常写成「前端开发专家:React/Next.js…」，别让技术栈顶在标题上。 */
export function orgRowLabel(input: {
  name?: string | null
  description?: string | null
}): { title: string; description: string } {
  const shown = (input.name ?? '').trim()
  const colon = shown.match(/^([^:：]{2,24})[:：]\s*(.*)$/)
  const title = (colon?.[1] ?? shown).trim() || '未命名智能体'
  const tail = colon ? (colon?.[2] ?? '').trim() : ''
  let description = (input.description ?? '').trim()
  if (description.startsWith(`${title}:`) || description.startsWith(`${title}：`)) {
    description = description.slice(title.length + 1).trim()
  }
  if (!description || description === shown) description = tail || shown
  return { title, description }
}

/** 能查履历的定义 id：注册表项的 id 就是定义 id；工作台项另挂在 definitionId 上；角色没有。 */
export function definitionIdForAgent(item: MasterAgentSummary): string {
  if (item.source === 'registry') return item.id
  return item.definitionId ?? ''
}

export interface MasterOrgRoleGroup {
  role: string
  label: string
  items: MasterAgentSummary[]
}

export interface MasterOrgSourceGroup {
  source: string
  label: string
  hint: string
  count: number
  roles: MasterOrgRoleGroup[]
}

export interface MasterOrgTree {
  workers: MasterAgentSummary[]
  total: number
  activeCount: number
  ranCount: number
  groups: MasterOrgSourceGroup[]
}

const SOURCE_ORDER = ['registry', 'workspace', 'subagent-role'] as const
const SOURCE_HINTS: Record<string, string> = {
  registry: '能派单、有版本与运行账本',
  workspace: '上架在市场，接进派单面后才归总管调度',
  'subagent-role': '自定义子智能体角色（长期保存，可编辑或删除）',
}

/** 把统一清单折成 来源 → 角色 两层分组；总管本人不计入下属。 */
export function buildMasterOrg(items: MasterAgentSummary[]): MasterOrgTree {
  const workers = items.filter((item) => !isMasterAgentRow(item))
  const bySource = new Map<string, Map<string, MasterAgentSummary[]>>()
  for (const item of workers) {
    const source = SOURCE_ORDER.includes(item.source as (typeof SOURCE_ORDER)[number])
      ? item.source
      : 'workspace'
    const roles = bySource.get(source) ?? new Map<string, MasterAgentSummary[]>()
    const key = (item.role ?? '').trim() || 'custom'
    roles.set(key, [...(roles.get(key) ?? []), item])
    bySource.set(source, roles)
  }
  const groups: MasterOrgSourceGroup[] = []
  for (const source of SOURCE_ORDER) {
    const roles = bySource.get(source)
    if (!roles || roles.size === 0) continue
    const roleGroups: MasterOrgRoleGroup[] = Array.from(roles.entries()).map(([role, list]) => ({
      role,
      label: masterRoleLabel(role),
      items: list,
    }))
    groups.push({
      source,
      label: workers.find((item) => item.source === source)?.sourceLabel ?? source,
      hint: SOURCE_HINTS[source] ?? '',
      count: roleGroups.reduce((sum, group) => sum + group.items.length, 0),
      roles: roleGroups,
    })
  }
  return {
    workers,
    total: workers.length,
    activeCount: workers.filter((item) => item.status === 'active').length,
    ranCount: workers.filter((item) => (item.stats?.runsTotal ?? 0) > 0).length,
    groups,
  }
}

/** 一行战绩：没跑过就说没跑过，绝不把 0 次写成功率 0%。 */
export function orgRowStatsLine(item: MasterAgentSummary): string {
  const stats = item.stats
  const runs = stats?.runsTotal ?? 0
  if (runs <= 0) return '还没派过活'
  const parts: string[] = [`派过 ${runs} 次`]
  const runs7d = stats?.runs7d ?? 0
  if (runs7d > 0) {
    parts.push(`近 7 天 ${runs7d} 次 · 成功率 ${Math.round((stats?.successRate ?? 0) * 100)}%`)
  }
  const last = masterLastRunLabel(stats?.lastRunStatus)
  if (last) parts.push(last)
  return parts.join(' · ')
}

export interface MasterDefinitionRun {
  id: string
  status: string
  goal: string
  startedAt: string | null
  endedAt: string | null
  errorMessage: string | null
  createdAt: string
  artifactCount?: number
}

/** 收窄 `/definitions/:id/runs` 的返回项；缺字段给安全默认值，不整批丢弃。 */
export function parseDefinitionRuns(raw: unknown): MasterDefinitionRun[] {
  if (!Array.isArray(raw)) return []
  const list: MasterDefinitionRun[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue
    const row = entry as Record<string, unknown>
    const id = String(row.id ?? '')
    if (!id) continue
    list.push({
      id,
      status: String(row.status ?? ''),
      goal: String(row.goal ?? ''),
      startedAt: typeof row.startedAt === 'string' ? row.startedAt : null,
      endedAt: typeof row.endedAt === 'string' ? row.endedAt : null,
      errorMessage: typeof row.errorMessage === 'string' ? row.errorMessage : null,
      createdAt: String(row.createdAt ?? ''),
      artifactCount: typeof row.artifactCount === 'number' ? row.artifactCount : undefined,
    })
  }
  return list
}

/** 运行状态 → 人话标签（与 Web 履历抽屉同一套口径）。 */
const RUN_STATUS_LABEL: Record<string, string> = {
  succeeded: '完成',
  failed: '失败',
  timeout: '超时',
  canceled: '取消',
  cancelled: '取消',
  running: '在跑',
  queued: '排队',
  paused: '暂停',
  blocked: '受阻',
}

export type RunTone = 'ok' | 'bad' | 'warn' | 'muted'

export function runStatusLabel(status?: string | null): string {
  const key = (status ?? '').trim().toLowerCase()
  return RUN_STATUS_LABEL[key] ?? (key || '状态未知')
}

export function runStatusTone(status?: string | null): RunTone {
  const key = (status ?? '').trim().toLowerCase()
  if (key === 'succeeded') return 'ok'
  if (key === 'failed' || key === 'timeout') return 'bad'
  if (key === 'running' || key === 'paused' || key === 'blocked') return 'warn'
  return 'muted'
}

/** 运行时间给人看的形态（本地时区，月日 时:分）；解不出来返回空串。 */
export function formatRunTime(iso?: string | null): string {
  if (!iso) return ''
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(at)
}