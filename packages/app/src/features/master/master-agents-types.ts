// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」智能体清单的类型与折行工具（2026-12-10 O76 第二十七刀），从 hook 内原样抽出。
 *
 * 只放类型和一处缺省折行，不放请求、不放状态 —— 请求在 master-agents-requests，
 * 状态在 use-master-agents 本体。
 */
import type { MasterAgentSummary } from './MasterScreen'
import type { MasterRequest } from './use-master-chat'

export interface UnifiedResponse {
  items?: Array<{
    id?: string
    source?: string
    sourceLabel?: string
    name?: string
    displayName?: string
    description?: string
    status?: string
    role?: string
    updatedAt?: string
    dispatchable?: boolean | null
    definitionName?: string | null
    definitionId?: string | null
    actions?: string[]
    stats?: {
      runs7d?: number
      runsTotal?: number
      successRate?: number
      lastRunAt?: string | null
      lastRunStatus?: string | null
    } | null
  }>
}

export interface UseMasterAgentsOptions {
  request: MasterRequest
}

/**
 * 编辑抽屉的表单值（2026-12-06）。
 *
 * 只收「提示词与模型」这组核心字段 —— 与 Web 的 MasterAgentEditor 同一批
 * 后端字段，但工具/技能/角色/并发这些高级项不搬到手机上：PATCH 是部分更新，
 * 不带就不动，原值不会被冲掉。
 */
export interface MasterAgentDraft {
  displayName: string
  description: string
  systemPrompt: string
  model: string
  temperature: string
  isDispatchable: boolean
}

/** 取回草稿时连同乐观锁版本一起给出：PATCH 必须带 ifVersion，否则服务端拒写。 */
export interface MasterAgentDraftSnapshot {
  draft: MasterAgentDraft
  version: number
}

/**
 * 新建智能体的输入（2026-12-09）。
 *
 * 只收「建出来就能派活」这组核心字段 —— 与 Web 的新建表单同一批后端字段，
 * 但团队下拉/工具多选/技能模板这些桌面级精细项不搬到手机上：
 * 手机先建个人智能体，高级配置去 Web 面板补。
 */
export interface MasterAgentCreateInput {
  displayName: string
  role?: string
  description?: string
  systemPrompt?: string
  model?: string
  tools?: string[]
  skills?: string[]
  scope?: 'personal' | 'team'
  teamId?: string | null
}

export interface UseMasterAgentsResult {
  items: MasterAgentSummary[]
  loading: boolean
  errorText: string
  /** 正在删的那条 id(按钮转圈/禁用),null 表示空闲 */
  deletingId: string | null
  refresh: () => Promise<void>
  remove: (agentId: string) => Promise<boolean>
  /** 正在删的定义 id（注册表条目），null 表示空闲 */
  definitionDeletingId: string | null
  definitionDeleteError: string
  /**
   * 删智能体定义：预检拿令牌 → 建审批单 → 带机器名批准，三步缺一不可。
   * 删的是定义记录（进回收站 30 天可恢复），不是工作台智能体本身。
   */
  removeDefinition: (definitionId: string) => Promise<boolean>
  /** 编辑抽屉的取数/保存（走注册表定义接口，与 Web 编辑器同源） */
  draftLoading: boolean
  saving: boolean
  draftError: string
  loadDraft: (definitionId: string) => Promise<MasterAgentDraftSnapshot | null>
  saveDraft: (definitionId: string, version: number, draft: MasterAgentDraft) => Promise<boolean>
  /** 正在新建（按钮转圈/禁用），null 语义由视图自定。 */
  creating: boolean
  /** 新建失败的回执，显示在新建抽屉里，不弹原生提示。 */
  createError: string
  /**
   * 新建智能体定义（2026-12-09）：机器名由 shared 的 masterAgentSlug 生成，
   * 成功后整表重拉 —— 新智能体会立刻出现在清单里，也会进总管的派活候选。
   */
  createDefinition: (input: MasterAgentCreateInput) => Promise<{ ok: boolean; error?: string }>
}

/** 把后端可能缺字段的行折成屏能直接渲染的形状,缺省值只在这一处定。 */
export function normalize(raw: NonNullable<UnifiedResponse['items']>[number]): MasterAgentSummary {
  const stats = raw.stats && typeof raw.stats === 'object'
    ? {
        runs7d: Number(raw.stats.runs7d) || 0,
        runsTotal: Number(raw.stats.runsTotal) || 0,
        successRate: Number(raw.stats.successRate) || 0,
        lastRunStatus: raw.stats.lastRunStatus ?? null,
      }
    : null
  return {
    id: String(raw.id ?? ''),
    source: String(raw.source ?? 'workspace'),
    sourceLabel: String(raw.sourceLabel ?? '智能体'),
    name: String(raw.displayName ?? raw.name ?? '未命名智能体'),
    description: String(raw.description ?? ''),
    status: String(raw.status ?? 'active'),
    role: String(raw.role ?? ''),
    stats,
    dispatchable: raw.dispatchable ?? null,
    definitionName: raw.definitionName ?? null,
    definitionId: raw.definitionId ?? null,
    actions: Array.isArray(raw.actions) ? raw.actions : [],
  }
}

export interface DefinitionDetailResponse {
  id?: string
  /** 机器名：删除审批要求逐字核对的就是它，显示名不算。 */
  name?: string
  displayName?: string
  description?: string
  systemPrompt?: string
  model?: string | null
  temperature?: number | string | null
  isDispatchable?: boolean | null
  version?: number
}
