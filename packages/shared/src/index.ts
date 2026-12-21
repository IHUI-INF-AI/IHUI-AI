// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export * from './auth'
export * from './notifications'
export * from './validation'
export * from './workflows'
export * from './utils'
export * from './hooks'
export * from './stores'
export * from './icons'
export * from './skills/market'
export * from './tasks/dispatch'
export * from './design/element'
export * from './subagents'
// 2026-11-27（F0/P0-03/V2-08）：总管智能体注册表契约单一源（角色/模式/状态/错误码/作用域 + 名称规则）。
// 新代码只从这里取枚举；旧 subagents 域只保留 @deprecated 适配层。
export {
  AGENT_ROLES,
  AGENT_ROLE_VALUES,
  // 注意：barrel 里的 `AgentRole` 仍是 ./subagents 的 @deprecated 5 值旧域
  // （apps/web 的 Record<AgentRole,...> 穷尽表仍需它）；注册表 10+custom 用这个名字。
  type AgentRole as AgentRegistryRole,
  type BuiltinAgentRole,
  ORCHESTRATION_MODES,
  ORCHESTRATION_MODE_ALIASES,
  // 同理：`OrchestrationMode` 保留 ./subagents 的 9+2 别名兼容层，规范 9 模式叫这个。
  type OrchestrationMode as AgentOrchestrationMode,
  type OrchestrationModeAlias,
  type OrchestrationModeInput,
  normalizeOrchestrationMode,
  isAgentRole,
  isBuiltinAgentRole,
  isOrchestrationMode,
  isOrchestrationModeAlias,
  RUN_STATUSES,
  TERMINAL_RUN_STATUSES,
  ACTIVE_RUN_STATUSES,
  type RunStatus,
  type TerminalRunStatus,
  isRunStatus,
  isTerminalRunStatus,
  DEFINITION_STATUSES,
  type DefinitionStatus,
  isDefinitionStatus,
  APPROVAL_STATUSES,
  type ApprovalStatus,
  isApprovalStatus,
  SCOPES,
  type Scope,
  isScope,
  ERROR_CODES as AGENT_ERROR_CODES,
  ERROR_HTTP_STATUS,
  RETRYABLE_ERROR_CODES,
  type ErrorCode as AgentErrorCode,
  isErrorCode,
  httpStatusForErrorCode,
  isRetryableErrorCode,
} from './agent-registry/contracts'
export {
  MASTER_AGENT_NAME,
  BUILTIN_AGENT_NAMES,
  RESERVED_AGENT_NAMES,
  AGENT_NAME_MAX_LENGTH,
  AGENT_NAME_PATTERN,
  CANONICAL_AGENT_NAME_PATTERN,
  type AgentNameIssue,
  type NormalizeAgentNameOptions,
  type NormalizedAgentName,
  canonicalAgentName,
  isReservedAgentName,
  isValidAgentName,
  isAvailableAgentName,
  normalizeAgentName,
  buildCloneAgentName,
  buildCloneAgentDisplayName,
} from './agent-registry/naming'
// 2026-12-09 恢复:运行账本视图契约(站内 `MasterRunView`/`MasterRunStep`/状态语义色/脱敏/
// `toMasterRunView`)是三端总管任务屏共用的出口,空树重建时这一行被漏掉,导致
// `@ihui/rn-app` 与 `apps/web` 同时报「has no exported member」。
export * from './agent-registry/view'
// 2026-12-09 上收:运行日志→执行步骤的唯一映射(`toMasterRunSteps`),Web 两处面板与
// RN/小程序宿主的「展开看步骤」都从这里取,端内不再各写一份 filter/map。
export * from './agent-registry/run-steps'
// 2026-12-09 上收:运行汇总(成功率/平均耗时/按模式分布)的唯一口径,账本服务与测试共用,
// 总管回答「最近干得怎么样」时有数可引,不再由端内临时累加。
export * from './agent-registry/run-summary'
// 2026-12-16 上收：失败运行恢复指令文案（Web 失败任务卡与 RN 任务卡共用一份）。
export * from './agent-registry/run-followup'
// 2026-12-16 上收：任务账本的派发层级挑选/子任务排序/测试噪音过滤（Web 与 RN 宿主共用）。
export * from './agent-registry/run-hierarchy'
// 2026-12-16 上收：今日定时计数（Web 今日总账与 RN 空态总账共用一份判据）。
export * from './agent-registry/today-schedule'
// 2026-12-17 上收：新建智能体「一句话起草」与模板（Web 与移动端共用一份，纯本地规则）。
export * from './agent-registry/agent-draft'
// 2026-12-17 上收：总管「晨报」判据（昨天的账一句话，Web 与移动端同一份统计与话术）。
export * from './agent-registry/morning-brief'
// 2026-12-17 上收：总管主动留言「刚有结果 / 最近失败」的运行挑选判据（Web 与移动端同一份）。
export * from './agent-registry/run-nudge'
// 2026-12-17 上收：总管空态三句「开口示例」（Web 空态与移动端总管同一份，点选只预填不直发）。
export * from './agent-registry/master-starters'
// 2026-12-18 上收：总管模型档位选项与标签（Web 工具条/人格设置 与 RN 输入卡同一份）。
export * from './master-persona-options'
export * from './context'
export * from './spec'
export * from './plan'
export * from './chat'
// 2026-12-03:两段同名 barrel 合并后重复导出,保留上方完整契约块,此处只留一次。

// 2026-11-23:会话标题纯文本净化(剥 Markdown 强调/行首编号/`(think)` 残片)与默认标题常量
// 已随 `./utils` 的 barrel 覆盖 —— web 侧栏、D176 交接标题、api 生成与入库四处同一份规则。
// G3 Beyond-Coding 泛化:统一 Artifact 交付物体系(纯类型+校验+渲染,跨端单一真相源)
export * from './artifact'
// 能力矩阵文字数据(由 scripts/gen-capability-docs.mjs 从 Web 端唯一源派生,供 RN 原生屏只读)
export * from './data/capability-docs'
export * from './constants'
export * from './navigation/sidebar-nav'
export * from './navigation/primary-nav'
export * from './navigation/drawer-ui-contract'
export * from './pay'
export * from './share'
export * from './seo'
export * from './sse'
export * from './types'
export * from './relay-account-verdict'
export * from './permission'
export * from './chat/conversation-org-server'
// D155 下行告警记录的收敛形状(唯一真相源,2026-11-13 定;miniapp api 层按根入口取名,
// 此前 barrel 缺席 ⇒ TS2305 —— 端内不重定义一份,补这一行即三端同名可达)。
export * from './chat/stream-alerts'
// 2026-12-08:变现目录(monetization)桶缺席,api 的 landing/vip/vip-points 引用根入口即崩,补这一行
export * from './monetization'
// AI 生成与模型配置共享配置(BYOK 厂商/图片尺寸/风格/视频与模型配置比例)
export * from './config/ai-generation-config'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
