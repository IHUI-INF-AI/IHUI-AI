// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Agent 执行模块 — 非交互式执行,支持工具调用循环。
 *
 * 灵感来源:参考行业 Agent 框架的 agent runtime + leader/stdio/headless 设计。
 * 简化策略(做减法):
 *   - 用 prompt engineering 让 LLM 输出结构化 tool_call 块(不依赖后端 function calling)
 *   - 工具循环:发 tools schema → 解析 tool_calls → 本地执行 → 回传 tool_result → 循环
 *   - 循环终止条件:LLM 不再输出 tool_call(end_turn)或达到 maxIterations
 *
 * Headless 模式(--json 或非 TTY):输出 NDJSON 事件流。
 * Exit code:0=成功 / 1=失败 / 2=部分完成(max_iterations) / 130=中断
 *
 * 公共函数(供 REPL/ACP 复用):
 *   - setupAgentTools:注册工具 + 构建 system prompt(含 AGENTS.md 注入)
 *   - runToolLoop:执行多轮工具循环,支持回调(onDelta/onToolCall/onToolResult)
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import * as fs from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import * as path from 'node:path';
import * as os from 'node:os';
import chalk from 'chalk';
import ora from 'ora';
import { streamChat, setBaseUrl, formatSSEError, getModelContextCapacity, type StreamChatOptions, type SSEErrorInfo, type SSEErrorSeverity, type PlanUpdateEvent, type TerminalDeltaEvent, type ToolDeltaEvent } from '@ihui/api-client';
// 凭据注册单点(2026-10-31 恢复:裸 setTokenProvider 换 registerCliTokenProvider 工厂,cli-auth-refresh 锁口径)
import { registerCliTokenProvider } from '../lib/auth-refresh.js';
// L1-4(2026-07-25 立):doom_loop 反思沉淀 procedural memory,需 loadConfig 拿 ai-service URL
import { loadConfig } from '../config/index.js';
// 2026-09-27:doom_loop pattern 外发前过一次脱敏兜底(防原文字段流入服务端落库)
import { redactSecrets } from '../redact.js';
import { sanitizeMessagesForTransport } from '../util/invisible-transport.js';
import {
  registerTools,
  registerBrowserTools,
  registerAiTaskTemplateTools,
  listTools,
  parsePlanBlock,
  formatToolResult,
  toolsToProviderSchema,
  extractToolCalls,
  type ParsedToolCall,
  clearTools,
  getTool,
  getHubRemoteToolDangerLevel,
  enableToolHub,
  setHubRemoteRegistry,
  WORKTREE_TOOLS,
  executeToolCall,
  resolveDangerousConfirmation,
  type Tool,
  type ToolContext,
  type ToolContentBlock,
} from '../tools/index.js';
import { materializeToolContent } from '../tools/result-envelope/tool-content.js';
// 第四十轮：工具结果的时效契约 —— 模型手里的旧读数，下一轮就先核对一遍。
import {
  createFreshnessLedger,
  formatFreshnessNotice,
  freshnessEnabled,
  nodeFreshnessProbe,
  recordToolObservation,
  recheckLedger,
} from '../tools/result-freshness.js';
import {
  MAX_PARALLEL_TOOL_CALLS_ENV,
  executeToolCallsWithDependencyGraph,
  resolveMaxParallelToolCalls,
} from '../tools/tool-call-scheduler.js';
import {
  ToolCallRateBudget,
  classifyToolCallKind,
} from '../tools/tool-call-rate-budget.js';
import { classifyCallResources } from '../tools/tool-resources.js';

// 第四十八轮：窗口级调用预算。进程级一个实例（一次 CLI 会话就是一条工作流），
// 不按回合重置 —— 真正要防的是"跨回合慢慢打到现在已经上百次"。
const toolCallBudget = new ToolCallRateBudget();
// 第十五轮：bash 命令遥测此前只有纯函数、没有发射点 —— 这里把它接进 tool_call_completed。
import { bashTelemetryPropsFor } from '../tools/tool-perf.js';
import { toolCrashResult } from '../tools/tool-crash.js';
import {
  buildNativeToolsBody,
  shouldRetryNativeTools,
  type ToolChoice,
} from '../tools/native-tools-body.js';
import { createNativeToolExecutor, type ToolExecutor, type ToolExecutorKind } from '../tools/tool-executor.js';
import { createReplayToolExecutor } from '../tools/tool-replay.js';
import { createToolSearchTool, noteRevealedToolUsage } from '../tools/tool-search.js';
import { recordToolSurfaceUsage } from '../tools/tool-surface.js';
import { createToolSurfaceTracker, observeToolSurface, takeToolSurfaceReminder } from '../tools/tool-surface-delta.js';
import { createToolEmbedder } from '../tools/tool-embedding.js';
import { composeSystemPrompt } from '../prompts/compose.js';
import { parseWelcomeMode, parseInteractionMode } from '../prompts/mode-matrix.js';
import { BUILTIN_TOOLS } from '../tools/builtins.js';
import { PTC_TOOL_ENV, PTC_DEFAULT_BINDING_TOOL_NAMES, createPtcReadOnlyExecutor, createRunCodeTool } from '../tools/ptc-tool.js';
import { PTC_RUN_CODE_TOOL_NAME, createPtcTurnBudget, createPtcTurnConcurrency } from '../tools/ptc-executor.js';
import type { PtcBindingApprover, PtcBindingCallQuota, PtcBindingConcurrencyQuota } from '../tools/ptc-executor.js';
import { renderPtcSdk, selectPtcBindingTools } from '../tools/ptc-sdk.js';
// 人事考勤(HR)工具族:AI 对话框可调用操作考勤/部门/员工/请假(复用 @ihui/attendance-core 判定内核)。
import { HR_TOOLS } from '../tools/hr.js';
// relay 号池工具族(2026-11-09 立):号池查询/巡检/任务/重认证/策略的 AI 工具化(清单生成器产出)。
import { RELAY_TOOLS } from '../tools/relay.js';
// API 桥工具族(2026-11-09 立):目录检索 + 通用调用,让对话能触达全仓 5514 个端点。
import { API_BRIDGE_TOOLS } from '../tools/api-bridge.js';
import { AI_BRIDGE_TOOLS } from '../tools/ai-bridge.js';
import { createFileEditTools } from '../tools/file-edit.js';
import {
  buildFileEditPreviewEvents,
  createToolDeltaPreviewStore,
  pickToolDeltaPreviewText,
} from '../tools/file-edit-preview.js';
import type { ToolDeltaPreviewStore } from '../tools/file-edit-preview.js';
import { GIT_TOOLS } from '../tools/git.js';
import { FETCH_TOOLS } from '../tools/fetch-url.js';
import { WEB_SEARCH_TOOLS } from '../tools/web-search.js';
import { TEST_TOOLS } from '../tools/run-tests.js';
import { DIAGNOSTIC_TOOLS } from '../tools/diagnostics.js';
import { DEBUG_TOOLS } from '../tools/debug.js';
import { CODEGRAPH_TOOLS, enableCodegraphIncremental, persistCodegraphCache } from '../tools/codegraph.js';
// LSP 族必须在 setup 里显式注册:tools/index.ts 顶层的 registerLspTools() 只是模块副作用,
// 会被本函数首行 clearTools() 整族抹掉(2026-10-31 回归:tool-family-registration-after-setup)。
import { LSP_TOOLS } from '../tools/lsp.js';
import { MEMORY_TOOLS } from '../tools/memory.js';
import { createSubagentTool, createSpawnParallelTool, createSubagentMessageTool, buildMarkdownPersonaConfigs, applyPersona, personaConfigOf, type PersonaConfig } from '../tools/subagent.js';
import { filterToolsForAudience } from '../tools/tool-registration.js';
import { discoverMarkdownAgents } from '../personas/markdown-agents.js';
import { type DangerGate } from '../tools/danger-gate.js';
import { createAuditedDangerGate } from '../tools/danger-gate-audit.js';
import {
  __resetAuditIngestClientWarnForTest,
  resolveAuditIngestClient,
} from '../utils/audit-ingest-client.js';
import { CLIPBOARD_TOOLS } from '../tools/clipboard.js';
import {
  checkPermission,
  isAdvertisableDecision,
  withPermissionKeyAliases,
  type PermissionRules,
  type PermissionMode,
} from '../tools/permissions.js';
import { createMarkdownRenderer } from './markdown-renderer.js';
import { resolveProvider, streamOpenAiCompatible, type ChatCompletionMessage } from '../provider/local.js';
// G-686:进程级、按 provider/model 分桶的 AIMD 准入闸门(默认关 —— 见该文件头注的翻转前置)。
import {
  admissionBucketKey,
  getRequestAdmission,
  isAdmissionAbortError,
  isRequestAdmissionEnabled,
  type AttemptSignalInput,
  type AdmissionTicket,
  type RequestAdmission,
} from '../provider/request-admission.js';
import { isModelStreamIdleError } from '@ihui/shared/utils/stream-idle';
import { resolveSandboxOptions } from '../sandbox/index.js';
import { resolveCliPermissionAxisFromSettings } from '../sandbox/permission-axis-runtime.js';
import type { CheckpointManager } from '../checkpoints/index.js';
import type { HunkTracker } from '../checkpoints/hunk-tracker.js';
import { compressContextIfNeeded, estimateTokens, estimateMessagesTokens, measuredCompactRatio, type CompressionResult, UsageLedger } from '../context.js';
import { compressContextV2, type CompactionSampler, type CompactionObserver } from '../compaction-v2.js';
import { CONTEXT_BUDGET_THRESHOLD, DEFAULT_TRIGGER_RATIO } from '@ihui/context-compaction';
// WP-2 三道有效性守卫的运行期装配 + WP-3 工具结果预算信封与已读状态跟踪
import { ContextGuards } from '../context-guards.js';
import { isPromptTooLongErrorMessage, recoverAfterOverflow } from '../context-guards.js';
import { envelopeToolResult, DEFAULT_SPILL_TTL_MS, ReadStateTracker } from '../tools/result-envelope/index.js';
import { ReadResultDedup, fingerprintArgs, DEDUP_DEFAULT_CAPACITY } from '../tools/result-dedup.js';
import {
  diffLineSets,
  readPriorArtifact,
  renderDiffView,
  shouldUseDiffView,
} from '../tools/result-diff-view.js';
import { formatInjectionBanner, scanForInjection } from '../tools/result-injection-guard.js';
import { verifyArtifactRecoverable } from '../tools/artifact-recoverability.js';
import { formatFailureGuidance } from '../tools/tool-failure-guidance.js';
import { redactSecrets as redactToolSecrets, formatRedactionNotice } from '../tools/secret-redaction.js';

// 第四十九轮：只读结果复用表。会话级（一个 CLI 进程一条会话），跨回合共享。
// 第五十四轮：折叠前加可取回性闸 —— 产物被清理/删除/越界/过期时退回全量，不再"折叠后原文永久丢失"。
// 工作区路径要等回合开始才知道，所以这里用一个懒绑定变量，默认空串 = 不校验（保持旧行为）。
let dedupWorkspacePath = '';
const readResultDedup = new ReadResultDedup(DEDUP_DEFAULT_CAPACITY, {
  recoverable: (artifactPath) =>
    dedupWorkspacePath !== '' &&
    verifyArtifactRecoverable(artifactPath, { workspacePath: dedupWorkspacePath }).ok,
});
// 流式期工具登记账本:登记 + 提前执行 + 恢复锚点(机制在 stream-tool-ledger.ts)
import {
  StreamToolLedger,
  formatLedgerSummary,
  buildToolLedgerAuditIngest,
  type LedgerSnapshot,
} from '../stream-tool-ledger.js';
// G-633 回合起点预留号:并发回合不得复用同一 turnId(先 reserve 再落盘)
import { reserveTurnNumber } from '../turn-reservation.js';
// G-634 被取消的流也必须持久化:取消路径与正常完成同走结算出口
import { buildCancelledStreamSettlement } from '../cancelled-stream-settlement.js';
import {
  primeCompactionSummary,
  getCachedCompactionSummary,
  writeCompactionSummaryCache,
} from '../compaction-cache.js';
import { generateReminders } from '../reminders.js';
import { loadMcpTools, loadMcpConnections, listConfiguredMcpServerNames } from '../tools/mcp-runtime.js';
import { registerMcpToolsToHub } from '../tools/hub/mcp-adapter.js';
import { InMemoryRegistry } from '../tools/hub/registry.js';
import { loadSkills, formatSkillsForPrompt, type Skill } from '../skills/index.js';
import { setSkillCatalog, resetLoadedSkills } from '../skills/session.js';
import { SKILL_TOOLS } from '../tools/skill-tool.js';
import { frameSystemReminder, neutralizeBoundaries } from '../utils/prompt-boundary.js';
import { injectHostSection, injectReminderSection } from '../utils/prompt-injection-registry.js';
import { bindToolCallIds } from '../utils/tool-call-id-binding.js';
import { loadMemoryForPrompt, type MemoryEntry } from '../memory/index.js';
import { DEFAULT_MEMORY_PROMPT_MAX_BYTES } from '../memory-budget.js';
import { auditLog } from '../audit.js';
import { loadHooks, runSessionStartHooks, runSessionEndHooks, runHook, onHookRunEvent } from '../hooks/index.js';
import { loadSettings, type SamplerSettings, type Settings } from './settings.js';
import {
  createOutputTokenContinuationMessage,
  classifyOutputTokenContinuation,
  MAX_OUTPUT_TOKEN_CONTINUATIONS,
  isOutputTokenLimitFinishReason,
} from './agent-output-continuation.js';
import type { Session } from './session.js';
import { saveSession } from './session.js';
// G-632:异步解算启动时捕获分支代数 —— 解算期间分支被切换则本轮结果在落地口作废
import { captureBranchGeneration } from './branch-generation.js';
// G-728:装载调用点走诊断出口,数组薄封装 loadPlugins 会把诊断丢进垃圾桶
// goal-b49/W2:诊断出口再换成**带贡献审计**的出口 —— declined/unknown-kind 两档各占 diagnostics
// 一行,于是它们和清单级诊断同一条主通道到人前(不新增环境变量、不升任何档、不静默)。
// goal-b49/Z1:扩展声明的运行期消费者层 —— 对账腿在本函数(装载后一次性逐名对账),
// 两族 contributor 的派发腿在 runToolLoop 的 turnStart / turnEnd。
import {
  PluginRegistry,
  auditDeclarationConsumers,
  buildPluginTurnInputSection,
  declarationDiagnosticsOf,
  dispatchPluginCommandContributors,
  loadPluginsWithContributionAudit,
  loadPluginsWithVersionPolicy,
  type PluginDiagnostic,
  type PluginHookContext,
  type PluginHookEvent,
  type PluginLogger,
  type PluginVersionPolicy,
} from '../plugins/index.js';
// 宿主在册命令名面(对账用):只读注册表出口,不在这里另立第二份命令名单。
import { getAllSlashNames } from './slash-registry.js';
import type { PlanMachine } from '../plan/index.js';
import {
  DoomLoopDetector,
  DoomLoopSignatureDetector,
  createFailureStreakTracker,
  planDoomAlertResponse,
  DOOM_ALERT_ROUNDS_TO_TERMINATE,
  STUCK_CONSECUTIVE_THRESHOLD,
  type DoomLoopAlert,
} from '../doom-loop-detector.js';
import { FsEventSource, type FsEvent } from '../fs-watcher/index.js';
import { t } from '../i18n/index.js';
import {
  applyGoalVerificationToStopReason,
  decideGoalContinuation,
  runGoalVerification,
  STOP_GOAL_BLOCKED,
  type GoalToolCallRecord,
  type GoalVerifyRequest,
} from '../goal-verification.js';
import type { GoalHardCriterion, GoalVerification } from '@ihui/api-client';
// G-815977 收编:AgentStopReason 与回合终态封闭集同族的档位从 canonical 派生(见下方联合)
import type { AgentTurnStopReason } from '@ihui/types';
import type { ToolResultDisplaySource } from '@ihui/types';
import {
  renderMermaid,
  extractMermaidBlocks,
  writeMermaidToWorkspace,
} from '../mermaid/index.js';
import {
  initTelemetry,
  track as trackTelemetry,
  shutdownTelemetry,
} from '../telemetry/index.js';

// 模块增强:为 StreamChatOptions 添加 sampler 字段(透传给后端 LiteLLM)。
// 不修改 packages/api-client 源码,在此处以声明合并方式扩展类型。
declare module '@ihui/api-client' {
  interface StreamChatOptions {
    temperature?: number;
    topP?: number;
    topK?: number;
    maxTokens?: number;
    stop?: string[];
  }
}

// 模块增强:为 ToolContext 添加 permissionMode 字段(不修改 tools/index.ts 源码)。
declare module '../tools/index.js' {
  interface ToolContext {
    permissionMode?: PermissionMode;
  }
}

export type { ToolContext } from '../tools/index.js';

// 与 @ihui/types ChatRole 对齐(含 'tool'):repl state.history(session 持久化)与压缩
// 结果(CompressionResult)均可能携带 tool role,窄版类型会在 decideCompaction 接线处不兼容
type ChatRole = 'system' | 'user' | 'assistant' | 'tool';
/** 原生 function calling 的助手侧调用条目；正则旧路径没有 id，所以整体可选。 */
type ChatMessageToolCall = {
  id: string;
  type?: string;
  function?: { name?: string; arguments?: string };
};
/**
 * 本地历史消息的**最小原生形状**：只补 `tool_calls` / `tool_call_id` 两格。
 * 不把 `@ihui/types` 的整型搬进来 —— 这里要的是能把原生闭环写回历史，
 * 不是再养一份会与共享层分叉的 ChatMessage 定义。
 */
type ChatMessage = {
  role: ChatRole;
  content: string;
  tool_calls?: ChatMessageToolCall[];
  tool_call_id?: string;
  /**
   * 工具结果的结构化多段内容（已落盘的图片/音频/文档）。
   * 只作宿主渲染与审计，不整块进 OpenAI 兼容消息；模型看到的是 content 里的
   * 路径说明，避免 base64 撑爆上下文。
   */
  contentBlocks?: ToolContentBlock[];
};

interface AgentOptions {
  prompt: string;
  modelId: string;
  workspacePath: string;
  /** TaskPrepare 的已授权源根；缺省为空，任务副本不得凭空授权。 */
  workspaceRoots?: readonly string[];
  /** `--add-dir` 追加的已授权工作根；写入仍逐次经 authorizeWritePath。 */
  additionalRoots?: readonly string[];
  /** 宿主任务副本 id；存在时文件工具写操作经宿主网关。 */
  taskWorkspaceId?: string;
  apiUrl: string;
  apiKey?: string;
  /** 目录判定的通道;号池模型必须显式带 pool,否则服务端按缺省 platform 打发。 */
  modelChannel?: 'platform' | 'pool';
  maxIterations: number;
  /** 子代理角色预设(worker 进程用):与 dispatch_subagent 同源过滤工具并注入角色提示词。 */
  persona?: string;
  /**
   * 单批工具并行上限。缺省从 `IHUI_MAX_PARALLEL_TOOL_CALLS` 读取(默认 10,1=串行);
   * 显式传值优先于环境变量。每批开始前重读,运行中改环境变量从下一批生效。
   */
  maxParallelToolCalls?: number;
  /**
   * 单程序绑定调用总上限（仅 PTC / run_code 生效）。缺省 1000，最大 10000；
   * 同时决定执行器预算与 SDK 里向模型公布的预算。
   */
  maxPtcToolCalls?: number;
  /** 一个 agent 回合内多个 run_code 共享的绑定调用总上限;缺省不设回合闸。 */
  maxPtcTurnCalls?: number;
  /** 单程序同时在飞的绑定调用上限（仅 PTC / run_code 生效）。缺省 10，最大 64。 */
  maxPtcConcurrentCalls?: number;
  /** 命名空间/成员级绑定调用配额（仅 PTC / run_code 生效）。 */
  maxPtcScopeCalls?: readonly PtcBindingCallQuota[];
  /** 命名空间/成员级绑定并发配额（仅 PTC / run_code 生效）。 */
  maxPtcScopeConcurrentCalls?: readonly PtcBindingConcurrencyQuota[];
  /** 排队老化上限（0 关闭，1..10 逐轮加有效优先级，仅 PTC / run_code 生效）。 */
  maxPtcPriorityAging?: number;
  /** 单个绑定调用的墙钟上限;0 关闭,缺省 30000,最大 600000。 */
  maxPtcBindingTimeoutMs?: number;
  /** 一个 agent 回合内所有 run_code 共享的绑定并发上限;缺省不设回合并发闸。 */
  maxPtcTurnConcurrentCalls?: number;
  /** 绑定调用前的审批钩子;缺省只读绑定直接放行,宿主可注入人工/策略审批。 */
  approvePtcBinding?: PtcBindingApprover;
  /** 保留式 REPL/Script;缺省 false(每次 run_code 新进程,不保留变量)。 */
  ptcRetained?: boolean;
  /** Windows AppContainer 内核沙箱;缺省 false。 */
  ptcOsSandbox?: boolean;
  /** AppContainer worker 根目录;缺省 %ProgramData%\IHUI-AI\PTC。 */
  ptcOsSandboxRoot?: string;
  /** 工具执行器接缝;缺省 native(现有 executeToolCall)。PTC 有独立实现,但默认不选中。 */
  toolExecutor?: ToolExecutor;
  /** 执行器模式;ptc 时只广告 run_code,原生工具仅供只读绑定使用。 */
  toolExecutorKind?: ToolExecutorKind;
  /**
   * P0-2 Interject 的生产接线（2026-11-30 补齐）：运行中追加指令的排水口。
   * runToolLoop 在每轮迭代开始与 end_turn 时各 drain 一次，把内容作为新 user 消息追加
   * （不取消当前回合）。如实登记：补接线之前该字段只在 RunToolLoopOptions 里有定义，
   * runAgent 从未透传 —— 子代理 worker 的"轮内实时插话"挂在它上面后才有生产调用点。
   */
  drainInterjections?: () => InterjectionBlock[];
  jsonMode?: boolean;
  /** P1-5 输出格式:覆盖 jsonMode(若设置)。--output-format 显式传入,默认 undefined 走 jsonMode 路径 */
  outputFormat?: OutputFormat;
  /**
   * true = 本次运行是**无头单次执行**(没人能追加输入、没人能应答确认)。
   *
   * 唯一生产置 true 处是 index.ts 的 `runAgentAndExit`(即 `--prompt-file` / `ihui "任务"` /
   * `ihui agent 任务` 这条单发路径)。交互式 REPL 与 ACP 各自直接调 `runToolLoop`,不经本函数,
   * 所以"这是无头单次执行"这件事在结构上只能由本字段声明 —— 仓内此前没有任何一处可复用的
   * 判据(jsonMode / !stdout.isTTY 都是**输出形态**判据,不是执行形态判据)。
   *
   * 当前唯一消费者:`runToolLoop` 的 `failOnNoProgress`(零推进收口为 no_progress)。
   */
  headlessOneShot?: boolean;
  checkpoints?: CheckpointManager;
  enableMcp?: boolean;
  /** 允许 dangerous 工具自动执行(无确认)。headless 模式推荐显式开启。 */
  allowDangerous?: boolean;
  /** 关联会话(用于中断时持久化 messages 供 --resume 恢复) */
  session?: Session;
  /** 中断信号,abort 后 runToolLoop 会停止并返回 stopReason='cancelled' */
  signal?: AbortSignal;
  /** 强制 LLM 先输出 plan 块再执行工具 */
  planFirst?: boolean;
  /** 欢迎模式(--welcome-mode;缺省 code)。 */
  welcomeMode?: string;
  /** 交互模式(--interaction-mode;缺省按 planFirst → plan,否则 craft)。 */
  interactionMode?: string;
  /**
   * P0-C(2026-09-17 立):自动批准 LLM 提出的 plan 块(危险)。
   * 仅在 --auto-approve-plan 显式开启或 bypassPermissions 模式下生效;
   * 默认 false — plan 必须经用户审批(onPlanApproval 回调)才能执行工具。
   */
  autoApprovePlan?: boolean;
  /** LLM 采样参数(透传到 streamChat) */
  sampler?: SamplerSettings;
  /** P0-7 Permission rules:白名单/黑名单控制(--tools/--disallowed-tools CLI flag 注入) */
  permissions?: PermissionRules;
  /** 权限模式:default|acceptEdits|bypassPermissions|plan|manual */
  permissionMode?: PermissionMode;
  /**
   * 每次工具调用**开始前**的观察钩子（W4-09 worker 预算用）。
   * 与 runToolLoop 同名选项不同：runAgent 这一层还会继续给内置 CLI 事件出口派发，
   * 两者是并列观察者，不是替代关系。
   */
  onToolCall?: (name: string, args: Record<string, unknown>) => void | Promise<void>;
  /** WP-8③ —— 执行前声明的硬性指标;非空即 goal 模式(见 RunToolLoopOptions 同名注释) */
  goalCriteria?: GoalHardCriterion[];
  /** goal 原文(与指标一起送进独立校验轮) */
  goal?: string;
  /** 校验请求注入点(测试/离线部署) */
  requestGoalVerification?: (req: GoalVerifyRequest) => Promise<unknown>;
  /** 结论到达调用方的出口 —— §8 要求"落到用户可见处",命令层在此打印 */
  onGoalVerification?: (v: GoalVerification) => void | Promise<void>;
}

export type AgentStopReason =
  | 'end_turn'
  | 'doom_loop'
  // P0-C(2026-09-17 立):plan 审批门修复 — LLM 提出 plan 但无可用审批机制(非交互、无回调、未显式 auto)时终止
  | 'plan_approval_required'
  /**
   * 零推进(本票):本轮无工具调用且正文为空,补救一次后仍未推进。
   *
   * **刻意不进** canonical 封闭集 `AGENT_TURN_STOP_REASONS`:那张表是 ai-service 回合终态的
   * 跨语言对齐表(Python 真源 `turn_stop_reason.py`,等值由守门 151 的 SV5 校验),增删一个成员
   * 就要同时改 Py 侧与服务端消费方;而"CLI 循环这一轮什么都没做"是**本端循环**的内部事实,
   * 服务端 done 帧上没有对应档。故与上面三档同列(CLI 循环特有档),不派生自 canonical。
   */
  | 'no_progress'
  /**
   * G-815977 收编:与 ai-service 回合终态封闭集(`AGENT_TURN_STOP_REASONS`,跨语言对齐表在
   * packages/types/src/agent-runtime.ts,Py 侧真源 app/core/turn_stop_reason.py)同族的档位
   * 从 canonical 派生,不再本地抄第二份成员清单 —— 封闭集改名/删档在此编译期炸出。
   * completed/canceled/paused/budget_exceeded 四档是 ai-service done 帧的取值,CLI 循环
   * 不产出,故 Exclude 掉;上面三档是 CLI 循环特有档 —— 派生后成员集与收编前逐字一致。
   * (goal_blocked 经 canonical 覆盖,原 `typeof STOP_GOAL_BLOCKED` 联合成员随之并入。)
   */
  | Exclude<AgentTurnStopReason, 'completed' | 'canceled' | 'paused' | 'budget_exceeded'>;

interface AgentResult {
  stopReason: AgentStopReason;
  assistantText: string;
  iterations: number;
  usage: TokenUsage;
  /** goal 模式的独立校验结论;未声明硬性指标(非 goal 模式)时为 null */
  verification?: GoalVerification | null;
  /** G-425:最后一次模型响应的 finish_reason(本地 provider 面才有;远端流拿不到 ⇒ 不带) */
  finishReason?: string;
  /** G-425:最终一次响应是否仍被输出长度上限截断(续写预算耗尽后仍未说完) */
  outputTruncated?: boolean;
  /** G-1104166:全轮累计自动续写次数(没续写过 ⇒ 不带此字段) */
  outputContinuationsUsed?: number;
  /**
   * 成本审批判定(2026-11-12 接线)。只在「传了 opts.costApproval 且触发预算闸」时有值。
   * 五档:proceed/held/refused/unjudged。**unjudged 也意味着被拦下** ——
   * 调用方据此可区分「余额不足」与「量不到所以保守拦截」,不必从散文里猜。
   */
  costApproval?: CostApproval;
  /**
   * 自动复审(2026-11-12):本回合内是否已到"该复审了"的时机。
   * 只表示**时机到了**,不表示已经审过 —— 真正执行诊断在回合外。
   * 未开启 `reviewPolicy.enabled` 时该字段恒为 false。
   */
  reviewDue?: boolean;
  /**
   * 自动复审的**真实结论**(仅当 reviewPolicy.enabled 且 reviewExecute 且有到期时才有值)。
   * `regressed` = 本次改动新引入了 error。首次跑无基线时全部算存量,不误报。
   */
  review?: {
    regressed: boolean
    introducedCount: number
    preexistingCount: number
    hadBaseline: boolean
    total: number
  };
}

// ==================== P1-5 Headless 多格式输出(实现在 src/headless-format.ts,此处仅 re-export)====================
// 灵感来源:参考行业 Agent 框架的 LeaderOutput/HeadlessFormat 设计(支持 text/json/markdown/yaml)。
// 简化策略(做减法):不引入外部 yaml 库,自实现 30 行极简序列化器(只覆盖常见类型),流式输出不缓冲。
export type { OutputFormat, HeadlessEvent } from '../headless-format.js'
export { parseOutputFormat, formatHeadlessEvent } from '../headless-format.js'
import { createHeadlessEventGate, formatHeadlessEvent } from '../headless-format.js'
import {
  applyTurnTransition,
  createTurnRecord,
  endReasonFromStopReason,
  type TurnTransition,
} from '../acp/turn-lifecycle.js'
import { decideCostApproval, type CostApproval } from '../tools/cost-approval.js'
import { applyCodeMode, describeCodeMode } from '../tools/code-mode.js'
import {
  DEFAULT_REVIEW_POLICY,
  INITIAL_REVIEW_STATE,
  shouldReview,
  type ReviewPolicy,
  type ReviewState,
} from '../tools/auto-review.js'
import { reviewAgainstBaseline, type ReviewAgainstBaselineResult } from '../tools/auto-review-run.js'
import { runEslint, runTsc } from '../tools/diagnostics.js'
import { loadSessionRuntime, nextTurnOrdinal, upsertTurn } from '../acp/turn-store.js'
import type { OutputFormat, HeadlessEvent } from '../headless-format.js'

// ==================== 公共函数 ====================

/**
 * 读取工作区 AGENTS.md(如果存在),用于注入 system prompt。
 *
 * instructionsLoaded 档的事件源就是这里(2026-10-31 第三笔):全仓只有这一条 AGENTS.md
 * 装载链 —— CLI 直连与 REPL 都经 setupAgentTools 走到这一处(REPL 自己不读 AGENTS.md,
 * 它只在 /init 时创建模板),所以在这里派发恰好覆盖两种宿主,不需要第二条接线。
 *
 * "装载成功"的判据必须与真正进 system prompt 的判据同形(调用方按 truthy 取用):
 * 文件不存在 / 读不动 / 内容为空或纯空白 ⇒ **一条都不派**。空文件被报成"指令已装载"
 * 就是无中生有的事件,和硬造定时器同一型;派发排在 trim 判定之后正是为此。
 *
 * 导出面:本函数原来只在文件内可见,现导出是为了让"装载即派发 / 未装载不派发"这一格
 * 能被测试直接钉住(§14:判据要能被真跑出来),不是给别的模块取用。
 */
export function readAgentsMd(workspacePath: string): string | undefined {
  const p = path.join(workspacePath, 'AGENTS.md');
  let content: string | undefined;
  try {
    content = fs.readFileSync(p, 'utf-8');
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code !== 'ENOENT' && code !== 'ENOTDIR') {
      console.info(chalk.yellow('AGENTS.md 读不到,不能把它说成仓库里没有'));
    }
  }
  if (content !== undefined && content.trim().length > 0) {
    void runHook('instructionsLoaded', { workspacePath, instructionsPath: p }).catch(() => {
      // 派发故障不得回改装载结果(runHook 内部已自兜,这里只兜 promise rejection)
    });
  }
  return content;
}

interface SetupAgentToolsOptions {
  workspacePath: string;
  /** 宿主 TaskPrepare 的授权源根；任务副本模式下与 workspacePath 分离。 */
  workspaceRoots?: readonly string[];
  /** `--add-dir` 追加的已授权工作根；并入 sandbox.allowedPaths,写入仍逐次鉴权。 */
  additionalRoots?: readonly string[];
  /** 宿主任务副本 id；存在时文件工具写操作经宿主网关。 */
  taskWorkspaceId?: string;
  checkpoints?: CheckpointManager;
  enableMcp?: boolean;
  silent?: boolean;
  /** 执行器模式;ptc 时只注册/广告 run_code,其余工具仅供只读绑定。 */
  toolExecutorKind?: ToolExecutorKind;
  /** 单程序绑定调用总上限;缺省 1000，超限 abort。 */
  maxPtcToolCalls?: number;
  /** 一个 agent 回合内多个 run_code 共享的绑定调用总上限;缺省不设回合闸。 */
  maxPtcTurnCalls?: number;
  /** 单程序同时在飞的绑定调用上限;缺省 10，超出排队。 */
  maxPtcConcurrentCalls?: number;
  /** 命名空间/成员级绑定调用配额;未知范围在启动前报 invalid_arguments。 */
  maxPtcScopeCalls?: readonly PtcBindingCallQuota[];
  /** 命名空间/成员级绑定并发配额;未知范围在启动前报 invalid_arguments。 */
  maxPtcScopeConcurrentCalls?: readonly PtcBindingConcurrencyQuota[];
  /** 排队老化上限;0 关闭,1..10 逐轮加有效优先级。 */
  maxPtcPriorityAging?: number;
  /** 单个绑定调用的墙钟上限;0 关闭,缺省 30000,最大 600000。 */
  maxPtcBindingTimeoutMs?: number;
  /** 一个 agent 回合内所有 run_code 共享的绑定并发上限;缺省不设回合并发闸。 */
  maxPtcTurnConcurrentCalls?: number;
  /** 绑定调用前的审批钩子;缺省只读绑定直接放行,宿主可注入人工/策略审批。 */
  approvePtcBinding?: PtcBindingApprover;
  /** 保留式 REPL/Script;缺省 false(每次 run_code 新进程,不保留变量)。 */
  ptcRetained?: boolean;
  /** Windows AppContainer 内核沙箱;缺省 false。 */
  ptcOsSandbox?: boolean;
  /** AppContainer worker 根目录;缺省 %ProgramData%\IHUI-AI\PTC。 */
  ptcOsSandboxRoot?: string;
  /** 危险操作确认回调。REPL 用 inquirer,Agent 用 --allow-dangerous,ACP 默认拒绝。 */
  confirmDangerous?: (tool: Tool, args: Record<string, unknown>) => Promise<boolean>;
  /**
   * 受限工具集 profile(2026-11-12)。`read-only` / `no-shell` / `review` / `full`。
   * 缺省 full(不限制)。**拼错的模式名会抛错,不静默回退全量** ——
   * 那会把最危险的默认值塞给以为自己被限制的人。
   */
  codeMode?: string;
  /**
   * 本会话"有没有能被问到的审批人"这一事实,随 ctx 下发给工具层做**拒绝归因**
   * (见 `ToolContext.approverAvailable`)。缺省 = 不表态(工具层沿用旧归因)。
   */
  approverAvailable?: boolean;
  /**
   * 会话级危险旁路(--allow-dangerous)。影子披露字段:随 ctx 下发给工具层做日志/披露追溯
   * (见 ToolContext.allowDangerous 与 danger-gate 的 noteDangerousApproval),
   * 不参与确认决策 —— 放行语义仍完全由 confirmDangerous 决定。
   */
  allowDangerous?: boolean;
  /** 强制 LLM 先输出 plan 块再执行工具 */
  planFirst?: boolean;
  /** 欢迎模式(CLI 参数优先;缺省 code)。非法值 fail-closed 抛错。 */
  welcomeMode?: string;
  /** 交互模式(CLI 参数优先;缺省按 planFirst → plan,否则 craft)。非法值 fail-closed 抛错。 */
  interactionMode?: string;
  /** 子 agent 父配置(提供则注册 dispatch_subagent 工具) */
  subagentParent?: {
    modelId: string;
    apiUrl: string;
    apiKey?: string;
    allowDangerous?: boolean;
    /** 透传 HunkTracker 给 subagent(启用 hunk 级冲突检测 + 改动归属追踪) */
    hunkTracker?: HunkTracker;
    /** WP1:Markdown 子智能体角色表(外层会话已发现则透传复用;缺省由 setupAgentTools 现发现) */
    markdownPersonas?: Readonly<Record<string, PersonaConfig>>;
  };
  /** P0-7 Permission rules:白名单/黑名单控制(--tools/--disallowed-tools CLI flag 注入) */
  permissions?: PermissionRules;
  /** 权限模式:default|acceptEdits|bypassPermissions|plan|manual */
  permissionMode?: PermissionMode;
  /** HunkTracker(可选,启用后 write_file/edit_file/delete_file 会记录改动 + 检测冲突) */
  hunkTracker?: HunkTracker;
  /** 当前 agent 标识(用于 hunkTracker 归属记录,默认 'main') */
  agentId?: string;
  /**
   * 外部注入的 PluginRegistry(可选,优先于 settings.plugins 自动加载)。
   * 提供时 setupAgentTools 不再自动 loadPlugins,直接使用此 registry。
   */
  pluginRegistry?: PluginRegistry;
}

interface SetupAgentToolsResult {
  systemPrompt: string;
  ctx: ToolContext;
  /** 加载到的 skills(供 REPL /skill 命令使用) */
  skills: Skill[];
  /** 加载到的 memory 条目(供 REPL /memory 命令使用) */
  memory: MemoryEntry[];
  /**
   * 本次装配真实接上的 MCP server 名（W4-02 能力事实）。
   * 与 `skills` 不同，这里只给名字：工具面另由 listTools 反映。
   */
  mcpServers: string[];
  /** PluginRegistry(若 settings.plugins.enabled 或外部注入,供 runToolLoop 触发 preToolCall/postToolCall hook) */
  pluginRegistry?: PluginRegistry;
  /** 本次装配发现/继承的 Markdown 子智能体角色表(供 worker 等调用方复用,不重复扫盘) */
  markdownPersonas?: Readonly<Record<string, PersonaConfig>>;
}

/**
 * G-728 — 插件装载诊断的唯一派发出口:按 severity 分档送进 logger。
 *
 * 装载器(G-683/G-684)早已把"某份清单为什么没生效"编码成数据,但生产调用点长期走
 * 数组薄封装 loadPlugins() —— 诊断被整块丢弃,坏清单 / 同名弃权对用户不可见,
 * 即守门 64/70/81/115/138 记过的「出口在位而无人调用」那一型。本函数就是"调用"这一半:
 *   - severity === 'error'   ⇒ logger.error(有清单没被装载)
 *   - severity === 'warning' ⇒ logger.warn (装载了,但有内容被优先级忽略/被本宿主拒收)
 * 日志行逐条点名 code + 清单绝对路径(只转述 message 会让路径信息随文案改版而丢)。
 * 单条派发不得抛穿:logger 实现若抖,由调用点的 try 兜 —— 诊断失败不得拖垮 agent 启动。
 *
 * goal-b49/W2 起,本通道还携带插件**贡献档**的拒收裁决:`plugin-contribution-declined`
 * (本宿主没有落点,或未声明权限被 capability-catalog 默认拒)与 `plugin-contribution-unknown-kind`
 * (词表里没有这一档)由装载器摊成 warning 诊断一并送来,一行一条、点名档名与清单路径。
 * goal-b49/Z1 起再加一档:`plugin-declaration-unconsumed` —— 扩展声明被汇总口读到了、
 * 但对账拿不出运行期消费者(工具名无实现 / hook 事件段永不派发 / 命令族无注册通道 / 声明没有回调)。
 */
export function reportPluginDiagnostics(diagnostics: readonly PluginDiagnostic[], logger: PluginLogger): void {
  for (const d of diagnostics) {
    // relatedFiles 必须随行进日志:歧义弃权(G-684)的"对方那一份"只住在这个结构化字段里,
    // 不拼进去则人前只看到自己那份路径,裁决"改名还是删一份"的人拿不到另一半证据。
    const related = d.relatedFiles && d.relatedFiles.length > 0 ? ` | related: ${d.relatedFiles.join(', ')}` : '';
    const line = `  [plugin:${d.code}] ${d.file}${d.pluginName ? ` (${d.pluginName})` : ''} — ${d.message}${related}`;
    if (d.severity === 'error') logger.error(line);
    else logger.warn(line);
  }
}

/**
 * 诊断的人前适配器(模块级唯一一份):三个方法都在**调用时**取 console,
 * 测试的 `vi.spyOn(console, ...)` 才拦得住 —— 在模块装载时把 `console.warn` 抽成引用会拿死指针。
 */
const PLUGIN_CONSOLE_LOGGER: PluginLogger = {
  info: (msg, ...rest) => console.info(msg, ...rest),
  warn: (msg, ...rest) => console.warn(msg, ...rest),
  error: (msg, ...rest) => console.error(msg, ...rest),
};

/** 注册工具 + 构建 system prompt(含 AGENTS.md + skills + memory 注入) */
export async function setupAgentTools(opts: SetupAgentToolsOptions): Promise<SetupAgentToolsResult> {
  clearTools();
  registerTools(BUILTIN_TOOLS);
  const ptcEnabled = process.env[PTC_TOOL_ENV] === '1' || opts.toolExecutorKind === 'ptc';
  // PTC run_code 是显式 opt-in 的混合面:原工具仍可直接调;绑定只含四个只读工具,
  // 程序本身按 dangerous 级要求确认。默认不注册,避免无沙箱执行面默认暴露。
  if (ptcEnabled) {
    registerTools([createRunCodeTool({
      runner: executeToolCall,
      maxBindingCalls: opts.maxPtcToolCalls,
      maxConcurrentBindingCalls: opts.maxPtcConcurrentCalls,
      maxBindingCallsByScope: opts.maxPtcScopeCalls,
      maxConcurrentCallsByScope: opts.maxPtcScopeConcurrentCalls,
      priorityAging: opts.maxPtcPriorityAging,
      bindingTimeoutMs: opts.maxPtcBindingTimeoutMs,
      approveBinding: opts.approvePtcBinding,
      retainState: opts.ptcRetained,
      osSandbox: opts.ptcOsSandbox,
      ...(opts.ptcOsSandboxRoot === undefined
        ? {}
        : { osSandboxRoot: opts.ptcOsSandboxRoot }),
    })]);
  }
  // 人事考勤(HR)工具族:2026-11-09 立,API 路由 → AI 工具模板域。
  registerTools(HR_TOOLS);
  // relay 号池工具族(2026-11-09 立):号池列表/详情/巡检/任务/重认证/策略。
  registerTools(RELAY_TOOLS);
  // API 桥(5 枚):api_list_endpoints / api_describe_endpoint / api_read / api_write / api_delete
  // —— 任意端点的检索与调用入口,补上"手写工具没覆盖到的那些业务域"。
  registerTools(API_BRIDGE_TOOLS);
  // ai-service 桥(5 枚):与 API 桥同形,补上 FastAPI 侧的 682 operation。
  // 2026-11-19:此前只在 src/tools 声明而**从未注册**,模型完全看不见这一族。
  registerTools(AI_BRIDGE_TOOLS);
  registerTools(GIT_TOOLS);
  registerTools(FETCH_TOOLS);
  registerTools(WEB_SEARCH_TOOLS);
  registerTools(TEST_TOOLS);
  registerTools(DIAGNOSTIC_TOOLS);
  // DAP 调试会话族(用户已批准注册给模型,2026-09-27;守门 131 点名的最后一格零注册族)
  registerTools(DEBUG_TOOLS);
  registerTools(CODEGRAPH_TOOLS);
  // 代码导航族(LSP 8 枚):与 codegraph 同属"看代码"能力,无条件注册
  registerTools(LSP_TOOLS);
  // L5669①:Skill 工具(渐进披露按名拉正文 + 前置门 428)。须在 listTools() 取工具表
  // 之前注册,否则 G-427 广告门按"Skill 不在表内"整块隐藏技能段。
  registerTools(SKILL_TOOLS);
  // 四层记忆族(recall/save/dream/forget):后端 /api/memory/* 真在产,属主由宿主凭据派生、
  // 模型看不见 user_id;同样必须在 clearTools() 之后显式注册(否则被模块副作用注册后抹掉)。
  registerTools(MEMORY_TOOLS);
  // 浏览器自动化工具:注册后由模型按需调用(执行时经 MCP 连 playwright,不可用自动降级)
  registerBrowserTools();
  // AI 任务模板族(模板建库 + 触发执行):此前只有定义没有族级注册点,属造好没装车。
  registerAiTaskTemplateTools();
  // P2-3 剪贴板工具:feature flag 启用时注册(默认关闭,零回归)
  if (loadSettings().clipboard?.enabled === true) {
    registerTools(CLIPBOARD_TOOLS);
  }
  registerTools(createFileEditTools({
    workspacePath: opts.workspacePath,
    checkpoints: opts.checkpoints,
    hunkTracker: opts.hunkTracker,
    agentId: opts.agentId,
  }));
  const settings = loadSettings();
  // ==== 模式矩阵 + 延迟工具装载(2026-11) ====
  // 模式优先取 CLI 参数;缺省向后兼容:planFirst 开启 ⇒ plan(强制规划),否则 craft。
  // 非法值由 parse* 抛错(fail-closed):拼错的模式名绝不允许静默回落成 all。
  const welcomeMode = parseWelcomeMode(opts.welcomeMode) ?? 'code';
  const interactionMode = parseInteractionMode(opts.interactionMode)
    ?? (opts.planFirst === true || settings.planFirst === true ? 'plan' : 'craft');
  // revealed 必须是**会话局部**:tool_search 命中后写入,新会话重新开始,且不落盘。
  // 放模块级 Set 会让同进程两个会话互相污染工具面。
  const revealedTools = new Set<string>();
  // 语义向量通道（第五轮）：三要素（端点/密钥/模型）齐了才构造，缺一即 null ⇒ 纯词法。
  // 配置只在环境变量里（IHUI_TOOL_EMBED_ENDPOINT / _KEY / _MODEL），不在命令行参数、
  // 不落任何文件；这样"默认零网络"，谁配了谁享受。
  const toolEmbedder = createToolEmbedder();
  registerTools([createToolSearchTool({
    revealed: revealedTools,
    // 受限模式也要能"按需揭示",但只能揭示**本模式白名单内**的工具:
    // 直接把全量 listTools 当检索源,会让只读档通过检索拿到 write_file/run_command 的 schema
    // (条款上仍不可执行,但"看不到"的边界已经被捅破)。
    tools: () => applyCodeMode(listTools(), opts.codeMode).allowed,
    ...(toolEmbedder === null ? {} : { embed: toolEmbedder }),
  })]);
  // 会话级 worktree 隔离(enter_worktree / exit_worktree):与子代理隔离腿同一套创建/回收实现。
  // 无条件注册:是否真的需要隔离由模型按任务决定,注册面不能替它预判(与 git 族同档)。
  registerTools(WORKTREE_TOOLS);
  // W4-02:能力事实只记**真实接入**的 server 名。MCP 装载失败/无配置时是空数组，
  // 不把「配置里写了但没连上」冒充成已加载能力。
  let mcpServers: string[] = [];
  let resolvedMarkdownPersonas: Readonly<Record<string, PersonaConfig>> | undefined;
  if (opts.subagentParent) {
    // WP1:Markdown 子智能体角色(.ihui/agents/*.md)。外层已发现过(子代理内再派子代理)就复用
    // 同一份、不重新扫盘;否则按 [用户主目录, 当前工作区] 发现,工作区同名覆盖用户级。
    let markdownPersonas: Readonly<Record<string, PersonaConfig>> | undefined =
      opts.subagentParent.markdownPersonas
    if (!markdownPersonas) {
      const discoveredAgents = discoverMarkdownAgents([os.homedir(), opts.workspacePath])
      const builtPersonas = buildMarkdownPersonaConfigs(discoveredAgents.agents)
      markdownPersonas = builtPersonas.personas
      if (!opts.silent) {
        for (const diagnostic of discoveredAgents.diagnostics) {
          const detail = [...diagnostic.errors, ...diagnostic.warnings].join('；')
          console.warn(chalk.yellow(`  ⚠ [agents] ${diagnostic.path}: ${detail}`))
        }
        for (const skippedPersona of builtPersonas.skipped) {
          console.warn(chalk.yellow(`  ⚠ [agents] ${skippedPersona.name}: ${skippedPersona.reason}`))
        }
      }
    }
    resolvedMarkdownPersonas = markdownPersonas
    const subagentParentOpts = {
      modelId: opts.subagentParent.modelId,
      apiUrl: opts.subagentParent.apiUrl,
      apiKey: opts.subagentParent.apiKey,
      workspacePath: opts.workspacePath,
      workspaceRoots: opts.workspaceRoots,
      taskWorkspaceId: opts.taskWorkspaceId,
      allowDangerous: opts.subagentParent.allowDangerous,
      permissionMode: opts.permissionMode,
      permissions: opts.permissions,
      worktreeFastPathEnabled: settings.worktreeFastPath?.enabled === true,
      hunkTracker: opts.subagentParent.hunkTracker,
      precedenceEnabled: settings.subagentPrecedence?.enabled === true,
      ...(markdownPersonas && Object.keys(markdownPersonas).length > 0 ? { markdownPersonas } : {}),
    };
    registerTools([
      createSubagentTool(subagentParentOpts),
      // 2026-11-30：spawn_parallel 此前只有工厂、没有注册点 —— 模型面永远看不到它，
      // 第三轮加进它的 tasks/任务板因此是"测试绿、生产不可达"。这里补上真实接线，
      // 并同时注册双向消息工具 subagent_message（主 → 子追加指令）。
      createSpawnParallelTool(subagentParentOpts),
      createSubagentMessageTool(),
    ]);
  }
  if (opts.enableMcp) {
    // P1-5 hub mcp-adapter:flag 启用时走 hub adapter 路径(MCP 工具注册到 hub remote registry);
    // 否则走原 mcp-runtime 路径(注册到 registry Map)。两条路径互斥,避免重复注册。
    const useHubAdapter = settings.toolHub?.mcpAdapter?.enabled === true;
    // 2026-10-31 安全强化第 20 批(CLI Critical):工作区来源的 mcp.json 默认
    // 不参与连接(其 stdio command 会以用户身份 spawn ⇒ clone 即 RCE)。
    // 只有用户全局层显式 mcpTrustProjectServers=true 才放行。
    const mcpTrust = { allowProjectServers: settings.mcpTrustProjectServers === true };
    if (useHubAdapter) {
      try {
        const conns = await loadMcpConnections({ workspacePath: opts.workspacePath }, mcpTrust);
        mcpServers = conns.map((conn) => conn.server.name).filter((name) => name.length > 0);
        if (conns.length > 0) {
          const remoteRegistry = new InMemoryRegistry();
          let total = 0;
          for (const conn of conns) {
            total += registerMcpToolsToHub({
              hub: remoteRegistry,
              mcpConnection: conn,
              serverName: conn.server.name,
            });
          }
          setHubRemoteRegistry(remoteRegistry);
          if (total > 0 && !opts.silent) {
            console.info(chalk.dim(`  🔌 已加载 ${total} 个 MCP 工具 (via hub adapter)`));
          }
        }
      } catch {
        // MCP 加载失败不阻塞
      }
    } else {
      try {
        const mcpTools = await loadMcpTools({ workspacePath: opts.workspacePath }, mcpTrust);
        if (mcpTools.length > 0) {
          registerTools(mcpTools);
          mcpServers = listConfiguredMcpServerNames({ workspacePath: opts.workspacePath }, mcpTrust);
          if (!opts.silent) console.info(chalk.dim(`  🔌 已加载 ${mcpTools.length} 个 MCP 工具`));
        }
      } catch {
        // MCP 加载失败不阻塞
      }
    }
  }

  // P1-5 Computer Hub 集成:flag 启用时把已注册工具同步到 hub(InMemoryRegistry + CompoundResolver)
  // local-shadows-remote 调度;flag 关闭时完全等同原有行为(零回归)
  if (settings.toolHub?.enabled === true) {
    enableToolHub();
  }

  // Plugins 集成:settings.plugins.enabled === true 或外部注入 registry 时,
  // loadPluginsWithContributionAudit + registerAll + runSetups(真实接入,消除死代码)。
  // flag 关闭且未注入时,pluginRegistry=undefined,runToolLoop 内 runPluginHooks 直接 return(零回归)
  let pluginRegistry: PluginRegistry | undefined = opts.pluginRegistry;
  if (!pluginRegistry && settings.plugins?.enabled === true) {
    try {
      const pluginsDir = settings.plugins.pluginsDir ?? path.join(opts.workspacePath, '.ihui', 'plugins');
      // G-728:改调诊断出口。薄封装 loadPlugins() 只把 plugins 递出来,diagnostics 整块丢弃,
      // 坏清单 / 同名弃权今天仍然不会报到人前 —— 与守门 64/70/81/115/138 同型。
      // goal-b49/W2:换成带贡献审计的同一族出口。装载器对每份清单的 `contributes` 逐档裁决,
      // declined(本宿主无落点 / 默认拒)与 unknown-kind(不在词表内)**各占 diagnostics 一条**,
      // 所以人前可见靠的还是下面这条既有派发,不另开通道、不新增环境变量、不升任何档。
      // #12 多版本共存:只有显式配置(multiVersion / versionPins / disabledVersions)才走共存通道,
      // 否则保持原严格出口 —— 同名多份不分版本仍弃权,零回归。
      const pins = settings.plugins.versionPins;
      const disabledVersions = settings.plugins.disabledVersions;
      const multiVersion =
        settings.plugins.multiVersion === true ||
        (pins !== undefined && Object.keys(pins).length > 0) ||
        (disabledVersions !== undefined && disabledVersions.length > 0);
      const policy: PluginVersionPolicy = {};
      if (pins !== undefined) policy.pins = pins;
      if (disabledVersions !== undefined) policy.disabled = disabledVersions;
      const loaded = multiVersion
        ? loadPluginsWithVersionPolicy({ pluginsDir, policy })
        : loadPluginsWithContributionAudit({ pluginsDir });
      const defs = loaded.plugins;
      const diagnostics = loaded.diagnostics;
      // 派发放在 defs.length 判据**之前**:全部清单都坏时 defs 为空,旧形态下"一个都没装上"
      // 反而零行日志,那正是本票要消灭的静默。装载继续(永不抛穿),诊断逐条点名到 logger。
      if (!opts.silent) {
        reportPluginDiagnostics(diagnostics, PLUGIN_CONSOLE_LOGGER);
      }
      if (defs.length > 0) {
        pluginRegistry = new PluginRegistry({ workingDir: opts.workspacePath });
        const registered = pluginRegistry.registerAll(defs);
        if (!opts.silent) {
          console.info(chalk.dim(`  🧩 已加载 ${registered}/${defs.length} 个插件`));
        }
        const failed = await pluginRegistry.runSetups();
        if (failed.length > 0 && !opts.silent) {
          console.warn(chalk.yellow(`  ⚠ ${failed.length} 个插件 setup 失败:${failed.join(', ')}`));
        }
        // 2026-11-19 补:清单 `interfaces[]` 编译出的**接口型工具**必须真的进注册表。
        // 装载器早已把编译结果放在 `loaded.interfaceTools`(判据单源在 interface-tools.ts),
        // 但本处一直没消费 —— 于是"插件装上了、接口工具一枚模型也看不到"(守门 132 那一型)。
        if (loaded.interfaceTools.length > 0) {
          registerTools(loaded.interfaceTools);
          if (!opts.silent) {
            console.info(chalk.dim(`  🔌 插件接口工具 ${loaded.interfaceTools.length} 枚已注册`));
          }
        }
      }
    } catch {
      // 插件加载失败不阻塞 agent 启动
    }
  }

  // 受限工具集裁剪(2026-11-12):在**取工具表这一刻**生效,而不是在调用时拒绝。
  // 工具不存在于 prompt 里,模型就不会尝试调用 —— 这比事后拒绝更可靠。
  // 拼错的模式名会抛错(不静默回退全量):把最危险的默认值塞给以为自己被限制的人是更糟的失效。
  // PTC 的绑定仍要取自全量注册表;广告面只留 run_code,两者不是同一张表。
  const ptcBindingTools = ptcEnabled ? selectPtcBindingTools(listTools()) : [];
  const rawTools = opts.toolExecutorKind === 'ptc'
    ? listTools().filter((tool) => tool.name === PTC_RUN_CODE_TOOL_NAME)
    : listTools();
  const codeModeResult = applyCodeMode(rawTools, opts.codeMode);
  const tools = codeModeResult.allowed;
  if (codeModeResult.mode.id !== 'full' && !opts.silent) {
    console.info(
      chalk.dim(
        `  ${describeCodeMode(codeModeResult.mode)};已隐藏 ${codeModeResult.blocked.length} 个工具`,
      ),
    );
  }
  // goal-b49/Z1 对账腿(五枚 `get*Extensions` 汇总口的生产调用点):
  // 每个声明名逐个问宿主"你到底有没有消费者",吃不下的逐条摊成 warning 走同一条
  // reportPluginDiagnostics —— 工具名**不**并进工具表、命令名**不**并进 slash 表:
  // 声明背后既没有 Tool 实现也没有注册通道,接进去就是一张只被测试喂数据的空壳(AGENTS §0.9 反例)。
  // 对账本身无条件跑(silent 只压人前那一半),否则"静默模式"会把这一格重新变回静默。
  if (pluginRegistry) {
    const declarationFindings = auditDeclarationConsumers(pluginRegistry, {
      toolNames: tools.map((t) => t.name),
      commandNames: getAllSlashNames(),
    });
    if (!opts.silent) reportPluginDiagnostics(declarationDiagnosticsOf(declarationFindings), PLUGIN_CONSOLE_LOGGER);
  }
  const agentsMd = readAgentsMd(opts.workspacePath);
  const skills = loadSkills({ cwd: opts.workspacePath });
  // L5669①:目录快照交给 Skill 工具按名解析;装配即重置已加载集合(新会话不带上次的"已加载")。
  setSkillCatalog(skills);
  if (skills.length > 0 && !opts.silent) {
    console.info(chalk.dim(`  📚 已加载 ${skills.length} 个 skill(/skills 查看,/skill <name> 调用)`));
  }
  // 记忆注入带上字节预算（2026-12-01）：MEMORY.md 涨到几百条时不允许整段撑大系统提示；
  // 超出部分由 formatMemoryForPrompt 的预算档整条省略并留一行说明（不静默丢）。
  const memoryPrompt = loadMemoryForPrompt(opts.workspacePath, 'session-start', {
    maxPromptBytes: DEFAULT_MEMORY_PROMPT_MAX_BYTES,
  });
  if (memoryPrompt.reasons.includes('text-unreadable') && !opts.silent) {
    console.info(chalk.yellow('memory 读不到,不能把它说成没有条目'));
  }
  if (memoryPrompt.entryCount > 0 && !opts.silent) {
    console.info(chalk.dim(`  🧠 已加载 ${memoryPrompt.entryCount} 条 memory(/memory 查看)`));
  }
  // G-427 接线:技能段广告按真实工具表门控(Skill 不在表内 ⇒ 整块不出)
  const skillsText = formatSkillsForPrompt(skills, { toolTable: tools.map((t) => t.name) });
  const memoryText = memoryPrompt.text;
  // AGENTS.md / memory 是**用户仓库与磁盘上的第三方文本**,直接拼进 system prompt 等于让
  // 它们披宿主语气 —— 走登记出口的 reference_data 档(内部过 neutralizeBoundaries 剥冒充标签)。
  // 没有内容时**不记 skipped**:仓库无 AGENTS.md 是常态不是降级,记一行就等于每轮造假噪声
  // (上一票刚把"本轮没到档位"记成 skipped 判为噪声并回退,不得重犯)。
  const agentsMdSection = agentsMd
    ? injectHostSection('context_agents_md', agentsMd, { kind: 'reference_data' })
    : '';
  const memorySection = memoryText
    ? injectHostSection('context_memory', memoryText, { kind: 'reference_data' })
    : '';
  // PTC 的程序面绑定不是工具调用面:模型必须在 run_code 的 SDK 说明里看到它们,
  // 否则只会看到一个没有参数的 run_code,不知道 tools.* 能调什么。
  const ptcSdkSection = ptcEnabled
    ? injectHostSection('context_ptc_sdk', renderPtcSdk(ptcBindingTools, {
        maxBindingCalls: opts.maxPtcToolCalls,
        maxConcurrentCalls: opts.maxPtcConcurrentCalls,
        maxBindingCallsByScope: opts.maxPtcScopeCalls,
        maxConcurrentCallsByScope: opts.maxPtcScopeConcurrentCalls,
        priorityAging: opts.maxPtcPriorityAging,
        maxBindingTimeoutMs: opts.maxPtcBindingTimeoutMs,
        maxTurnBindingCalls: opts.maxPtcTurnCalls,
        maxTurnConcurrentCalls: opts.maxPtcTurnConcurrentCalls,
        typeCheck: opts.ptcRetained !== true,
        retained: opts.ptcRetained === true,
        osSandbox: opts.ptcOsSandbox === true,
        approveBindings: opts.approvePtcBinding !== undefined,
      }), { kind: 'host_directive' })
    : '';
  const extraContext = [agentsMdSection, skillsText, memorySection, ptcSdkSection].filter(Boolean).join('\n\n');
  // 唯一装配路径:模式矩阵过滤工具 → 片段经登记出口注入 → buildSystemPrompt 拼装。
  // revealed 随会话传入(会话局部 Set),命中工具的完整 schema 由 tool_search 直接返回给模型;
  // 本函数的 systemPrompt 只装配一次,不在轮间重建。
  const systemPrompt = composeSystemPrompt({
    welcome: welcomeMode,
    interaction: interactionMode,
    tools,
    extraContext,
    revealed: revealedTools,
  });
  const resolvedSandbox = resolveSandboxOptions(
    settings.sandbox?.profile,
    settings.sandbox ?? {},
  );
  // 79 号票:双轴运行时的唯一装配点。settings 里没写任何档 ⇒ resolveCliPermissionAxisFromSettings
  // 会把 sandbox.profile 填成 DEFAULT_SANDBOX_PROFILE(严档默认),而不是"无限制";
  // 显式 sandboxMode/approvalPolicy/profile 照办;认不出的值落更严一侧并在这里喊出来(不静默)。
  const permissionAxis = resolveCliPermissionAxisFromSettings(settings);
  for (const warning of permissionAxis.warnings) {
    if (!opts.silent) console.warn(chalk.yellow(`  ⚠ ${warning}`));
  }
  const ctx: ToolContext = {
    workspacePath: opts.workspacePath,
    // 受限档把同一份白名单带进执行面:提示面裁掉谁,执行面就拒绝谁。
    // full 档不注入(缺席 = 不做模式闸,嵌入式调用零变化)。
    ...(codeModeResult.mode.id === 'full'
      ? {}
      : { allowedToolNames: new Set(tools.map((tool) => tool.name)) }),
    workspaceRoots: opts.workspaceRoots,
    taskWorkspaceId: opts.taskWorkspaceId,
    confirmDangerous: opts.confirmDangerous,
    allowDangerous: opts.allowDangerous,
    // 热使用上报(2026-11-28):成功调用过的延迟工具升为揭示并刷新 LRU ——
    // 与 tool_search 命中共用同一份 revealed 与同一套预算。
    noteToolUsage: (toolName) => {
      noteRevealedToolUsage(toolName, listTools(), revealedTools);
      // 第四十二轮:同一份"用过"事实再喂给可见面预算 —— 预算不够时优先保住这台会话真在用的工具。
      recordToolSurfaceUsage(toolName);
    },
    // 有审批人否:缺省不传(undefined)⇒ 工具层沿用旧归因(user-declined / no-confirmation-channel)。
    approverAvailable: opts.approverAvailable,
    // G-212:这里原来写作 `settings.sandbox ? {…} : undefined` —— 首跑/无 settings.json 的会话
    // 走的是 V1 `loadSettings()`(它不并 DEFAULT_SETTINGS),`sandbox` 整块缺失 ⇒ ctx.sandbox
    // 为 undefined ⇒ 白名单/凭据 env 屏蔽**一律不生效**,而默认档早已是严档 'limited'。
    // 现在无条件按 resolveSandboxOptions 的结算注入:缺配置即默认档(唯一默认源 DEFAULT_SANDBOX_PROFILE),
    // 用户在配置里显式写的宽松档与显式 opts 仍逐字照办(本行不替用户收权)。
    sandbox: {
      commandAllowlist: resolvedSandbox.commandAllowlist,
      blockedEnvVars: resolvedSandbox.blockedEnvVars,
      allowedPaths: [...(resolvedSandbox.allowedPaths ?? []), ...(opts.additionalRoots ?? [])],
    },
    // 双轴(79 号票):写面/命令面/审批面的运行闸,判据在 @ihui/types,本处只注入生效对。
    permissionAxis,
    folderTrust: settings.folderTrust,
    permissions: opts.permissions,
    permissionMode: opts.permissionMode,
  };

  return {
    systemPrompt,
    ctx,
    skills,
    memory: memoryPrompt.entries,
    pluginRegistry,
    mcpServers,
    ...(resolvedMarkdownPersonas && Object.keys(resolvedMarkdownPersonas).length > 0
      ? { markdownPersonas: resolvedMarkdownPersonas }
      : {}),
  };
}

export interface RunToolLoopOptions {
  modelId: string;
  /** 模型通道;缺省 platform。号池模型走统一入口的 pool 腿,平台模型走原链路。 */
  modelChannel?: 'platform' | 'pool';
  messages: ChatMessage[];
  ctx: ToolContext;
  maxIterations: number;
  /**
   * 单批工具并行上限;缺省读 `IHUI_MAX_PARALLEL_TOOL_CALLS`(默认 10,1=串行)。
   * 每个批次开始前重算 —— 已在飞的批次不追改,下一批生效。
   */
  maxParallelToolCalls?: number;
  /**
   * 原生 function calling 的 `tool_choice`。缺省**不写进请求体**(与改动前逐字节同请求);
   * `'required'` = 本轮必须调工具,对象形 = 必须调指定那一枚。
   * 只在携带 tools 时才生效(prompt 降级模式下无意义)。
   */
  toolChoice?: ToolChoice;
  /**
   * 原生请求体的 `parallel_tool_calls`。缺省不写（provider 默认值接管）；
   * 显式 false = 逼模型一次只发一枚调用，true = 明确允许并行。
   */
  parallelToolCalls?: boolean;
  /** 单程序绑定调用总上限;缺省 1000，超限 abort。 */
  maxPtcToolCalls?: number;
  /** 一个 agent 回合内多个 run_code 共享的绑定调用总上限;缺省不设回合闸。 */
  maxPtcTurnCalls?: number;
  /** 单程序同时在飞的绑定调用上限;缺省 10，超出排队。 */
  maxPtcConcurrentCalls?: number;
  /** 命名空间/成员级绑定调用配额;未知范围在启动前报 invalid_arguments。 */
  maxPtcScopeCalls?: readonly PtcBindingCallQuota[];
  /** 命名空间/成员级绑定并发配额;未知范围在启动前报 invalid_arguments。 */
  maxPtcScopeConcurrentCalls?: readonly PtcBindingConcurrencyQuota[];
  /** 排队老化上限;0 关闭,1..10 逐轮加有效优先级。 */
  maxPtcPriorityAging?: number;
  /** 单个绑定调用的墙钟上限;0 关闭,缺省 30000,最大 600000。 */
  maxPtcBindingTimeoutMs?: number;
  /** 一个 agent 回合内所有 run_code 共享的绑定并发上限;缺省不设回合并发闸。 */
  maxPtcTurnConcurrentCalls?: number;
  /** 绑定调用前的审批钩子;缺省只读绑定直接放行,宿主可注入人工/策略审批。 */
  approvePtcBinding?: PtcBindingApprover;
  /** 保留式 REPL/Script;缺省 false(每次 run_code 新进程,不保留变量)。 */
  ptcRetained?: boolean;
  /** Windows AppContainer 内核沙箱;缺省 false。 */
  ptcOsSandbox?: boolean;
  /** AppContainer worker 根目录;缺省 %ProgramData%\IHUI-AI\PTC。 */
  ptcOsSandboxRoot?: string;
  /** 工具执行器接缝;缺省 native。PTC 有独立实现,但默认不选中。 */
  toolExecutor?: ToolExecutor;
  /** 执行器模式;ptc 时 runToolLoop 自建只读绑定执行器,并把广告面收口到 run_code。 */
  toolExecutorKind?: ToolExecutorKind;
  signal?: AbortSignal;
  /** 关联会话 ID(用于 hook 埋点传递) */
  sessionId?: string;
  /**
   * 测试/嵌入式调用用的配置覆盖（浅合并到 loadSettings 结果）。
   * 生产 CLI 不传，行为与改动前一致；真实模型 A/B 用它隔离用户全局配置。
   */
  settingsOverride?: Partial<Settings>;
  onDelta?: (delta: string) => void | Promise<void>;
  /**
   * F-127:本段已 emit 的增量作废信号。采样被判可重试、重新发起之前触发一次,
   * 渲染层据此回滚上一段未完成的文本(重发从零生成,不回滚会叠成"旧前缀 + 新全文")。
   * 可选:未传时零开销,既有调用方行为不变。
   */
  onDeltaReset?: () => void | Promise<void>;
  onToolCall?: (name: string, args: Record<string, unknown>) => void | Promise<void>;
  /**
   * G-109:第三个入参是**已有**的有界 display 投影(未触发裁剪时为 undefined)。
   * 它只供人读面与持久化 metadata 使用;`output` 仍是喂模型的那一份,一字未动。
   */
  onToolResult?: (
    name: string,
    success: boolean,
    output: string,
    display?: ToolResultDisplaySource,
    /**
     * 失败原因(缺席 = 本次成功或提供方没给原因)。模型侧那一份由 `formatToolResult`
     * 回灌(index.ts:933 的 `错误: …`),这一维是给**转录与事件面**的:自主班次死后只有
     * 读回 `success:false` + 空 `output` 时,归因只能靠猜工具名(实测一夜两次栽在这)。
     */
    error?: string,
  ) => void | Promise<void>;
  /**
   * WP-8③ —— 执行**前**声明的硬性指标。非空即进入 goal 模式:循环自宣完成
   * (`end_turn`)必须先过一次独立校验,未通过 / 未判定的档会被改写,
   * 绝不带着 `end_turn` 交账。不声明 = 现有全部调用方行为逐零差异。
   */
  goalCriteria?: GoalHardCriterion[];
  /** goal 原文(送进校验轮,与执行者自述并列作对照) */
  goal?: string;
  /** 校验请求的注入点(测试与"校验端不在本机"的部署);缺省走 api-client 的 ai-service 出口 */
  requestGoalVerification?: (req: GoalVerifyRequest) => Promise<unknown>;
  /** 结论到达调用方的出口 —— §8 要求"落到用户可见处",不是只进日志 */
  onGoalVerification?: (v: GoalVerification) => void | Promise<void>;
  onIteration?: (count: number, max: number) => void | Promise<void>;
  onError?: (message: string) => void | Promise<void>;
  /** 模型推理过程增量(reasoning/thinking)回调 — 透传 api-client 的 onReasoning,未传时零开销 */
  onReasoning?: (delta: string) => void | Promise<void>;
  /** 执行计划快照(plan_updated)回调 — 透传 api-client 的 onPlanUpdate,REPL 借此驱动实时任务状态行 */
  onPlanUpdate?: (event: PlanUpdateEvent) => void;
  /** D34 上下文注入交代 — 透传 api-client 的同名回调(签名直接取,避免与本端重抄漂移) */
  onInjectionApplied?: NonNullable<StreamChatOptions['onInjectionApplied']>;
  /** D39 上游重试交代 — 同上 */
  onRetryScheduled?: NonNullable<StreamChatOptions['onRetryScheduled']>;
  /** #11 引用溯源 — 同上 */
  onCitations?: NonNullable<StreamChatOptions['onCitations']>;
  /** D106 引导交代(steer) — 透传 api-client 的 onSteer,REPL 借此打印"引导已生效"一行 */
  onSteer?: NonNullable<StreamChatOptions['onSteer']>;
  /** 额度分档告警(budget) — 同上,REPL 据此打印"今日用量较高/即将耗尽"一行 */
  onBudget?: NonNullable<StreamChatOptions['onBudget']>;
  /** 上下文自动压缩(compaction) — REPL 据此打一行"已压缩 A→B"(与 onBudget 同一出口) */
  onCompaction?: NonNullable<StreamChatOptions['onCompaction']>;
  /** 子代理活动流水 — REPL 打一行(CLI 无卡片宿主,与 onBudget 同一出口) */
  onSubagentSpawn?: NonNullable<StreamChatOptions['onSubagentSpawn']>;
  onSubagentProgress?: NonNullable<StreamChatOptions['onSubagentProgress']>;
  onSubagentEnd?: NonNullable<StreamChatOptions['onSubagentEnd']>;
  /** 终端任务开始 — 与 onTerminalDelta 同一出口(那边已在用 noteLine) */
  onTerminalStart?: NonNullable<StreamChatOptions['onTerminalStart']>;
  /** 终端任务结束 — 与 onTerminalStart/onTerminalDelta 同一出口(补齐该族的收尾帧) */
  onTerminalEnd?: NonNullable<StreamChatOptions['onTerminalEnd']>;
  /** AI 主动提问(阻塞式) — CLI 用内联提示收集答案,与 onBudget 同一出口 */
  onQuestion?: NonNullable<StreamChatOptions['onQuestion']>;
  /** 提问结算(answered/timeout/withdrawn/interrupted) — 按 questionId 精确清理提示 */
  onQuestionResolved?: NonNullable<StreamChatOptions['onQuestionResolved']>;
  /** 模型降级交代 — 换用备用模型时打一行(与 onRetryScheduled 同一族:都是"用户该知道但看不见") */
  onFallback?: NonNullable<StreamChatOptions['onFallback']>;
  /** 工具汇总与委托 — CLI 打一行(无卡片宿主,与 onBudget 同一出口) */
  onToolSummary?: NonNullable<StreamChatOptions['onToolSummary']>;
  onToolDelegate?: NonNullable<StreamChatOptions['onToolDelegate']>;
  /** 截断交代(done 帧的 finishReason) — 达到长度上限时打一行 */
  onFinishReason?: NonNullable<StreamChatOptions['onFinishReason']>;
  /**
   * 差距① 第 ① 腿(2026-11-13):本轮发送的稳定输入 ID。
   * 服务端 `if req.inputId:` 才发 admission 帧 ⇒ 不带则本端永远收不到回执。
   * 由 REPL 用共享 `createInputId()` 生成(端内不造第二源)。
   */
  inputId?: string;
  /**
   * 差距① 第 ③ 腿(2026-11-13):发送准入回执。
   * REPL 侧接到既有 `statusLine.noteLine`(与 onBudget/onRetryScheduled 同一出口),
   * 不新立 UI —— CLI 本身就是终端,不需要卡片宿主。
   */
  onSendAdmissionReceipt?: NonNullable<StreamChatOptions['onSendAdmissionReceipt']>;
  /** G-815976 流式中断标记帧(partial_done) — 透传 api-client 的 onPartialDone,未传时由 sampleWithRetry 落默认 stderr 警告一行 */
  onPartialDone?: NonNullable<StreamChatOptions['onPartialDone']>;
  /** D19 终端实时输出增量(terminal_delta) — 透传 api-client 的 onTerminalDelta,未传时零开销(与 onPlanUpdate 同一条纪律) */
  onTerminalDelta?: NonNullable<StreamChatOptions['onTerminalDelta']>;
  /** D151 命令等待键盘输入(terminal_interaction) — 透传 api-client 的 onTerminalInteraction,未传时零开销(同上) */
  onTerminalInteraction?: NonNullable<StreamChatOptions['onTerminalInteraction']>;
  /** 模型上下文窗口大小(tokens)。达 85% 自动压缩到 60%,默认取当前模型容量 getModelContextCapacity(modelId)(G-916940③④:引用唯一容量出口,不再写字面量)。 */
  contextLimit?: number;
  /** 是否启用 plan 强制阻断(配合 planApproved 控制) */
  planFirst?: boolean;
  /** 欢迎模式(--welcome-mode;缺省 code)。仅影响 system prompt 片段与工具面,不影响权限链。 */
  welcomeMode?: string;
  /** 交互模式(--interaction-mode;缺省按 planFirst → plan,否则 craft)。同上,只管提示面。 */
  interactionMode?: string;
  /** plan 是否已被批准;true 时跳过阻断,允许工具执行。P0-C 修复后仅由真实审批来源置 true */
  planApproved?: boolean;
  /**
   * P0-C(2026-09-17 立):plan 审批回调 — LLM 输出 plan 块时调用,返回 true=批准执行。
   * REPL 传入 inquirer 交互确认;ACP 可转发 IDE 审批请求;返回 false 视为用户拒绝(要求 LLM 重新规划)。
   */
  onPlanApproval?: (plan: string) => boolean | Promise<boolean>;
  /**
   * P0-C(2026-09-17 立):显式自动批准 plan(危险,默认 false)。
   * 为 true 时跳过审批门直接进入执行(bypassPermissions 权限模式等价于 true)。
   * 非交互且无 onPlanApproval 回调时:默认 fail-fast,stopReason='plan_approval_required'。
   */
  autoApprovePlan?: boolean;
  /** LLM 采样参数(透传到 streamChat) */
  sampler?: SamplerSettings;
  /** 累计成本上限(美元)。超过后 stopReason='budget_limited'。与 AGENTS.md 第 9 节 goal 模式 budget 语义对齐 */
  maxCostUsd?: number;
  /**
   * 成本审批上下文(2026-11-12 接线)。**不传则行为与引入前逐字相同**(到点硬停)。
   *
   * 传了才走 `decideCostApproval` 的五档判定:
   *   proceed  → 继续(即使已超 maxCostUsd,因为审批放行)
   *   held     → 暂停等待审批(stopReason='budget_limited',但 endReason 记 awaiting)
   *   refused  → 停止(余额不足或明确驳回)
   *   unjudged → **按原硬停处理**(量不到就不放行 —— 失效方向恒为保守)
   *
   * 为什么设计成可选:CLI 单次循环拿不到余额与审批结论;强制作参数会让所有
   * 既有调用方都要改。可选注入既能让需要审批的场景用上,又不破坏现有行为。
   */
  /**
   * 自动复审策略(2026-11-12)。**默认关闭** —— 打开会让每次编辑后跑诊断,
   * 在大仓里会把编辑变成分钟级。开启与否必须由用户显式决定。
   */
  reviewPolicy?: ReviewPolicy;
  /**
   * 是否在 reviewDue 时**真的执行**诊断(tsc + eslint)。
   * 默认 false —— 诊断要起子进程,在大仓里可达数十秒;只能由调用方显式开启。
   * 开启时,结果按「只报新增」判定并回传 `review`。
   */
  reviewExecute?: boolean;
  costApproval?: {
    /** 该动作是否强制审批(来自权限/计费策略) */
    mandatory: boolean;
    /** 策略的失败模式;只有 'requireApproval' 才真正要求审批 */
    failureMode: string;
    /** 费用类别 */
    category: string;
    /** 当前余额(美元);null = 未测量 */
    balance: number | null;
    /** 已获审批结论;null = 尚未有人审批 */
    decision: 'approved' | 'rejected' | null;
  };
  /**
   * P0-2 Interject:drain pending interjection buffer。
   * 灵感来源:参考行业 Agent 框架的 `x.ai/interject` 扩展方法。
   * 语义:在 agent 运行中,用户可向 buffer 追加新指令;runToolLoop 在每轮迭代开始 + end_turn 时 drain,
   * 把累积的 interjection 作为新 user 消息追加(不取消当前回合,而是让 LLM 下一轮处理)。
   * 回调实现应返回并清空 buffer(每次调用返回当前累积内容,然后清空)。
   *
   * P0-4 扩展:支持 image content block(多模态),drain 时图片块转为文本占位符
   * (当前 streamChat 仅支持 content: string,后续支持多模态时可改为原生传递)。
   */
  drainInterjections?: () => InterjectionBlock[];
  /** Plugins 注册表(可选)— 若传入,在工具调用前后触发 preToolCall/postToolCall 钩子点 */
  plugins?: PluginRegistry;
  /** Plan Machine 状态机(可选)— 若传入,gathering 状态阻断工具执行 */
  planMachine?: PlanMachine;
  /**
   * P2-1 fsnotify 文件监听源(可选)— 若传入,每轮迭代把最近 60s 文件变更注入 user 消息。
   * 让 LLM 感知工作区外部编辑(IDE/编辑器/ci 等触发的文件变更)。
   */
  fsEventSource?: FsEventSource;
  /**
   * P2-5 UsageLedger(可选)— 若传入,每轮迭代后记录 token 使用(prompt + completion + cost)。
   * 调用方可通过 ledger.history / getChatState / isOver*Budget 查询详细使用情况。
   * 不传入时使用内部临时实例(结果通过 usage 字段返回,无历史记录)。
   */
  usageLedger?: UsageLedger;
  /**
   * 上下文有效性守卫(压缩真值复测 / 快速回填熔断 / 溢出整组丢弃)。
   * 不传则内部按 contextLimit 建一个;注入用于测试断言"熔断真的让循环停了",
   * 以及 REPL/headless 在会话恢复时把上一轮的 latch 带回来。
   */
  contextGuards?: ContextGuards;
  /** 守卫熔断诊断出口(面向用户;每轮挂起都会回调一次) */
  onContextDiagnostic?: (diagnostic: string) => void;
  /**
   * 流式期工具账本快照(每轮流读完时回调一次)。
   * 恢复路径据此判断"上一轮哪些工具确实发出去了",避免断流后重放造成重复副作用。
   */
  onToolLedgerSnapshot?: (snapshot: LedgerSnapshot) => void;
  /**
   * D113(2026-09-27)文件写类工具的**流中 diff 预览**帧(本端本地派生,一次调用一批)。
   *
   * 为什么本端要自己派生:CLI 的工具在进程内执行,服务端 `llm.py` 的 `tool-delta`
   * 发帧路径对本端**永远不会发生**(本端不携带 `agentTools`)。要让"执行前先看一眼
   * 将要写入什么"在四端同形,只能把服务端那套派生规则在本地复算一份 ——
   * 唯一出口 `tools/file-edit-preview.ts`,算法/预算与服务端逐语义对齐,
   * 并由 `apps/cli/tests/file-edit-preview-parity.test.ts` +
   * `apps/ai-service/tests/test_file_edit_preview_parity.py` 两把尺子钉住。
   * 载荷形状与 `@ihui/api-client` 的 `ToolDeltaEvent` 一致,故渲染端与 web/RN/小程序
   * 共用同一条状态语义(按 toolCallId 整帧覆盖、落终态即清除)。
   */
  onToolDeltaFrames?: (events: ToolDeltaEvent[]) => void | Promise<void>;
  /**
   * 压缩动作注入点(默认走 decideCompaction)。
   * 存在的必要:熔断的价值是"真的不再自动压缩",而按默认路径跑没法从外部观察到
   * "这一轮到底调没调压缩"。留出这个接缝后,该结论可以由测试直接数调用次数钉死。
   */
  compactContext?: (
    messages: ChatMessage[],
    ctx: { turnIndex: number; lastActivityAtMs?: number },
  ) => Promise<CompressionResult>;
  /**
   * L1-4(2026-07-25 立):跨会话记忆用户 ID。
   * 若传入,doom_loop 首轮 alert 触发时会 fire-and-forget 调 ai-service POST /api/memory/procedural,
   * 把失败模式沉淀为 procedural memory,让 agent 未来能规避相同陷阱(对齐 Hermes Agent 反思沉淀)。
   */
  userId?: string;
  /**
   * 原生 function calling 支持(2026-08-31 新增):
   *   - true:provider 明确支持 tools,原生 schema 下发 + SSE tool-call 事件解析
   *   - false:完全走 prompt 正则路径(不携带 tools)
   *   - 'auto' / undefined:先携带 tools 探测,provider 拒绝("not supported")时自动降级 prompt 模式
   */
  providerSupportsTools?: boolean | 'auto';
  /**
   * 零推进收口闸(只有 `runAgent` 在无头单次执行时置 true;交互式 REPL 不传)。
   *
   * 判据 = 本轮 `toolCalls.length === 0` **且** 本轮正文 `trim() === ''` —— 模型既没动手
   * 也没说话。置 true 时先注入一条提醒**补救一次**,仍未推进 ⇒ 收口 `stopReason='no_progress'`
   * (退出码 3)。不传 ⇒ 空回复照旧 `end_turn`(交互里模型空回一句不该把 REPL 判成错误退出)。
   */
  failOnNoProgress?: boolean;
}

/**
 * 零推进补救提示(**只注入一次**,内容即判据的一部分,改写它等于改语义)。
 *
 * 两个分支都点到:未完成 ⇒ 继续做;确已完成 ⇒ 写出结论与依据 —— 否则模型很可能把
 * "被推一把"理解成"再确认一遍我确实做完了"然后继续什么都不说。
 */
export const ZERO_PROGRESS_REMEDY_PROMPT =
  '你这一轮既没有调用工具，也没有任何正文。现在必须立刻做一件事，二选一：(A) 发一个 write_file 或 edit_file 工具调用，把已经能确定的改动写下去，哪怕只改一行——不要再解释、不要再计划、不要再只读；(B) 若确实无法改动，就写出「本票无法完成」及具体原因（只要有正文就属于正常退出，不算空转）。不允许既不调用工具也不写字。';

/** 补救次数上限(有界:1 次。再空就是空转,不该继续烧 token) */
export const MAX_ZERO_PROGRESS_REMEDIES = 1;

/**
 * 零推进判据(纯函数,正反两面的唯一出口)。
 *
 * 只看两个事实:本轮工具调用数为 0、本轮正文 trim 后为空。**任一不满足都不是零推进** ——
 * 有工具调用说明 turn 在推进,有正文说明模型至少给了说法(哪怕只是一句"我做不到",
 * 那也是可审计的产出,不该被改判成失败)。
 */
export function isZeroProgressRound(toolCallCount: number, text: string): boolean {
  return toolCallCount === 0 && text.trim() === '';
}

/** pattern 外发长度上限:超出即截断并在 stderr 点名(不得静默) */
const DOOM_LOOP_PATTERN_MAX_LEN = 256;

// ==================== D113 流中预览的"配对与清场"桥(2026-09-27 三面接线)====================
//
// 派生算法/取键顺序/截断预算**只有一份**,住在 `tools/file-edit-preview.ts`(与服务端
// llm.py 逐语义对齐,由 file-edit-preview-parity.test.ts 钉住)。本桥不重新派生任何文本,
// 只回答两个"只有跑起来才知道"的问题:
//   ① 一批帧属于哪一次工具调用(事件流里没有 toolCallId 可对齐,只能按**工具名**配对
//      第一个仍在场的 —— 与 repl.ts 同一理由:按下标对齐会整体错位一格);
//   ② 落终态/流中断时,哪些预览必须被清掉(预览不得与结果同屏,也不得被读成结果)。
//
// 为什么 headless(agent.ts)与 agent-core **共用这一份**而不是各写十行:
// 两处算同一件事必漂移是本仓记过最多次的失效型,而这一型 typecheck 完全不红
// (两边都能编译过,只是行为分了家)。ACP 面刻意**不走本桥** —— 它有自己的一套
// toolCallId 空间(协议卡 id),终态由 `tool_call_update` 覆盖同 id 完成,
// 见 acp/server.ts 的 planAcpPreviewUpdate。
//
// "running" 判据同样取自唯一出口 `pickToolDeltaPreviewText`(本桥只在卡还开着时出帧,
// 故 running 恒真;留该出口是为了让"空累积文本不出帧"这一条不出现第二份写法)。

/** 一条已出帧、尚未落终态的预览(结构与 repl.ts 的 openPreviews 同形) */
interface OpenToolDeltaPreview {
  toolCallId: string;
  toolName: string;
}

/** 帧事实:哪次工具调用的哪一帧(各面映射成自己的事件形状) */
interface ToolDeltaFrameFacts {
  toolName: string;
  event: ToolDeltaEvent;
}

/** 清场事实:该 toolCallId 的预览已作废(终态或中断) */
interface ToolDeltaSettleFacts {
  toolName: string;
  toolCallId: string;
}

interface ToolDeltaBridge {
  /** 记录最近一次 onToolCall 的工具名 —— 帧与它同一次派发内同步到达,故即本批帧的主人 */
  noteToolCall(toolName: string): void;
  /** 一批本地派生帧 → 要逐条发出的帧事实(非写类工具/空 id → 空数组,不发空帧) */
  onFrames(events: readonly ToolDeltaEvent[]): ToolDeltaFrameFacts[];
  /** 某工具落终态 → 该清的预览(按名配对;该工具没出过帧则 null,不发幽灵 clear) */
  settle(toolName: string): ToolDeltaSettleFacts | null;
  /** 流中断/报错 → 全部作废并点名(留在账上的预览会被读成"已经写成这样了") */
  abort(): ToolDeltaSettleFacts[];
  /** 只读探针:当前仍持有预览的 toolCallId(测试用来证明"终态确实清了") */
  heldIds(): string[];
  /** 底层 store(唯一状态源;不得在桥外另建一份) */
  readonly store: ToolDeltaPreviewStore;
}

export function createToolDeltaBridge(): ToolDeltaBridge {
  const store = createToolDeltaPreviewStore();
  const open: OpenToolDeltaPreview[] = [];
  let lastToolName = '';
  return {
    noteToolCall(toolName) {
      lastToolName = toolName;
    },
    onFrames(events) {
      const facts: ToolDeltaFrameFacts[] = [];
      for (const event of events) {
        // 空 toolCallId 丢弃(与 web/RN/小程序"空 id 不入 store"同一条纪律)
        if (!store.apply(event)) continue;
        const text = pickToolDeltaPreviewText({
          running: true,
          preview: store.get(event.toolCallId),
        });
        if (text === null) continue;
        if (!open.some((p) => p.toolCallId === event.toolCallId)) {
          open.push({ toolCallId: event.toolCallId, toolName: lastToolName });
        }
        facts.push({ toolName: lastToolName, event });
      }
      return facts;
    },
    settle(toolName) {
      const idx = open.findIndex((p) => p.toolName === toolName);
      if (idx === -1) return null;
      const [settled] = open.splice(idx, 1);
      if (!settled) return null;
      store.clear(settled.toolCallId);
      return { toolName, toolCallId: settled.toolCallId };
    },
    abort() {
      const all = open.map((p) => ({ toolName: p.toolName, toolCallId: p.toolCallId }));
      store.clearAll();
      open.length = 0;
      return all;
    },
    heldIds() {
      return store.ids();
    },
    store,
  };
}

// ==================== 工具账本 → 服务端审计链(86A 接线,2026-09-28)====================
//
// 快照出口 `onToolLedgerSnapshot` 此前生产面零消费者(唯一实现方是测试)= "记了
// 但没人取",工具调用从未进入审计链。本函数是那个**生产消费者**:每轮快照经
// stream-tool-ledger.ts 的写入源投影(fingerprint 作入参摘要,不落 args 原文),
// 走 @ihui/api-client 的 `fetchApi`(自动带 Authorization/X-Requested-With,
// 续期由 fetchApi 单例负责)POST 到 apps/api 的审计摄入入口。
//
// 三条不可漂的口径:
// 1. **请求体不带任何身份字段** —— 属主由服务端从令牌主体取(request.userId),
//    服务端摄入函数(zod strict)会直接拒掉带 userId/user_id 的 body;
// 2. **失败必须可见** —— 非 2xx / 网络错都写 stderr;401/4xx 只回 status 与
//    errorCode,不回显服务端响应体(凭据面纪律,同守门 67 的取向);
// 3. **未登录不是失败** —— 审计事件须有主体,无 token 时跳过且不打扰。
// 404(摄入路由尚未接线)只喊一次并停止本进程重试:每轮都喊等于制造恒常噪声,
// 而原因已经报过;该等待项登记在交付报告,不由这里静默消化。

/** apps/api 侧审计摄入端点(挂载 routes 接线是 86A 的登记余项,见函数头注释) */
export const TOOL_LEDGER_AUDIT_INGEST_PATH = '/api/cli/audit/tool-invokes';

let toolLedgerAuditIngestMissing = false;

/** 仅测试用:重置"404 停止重试 / 出口缺失只喊一次"的模块级状态。 */
export function __resetToolLedgerAuditStateForTest(): void {
  toolLedgerAuditIngestMissing = false;
  __resetAuditIngestClientWarnForTest('tool-ledger-audit');
}

/**
 * 把一轮工具账本快照上报到服务端审计链(fire-and-forget 由调用方决定;
 * 本函数自身 await,以便测试 await 到落定再断言)。
 */
export async function reportToolLedgerSnapshotToAudit(snapshot: LedgerSnapshot): Promise<void> {
  if (toolLedgerAuditIngestMissing) return;
  const client = resolveAuditIngestClient('tool-ledger-audit');
  if (!client) return;
  // 未登录:没有可归属的主体,跳过(这不是上报失败,不产生噪音)。
  if (!client.hasToken()) return;
  const { ingest, dropped } = buildToolLedgerAuditIngest(snapshot);
  if (dropped > 0) {
    // 截断必须喊出来:静默变短等于伪造完整性。
    process.stderr.write(
      chalk.yellow(`[tool-ledger-audit] facts truncated: dropped=${dropped} (turn=${ingest.turn})\n`),
    );
  }
  if (ingest.facts.length === 0) return;
  const res = await client.post<{ recorded: number; failed: number }>(TOOL_LEDGER_AUDIT_INGEST_PATH, {
    method: 'POST',
    body: JSON.stringify(ingest),
  });
  if (res.success) return;
  if (res.status === 404) {
    toolLedgerAuditIngestMissing = true;
    process.stderr.write(
      chalk.yellow(
        `[tool-ledger-audit] ingest endpoint not mounted (404 ${TOOL_LEDGER_AUDIT_INGEST_PATH}); audit reporting disabled for this process\n`,
      ),
    );
    return;
  }
  // 其余失败每轮都报(不静默 catch 后当成功);刻意只回显 status/errorCode,
  // 不把服务端 error 文本转写进 stderr(响应体可能携带任意上游内容)。
  process.stderr.write(
    chalk.yellow(
      `[tool-ledger-audit] report failed status=${res.status ?? 'network'}${res.errorCode ? ` code=${res.errorCode}` : ''} (turn=${ingest.turn})\n`,
    ),
  );
}

// ==================== 审批决策 → 服务端审计链(86H 接线,2026-09-28)====================
//
// 事实本体与"带审计的闸门包装器"住 tools/danger-gate-audit.ts —— 落链站点有五个
// (runAgent / repl / acp / agent-core / subagent),其中三个在 tools/acp/server 层,
// 让它们反向 import commands/agent.js 会造出 agent → tools/index → subagent → agent 的
// 循环;而"一个决策怎么变成一行审计"绝不允许写五份。本文件只留 runAgent 那一站的构造。
/**
 * runAgent 的危险闸门工厂(86H)。
 *
 * 落链本体在 `createAuditedDangerGate`(五个站点共用一份实现),本工厂只加 runAgent
 * 这一站自己的 console 提示。导出它的原因是可测性:「结构化输出档案(silent)下仍必须
 * 落链」这一条只能用行为断言钉 —— 拿文本顺序判会在任何一次加注释或加分支时自己咬自己
 * (闸门闭包的收尾 `});` 本身就含 `})`,brace matching 先在这里错过一次)。
 */
export function buildAgentDangerGate(opts: {
  allowDangerous: boolean;
  /** true = 结构化输出档案:console 静音,但审计事实照落 */
  silent: boolean;
  sessionId?: string | null;
}): DangerGate {
  return createAuditedDangerGate({
    allowDangerous: opts.allowDangerous,
    // 对 createDangerGate 恒传 silent:true —— 提示由下面的 onDecision 自己发,
    // 于是"关提示"与"关落链"两件事被物理分开(落链在包装器里,先于这段判序)。
    silent: true,
    auditSessionId: opts.sessionId,
    onDecision: ({ route, tool, args }) => {
      if (opts.silent) return;
      if (route === 'flag') {
        console.info(
          chalk.yellow(`  ⚠ 自动允许危险操作: ${tool.name} ${JSON.stringify(args).slice(0, 100)}`),
        );
      } else if (route === 'denied') {
        console.error(chalk.red(`  ✗ 危险操作被拒绝(需 --allow-dangerous): ${tool.name}`));
      }
    },
  });
}

/**
 * L1-4(2026-07-25 立):fire-and-forget 把 doom_loop 失败模式沉淀到 procedural memory。
 *
 * 调用 ai-service POST /api/memory/procedural 端点:
 * - pattern: `doom_loop:<toolName>:<inputHash>`(unique 反模式标识;inputHash 段为
 *   定长 SHA-256 hex,2026-09-27 起不再是入参原文 —— 原文含文件路径/正文/命令行,
 *   曾随本 pattern 明文 POST 到服务端长期落库)
 * - success: false
 * - metadata: { source, repeatCount, message, suggestion, workspaceDigest, sessionId }
 *   （`workspaceDigest` 而非 workspacePath：2026-09-27 起绝对路径不再出机 —— 它含用户名与
 *   目录结构，而服务端对 `metadata.workspacePath` 零读者，明文本就没有存在的理由）
 *
 * 失败不阻塞(opts.userId 未传 / 网络故障 / 端点 404 等):由调用方 catch 后 stderr 输出。
 *
 * 对齐 Hermes Agent 反思沉淀:agent 检测到死循环后,把失败模式写入 procedural memory,
 * 下次调用工具前可 recall 到这条反模式,主动规避相同陷阱。
 */
export async function persistDoomLoopProcedural(
  opts: RunToolLoopOptions,
  alerts: DoomLoopAlert[],
): Promise<void> {
  if (!opts.userId) return;
  const config = loadConfig();
  const baseUrl = (config.apiUrl || 'http://localhost:8803').replace(/\/+$/, '');
  for (const alert of alerts) {
    // pattern 只由「前缀 + 工具名 + 摘要」构成,不得含任何入参原文:
    // - inputHash 段自 2026-09-27 起为定长 SHA-256 hex(doom-loop-detector.ts hashInput)
    // - toolName/inputHash 仍统一过 redactSecrets 兜底(工具名字段理论上可携带
    //   路径/凭据形态文本;hex 段不含分隔符,脱敏对其为恒等变换)
    // - 前缀 `doom_loop:<toolName>:` 的格式逐字保留(服务端/召回侧按它匹配)
    const safeToolName = redactSecrets(String(alert.toolName ?? ''));
    const safeInputHash = redactSecrets(String(alert.inputHash ?? ''));
    let pattern = `doom_loop:${safeToolName}:${safeInputHash}`;
    if (pattern.length > DOOM_LOOP_PATTERN_MAX_LEN) {
      // 截断必须喊出来:静默变短等于悄悄改了去重键,比超长更危险
      process.stderr.write(
        chalk.yellow(
          `[doom-loop] pattern 超长已截断:${pattern.length} > ${DOOM_LOOP_PATTERN_MAX_LEN} 字符(tool=${safeToolName.slice(0, 60)})\n`,
        ),
      );
      pattern = pattern.slice(0, DOOM_LOOP_PATTERN_MAX_LEN);
    }
    const body = {
      user_id: opts.userId,
      pattern,
      tool_name: alert.toolName,
      success: false,
      metadata: {
        source: 'doom_loop_detector',
        repeatCount: alert.repeatCount,
        message: alert.message,
        suggestion: alert.suggestion,
        // 绝对路径含用户名与目录结构,而服务端对这一格零读者 ⇒ 只发摘要,不发路径
        workspaceDigest: createHash('sha256')
          .update(String(opts.ctx.workspacePath ?? ''))
          .digest('hex'),
        sessionId: opts.sessionId ?? null,
      },
    };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(`${baseUrl}/api/memory/procedural`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * P0-4 Interjection 内容块:支持文本 + 图片(参考行业 Agent 框架的 interject image content block)。
 * - 文本块:直接作为 user 消息内容
 * - 图片块:base64 编码 + mediaType,drain 时转为文本占位符(因 streamChat 暂不支持多模态)
 */
export type InterjectionBlock =
  | { type: 'text'; text: string }
  | {
      type: 'image';
      source: { type: 'base64'; mediaType: string; data: string };
      altText?: string;
    };

/**
 * P0-4 把 interjection 块数组转为 LLM 可消费的文本(当前 streamChat 仅支持 content: string)。
 * - 文本块:直接拼接
 * - 图片块:转占位符 `[图片: <altText 或 mediaType>, <N> bytes base64]`
 * - 兼容旧 API(plain string):直接拼接(P0-2 旧测试使用)
 * 后续 streamChat 支持多模态时,可改为返回 ContentBlock[] 原生传递。
 */
function formatInterjectionBlocks(blocks: ReadonlyArray<InterjectionBlock | string>): string {
  return blocks
    .map((b) => {
      if (typeof b === 'string') return b;
      if (b.type === 'text') return b.text;
      const label = b.altText ?? b.source.mediaType;
      const sizeKb = Math.round((b.source.data.length * 3) / 4 / 1024); // base64 → 原始字节数
      return `[图片: ${label}, ${sizeKb} KB]`;
    })
    .join('\n\n');
}

/**
 * Plugin hook 入口 — 真实调用 pluginRegistry.runHook。
 *
 * 做减法:PluginDefinition.onHook 是程序化回调(JSON 清单无法声明),JSON 加载的插件
 * 只声明 hooks 数组(无 callback),runHook 内部会通过 logger.info 记录事件(让 registry 真实被使用)。
 *
 * @param registry 插件注册表(可选,未传入直接 return — 零回归)
 * @param event 钩子事件名(单源 = `PLUGIN_HOOK_EVENTS`;对账层读同一份判"事件段会不会真派发")
 * @param context 钩子上下文(工具名 + 参数 + 结果),透传给 plugin.onHook
 */
async function runPluginHooks(
  registry: PluginRegistry | undefined,
  event: PluginHookEvent,
  context: { toolName: string; args: Record<string, unknown>; result?: unknown },
): Promise<void> {
  if (!registry) return;
  const hookContext: PluginHookContext = {
    toolName: context.toolName,
    args: context.args,
    result: context.result,
  };
  await registry.runHook(event, hookContext);
}

/**
 * P2-1 把 fs-watcher 事件格式化为 system prompt 片段。
 * 事件为空时返回空字符串(避免污染 prompt)。
 * 事件过多时只保留最近 10 条(避免 context 膨胀)。
 */
function formatFsEventsForPrompt(events: FsEvent[]): string {
  if (events.length === 0) return '';
  const recent = events.slice(-10);
  const lines = recent.map((e) => `  - [${e.kind}] ${e.path}`);
  // 走登记出口:fs 事件是**第三方内容**(宿主观察到的事实,不是宿主的指令),
  // 旧写法给它套 `[系统提示]` 前缀 = 让第三方内容冒充宿主语气,模型无从分辨。
  return injectHostSection(
    'context_fs_events',
    `工作区最近文件变更(60s 内,共 ${events.length} 条,显示最近 ${lines.length} 条):\n${lines.join('\n')}`,
    { kind: 'reference_data' },
  );
}

/**
 * P2-1 附加 checkpoint 自动快照监听器:文件变更事件累计达到 threshold 时,
 * 对所有受影响路径创建一个 auto_fs_watcher 快照(防数据丢失)。
 */
function attachCheckpointAutoSnapshot(
  src: FsEventSource,
  checkpoints: CheckpointManager,
  threshold: number,
): void {
  const pendingFiles = new Set<string>();
  let eventCount = 0;
  src.on('event', (e: FsEvent) => {
    eventCount++;
    pendingFiles.add(e.path);
    if (eventCount >= threshold) {
      const files = Array.from(pendingFiles);
      pendingFiles.clear();
      eventCount = 0;
      try {
        void checkpoints.snapshot(files, 'auto_fs_watcher');
      } catch {
        // snapshot 失败不阻塞监听
      }
    }
  });
}

/**
 * fileChanged 档派发接线(2026-10-31 第二笔):FsEventSource 每观测到一次文件变更,
 * 就派发一次 `runHook('fileChanged', …)`,载荷 = 变更文件路径 + 变更档位
 * (与 fs-watcher 的 FsEventKind 同形:create/modify/delete/rename)。
 * 口径与 attachCheckpointAutoSnapshot 一致 —— 监听链是观察面,钩子故障不得传导进来;
 * runHook 自身已全量兜底,这里的 catch 只是不让 promise rejection 逃逸出派发帧。
 * 返回退订函数(测试与未来 stop 收口可用)。
 */
export function attachHookFileChangedDispatch(src: FsEventSource): () => void {
  const onEvent = (e: FsEvent): void => {
    void runHook('fileChanged', { filePath: e.path, fileChangeKind: e.kind }).catch(() => {
      // 派发故障不回改已经观测到的事件
    });
  };
  src.on('event', onEvent);
  return () => {
    src.off('event', onEvent);
  };
}

export interface RunToolLoopResult {
  stopReason: AgentStopReason;
  assistantText: string;
  iterations: number;
  usage: TokenUsage;
  /** goal 模式的独立校验结论;非 goal 模式为 null(行为与接线前逐零差异) */
  verification?: GoalVerification | null;
  /** G-632:解算启动时捕获的分支代数 —— 落地前与当前代数比对,不等 ⇒ 结果作废 */
  branchGeneration: number;
  /** G-425:最后一次模型响应的 finish_reason(本地 provider 面才有;远端流拿不到 ⇒ 不带此字段) */
  finishReason?: string;
  /**
   * G-425:最终一次响应是否仍被输出长度上限截断(true = 有界续写预算耗尽/轮次耗尽后
   * 仍没说完)。端上据此提示"回复不完整",与 stderr 的 [truncated] 行同源。
   */
  outputTruncated?: boolean;
  /** G-1104166:全轮累计自动续写次数(没续写过 ⇒ 不带此字段) */
  outputContinuationsUsed?: number;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

const MODEL_PRICING: Record<string, { input: number; output: number }> = {
  'stepfun/step-3.7-flash': { input: 0, output: 0 },
  'stepfun/step-3.5-flash': { input: 0, output: 0 },
  'stepfun/step-router-v1': { input: 0, output: 0 },
  'gpt-4o': { input: 2.5e-6, output: 10e-6 },
  'gpt-4o-mini': { input: 0.15e-6, output: 0.6e-6 },
  'gpt-4-turbo': { input: 10e-6, output: 30e-6 },
  'gpt-3.5-turbo': { input: 0.5e-6, output: 1.5e-6 },
  'claude-3-5-sonnet': { input: 3e-6, output: 15e-6 },
  'claude-3-haiku': { input: 0.25e-6, output: 1.25e-6 },
};

/** 按长度降序,保证 `gpt-4o-mini` 先于 `gpt-4o` 参与前缀匹配。 */
const MODEL_PRICING_KEYS = Object.keys(MODEL_PRICING).sort((a, b) => b.length - a.length);

/**
 * F-135:未登记的模型不再回退到 `gpt-4o-mini` 的付费单价 —— 精确命中优先,
 * 带日期后缀/别名的 id 按最长前缀继承同族单价,其余返回 null(由调用方按零价处理)。
 */
export function resolveModelPricing(modelId: string): { input: number; output: number } | null {
  const exact = MODEL_PRICING[modelId];
  if (exact) return exact;
  const prefix = MODEL_PRICING_KEYS.find(
    (key) => modelId.startsWith(`${key}-`) || modelId.startsWith(`${key}/`),
  );
  return prefix ? MODEL_PRICING[prefix] ?? null : null;
}

export function estimateIterationCost(modelId: string, promptTokens: number, completionTokens: number): number {
  const pricing = resolveModelPricing(modelId);
  if (!pricing) return 0;
  return promptTokens * pricing.input + completionTokens * pricing.output;
}

// ==================== P0-3 SamplerActor:重试 + doom loop 检测 ====================
// 灵感来源:参考行业 Agent 框架的 sampler actor(指数退避重试 + 死循环检测)。
// 简化策略(做减法):只对可重试错误(ratelimit/network/server)重试,auth/forbidden 立即失败。

const SAMPLER_MAX_RETRIES = 3;
// V3#54(2026-09-28):死循环阈值不再本地抄数字 —— 唯一来源是共享层
// packages/shared/src/agent/doom-loop-detector.ts(STUCK_CONSECUTIVE_THRESHOLD)。
const SAMPLER_RETRYABLE_SEVERITIES: ReadonlySet<string> = new Set(['ratelimit', 'network', 'server']);

interface SampleWithRetryOptions {
  modelId: string;
  /** 通道声明;缺省不写 = 平台腿(旧调用点零行为变化) */
  modelChannel?: 'platform' | 'pool';
  // role 含 'tool':与 @ihui/context-compaction 的 ChatMessage 及 OpenAI 兼容协议对齐
  messages: Array<{
    role: 'user' | 'assistant' | 'system' | 'tool';
    content: string;
    tool_calls?: ChatMessageToolCall[];
    tool_call_id?: string;
  }>;
  signal?: AbortSignal;
  onDelta: (delta: string) => void;
  /**
   * F-127:重试前通知渲染层"本段作废"。判定可重试并排定退避时触发一次,
   * 保证最终呈现只剩最后一次 attempt 的文本。未传时零开销。
   */
  onDeltaReset?: () => void;
  sampler?: SamplerSettings;
  /**
   * G-686 准入闸门三件套(未启用时三个都是 undefined ⇒ 本函数路径与改动前逐字同行为)。
   *
   * 粒度是**每一次尝试**:退避 sleep 之前必须先结算(不持槽),所以下面每个 return 点
   * 都要先 `settle`。run 身份由调用方给(同一进程里多条 run 要靠它做轮转防饿死),
   * 桶键由 `${provider}/${model}` 决定(同 provider 不同模型是两个配额,不得并桶)。
   */
  admission?: RequestAdmission;
  admissionRunId?: string;
  admissionKey?: string;
  /** 推理过程增量回调(reasoning/thinking)— 透传 api-client 的 onReasoning */
  onReasoning?: (delta: string) => void
  /**
   * 差距① 第 ① 腿(2026-11-13):本轮发送的稳定输入 ID。
   * 服务端生产判据是「请求体带 inputId 才回显 admission 帧」,不带则结构上永远不发。
   * 由调用方用共享 `createInputId()` 生成(端内不造第二源);同一轮重发须沿用同值。
   */
  inputId?: string
  /**
   * 差距① 第 ③ 腿:发送准入回执(accepted/queued/rejected/duplicate)。
   * 载荷判据在共享层 `readSendAdmissionReceipt`,本层只透传。
   */
  onSendAdmissionReceipt?: NonNullable<StreamChatOptions['onSendAdmissionReceipt']>;
  /** 原生 function calling:附加到请求体末尾的字段(如 { tools: [...] }) */
  extraBody?: Record<string, unknown>;
  /** 原生 function calling:SSE tool-call 事件回调 */
  onToolCallEvent?: (event: { type: string; toolCallId: string; toolName: string; args?: Record<string, unknown> }) => void;
  /** 执行计划快照(plan_updated)— 透传 api-client 的 onPlanUpdate,未传时零开销 */
  onPlanUpdate?: (event: PlanUpdateEvent) => void;
  /** D34 上下文注入交代 — 未传时零开销(与 onPlanUpdate 同一条纪律) */
  onInjectionApplied?: NonNullable<StreamChatOptions['onInjectionApplied']>;
  /** D39 上游重试交代 — 同上 */
  onRetryScheduled?: NonNullable<StreamChatOptions['onRetryScheduled']>;
  /** #11 引用溯源 — 同上 */
  onCitations?: NonNullable<StreamChatOptions['onCitations']>;
  /** D106 引导交代(steer) — 未传时零开销(与 onPlanUpdate 同一条纪律) */
  onSteer?: NonNullable<StreamChatOptions['onSteer']>;
  /** 额度分档告警(budget) — 未传时零开销(与 onPlanUpdate 同一条纪律) */
  onBudget?: NonNullable<StreamChatOptions['onBudget']>;
  /** 上下文自动压缩(compaction) — REPL 据此打一行"已压缩 A→B"(与 onBudget 同一出口) */
  onCompaction?: NonNullable<StreamChatOptions['onCompaction']>;
  /** 子代理活动流水 — REPL 打一行(CLI 无卡片宿主,与 onBudget 同一出口) */
  onSubagentSpawn?: NonNullable<StreamChatOptions['onSubagentSpawn']>;
  onSubagentProgress?: NonNullable<StreamChatOptions['onSubagentProgress']>;
  onSubagentEnd?: NonNullable<StreamChatOptions['onSubagentEnd']>;
  /** 终端任务开始 — 与 onTerminalDelta 同一出口(那边已在用 noteLine) */
  onTerminalStart?: NonNullable<StreamChatOptions['onTerminalStart']>;
  /** 终端任务结束 — 与 onTerminalStart/onTerminalDelta 同一出口(补齐该族的收尾帧) */
  onTerminalEnd?: NonNullable<StreamChatOptions['onTerminalEnd']>;
  /** AI 主动提问(阻塞式) — CLI 用内联提示收集答案,与 onBudget 同一出口 */
  onQuestion?: NonNullable<StreamChatOptions['onQuestion']>;
  /** 提问结算(answered/timeout/withdrawn/interrupted) — 按 questionId 精确清理提示 */
  onQuestionResolved?: NonNullable<StreamChatOptions['onQuestionResolved']>;
  /** 模型降级交代 — 换用备用模型时打一行(与 onRetryScheduled 同一族:都是"用户该知道但看不见") */
  onFallback?: NonNullable<StreamChatOptions['onFallback']>;
  /** 工具汇总与委托 — CLI 打一行(无卡片宿主,与 onBudget 同一出口) */
  onToolSummary?: NonNullable<StreamChatOptions['onToolSummary']>;
  onToolDelegate?: NonNullable<StreamChatOptions['onToolDelegate']>;
  /** 截断交代(done 帧的 finishReason) — 达到长度上限时打一行 */
  onFinishReason?: NonNullable<StreamChatOptions['onFinishReason']>;
  /** G-815976 流式中断标记帧(partial_done) — 调用方未传时默认落 stderr 警告一行(半截回答不得与完整回答同形) */
  onPartialDone?: NonNullable<StreamChatOptions['onPartialDone']>;
  /**
   * provider usage 帧 — WP-2 守卫一「压缩后真值复测」的唯一权威基准。
   * 未传时零开销(与 onPlanUpdate 同一条纪律)。
   */
  onUsage?: NonNullable<StreamChatOptions['onUsage']>;
  /** D19 终端实时输出增量(terminal_delta)— 未传时零开销(与 onPlanUpdate 同一条纪律) */
  onTerminalDelta?: NonNullable<StreamChatOptions['onTerminalDelta']>;
  /** D151 命令等待键盘输入(terminal_interaction)— 未传时零开销(与 onPlanUpdate 同一条纪律) */
  onTerminalInteraction?: NonNullable<StreamChatOptions['onTerminalInteraction']>;
}

/**
 * D19(2026-09-25 接):terminal_delta 帧 → 「已完整成行」的终端输出行。
 *
 * 后端在命令执行期间逐块下发 stdout/stderr 增量(web/extension/mobile-rn 有卡片面板,
 * CLI 没有卡片宿主 — 最自然的渲染就是逐行打进输出流,与 noteLine 家族同一出口)。
 * 防洪泛纪律:delta 块在**行中**断开是常态,半行单独打印会把正文打碎,
 * 故只输出已带 `\n` 收尾的整行,未满行留在 pending[terminalId] 等下一帧拼接
 * (调用方持有一轮对话的 pending;与 statusline「数据源低频才逐行」的前提兼容:
 * 逐 delta 帧只在真有一整行输出时才算一次行)。
 * 空 terminalId / 空 text 整帧丢弃(与 web send-message 的 onTerminalDelta 守卫同口径)。
 */
export const TERMINAL_LINE_MAX_CHARS = 200;

export function takeTerminalDeltaLines(
  pending: Record<string, string>,
  event: Pick<TerminalDeltaEvent, 'terminalId' | 'command' | 'stream' | 'text'>,
): string[] {
  if (!event.terminalId || !event.text) return [];
  const buffered = (pending[event.terminalId] ?? '') + event.text;
  const parts = buffered.split('\n');
  const rest = parts.pop() ?? '';
  if (rest) pending[event.terminalId] = rest;
  else delete pending[event.terminalId];
  const tag = event.stream === 'stderr' ? '[terminal:err]' : '[terminal]';
  const prefix = event.command ? `${tag} ${event.command} · ` : `${tag} `;
  const lines: string[] = [];
  for (const raw of parts) {
    const line = raw.trim();
    if (!line) continue;
    lines.push(line.length > TERMINAL_LINE_MAX_CHARS ? `${prefix}${line.slice(0, TERMINAL_LINE_MAX_CHARS)}…` : `${prefix}${line}`);
  }
  return lines;
}

/**
 * D19 打印汇(装车点:repl.ts 的 runToolLoop.onTerminalDelta 用它)。
 * 内部持有本轮 terminalId→半行缓冲,把 terminal_delta 事件流转成 noteLine 调用。
 */
export function createTerminalDeltaSink(
  noteLine: (line: string) => void,
): (event: TerminalDeltaEvent) => void {
  const pending: Record<string, string> = {};
  return (event) => {
    for (const line of takeTerminalDeltaLines(pending, event)) noteLine(line);
  };
}

interface SampleWithRetryResult {
  error?: string;
  /**
   * G-425:最后一次响应的结束原因。本地 provider 面(streamOpenAiCompatible)会把
   * `choice.finish_reason` 带出来;远端 streamChat 的 SSE 契约今天不携带 stop/finish
   * reason ⇒ 这一路恒 undefined(截断续写在远端暂不生效,属 ai-service 契约那一格)。
   */
  finishReason?: string;
}

/** 判断错误是否为 provider 不支持原生 tools(auto 探测降级依据) */
function isToolsUnsupportedError(errMsg: string): boolean {
  const e = errMsg.toLowerCase();
  if (!e.includes('tool')) return false;
  return e.includes('not supported') || e.includes('does not support') || e.includes('unsupported');
}

type RetryCallback = (
  attempt: number,
  errMsg: string,
  severity: SSEErrorSeverity,
  delayMs: number,
) => void;

/**
 * V3#54(2026-09-28):本地 ConsecutiveSignatureDetector 已上提到共享层
 * (packages/shared/src/agent/doom-loop-detector.ts),CLI 侧改用薄适配器
 * DoomLoopSignatureDetector(定义于 src/doom-loop-detector.ts)。
 * 这里删除本地类,消除"第二份 stuck 判据"。
 */

/**
 * sampleWithRetry:包装 streamChat,对可重试错误(ratelimit/network/server)按指数退避重试。
 * 不可重试错误(auth/forbidden/unknown)立即返回,不重试。
 * onRetry 回调在每次重试前触发,用于日志输出。
 */
async function sampleWithRetry(
  opts: SampleWithRetryOptions,
  onRetry?: RetryCallback,
): Promise<SampleWithRetryResult> {
  for (let attempt = 0; ; attempt++) {
    // G-686:闸门粒度 = **每一次尝试**(含退避后的重发)。未启用时(三件套缺任一)ticket 恒
    // undefined,下面每个 settle 都是可选链 no-op ⇒ 这条路径与改动前逐字同行为。
    let ticket: AdmissionTicket | undefined;
    if (opts.admission && opts.admissionRunId && opts.admissionKey) {
      try {
        ticket = await opts.admission.acquire(opts.admissionRunId, opts.admissionKey, {
          signal: opts.signal,
        });
      } catch (e) {
        // 排队期间被取消 ⇒ 不发起这一次尝试,也不喂任何 AIMD 信号;走既有 'aborted' 语义
        if (isAdmissionAbortError(e)) return { error: 'aborted' };
        throw e;
      }
    }
    const settleAttempt = (input: AttemptSignalInput): void => {
      ticket?.settleFromInput(input);
    };
    let errMsg: string | undefined;
    let streamIdleTimeout = false;
    // 吞错修复(2026-09-04):streamChat 对流内 error 事件耗尽内部重试后只走 onError 回调
    // 且正常 resolve(不抛出)。不传 onError 时错误被彻底丢弃,上层把失败当"成功的空补全"
    // (如 provider 402 配额耗尽 → completionTokens:0 + end_turn)。此处捕获回调错误并
    // 转入 errMsg 路径,走既有 formatSSEError 分类/重试逻辑。
    let streamErr: string | undefined;
    // onError 的第二参数(errorCode 等元信息)必须一起留存:厂商账号额度耗尽
    // (PROVIDER_QUOTA_EXHAUSTED)只靠 errorCode 判定 —— ai-service 未登记该码的 HTTP 状态,
    // 实际仍回落默认 502,按状态码分类会被误判成"稍后重试",而重试必然再撞。
    let streamErrInfo: SSEErrorInfo | undefined;
    try {
      await streamChat({
        model: opts.modelId,
        // 2026-12-03:统一目录的通道随请求上行;undefined 不写字段 = 平台腿旧行为。
        ...(opts.modelChannel ? { channel: opts.modelChannel } : {}),
        // 出口清洗:tool 档正文里夹着本仓水印的零宽载荷时,上游会以 400「请求包含不合法字符」
        // 整趟拒绝(实测:一份派发转录 970/2426 枚零宽,全部落在 read_file 的 tool_result 上;
        // 会话只要读了水印第枚源文件,下一趟必自毒 ⇒ 这是 artifact-committed 长期为 0 的成因之一)。
        // 判据单源 = ../util/invisible-transport.ts;本行只调用,不复算(§0.6)。
        messages: sanitizeMessagesForTransport(opts.messages, 'streamChat', opts.extraBody),
        // CLI 本机执行工具:通知网关只透传 tool_calls,不要代调 MCP(否则 4 轮上限后整班失败)。
        agentToolLoop: true,
        signal: opts.signal,
        onDelta: opts.onDelta,
        ...(opts.extraBody ? { extraBody: opts.extraBody } : {}),
        ...(opts.onToolCallEvent ? { onToolCall: opts.onToolCallEvent } : {}),
        ...(opts.onReasoning ? { onReasoning: opts.onReasoning } : {}),
        ...(opts.onPlanUpdate ? { onPlanUpdate: opts.onPlanUpdate } : {}),
        ...(opts.onInjectionApplied ? { onInjectionApplied: opts.onInjectionApplied } : {}),
        ...(opts.onRetryScheduled ? { onRetryScheduled: opts.onRetryScheduled } : {}),
        ...(opts.onCitations ? { onCitations: opts.onCitations } : {}),
        ...(opts.onSteer ? { onSteer: opts.onSteer } : {}),
        ...(opts.onBudget ? { onBudget: opts.onBudget } : {}),
        ...(opts.onCompaction ? { onCompaction: opts.onCompaction } : {}),
        ...(opts.onSubagentSpawn ? { onSubagentSpawn: opts.onSubagentSpawn } : {}),
        ...(opts.onSubagentProgress ? { onSubagentProgress: opts.onSubagentProgress } : {}),
        ...(opts.onSubagentEnd ? { onSubagentEnd: opts.onSubagentEnd } : {}),
        ...(opts.onTerminalStart ? { onTerminalStart: opts.onTerminalStart } : {}),
        ...(opts.onTerminalEnd ? { onTerminalEnd: opts.onTerminalEnd } : {}),
        ...(opts.onQuestion ? { onQuestion: opts.onQuestion } : {}),
        ...(opts.onQuestionResolved ? { onQuestionResolved: opts.onQuestionResolved } : {}),
        ...(opts.onFallback ? { onFallback: opts.onFallback } : {}),
        ...(opts.onToolSummary ? { onToolSummary: opts.onToolSummary } : {}),
        ...(opts.onToolDelegate ? { onToolDelegate: opts.onToolDelegate } : {}),
        ...(opts.onFinishReason ? { onFinishReason: opts.onFinishReason } : {}),
        // 差距①(2026-11-13):inputId 与回执回调逐项透传(与 onBudget 同一条纪律)。
        // 注意:本调用是**主轮**;compaction sampler 是另一条独立流,不在此处,故不会因
        // 带 conversationId 而被会话 FIFO lane 串行化(那个风险只在给副流补 inputId 时才成立)。
        ...(opts.inputId ? { inputId: opts.inputId } : {}),
        ...(opts.onSendAdmissionReceipt
          ? { onSendAdmissionReceipt: opts.onSendAdmissionReceipt }
          : {}),
        // G-815976 流式中断标记帧(partial_done):未传回调时由这里落默认 stderr 警告一行
        // (走 stderr 避免污染 stdout 的流式正文;chalk.yellow 与 [retry]/[truncated] 警告族同风格)。
        onPartialDone:
          opts.onPartialDone ??
          (() => {
            process.stderr.write(chalk.yellow(`${t('cli.partialDoneTitle')}\n`));
          }),
        ...(opts.onUsage ? { onUsage: opts.onUsage } : {}),
        ...(opts.onTerminalDelta ? { onTerminalDelta: opts.onTerminalDelta } : {}),
        ...(opts.onTerminalInteraction ? { onTerminalInteraction: opts.onTerminalInteraction } : {}),
        // 差距①(2026-11-13):上行 inputId 与回执回调。
        // inputId 缺席 ⇒ 服务端结构上不发该帧(§llm.py 的 `if req.inputId:`),所以必须真传;
        // 回执不注册 ⇒ 帧静默丢弃。两条都走条件展开,老调用方零行为变化。
        ...(opts.inputId ? { inputId: opts.inputId } : {}),
        ...(opts.onSendAdmissionReceipt ? { onSendAdmissionReceipt: opts.onSendAdmissionReceipt } : {}),
        ...(opts.sampler ?? {}),
        onError: (msg, info) => { streamErr = msg; streamErrInfo = info; },
      } as Parameters<typeof streamChat>[0]);
    } catch (e) {
      errMsg = errorMessage(e);
      // 流 idle 超时有结构化 code(MODEL_STREAM_IDLE_CODE),不是文案 —— 它是 timeout 档的
      // 唯一非文案依据(本仓禁止"拿错误文本决定分支")
      streamIdleTimeout = isModelStreamIdleError(e);
    }
    if (streamErr !== undefined) errMsg = streamErr;
    if (errMsg === undefined) {
      settleAttempt({ ok: true });
      return {};
    }
    const formatted = formatSSEError(new Error(errMsg), streamErrInfo);
    // 这一次尝试的失败画像(结构化字段构成,不做任何文案匹配)
    const failureSignal: AttemptSignalInput = {
      ok: false,
      severity: formatted.severity,
      isStreamIdleTimeout: streamIdleTimeout,
      ...(formatted.code !== undefined ? { status: formatted.code } : {}),
      ...(formatted.retryAfter !== undefined ? { retryAfterSeconds: formatted.retryAfter } : {}),
      ...(formatted.retryable !== undefined ? { retryable: formatted.retryable } : {}),
    };
    // 不可重试错误立即返回
    if (!SAMPLER_RETRYABLE_SEVERITIES.has(formatted.severity)) {
      settleAttempt(failureSignal);
      return { error: errMsg };
    }
    // retryable === false:厂商账号额度已耗尽,全部候选通道都失败,退避重试必然再撞
    if (formatted.retryable === false) {
      settleAttempt(failureSignal);
      return { error: errMsg };
    }
    // 达到最大重试次数,返回最后一次错误
    if (attempt >= SAMPLER_MAX_RETRIES) {
      settleAttempt(failureSignal);
      return { error: errMsg };
    }
    // 指数退避:1s, 2s, 4s...(ratelimit 至少 5s)
    const base = formatted.severity === 'ratelimit' ? 5000 : 1000;
    const delayMs = base * Math.pow(2, attempt);
    // F-127:本次尝试已 emit 的 delta 作废(退避前通知)。下一次尝试从零重新生成,
    // 不回滚则渲染层与调用方累积缓冲都会拼成"旧前缀 + 新全文"。
    opts.onDeltaReset?.();
    onRetry?.(attempt + 1, errMsg, formatted.severity, delayMs);
    // **退避期不持槽**:在排定 sleep 之前结算 —— 否则一次 ratelimit 退避(5s/10s/20s)会把
    // 一个名额白占着,别的 run 明明有空位却进不来,闸门会被退避时钟放大成串行器。
    settleAttempt(failureSignal);
    await new Promise<void>((resolve) => {
      const t = setTimeout(resolve, delayMs);
      opts.signal?.addEventListener('abort', () => {
        clearTimeout(t);
        resolve();
      }, { once: true });
    });
    if (opts.signal?.aborted) return { error: 'aborted' };
  }
}

/**
 * COMPACTION_SUMMARY_PROMPT — 结构化四段式压缩摘要 system prompt(2026-09-02 升级)。
 *
 * 设计动机:对齐行业第一梯队的上下文压缩信息密度 —— 泛化的"保留请求/决策/文件"清单
 * 导致 LLM 输出空洞套话;四段式强制结构化输出,每段有明确写法要求,信息密度显著更高。
 * 500 字符下限与 compaction-v2 的 isDegenerateSummary 阈值对齐(不达标即 fallback V1)。
 */
export const COMPACTION_SUMMARY_PROMPT = [
  '你是上下文压缩器。把以下对话历史压缩为结构化摘要,严格按以下四个 markdown 段落输出(段名原样保留,段落间用一个空行分隔):',
  '',
  '## 任务目标',
  '用户会话要达成的核心目标,包括原始请求的完整语义与约束条件。',
  '',
  '## 已做决策',
  '会话中确定的技术选择及其理由(选型、方案、取舍),每条决策一行,写明"选了什么+为什么"。',
  '',
  '## 文件与工具变更',
  '涉及的文件路径(原样保留路径原文)、改动要点、调用的工具名及结果成败(✓/✗)。',
  '',
  '## 未完成事项与下一步',
  '遗留问题、失败未解决的操作、建议的下一步行动,按优先级排列。',
  '',
  '硬性要求:',
  '1. 总输出不少于 500 字符(不足视为退化摘要);',
  '2. 不输出 <analysis>/<summary>/<thinking> 等任何控制标签;',
  '3. 文件路径、工具名、命令保留原文,不要意译;',
  '4. 只写事实性内容(发生了什么/决定了什么/改了什么/还差什么),不写空洞套话与客套语。',
].join('\n');

/**
 * WP12（Pi `/compact [instructions]` 对齐）：在默认四段式摘要要求后追加用户自定义压缩要求。
 * 无自定义要求时逐字返回默认 prompt，保证既有行为与缓存产物完全一致。
 */
export function buildCompactionSystemPrompt(customInstructions?: string): string {
  const extra = customInstructions?.trim();
  if (!extra) return COMPACTION_SUMMARY_PROMPT;
  return [
    COMPACTION_SUMMARY_PROMPT,
    '',
    '用户对本次压缩的额外要求（在不违反上述硬性要求与四段结构的前提下执行）：',
    extra,
  ].join('\n');
}

/**
 * 单回合、无工具的纯文本模型采样：复用 packages/api-client 的 streamChat，
 * 供上下文压缩摘要与 /tree merge 支线摘要共用（同一模型通道，零第二套调用实现）。
 */
export async function sampleOneShotText(opts: {
  model: string;
  modelChannel?: 'platform' | 'pool';
  messages: Array<{ role: string; content: string }>;
  timeoutMs?: number;
  signal?: AbortSignal;
}): Promise<string> {
  let response = '';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 60_000);
  const onAbort = () => controller.abort();
  opts.signal?.addEventListener('abort', onAbort, { once: true });
  try {
    await streamChat({
      model: opts.model,
      ...(opts.modelChannel ? { channel: opts.modelChannel } : {}),
      messages: sanitizeMessagesForTransport(
        opts.messages.map((m) => ({ role: m.role as 'system' | 'user' | 'assistant', content: m.content })),
      ),
      signal: controller.signal,
      // 2026-08-16 修复:显式声明流式,避免后端/中间件对 request.stream 做严格字段检测时关闭 SSE。
      stream: true,
      onDelta: (delta) => { response += delta; },
    });
    return response;
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onAbort);
  }
}

/**
 * createCompactionSampler:基于 streamChat 构造真实 LLM CompactionSampler。
 * 复用 packages/api-client 的 streamChat(流式 + onDelta 回调),不重新实现 LLM 调用。
 * 超时由 AbortController 触发,V2 的 classifyError 会分类为瞬态 → sampleWithRetry 重试。
 */
export function createCompactionSampler(
  model: string,
  modelChannel?: 'platform' | 'pool',
): CompactionSampler {
  return {
    async sampleCompaction(messages, opts) {
      return {
        response: await sampleOneShotText({
          model,
          ...(modelChannel ? { modelChannel } : {}),
          messages: [
            { role: 'system', content: buildCompactionSystemPrompt(opts.customInstructions) },
            ...messages.map((m) => ({ role: m.role, content: m.content })),
          ],
          timeoutMs: opts.timeoutMs,
        }),
      };
    },
  };
}

/**
 * decideCompaction:根据 settings.compactionV2 feature flag 决定走 V2 或 V1 路径。
 * - V2 启用 → 调 compressContextV2(LLM 摘要 + reduction guard + retry),注入 sampler + observer
 * - V2 抛错 → fallback 到 compressContextIfNeeded(双保险,V2 内部已有 fallback,这里再加一层)
 * - V2 未启用 → 直接走 V1(纯正则,向后兼容)
 * 提取为独立导出函数便于集成测试(vi.mock 依赖项即可,无需启动 runToolLoop)。
 */
export async function decideCompaction(
  messages: ChatMessage[],
  settings: Settings,
  opts: {
    contextLimit: number;
    modelId: string;
    /** 当前会话模型通道;压缩采样默认跟随,另配压缩模型时回落 platform */
    modelChannel?: 'platform' | 'pool';
    sessionId?: string;
    triggerRatioOverride?: number;
    /**
     * 会话最近一次活动时间戳(ms)—— 透给 compressContextV2 的 reclaim 空闲触发。
     * 不传则回收只有"窗口比例"这一条触发路径(此前调用方一个都没传,
     * 空闲触发等于不存在 —— 守卫造好了没接线)。
     */
    lastActivityAtMs?: number;
    /** 自定义压缩要求（/compact <instructions>）；仅 V2 生效，非空时跳过缓存与预压缩 */
    customInstructions?: string;
    /** 判定时钟(测试注入) */
    nowMs?: number;
  },
): Promise<CompressionResult> {
  const v2Config = settings.compactionV2;
  const hasCustomInstructions =
    typeof opts.customInstructions === 'string' && opts.customInstructions.trim().length > 0;
  // G-815992 层1(尝试上限):压缩侧有界性的 Auto/非 Auto 分档 —— 自动触发沿用 V2
  // 内建重试帽(DEFAULT_MAX_ATTEMPTS=3,对齐上游 AUTO_COMPACT_MAX_ATTEMPTS=3);
  // 非 Auto 触发(手动 /compact 的 triggerRatioOverride 路径)只许 1 次 —— 手动压缩
  // 用户在场,瞬态失败直接走 V1 兜底比静默重试 3 次更合适。
  const isManualTrigger = opts.triggerRatioOverride !== null && opts.triggerRatioOverride !== undefined;
  // P2:走到最后的 V1 兜底有两种语义 —— "V2 没开"与"V2 抛了",闭集 reason 必须分清,
  // 否则消费面读到 disabled 会以为没人尝试过摘要。
  let v2AttemptFailed = false;
  if (v2Config?.enabled === true) {
    try {
      const sessionId = opts.sessionId ?? 'cli-default';
      // F-090:压缩缓存键必须携带模型标识 —— 会话中途切换模型后,旧模型生成的摘要
      // 不得注入新模型上下文(此前 key 只有 sessionId+内容哈希,会跨模型串用)。
      const compactionModel = v2Config.model || opts.modelId || 'default-model';
      // 压缩模型若另配，通道按平台腿；未另配则跟随当前会话模型（号池模型压缩也走号池）。
      const compactionChannel =
        v2Config.model && v2Config.model !== opts.modelId ? 'platform' : opts.modelChannel;
      const sampler = createCompactionSampler(compactionModel, compactionChannel);
      const observer: CompactionObserver = {
        onSuccess: ({ tokensBefore, tokensAfter, turnsCompacted, elapsedMs }) => {
          console.info(chalk.dim(`  🗜️ compaction-v2: ${tokensBefore}→${tokensAfter} tokens, ${turnsCompacted} turns, ${elapsedMs}ms`));
        },
        onError: ({ statusLabel, error }) => {
          console.warn(chalk.yellow(`  ⚠️ compaction-v2 error (${statusLabel}): ${error?.message ?? 'unknown'}`));
        },
      };
      // 70% 后台预压缩(2026-09-01 立,代差能力 A 的 CLI 同构):usageRatio ≥ 0.7 且未达触发
      // 阈值时 fire-and-forget 预生成摘要缓存(复用同一 sampler 路径,产物与实时生成一致);
      // 88% 真压缩时命中缓存 → compressContextV2 零 LLM 调用,首响应零摘要阻塞。
      // P3-11 同构收敛:兜底阈值引用共享包单源(此前二次写死 0.88 造成漂移面)。
      const triggerRatio = measuredCompactRatio(v2Config.triggerRatio) ?? DEFAULT_TRIGGER_RATIO;
      const tokensBefore = estimateMessagesTokens(messages);
      const usageRatio = opts.contextLimit > 0 ? tokensBefore / opts.contextLimit : 0;
      if (!hasCustomInstructions && usageRatio >= CONTEXT_BUDGET_THRESHOLD && tokensBefore < Math.floor(opts.contextLimit * triggerRatio)) {
        void primeCompactionSummary(sessionId, messages, async (toCompressText) => {
          // 复用同一 sampler 路径(与实时生成同 prompt/模型,保证缓存产物一致)
          const r = await sampler.sampleCompaction(
            [{ role: 'user', content: toCompressText }],
            { timeoutMs: v2Config.samplingTimeoutMs ?? 30_000 },
          );
          return r.response;
        }, compactionModel);
      }
      // 88% 真压缩:缓存命中 → 跳过阻塞式 LLM 摘要;未命中 → 实时生成并回写缓存
      const cachedSummary = hasCustomInstructions
        ? undefined
        : getCachedCompactionSummary(sessionId, messages, compactionModel) ?? undefined;
      const result = await compressContextV2(messages, {
        contextLimit: opts.contextLimit,
        triggerRatio:
          measuredCompactRatio(opts.triggerRatioOverride) ??
          measuredCompactRatio(v2Config.triggerRatio) ??
          DEFAULT_TRIGGER_RATIO,
        targetRatio: v2Config.targetRatio,
        samplingTimeoutMs: v2Config.samplingTimeoutMs,
        // G-815992 层1:非 Auto 触发只 1 次(不透传时 V2 走内建默认 3 次,即 Auto 档)
        ...(isManualTrigger ? { maxAttempts: 1 as const } : {}),
        ...(hasCustomInstructions ? { customInstructions: opts.customInstructions } : {}),
        sampler,
        observer,
        cachedSummary,
        sessionId,
        // 回收的空闲触发只有调用方知道"上次真实活动是几点",这里透传给 reclaim;
        // 不传则 reclaim 永远只能靠窗口比例触发(空闲那条腿等于没装)。
        ...(typeof opts.lastActivityAtMs === 'number' ? { lastActivityAtMs: opts.lastActivityAtMs } : {}),
      });
      if (result.compressed && !cachedSummary && !hasCustomInstructions) {
        // 回写:把本次压缩覆盖的消息序列与摘要正文写入缓存(hash 基于除最近 6 条外的序列化,
        // 与 prime/getCached 同 key 逻辑 —— 含模型标识,下次同范围同模型压缩直接命中)
        writeCompactionSummaryCache(sessionId, messages, extractSummaryBody(result.messages), compactionModel);
      }
      return result;
    } catch (err) {
      v2AttemptFailed = true;
      console.warn(
        chalk.yellow(
          `  ⚠️ compaction-v2 failed, fallback to v1${hasCustomInstructions ? '（自定义压缩要求未生效）' : ''}: ${errorMessage(err)}`,
        ),
      );
    }
  }
  const v1Result = compressContextIfNeeded(messages, {
    contextLimit: opts.contextLimit,
    // /compact 手动压缩:伪造阈值 0.87 使 ceil(t/0.87)*0.87 的 floor 恰为 t,必然触发
    ...(opts.triggerRatioOverride !== null && opts.triggerRatioOverride !== undefined
      ? { triggerRatio: measuredCompactRatio(opts.triggerRatioOverride) ?? DEFAULT_TRIGGER_RATIO }
      : {}),
  });
  return { ...v1Result, reason: v2AttemptFailed ? 'sampler-failed' : 'disabled' };
}

/** 从压缩结果中提取摘要消息正文(去掉 '[上下文摘要 — 之前 N 条已压缩]' 标记行),供缓存回写 */
function extractSummaryBody(messages: CompressionResult['messages']): string {
  const summaryMsg = messages.find(
    (m) => m.role === 'user' && m.content.startsWith('[上下文摘要'),
  );
  if (!summaryMsg) return '';
  const markerEnd = summaryMsg.content.indexOf(']\n');
  return markerEnd >= 0 ? summaryMsg.content.slice(markerEnd + 2) : '';
}

/** 执行多轮工具循环,直到 end_turn 或 maxIterations。messages 数组会被原地修改(追加 assistant + tool_result 消息) */
/**
 * 回合运行态旁路记录(2026-11-12)。
 *
 * ## 边界(写清楚,避免被误用)
 *
 * 这一层**只记录,不驱动**。回合何时开始、何时结束仍由 `runToolLoop` 自己决定;
 * 本层把「开始了 / 结束了(原因是什么)」落到 `~/.ihui/turns` 供重连与审计读。
 * 它不改变循环的任何判据 —— 记录失败一律吞掉,失效方向恒为"少一条记录"。
 *
 * ## 为什么必须与 reservedTurnNumber 同源
 *
 * G-633 已经有一套回合号预留(`reservedTurnNumber`,进程级原子分配器),
 * 那是并发安全的唯一真相源。这里**不另建序号**,只把同一套标识抄进运行态,
 * 否则两条序号线必然漂移(AGENTS §0.6)。
 */
function beginTurnTrace(params: { sessionId: string; now: number }): { turnId: string } | null {
  try {
    const ordinal = nextTurnOrdinal(params.sessionId);
    const record = createTurnRecord({
      id: `turn_${params.sessionId}_${ordinal}_${params.now}`,
      sessionId: params.sessionId,
      ordinal,
      at: params.now,
    });
    upsertTurn(params.sessionId, record);
    return { turnId: record.id };
  } catch {
    // 会话文件不存在/目录不可写 ⇒ 本会话不做运行态记录,不影响主流程。
    return null;
  }
}

/**
 * 把一条回合推进到终态。`stopReason` 直接来自循环出口,映射见
 * `endReasonFromStopReason`(穷尽表,不随手 if)。
 */
function finishTurnTrace(params: {
  trace: { turnId: string } | null;
  sessionId: string;
  stopReason: string;
  now: number;
}): void {
  if (!params.trace) return;
  try {
    const runtime = loadSessionRuntime(params.sessionId);
    const current = runtime.turns.find((t) => t.id === params.trace!.turnId);
    if (!current) return;

    // 从当前阶段直接推进到终态:走"最短合法路径"而不是伪造中间态。
    // 循环已经把活干完了,这里只是把结果记下来 —— 不需要也不应该回放
    // consuming/committing 的每一步(那是执行侧的事,不是观测侧的事)。
    const reason = endReasonFromStopReason(params.stopReason);
    const transition: TurnTransition =
      reason.kind === 'normal'
        ? { type: 'complete', at: params.now, reason }
        : reason.kind === 'cancelled'
          ? { type: 'cancel', at: params.now, reason }
          : { type: 'synthetic-finish', at: params.now, detail: reason.detail };

    // `complete` 只允许从 committing 进入;观测路径没走那一步,先补一次合法过渡。
    let cur = current;
    if (transition.type === 'complete' && cur.phase !== 'committing') {
      if (cur.phase === 'prepare') {
        const r = applyTurnTransition(cur, { type: 'begin-consuming', at: params.now });
        if (r.ok) cur = r.next;
      }
      const r2 = applyTurnTransition(cur, { type: 'begin-committing', at: params.now });
      if (r2.ok) cur = r2.next;
    }

    const res = applyTurnTransition(cur, transition);
    if (res.ok) upsertTurn(params.sessionId, res.next);
  } catch {
    // 同 beginTurnTrace:观测失败不阻断执行。
  }
}

/**
 * 第三十九轮：给原生执行器套一层幂等/续跑。
 *
 * 只换"这条调用要不要真的执行"；权限、超时、钩子、审计仍全部走内层 executeToolCall。
 * `IHUI_TOOL_REPLAY=0` 时逐字节回到改造前的行为（排查/对比用，默认开）。
 */
function maybeReplayToolExecutor(inner: ToolExecutor, workspacePath: string | undefined): ToolExecutor {
  if (process.env.IHUI_TOOL_REPLAY === '0') return inner;
  return createReplayToolExecutor(inner, {
    ...(workspacePath === undefined
      ? {}
      : { stateDir: path.join(workspacePath, '.ihui-agent', 'state') }),
  });
}

export async function runToolLoop(opts: RunToolLoopOptions): Promise<RunToolLoopResult> {
  let owned: ToolExecutor | undefined
  try {
    return await runToolLoopInner(opts, (executor) => {
      owned = executor
    })
  } finally {
    // retained REPL 的 worker 属于本回合自建执行器;回合结束必须释放,否则
    // 交互式 REPL 每回合都会留下一个已无引用的子进程和临时目录。
    await owned?.dispose?.()
  }
}

async function runToolLoopInner(
  opts: RunToolLoopOptions,
  onOwnedToolExecutor?: (executor: ToolExecutor) => void,
): Promise<RunToolLoopResult> {
  // 工具粒度钩子取消腿(G-424 移交票,"主会话补"那一行):生产装配面的回合 signal
  // 此前从未进 ToolContext ⇒ executeToolCall 里 ctx.signal 恒 undefined,取消打不到
  // runPreToolCall/runPostToolCall 的钩子子进程。这里一次性派生注入:有 opts.signal 才
  // 展开新对象(无 signal 时原样复用 opts.ctx,行为逐零差异);opts.ctx 在本函数内只读
  // 不写(已全量核点),浅拷贝无漂移面。
  // 第五十四轮：可取回性闸的工作区基准（一次赋值，本回合内所有折叠判定都用它）
  dedupWorkspacePath = opts.ctx.workspacePath
  const baseToolCtx: ToolContext = {
    ...opts.ctx,
    ...(opts.signal ? { signal: opts.signal } : {}),
    ...(opts.sessionId ? { sessionId: opts.sessionId } : {}),
    // 工具执行时 ctx 会被浅拷贝；已读状态必须挂在稳定作用域名上才能跨 read/write 传递。
    ...((opts.ctx.readFileStateKey ?? opts.sessionId)
      ? { readFileStateKey: opts.ctx.readFileStateKey ?? opts.sessionId }
      : { readFileStateKey: randomUUID() }),
  };
  // W4-14 第十七轴:回合预算只在本回合内共享;每个 runToolLoop 新建一份,
  // 多个 run_code 共用同一个可同步扣减的 remaining,回合结束自然丢弃。
  const ptcTurnBudget =
    opts.maxPtcTurnCalls === undefined
      ? undefined
      : createPtcTurnBudget(opts.maxPtcTurnCalls);
  // W4-14 第十九轴:回合并发闸也只在本回合内共享;缺省不设,保留单程序并发语义。
  const ptcTurnConcurrency =
    opts.maxPtcTurnConcurrentCalls === undefined
      ? undefined
      : createPtcTurnConcurrency(opts.maxPtcTurnConcurrentCalls);
  const toolCtx: ToolContext =
    ptcTurnBudget !== undefined || ptcTurnConcurrency !== undefined
      ? {
          ...baseToolCtx,
          ...(ptcTurnBudget === undefined ? {} : { ptcTurnBudget }),
          ...(ptcTurnConcurrency === undefined ? {} : { ptcTurnConcurrency }),
        }
      : baseToolCtx;
  // W4-14:执行器只在回合入口解析一次;default native 仍走 executeToolCall 的全套安全边界。
  // ptc 模式每次 run_code 自建/释放 runtime,绑定仍走 executeToolCall。
  const toolExecutor =
    opts.toolExecutor ??
    (opts.toolExecutorKind === 'ptc'
      ? createPtcReadOnlyExecutor({
          runner: executeToolCall,
          bindingTools: PTC_DEFAULT_BINDING_TOOL_NAMES,
          ...(opts.approvePtcBinding === undefined ? {} : { approveBinding: opts.approvePtcBinding }),
          maxBindingCalls: opts.maxPtcToolCalls,
          maxConcurrentBindingCalls: opts.maxPtcConcurrentCalls,
          maxBindingCallsByScope: opts.maxPtcScopeCalls,
          maxConcurrentCallsByScope: opts.maxPtcScopeConcurrentCalls,
          priorityAging: opts.maxPtcPriorityAging,
          bindingTimeoutMs: opts.maxPtcBindingTimeoutMs,
          turnBudget: ptcTurnBudget,
          turnConcurrency: ptcTurnConcurrency,
          retainState: opts.ptcRetained,
          osSandbox: opts.ptcOsSandbox,
          ...(opts.ptcOsSandboxRoot === undefined
            ? {}
            : { osSandboxRoot: opts.ptcOsSandboxRoot }),
        })
      : maybeReplayToolExecutor(createNativeToolExecutor(), baseToolCtx.workspacePath));
  if (opts.toolExecutor === undefined) onOwnedToolExecutor?.(toolExecutor)
  // G-632:异步解算启动即捕获当下分支代数 —— 解算期间 /fork、/branch、/sessions resume
  // 任何一次分支装配都会使代数 +1,落地口比对不等即作废本轮结果。
  const branchGeneration = captureBranchGeneration();
  let assistantText = '';
  let hadError = false;
  let iterations = 0;
  // 第四十轮：本回合的"看见过什么"台账。开关 IHUI_RESULT_FRESHNESS=0 时不建，
  // 整条路径逐字节回到旧行为（连一次 stat 都不做）。
  const freshnessLedger = freshnessEnabled() ? createFreshnessLedger() : null;
  const freshnessProbe = freshnessLedger ? nodeFreshnessProbe() : null;
  // G-633(2026-09-29):回合起点预留号。每轮循环开始时向进程级分配器原子预留,
  // 账本 turn/streamId 前缀都用它 —— 并发回合(多会话/多 agent)绝不复用同一 turnId。
  // 0 = 尚无预留(0 号永不发出,循环未启动时预建账本不会带号落盘)。
  let reservedTurnNumber = 0;
  // G-634(2026-09-29):取消结算观测口 —— 当前流已收到的内容(onDelta 实时同步;
  // 整轮文本落盘后即清零,保证结算出口只兜"未落盘的残段",绝不重复入账)。
  let inFlightStreamText = '';
  let totalPromptTokens = 0;
  let totalCompletionTokens = 0;
  let totalCostUsd = 0;
  let budgetLimited = false;
  /** cost-approval 的判定结果(只在传了 opts.costApproval 且触发预算闸时有值)。 */
  let costApprovalVerdict: CostApproval | null = null;
  /** 自动复审的累积状态(跨迭代保持)。 */
  let reviewState: ReviewState = INITIAL_REVIEW_STATE;
  const reviewPolicy = opts.reviewPolicy ?? DEFAULT_REVIEW_POLICY;
  /** 本次回合内是否已触发过一次"该复审了"(回合结束时回传给调用方)。 */
  let reviewDue = false;
  let lastErrorMessage = '';
  // 回合运行态旁路记录(2026-11-12):与既有 `reservedTurnNumber`(G-633)共用同一套
  // 回合标识,不另建第二份序号。**失败一律吞掉** —— 运行态记录是观测面,
  // 不得因为写盘失败而让真正的 agent 循环失败(失效方向恒为"少一条记录",不是"整轮挂").
  const turnTrace = opts.sessionId
    ? beginTurnTrace({ sessionId: opts.sessionId, now: Date.now() })
    : null;
  // W4-06 幂等双键：本回合的 turnId 注入工具上下文，供宿主缓存按
  // `turnId|toolCallId` 判定重试。没有 sessionId 的单发路径退化为进程级稳定值，
  // 绝不每次随机 —— 随机等于没有幂等。只替换本次 runToolLoop 的 options.ctx，
  // 不改调用方共享的 ToolContext（并行回合不会互相改写 turnId）。
  opts.ctx = {
    ...opts.ctx,
    turnId: turnTrace?.turnId ?? opts.sessionId ?? `cli-turn-${process.pid}`,
  };
  // V3#54(2026-09-28):工具连续失败反思换策略 —— 判据/阈值上提共享层
  // (createFailureStreakTracker + FAILURE_STREAK_STRATEGY_THRESHOLD,Python 等价
  // app/core/doom_loop.py 的 FailureStreakTracker;parity 由守门钉死)。
  const failureStreak = createFailureStreakTracker();
  // P1-2 Reminders:跨迭代持久化已注入的 reminder 类型(避免重复注入)
  const reminderInjected = new Set<string>();
  // WP2 工具面变更公告:每轮比对当轮可广告工具名与模型已知快照,有变化时在 reminder 注入点报一次
  const toolSurfaceTracker = createToolSurfaceTracker();
  // P0-3 SamplerActor:连续签名检测器(连续 N 次相同错误签名 / tool_call 模式判定死循环)
  const signatureDetector = new DoomLoopSignatureDetector();
  let signatureDoomDetected = false;
  // P0-3 DoomLoopDetector(滑动窗口):检测 LLM 重复调用相同工具相同参数的死循环
  // 灵感来源:参考行业 Agent 框架的 doom_loop 理念,简化为客户端工具调用层滑动窗口检测
  const doomLoopDetector = new DoomLoopDetector();
  let consecutiveDoomAlerts = 0;
  let slidingWindowDoomDetected = false;
  // P0-C(2026-09-17 立):plan 审批门 — 无可用审批机制时置 true,终止循环并返回 plan_approval_required
  let planApprovalRequired = false;
  /**
   * 零推进闸(本票)的两格状态:
   *  - `zeroProgressRemediesUsed`:已注入过几次补救提醒(上限 MAX_ZERO_PROGRESS_REMEDIES);
   *  - `noProgressDetected`:补救用尽仍零推进 ⇒ 收口 no_progress(非 0 退出)。
   * 两者只在 `opts.failOnNoProgress === true` 时被写,其余调用方(REPL/ACP)恒为初值。
   */
  let zeroProgressRemediesUsed = 0;
  let noProgressDetected = false;

  // P2-5 UsageLedger:使用调用方传入的账本(若无则内部创建临时实例,仅用于结果汇总)
  // 调用方传入时可通过 ledger.history / getChatState 获取详细使用情况
  const usageLedger = opts.usageLedger ?? new UsageLedger({ budgetCostUsd: opts.maxCostUsd });

  // P0-2 Interject:drain pending buffer 并作为新 user 消息追加。返回是否有 interjection 被 drain。
  // P0-4 扩展:支持 image content block,通过 formatInterjectionBlocks 转为文本
  function drainAndAppendInterjections(): boolean {
    if (!opts.drainInterjections) return false;
    const interjections = opts.drainInterjections();
    if (interjections.length === 0) return false;
    // P0-4 用 formatInterjectionBlocks 把 text/image 块统一转为字符串
    const content = formatInterjectionBlocks(interjections);
    if (content.length > 0) {
      opts.messages.push({ role: 'user', content });
    }
    return true;
  }

  // P1-2 Compaction V2:加载 settings 一次(feature flag 默认关闭,启用后用 LLM 摘要压缩)
  const settings = opts.settingsOverride
    ? { ...loadSettings(), ...opts.settingsOverride }
    : loadSettings();

  // ===== WP-2 三道守卫 + WP-3 已读状态:一次运行一个实例 =====
  // G-916940③:兜底默认改引用唯一容量出口 —— 用户没传 contextLimit 就按当前模型取容量;
  // 未知/空模型 id 时出口自身回落 DEFAULT_CONTEXT_CAPACITY,兜底语义("没传就用默认")不变。
  const guardContextLimit = opts.contextLimit ?? getModelContextCapacity(opts.modelId);
  const contextGuards = opts.contextGuards ?? new ContextGuards({ contextLimit: guardContextLimit });
  /** 已读文件跟踪器:压缩后重建提醒的数据源(信封落盘时也由它记账) */
  const readState = new ReadStateTracker();
  readState.collectFromMessages(opts.messages);
  /** 提醒段一旦因压缩点亮就持续注入(压缩掉的已读事实不会自己回来,直到本次运行结束) */
  let contextReminderActive = false;

  // 原生 function calling 三态解析(优先级:显式 opts.providerSupportsTools > settings.nativeFunctionCalling > 'auto')
  // 注意 false 是合法值,不能用 ?? 判断「是否显式传入」,必须用 !== undefined
  const nativeToolsMode =
    opts.providerSupportsTools !== undefined
      ? opts.providerSupportsTools
      : settings.nativeFunctionCalling ?? 'auto';
  // true/'auto' → 携带 tools 下发;false → 完全走 prompt 正则路径;auto 探测失败自动降级
  let nativeToolsEnabled = nativeToolsMode !== false;
  /** 降级发生的轮次;null=从未降级。满 NATIVE_TOOLS_RETRY_INTERVAL 轮重试一次原生。 */
  let nativeToolsDowngradeAt: number | null = null;

  // 生态扩展:本地 provider(Ollama / vLLM openai-compatible)直连采样。
  // resolveProvider 返回 kind 时,runToolLoop 用 streamOpenAiCompatible 替换默认 streamChat 远端路径;
  // 未配置本地 provider 时 kind 为 undefined,零回归。
  const localProvider = resolveProvider(settings);
  /**
   * G-686:本次 run 的 provider 请求准入句柄。
   *
   * **默认关**:`isRequestAdmissionEnabled()` 为 false 时 `requestAdmission` 与 `admissionKey`
   * 都是 undefined(`admissionRunId` 退化成空串,不派生 uuid),
   * 下面两处尝试点(`doSample` 的每一次尝试 / `sampleOnceLocal` 的每一次尝试)走的是
   * 与改动前逐字相同的路径。翻默认开的前置条件写在该模块头注,不在这里重复。
   *
   * run 身份每次 runToolLoop 一个(`randomUUID`):同一进程里并发多条 run 必须能互相区分,
   * 否则"按 run 轮转防饿死"会退化成"按 uuid 轮转"而永远只有一个桶。
   * 桶键 `${provider}/${model}`:本地 provider 用它的 kind,远端用 'remote'。
   */
  const requestAdmission: RequestAdmission | undefined = isRequestAdmissionEnabled()
    ? getRequestAdmission()
    : undefined;
  const admissionRunId = requestAdmission ? randomUUID() : '';
  const admissionKey = requestAdmission
    ? admissionBucketKey(localProvider.kind ?? 'remote', opts.modelId)
    : undefined;
  /**
   * tool_call_id 的配对已迁到 `bindToolCallIds`（按"最近一条 assistant 的 tool_calls 顺序"
   * 逐条绑定）。这里的全局 FIFO 队列已删除：它跨轮不重置、且只在"消息自身没 id"时消费，
   * 会在中断残留与会话恢复两种场景下把上一轮的 id 贴到本轮结果上。
   */

  /** 把内部消息列表映射为 OpenAI 兼容消息(role 'tool' 补 tool_call_id) */
  function toOpenAiMessages(
    msgs: Array<{
      role: string;
      content: string;
      tool_calls?: ChatMessageToolCall[];
      tool_call_id?: string;
    }>,
  ): ChatCompletionMessage[] {
    // 绑定判据是"它响应的那条 assistant 的第几个调用",不是全局 FIFO——后者在跨轮残留
    // 与会话恢复(历史 tool 消息丢 id)两种场景下都会错配,见 utils/tool-call-id-binding.ts。
    const bound = bindToolCallIds(msgs);
    return bound.map(({ message: m }) => {
      const role = m.role as ChatCompletionMessage['role'];
      if (role === 'tool') {
        return {
          role,
          content: m.content,
          // 绑定器只在缺失时补;补不出来是空串(bound=false 已在绑定器标记),不在这里编造。
          tool_call_id: m.tool_call_id ?? '',
        };
      }
      // assistant 的原生 tool_calls 必须原样回传，否则下一轮 provider 看不到调用与结果的配对。
      if (role === 'assistant' && Array.isArray(m.tool_calls) && m.tool_calls.length > 0) {
        return {
          role,
          content: m.content,
          tool_calls: m.tool_calls as ChatCompletionMessage['tool_calls'],
        };
      }
      return { role, content: m.content };
    });
  }

  // ── 流式期工具登记账本(见 ../stream-tool-ledger.ts)──────────────────
  // 每轮一条流一个账本。登记发生在 tool-call-start 到达的**当下**,不等流结束;
  // 满足准入线的只读调用当场提前发起执行,主执行路径再经 runOnce 复用同一个
  // promise —— 所以"提前跑"只会少等,绝不会多跑一次。
  // 辅助函数定义在循环外:收尾(finalizeLedger)必须在所有退出路径
  // (换册 / break / 被 catch 的异常)都跑得动,放循环体内它出不了作用域。
  /**
   * 提前执行的准入线(四条同时成立):
   * 1. 非 plan 待批 / 非 gathering 写阻断 —— 否则等于绕过 Plan Mode 的安全闸;
   * 2. 工具已注册且 dangerLevel === 'read' —— 有副作用的一律等主路径;
   * 3. 权限判定不落在 deny/ask —— 需要确认的必须回主路径走确认;
   * 4. 未挂 plugins —— preToolCall 钩子可能改写参数,提前跑就绕过了它。
   * 已知取舍:第 4 条让带插件的会话拿不到提前执行收益,这是有意的保守。
   */
  /**
   * 广告面 = 可执行面(2026-11-05 立)。
   *
   * 立因(现读实测):发给模型的 tools 清单一直下发**整份注册表**
   * (`toolsToProviderSchema(listTools())`),而拒绝判据 `checkPermission` 只在**调用时**生效
   * (全仓 `.deny` 除本模块外没有第二个消费者)。自主派发环 68 份转录里 `run_command` 被调
   * **40 次、几乎全部 success:false** —— 每一次都是一整轮迭代白烧(会话上限 40 轮)。
   * 无头会话没有审批人(`approverAvailable: false` 由本入口结构性声明,见上文注释),
   * 那些"要人批准"的工具对它而言**结构上不可能执行**;把它们摆在清单里,就是引诱模型去撞一堵墙。
   * 口径与本文既有裁决一致:**执行体只做它有权限做的事**。
   *
   * 判据**复用那一份现成的** `checkPermission`(§0.6,不另造第二把尺):
   *  · `deny` ⇒ 永不摘除项之外一律摘(白名单/黑名单/plan 档都是这句);
   *  · `ask` 且本会话没人可问 ⇒ 摘;但 `--allow-dangerous` 在场时不摘 —— 那时它是真能执行的;
   *  · 其余(含 `ask` 而人在场)⇒ 照原样广告,交互式会话的确认窗不受影响。
   * 失效方向:**过滤后为空 ⇒ 不应用过滤**并点名(宁可继续多给一次撞墙机会,
   * 也不让 native function calling 静默退化成 prompt 模式 —— 那是另一种更难诊断的失败)。
   */
  const advertisableTools = (all: ReturnType<typeof listTools>): ReturnType<typeof listTools> => {
    // PTC 模式只广告 run_code;原生工具仍在注册表供绑定,但不能让模型以为可直接调。
    const scoped = toolExecutor.kind === 'ptc'
      ? all.filter((t) => t.name === PTC_RUN_CODE_TOOL_NAME)
      : all;
    const mode = opts.ctx.permissionMode ?? 'default';
    const nobodyToAsk = opts.ctx.approverAvailable === false && opts.ctx.allowDangerous !== true;
    const kept = scoped.filter((t) => {
      const d = checkPermission(
        t.name,
        opts.ctx.permissions,
        mode,
        t.dangerLevel ?? 'read',
        undefined,
        withPermissionKeyAliases(t.nameAliases, t.contract?.permission?.permissionKey),
        // 广告面拿不到入参:allow/ask 内容规则按"可能命中"保留工具,deny 内容规则不摘工具。
        { matchSources: t.contract?.permission?.matchSources },
      );
      return isAdvertisableDecision(d, nobodyToAsk);
    });
    // PTC 的广告面本来就是单工具;为空时宁可零工具,也不能把原生工具越权放回去。
    if (toolExecutor.kind === 'ptc') return kept;
    if (all.length > 0 && kept.length === 0) {
      console.error(
        `⚠️ 广告面过滤后为空(整份注册表 ${all.length} 枚全被权限档判死)⇒ 原样下发不过滤,` +
          `以免 native function calling 静默降级成 prompt 模式`,
      );
      return all;
    }
    if (process.env.IHUI_DEBUG_TOOLS === '1') {
      console.error(`[dbg-tools] registry=${all.length} advertised=${kept.length} mode=${mode}`)
    }
    return kept;
  };

  const mayDispatchEarly = (toolName: string): boolean => {
    if (opts.signal?.aborted) return false;
    if (opts.planFirst && !opts.planApproved) return false;
    if (opts.planMachine?.isWriteBlocked()) return false;
    if (opts.plugins) return false;
    const tool = getTool(toolName);
    if (!tool || tool.dangerLevel !== 'read') return false;
    const mode = opts.ctx.permissionMode ?? 'default';
    return (
      checkPermission(
        toolName,
        opts.ctx.permissions,
        mode,
        tool.dangerLevel,
        undefined,
        withPermissionKeyAliases(tool.nameAliases, tool.contract?.permission?.permissionKey),
        { matchSources: tool.contract?.permission?.matchSources },
      ) === 'allow'
    );
  };
  /**
   * 提前发起一次只读执行;抛错原样上送,由账本记成 ok=false。
   * 同步返回 promise(不包 async)—— 时序敏感测试对微任务跳数敏感,包装层会
   * 平白多推节拍,让"登记即起跑"在断言里慢一拍。
   */
  const dispatchEarlyTool =
    (name: string, args: Record<string, unknown>) =>
    (): Promise<unknown> =>
      toolExecutor.execute({ name, arguments: args }, toolCtx);
  const newLedger = (): StreamToolLedger =>
    new StreamToolLedger({
      // G-633:turn 用回合起点 reserve 出的进程级唯一号,不再用会话内迭代计数 ——
      // 并发回合各自从 1 数起会复用同一 turnId,落盘的快照/审计事实就无法归轮。
      turn: reservedTurnNumber,
      // streamId 带预留号前缀:跨流日志/对账一眼能定位是哪个回合发的流(uuid 仍保证唯一)
      streamId: `t${reservedTurnNumber}-${randomUUID()}`,
      mayRunEarly: mayDispatchEarly,
    });
  let ledger = newLedger();
  let ledgerFinalized = false;
  /**
   * 收尾当前账本并交付快照。幂等 —— 换册前、每轮尾、循环退出后都可放心调。
   * end_of_stream 的真实时机是**本轮所有调用都已派发/裁决之后**:在派发之前
   * 收尾会把"待主路径执行"的条目误判成 stranded,快照也会谎报它们没跑过。
   */
  const finalizeLedger = (): void => {
    if (ledgerFinalized) return;
    ledgerFinalized = true;
    const stranded = ledger.markEndOfStream();
    if (stranded.length > 0) {
      process.stderr.write(
        chalk.yellow(
          `[tool-ledger] ${formatLedgerSummary(ledger.snapshot())} stranded=${stranded.map((e) => e.toolName).join(',')}\n`,
        ),
      );
    }
    // 空账本不发工件:没有调用的轮次不需要对账,回调不该为它制造噪音
    if (ledger.size > 0) {
      const snap = ledger.snapshot();
      // 两条独立出口:外部回调是 REPL/恢复对账接缝(可选);审计上报是
      // 生产写入源(86A)—— 它不依赖外部回调是否被传入,否则"接线"又会被
      // 下一个没传 opts 的入口静默旁路。
      opts.onToolLedgerSnapshot?.(snap);
      void reportToolLedgerSnapshotToAudit(snap);
    }
  };
  /** 换一条新流 = 先收尾旧册(已提前发起的执行不得没有记录),再开新册 */
  const installFreshLedger = (): void => {
    finalizeLedger();
    ledger = newLedger();
    ledgerFinalized = false;
  };

  /**
   * WP-8③ 采集面:goal 校验只认"本轮真跑过什么"。这里存的是工具调用与结果,
   * **不含**模型自述 —— 自述只能当对照,不构成证据(§8 禁止模型自评 yes)。
   */
  const goalCallRecords: GoalToolCallRecord[] = [];

  /**
   * §8 第 4 步续跑所需的三个状态:本轮结论、连续未过计数、收口标志。
   * `verification` 在这里声明而不是在循环尾部声明,是因为校验现在发生在**循环内的
   * end_turn 位**(未过要回灌续跑);循环尾部那段只兜"根本没走到 end_turn 校验位"的路径。
   */
  let verification: GoalVerification | null = null;
  let goalConsecutiveFailures = 0;
  let goalBlocked = false;
  let goalDeliverUnverified = false;

  /**
   * G-425(2026-10-07 拍板)输出截断有界续写的三个状态位:
   * - outputTokenContinuationCount:当前恢复段已用续写次数(正常步归零,≤3 次,判据在
   *   ./agent-output-continuation.ts,与上游 turn-output-token-continuation.ts 同形);
   * - pendingOutputContinuationPrompt:待下发的续写补丁。**只进下一轮的 requestMessages
   *   (每轮从 opts.messages 重建的局部视图),绝不 push 进 opts.messages** —— 这是
   *   "续写 prompt 排除出持久历史"的承载方式:--resume / 会话落库(saveSession 只收
   *   messages)/ 压缩历史里结构性不存在这条补丁;
   * - lastFinishReason:最后一次成功响应的结束原因,终局随 RunToolLoopResult 透传给端上。
   */
  let outputTokenContinuationCount = 0;
  // G-1104166(2026-10-10 拍板「有界续写 + 端上截断徽章」):全轮累计续写次数 ——
  // 与上面按恢复段归零的 outputTokenContinuationCount 不同,本数只增不减,随 result
  // 的 outputContinuationsUsed 透传给端上(headless 'complete' 事件同批)。
  let outputTokenContinuationsUsed = 0;
  let pendingOutputContinuationPrompt: { role: 'user'; content: string } | null = null;
  let lastFinishReason: string | undefined;

  try {
    for (let i = 0; i < opts.maxIterations; i++) {
      iterations = i + 1;
      // G-633 回合起点预留号:先 reserve 再落盘 —— 本轮的账本登记/快照/审计上报
      // 都归属这个进程级唯一号;换流(supersede/超限重读)沿用同一号(粒度是回合)。
      reservedTurnNumber = reserveTurnNumber();
      await opts.onIteration?.(iterations, opts.maxIterations);

      // P2-4 agent-lifecycle:turnStart hook(每轮开始触发,粒度细于 sessionStart)
      await runHook('turnStart', {
        workspacePath: opts.ctx.workspacePath,
        sessionId: opts.sessionId,
        turnNumber: iterations,
        maxTurns: opts.maxIterations,
      }, { signal: opts.signal });

      // P0-2 Interject:本轮 LLM 调用前 drain,处理上一轮工具执行期间用户输入的 interjection
      // 让 LLM 本轮看到 tool_result + user interjection,自然响应
      drainAndAppendInterjections();

      // 默认 128K:与 @ihui/api-client DEFAULT_CONTEXT_CAPACITY 跨端一致,旧值 8000 会在 ~7k token 就触发 88% 自动压缩
      const guarded = await contextGuards.compactIfNeeded(
        opts.messages,
        iterations,
        opts.compactContext
          ? (msgs, gctx) => Promise.resolve(opts.compactContext!(msgs as ChatMessage[], gctx))
          : (msgs, gctx) =>
              decideCompaction(msgs as ChatMessage[], settings, {
                contextLimit: guardContextLimit,
                modelId: opts.modelId,
                modelChannel: opts.modelChannel,
                sessionId: opts.sessionId,
                lastActivityAtMs: gctx.lastActivityAtMs,
              }),
      );
      if (guarded.userDiagnostic) {
        // 熔断后不再自动压缩,但**必须**让用户知道为什么不动了(静默停止会被当成卡死)
        process.stderr.write(chalk.yellow(`[context-guard] ${guarded.userDiagnostic}\n`));
        opts.onContextDiagnostic?.(guarded.userDiagnostic);
      }
      // L5669①:compaction 把已返回的技能正文摘要抹掉后,清"已加载"标记 —— 模型必须重新
      // 调 Skill 工具过前置门、重新拿到正文;目录(名字/描述)仍在 system prompt,不重置。
      if (guarded.compressed) resetLoadedSkills();
      // 本轮真正下发的消息:压缩后的结果 + (压缩过则)重建的"最近已读文件"提醒段
      let requestMessages = guarded.messages;
      const readStateReminder = contextReminderActive || guarded.compressed ? readState.buildReminder() : null;
      if (readStateReminder) {
        contextReminderActive = true;
        requestMessages = [...requestMessages, { role: 'user' as const, content: readStateReminder }];
      }
      // goal-b49/Z1 派发腿之一(turnStart 位):插件贡献的正文**只进本轮下发视图**,与 G-425
      // 续写补丁同一条纪律 —— 不 push 进 opts.messages,所以 --resume / 会话落库 / 压缩历史里
      // 结构性没有它;正文本身走 reference_data 档(第三方内容不得披宿主语气),出处标签由宿主填。
      const pluginTurnInput = await buildPluginTurnInputSection(opts.plugins, {
        workingDir: opts.ctx.workspacePath,
        turnNumber: iterations,
        maxTurns: opts.maxIterations,
        sessionId: opts.sessionId,
      });
      if (pluginTurnInput) {
        requestMessages = [...requestMessages, { role: 'user' as const, content: pluginTurnInput }];
      }
      // G-425:上一轮被截断 ⇒ 续写补丁作为最后一条 user 消息进**本轮下发视图**(排在
      // read-state 提醒之后,保证"接着说"是模型看到的最后一条指令)。下发后立即清空:
      // 补丁只服务一次请求;若本次续写又被截断,决策点会再放一份新的进来。
      if (pendingOutputContinuationPrompt !== null) {
        requestMessages = [...requestMessages, pendingOutputContinuationPrompt];
        pendingOutputContinuationPrompt = null;
      }

      let iterationText = '';
      let iterError = false;

      // 原生 function calling:携带 tools schema 下发 + 收集 SSE tool-call 事件
      // auto 模式下 nativeToolsEnabled 探测失败会被置 false,后续迭代永久降级 prompt 模式
      // 2026-11-05:下发前按**同一个权限判据**过滤(广告面=可执行面),无头会话不再被引诱去撞
      // 结构上执行不了的墙(实测 run_command 40 次调用几乎全拒,每次烧掉一整轮迭代)。
      // 2026-11-27 P0:降级不再永久 —— 满 NATIVE_TOOLS_RETRY_INTERVAL 轮重试一次原生
      if (shouldRetryNativeTools(nativeToolsEnabled, nativeToolsDowngradeAt, iterations)) {
        nativeToolsEnabled = true;
        nativeToolsDowngradeAt = null;
        process.stderr.write(chalk.dim('[native-fc] 距上次降级已满重试间隔,重试原生 tools\n'));
      }
      let nativeToolEvents: ParsedToolCall[] = [];
      const advertisedTools = advertisableTools(listTools());
      observeToolSurface(toolSurfaceTracker, advertisedTools.map((t) => t.name));
      const useNativeTools = nativeToolsEnabled && advertisedTools.length > 0;
      // P0 tool_choice:缺省不写字段(逐字节兼容);buildNativeToolsBody 空 tools 返回 undefined
      const nativeExtraBody = useNativeTools
        ? buildNativeToolsBody(toolsToProviderSchema(advertisedTools), opts.toolChoice, opts.parallelToolCalls)
        : undefined;

      // 每轮一条流:换册前先收尾旧册(finalizeLedger 幂等 —— 上一轮尾已收尾则此处为 no-op;
      // 走过 continue 早退路径的旧册则在此交账,已提前发起的执行不得没有记录)。
      installFreshLedger();

      const doSample = (withTools: boolean) =>
        sampleWithRetry(
          {
            modelId: opts.modelId,
            modelChannel: opts.modelChannel,
            messages: requestMessages as ChatMessage[],
            signal: opts.signal,
            // WP-2 守卫一的取数口:provider 回来的 usage 是真值复测唯一的权威基准,
            // 估算(BPE)与实发量可能差数千 token,只按估算判"压没压下去"会误判成功。
            onUsage: (u) => {
              contextGuards.recordProviderUsage({ promptTokens: u.promptTokens, totalTokens: u.totalTokens });
            },
            onDelta: (delta) => {
              iterationText += delta;
              inFlightStreamText = iterationText; // G-634 取消结算观测口实时同步
              void opts.onDelta?.(delta);
            },
            // F-127:重试前回滚本段 —— 本地累积缓冲与渲染层同步作废,最终只剩最后一次 attempt 的文本
            onDeltaReset: () => {
              iterationText = '';
              inFlightStreamText = '';
              void opts.onDeltaReset?.();
            },
            // 推理过程增量透传:未传 onReasoning 时零开销(opts.onReasoning 为 undefined 则不开 onReasoning)
            ...(opts.onReasoning
              ? { onReasoning: (delta: string) => { void opts.onReasoning?.(delta); } }
              : {}),
            // 执行计划快照透传(plan_updated):REPL 借此驱动实时任务状态行
            ...(opts.onPlanUpdate ? { onPlanUpdate: opts.onPlanUpdate } : {}),
        ...(opts.onInjectionApplied ? { onInjectionApplied: opts.onInjectionApplied } : {}),
        ...(opts.onRetryScheduled ? { onRetryScheduled: opts.onRetryScheduled } : {}),
        ...(opts.onCitations ? { onCitations: opts.onCitations } : {}),
        ...(opts.onSteer ? { onSteer: opts.onSteer } : {}),
        ...(opts.onBudget ? { onBudget: opts.onBudget } : {}),
        ...(opts.onCompaction ? { onCompaction: opts.onCompaction } : {}),
        ...(opts.onSubagentSpawn ? { onSubagentSpawn: opts.onSubagentSpawn } : {}),
        ...(opts.onSubagentProgress ? { onSubagentProgress: opts.onSubagentProgress } : {}),
        ...(opts.onSubagentEnd ? { onSubagentEnd: opts.onSubagentEnd } : {}),
        ...(opts.onTerminalStart ? { onTerminalStart: opts.onTerminalStart } : {}),
        ...(opts.onTerminalEnd ? { onTerminalEnd: opts.onTerminalEnd } : {}),
        ...(opts.onQuestion ? { onQuestion: opts.onQuestion } : {}),
        ...(opts.onQuestionResolved ? { onQuestionResolved: opts.onQuestionResolved } : {}),
        ...(opts.onFallback ? { onFallback: opts.onFallback } : {}),
        ...(opts.onToolSummary ? { onToolSummary: opts.onToolSummary } : {}),
        ...(opts.onToolDelegate ? { onToolDelegate: opts.onToolDelegate } : {}),
        ...(opts.onFinishReason ? { onFinishReason: opts.onFinishReason } : {}),
        // 差距①(2026-11-13):inputId 与回执回调逐项透传(与 onBudget 同一条纪律)。
        // 注意:本调用是**主轮**;compaction sampler 是另一条独立流,不在此处,故不会因
        // 带 conversationId 而被会话 FIFO lane 串行化(那个风险只在给副流补 inputId 时才成立)。
        ...(opts.inputId ? { inputId: opts.inputId } : {}),
        ...(opts.onSendAdmissionReceipt
          ? { onSendAdmissionReceipt: opts.onSendAdmissionReceipt }
          : {}),
        ...(opts.onPartialDone ? { onPartialDone: opts.onPartialDone } : {}),
        // D19 终端实时输出增量透传(terminal_delta):REPL 借此把命令 stdout/stderr 逐行打进终端
        ...(opts.onTerminalDelta ? { onTerminalDelta: opts.onTerminalDelta } : {}),
        // D151 命令等待键盘输入透传(terminal_interaction):REPL 借此在终端交代"命令在等你敲一行"
        ...(opts.onTerminalInteraction ? { onTerminalInteraction: opts.onTerminalInteraction } : {}),
            sampler: opts.sampler,
            // G-686 准入(未启用时整块展开为空 ⇒ 与改动前逐字同行为)
            ...(requestAdmission && admissionKey
              ? { admission: requestAdmission, admissionRunId, admissionKey }
              : {}),
            ...(withTools && nativeExtraBody ? { extraBody: nativeExtraBody } : {}),
            ...(withTools
              ? {
                  onToolCallEvent: (event: { type: string; toolCallId: string; toolName: string; args?: Record<string, unknown> }) => {
                    if (event.type === 'tool-call-start') {
                      const args = event.args ?? {};
                      nativeToolEvents.push({ name: event.toolName, arguments: args, id: event.toolCallId });
                      // 流内即时登记:满足准入线的只读调用当场开跑,不等整条流读完
                      ledger.register(
                        { toolCallId: event.toolCallId, toolName: event.toolName, args },
                        dispatchEarlyTool(event.toolName, args),
                      );
                    }
                  },
                }
              : {}),
          },
          (attempt, errMsg, severity, delayMs) => {
            const formatted = formatSSEError(new Error(errMsg));
            process.stderr.write(
              chalk.yellow(`[retry] 第 ${attempt}/${SAMPLER_MAX_RETRIES} 次重试(${severity})${delayMs}ms 后: ${formatted.message}\n`),
            );
          },
        );

      // 本地 provider(Ollama/vLLM)单次采样:错误语义与 sampleWithRetry 对齐(不抛出,返回 { error })
      const sampleOnceLocal = async (withTools: boolean): Promise<{ error?: string; finishReason?: string }> => {
        // G-686:本地直连也是"对 provider 的一次尝试",同一把闸门;未启用时 ticket 恒 undefined。
        let localTicket: AdmissionTicket | undefined;
        if (requestAdmission && admissionKey) {
          try {
            localTicket = await requestAdmission.acquire(admissionRunId, admissionKey, {
              signal: opts.signal,
            });
          } catch (e) {
            if (isAdmissionAbortError(e)) return { error: 'aborted' };
            throw e;
          }
        }
        const result = await streamOpenAiCompatible({
          url: localProvider.chatCompletionsUrl!,
          model: localProvider.model || opts.modelId,
          ...(localProvider.apiKey ? { apiKey: localProvider.apiKey } : {}),
          messages: sanitizeMessagesForTransport(toOpenAiMessages(requestMessages)),
          ...(withTools && nativeExtraBody
            ? { tools: (nativeExtraBody as { tools?: unknown[] }).tools }
            : {}),
          ...(opts.sampler?.temperature !== undefined
            ? { temperature: opts.sampler.temperature }
            : {}),
          ...(opts.sampler?.maxTokens !== undefined
            ? { maxTokens: opts.sampler.maxTokens }
            : {}),
          signal: opts.signal,
          onDelta: (delta) => {
            iterationText += delta;
            inFlightStreamText = iterationText; // G-634 取消结算观测口实时同步
            void opts.onDelta?.(delta);
          },
        });
        /**
         * 输出被长度上限截断**必须让用户看得见**。
         *
         * 立因:`streamOpenAiCompatible` 早就把 `choice.finish_reason` 收进了结果
         * (`provider/local.ts` 的 `acc.finishReason`),但本消费点此前只取 `result.error`,
         * 结束原因被原地丢弃 —— 于是模型话说一半就停,终端看起来与"正常说完"逐字相同,
         * 用户把残缺回复当成完整回复(本仓"静默变短等于伪造完整性"同一条禁令,
         * 见本文件 [doom-loop] pattern 超长那处的写法)。
         *
         * 口径:只认 `finishReason === 'length'`(provider 明示"因长度上限而停")。
         * `stop` / `tool_calls` / 上游根本没发 三档**一律不喊**,所以本提示不会误报;
         * 远端 `streamChat` 那一侧今天拿不到这个字段(内部 SSE 契约不携带 stop/length 原因),
         * 属 ai-service 契约那一格,不在本票射程。
         *
         * 形态选择:沿用本文件既有同类提示(`[context-guard]` / `[native-fc]` / `[doom-loop]`)
         * 的 stderr + chalk 一档,不新增 SSE 事件、不改 local.ts 的解析语义;措辞走
         * `cli.truncatedByLength` 词表(五语言)—— 这一族的界面措辞在本端已收进语言包
         * (与 `cli.steerApplied` / `cli.citationSources` 同形),不在此写死中文。
         */
        if (result.finishReason === 'length') {
          process.stderr.write(chalk.yellow(`[truncated] ${t('cli.truncatedByLength')}\n`));
        }
        for (const tc of result.toolCalls) {
          nativeToolEvents.push({ name: tc.name, arguments: tc.arguments, id: tc.id });
          // 本地 provider 的 tool_calls 在流读完才拿到:登记仍要做(账本是对账依据),
          // 但提前执行没有意义,所以不传 run。
          ledger.register({ toolCallId: tc.id, toolName: tc.name, args: tc.arguments });
        }
        /**
         * G-686 结算。
         *
         * `retryable: false` 是**如实登记而不是判据**:`provider/local.ts` 的失败面只有一个
         * `error: string`(HTTP 状态被拼进文案 `请求失败（${resp.status}）`),没有结构化
         * status/severity 可喂 —— 按本仓"不得拿错误文本决定分支"的禁令,这里不做文案解析,
         * 于是本地 provider 的失败一律落 'ended'(只归还名额、不喂限流信号)。
         * ⇒ **Ollama/vLLM 这一侧今天只有"限并发"生效,"减 cap"那一半不生效**,已登记为未覆盖格。
         */
        localTicket?.settleFromInput({ ok: !result.error, retryable: false });
        // G-425:结束原因必须随采样结果上交 —— 本地 provider 面唯一拿得到 finish_reason
        // 的出口,截断续写的判据与 result.finishReason 透传都从这里取数。
        return result.error ? { error: result.error, finishReason: result.finishReason } : { finishReason: result.finishReason };
      };

      const sampleOnce = localProvider.kind
        ? (withTools: boolean) => sampleOnceLocal(withTools)
        : (withTools: boolean) => doSample(withTools);

      let samplerResult = await sampleOnce(useNativeTools);

      // auto 探测降级:provider 拒绝 tools("not supported")→ 本轮降级 prompt 模式重试,后续不再携带 tools
      if (samplerResult.error && useNativeTools && isToolsUnsupportedError(samplerResult.error)) {
        nativeToolsEnabled = false;
        nativeToolsDowngradeAt = iterations;
        iterationText = '';
        nativeToolEvents = [];
        // 重读同一条逻辑流:旧账本先收尾交账再作废(否则上一趟的登记会被误判成 stranded,
        // 而已提前发起的执行会随旧册一起"执行过但账本无记录")
        installFreshLedger();
        process.stderr.write(chalk.dim('[native-fc] provider 不支持原生 tools,降级为 prompt 模式\n'));
        samplerResult = await sampleOnce(false);
      }

      // WP-2 守卫三装车:连请求本身都被拒(prompt-too-long)时,按**完整 round 边界**
      // 整组丢弃最老轮次后重试一次。只改写本轮下发的 requestMessages,
      // 不动 opts.messages(与压缩同构:历史是事实,下发的是裁剪后的视图)。
      if (samplerResult.error && isPromptTooLongErrorMessage(samplerResult.error)) {
        const recovery = recoverAfterOverflow(requestMessages, { contextLimit: guardContextLimit });
        if (recovery.resolved) {
          requestMessages = recovery.messages;
          contextGuards.touchActivity();
          iterationText = '';
          nativeToolEvents = [];
          // 同上一条:重发本轮请求 = 新的一条流,旧账本先收尾(快照照交)再作废
          installFreshLedger();
          process.stderr.write(
            chalk.yellow(
              `[context-guard] 上下文超长:已整组丢弃最老 ${recovery.droppedRounds} 轮后重试(${recovery.beforeTokens}→${recovery.afterTokens} tokens)\n`,
            ),
          );
          samplerResult = await sampleOnce(useNativeTools);
        } else {
          const diagnostic =
            contextGuards.diagnosticMessage ??
            '上下文已超出模型窗口且没有可整组丢弃的历史轮次,请开新会话或改用分块读取(offset/limit)后重试。';
          process.stderr.write(chalk.yellow(`[context-guard] ${diagnostic}\n`));
          opts.onContextDiagnostic?.(diagnostic);
        }
      }

      if (samplerResult.error) {
        iterError = true;
        hadError = true;
        const formatted = formatSSEError(new Error(samplerResult.error));
        lastErrorMessage = formatted.message;
        if (formatted.severity === 'auth' || formatted.severity === 'forbidden') {
          process.stderr.write(chalk.red(`[${formatted.severity}] ${formatted.title}: ${formatted.rawMessage}\n`));
        } else if (formatted.severity === 'ratelimit') {
          process.stderr.write(chalk.yellow(`[rate-limit] ${formatted.message}\n`));
        } else if (formatted.severity === 'server') {
          process.stderr.write(chalk.red(`[server] ${formatted.title}: ${formatted.rawMessage}\n`));
        } else {
          process.stderr.write(chalk.red(`[error] ${formatted.title}: ${formatted.rawMessage}\n`));
        }
        void opts.onError?.(formatted.message);
        // P0-3 记录错误签名,检测 doom loop(连续 N 次相同错误)
        signatureDetector.recordError(samplerResult.error);
        if (signatureDetector.isDoomLoop()) {
          signatureDoomDetected = true;
          process.stderr.write(
            chalk.red(`[doom-loop] 连续 ${STUCK_CONSECUTIVE_THRESHOLD} 次相同错误签名,判定陷入死循环,终止\n`),
          );
          void opts.onError?.(`Doom loop detected: 连续 ${STUCK_CONSECUTIVE_THRESHOLD} 次相同错误`);
          break;
        }
      }

      if (iterError) {
        // P2-4 agent-lifecycle:turnError hook(本轮出错,单轮失败不等于 agent 终止)
        await runHook('turnError', {
          workspacePath: opts.ctx.workspacePath,
          sessionId: opts.sessionId,
          turnNumber: iterations,
          error: lastErrorMessage,
        }, { signal: opts.signal });
        break;
      }

      // G-425:留档最后一次成功响应的结束原因(终局随 result 透传给端上;远端流拿不到 ⇒ undefined)
      lastFinishReason = samplerResult.finishReason;

      // Token 累计:prompt 从压缩后 messages 估算,completion 从 iterationText 估算
      const iterPromptTokens = estimateMessagesTokens(requestMessages);
      const iterCompletionTokens = estimateTokens(iterationText);
      // WP-2 守卫一装车:压缩过的轮次用 provider 真值复测,不把"摘要生成成功"当"压缩成功"。
      // 未压缩的轮次内部直接返回 null(不给无关请求打分)。
      const reverified = contextGuards.verifyAfterRequest({
        messages: requestMessages,
        ...(typeof guarded.compression?.compressedTokens === 'number'
          ? { tokensAfterCompaction: guarded.compression.compressedTokens }
          : {}),
      });
      if (reverified && !reverified.meetsTarget) {
        console.warn(
          chalk.yellow(
            `  ⚠️ [context-guard] 压缩后仍高于目标线:${reverified.effectiveTokens}/${guardContextLimit}` +
              `(source=${reverified.source},下一轮预测 ${reverified.nextTurnPredictedTokens},` +
              `${reverified.nextTurnWouldTrigger ? '仍会触发压缩' : '预计不再触发'})`,
          ),
        );
      }
      totalPromptTokens += iterPromptTokens;
      totalCompletionTokens += iterCompletionTokens;
      const iterCostUsd = estimateIterationCost(opts.modelId, iterPromptTokens, iterCompletionTokens);
      totalCostUsd += iterCostUsd;

      // P2-5 UsageLedger:记录本轮 token 使用(供调用方查询历史/预算状态)
      usageLedger.recordTurn(iterPromptTokens, iterCompletionTokens, iterCostUsd);

      // Cost guard(2026-11-12 接线 cost-approval):
      //   未传 costApproval ⇒ 与引入前逐字相同(到点硬停),零回归;
      //   传了 ⇒ 走五档判定。注意 unjudged 一律按"不放行"处理 ——
      //   量不到就不放行,失效方向恒为保守。
      if (opts.maxCostUsd !== undefined && totalCostUsd >= opts.maxCostUsd) {
        const verdict = opts.costApproval
          ? decideCostApproval({
              mandatory: opts.costApproval.mandatory,
              failureMode: opts.costApproval.failureMode,
              category: opts.costApproval.category,
              balance: opts.costApproval.balance,
              cost: totalCostUsd,
              decision: opts.costApproval.decision,
            })
          : null;

        // 判定结果**一律记下**(proceed 也要记):调用方要能回答"这次为什么放行/为什么停"。
        // 只在拦截分支记录会让 proceed 变成"没有判定",而"没有判定"与"判过并放行"
        // 对审计是两件不同的事。
        costApprovalVerdict = verdict;

        // proceed 才放行(继续循环);其余全部停 —— 包括 unjudged。
        if (verdict === null || verdict.disposition !== 'proceed') {
          budgetLimited = true;
          opts.messages.push({ role: 'assistant', content: iterationText });
          assistantText += iterationText;
          inFlightStreamText = ''; // G-634:已落盘的内容移交完毕,结算口清零防重
          break;
        }
      }

      opts.messages.push({ role: 'assistant', content: iterationText });
      assistantText += iterationText;
      inFlightStreamText = ''; // G-634:已落盘的内容移交完毕,结算口清零防重

      // 账本收尾不在这里 —— markEndOfStream 必须发生在**本轮派发/裁决之后**:
      // 在派发前收尾会把"待主路径执行"的条目谎报成 stranded,快照也会谎报没跑过。
      // 单一出口是 finalizeLedger(本轮尾 + 循环退出后各调一次,幂等)。

      // 工具调用提取:原生 SSE tool-call 事件优先,解析不到降级走正则(无 FC 能力模型路径)
      const toolCalls = extractToolCalls(
        nativeToolEvents.length > 0 ? { tool_calls: nativeToolEvents } : undefined,
        iterationText,
      );

      /**
       * 原生闭环的第一半：助手消息必须带着 `tool_calls` 落历史，下一轮 `role:'tool'`
       * 才有可配对的 `tool_call_id`。只在**所有调用都有 id** 时开启 —— 正则解析的
       * 旧式调用没有 id，硬造 id 会让 provider 侧出现"调用/结果对不上"的假协议。
       */
      const nativeToolProtocol =
        useNativeTools &&
        nativeToolEvents.length > 0 &&
        toolCalls.length > 0 &&
        toolCalls.every((c) => typeof c.id === 'string' && c.id.length > 0);
      if (nativeToolProtocol) {
        const lastAssistant = opts.messages[opts.messages.length - 1];
        if (lastAssistant?.role === 'assistant') {
          lastAssistant.tool_calls = toolCalls.map((c) => ({
            id: c.id as string,
            type: 'function' as const,
            function: { name: c.name, arguments: JSON.stringify(c.arguments) },
          }));
        }
      }

      if (toolCalls.length > 0) {
        // G-425:模型给出工具调用 ⇒ turn 正常推进,截断恢复段自然结束,续写预算归零
        // (上游 completeOutputTokenRecovery 同语义)。
        outputTokenContinuationCount = 0;
      }

      if (toolCalls.length === 0) {
        /**
         * G-425(2026-10-07 拍板:抄上游)—— 输出被 max_tokens 截断 ⇒ 有界续写(≤3 次)。
         *
         * 走到这里时部分 assistant 文本已在上文照常落历史/assistantText(上游同语义:
         * partial 照存,用户已流式看到的残句不蒸发)。本步只做续写裁决:
         * - 'continue':续写补丁挂进 pendingOutputContinuationPrompt(下一轮顶端追加到
         *   requestMessages,**不进 opts.messages**),计数 +1 后 continue —— 不走 end_turn
         *   的 goal 校验/interjection 收口,因为"话说一半被上限掐断"不是"模型自宣完成";
         * - 'exhausted':3 次续写预算用尽仍截断,必须喊出来(静默变短=伪造完整性),
         *   并随 result.outputTruncated=true 让端上可判;随后照常走 end_turn 收口;
         * - 'none':本步不是截断(正常 stop / tool_calls / 上游没发),恢复预算归零。
         */
        const continuationDecision = classifyOutputTokenContinuation({
          finishReason: samplerResult.finishReason,
          toolCallCount: 0,
          continuationCount: outputTokenContinuationCount,
        });
        if (continuationDecision === 'continue') {
          outputTokenContinuationCount += 1;
          outputTokenContinuationsUsed += 1;
          // G-1104166 端上截断徽章:续写不能静默 —— 次数(第 n/3 次)与原因(finish_reason
          // 原文,raw 家族透传值照显)随行可见。前缀用 [auto-continue] 而非 [truncated]:
          // 后者是只提示门(门 115)的行前缀,其测试按行数钉死口径,徽章混入同族计数
          // 会把 truncation-visible-notice 两例翻红(实测);正文措辞同样避开
          // 「长度上限被截断」子串。
          process.stderr.write(
            chalk.yellow(
              `[auto-continue] ${t('cli.truncationContinuationBadge', {
                count: outputTokenContinuationCount,
                max: MAX_OUTPUT_TOKEN_CONTINUATIONS,
                reason: String(samplerResult.finishReason ?? 'unknown'),
              })}\n`,
            ),
          );
          pendingOutputContinuationPrompt = createOutputTokenContinuationMessage();
          continue;
        }
        if (continuationDecision === 'exhausted') {
          process.stderr.write(chalk.yellow(`[truncated] ${t('cli.truncatedContinuationExhausted')}\n`));
        }
        outputTokenContinuationCount = 0;
        // P0-2 Interject:end_turn 时再 drain 一次,处理 LLM 调用期间用户输入的 interjection
        // 如果有 interjection,不 break,continue 进入下一轮让 LLM 响应
        if (drainAndAppendInterjections()) {
          continue;
        }
        /**
         * 零推进收口(本票) —— 这一轮模型**既没调工具也没说一句话**。
         *
         * 病灶:此前这条直落 `end_turn`,于是 `stopReasonToExitCode` 给出 0,调度器
         * (`scripts/auto-evolve.mjs` 的 `status === 0 ⇒ session-ok`)把"什么都没做"记成
         * "会话成功",票面零推进而账面全绿。全仓此前没有任何空回复守卫。
         *
         * 判据只取两个事实(`isZeroProgressRound`):本轮 toolCalls 为 0 ∧ 本轮正文
         * trim 后为空。带工具调用 / 带正文的轮次一律不算(反向锁见
         * tests/agent-no-progress.test.ts,防止把正常收口判成失败)。
         *
         * 处置分两段,且都是**有界**的:
         *   ① 先补救 **一次**(MAX_ZERO_PROGRESS_REMEDIES=1):一条 user 提醒进持久历史
         *      (它是真实发生过的对话事实,不是只服务一次请求的旁路补丁),再走一轮采样;
         *   ② 补救后仍零推进 ⇒ `noProgressDetected=true` 收口 `no_progress`,退出码 3。
         *
         * 闸门位置有讲究:必须排在 goal 校验**之前** —— 校验那一路在"未过且有预算"时
         * 会回灌反馈并 continue,那会把"补救一次"变成"按轮次上限补救 N 次"。
         *
         * 只在 `opts.failOnNoProgress` 时生效(仅 runAgent 的无头单次执行置 true):
         * 交互式 REPL 里模型空回一句是正常对话,不该被 REPL 判成错误退出。
         */
        if (opts.failOnNoProgress === true && isZeroProgressRound(toolCalls.length, iterationText)) {
          if (zeroProgressRemediesUsed < MAX_ZERO_PROGRESS_REMEDIES) {
            zeroProgressRemediesUsed += 1;
            opts.messages.push({ role: 'user', content: ZERO_PROGRESS_REMEDY_PROMPT });
            continue;
          }
          noProgressDetected = true;
          process.stderr.write(
            chalk.red(
              `[no-progress] 本轮既无工具调用也无正文,已补救 ${MAX_ZERO_PROGRESS_REMEDIES} 次仍无推进,判定空转终止\n`,
            ),
          );
          break;
        }
        /**
         * AGENTS.md §8 第 3+4 步 —— 交账前的独立校验与续跑判定。
         *
         * 为什么要挪进循环:接线的第一版把校验放在循环**外**,于是"未过"只能一次性地
         * 改写档位,§8 的"连续 N 轮 no → blocked"永远数不到第 2 轮 —— 计数方没有续跑
         * 这件事可数。放进来之后:未过且有预算 ⇒ 把未达标项作为一条反馈回灌,循环继续干活;
         * 连续未过到达上限 ⇒ 收口 goal_blocked;没预算 ⇒ 按未达标交账(绝不当 pass)。
         */
        if (opts.goalCriteria && opts.goalCriteria.length > 0) {
          verification = await runGoalVerification({
            goal: opts.goal ?? '',
            criteria: opts.goalCriteria,
            calls: goalCallRecords,
            executorClaim: assistantText,
            executorModel: opts.modelId,
            requestVerification: opts.requestGoalVerification,
          });
          if (verification) {
            await opts.onGoalVerification?.(verification);
            const decision = decideGoalContinuation({
              verification,
              consecutiveFailures: goalConsecutiveFailures,
              iterationsRemaining: opts.maxIterations - iterations,
            });
            goalConsecutiveFailures = decision.consecutiveFailures;
            verification = decision.verification;
            // 这一路是 hook/审计流水,刻意用 ASCII 键值形态:结论的人话版本由命令层
            // 经 i18n 出口打印(§19),此处只求"任何抓日志的人都能机器判读档位"。
            await runHook('notification', {
              workspacePath: opts.ctx.workspacePath,
              sessionId: opts.sessionId,
              notificationText:
                `goal-verification status=${decision.verification.goal_status} ` +
                `action=${decision.action} ` +
                `consecutive_failures=${decision.consecutiveFailures}/${decision.maxConsecutiveFailures} ` +
                `criteria=${decision.verification.criteria.length} ` +
                `reason=${decision.verification.unavailable_reason ?? '-'}`,
            }, { signal: opts.signal });
            if (decision.action === 'continue' && decision.feedback) {
              opts.messages.push({ role: 'user', content: decision.feedback });
              continue;
            }
            if (decision.action === 'blocked') {
              goalBlocked = true;
            } else if (decision.action === 'deliver_unverified') {
              goalDeliverUnverified = true;
            }
          }
        }
        // P0-3 end_turn(LLM 主动结束)时重置连续签名检测器,表示对话正常推进
        signatureDetector.reset();
        // P2-4 agent-lifecycle:turnEnd hook(本轮成功结束 - end_turn)
        await runHook('turnEnd', {
          workspacePath: opts.ctx.workspacePath,
          sessionId: opts.sessionId,
          turnNumber: iterations,
        }, { signal: opts.signal });
        // goal-b49/Z1 派发腿之二(commandContributors,end_turn 位):与上面的 runHook 同位同粒度。
        await dispatchPluginCommandContributors(opts.plugins, {
          workingDir: opts.ctx.workspacePath,
          turnNumber: iterations,
          maxTurns: opts.maxIterations,
          sessionId: opts.sessionId,
        });
        break;
      }

      // P0-3 记录 tool_call 签名,检测 doom loop(连续 N 轮相同 tool_call 模式 → 死循环)
      signatureDetector.recordToolCalls(toolCalls);
      if (signatureDetector.isDoomLoop()) {
        signatureDoomDetected = true;
        process.stderr.write(
          chalk.red(`[doom-loop] 连续 ${STUCK_CONSECUTIVE_THRESHOLD} 轮相同的 tool_call 模式,判定陷入死循环,终止\n`),
        );
        void opts.onError?.(`Doom loop detected: 连续 ${STUCK_CONSECUTIVE_THRESHOLD} 轮相同的 tool_call 模式`);
        break;
      }

      // Plan Mode 强制阻断:planFirst 开启且未批准时,要求 LLM 先输出 plan 块再执行工具
      // P0-C(2026-09-17 立):审批门修复 — LLM 输出 plan 块后不再自动批准。
      // 原实现"LLM 输出 plan 块即自动置 planApproved=true"使 PlanMachine 的
      // approved===true 强校验形同虚设(机器自己批准自己),/plan approve 命令也被绕过。
      // 新审批来源优先级:
      //   1. autoApprovePlan===true 或 permissionMode==='bypassPermissions'(显式 auto,危险)
      //   2. onPlanApproval 回调(REPL 交互确认 / ACP 转发 IDE 审批)
      //   3. 都没有 → fail-fast:stopReason='plan_approval_required',提示 --auto-approve-plan
      // 用户拒绝(回调返回 false)→ 注入拒绝消息要求 LLM 重新规划(与 /plan reject 语义一致)
      if (opts.planFirst && !opts.planApproved && toolCalls.length > 0) {
        const planBlock = parsePlanBlock(iterationText);
        if (planBlock) {
          const autoApproved =
            opts.autoApprovePlan === true || opts.ctx.permissionMode === 'bypassPermissions';
          let approved = false;
          if (autoApproved) {
            approved = true;
          } else if (opts.onPlanApproval) {
            approved = await opts.onPlanApproval(planBlock);
          } else {
            // 非交互无回调且未显式 auto:安全优先,不放行
            approved = false;
            planApprovalRequired = true;
            void opts.onError?.(
              'Plan approval required: LLM 已提出 plan,但无审批机制可用。' +
                '请使用 --auto-approve-plan 显式开启自动批准,或在 REPL/ACP 交互模式下审批后重试。',
            );
            break;
          }
          if (approved) {
            // 用户(或显式 auto 模式)批准,本迭代跳过工具执行,下轮开始执行
            opts.planApproved = true;
            // PlanMachine 联动:gathering → executing(解除写入硬阻断)
            // canTransition 守门:若 PlanMachine 已在 executing/done 等状态则跳过(避免抛错)
            if (opts.planMachine?.canTransition('gather_complete')) {
              opts.planMachine.transition('gather_complete', { approved: true });
            }
            opts.messages.push({
              role: 'user',
              content: 'Plan 已记录,请按计划逐步执行工具。每完成一步简要说明进度。',
            });
          } else {
            // 用户拒绝当前 plan:注入拒绝消息,要求 LLM 重新规划(不执行任何工具)
            opts.messages.push({
              role: 'user',
              content: '用户拒绝了该 plan,请重新规划任务步骤(输出 ```plan 代码块),不要执行工具。',
            });
          }
        } else {
          // LLM 没输出 plan 块就调用工具,拒绝执行
          opts.messages.push({
            role: 'user',
            content: '请先输出 ```plan 代码块列出任务步骤,再执行工具。',
          });
        }
        continue;
      }

      // PlanMachine 集成(最小集成):gathering 状态阻断写操作,isWriteBlocked=true 时跳过工具执行
      // 与 planFirst 并存(planFirst 是软 flag,planMachine 是硬状态机,两者可同时存在)
      if (opts.planMachine?.isWriteBlocked() && toolCalls.length > 0) {
        opts.messages.push({
          role: 'user',
          content: 'plan gathering 中,跳过写操作',
        });
        continue;
      }

      // P0-3 DoomLoopDetector(滑动窗口):每次执行工具前检测重复调用相同工具相同参数
      // 灵感来源:参考行业 Agent 框架的 doom_loop 理念,客户端工具调用层滑动窗口检测
      // V3#54(2026-09-28):升级决策(报警首轮反思+跳过执行,连续第 N 轮报警终止)
      // 上提共享层 planDoomAlertResponse —— N 与动作集合的唯一来源在
      // packages/shared/src/agent/doom-loop-detector.ts,Python 等价实现见
      // apps/ai-service/app/core/doom_loop.py(parity 守门 scripts/check-doom-loop-parity.mjs)。
      const doomAlerts: DoomLoopAlert[] = [];
      for (const call of toolCalls) {
        const alert = doomLoopDetector.record(call.name, call.arguments);
        if (alert) doomAlerts.push(alert);
      }
      consecutiveDoomAlerts = doomAlerts.length > 0 ? consecutiveDoomAlerts + 1 : 0;
      if (doomAlerts.length > 0) {
        const alertText = doomAlerts
          .map((a) => `[DOOM_LOOP_ALERT] ${a.message}\n${a.suggestion}`)
          .join('\n\n');
        const doomPlan = planDoomAlertResponse(consecutiveDoomAlerts);
        if (doomPlan.actions.includes('terminate_loop')) {
          slidingWindowDoomDetected = true;
          process.stderr.write(
            chalk.red(`[doom-loop] 连续 ${DOOM_ALERT_ROUNDS_TO_TERMINATE} 轮触发滑动窗口死循环检测,终止\n`),
          );
          void opts.onError?.(`Doom loop detected: ${doomAlerts[0]?.message ?? 'repeated identical tool calls'}`);
          break;
        }
        if (doomPlan.actions.includes('inject_reflection')) {
          // 报警首轮:注入反思提示,跳过本轮工具执行,让 LLM 重新考虑
          opts.messages.push({ role: 'user', content: alertText });
          void opts.onError?.(alertText);
          // L1-4(2026-07-25 立):fire-and-forget 沉淀失败模式到 procedural memory
          // 让 agent 未来调用工具前能 recall 到这条反模式,规避相同陷阱(对齐 Hermes Agent 反思沉淀)
          void persistDoomLoopProcedural(opts, doomAlerts).catch((err) => {
            process.stderr.write(
              chalk.yellow(`[doom-loop] procedural 记忆沉淀失败(非阻塞): ${err}\n`),
            );
          });
        }
        if (doomPlan.actions.includes('skip_tool_execution')) continue;
      }

      const promptParts: string[] = [];
      const metaParts: string[] = [];
      const nativeToolMessages: ChatMessage[] = [];
      // P0-1 Tool parallelism:先按顺序触发 onToolCall,再按**有上限的批次**执行,最后按顺序处理结果。
      // 上限默认 10(1=串行),每批开始前从 env/显式选项重读;批次内 Promise.all,批次间串行。
      for (const call of toolCalls) {
        await opts.onToolCall?.(call.name, call.arguments);
        // D113(2026-09-27):文件写类工具在**执行之前**把"将要写入的内容"按服务端的
        // tool-delta 帧契约发一遍(派生唯一出口 tools/file-edit-preview.ts,算法与服务端
        // 同语义、同 400 行/32KB/10 帧预算)。时序与 llm.py 一致:发帧在派发执行之前,
        // 所以权限确认弹窗打开时用户已经看得见改动走向。
        // 非写类工具 / 派生不出文本 / 空 id 一律 0 帧(与三端"空 toolCallId 丢弃"同一条纪律)。
        if (opts.onToolDeltaFrames) {
          const previewEvents = buildFileEditPreviewEvents(
            `cli-preview-${randomUUID()}`,
            call.name,
            call.arguments,
          );
          if (previewEvents.length > 0) await opts.onToolDeltaFrames(previewEvents);
        }
        if (call.name === 'dispatch_subagent') {
          const subId = String(call.arguments.subagentId ?? call.arguments.task ?? '').slice(0, 80);
          const subType = String(call.arguments.persona ?? 'general');
          await runHook('subagentStart', {
            workspacePath: opts.ctx.workspacePath,
            sessionId: opts.sessionId,
            subagentId: subId,
            subagentType: subType,
          }, { signal: opts.signal });
        }
        // Plugin hooks 入口:preToolCall(若 plugins 存在)
        await runPluginHooks(opts.plugins, 'preToolCall', {
          toolName: call.name,
          args: call.arguments,
        });
      }
      const mode = opts.ctx.permissionMode ?? 'default';
      // 读写分离（2026-11-30）：只读调用成批并行，非只读单独串行，
      // 且非只读必须等它之前的所有只读结束（读后写前提不再靠运气）。
      // 资源依赖图调度（2026-11-30）：把"读写分离"从全局档位细化到同一份资源 ——
      // 写 a 之后的读 a 必须等，写 a 与写 b 可并行，纯读之间一律并行；命令/git/浏览器
      // 族记全局屏障键，与一切资源相交（保守串行，不做投机）。结果顺序与输入一致。
      const parallelResults = await executeToolCallsWithDependencyGraph(
        toolCalls,
        () =>
          resolveMaxParallelToolCalls(
            process.env[MAX_PARALLEL_TOOL_CALLS_ENV],
            opts.maxParallelToolCalls,
          ),
        async (call) => {
          const startTime = Date.now();
          const tool = getTool(call.name);
          // G-401 拍板②:remote(MCP 适配层)工具没有本地 Tool 对象,此前在这里只能拿到
          // `undefined ⇒ 'read'` 缺省,整族 remote 工具在 mode 矩阵里被当只读放行(default
          // 不问人、plan 不拒)。现补一跳:本地查不到时查 hub remote 的自述档位(缺省
          // 'dangerous',白名单内 'read',见 hub/mcp-adapter.ts 的 MCP_READONLY_TOOL_ALLOWLIST)。
          // 末位 `?? 'read'` 是本函数对"两面都查不到"的既有缺省,本票不动(翻缺省属另一票)。
          const dangerLevel = tool?.dangerLevel ?? getHubRemoteToolDangerLevel(call.name) ?? 'read';
          // 第四十八轮：窗口级调用预算。判序刻意放在权限之前 —— 已经被预算拒掉的调用
          // 不该再去问人（问完再拒是最差的体验），也不该在权限链上留痕。
          const budgetVerdict = toolCallBudget.tryAcquire(classifyToolCallKind(call.name, dangerLevel));
          if (!budgetVerdict.ok) {
            return {
              call,
              result: {
                success: false,
                output: '',
                error: budgetVerdict.message,
                errorType: 'tool_call_rate_limited',
              },
              durationMs: Date.now() - startTime,
            };
          }
          const decision = checkPermission(
            call.name,
            opts.ctx.permissions,
            mode,
            dangerLevel,
            undefined,
            withPermissionKeyAliases(tool?.nameAliases, tool?.contract?.permission?.permissionKey),
            {
              matchSources: tool?.contract?.permission?.matchSources,
              invocationArguments: call.arguments,
            },
          );
          if (decision === 'deny') {
            return {
              call,
              result: {
                success: false,
                output: '',
                error: `工具 ${call.name} 被权限模式 ${mode} 拒绝(dangerLevel=${dangerLevel})`,
                errorType: 'permission_denied',
              },
              durationMs: Date.now() - startTime,
            };
          }
          if (decision === 'ask' && dangerLevel !== 'dangerous') {
            // ask 档同样只经唯一判定出口问人(不在 call-site 判"有没有渠道");
            // 无渠道 ⇒ 与改前一样落 false,拒因文案原样保留。
            const confirmation = await resolveDangerousConfirmation(opts.ctx, tool!, call.arguments);
            if (confirmation.kind !== 'approved') {
              // 归因:本会话没有审批人时不得写成"被拒绝"(没人被问过),否则排障会去找
              // 一个不存在的确认交互(同一桩假事实,与 danger-gate 那档同修)。
              return {
                call,
                result: {
                  success: false,
                  output: '',
                  error:
                    opts.ctx.approverAvailable === false
                      ? `工具 ${call.name} 需用户确认，但本会话无审批人，一律不执行(mode=${mode})`
                      : `工具 ${call.name} 需要用户确认但被拒绝(mode=${mode})`,
                  errorType: 'permission_denied',
                },
                durationMs: Date.now() - startTime,
              };
            }
          }
          try {
            // 经账本发起执行:流式期已提前跑起来的,这里复用同一个 promise(绝不重复执行);
            // 匹配按 (工具名+参数指纹) 而非下标 —— 上游解析器丢条目时下标会整体错位一格。
            const ledgerEntry = ledger.matchForCall(call.name, call.arguments);
            const result = ledgerEntry
              ? (await ledger.runOnce(ledgerEntry, () => toolExecutor.execute(call, toolCtx))).value
              : await toolExecutor.execute(call, toolCtx);
            if (call.name === 'dispatch_subagent') {
              const subId = String(call.arguments.subagentId ?? call.arguments.task ?? '').slice(0, 80);
              await runHook('subagentStop', {
                workspacePath: opts.ctx.workspacePath,
                sessionId: opts.sessionId,
                subagentId: subId,
                reason: result.success ? 'completed' : 'failed',
              }, { signal: opts.signal });
            }
            return { call, result, durationMs: Date.now() - startTime };
          } catch (error) {
            // P0 并发韧性:一枚工具真抛异常时折成"这一枚失败",不得让 Promise.all 炸掉
            // 同批其余结果与后续批次(旧语义已登记在 tool-call-scheduler.ts 头注)。
            // 归因:保留原始 message(排障要原文),errorType=tool_crashed 不在可重试闭集。
            return { call, result: toolCrashResult(call, error), durationMs: Date.now() - startTime };
          }
        },
        // 资源指纹：危险等级判"能不能跑"（在 worker 内），资源键判"跟谁有顺序"（在这里）。
        (call) => classifyCallResources(call),
      );
      for (const { call, result, durationMs } of parallelResults) {
        // 多段内容先落盘再进预算：图片/文档的 base64 不进上下文，只留相对路径说明。
        // 落盘失败时 notes 里会点名失败，不静默丢掉这一段。
        const materialized = materializeToolContent(result.content, {
          workspacePath: opts.ctx.workspacePath,
          sessionId: opts.sessionId,
          toolName: call.name,
        });
        const effectiveResult =
          materialized.content.length > 0 || materialized.notes.length > 0
            ? {
                ...result,
                ...(materialized.content.length > 0 ? { content: materialized.content } : {}),
                ...(materialized.notes.length > 0
                  ? { output: `${result.output}${result.output ? '\n' : ''}${materialized.notes.join('\n')}` }
                  : {}),
              }
            : result;
        auditLog({
          timestamp: new Date().toISOString(),
          tool: call.name,
          input: call.arguments,
          output: effectiveResult.output,
          success: effectiveResult.success,
          durationMs,
          error: effectiveResult.error,
        });
        // 第四十轮：记下"模型现在手里这份读数，观察时对象长什么样"。
        // 失败的调用不登记（没读到东西）；`replayed` 的快照照样登记，但观察时刻取
        // 快照产时刻 —— 这正是模型需要知道的"这条不是现在的读数"。
        if (freshnessLedger && freshnessProbe) {
          recordToolObservation(freshnessLedger, {
            call,
            result: effectiveResult,
            workspacePath: opts.ctx.workspacePath,
            turn: iterations,
            probe: freshnessProbe,
          });
        }
        // 自动复审触发(2026-11-12):旁路,默认关闭。只判"该不该跑",不在此执行诊断本身
        // —— 诊断要起 tsc/eslint,放在工具循环内会拖住回合。这里只累计状态并把
        // "该审了"的事实记下,由调用方(ACP/命令层)在回合外执行。
        {
          const decision = shouldReview({
            policy: reviewPolicy,
            state: reviewState,
            toolName: call.name,
            succeeded: effectiveResult.success,
            now: Date.now(),
          });
          reviewState = decision.nextState;
          if (decision.review) reviewDue = true;
        }
        // P3-2 Telemetry:工具调用完成后上报(失败忽略,不影响主流程)
        // 第十五轮接线:run_command 的类别/段数/静态命令名/指纹随事件上报。
        // 四个字段都是**有界**的(commandHash 只吃首尾各 4096 字符、classifyCommand 只看前 2048、
        // 身份解析超 8k 直接降级 other),所以它不会把 O(命令长度) 的成本带进遥测路径;
        // 原始命令文本**不上报**,只报判得出的静态名,判不准一律 'other'。
        trackTelemetry('tool_call_completed', {
          toolName: call.name,
          success: effectiveResult.success,
          durationMs,
          ...bashTelemetryPropsFor(call.name, call.arguments),
        });
        if (effectiveResult.success) {
          failureStreak.record(call.name, true);
        } else {
          const outcome = failureStreak.record(call.name, false);
          if (outcome.changeStrategy) {
            const failureReminder = injectReminderSection(
              'reminder_tool_failure',
              frameSystemReminder(
                'tool_failure_reflection',
                `工具 ${call.name} 已连续失败 ${outcome.streak} 次。请反思:参数是否正确?是否应该换一种工具或方案?当前失败原因:${effectiveResult.error ?? '未知'}`,
              ),
            );
            // prompt 模式保持原顺序：失败提醒紧跟在该工具结果之前。
            promptParts.push(failureReminder);
            // 原生模式的工具正文必须独占 role:'tool'，提醒只能后置成一条 user 消息。
            if (nativeToolProtocol) metaParts.push(failureReminder);
          }
        }
        await opts.onToolResult?.(
          call.name,
          effectiveResult.success,
          effectiveResult.output,
          effectiveResult.display,
          effectiveResult.error,
        );
        // WP-8③ 采集面:goal 校验只认"本轮真跑过什么"。这里记的是**调用与结果**,
        // 模型的自述(final_response)不进这一列 —— §8 禁止执行者自证完成。
        goalCallRecords.push({
          id: `e${goalCallRecords.length + 1}`,
          toolName: call.name,
          args: call.arguments,
          ok: effectiveResult.success,
          output: effectiveResult.output,
        });
        // Plugin hooks 入口:postToolCall(若 plugins 存在)
        await runPluginHooks(opts.plugins, 'postToolCall', {
          toolName: call.name,
          args: call.arguments,
          result: effectiveResult,
        });
        // WP-3 预算信封:超限结果**不得整段进上下文** —— 落盘到项目内会话产物目录,
        // 这里只回灌"路径 + 前 K 字符预览 + 已截断说明"的信封(已信封的结果幂等跳过)。
        // 预算优先取工具**声明的**契约结果档(A13 / ToolContractMount),没有才落回登记表。
        // 第四十九轮：只读结果复用。同一工具、同一组参数、输出逐字节一致 ⇒ 正文不再
        // 落新产物、不再占一遍预算，只回一句带"上次产物路径"的引用；内容随时可 read_file 取回。
        // 折叠的前提就是那份产物还在 —— 取不回就不折叠（见 result-dedup.ts 头注）。
        // 第五十六轮：凭据打码。位置刻意选在**进上下文与落盘之前** ——
        // 结果是 `cat .env` / `git log -p` / CI 日志时，key 会被原样带进上下文、
        // 还会原样写进产物长期留着。宿主回调（onToolResult）仍看原文，那是外部观察者。
        const redaction = redactToolSecrets(effectiveResult.output ?? '');
        const contextOutput = redaction.text;
        if (redaction.hits.length > 0) metaParts.push(formatRedactionNotice(redaction.hits));
        const dedupProbe = readResultDedup.probe({
          toolName: call.name,
          args: call.arguments,
          output: contextOutput,
          ok: effectiveResult.success,
          turn: iterations,
        });
        let budgetedOutput: string;
        if (dedupProbe.hit) {
          budgetedOutput = dedupProbe.note;
        } else {
          const budgeted = envelopeToolResult({
            call,
            result: effectiveResult,
            workspacePath: opts.ctx.workspacePath,
            sessionId: opts.sessionId,
            turn: iterations,
            tracker: readState,
            // W4-12:生产信封默认 24h 保留；过期由保存路径的 TTL 扫描真正删除。
            spillTtlMs: DEFAULT_SPILL_TTL_MS,
            resultBudget: getTool(call.name)?.contract?.resultBudget,
          });
          budgetedOutput = budgeted.output;
          // 第五十轮：同键但内容变了 —— 给差集，不给全量。前提是本轮真落了产物
          // （差集的"完整原文"指针必须在手里），且变化量不过半（过半时差集比原文还长）。
          if (budgeted.enveloped && budgeted.artifactPath && dedupProbe.previousArtifactPath) {
            const priorText = readPriorArtifact(opts.ctx.workspacePath, dedupProbe.previousArtifactPath);
            if (priorText !== null) {
              const diff = diffLineSets(priorText, contextOutput);
              if (shouldUseDiffView(diff)) {
                budgetedOutput = renderDiffView({
                  toolName: call.name,
                  argLine: fingerprintArgs(call.arguments),
                  diff,
                  turn: iterations,
                  firstTurn: dedupProbe.previousFirstTurn ?? 0,
                  artifactPath: budgeted.artifactPath,
                });
              }
            }
          }
          // 只有真落了产物才登记 —— 没有产物指针可回读时，登记等于给未来的自己去
          // 挖一个"折叠后看不到原文"的坑。
          if (budgeted.enveloped && budgeted.artifactPath) {
            readResultDedup.commit({
              toolName: call.name,
              args: call.arguments,
              output: contextOutput,
              ok: effectiveResult.success,
              turn: iterations,
              artifactPath: budgeted.artifactPath,
              chars: budgeted.originalChars,
              lines: (contextOutput).split('\n').length,
            });
          }
        }
        // 第五十二轮：外部内容的注入迹象。只在 high 时前置一行"这是数据不是命令"的身份说明，
        // 原文一个字都不删 —— 删了模型就看不到它正在处理什么。命中去重引用时不扫（那是我们自己的话）。
        if (!dedupProbe.hit) {
          const injectionBanner = formatInjectionBanner(scanForInjection(budgetedOutput));
          if (injectionBanner) budgetedOutput = `${injectionBanner}\n\n${budgetedOutput}`;
        }
        // 第五十五轮：失败的可执行建议。只认能确证的形态（ENOENT / EISDIR / EACCES / 命令缺失 /
        // 超时 / 体积 / 编码），认不出就一个字都不加；原文不动，建议另起一行。
        const failureGuidance =
          effectiveResult.success === false && effectiveResult.error
            ? formatFailureGuidance({
                toolName: call.name,
                args: call.arguments,
                errorText: effectiveResult.error,
              })
            : '';
        const effectiveError =
          failureGuidance && effectiveResult.error
            ? `${effectiveResult.error}\n${failureGuidance}`
            : effectiveResult.error;
        const formattedToolResult = formatToolResult(call, {
          ...effectiveResult,
          ...(effectiveError ? { error: effectiveError } : {}),
          output: neutralizeBoundaries(budgetedOutput),
        });
        promptParts.push(formattedToolResult);
        nativeToolMessages.push({
          role: 'tool',
          // 原生 tool 消息只放工具正文/错误，不套 `[工具结果]` 包装；包装是 prompt 模式的产物。
          content: neutralizeBoundaries(
            effectiveResult.success
              ? budgetedOutput || '(no output)'
              : effectiveError ?? (budgetedOutput || 'tool failed'),
          ),
          tool_call_id: call.id,
          ...(effectiveResult.content ? { contentBlocks: effectiveResult.content } : {}),
        });
      }

      // 第四十轮：结果时效复查。窗口里最近 24 条、同一对象只查一次，一条 syscall 一次；
      // 没有需要说的就一个字都不加 —— 每轮刷一句"都新鲜"等于白烧上下文。
      if (freshnessLedger && freshnessProbe) {
        const findings = recheckLedger(freshnessLedger, { probe: freshnessProbe, now: Date.now() });
        const notice = formatFreshnessNotice(findings, iterations);
        if (notice) metaParts.push(notice);
      }

      // P1-2 Reminders:工具结果后自动注入系统提醒(context budget / iteration progress)
      // 灵感来源:参考行业 Agent 框架的 reminders 设计,让 LLM 被动接收关键状态信息
      // 默认分母引用唯一容量出口 getModelContextCapacity(opts.modelId)(G-916940④;旧写死值 8000 会在 ~7k token 就触发 88% 自动压缩)
      const reminders = generateReminders({
        iterations,
        maxIterations: opts.maxIterations,
        totalPromptTokens,
        totalCompletionTokens,
        contextLimit: opts.contextLimit ?? getModelContextCapacity(opts.modelId),
        injected: reminderInjected,
      });
      for (const r of reminders) {
        metaParts.push(r);
      }
      // WP2 工具面变更公告:与上面 reminders 同一注入点,同一变化只报一次
      const toolSurfaceReminder = takeToolSurfaceReminder(toolSurfaceTracker);
      if (toolSurfaceReminder) {
        metaParts.push(toolSurfaceReminder);
      }

      // P2-1 fsnotify:把最近 60s 文件变更事件注入 user 消息(让 LLM 感知外部编辑)
      if (opts.fsEventSource) {
        const fsContext = neutralizeBoundaries(
          formatFsEventsForPrompt(opts.fsEventSource.getRecentEvents(60_000)),
        );
        if (fsContext) {
          metaParts.push(fsContext);
        }
      }

      if (nativeToolProtocol) {
        // 原生闭环的第二半：先落 role:'tool' 结果（与 assistant.tool_calls 的顺序一一对应），
        // 提醒/文件事件等非工具正文才合并成一条 user 消息跟在后面。
        for (const msg of nativeToolMessages) opts.messages.push(msg);
        if (metaParts.length > 0) {
          opts.messages.push({ role: 'user', content: metaParts.join('\n\n') });
        }
      } else {
        opts.messages.push({
          role: 'user',
          content: [...promptParts, ...metaParts].join('\n\n'),
        });
      }
      // 本轮有真实产出(工具结果已进历史)→ 重置空闲计时。reclaim 的空闲触发以此为准,
      // 不接这一步就等于永远没有 lastActivityAtMs 可传(守卫二/回收触发都会失真)。
      contextGuards.touchActivity();
      // end_of_stream 的真实时机在这里:本轮调用已全部派发/裁决,此刻仍是
      // registered 的条目才是"声明过却没走到执行"。快照在此交账(幂等)。
      finalizeLedger();

      // P2-4 agent-lifecycle:turnEnd hook(本轮成功结束 - 工具调用执行完毕)
      await runHook('turnEnd', {
        workspacePath: opts.ctx.workspacePath,
        sessionId: opts.sessionId,
        turnNumber: iterations,
      }, { signal: opts.signal });
      // goal-b49/Z1 派发腿之二(commandContributors,工具执行完毕位):同位同粒度,声明为空即不叫 runner。
      await dispatchPluginCommandContributors(opts.plugins, {
        workingDir: opts.ctx.workspacePath,
        turnNumber: iterations,
        maxTurns: opts.maxIterations,
        sessionId: opts.sessionId,
      });
    }
  } catch (err) {
    if (opts.signal?.aborted) {
      // abort 不是错误,由 stopReason 逻辑处理为 'cancelled'
    } else {
      hadError = true;
      const msg = errorMessage(err);
      lastErrorMessage = msg;
      // P2-4 agent-lifecycle:turnError hook(本轮异常 - catch 块)
      await runHook('turnError', {
        workspacePath: opts.ctx.workspacePath,
        sessionId: opts.sessionId,
        turnNumber: iterations,
        error: msg,
      }, { signal: opts.signal });
      await opts.onError?.(msg);
    }
  }

  // 断流/异常/预算/plan 审批等所有 break 出口都走到这里再交账。断流恰恰是最需要
  // 对账的时刻 —— 账本没交出去,恢复端就无从判断哪些调用已经真发出去了。
  // (本轮尾已收尾的账本会被幂等标志直接放过,这里只兜"没收尾就退出"的路径。)
  finalizeLedger();

  // G-634(2026-09-29)取消结算出口:取消打断的是"正在流的这一轮",流中已收到
  // 的部分回答此前随 abort 一起整段蒸发(既不进 messages 也不进 assistantText)。
  // 取消路径与正常完成同走结算:已有内容先落进 messages/assistantText,下游
  // --resume / 会话持久化自然带出;终态由 stopReason='cancelled' 承载。内容为空
  // (一个 delta 都没收到)时不落空消息;已整轮落盘的内容在入账处已清零,绝不重记。
  if (opts.signal?.aborted && inFlightStreamText) {
    const settlement = buildCancelledStreamSettlement(inFlightStreamText);
    opts.messages.push({ role: 'assistant', content: settlement.content });
    assistantText += settlement.content;
    inFlightStreamText = '';
  }

  let stopReason: AgentStopReason;
  if (opts.signal?.aborted) {
    stopReason = 'cancelled';
  } else if (slidingWindowDoomDetected) {
    // P0-3 doom_loop:滑动窗口检测到连续 2 轮重复调用相同工具相同参数
    stopReason = 'doom_loop';
  } else if (signatureDoomDetected) {
    // P0-3 doom loop:连续相同错误签名 / tool_call 模式,判定死循环,按 error 终止
    stopReason = 'error';
  } else if (hadError) {
    stopReason = 'error';
  } else if (budgetLimited) {
    stopReason = 'budget_limited';
  } else if (planApprovalRequired) {
    // P0-C:plan 已提出但无审批机制(非交互、无回调、未显式 auto)— 需用户介入,非错误
    stopReason = 'plan_approval_required';
  } else if (goalBlocked) {
    // §8 第 4 步:连续未过到达上限 → 生命周期收口。排在 max_iterations 之前,
    // 因为"验了三次都不过"比"这一轮恰好用完了轮次"更准确地描述了发生了什么。
    stopReason = STOP_GOAL_BLOCKED;
  } else if (goalDeliverUnverified) {
    // 未过但已无预算续跑:按未达标交账,不得退化成 end_turn,也不得记成 blocked
    stopReason = applyGoalVerificationToStopReason('end_turn', verification);
  } else if (noProgressDetected) {
    /**
     * 零推进(本票):补救一次后仍是"零工具调用 + 空正文"。
     *
     * 排位理由与 goal_blocked 同一条:"这一轮什么都没做"比"轮次恰好用完"更准确地描述了
     * 发生了什么,所以排在 `max_iterations` **之前**(两者都非 0 退出,但成因不同,
     * 调度器的连败归因要读得出区别)。它也确实不是 end_turn —— 退 0 会把空转记成成功。
     */
    stopReason = 'no_progress';
  } else if (iterations >= opts.maxIterations) {
    stopReason = 'max_iterations';
  } else {
    stopReason = 'end_turn';
  }

  const totalTokens = totalPromptTokens + totalCompletionTokens;
  const usage: TokenUsage = {
    promptTokens: totalPromptTokens,
    completionTokens: totalCompletionTokens,
    totalTokens,
    estimatedCostUsd: totalCostUsd,
  };

  // Hook 埋点:stop / stopFailure / notification
  const hookCtx = { workspacePath: opts.ctx.workspacePath, sessionId: opts.sessionId };

  /**
   * WP-8③ —— goal 模式的独立校验轮。
   *
   * 只有 `end_turn`(循环自宣完成)才有"完成"这件事可校验;轮次耗尽 / 预算耗尽 / 错误 /
   * 取消根本不跑校验 —— 更绝不允许把"没跑成"写成"达成了"(校验不可达时
   * `runGoalVerification` 返回 undetermined,同样把档改掉)。
   *
   * `verification === null` 是续跑改造后的必要条件:校验已在循环内的 end_turn 位跑过
   * 并据此决定过续跑/收口,这里再跑一次就是同一次交账问两遍(两遍之间服务端还可能给
   * 出不同结论)。剩下的这一路只兜"没经过循环内校验位就交账"的形态。
   */
  if (stopReason === 'end_turn' && verification === null && opts.goalCriteria && opts.goalCriteria.length > 0) {
    verification = await runGoalVerification({
      goal: opts.goal ?? '',
      criteria: opts.goalCriteria,
      calls: goalCallRecords,
      executorClaim: assistantText,
      executorModel: opts.modelId,
      requestVerification: opts.requestGoalVerification,
    });
    if (verification) {
      await opts.onGoalVerification?.(verification);
      // 这一路是 hook/审计流水,刻意用 ASCII 键值形态:结论的**人话版本**由命令层
      // 经 i18n 出口打印(§19),此处只求"任何抓日志的人都能机器判读档位"。
      await runHook('notification', {
        ...hookCtx,
        notificationText:
          `goal-verification status=${verification.goal_status} ` +
          `treat_as_complete=${verification.treat_as_complete} ` +
          `criteria=${verification.criteria.length} ` +
          `reason=${verification.unavailable_reason ?? '-'}`,
      }, { signal: opts.signal });
    }
    stopReason = applyGoalVerificationToStopReason(stopReason, verification);
  }

  if (stopReason === 'error') {
    await runHook('stopFailure', { ...hookCtx, error: lastErrorMessage || 'unknown error' }, { signal: opts.signal });
    await runHook('notification', { ...hookCtx, notificationText: `Agent 因错误终止: ${lastErrorMessage || 'unknown'}` }, { signal: opts.signal });
  } else if (stopReason === 'doom_loop') {
    await runHook('notification', { ...hookCtx, notificationText: `Agent 因死循环检测终止 (连续 2 轮重复工具调用)` }, { signal: opts.signal });
  } else if (stopReason === 'max_iterations') {
    await runHook('notification', { ...hookCtx, notificationText: `Agent 达到最大迭代数 ${opts.maxIterations}` }, { signal: opts.signal });
  } else if (stopReason === 'budget_limited') {
    await runHook('notification', { ...hookCtx, notificationText: `Agent 因预算上限停止 (cost >= ${opts.maxCostUsd ?? 'N/A'})` }, { signal: opts.signal });
  } else if (stopReason === 'plan_approval_required') {
    // P0-C:plan 待审批通知 — 提示用户用 --auto-approve-plan 或交互模式审批
    await runHook('notification', { ...hookCtx, notificationText: 'Agent 因 plan 待用户审批而暂停 (plan_approval_required)' }, { signal: opts.signal });
  } else if (stopReason === 'no_progress') {
    // 零推进通知:机器面写档位名,人话由命令层出口打印(与同族各档同形)
    await runHook('notification', { ...hookCtx, notificationText: 'Agent 因零推进终止 (no_progress:本轮无工具调用且正文为空,补救后仍未推进)' }, { signal: opts.signal });
  }
  await runHook('stop', hookCtx, { signal: opts.signal });

  // P2-4 agent-lifecycle:turnComplete hook(agent 完成所有轮次,与 stop 配对,携带最终 stopReason)
  await runHook('turnComplete', {
    ...hookCtx,
    totalTurns: iterations,
    stopReason,
  }, { signal: opts.signal });

  // G-425:finish_reason 透传。最后一次响应被输出上限截断 ⇒ 端上可据此提示"回复不完整"
  // (stderr 的 [truncated] 行是人读面,这两个字段是机器面)。远端流拿不到结束原因 ⇒
  // 两个字段都不带,消费方按"未知"处理,不得读成"未截断"。
  // 回合运行态收口(2026-11-12):把 stopReason 落成终态记录。旁路,失败不影响返回。
  if (turnTrace && opts.sessionId) {
    finishTurnTrace({
      trace: turnTrace,
      sessionId: opts.sessionId,
      stopReason,
      now: Date.now(),
    });
  }

  // 自动复审的真实执行(2026-11-12):只在「判据说该审了」且调用方显式开启时跑。
  // 起子进程跑 tsc/eslint 可能数十秒,绝不能默认打开 —— 那会让每次编辑都变慢。
  let reviewResult: ReviewAgainstBaselineResult | null = null;
  if (reviewDue && opts.reviewExecute === true) {
    try {
      const diags = [...runTsc(opts.ctx.workspacePath), ...runEslint(opts.ctx.workspacePath)];
      reviewResult = reviewAgainstBaseline(opts.ctx.workspacePath, diags);
    } catch {
      // 诊断自身失败不得影响回合结果 —— 复审是观测面,不是执行面。
      reviewResult = null;
    }
  }
  return {
    stopReason,
    assistantText,
    iterations,
    usage,
    verification,
    branchGeneration,
    ...(lastFinishReason !== undefined
      ? { finishReason: lastFinishReason, outputTruncated: isOutputTokenLimitFinishReason(lastFinishReason) }
      : {}),
    // G-1104166:全轮累计续写次数(没续写过 ⇒ 不带,消费方按"未发生"处理)
    ...(outputTokenContinuationsUsed > 0 ? { outputContinuationsUsed: outputTokenContinuationsUsed } : {}),
    // 成本审批判定(只在真的触发预算闸时带,不触发则不带 —— 缺失≠通过)
    ...(costApprovalVerdict ? { costApproval: costApprovalVerdict } : {}),
    // 自动复审时机(只在开启且真的到点时才带)
    ...(reviewDue ? { reviewDue: true } : {}),
    // 自动复审结论(只在真的跑了诊断时才带 —— 缺失 = 没跑,不等于通过)
    ...(reviewResult
      ? {
          review: {
            regressed: reviewResult.verdict.regressed,
            introducedCount: reviewResult.verdict.introduced.length,
            preexistingCount: reviewResult.verdict.preexistingCount,
            hadBaseline: reviewResult.hadBaseline,
            total: reviewResult.total,
          },
        }
      : {}),
  };
}

// ==================== Agent 模式(非交互式) ====================

/**
 * F-037:session_start 遥测载荷的唯一定义处。
 *
 * 绝对工作区路径含用户名与目录结构,不得出机 —— 只发 sha256 摘要(与
 * persistDoomLoopProcedural 的 workspaceDigest 同一口径),显式开启遥测时同样生效。
 */
export function buildSessionStartTelemetryProps(
  workspacePath: string,
  modelId: string,
  hasSession: boolean,
): Record<string, unknown> {
  return {
    modelId,
    workspaceDigest: createHash('sha256').update(String(workspacePath ?? '')).digest('hex'),
    hasSession,
  };
}

export async function runAgent(opts: AgentOptions): Promise<AgentResult> {
  const hooksConfig = loadHooks();
  const sessionHookCtx = {
    workspacePath: opts.workspacePath,
    sessionId: opts.session?.id,
  };
  // G-41 生产接线:钩子事件流(started/terminal 成对)的生产侧出口 —— §30"钩子无终态
  // 不得渲染成完成"自此有机器可读逐条终态可填(实现层 d4f8ba336b 事件面的首个生产
  // 消费者)。json 模式静默:JSON 流不容非 JSON 行混入;terminal 才打印,started 只报
  // 身份不报结果,刷出来是噪声。
  const unsubscribeHookRunEvents = onHookRunEvent((evt) => {
    if (evt.type !== 'terminal' || opts.jsonMode === true) return;
    console.error(
      chalk.dim(`  [hook] ${evt.hookEvent}/${evt.hook} → ${evt.outcome}${evt.exitCode !== 0 ? ` (exit ${evt.exitCode})` : ''}`),
    );
  });
  const startResult = await runSessionStartHooks(hooksConfig, sessionHookCtx, opts.signal);
  if (!startResult.proceed) {
    const errMsg = startResult.reason ?? 'sessionStart hook blocked';
    if (opts.jsonMode === true) {
      process.stdout.write(JSON.stringify({ type: 'error', message: errMsg }) + '\n');
    } else {
      console.error(chalk.red(`\n❌ ${errMsg}`));
    }
    return {
      stopReason: 'error',
      assistantText: '',
      iterations: 0,
      usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0, estimatedCostUsd: 0 },
    };
  }

  setBaseUrl(opts.apiUrl);
  if (opts.apiKey) {
    registerCliTokenProvider({ baseUrl: opts.apiUrl, startupToken: opts.apiKey });
  }

  // P1-5 输出格式:outputFormat 优先(显式 --output-format),否则按 jsonMode 决定(text / json)
  const outputFormat: OutputFormat = opts.outputFormat ?? (opts.jsonMode === true ? 'json' : 'text');
  const isStructured = outputFormat === 'json' || outputFormat === 'markdown' || outputFormat === 'yaml';
  const silent = isStructured;  // 结构化输出时禁用 setupAgentTools 的非结构化日志

  const { systemPrompt, ctx, pluginRegistry, markdownPersonas = {} } = await setupAgentTools({
    workspacePath: opts.workspacePath,
    workspaceRoots: opts.workspaceRoots,
    additionalRoots: opts.additionalRoots,
    taskWorkspaceId: opts.taskWorkspaceId,
    checkpoints: opts.checkpoints,
    enableMcp: opts.enableMcp,
    silent,
    toolExecutorKind: opts.toolExecutorKind,
    maxPtcToolCalls: opts.maxPtcToolCalls,
    maxPtcTurnCalls: opts.maxPtcTurnCalls,
    maxPtcConcurrentCalls: opts.maxPtcConcurrentCalls,
    maxPtcScopeCalls: opts.maxPtcScopeCalls,
    maxPtcScopeConcurrentCalls: opts.maxPtcScopeConcurrentCalls,
    maxPtcPriorityAging: opts.maxPtcPriorityAging,
    maxPtcBindingTimeoutMs: opts.maxPtcBindingTimeoutMs,
    maxPtcTurnConcurrentCalls: opts.maxPtcTurnConcurrentCalls,
    planFirst: opts.planFirst,
    welcomeMode: opts.welcomeMode,
    interactionMode: opts.interactionMode,
    subagentParent: {
      modelId: opts.modelId,
      apiUrl: opts.apiUrl,
      apiKey: opts.apiKey,
      allowDangerous: opts.allowDangerous,
    },
    permissions: opts.permissions,
    permissionMode: opts.permissionMode,
    // 会话级旁路事实随 ctx 下发,工具层披露可追溯(L7905 收口);放行策略走唯一出口
    allowDangerous: opts.allowDangerous,
    // 本入口**没有审批人**:危险确认通道是下面的 buildAgentDangerGate,而它没有 prompt
    // (只认 --allow-dangerous)⇒ 这一层说出的 false 结构性不可能是人答的。不声明这件事,
    // 工具层会把"没人可问"记成 `user-declined`,审计面就是一桩假事实(排障被带去查一个
    // 根本不存在的确认交互)。声明后落 `no-approver` 档,文案明写"本会话无审批人"。
    // 交互式 REPL 走 repl.ts 自己的 inquirer 闸门、不经本函数 ⇒ 那边仍是真 user-declined。
    approverAvailable: false,
    // 策略收口到唯一出口(danger-gate):flag 开即放行、无人可问即 denied(fail-closed)。
    // 原有提示文案逐字保留在调用方(onDecision),行为与迁移前逐路径等价。
    confirmDangerous: buildAgentDangerGate({
      allowDangerous: opts.allowDangerous === true,
      silent,
      sessionId: opts.session?.id,
    }),
  });

  // spawn_parallel worker:消费父进程下发的 persona —— 与 dispatch_subagent 同一套查表、
  // 工具过滤与提示词注入出口,避免"参数收了但角色不生效"。
  let finalSystemPrompt = systemPrompt
  if (opts.persona !== undefined) {
    const personaConfig = personaConfigOf(opts.persona, markdownPersonas)
    if (!personaConfig) {
      const errMsg = `未知 persona: ${opts.persona}`
      if (opts.jsonMode === true) {
        process.stdout.write(JSON.stringify({ type: 'error', message: errMsg }) + '\n')
      } else {
        console.error(chalk.red(`\n❌ ${errMsg}`))
      }
      return {
        stopReason: 'error',
        assistantText: '',
        iterations: 0,
        usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0, estimatedCostUsd: 0 },
      }
    }
    const allTools = listTools()
    const filteredTools = filterToolsForAudience(
      applyPersona(allTools, opts.persona, markdownPersonas),
      'subagent',
    )
    if (filteredTools.length !== allTools.length) {
      clearTools()
      registerTools(filteredTools)
    }
    finalSystemPrompt =
      injectHostSection('subagent_persona', personaConfig.systemPrompt, { kind: 'host_directive' }) +
      '\n\n' +
      systemPrompt
  }

  // P1-6 Codegraph 增量索引:按 feature flag 启用(默认关闭,启用后加载缓存 + 全量索引一次)
  const codegraphSettings = loadSettings();
  if (codegraphSettings.codegraphIncremental?.enabled === true) {
    try {
      await enableCodegraphIncremental(opts.workspacePath);
    } catch {
      // 增量索引启用失败不阻塞主流程(工具内部会 fallback 到全量扫描)
    }
  }

  // P2-1 fsnotify 文件监听:按 feature flag 启用(默认关闭,启用后注入工作区文件变更到 prompt)
  let fsEventSource: FsEventSource | undefined;
  if (codegraphSettings.fsWatcher?.enabled === true) {
    try {
      fsEventSource = new FsEventSource(
        opts.workspacePath,
        codegraphSettings.fsWatcher.ignore ?? [],
      );
      fsEventSource.start();
      // fileChanged 档:监听源每次事件恰好派发一次钩子(2026-10-31 第二笔接线)
      attachHookFileChangedDispatch(fsEventSource);
      // P2-1 checkpoints 集成:文件改动 N 次(N=20)后自动 snapshot 受影响文件
      if (opts.checkpoints) {
        attachCheckpointAutoSnapshot(fsEventSource, opts.checkpoints, 20);
      }
      if (!silent) {
        console.info(chalk.dim(`  📂 fsnotify 已启动(监听工作区文件变更)`));
      }
    } catch {
      // 监听启动失败不阻塞主流程
      fsEventSource = undefined;
    }
  }

  // P3-2 Telemetry:默认关闭(F-037);用户显式 telemetry.enabled = true 才初始化。
  // endpoint 未配置时默认上报到项目自身 /api/analytics/track(与 web/mobile 同一张表)。
  // 关闭时 track 调用 no-op(零回归);offline 模式下跳过(不初始化、不上报)。
  // 载荷经 buildSessionStartTelemetryProps 只发路径摘要,绝对路径不出机(F-037)。
  if (codegraphSettings.telemetry?.enabled === true && codegraphSettings.offline !== true) {
    const defaultEndpoint = `${(codegraphSettings.apiUrl || 'http://localhost:8802').replace(/\/+$/, '')}/api/analytics/track`
    initTelemetry({
      enabled: true,
      endpoint: codegraphSettings.telemetry.endpoint?.trim() || defaultEndpoint,
      batchSize: codegraphSettings.telemetry.batchSize,
      flushIntervalMs: codegraphSettings.telemetry.flushIntervalMs,
    });
    trackTelemetry(
      'session_start',
      buildSessionStartTelemetryProps(opts.workspacePath, opts.modelId, !!opts.session),
    );
    if (!silent) {
      console.info(chalk.dim(`  📊 telemetry 已启用(上报到 ${codegraphSettings.telemetry.endpoint?.trim() || defaultEndpoint})`));
    }
  }

  /**
   * P1-5 统一 emit:按 outputFormat 切换序列化方式,流式输出到 stdout。
   * G-814408:出闸判据是本出口唯一放行点 —— 结果行封笔后,普通事件行出不了闸
   * (停写,不是去重;闸的语义见 headless-format.ts 的 createHeadlessEventGate)。
   */
  const headlessEventGate = createHeadlessEventGate();
  const emit = (event: HeadlessEvent): void => {
    if (!headlessEventGate.canEmit(event)) return;
    const line = formatHeadlessEvent(event, outputFormat);
    if (line) process.stdout.write(line);
  };

  const spinner = isStructured ? null : ora({ text: '准备中...', color: 'cyan' }).start();

  if (isStructured) {
    emit({ type: 'start', prompt: opts.prompt, model: opts.modelId, workspace: opts.workspacePath });
  } else {
    console.info(chalk.dim(`\n🤖 IHUI Agent — ${opts.workspacePath}`));
    console.info(chalk.dim(`任务: ${opts.prompt}\n`));
  }

  const messages: ChatMessage[] = [
    // G-424 ③:sessionStart 钩子回传的 additionalContext 并入系统提示(内容已过唯一成形出口)。
    { role: 'system', content: startResult.additionalContext !== undefined ? `${finalSystemPrompt}\n\n${startResult.additionalContext}` : finalSystemPrompt },
    { role: 'user', content: opts.prompt },
  ];

  // 如果带历史会话(--resume/--continue),恢复非 system 历史
  if (opts.session?.history.length) {
    for (const m of opts.session.history) {
      if (m.role === 'user' || m.role === 'assistant') {
        messages.push({ role: m.role as ChatRole, content: m.content });
      }
    }
  }

  // Hook 埋点:userPromptSubmit(G-424 ③:接上游约定 —— exit 2 = 本次阻断;成功钩子
  // stdout 经 additionalContext 通道并入本轮模型输入,即上游 UserPromptSubmit stdout→context)。
  const promptHook = await runHook('userPromptSubmit', {
    workspacePath: opts.workspacePath,
    sessionId: opts.session?.id,
    prompt: opts.prompt,
  }, { signal: opts.signal });
  if (!promptHook.proceed) {
    const errMsg = promptHook.reason ?? 'userPromptSubmit hook blocked';
    if (opts.jsonMode === true) {
      process.stdout.write(JSON.stringify({ type: 'error', message: errMsg }) + '\n');
    } else {
      console.error(chalk.red(`\n❌ ${errMsg}`));
    }
    return {
      stopReason: 'error',
      assistantText: '',
      iterations: 0,
      usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0, estimatedCostUsd: 0 },
    };
  }
  if (promptHook.additionalContext !== undefined) {
    // 上游 ContextualUserFragment:钩子上下文以 user 片段并入本轮输入(内容已过唯一成形出口)。
    messages.push({ role: 'user', content: promptHook.additionalContext });
  }

  // P3-2 Telemetry:记录 session 起始时间(用于 finally 块中计算 durationMs)
  const sessionStartTime = Date.now();
  let sessionResult: AgentResult | undefined;

  // W10 非交互 markdown 渲染:text 模式(非 json/markdown/yaml 结构化输出)复用 REPL 的
  // 流式 markdown 渲染器,`ihui "任务"` 输出不再是无高亮裸文本。结构化模式保持原样。
  const mdStream = isStructured ? null : createMarkdownRenderer();
  let pendingMdLine = '';
  const pushMdDelta = (delta: string): void => {
    if (!mdStream) return;
    pendingMdLine += delta;
    let nl: number;
    while ((nl = pendingMdLine.indexOf('\n')) !== -1) {
      const line = pendingMdLine.slice(0, nl);
      pendingMdLine = pendingMdLine.slice(nl + 1);
      for (const r of mdStream.pushLine(line)) console.info(r);
    }
  };
  const flushMdStream = (): void => {
    if (!mdStream) return;
    if (pendingMdLine) {
      for (const r of mdStream.pushLine(pendingMdLine)) console.info(r);
      pendingMdLine = '';
    }
    for (const r of mdStream.flush()) console.info(r);
  };

  // D113(2026-09-27)headless 面的流中预览配对/清场(与 agent-core 共用同一份桥,
  // 派生算法仍在唯一出口 tools/file-edit-preview.ts)。
  const d113Bridge = createToolDeltaBridge();

  try {
    const result = await runToolLoop({
      modelId: opts.modelId,
      modelChannel: opts.modelChannel,
      messages,
      ctx,
      maxIterations: opts.maxIterations,
      maxParallelToolCalls: opts.maxParallelToolCalls,
      maxPtcToolCalls: opts.maxPtcToolCalls,
      maxPtcTurnCalls: opts.maxPtcTurnCalls,
      maxPtcConcurrentCalls: opts.maxPtcConcurrentCalls,
      maxPtcScopeCalls: opts.maxPtcScopeCalls,
      maxPtcScopeConcurrentCalls: opts.maxPtcScopeConcurrentCalls,
      maxPtcPriorityAging: opts.maxPtcPriorityAging,
      maxPtcBindingTimeoutMs: opts.maxPtcBindingTimeoutMs,
      maxPtcTurnConcurrentCalls: opts.maxPtcTurnConcurrentCalls,
      toolExecutor: opts.toolExecutor,
      toolExecutorKind: opts.toolExecutorKind,
      signal: opts.signal,
      sessionId: opts.session?.id,
      // 轮内实时插话（2026-11-30）：把调用方的排水口透进工具循环；不传时零开销，
      // 与 onPlanUpdate 等同一条纪律（未传不建空数组、不占轮次）。
      ...(opts.drainInterjections === undefined ? {} : { drainInterjections: opts.drainInterjections }),
      planFirst: opts.planFirst,
      welcomeMode: opts.welcomeMode,
      interactionMode: opts.interactionMode,
      // P0-C:plan 审批门 — 透传显式 auto 标志(headless 非交互无回调时由 runToolLoop fail-fast)
      autoApprovePlan: opts.autoApprovePlan,
      // 零推进闸:只有无头单次执行才把"什么都没做"判成失败(交互式 REPL 不走本函数)
      failOnNoProgress: opts.headlessOneShot === true,
      // WP-8③:goal 模式 —— 指标声明 + 校验注入点 + 结论出口(全部可选,不声明即零差异)
      goalCriteria: opts.goalCriteria,
      goal: opts.goal,
      requestGoalVerification: opts.requestGoalVerification,
      onGoalVerification: opts.onGoalVerification,
      sampler: opts.sampler,
      plugins: pluginRegistry,
      fsEventSource,
      onDelta: (delta) => {
        if (isStructured) emit({ type: 'message_delta', text: delta });
        else {
          if (spinner?.isSpinning) spinner.stop();
          pushMdDelta(delta);
        }
      },
      onToolCall: (name, args) => {
        // W4-09:先派发外部观察钩子（worker 预算扣减在此处，抛错/abort 由调用方处理），
        // 再走内置 CLI 事件出口 —— 两者顺序固定，外部钩子不得被控制台渲染吞掉。
        opts.onToolCall?.(name, args);
        d113Bridge.noteToolCall(name);
        if (isStructured) emit({ type: 'tool_call', name, arguments: args });
        else {
          if (spinner?.isSpinning) spinner.stop();
          console.info(chalk.cyan(`\n  🔧 ${name} ${JSON.stringify(args)}`));
        }
      },
      // D113 三面接线之 headless:流中预览**只走结构化事件出口**(逐帧一条单行 JSON +
      // 一条同 id 的 clear),不往 stdout 打人类排版文本 —— json/markdown/yaml 消费方
      // 都在按行 parse,插一行排版文本就把整条流弄废(本任务口径④)。
      // 文本模式因此刻意不出预览:它没有"更新同一 id"的撤回通道,发出去的一行排版文本
      // 会在终态之后继续挂在流里,正是"把预览读成结果"那一型。要看流中预览请用
      // `--output-format json`(机器面)或 REPL(人读面已按同一出口接好)。
      onToolDeltaFrames: (events) => {
        if (!isStructured) return;
        for (const fact of d113Bridge.onFrames(events)) {
          emit({
            type: 'tool_delta',
            name: fact.toolName,
            toolCallId: fact.event.toolCallId,
            seq: fact.event.seq,
            partialText: fact.event.partialText,
            ...(fact.event.truncated === true ? { truncated: true } : {}),
          });
        }
      },
      onToolResult: (name, success, output, display, error) => {
        if (isStructured) {
          // 终态先清预览再落结果:消费方按 toolCallId 撤下流中预览之后才看到最终 diff,
          // 顺序反过来会出现"结果与预览同屏"(repl.ts 同一纪律,靠 settle 而不是再追加一条)。
          const settled = d113Bridge.settle(name);
          if (settled) {
            emit({ type: 'tool_delta_clear', name: settled.toolName, toolCallId: settled.toolCallId });
          }
          emit({
            type: 'tool_result',
            name,
            success,
            output,
            ...(display ? { display } : {}),
            ...(error ? { error } : {}),
          });
        } else {
          const icon = success ? '✓' : '✗';
          // 失败时 `output` 常是空串(结果体只在成功侧填),原先这一格就打出一行 `✗ ` ——
          // 人读面与转录同盲。原因优先出,没有原因才回落到 output。
          console.info(chalk.dim(`  ${icon} ${(success ? output : error || output).slice(0, 200)}`));
        }
      },
      onIteration: (count, max) => {
        if (isStructured) emit({ type: 'iteration', count, max });
        else if (spinner) {
          spinner.start(`🔧 执行中 (轮次 ${count}/${max})`);
        }
      },
      onError: (message) => {
        // 流中断/工具报错:尚未落终态的预览一并作废并发 clear —— 留在消费方账上的
        // "将要写入什么"若无对应 result 交代,会被读成"已经写成这样了"(repl.ts 同一条禁令)。
        for (const stale of d113Bridge.abort()) {
          if (isStructured) {
            emit({ type: 'tool_delta_clear', name: stale.toolName, toolCallId: stale.toolCallId });
          }
        }
        if (isStructured) emit({ type: 'error', message });
        else {
          if (spinner?.isSpinning) spinner.stop();
          console.error(chalk.red(`\n❌ ${message}`));
        }
      },
    });
    sessionResult = result;

    if (spinner?.isSpinning) spinner.stop();
    // W10 flush 残留 markdown(未闭合代码块/无换行残片)
    flushMdStream();

    if (!isStructured) {
      // WP-8③:自宣完成不再等于"完成"。校验未过 / 判不了时,终端上那句"✨ 完成"
      // 必须是假的 —— 它会把一次未达标的运行读成成功。
      const v = result.verification;
      if (v && result.stopReason !== 'end_turn') {
        const failed = v.criteria.filter((c) => c.verdict !== 'met');
        console.info(chalk.red(`\n❌ ${t('cli.goalNotAchieved')}`));
        console.info(
          chalk.dim(
            `   status=${v.goal_status} treat_as_complete=${v.treat_as_complete} ` +
              `independent_request=${v.independent_request_made} ` +
              `criteria=${v.criteria.length}/${failed.length ? `unmet ${failed.length}` : 'all met'}`,
          ),
        );
        if (v.unavailable_reason) console.info(chalk.yellow(`   ${v.unavailable_reason}`));
        for (const c of failed.slice(0, 10)) {
          console.info(chalk.dim(`   - [${c.verdict}/${c.basis}] ${c.criterion_id}: ${c.reason}`));
        }
      } else if (result.stopReason === 'no_progress') {
        /**
         * 零推进(本票):人读面也不得说"完成"。
         *
         * 这一步是同一桩谎言的另一半 —— 机器面已退 3、事件流已写 no_progress,但终端上
         * 那句 `✨ 完成` 会把空转读成成功(与上面"校验未过不得说完成"同一条纪律)。
         */
        console.info(
          chalk.red(`\n❌ 零推进:没有调用任何工具,也没有给出任何结论(${result.iterations} 轮迭代, ${result.stopReason})`),
        );
      } else {
        console.info(chalk.green(`\n✨ 完成 (${result.iterations} 轮迭代, ${result.stopReason})`));
      }
      const u = result.usage;
      const cost = u.estimatedCostUsd > 0 ? `$${u.estimatedCostUsd.toFixed(4)}` : 'plan 套餐';
      console.info(chalk.dim(`📊 tokens: ${u.totalTokens} (prompt ${u.promptTokens} + completion ${u.completionTokens}) — ${cost}\n`));
    }
    // P3-1 Mermaid 渲染:feature flag 启用时,LLM 输出包含 ```mermaid 块则自动渲染为图片
    // 失败不阻塞主流程(只打印警告)
    // G-814408:本块在结果行**之前**执行 —— 渲染结果若要出门,必须赶在结果行前
    // ("结果行之后绝不能再冒出事件行",见下方 detachEvents)。
    if (codegraphSettings.mermaid?.enabled === true && result.assistantText) {
      const mermaidBlocks = extractMermaidBlocks(result.assistantText);
      if (mermaidBlocks.length > 0) {
        for (const source of mermaidBlocks) {
          try {
            const renderResult = await renderMermaid(source);
            const filePath = await writeMermaidToWorkspace(
              opts.workspacePath,
              renderResult.buffer,
              renderResult.mimeType,
            );
            if (!isStructured) {
              console.info(chalk.cyan(`  📊 Mermaid 已渲染 [${renderResult.engine}] → ${filePath}`));
            } else {
              emit({ type: 'tool_result', name: 'mermaid_render', success: true, output: filePath });
            }
          } catch (err) {
            const msg = errorMessage(err);
            if (!isStructured) {
              console.warn(chalk.yellow(`  ⚠ Mermaid 渲染失败: ${msg}`));
            }
          }
        }
      }
    }

    // G-814408:结果行必须最后写 —— 先停事件订阅(detachEvents),再落结果行
    // (上游 headless-workflow.ts:329"结果行之后绝不能再冒出事件行"的结构事实)。
    // 停笔之后闸只放结果行 —— 这是停写,不是去重;事件流单一写者判据见 event-stream-ownership.ts。
    headlessEventGate.detachEvents();
    emit({
      type: 'complete',
      stopReason: result.stopReason,
      iterations: result.iterations,
      usage: result.usage,
      // G-425:finish_reason 透传给端上(可选字段,远端流拿不到时不带,缺省=未知)
      ...(result.finishReason !== undefined
        ? { finishReason: result.finishReason, outputTruncated: result.outputTruncated === true }
        : {}),
      // G-1104166:全轮累计续写次数透传端上(未续写 ⇒ 不带)
      ...(result.outputContinuationsUsed !== undefined
        ? { outputContinuationsUsed: result.outputContinuationsUsed }
        : {}),
    });

    return result;
  } finally {
    // W10 异常路径也 flush 残留 markdown(重复调用幂等:pending 清空后 flush 返回空)
    flushMdStream();
    await runSessionEndHooks(hooksConfig, sessionHookCtx, opts.signal);
    // G-41:会话钩子(sessionEnd 含自身终态)发完再退订,本轮全部事件都已出口
    unsubscribeHookRunEvents();
    // P1-6 Codegraph 增量索引:退出时持久化缓存(供下次启动加载)
    if (codegraphSettings.codegraphIncremental?.enabled === true) {
      try {
        await persistCodegraphCache(opts.workspacePath);
      } catch {
        // 持久化失败不阻塞退出
      }
    }
    // P2-1 fsnotify:停止文件监听,释放系统资源
    if (fsEventSource) {
      try {
        fsEventSource.stop();
      } catch {
        // 停止失败不阻塞退出
      }
    }
    // 任何路径(完成/错误/中断)都持久化 messages 到 session,供 --resume 恢复
    if (opts.session) {
      opts.session.history = messages
        .filter((m) => m.role !== 'system')
        // 2026-09-14:ChatMessage.id 为必填(W16 消息树地基);本文件 messages 为本地
        // 极简形态(无 id),落库时补生成。role 断言:'tool' 由 repairMessages 在入 LLM
        // 请求前按 VALID_ROLES 清理,此处保持既有落库行为不变。
        .map((m) => ({
          id: randomUUID(),
          role: m.role as 'system' | 'user' | 'assistant',
          content: m.content,
        }));
      saveSession(opts.session);
    }
    // P3-2 Telemetry:session_end + shutdown(失败不阻塞退出)
    if (codegraphSettings.telemetry?.enabled === true) {
      try {
        trackTelemetry('session_end', {
          totalTokens: sessionResult?.usage.totalTokens ?? 0,
          durationMs: Date.now() - sessionStartTime,
        });
        await shutdownTelemetry();
      } catch {
        // telemetry 失败不阻塞退出
      }
    }
  }
}

export function stopReasonToExitCode(reason: AgentStopReason): number {
  switch (reason) {
    case 'end_turn':
      return 0;
    case 'error':
      return 1;
    case 'max_iterations':
    case 'doom_loop':
    // P0-C:plan 待审批属于"部分完成/需用户介入",与 max_iterations 同级(exit code 2),非硬错误
    case 'plan_approval_required':
      return 2;
    case 'cancelled':
      return 130;
    /**
     * 零推进(本票):无工具调用 + 空正文,补救一次后仍未推进。
     *
     * 为什么必须是非 0:调度器判 "session-ok" 的唯一判据是 `status === 0`
     * (`scripts/auto-evolve.mjs`),退 0 等于把空转记成成功 —— 那正是本票要终结的形态。
     *
     * 为什么是 3(而不是复用 1 / 2):
     *  - 0 = 成功;1 = 硬错误 / 验收未过(含 verification_*、goal_blocked);2 = 轮次耗尽 /
     *    死循环 / plan 待审批("部分完成,需人介入");130 = Ctrl-C 取消。这四档语义都被占满,
     *    零推进塞进任何一格都会让排障读错成因(尤其 2 —— 它已经承担"跑满了"的意思)。
     *  - 3 在主入口(`apps/cli/src/index.ts` → `stopReasonToExitCode`)这个退出码域里
     *    **未被占用**:全仓 `process.exit(3)` 只有 `subagents/worker-entry.ts` 的 self-OOM,
     *    那是另一个可执行文件、另一个退出码域,且该入口不传 `headlessOneShot`,
     *    结构上永远不会产出 `no_progress` ⇒ 两者不可能撞在同一个进程上。
     */
    case 'no_progress':
      return 3;
    // WP-8③:独立校验没过 = 事先声明的验收条件没满足。对脚本/CI 而言这就是失败,
    // 不得因为"循环自己说完成了"而退 0。
    case 'verification_not_achieved':
    case 'verification_undetermined':
    // §8 第 4 步:连续未过收口(goal_blocked)。同样是失败 —— 目标没达成,
    // 只是这一次连"继续试"的资格都用完了;退 0 会让 CI 把未完成的 goal 记成通过。
    case STOP_GOAL_BLOCKED:
      return 1;
    default:
      return 1;
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠