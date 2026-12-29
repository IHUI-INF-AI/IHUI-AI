// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// D141 控制帧三帧的客户端出口(2026-10-28 立):reload_plugins / refresh_memory /
// mcp_clear_auth。第四帧 resume_goal 的出口在 client.ts(与 postSessionGoal 同族)。
// 2026-11-13:AI 主动提问的上行答复传输封装(端点在 ai-service,不走 fetchApi 的 api 基址)。
// 三端(web / extension / cli)共用这一份,避免各自拼 URL 与认证头。
export {
  postQuestionResponse as postQuestionAnswerResponse,
  questionResponseUrl,
  questionAnswerBody,
  type QuestionAnswerRequest,
  type PostQuestionResponseResult,
} from './question-response-transport.js'
export * from './endpoints/control-frames.js'
// L14:ACP 方法表/错误码三端出口(单一真相源在 @ihui/types)
export * from './agent-protocol.js'
// 客户端签名注入点(三端唯一落点):setClientSignatureProvider / resolveClientSignature /
// applyClientSignature。算法本体在 @ihui/shared 的 utils/client-sign,本包只做 header 注入。
// 后缀必须是 .js:本包纯 ESM(见 client.ts 同处注释),无后缀在 dist 里会被 Node ESM 判找不到模块。
export * from './client-sign.js'
export * from './endpoints/ai-world.js'
// 无限画布持久化端点(2026-12-16): Web 与 RN 共用
export * from './endpoints/agent-canvas.js'
// 远程设备与远程电源端点（RP-64）：Web / RN / 小程序共用
export * from './endpoints/remote-power.js'
export * from './endpoints/edu-ai.js'
export * from './endpoints/student.js'
export * from './endpoints/pdf-service.js'
export * from './endpoints/invitations.js'
export * from './endpoints/circles-post.js'
export * from './endpoints/news-category.js'
export * from './endpoints/news.js'
export * from './endpoints/news-feeds.js'
export * from './endpoints/news-engine.js'
export * from './endpoints/news-leaderboard.js'
export * from './endpoints/news-search.js'
export * from './endpoints/news-alerts.js'
export * from './endpoints/news-topics.js'
export * from './endpoints/search-history.js'
export * from './endpoints/super-agent.js'
// 个人中枢端点(2026-11-30 立,批次 1c):收件箱读/同步 + 统一入口
export * from './endpoints/hub.js'
export * from './endpoints/sign-ups.js'
export * from './agent-registry.js'

export {
  fetchApi,
  apiOrThrow,
  fetchAiServiceJson,
  fetchRaw,
  fetchText,
  setTokenProvider,
  setDeviceFingerprintProvider,
  getDeviceFingerprintProvider,
  setBaseUrl,
  getBaseUrl,
  // 2026-10-12:ai-service 专用基址注入(根治桌面端 dev 签到页 404,见 client.ts 注释)
  setAiServiceBase,
  setUserAgent,
  getUserAgent,
  setStreamBaseUrl,
  getStreamBaseUrl,
  getToken,
  streamChat,
  parseStreamLine,
  parseStreamLineReasoning,
  parseFallbackEvent,
  extractAgentId,
  extractOpenTiming,
  getSSEErrorInfo,
  formatSSEError,
  // 厂商账号额度耗尽稳定码 + 同族等效替换 reason(2026-09-22 批次 60 前端配套)
  PROVIDER_QUOTA_EXHAUSTED,
  FALLBACK_REASON_QUOTA_EQUIVALENT,
  mergeAbortSignals,
  postToolResult,
  // D77(2026-09-25 立):对话流业务表单的上行出口 —— 与 postToolResult 同一条 ai-service 会话通道
  postFormResponse,
  buildFormResponseEvent,
  // 2026-08-14 补充 re-export:401 自动续期全局单例,web useAuthBootstrap 复用
  // (并行改动 use-auth-bootstrap.ts 依赖它;client.ts 已实现,入口遗漏导致编译失败)
  refreshAccessTokenOnce,
  // 2026-10-09 分型(根治「自动登录总被清掉」):端内 refresh 实现对网络/5xx 性质失败
  // 抛 TransientRefreshError,fetchApi 的 401 出口据 wasLastRefreshTransient 跳过
  // notifyUnauthorized —— 显式命名清单,漏导出端内拿到 undefined(守门 149 同一型)。
  TransientRefreshError,
  RefreshRateLimitedError,
  wasLastRefreshTransient,
  isAbortError,
  // 2026-09-25 补能力:401 处理器注册口 —— 端内改走本包端点函数后仍能拿到"弹登录框"反馈
  setUnauthorizedHandler,
  getUnauthorizedHandler,
  // 2026-09-26 补:`postToolApprovalResponse` 在 client.ts 已实现、端内已在调用,但入口漏 re-export。
  // 与上面 2026-08-14 那条同一型 —— 差别是这次**没有编译期红点**:`apps/web/next.config.ts` 的
  // `typescript.ignoreBuildErrors: true` 让 TS2724 不进构建,而打包器按 `exports → dist/index.js` 解析,
  // 那里确实没有这个符号 ⇒ 运行时拿到 `undefined`,`tool-approval-dialog.tsx:93` 一点"批准"就抛。
  postToolApprovalResponse,
  // D151(2026-09-29 立):交互式命令的键入上行出口。必须在此 re-export —— 本包入口是
  // **显式命名清单**,漏一条端内拿到 undefined;而 `apps/web/next.config.ts` 设了
  // `typescript.ignoreBuildErrors: true`,TS2724 被吞、构建照过,只有点到那个按钮的人知道
  // (守门 149 记过的同一型)。
  postTerminalInput,
  // D152(2026-09-29 立):会话目标的服务端主副本上行出口。同批必须在此 re-export ——
  // 本包入口是**显式命名清单**,漏一条端内拿到 undefined(守门 149 记过的同一型)。
  postSessionGoal,
  // 控制帧 `resume_goal`(2026-10-28 立):会话目标的「恢复」帧入口。显式命名清单纪律同
  // postSessionGoal —— 漏一条端内 import 得 undefined,而 web 构建 ignoreBuildErrors 吞掉
  // TS2305,只有点到「恢复」按钮的人知道。
  resumeSessionGoal,
  // 目标生命周期控制(暂停/恢复/延后续跑/配额耗尽):打评估账本控制端点。
  controlGoalState,
  // 票77(2026-10-18 立):My Quests 跨会话目标聚合下行出口。同上,入口是显式命名清单,
  // 漏一条端内 import 得 undefined;web 构建 ignoreBuildErrors 吞掉 TS2305,只 typecheck 可见。
  listMyGoals,
  // 2026-12-04:URL 归一的公开出口。RN/小程序的流式通道用 XHR / Taro.request 自己发请求
  // (fetch 读不了增量),必须复用同一套 base 拼接,否则相对路径在原生端没有 origin 会直接失败。
  normalizeUrlPublic,
  // 2026-12-22:付费通道运行时同意解析器注册口（Web/RN 弹窗统一由各端注册）。
  setPaidChannelConsentResolver,
} from './client.js'
export type {
  TokenProvider,
  UnauthorizedContext,
  UnauthorizedHandler,
  DeviceFingerprintProvider,
  StreamChatOptions,
  // D09(2026-10-24 立):专家包自动路由档位 —— 设置项与发送链共用一份值域,
  // 与 StreamChatOptions 同批入入口(漏列则端内 import 得 undefined/TS2305)。
  ExpertAutoRouteMode,
  SSEErrorInfo,
  SSEErrorSeverity,
  FormattedSSEError,
  FetchApiOptions,
  ToolCallEvent,
  ToolDeltaEvent,
  ToolSummaryEvent,
  FallbackEvent,
  ToolDelegateEvent,
  // 2026-09-26 补:与上面 D106 那条同一型 —— 类型在 client.ts 已 export,入口漏列 ⇒ 端内
  // `use-chat/send-message.ts:25` 的 import 在 typecheck 里红,而 web 构建因 ignoreBuildErrors 不拦,
  // 所以这格只在 `pnpm --filter @ihui/web typecheck` 上看得见(它不在提交链上)。
  ToolApprovalEvent,
  SubagentSpawnEvent,
  SubagentEndEvent,
  SubagentProgressEvent,
  CitationsEvent,
  TerminalDeltaEvent,
  // D151(2026-09-29):命令在等键盘输入的一帧 —— 与 postTerminalInput 同批入入口,
  // 否则端内要写 onTerminalInteraction 回调就点不到参数类型(§3 类型零技术债禁止自抄或 any)。
  TerminalInteractionEvent,
  // D152(2026-09-29 立):会话目标状态帧的类型 —— 与 postSessionGoal 同批入入口,否则
  // 端内要写 onGoalUpdate 回调就点不到参数类型(§3 类型零技术债禁止自抄或 any)。
  GoalUpdateEvent,
  // P1 #27(2026-11-13):done 帧携带的记忆更新载荷类型 —— 与 onMemoryUpdates 同批入入口,
  // 否则端内要写该回调就点不到参数类型(§3 类型零技术债禁止自抄或 any)。
  MemoryUpdatesEvent,
  // hook 失败帧载荷类型(与 onHookFailure 回调同批入入口;client.ts L3188 定义,
  // 三端消费同一份 —— 小程序 api 层与 web/RN 的 hook-failures 链此前只被端内 import 点到,
  // barrel 缺席 ⇒ miniapp tsc TS2305,§3 类型零技术债禁止端内重定义)。
  HookFailureEvent,
  // 控制帧 `resume_goal`(2026-10-28 立):恢复帧的回执类型 —— 与 resumeSessionGoal 同批
  // 入入口,否则端内要写 onResume 回调就点不到参数类型(§3 类型零技术债禁止自抄或 any)。
  SessionGoalResumeResult,
  GoalResumeReason,
  // 生命周期控制入口的封闭动作集与回执 —— 与 controlGoalState 同批入入口。
  GoalControlAction,
  GoalControlResult,
  // 票77(2026-10-18):跨会话目标聚合行类型 —— 与 listMyGoals 同批入入口。
  MyGoalRow,
  MyGoalAssessment,
  UsageEvent,
  // Budget 用量分档提醒事件(2026-09-19 立,网关发,前端 onBudget toast 提示用量进度)
  BudgetEvent,
  // G-815976(2026-10-04 收口入契约):流式中断标记事件(llm_gateway astream 异常中断帧)
  PartialDoneEvent,
  // D115(2026-10-23,G-229):review 模式结构化 finding 帧 —— 入口是显式命名清单,
  // 漏列则端内拿到 undefined(同 D106/D130 那一型);severity 闭合域一并递出。
  ReviewFindingEvent,
  ReviewFindingSeverity,
  // G-425(2026-10-07 立,默认档"只提示"):done 帧的 finish/stop reason 透传事件
  FinishReasonEvent,
  // G-998168 票5(2026-10-05 立):首帧耗时分段归因 —— 挂在首帧数据载荷的顶层可选字段
  // openTiming 上随流回传,**回传不落库(机主拍板⑥)**;端内经 extractOpenTiming 提取。
  StreamOpenTiming,
  // D155(2026-09-29 立):下行告警三档事件类型(契约见 shared contract.ts SSE_ALERT_EVENTS 段)。
  // 显式命名清单纪律同 D130:漏一条端内拿到 undefined,回调入参类型点不到。
  AlertSeverity,
  ConfigWarningEvent,
  DeprecationNoticeEvent,
  GuardianWarningEvent,
  // D106(2026-09-22 立):这三帧的类型此前漏 re-export —— 端内要写 onSteer/onInjectionApplied/
  // onRetryScheduled 回调就点不到参数类型,只能自己重抄一份或用 any(§3 类型零技术债禁止)。
  SteerEvent,
  InjectionAppliedEvent,
  RetryScheduledEvent,
  // 差距①(2026-10-30 立):发送受理回执(admission 帧)的收据类型与 disposition 封闭集。
  // 显式命名清单纪律同上 D106:onSendAdmissionReceipt 回调的入参类型必须能从入口点到。
  // 形状真相源在 @ihui/shared/chat/send-admission,本包为零运行时依赖做同形镜像
  // (client.ts 镜像处注明),漂移由 stream-chat-admission 测试与 shared 对账拦截。
  SendAdmissionReceipt,
  AdmissionDisposition,
  // D130(2026-09-30 立,F1 补刀 2026-09-29):推理强度档位被后端钉回时的回落通知类型。
  // 本包入口是**显式命名清单**,漏一条端内拿到 undefined —— 而 `apps/web/next.config.ts` 的
  // `typescript.ignoreBuildErrors: true` 吞掉 TS2724、打包器按 `exports → dist/index.js` 解析,
  // 构建与其余对账一路绿(守门 149 与上面 D106/postToolApprovalResponse 同一型)。
  // 车证:apps/web/src/components/chat/__tests__/reasoning-effort-axis-mount.test.tsx D130⑥。
  // `onReasoningEffortNotice` 不单独递出 —— 它是上面 StreamChatOptions 的**字段**(回调入参
  // 即本类型),递出这两个名字就等于递出了那条回调的两端类型。
  ReasoningEffortNotice,
  // D159(2026-09-30 立):审批帧的执行环境/网络目标形态。与上面 D106/D130 同一型 ——
  // 入口是显式命名清单,漏列则端内只能自抄或 any;而 @ihui/shared 的
  // sse/agent-events.ts 要 import 这两个名字(它复用本包的投影判据,不重列内层形状),
  // 漏一条是**跨包**的悬空具名导入(守门 98 在 HEAD 面直接红)。
  ToolApprovalExecEnvironment,
  ToolApprovalNetworkTarget,
  // 批次 2(2026-11-06):结构化审批决策信息的类型与封闭集(与 D159 同一显式命名清单纪律)。
  ToolApprovalReasonCode,
  ToolApprovalOperationScope,
  PaidChannelConsentContext,
  PaidChannelConsentResolver,
} from './client.js'
export {
  TOOL_APPROVAL_REASON_CODES,
  TOOL_APPROVAL_OPERATION_SCOPES,
  projectToolApprovalDecisionInfo,
  projectToolApprovalEnvFacts,
  projectToolApprovalExpiredFact,
} from './client.js'
// AI 对话可视化 Phase 4a 事件类型 re-export(2026-08-01,消息级 plan/terminal inline 展示)
export type { PlanUpdateEvent, TerminalStartEvent, TerminalEndEvent } from '@ihui/types'
export { ApiError, isNotFound, isErrorCode } from './api-error.js'
export { setTransport, getTransport } from './transport.js'
export type { Transport, TransportResponse, TransportInit } from './transport.js'
// D138(承 V4 #96):流式(SSE)传输注入口 + 可复用续传流 runner。
// 小程序端经 setStreamTransport 注入 Taro.request enableChunked 适配器,
// 并经 runResumableSSEStream 消费共享的重连/退避/读超时/断点续传实现
// (端内不再自写第二份,见 apps/miniapp-taro/src/lib/sse.ts 薄壳)。
export {
  setStreamTransport,
  getStreamTransport,
  createFetchStreamTransport,
} from './stream-transport.js'
export type {
  StreamTransport,
  StreamTransportInit,
  StreamTransportResponse,
  StreamBodyReader,
} from './stream-transport.js'
export { runResumableSSEStream, appendResumeEventIdHeader } from './client.js'
export type { ResumableSSEStreamOptions } from './client.js'
// b76-15(2026-10-29 立):seq 维帧水位生产点 —— 从网关 `id: <seq>` 行派生的连续性
// 判据(载荷级四字段生产端至今不下发,那条腿在真机上恒 undetermined)。
export {
  carriesPayloadWatermark,
  createFrameSeqTracker,
  type FrameSeqVerdict,
  type FrameSeqTracker,
  type FrameWatermarkFacts,
} from './frame-watermark-producer.js'

// 模型上下文容量映射(跨端共享:web/desktop/extension/mobile-rn/miniapp-taro)
export {
  DEFAULT_CONTEXT_CAPACITY,
  PLACEHOLDER_CONTEXT_LENGTH,
  getExactModelContextCapacity,
  getModelContextCapacity,
  isPlaceholderContextLength,
  normalizeContextLength,
  formatTokenCount,
} from './model-context-capacity.js'

export { CircuitBreaker, CircuitOpenError, serverPreset, clientPreset } from './circuit-breaker.js'
export type { CircuitState, CircuitBreakerOptions, CircuitBreakerStats } from './circuit-breaker.js'

// 流式感知 JSON 修复（2026-11-05 立,对标 Qoder/Trae 的 jsonrepair 依赖并超越其「只能吃完整串」的流式轴）
export { repairJson, StreamingJsonRepair, createStreamingJsonRepair } from './json-repair.js'
export type { RepairResult, StreamingRepairSnapshot } from './json-repair.js'
// 工具调用入参解析（2026-11-05 立）:归一化任意上游 args 形态 + 增量 function.arguments 流式解析
export {
  normalizeToolCallArgs,
  ToolCallArgsStreamer,
  createToolCallArgsStreamer,
} from './tool-call-args.js'
export type { ToolCallArgsState } from './tool-call-args.js'
// OpenAI 兼容流式工具调用解析（2026-11-05 立,逆向-复现-超越:按 call index 增量累积 function.arguments,
// 每片即出 partial/complete 态,残缺片经 json-repair 修复后解析,卡片不因截断崩）
export {
  parseOpenAiStreamLine,
  OpenAiToolCallAccumulator,
  createOpenAiToolCallAccumulator,
  parseToolCallArgsDeltaFrame,
  TOOL_CALL_ARGS_DELTA_EVENT,
} from './openai-tool-stream.js'
export type {
  OpenAiToolCallFragment,
  OpenAiToolCallDelta,
  OpenAiStreamFrame,
} from './openai-tool-stream.js'

export { eduApi, buildQs } from './utils.js'
export type { PageData, PageQuery } from './utils.js'

// WebSocket 跨端客户端(框架无关,各端写薄包装层)
export {
  WebSocketClient,
  createNotificationClient,
  buildNotificationWsUrl,
  fetchWsTicket,
  isWSNotification,
} from './ws-client.js'
export type { WebSocketClientOptions, WebSocketClientHandlers, WebSocketLike } from './ws-client.js'

// D153(2026-09-29 立)per-user 广播订阅出口 —— 设备级单例 + 引用计数,消费端一律走这里,
// 端内不得自己 new WebSocket 再解析一遍帧形态(第二份真相;事件联合在 @ihui/types)
export {
  subscribeUserBroadcast,
  // 票71(V2 #23)第二切片:按会话房间订阅 chat 同步帧的唯一辅助出口
  // (房间过滤 + 只挂 message:created/patched 两个事件)
  subscribeChatSync,
  feedUserBroadcastFrame,
  buildBroadcastWsUrl,
  refreshUserBroadcastConnection,
  getUserBroadcastHubStats,
  resetUserBroadcastHub,
  createUserBroadcastClient,
  USER_BROADCAST_SUBSCRIBABLE_EVENTS,
} from './broadcast-client.js'
export type {
  UserBroadcastConfig,
  UserBroadcastHandlers,
  UserBroadcastSubscription,
  UserBroadcastTransport,
  UserBroadcastConnectionState,
  UserBroadcastConnection,
} from './broadcast-client.js'

// D116 原始 SSE 全帧采集器(默认关闭;展示端 web stream-inspector 挂工具托盘)
export {
  setStreamFrameCapture,
  isStreamFrameCaptureOn,
  recordStreamFrame,
  getStreamFrames,
  countStreamFrames,
  clearStreamFrames,
  exportStreamFramesJsonl,
} from './stream-frame-log.js'
export type { RawStreamFrame } from './stream-frame-log.js'

// 通知类型 re-export(各端统一从 @ihui/api-client 导入,无需单独依赖 @ihui/types)
export type {
  WSNotification,
  AIResponseNotification,
  NotificationItem,
  MessageItem,
  UnreadCount,
  CustomerServiceSession,
  CustomerServiceMessage,
} from '@ihui/types'
// 2026-09-26 收口可发布性:此处原有对 @ihui/types 的**具名值**再导出(isAIResponse),
// 它是本包对外唯一一条运行时跨包再导出 ⇒ 只要它在,dependencies 就摘不掉 workspace 协议
// (发出去即 ERR_MODULE_NOT_FOUND)。实测该 pass-through 全仓零消费者:apps/web 用 isAIResponse
// 走 @/hooks/use-websocket,那里直接从 @ihui/types re-export;函数本体仍在 @ihui/types 单点存活
// ⇒ 删掉的是一条无人走的便利出口,不是功能(§7 三问过)。恢复它的前置是 @ihui/types 自身可发布
// (现测 6 条 blocker:exports 指 src / 缺 LICENSE 与 NOTICE / dist 含无扩展名相对 import 等),另计一票。

export * from './endpoints/admin.js'
export * from './endpoints/admin-auth.js'
export * from './endpoints/admin-content.js'
export * from './endpoints/admin-member.js'
export * from './endpoints/admin-monitor.js'
export * from './endpoints/admin-deploy.js'
export * from './endpoints/admin-system.js'
// P1-2.2a: SaaS 部署层管理后台 API 端点
export * from './endpoints/admin-tenants.js'
export * from './endpoints/agent.js'
export * from './endpoints/agent-runtime.js'
export * from './endpoints/agent-chat-stream.js'
// Agent 会话 Token 用量(2026-09-07 工作线 A)
export * from './endpoints/agent-usage.js'
// AI 模型定价查询(W4 成本真网计价,2026-09-12)
export * from './endpoints/ai-pricing.js'
// 用户侧 LLM 供应商/模型/分组管理(V2 端点,2026-12-15 补):web 的
// settings/llm/helpers-v2.ts 已改为 `export * from '@ihui/api-client'` 的再导出,
// 但公开面漏了这一份 —— QuickKeyDialog 取 createModelV2/CREATE 常量全落空,
// dev 直接 Build Error("Export createModelV2 doesn't exist in target module")。
// v2 用户 LLM 设置(1:N provider-model + group 模型)。逐名再导出而非 export * ——
// llm-settings 与 llm 都声明了 UserLlmProvider / UserLlmModel,星号会撞名。
export {
  autoConfigureProviderV2,
  createGroupV2,
  createModelV2,
  createProviderV2,
  deleteGroupV2,
  deleteModelV2,
  deleteProviderV2,
  EMPTY_MODEL_FORM,
  EMPTY_PROVIDER_FORM,
  fetchGroupsV2,
  fetchModelsV2,
  fetchProviderBalanceV2,
  fetchProviderV2,
  fetchProvidersV2,
  fetchTemplatesV2,
  fetchUpstreamModelsV2,
  modelToForm,
  providerToForm,
  testModelV2,
  testProviderV2,
  toggleProviderV2,
  updateGroupV2,
  updateModelV2,
  updateProviderV2,
} from './endpoints/llm-settings.js'
// 实时汇率(2026-11-14 立):USD/CNY/USDT 展示换算
export * from './endpoints/exchange-rate.js'
// Deep Research 深度研究(2026-09-07 工作线 B)
export * from './endpoints/research.js'
// 签到助手(2026-10-03 立,ai-service /api/checkin)
export * from './endpoints/checkin.js'
export * from './endpoints/ai.js'
export * from './endpoints/ai-media.js'
export * from './endpoints/auth.js'
export * from './endpoints/banner.js'
export * from './endpoints/business.js'
export * from './endpoints/chat.js'
// D179:会话 Issue 绑定流出口(searchIssues / bindIssue / unbindIssue)
export * from './endpoints/issue-binding.js'
// D125:多用户协作会话(邀请/评论)REST 消费面
export * from './endpoints/chat-collab.js'
export * from './endpoints/community.js'
// 连接器端点(2026-09-02 立,P2-2 语雀/飞书/企微/钉钉文档接入)
export * from './endpoints/connectors.js'
export * from './endpoints/course.js'
export * from './endpoints/crew.js'
export * from './endpoints/developer.js'
// 浏览器降级端点(2026-07-22 立,P1 WorkPanel iframe 降级)
export * from './endpoints/browser.js'
// Browser Hub CDP 端点(2026-07-31 立,P0 WorkPanel CDP 完整 Chrome 升级)
export * from './endpoints/browser-hub.js'
export {
  type CommissionOverview,
  type InviteInfo,
  type InvitedUser,
  type CommissionRecord,
  type CommissionWithdrawRecord,
  type CommissionRanking,
  type DayMonthSummary,
  getOverview,
  getInviteInfo,
  getInvitedUsers,
  getCommissionList,
  type DistributionOrderRecord,
  getDistributionOrders,
  getWithdrawList,
  requestWithdraw,
  getDayMonthSummary,
  type CommissionRatesResult,
  getCommissionRates,
  // 分销团队(2026-08-21 建,TeamScreen/TeamDetailScreen 真实链路)
  type TeamStats,
  type TeamMemberItem,
  type TeamMemberDetail,
  getTeamStats,
  getTeamMembers,
  getTeamMemberDetail,
  // 分销层级树(web distribution/team/[id] 对齐)
  type DistributionTreeNode,
  type DistributionTreeData,
  getDistributionTree,
} from './endpoints/distribution.js'
// 下载量统计 API(2026-08-06 立,sidebar + 详情页下载按钮点击上报)
export * from './endpoints/downloads.js'
// 设备推送令牌 API(2026-09-06 立,mobile-cap 推送链路,跨端共享)
export * from './endpoints/devices.js'
// G4 组合定价规则 API(2026-10-30 立,用户面价格公示 + 管理面 CRUD)
export * from './endpoints/pricing-rules.js'
// 挣钱中心仪表盘 API(2026-07-31 立,P0 挣钱核心,跨端共享)
export * from './endpoints/earnings.js'
export * from './endpoints/edu.js'
export * from './endpoints/exam.js'
export * from './endpoints/algorithm-record.js'
// 文件上传端点(2026-07-28 立,mobile-rn AigcPublishScreen 接入真实文件选择+上传)
export * from './endpoints/files.js'
// 商品端点(2026-09-04 立,GET /goods/select 购物车分页,mobile-rn CartScreen 跨端共享)
export * from './endpoints/goods.js'
export * from './endpoints/learn.js'
export * from './endpoints/live.js'
export * from './endpoints/llm.js'
// IDE LSP 四核心端点(2026-09-10 补转出:CodeEditor 直连 LSP,入口遗漏导致构建失败)
export * from './endpoints/lsp.js'
export * from './endpoints/knowledge-rag.js'
export * from './endpoints/member.js'
export * from './endpoints/memory.js'
// 长期记忆端点(2026-12-02):自动抽取的落库面此前只有 web 有客户端,三端共用从这里起
export * from './endpoints/longterm-memory.js'
// 实时语音流式会话客户端(2026-12-01):对应主 API /ws/voice/stream(音频帧上行/分句 TTS 逐段下发)
export * from './endpoints/voice-stream.js'
// MCP 商店端点(2026-09-01 立,directory/register/external-servers)
export * from './endpoints/mcp.js'
// Artifact 预览端点(2026-09-01 立,对话生成图表 iframe 渲染)
export * from './endpoints/artifacts.js'
// Agent Plan Mode 端点(2026-09-02 立,计划模式确认 UI 后端契约)
export * from './endpoints/agent-plan.js'
// Best-of-N 同任务多副本自动择优端点(2026-09-07 立)
export * from './endpoints/best-of-n.js'
// 2026-12-05:通知中心消息列表已改名 getNotificationMessages。原先与 chat 的
// getMessages 同名,`export *` 与下面的显式导出形成歧义,Web 打包器曾把聊天页
// 的会话消息读取绑到通知接口,发出 `/api/messages?0=...` 并 500。
export * from './endpoints/notification.js'
export * from './endpoints/office.js'
export * from './endpoints/openai-compatible.js'
export * from './endpoints/order.js'
export * from './endpoints/payment.js'
// 插件市场 API(2026-07-22 立,跨端共享)
export * from './endpoints/plugin.js'
export * from './endpoints/resource.js'
export * from './endpoints/share.js'
export * from './endpoints/social.js'
// 健康检查 + GDPR 数据权利端点(2026-11-05 立,门 300 存量 A 类:web/RN 同语义直拼收口)
export * from './endpoints/health.js'
// AI 健康板块(2026-12-20):健康档案、指标记录、设备批量同步与结构健康问答
export * from './endpoints/health-hub.js'
export * from './endpoints/hr.js'
export * from './endpoints/gdpr.js'
// MFA / 安全治理 / Prompt 注册表 / Agent 控制桥端点(2026-11-05 立,门 300 存量 A 类)
export * from './endpoints/mfa.js'
export * from './endpoints/security.js'
export * from './endpoints/prompts.js'
export * from './endpoints/agent-control.js'
// 收货地址 + 帮助中心端点(2026-11-05 立,门 300 存量 A 类:web/RN/小程序端内直拼收口)
export * from './endpoints/address.js'
export * from './endpoints/help.js'
export * from './endpoints/srs.js'
export * from './endpoints/study.js'
export * from './endpoints/subscription.js'
export * from './endpoints/system.js'
// 公开状态页端点(2026-10-21 立,守门 check-direct-backend-calls 新增违规收口)
export * from './endpoints/status.js'
// 工作流域端点(2026-10-26 Wave1 补屏立,workflows 域 web→RN 对齐)
export * from './endpoints/workflows.js'
export * from './endpoints/voice-stt.js'
export * from './endpoints/teacher.js'
export * from './endpoints/token.js'
export * from './endpoints/user.js'
export * from './endpoints/vip.js'
// 签到历史端点(2026-11-02 立,web /points/sign-in 历史表跨端共享)
export * from './endpoints/sign-in.js'
export * from './endpoints/wallet.js'
export * from './endpoints/workspace.js'
// 外部会话导入端点(2026-09-20 立,D28,web /settings/import 页跨端共享)
export * from './endpoints/conversation-import.js'
// 能力应用端点(2026-11-14 补 re-export:端内已按 @ihui/api-client 消费
// list/get/save/delete/invokeCapabilityApp,入口漏列 ⇒ TS2305 整片红)
export * from './endpoints/capability-app.js'
// SAG2 词法多跳检索(2026-11-13 立,web /sag2 工作台跨端共享:web/RN/miniapp-taro 三端消费)
export * from './endpoints/sag2-lexical.js'

// 架构迁移审计 P2 v2 补开发:5 个新端点共享封装(private-letters / wrong-questions / mail / auth-codes / exam-marking)
export * from './endpoints/auth-codes.js'
export * from './endpoints/chat-skills.js'
// AI Skills TOP 19 个 skill 端点(2026-07-23 新增,跨端共享)
export * from './endpoints/skills-market.js'
export * from './endpoints/ai-skills.js'
export * from './endpoints/mail.js'
export * from './endpoints/private-letters.js'
export * from './endpoints/wrong-questions.js'
// Explicit re-exports to resolve naming conflicts between modules.
// 同名函数签名/用途不同,显式指定主来源以消除 export * 歧义(TS2308)。
// 仍可通过子路径 @ihui/api-client/endpoints/<name> 访问任一模块的同名导出。
export { getRanking } from './endpoints/business.js'
export { getMessages, sendMessage } from './endpoints/chat.js'
export { getCategories } from './endpoints/system.js'
export { getUserStatistics } from './endpoints/user.js'
export { getAuthRole, updateAuthRole } from './endpoints/admin-system.js'
export { getToolGenMeta, postToolGen } from './endpoints/admin-tool-gen.js'
export type {
  GenType,
  GenField,
  GenInput,
  GenResult,
  GenTypeMeta,
  GenMetaResponse,
} from './endpoints/admin-tool-gen.js'

// 旧架构 edu-web 公开 API 端点(2026-07-22 立)
// 覆盖 audit 清单中 carousels/agreements/announcements/points/search 公开端点
// 旧函数名通过 apps/web/src/lib/legacy-edu-api.ts 桥接
export * from './endpoints/legacy-public.js'

// 多平台一键发布(账号 + 任务 + 扫码登录,2026-07-30 新增)
export * from './endpoints/publish.js'
// 账号保活中心(2026-10-26):三条保活线的统一状态面,账号页只读本组。
export * from './endpoints/keepalive.js'

// Agent 平台 API 端点(2026-07-27 立,PAT 直连 Agent 官方 API,跨端共享)
export * from './endpoints/agent-platform.js'

// IM 渠道管理 API 端点(2026-07-31 立,P0 admin/im-channels 16 平台管理配套)
export * from './endpoints/im-channel.js'
// 微信智联 API 端点(2026-11-23 立,admin/wechat-hub 管理台配套)
export * from './endpoints/wechat-hub.js'

// 子智能体(Subagent)派单 + Swarm 拓扑端点(2026-08-26 立,移动端原生化配套)
export * from './endpoints/subagents.js'

// 自媒体助手(技能列表/调用 + 记录,2026-09-05 新增,M3 web→mobile 对齐)
export * from './endpoints/self-media.js'

// 规范(Spec)生成器模板端点(2026-09-05 新增,M3 web→mobile 对齐)
export * from './endpoints/spec.js'

// 上下文引擎只读端点(压缩统计 + 提及检索,2026-09-05 新增,M3 web→mobile 对齐)
export * from './endpoints/context-mentions.js'

// Repo Wiki 端点(代码仓库→知识库文档,2026-09-07 新增)
export * from './endpoints/repo-wiki.js'
// Knowledge Card 端点(仓库级任务经验卡,2026-09-10 新增,2-1 项目知识引擎)
export * from './endpoints/knowledge-card.js'
export * from './endpoints/team-memory.js'
// D29 团队级知识引擎端点(G-35,2026-09-26 立,空间/成员/条目/审计 12 条路径)
export * from './endpoints/team-knowledge.js'

// 用户侧 Agent 定时自动化端点(2026-09-07 新增)
export * from './endpoints/automations.js'
export * from './endpoints/patrol.js'

// GitHub App 管理端点(2026-09-26 立,D15④:admin 安装台账 + 配置状态)
export * from './endpoints/admin-github-app.js'
// D43 语音笔记端点(2026-10-18,第②格):各端不得再在端内裸 fetch /api/voice-notes。
export * from './endpoints/voice-note.js'
export * from './endpoints/visit-tracking.js'
export * from './endpoints/analytics.js'

// D77(2026-09-25 立):FormRequestEvent 对话流业务表单请求帧 —— 入口漏列则
// @ihui/shared 的 sse-parse.ts 具名 import 悬空(守门 98)。独立行落地:本导出
// 已三次被并行合并流用旧基线整文件重写冲掉(7f473aff/caaf2e5fc23 均曾落地),
// 末尾独立行避开显式命名清单,防与他席补条目时双写 TS2300。
// 2026-10-19 第④次:两个并发会话**各自**新加了一行同名导出(a6702a66d89 / b8f1d47e1be),
// 两者都合进 main ⇒ TS2300 重复标识符,打死本包 build、部署环连轮失败。
// ⇒ 本行是**全模块唯一**的那一条;任何席要加同名导出,先 `grep -n` 本行再动手,
// 不得"看着上面没有就再加一行"(旁证:守门 98 判的是悬空,不判重复 —— 这一型在它射程外)。
export type { FormRequestEvent } from './client.js'
export * from './endpoints/support.js'
export * from './endpoints/tags.js'
export * from './endpoints/teams.js'
// 接口单一化第 3 批(2026-11-05 立,门 300 台账 A 类):端内直拼前缀收口
export * from './endpoints/image-gen.js'
export * from './endpoints/ai-vendor-video.js'
export * from './endpoints/knowledge-base.js'
export * from './endpoints/cloud-runs.js'
export * from './endpoints/article.js'
export * from './endpoints/account-pool.js'
export * from './endpoints/edu-ai-management.js'
// 免费额度雷达端点(2026-11-30 立):/free-ai 页的额度列表、汇总、领取、卡册
export * from './endpoints/free-tokens.js'
// 额度重置监控端点(2026-12-21 立):五家重置日历总览与单服务详情
export * from './endpoints/news-resets.js'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 知识库 Wiki 端点（2026-12-29 新增，空间/树形页面/移动/回收站）
export * from './endpoints/wiki.js'
