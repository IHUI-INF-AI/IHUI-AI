// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export * from './user.js'
export * from './record-guard.js'
// 跨端设备指纹采集契约(2026-08-02 立,设备维度风控,仿 use-clipboard 工厂模式)
// 放 @ihui/types 避免与 @ihui/api-client 循环依赖(shared→api-client,api-client→types)
export * from './device.js'
export * from './api.js'
// Token 对跨端共享类型(4 端统一引用,取代各端本地重复定义)
export * from './token.js'
export * from './ai.js'
// CLI 配置导入(cc-switch / codex++ / 各 CLI 工具)共享类型
export * from './cli-config.js'
export * from './notification.js'
export * from './notification-channels.js'
export * from './message-repair.js'
// 落库工具结果元数据的版本化契约(G-719:schemaVersion + 内层 strict + 外层 passthrough + 唯一剥离卡点)
export * from './tool-result-metadata.js'
export * from './agent-runtime.js'
// 总管智能体统一注册表契约(2026-12-03,R1):AgentRole / RunStatus / DefinitionStatus /
// ApprovalStatus / Scope 由 packages/api-client 的 agent-registry 客户端引用 —— 新文件加了
// 类型却没进包入口时,turbo typecheck 会在 @ihui/api-client#build 整段断掉(实测 4 条 TS2305/TS2724)。
export * from './agent-registry.js'
// 账户/银行卡跨端契约(2026-11-27):BankCardItem / BankCardInput 由共享账户屏引用,
// 必须在包入口导出,子路径不对外暴露时否则 @ihui/app 会报"无此成员"。
export * from './app-account.js'
export * from './workspace.js'
// 插件市场跨端类型契约(2026-07-22 立,复用 user_preferences 表)
export * from './plugin.js'
// AI 自动控制跨端契约(2026-07-22 立,browser_control + computer_control MCP tool 全链路)
export * from './agent-control.js'
// 工作展示区跨端契约(2026-07-22 立,AI 对话内嵌浏览器 + URL 预览 + Artifact)
export * from './work-panel.js'
// 跨端 API 契约类型单一入口(纯类型 re-export,见 api-contracts.ts)
// 通过 @ihui/types/api-contracts subpath 访问,避免与上方散落导出冲突。
export * from './api-contracts.js'
// 命名冲突解决:agent-runtime.ts 与 workspace.ts 都导出 PermissionMode / PermissionDecision。
// agent-runtime 版本(camelCase:acceptEdits/bypassPermissions)已被 api-client 等多处引用,
// 显式 re-export 保持向后兼容;workspace 版本(kebab-case:accept-edits/bypass-permissions)
// 通过 @ihui/types/workspace subpath 访问。
export { type PermissionMode, type PermissionDecision } from './agent-runtime.js'
// 微信智联跨端契约(2026-11-23 立):账号/会话/消息/分析/发送/能力矩阵
export * from './wechat-hub.js'
// 权限模式唯一真源(G-161):跨端/跨语言注册表 + 别名归一,详见 permission-mode.ts 头注
export * from './permission-mode.js'
export * from './permission-axis.js'
// 统一审批决策出口(2026-11-24):CLI danger-gate 与 ai-service managed permissions 的共同记录形状
export * from './approval-decision.js'
// 推理强度档位封闭集合(D130,2026-09-30 立):跨端 wire 值域第四落点,由守门 C5/C6 与既有三处对账。
export * from './reasoning-effort.js'
// 全站语言/地区基础清单单一真相源(2026-12-21 第242批)
export * from './locale.js'
export * from './phone-area-codes.js'
export * from './workflow.js'
// L14:ACP 方法表与错误码单一真相源(agent-sdk / api-client / 三端共用,2026-11-26)
export * from './agent-protocol.js'

// 旧架构迁移补齐类型 (2026-07-22)
// 来源: git commit 3ee96cf09 旧架构 client/src/api/* 中存在但新架构未独立导出的类型
// 路由功能已迁移连通,本文件将 28 组类型定义集中到共享类型层供跨端引用
export * from './legacy-migration.js'

// IDE 工作区类型契约 (2026-07-22 立,自研 IDE 界面)
export * from './ide-workspace.js'
// D147:W3C traceparent 的跨端编解码(端侧生成 + 回带读取)。唯一出口,不得在端内另写一份。
export * from './traceparent.js'

// 开发者 API Key 跨端契约(2026-07-22 立,统一权限点枚举 + 鉴权类型 + /v1/* 响应格式)
export * from './api-key.js'
export * from './capability-catalog.js'
// 声明式扩展 manifest 契约(2026-11-04 立):schema/逐字段校验类型 + 已注册扩展查询类型
export * from './capability-extensions.js'
// 能力应用契约(2026-11-14):AI 创建应用记录 / 调用白名单 / 声明式块协议
export * from './capability-app.js'
// 智能体组合契约(2026-11-14):组合记录 / 校验 / 宽松解析
export * from './agent-combo.js'
// 会话消息检索契约(2026-11-13 立):命中片段 + 总数(api-client 共享)
export * from './chat-search.js'
// 思维链翻译契约(2026-11-13 立):语言枚举 + 长度上限 + 响应体(前后端共用判据)
export * from './reasoning-translation.js'
// 变更请求台账契约(F-Forge,2026-11-13 立):快照/四态/CI 聚合 + 纯函数判据
export * from './change-request.js'
// 技能按模型能力分档契约(2026-11-04 立):模型画像 + 档位声明 + 选档结果类型
export * from './skill-tiers.js'
// 产品形态 → 能力布尔 的声明式单源(goal-b49 Y3,2026-11-05 立):本仓四个端形态 × 三块执行面,
// 判定是纯函数(缺键判 unjudged 并点名形态与能力);消费方 = CLI 工具注册处 / 钩子派发收口。
// 只经主入口导出(不新增子路径,同 capability-extensions / skill-tiers 的口径)。
export * from './product-form-capabilities.js'

// /v1/* 对外开放 API 端点请求/响应类型契约(2026-07-22 立,27 权限点 + 97 端点全功能覆盖)
export * from './v1-endpoints.js'

// 四层记忆 + Dream 梦境系统跨端契约(2026-07-22 立,遵循统一工程规范)
export * from './memory.js'

// Webhook 触发器跨端契约(2026-07-22 立,Wave 3 W3-3 遵循统一工程规范)
export * from './webhook-trigger.js'

// Webhook 唤醒机制跨端契约(2026-07-22 立,Wave 3 W3-3 简化唤醒 Bearer token)
export * from './webhook.js'

// 多通道消息总线跨端契约(2026-07-22 立,Wave 3 W3-2 遵循统一工程规范)
export * from './message-bus.js'

// 大模型排行榜跨端契约(2026-07-22 立,参考 arena.ai/leaderboard,6 类模型 + Agent + 总榜)
export * from './leaderboard.js'

// 签到助手跨端契约(2026-10-03 立,镜像 apps/ai-service/app/routers/checkin.py)
export * from './checkin.js'

// 宿主能力端口跨端契约(M4 T1,2026-11-02 立):导航/提示/登录态/存储/媒体/确认/分页/支付结果
export * from './app-host-ports.js'

// P3 Wave 11:6 大核心能力跨端契约(2026-07-22 立)
// 终端集成(遵循统一工程规范)
export * from './terminal.js'
// Rules 引擎()
export * from './rules.js'
// Hook 服务( Hooks)
export * from './hooks.js'
// Plan/Spec 模式( Plan/Spec)
export * from './spec.js'
// ChatMode × 工具可用性策略唯一真源(V3 #53):收窄矩阵 + 只读白名单快照
export * from './chat-mode-policy.js'
// Context Engineering(遵循统一工程规范)
export * from './context-mention.js'

// 跨支柱编排中枢(2026-07-23 立,6 支柱协同 + LLM 预算 + 统一遥测)
export * from './orchestration.js'

// P3 深度层:LangGraph 升级跨端契约(2026-07-23 立,PostgresSaver + interrupt HITL + 5 模式 streaming + Time Travel)
export * from './langgraph.js'

// P3 深度层:AI 教育引擎跨端契约(2026-07-23 立,SM-2 间隔重复 + AI 助教 + AI 批改 + AI 出题)
export * from './education.js'

// 资源上游自动同步中心跨端契约(2026-07-24 立,MCP/Skill/Plugin 四源拉取 + 双路径触发 + 全量自动更新)
export * from './registry.js'

// 跨端 app 组件类型契约(从 packages/app 迁移,2026-07-25)
export * from './app.js'
export * from './app-ai.js'
// 模型市场厂商分组唯一真源(2026-12-16 从 Web models/helpers/providers.ts 迁入,Web 与 RN 共用)
export * from './model-providers.js'

// Agent 平台 API 跨端契约(2026-07-27 立,PAT 直连 Agent 官方 API,chat/workflow/bot/dataset)
export * from './agent-platform.js'

// 跨端支付参数类型(2026-07-28 立,从 miniapp-taro 下沉:PayPlatform/WxPayParams/AliPayParams/AnyPayParams)
export * from './pay.js'

// 跨端分享信息类型(2026-07-28 立,从 miniapp-taro 下沉:ShareInfo/TimelineShareInfo)
export * from './share.js'

// Skill 市场「启停」(用户级启用/停用)跨端共享类型(2026-09 立,第三梯队 #14)
export * from './skill-market.js'

// 跨端同名组件共享 props 类型(2026-07-28 立,mobile-rn + miniapp-taro 14 对组件类型去重)
export * from './ui-native-components.js'

// Admin 后台业务类型契约(2026-07-28 立,从 apps/web/app/(main)/admin/**/types.ts 9 个文件下沉)
export * from './admin-types.js'

// IM 多平台远程连接控制跨端契约(2026-07-31 立,P0 admin/im-channels 配套)
// 16 平台元数据 + 适配器配置 + 网关状态 + 消息历史 + 富卡片类型
// 显式 re-export 解决与 agent-runtime.ts 旧版 Im* 类型的同名冲突(TS2308);
// im-gateway.ts 为整合后的最新版本(字段更全:ImMessageType +approval / ImAdapterConfig +useLarkCli)
export {
  type ImPlatform,
  type ImMessageDirection,
  type ImMessageType,
  type ImInboundMessage,
  type ImOutboundMessage,
  type ImAdapterConfig,
  type ImGatewayStatus,
  type ImRichCard,
  type ImCardElement,
  type ImCardAction,
  type ImFileMessage,
  type ImAudioVideoMessage,
  type ImApprovalMessage,
  type ImMessageHistoryItem,
  type ImAdapterUpsertInput,
  type ImAdapterFieldSchema,
  type ImPlatformMeta,
} from './im-gateway.js'

// 下载量统计跨端契约(2026-08-06 立,8 端下载点击上报 + 统计类型)
export * from './download.js'

// 模型分类契约(2026-08-29 立,用途分类 + 代次档位,决定模型选择器默认展示 vs 折叠)
export * from './model-catalog.js'

// 跨端聊天消息类型契约(2026-09-12 立,自 packages/shared/src/hooks/use-chat.ts 迁移;
// 该文件的死抽象 useChat hook 已删除,仅保留被跨端真实引用的类型定义)。
export * from './chat.js'
// 命名冲突解决:ai.ts 内有历史遗留极简 ChatMessage(role/content 两字段)与 BaseToolCall,
// chat.ts 为完整版(含 toolCalls/reasoning/meta/subagentActivities 等字段)。
// 显式 re-export chat.ts 版本作为主入口语义;ai.ts 极简版继续经 @ihui/types/ai 与
// @ihui/types/api-contracts 使用(api-contracts 的 ChatRequest 依赖极简版,不受影响)。
export { type ChatMessage, type BaseToolCall } from './chat.js'

// 工具契约声明面 + 同源投影(A13 第一阶段,2026-09-25 立):副作用范围词表 + 两个"缺省即
// 不可信"派生谓词,以及"运行时校验器 → provider 可见 JSON Schema"的唯一出口。经包主入口导出
// 是刻意的 —— config/architecture-policy.yaml 的 packages/types.public_entrypoints 只声明了
// '.' 与既有若干子路径,新增子路径属该表的持有者(守门 103 D3 按这张表判深导入)。
export * from './tool-contract.js'
export * from './schema-projection.js'
// 出站事实(egress facts)闭集形状:一趟请求"实际走没走代理 / 配置从哪来 / 是否命中 NO_PROXY /
// 有没有自定义 CA"必须是**响应上的返回值**而不是日志行 —— AGENTS §5b 那三条"网络时通时不通"的
// 排查全靠人肉现读,根因就是这里没人把事实带回来。只经主入口导出(同上,不新增子路径)。
export * from './egress-facts.js'
// D30 无人值守修复闭环(G-36,2026-09-26 立):修复任务记录 + 状态机迁移契约。
// 只经主入口导出(不新增子路径,同 tool-contract / egress-facts 的口径)。
export * from './automation-repair.js'
// Error 序列化唯一出口(2026-09-26 立):JSON.stringify(Error) === "{}"(name/message/
// stack/cause 均为非枚举自有属性),凡把 error 对象塞进日志/响应/IPC 的现场都会退化成
// 空对象。serializeError 输出闭集结构(未知字段一律不带出),循环 cause 与深度封顶处
// 显式 truncated 标注。只经主入口导出(同上,不新增子路径)。
export * from './error-serialize.js'
// 桌面端偏好跨设备漫游的形状唯一真相源(2026-09-28 立):服务端只搬运、不解释语义,
// 所以校验与载荷契约都住在这一侧,端内不得再抄第二份字段清单。
// 只经主入口导出(同上,不新增子路径)。
export * from './desktop-prefs.js'
// D153(2026-09-29 立):per-user 常连广播事件的封闭判别联合 —— 三个消费面(web/app/miniapp)
// 与 apps/api 生产侧共用这一份描述,不得在端内另抄事件名或字段清单
export * from './user-broadcast.js'
// G-815963(2026-10-01):未知枚举值兜底的唯一出口 —— 兜底档必须显式声明为
// 终态/只读/禁用那一档,禁止 as 直转与"兜到初始态";机制与纪律见 enum-coerce.ts 头注。
export * from './enum-coerce.js'
// 上下文占用归因的分段词表键(2026-10-17 立):web / 小程序 / RN 三端此前各抄一份
// 逐字节相同的 7 档联合类型,收成单源;各端 i18n 命名空间前缀不同属端侧事实,不入本类型。
// 只经主入口导出(不新增子路径,同 tool-contract / egress-facts 的口径)。
export * from './context-usage.js'
// 错题本列表行(web ↔ 小程序同一张表的同一份行形状,2026-10-18 收成单源)。
// 只经主入口导出(不新增子路径,同 context-usage 的口径)。
export * from './exam.js'
// web/RN 两端搜索历史 hook 的返回类型单源(2026-10-17 立;改前两声明体 sha256 同值,运行时实现仍留端内)。
// 只经主入口导出(同 tool-contract / egress-facts 的口径,不新增子路径)。
export * from './search-history.js'
// D43 会话内快捷笔记(D43/G-51 第②格,2026-10-18):形状唯一真相源在此,api/web/extension/RN 同读。
export * from './voice-note.js'
// AI 世界分类条目(web ↔ RN 同一份 6 字段形状,2026-10-19 收成单源;改前两声明体 sha256 同值 6931ea11…)。
// 只经主入口导出(不新增子路径,同 exam / search-history 的口径)。
export * from './ai-world.js'
// 文生图生成响应(web ↔ RN 同一份形状,2026-10-22 收成单源;改前两声明体逐字相同)。
// 只经主入口导出(同 exam / search-history 的口径,不新增子路径)。
export * from './image-gen.js'
// 票71(V2 #23,2026-10-08 契约先行):chat 多端/多标签实时同步的「同一消息 patch 幂等」判据内核。
// SSE 单播流与 WS 房间广播按 at-least-once 各投一份,去重裁定必须只有一份,端侧不得另写;
// 契约正本 docs/chat-sync-contract.md(裁定表与内核逐字同源,改判据必须两边一起改)。
// 与 tool-contract / exam 那族不同,这里**同时**开了子路径 @ihui/types/chat-sync-contract
// (package.json exports 已登记):内核带运行期判据函数,接线票按子路径直取,不经主入口整桶。
// ⚠️ config/architecture-policy.yaml 的 packages/types.public_entrypoints 尚未登记这条子路径
//    (守门 103 D3 按那张表判深导入)——该表不在本切片允许清单内,须由其持有者随首个消费方补齐。
export * from './chat-sync-contract.js'
export * from './tool-gen.js'
// 跨端补屏批(2026-10-28):web→RN 功能缺口那 11 屏的受控 props / 条目形状。
// 形状唯一真相源在此,共享屏(packages/app)、RN 宿主、小程序镜像三处同读;
// 只经主入口导出(同 exam / search-history 的口径,不新增子路径)。
export * from './ai-workspace.js'
export * from './edu-grade-trend.js'
export * from './edu-teacher-study-plan.js'
export * from './knowledge-base-reading.js'
export * from './knowledge-base-list.js'
export * from './learn-homework.js'
export * from './lecturer.js'
// 工程化落地 §0.11(2026-10-31):Agent 失败的「结局二分 + 停摆位置」状态词表(§30 一等契约)。
// 只经主入口导出;Python 侧镜像 apps/ai-service/app/core/agent_failure_vocabulary.py 逐字等值。
export * from './agent-failure-vocabulary.js'
export * from './news.js'
export * from './news-category.js'
export * from './skills-market.js'
// 监控告警两条封闭词表的唯一份(status/severity)—— 库侧默认值与各端读侧兜底都从这里取,
// 不得再写第二份合法值列表(立因与三套并存词表现读见该文件头注)。
export * from './monitor-vocabulary.js'
// 端内共享类型单一真相源:小程序 pkg-share 的分类筛选项契约(守门 219 指名的落点)
export type { CategoryItem } from './app-learning.js'
// AI 接力跨端契约(2026-12-06,O45):空态/错误态「交给 AI / 诊断 / 一键修复计划」三件套的类型与执行器
export * from './ai-assist.js'
// 财务、税务、人事业务枚举唯一词表(科目类别/申报周期/税种/导入与合同类型/自动化目标)
export * from './finance-hr.js'
// 账号池/签到助手/服务商平台编码唯一词表
export * from './relay-providers.js'
export * from './edu-team-live.js'
// 反馈工单/商业化询价/资源库/积分任务跨端词表唯一出口
export * from './form-vocabularies.js'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
