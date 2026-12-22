// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 记忆与用户画像域跨端契约:MemoryScope/Entry/Sync + 检索/衰减 + UserProfile。
// 自 agent-runtime.ts 拆出(2026-10-08,C2 契约文件行上限 2000 收口;拆分前该文件 2164 行)。
// 内容按行段逐字节搬移,经 agent-runtime.ts 的 export * 链路再导出,公开导出面与拆分前
// 逐名等值 —— @ihui/types 主入口、api-contracts、mobile-rn mock 的消费面均不受影响。
// 守门静态锚定的词汇域(权限模式词表 / AGENT_INSTANCE_STATES / AGENT_TASK_STATUSES /
// AGENT_TURN_STOP_REASONS / AgentSSEEvent / CONNECTION_CAPABILITY_FIELDS)仍实体留在 agent-runtime.ts。
// ============================================================================
// 统一记忆契约(P0-3)
// ============================================================================

/** 记忆作用域(统一三端:CLI/api/ai-service) */
/** 记忆作用域唯一清单(运行时校验/UI 选项/跨端契约共用) */
export const MEMORY_SCOPES = ['global', 'project', 'session', 'user'] as const

/** 记忆作用域 */
export type MemoryScope = (typeof MEMORY_SCOPES)[number]

/** 记忆条目类型唯一清单(运行时校验/UI 选项/CLI 选项共用) */
export const MEMORY_ENTRY_TYPES = [
  'preference', // 用户偏好
  'convention', // 项目约定
  'decision', // 历史决策
  'fact', // 事实信息
  'feedback', // 用户反馈
  'skill_ref', // skill 引用(指向 SkillDefinition)
] as const

/** 记忆条目类型 */
export type MemoryEntryType = (typeof MEMORY_ENTRY_TYPES)[number]

/** 统一记忆条目(跨端共享) */
export interface MemoryEntry {
  /** 条目 ID(自增或 UUID) */
  id: string
  /** 作用域 */
  scope: MemoryScope
  /** 条目类型 */
  type: MemoryEntryType
  /** 分类(如 "UI 偏好"/"API 约定",缺省 "未分类") */
  category: string
  /** 条目文本 */
  text: string
  /** 来源端(cli/api/ai-service) */
  source: string
  /** 创建时间(ISO) */
  createdAt: string
  /** 更新时间(ISO) */
  updatedAt: string
}

/** 统一记忆读写请求 */

/**
 * `GET /api/memory` 查询参数 —— 后端 `apps/api/src/routes/memory.ts` 的 `listQuerySchema`
 * 三条可选筛选,全仓只此一份定义。
 */
export interface MemoryListQuery {
  scope?: MemoryScope
  sessionId?: string
  projectKey?: string
}

/** `GET /api/memory` 响应。 */
export interface MemoryListResponse {
  entries: MemoryEntry[]
  total: number
}

/**
 * `POST /api/memory` 请求体 —— 后端 `createEntrySchema` 的投影。
 *
 * `source` 可选是因为后端有 `.default('api')`;各端**照自己是谁填**(cli / mobile-rn / web),
 * 不填不是错误。此前它被 web 与移动端各自抄了一份而两边必填性不同,这就是端间数据漂移的载体。
 */
export interface MemoryCreateInput {
  scope: MemoryScope
  type: MemoryEntryType
  category: string
  text: string
  source?: string
  sessionId?: string
  projectKey?: string
}

/** `DELETE /api/memory/:id` 响应(与被删条目同 id;`deleted:false` = 库里没这一条)。 */
export interface MemoryDeleteResponse {
  id: string
  deleted: boolean
}

/** 统一记忆读写响应 —— 与 `MemoryListResponse` 同一形状,现互为别名而非两份定义。 */

// ============================================================================
// 记忆系统深度层契约(P3-1,2026-07-22 立)
// 对齐 Hermes Agent:FTS5 全文 + 向量双引擎 + 自动提取 + 衰减遗忘 + 用户画像
// ============================================================================

/** 记忆检索引擎(双引擎) */

/** 记忆检索请求 */

/** 记忆检索结果项 */

/** 记忆检索响应 */

/** 记忆衰减配置 */

/** 记忆衰减状态 */

/** 用户画像维度 */
 // 领域知识

/** 用户画像条目 */

/** 用户画像聚合结果 */

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠