// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 交互式 REPL — 多轮对话模式。
 * 支持 slash 命令 (/help /exit /clear /model /tools /init /mcp 等)。
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import * as path from 'node:path';
import * as readline from 'node:readline';
import { randomUUID } from 'node:crypto';
import chalk from 'chalk';
import { readCliPackage } from '../util/pkg-version.js';
import inquirer from 'inquirer';
import { createSession, loadSession, saveSession, repairSessionHistory, type Session, type ChatMessage } from './session.js';
import { ShareManager } from './share.js';
import {
  activeHistory,
  appendNode,
  buildSideQuestSummaryPrompt,
  buildTreeFromHistory,
  describeBranches,
  findBranch,
  forkAtMessageIndex,
  historyOf,
  isSessionTree,
  branchSummaryPath,
  sessionTreeMatchesHistory,
  MAIN_BRANCH_ID,
  appendNodeToBranch,
  pathOf,
  switchBranch,
  type SessionTree,
} from '../sessions/session-tree.js';
import { loadMcpConfig } from './mcp-config.js';
import { agentsMdExists, writeAgentsMd } from './template.js';
import { cmdRead, cmdLs, cmdGrep, cmdGlob, cmdBash } from './file-ops.js';
import { CheckpointManager } from '../checkpoints/index.js';
import { PlanMachine } from '../plan/index.js';
import { setupAgentTools, runToolLoop, decideCompaction, createTerminalDeltaSink, sampleOneShotText, type ToolContext, type InterjectionBlock } from './agent.js';
import type { ToolExecutorKind } from '../tools/tool-executor.js';
import type { PtcBindingCallQuota, PtcBindingConcurrencyQuota } from '../tools/ptc-executor.js';
import { createAuditedDangerGate } from '../tools/danger-gate-audit.js';
import { InterjectionBuffer } from '../interjection.js';
import { renderSlashHelp, suggestSlashCommands, slashCompleter, findSlashCommand } from './slash-registry.js';
import {
  buildCustomCommandInvocation,
  CustomCommandError,
  describeCustomCommandFailure,
  saveCustomCommand,
  type CustomCommandInvocation,
} from './custom-commands.js';
// P0 CLI 友好度优化(2026-07-31):4 个新命令模块
import { handleTasksCommand, renderCompactProgress as renderTasksProgress } from './tasks.js';
import { handleConfigCommand } from './config-cmd.js';
import { renderStatusPanel, type StatusSnapshot } from './status-cmd.js';
import { handleQuickstartCommand } from './quickstart.js';
import { createMarkdownRenderer, type MarkdownRenderer } from './markdown-renderer.js';
import {
  buildRewindChoices,
  colorizeDiffText,
  formatToolResultForCard,
  renderPlanStepsCard,
  renderTodoChecklist,
  type ToolCallRecord,
} from './ui-tool-cards.js';
import { StructuredPlanStore } from '../plan/structured.js';
import { createWaitingSpinner, createToolSpinner, type Spinner } from './ui-spinner.js';
import { buildWaitingSpinnerText } from './waiting-text.js';
import {
  asPlanUpdateSink,
  createTaskStatusLine,
  describeToolActivityLine,
  injectionNoteText,
  citationNoteText,
  permissionModeNote,
  retryNoteText,
  steerNoteText,
  budgetNoteText,
  planStepsFromTodos,
  toolActivityLabel,
  type TaskStatusLine,
} from './task-status-line.js';
import { renderErrorCard, renderBannerGradient } from './ui-banners.js';
import { t } from '../i18n/index.js';
import type { PermissionRules, PermissionMode } from '../tools/permissions.js';
// ZCode 吸收线收尾票之二:REPL 内 `/lease` 的第二档授予来源(grantor:'repl-command')。
// 只复用既有唯一构造/撤销出口(grantPermissionLease / revokePermissionLease),并借 cli-flag 档
// 同一份"解析+封顶"出口(parseLeaseTools / resolveLeaseTtlMinutes / resolveLeaseTurns)——
// 不在 repl 里拼 lease 对象、不开第四条放宽通道、不碰 bypassPermissions。
import {
  activePermissionLease,
  grantPermissionLease,
  isPermissionLeaseLive,
  leaseExpiryMs,
  revokePermissionLease,
} from '../tools/permission-lease.js';
import {
  digestSlotCountOf,
  isDigestTrackedLease,
  leaseWorkspaceIdOf,
  parseLeaseTools,
  resolveLeaseTtlMinutes,
  resolveLeaseTurns,
} from '../utils/permission-lease-flag.js';
import type { PluginRegistry } from '../plugins/index.js';
import { clearTodoFile, readTodoList } from '../tools/todo-write.js';
import { createToolDeltaPreviewStore, pickToolDeltaPreviewText } from '../tools/file-edit-preview.js';
import { writeClipboardWithOutcome } from '../tools/clipboard.js';
// G-701:/tool 回看记录的入参必须走键名档出口 —— 值形状档对「键名是凭据而值不像」的入参整类失明
import { redactObjectDeepKeyed } from '../redact.js';
// G-729:截断口径只认码点出口(UTF-16 码元 slice 会切出半个代理对,而切坏的串可能恰好躲过脱敏正则)
import { truncateToCodePoints } from '../utils/prompt-boundary.js';
import { admitSkillListing, decideSkillInvocation, findSkill, type Skill } from '../skills/index.js';
import { showSkillsCatalog } from './skills-catalog-view.js';
import {
  getMemoryStore,
  loadMemory,
  searchMemory,
  addMemoryEntry,
  clearMemory,
  setMemoryEnabled,
  hybridSearchSync,
  hybridSearch,
  type SearchResult,
  MockEmbeddingProvider,
  ApiEmbeddingProvider,
  detectEmbeddingProvider,
  type MemoryEntry,
  type MemoryChunk,
  type MemorySource,
  type EmbeddingProvider,
} from '../memory/index.js';
import { withEmbeddingCache } from '../memory/embedding-cache.js';
import {
  registerTask,
  listTasks,
  getTaskOutput,
  waitForTask,
  killTask,
  clearAllTasks,
  startLoop,
  listLoops,
  stopLoop,
  clearAllLoops,
} from '../tools/background-registry.js';
// 后台任务台账:跨进程"只报不恢复"。状态判据一律住在 background-ledger,本文件不复写任何推断。
import { drainLedgerAlerts, ledgerStateLabel, pruneLedger, summarizeLedger } from '../tools/background-ledger.js';
import { runSandboxedAsync } from '../sandbox/index.js';
import { estimateMessagesTokens } from '../context.js';
import { planContextBudget, type ContextBudgetPlan } from '../context-budget.js';
import { planMemoryInjection } from '../memory-budget.js';
import { loadHooks, runSessionStartHooks, runSessionEndHooks, runHook, setHookRewakeQueue } from '../hooks/index.js';
import {
  saveSession as saveSessionState,
  loadSession as loadSessionState,
  listSessions as listSessionStates,
  newSessionId,
} from '../sessions/index.js';
import { buildToolResultMetadata, type ReasoningEffort } from '@ihui/types';
import { parseReasoningEffort } from '../subagents/precedence.js';
import { loadSettings, type Settings } from './settings.js';
import { handlePluginMarketplaceCommand } from './plugin-marketplace.js';
import {
  getAnnouncements,
  refreshAnnouncements,
  loadSeenIds,
  markSeen,
  markAllSeen,
  countUnread,
  formatAnnouncements,
  formatStartupBanner,
  getDefaultSeenPath,
} from '../announcements/index.js';
import {
  checkMicrophoneAvailable,
  voiceInput,
  formatRecordResult,
  formatTranscribeResult,
} from '../voice/index.js';
import { PromptQueue, type PromptQueueItem } from '../prompt-queue.js';
// D38 队列语义完整交互:许可/模式/打断计划一律经端内唯一适配器取共享判据
import {
  cliInterruptRunPlan,
  cliQueueInteractionAllowed,
  cliResolveFollowUpMode,
} from './queue-ops.js';
import type { FollowUpMode } from '@ihui/shared/chat/queue-interactions';
import { filterByCapabilities } from '@ihui/shared/chat/model-picker';
import { fetchChatModels, getModelContextCapacity, type LlmModel } from '@ihui/api-client';
// D44 服务端会话分叉:参数解析 / 分叉点判定 / 编排 / 失败文案全在 src/commands/branch-ops.ts,
// 本处只做宿主(与 queue-ops 同一形态 —— 端内不写第二套判据,不自行拼 fetch)。
import {
  formatBranchArgsError,
  formatBranchFailure,
  formatBranchSuccess,
  formatResolvedSource,
  parseBranchArgs,
  runBranch,
  usageLine,
} from './branch-ops.js';

// G-632 分支代际计数器:/fork、/branch、/sessions resume 任一装配成功 ⇒ 代数 +1;
// 异步解算(runToolLoop)结果落地前比对,代数不等 ⇒ 本轮结果作废(可观测),绝不写进新分支。
import {
  bumpBranchGeneration,
  isBranchGenerationCurrent,
  recordSupersededBranchResult,
} from './branch-generation.js';

import { FALLBACK_MODELS as SHARED_FALLBACK_MODELS } from '@ihui/shared';
// 差距① 第 ① 腿:准入回执的稳定输入 ID —— 生成的唯一实现在共享层,端内不造第二源。
import { createInputId } from '@ihui/shared/chat/send-admission';
// 2026-11-13:AI 主动提问闭环 —— 传输走 api-client(取 stream 基址 + token),判据走共享层。
import { postQuestionAnswerResponse } from '@ihui/api-client';
import { interpretQuestionResponse } from '@ihui/shared/chat/question-response';
// 截断判据:唯一实现 = 共享层 finish-reason,端内不复制"哪些 finishReason 算截断"。
import { isMaxTokensTruncatedFinishReason } from '@ihui/shared/utils/finish-reason';
import {
  isSelectableChatModel,
  normalizeCategory,
  normalizeTier,
  type ModelUsageCategory,
} from '@ihui/shared/constants/model-catalog';

// 共享层兜底模型(FallbackModel:value/label/vendor)→ LlmModel 形态
// 2026-08-04 Phase E 收敛:17 个硬编码模型收敛到共享层 3 个(AGENTS.md §3)
// 2026-08-29:兜底模型是人工挑选的当前可用主力,按"最新对话模型"标注
const FALLBACK_MODELS: LlmModel[] = SHARED_FALLBACK_MODELS.map((m) => ({
  id: m.value,
  name: m.label,
  provider: m.vendor,
  context_length: 8192,
  input_price: 0,
  category: 'chat' as ModelUsageCategory,
  model_tier: 'latest',
  channel: 'platform' as const,
}));

/** "历史模型"二级菜单入口的哨兵值(不会与真实模型 id 冲突) */
const HISTORY_ENTRY_VALUE = '__ihui_history_models__';

/**
 * 用途分类中文标签。
 * CLI 没有 i18n 体系(全中文输出,与该文件既有风格一致),故直接本地映射;
 * 文案与 packages/i18n/messages/*\/chat.json 的 modelCategory* 键逐条对齐。
 */
const CATEGORY_LABELS: Record<ModelUsageCategory, string> = {
  chat: '对话推理',
  vision: '视觉理解',
  embedding: '向量嵌入',
  rerank: '重排序',
  tts: '语音合成',
  asr: '语音识别',
  image: '图像生成',
  video: '视频生成',
  guard: '安全审核',
  ocr: '文字识别',
  other: '其他',
};

function categoryLabel(category: ModelUsageCategory): string {
  return CATEGORY_LABELS[category] ?? CATEGORY_LABELS.other;
}

/**
 * 按代次拆分模型(2026-08-29 立;2026-11-20 取消历史模型折叠区,同日放开模态模型):
 * 只保留非 legacy 且非检索/审核类中间件的模型;图像/视频/语音等照常可选。
 * 判定规则来自后端 model_catalog,此处只做消费。
 */
function splitModelTiers(models: LlmModel[]): { primary: LlmModel[]; archived: LlmModel[] } {
  const primary: LlmModel[] = [];
  for (const m of models) {
    // 2026-11-20 定档:取消历史模型折叠区 —— legacy 直接不展示;模态模型照常可选。
    if (isSelectableChatModel(normalizeCategory(m.category), normalizeTier(m.model_tier))) {
      primary.push(m);
    }
  }
  return { primary, archived: [] };
}

/**
 * 拉取可用模型列表(失败时回退 FALLBACK_MODELS)— 2026-12-03 起读统一目录
 * `/api/chat/models`(平台 + 个人/运营号池合并),每行带 `channel`;
 * 旧接口 `/llm/models` 不再作为选择器来源。offline 模式直接回退不发网络请求。
 */
async function loadAvailableModels(): Promise<LlmModel[]> {
  if (loadSettings().offline === true) return FALLBACK_MODELS;
  try {
    const res = await fetchChatModels();
    return res?.models?.length ? res.models : FALLBACK_MODELS;
  } catch {
    return FALLBACK_MODELS;
  }
}

/**
 * 工具调用场景的能力过滤：复用共享单一真相源 `filterByCapabilities(models, ['tools'])`。
 * 旧后端缺 `capabilities` 对象 ⇒ 按「未知」保留；带能力对象但未声明 tools=true ⇒ 不列出。
 */
function filterToolCapableModels(models: LlmModel[]): LlmModel[] {
  const kept = new Set(
    filterByCapabilities(
      models.map((m) => ({
        value: m.id,
        id: m.id,
        label: m.name || m.id,
        capabilities: m.capabilities,
      })),
      ['tools'],
    ).map((c) => c.value),
  );
  return models.filter((m) => kept.has(m.id));
}

function isToolCapableModel(model: LlmModel): boolean {
  return filterToolCapableModels([model]).length === 1;
}

/** 从统一目录行解析通道;id 不在目录/旧后端无 channel ⇒ platform(旧行为)。 */
function channelOfModel(model: LlmModel): 'platform' | 'pool' {
  return model.channel === 'pool' ? 'pool' : 'platform';
}

/** 多段式 REPL prompt 构造器:[workspace] model ❯ 颜色分层,workspace dim/模型 cyan/箭头 green */
function buildReplPrompt(modelId: string, workspacePath: string): string {
  const ws = chalk.dim(`[${path.basename(workspacePath)}]`);
  const model = chalk.cyan(modelId);
  const arrow = chalk.green('❯');
  return `${ws} ${model} ${arrow} `;
}

interface ReplOptions {
  modelId: string;
  /** 当前模型的发送通道;来自统一目录的 channel,缺省 platform(旧行为) */
  modelChannel?: 'platform' | 'pool';
  workspacePath: string;
  apiUrl: string;
  apiKey?: string;
  maxIterations: number;
  /** 单批工具并行上限;缺省由 runToolLoop 读 env(默认 10,1=串行)。 */
  maxParallelToolCalls?: number;
  /** 单程序绑定调用总上限;缺省 1000，仅 PTC / run_code 生效。 */
  maxPtcToolCalls?: number;
  /** 一个 agent 回合内多个 run_code 共享的绑定调用总上限;缺省不设回合闸。 */
  maxPtcTurnCalls?: number;
  /** 单程序同时在飞的绑定调用上限;缺省 10，仅 PTC / run_code 生效。 */
  maxPtcConcurrentCalls?: number;
  /** 命名空间/成员级绑定调用配额;仅 PTC / run_code 生效。 */
  maxPtcScopeCalls?: readonly PtcBindingCallQuota[];
  /** 命名空间/成员级绑定并发配额;仅 PTC / run_code 生效。 */
  maxPtcScopeConcurrentCalls?: readonly PtcBindingConcurrencyQuota[];
  /** 排队老化上限;0 关闭，1..10 逐轮加有效优先级。 */
  maxPtcPriorityAging?: number;
  /** 单个绑定调用的墙钟上限;0 关闭,缺省 30000,最大 600000。 */
  maxPtcBindingTimeoutMs?: number;
  /** 一个 agent 回合内所有 run_code 共享的绑定并发上限;缺省不设回合闸。 */
  maxPtcTurnConcurrentCalls?: number;
  /** 保留式 REPL/Script;缺省 false(每次 run_code 新进程,不保留变量)。 */
  ptcRetained?: boolean;
  /** Windows AppContainer 内核沙箱;缺省 false。 */
  ptcOsSandbox?: boolean;
  /** AppContainer worker 根目录;缺省 %ProgramData%\IHUI-AI\PTC。 */
  ptcOsSandboxRoot?: string;
  /** 工具执行器模式;ptc 时只广告 run_code,原生工具仅供只读绑定。 */
  toolExecutorKind?: ToolExecutorKind;
  sessionId?: string;
  history?: ChatMessage[];
  /** WP3：随 resume/continue 带入的已校验会话树，保留旁支供 /tree 切换。 */
  tree?: SessionTree;
  enableMcp?: boolean;
  allowDangerous?: boolean;
  /** 强制 LLM 先输出 plan 块再执行工具 */
  planFirst?: boolean;
  /** P0-C 显式自动批准 plan(危险,默认 false — REPL 下默认走 onPlanApproval inquirer 审批) */
  autoApprovePlan?: boolean;
  /** P0-7 Permission rules:白名单/黑名单(--tools/--disallowed-tools) */
  permissions?: PermissionRules;
  /** 权限模式:default|acceptEdits|bypassPermissions|plan|manual */
  permissionMode?: PermissionMode;
  /** 思考档位(来自 settings.sampler.reasoningEffort；/thinking 可运行时切换) */
  reasoningEffort?: ReasoningEffort;
}

export interface ReplState {
  opts: ReplOptions;
  /** 实时任务状态行(plan_updated / 工具事件驱动,TTY 下渲染在输出流) */
  statusLine: TaskStatusLine;
  history: ChatMessage[];
  session: Session | null;
  /** WP3 本地会话树(未启用时为 undefined;首次 /tree 或推送消息时按线性历史惰性建树) */
  tree?: SessionTree;
  checkpoints: CheckpointManager | null;
  agentReady: boolean;
  systemPrompt: string | null;
  ctx: ToolContext | null;
  skills: Skill[];
  memory: MemoryEntry[];
  /** Plan Mode 是否已被批准(/plan approve 后置 true) */
  planApproved?: boolean;
  /** PlanMachine 状态机(可选,/plan on 后实例化,提供硬阻断:gathering 状态阻止工具执行) */
  planMachine?: PlanMachine;
  /** PluginRegistry(可选,setupAgentTools 加载后注入,runToolLoop 触发 preToolCall/postToolCall hook) */
  pluginRegistry?: PluginRegistry;
  /** /rewind 用历史快照栈,每次 sendToAgent 前压入当前 history 深拷贝 */
  rewindStack: ChatMessage[][];
  /** InterjectionBuffer:agent 运行中用户输入的非斜杠命令进入此 buffer,按优先级处理。
   *  P2-2 改进:drain 机制在 runToolLoop 循环内注入(每轮 popAll),循环结束后递归消费所有 pending。
   *  原"机制 1 formatForLLM 注入 system 消息"已删除(避免与 drain 双重注入)。 */
  interjectionBuffer: InterjectionBuffer;
  /** P0-2 Interject:agent 是否正在运行(用于 rl.on('line') 路由) */
  agentRunning: boolean;
  /** P2-2 REPL Abort:agent 被中止标志(SIGINT 触发),控制 interjection 递归消费 */
  aborted: boolean;
  /** P2-2 REPL Abort:当前 agent 运行的 AbortController,SIGINT handler 调用 .abort() */
  abortController: AbortController | null;
  /** W10 工具调用完整记录环形缓冲(/tool 回看,保留最近 20 条) */
  toolLog: ToolCallRecord[];
  /**
   * G-109 落库面:有界 display 投影 + serialization 四数的持久化条目(按 callId 归档)。
   * 挂在 state 上而不是工具循环的局部变量上 —— 写点在 onToolResult,落盘点在退出处理器,
   * 两者不同函数作用域(局部声明会被保存点判 Cannot find name,已实测)。
   */
  toolResultMetadata: Record<string, unknown>;
  /** P3-3 Prompt Queue:用户在 agent 运行时排队的提示词,agent 完成后自动 drain 顺序执行 */
  promptQueue: PromptQueue;
  /** D38 队列模式(真相源 queue-interactions FOLLOW_UP_MODES):steer=运行中输入进插话缓冲(现状默认);queue=运行中输入排队优先 */
  followUpMode: FollowUpMode;
  /** D38 「打断并执行」一次性放行标记:abort 后 drain 仅执行队首一项,用完即清(剩余项仍按中止语义保留) */
  queueInterruptOnce: boolean;
  /** 运行时思考档位(/thinking 设置；未设置时沿用模型默认) */
  reasoningEffort?: ReasoningEffort;
}

/**
 * G-729:工具入参「上屏摘要」的唯一投影出口。
 *
 * 此前同一处代码里并存两份入参:进 `/tool` 回看的那一份走过 `redactObjectDeepKeyed`,
 * 而打在工具卡片首行与 spinner 上的那一份是裸 `JSON.stringify(args)` + UTF-16
 * `.slice(0, 100)` —— 即「上屏的是未脱敏那份、脱敏那份只进了记录」。现两份同源于本函数:
 *   ① 先整体脱敏(键名档 ∪ 形状档 ∪ 大文本档,唯一出口 `redactObjectDeepKeyed`,不新造第二份);
 *   ② 再按**码点**截断(唯一出口 `truncateToCodePoints`,不切代理对)。
 * 顺序不可颠倒:先截断会把凭据切成半截形状,脱敏正则当场不再成立。
 */
export const TOOL_ARGS_DISPLAY_MAX_CODEPOINTS = 100;

/** 无参数入参的占位文案(记录面与上屏面同源,上屏面由调用方决定要不要 dim) */
export const NO_ARGS_PLACEHOLDER = '(无参数)';

/** 入参投影结果:脱敏全文 + 上屏摘要 + 是否被截断 */
interface ToolArgsView {
  /** 脱敏后的全量 JSON(`/tool` 回看用) */
  readonly redacted: string;
  /** 上屏摘要:脱敏之后再按码点截断,超长补省略号 */
  readonly display: string;
  /** display 是否短于 redacted(用于「/tool 查看」提示) */
  readonly truncated: boolean;
}

/** 入参 → (脱敏全文, 上屏摘要):两者同源于一次脱敏,见 `TOOL_ARGS_DISPLAY_MAX_CODEPOINTS` 上方说明 */
export function projectToolArgsForScreen(args: Record<string, unknown>): ToolArgsView {
  if (Object.keys(args).length === 0) {
    return { redacted: NO_ARGS_PLACEHOLDER, display: NO_ARGS_PLACEHOLDER, truncated: false };
  }
  const redacted = JSON.stringify(redactObjectDeepKeyed(args));
  const clipped = truncateToCodePoints(redacted, TOOL_ARGS_DISPLAY_MAX_CODEPOINTS);
  const truncated = clipped !== redacted;
  return { redacted, display: truncated ? `${clipped}…` : clipped, truncated };
}

/**
 * BUG-0015:本函数只读 `role` / `content` 两个字段做统计与展示,声明成完整
 * `ChatMessage[](必带 id)` 属于过度约束 —— 调用方(含测试)手里只有 role+content
 * 的等价消息时被迫伪造 id。入参收敛到最小结构,与 repairSessionHistory 同一口径。
 */
export function formatContextStats(
  history: readonly { role: string; content: string }[],
  opts?: {
    planFirst?: boolean;
    planApproved?: boolean;
    skills?: number;
    memoryCount?: number;
    maxTokens?: number;
    /** 分区预算计划（2026-11-30）：/context 展示"窗口被谁吃掉了"；不传则只显示旧版统计 */
    budget?: ContextBudgetPlan;
    /** 记忆分层统计（2026-11-30）：注入字节 / 纳入与裁掉条数；不传不显示 */
    memory?: { bytes: number; included: number; dropped: number; truncated: boolean; budgetBytes: number };
  },
): string {
  if (history.length === 0) {
    return chalk.dim('暂无对话历史');
  }
  const maxTokens = opts?.maxTokens ?? 24_000;
  const tokens = estimateMessagesTokens(
    history.map((m) => ({ role: m.role as 'system' | 'user' | 'assistant', content: m.content })),
  );
  const pct = Math.min(100, (tokens / maxTokens) * 100);
  const pctStr = pct.toFixed(1);

  const filled = Math.min(20, Math.floor((pct / 100) * 20));
  const empty = 20 - filled;
  let bar: string;
  if (pct >= 85) {
    bar = chalk.red('█'.repeat(filled)) + chalk.dim('░'.repeat(empty));
  } else if (pct >= 50) {
    bar = chalk.yellow('█'.repeat(filled)) + chalk.dim('░'.repeat(empty));
  } else {
    bar = chalk.green('█'.repeat(filled)) + chalk.dim('░'.repeat(empty));
  }

  const lines: string[] = [];
  lines.push(chalk.cyan('╭─ 📊 上下文用量'));
  lines.push(chalk.cyan('│'));
  lines.push(`│  消息数: ${chalk.bold(String(history.length))}`);
  lines.push(`│  Token 估算: ${tokens} / ${maxTokens} (${pctStr}%)`);
  lines.push(`│  ${bar} ${pctStr}%`);
  lines.push(`│  压缩阈值: ${maxTokens} (达 85% 自动压缩到 60%)`);

  if (opts !== undefined) {
    const planFirst = opts.planFirst ?? false;
    const planApproved = opts.planApproved ?? false;
    const planState = planFirst ? (planApproved ? chalk.green('on (approved)') : chalk.yellow('on (pending)')) : chalk.dim('off');
    lines.push(chalk.cyan('│'));
    lines.push(chalk.cyan('├─ 附加状态'));
    lines.push(`│  Plan Mode: ${planState}`);
    if (opts.skills !== undefined) {
      lines.push(`│  Skills: ${opts.skills} 个`);
    }
    if (opts.memoryCount !== undefined) {
      lines.push(`│  Memory: ${opts.memoryCount} 条`);
    }
  }
  if (opts?.memory !== undefined) {
    const memory = opts.memory;
    lines.push(chalk.cyan('│'));
    lines.push(chalk.cyan('├─ 记忆分层'));
    lines.push(
      `│  注入 ${memory.bytes} B / 预算 ${memory.budgetBytes} B：纳入 ${chalk.bold(String(memory.included))} 条，` +
        `裁掉 ${memory.dropped} 条${memory.truncated ? chalk.yellow('（含截断）') : ''}`,
    );
  }
  if (opts?.budget !== undefined) {
    const budget = opts.budget;
    const sectionLabel = (label: string, tokens: number | null, target: number, status: string): string =>
      `│  ${label}: ${tokens === null ? '未采集' : `${tokens} tokens`} / 目标 ${target}` +
      (tokens === null ? '' : ` (${status})`);
    lines.push(chalk.cyan('│'));
    lines.push(chalk.cyan(`├─ 分区预算（窗口 ${budget.windowTokens}，输出预留 ${budget.outputReserveTokens}）`));
    lines.push(sectionLabel('系统提示', budget.sections.system.tokens, budget.sections.system.targetTokens, budget.sections.system.status));
    lines.push(sectionLabel('工具 schema', budget.sections.tools.tokens, budget.sections.tools.targetTokens, budget.sections.tools.status));
    lines.push(sectionLabel('记忆注入', budget.sections.memory.tokens, budget.sections.memory.targetTokens, budget.sections.memory.status));
    lines.push(sectionLabel('消息历史', budget.sections.messages.tokens, budget.sections.messages.targetTokens, budget.sections.messages.status));
    lines.push(`│  剩余额度: ${budget.freeTokens} tokens (${budget.freeBytes} B)`);
    lines.push(`│  单条工具结果上限: ${budget.toolResultCapBytes} B`);
    const pressureLabel =
      budget.pressure === 'critical' ? chalk.red('critical')
      : budget.pressure === 'hot' ? chalk.yellow('hot')
      : budget.pressure === 'warm' ? chalk.yellow('warm')
      : chalk.green('calm');
    lines.push(`│  压力: ${pressureLabel}`);
    for (const line of budget.advice) lines.push(chalk.dim(`│  💡 ${line}`));
  }
  lines.push(chalk.cyan('╰─'));

  return lines.join('\n');
}

function rewindHistory(
  history: ChatMessage[],
  stack: ChatMessage[][],
  steps: number,
): { history: ChatMessage[]; stack: ChatMessage[][]; actualSteps: number; message: string } {
  if (steps < 0) steps = 1;
  if (steps === 0) {
    return { history, stack, actualSteps: 0, message: '未回退(steps=0)' };
  }
  if (stack.length === 0) {
    return { history, stack, actualSteps: 0, message: '无历史可回退' };
  }
  const newStack = [...stack];
  const actualSteps = Math.min(steps, newStack.length);
  let restored: ChatMessage[] = [];
  for (let i = 0; i < actualSteps; i++) {
    restored = newStack.pop()!;
  }
  const message =
    steps > stack.length
      ? `已回退 ${actualSteps} 步(栈不足,请求 ${steps}),当前消息数: ${restored.length}`
      : `已回退 ${actualSteps} 步,当前消息数: ${restored.length}`;
  return { history: restored, stack: newStack, actualSteps, message };
}

function forkHistory(
  history: ChatMessage[],
  forkIndex: number,
): { ok: true; forkedHistory: ChatMessage[] } | { ok: false; error: string } {
  if (history.length === 0) {
    return { ok: false, error: 'history 为空,无法 fork' };
  }
  if (forkIndex < 1 || forkIndex > history.length) {
    return { ok: false, error: `forkIndex 越界(1-${history.length}),got ${forkIndex}` };
  }
  const forkedHistory = history.slice(0, forkIndex).map((m) => ({ ...m }));
  return { ok: true, forkedHistory };
}

/** WP3:取当前 REPL 的会话树;未启用时优先复用已存树,否则按当前线性历史惰性建树。 */
function ensureReplTree(state: ReplState): SessionTree {
  if (state.tree) return state.tree;
  state.tree = state.session?.tree ?? buildTreeFromHistory(state.history);
  return state.tree;
}

/** WP3:线性历史被整段替换(清空/压缩/回退/自愈/恢复)后重建树,避免树与历史漂移。 */
function resetReplTree(state: ReplState): void {
  state.tree = buildTreeFromHistory(state.history);
  if (state.session) state.session.tree = state.tree;
}

/**
 * 把当前 REPL 会话写入 sessions 状态存储（退出与 `/new` 共用同一落盘口径）。
 * 空历史不产快照，避免出现空壳记录。
 */
function persistSessionStateSnapshot(
  state: ReplState,
): { stateId: string; msgCount: number } | null {
  if (state.history.length === 0) return null;
  const now = new Date().toISOString();
  const stateId = newSessionId();
  saveSessionState({
    id: stateId,
    sessionId: state.session?.id ?? state.opts.sessionId ?? stateId,
    createdAt: now,
    updatedAt: now,
    model: state.opts.modelId,
    messages: state.history.map((m) => ({
      role: m.role as 'user' | 'assistant' | 'system' | 'tool',
      content: m.content,
    })),
    status: 'completed',
    cwd: state.opts.workspacePath,
    // G-109:只有真发生过裁剪的结果才产条目，空表不写这一格。
    ...(Object.keys(state.toolResultMetadata).length > 0 ? { toolState: { ...state.toolResultMetadata } } : {}),
    // WP3:会话树随状态落盘，供 /sessions resume 还原各支线（旧读者忽略未知字段）。
    ...((state.tree ?? state.session?.tree) ? { tree: state.tree ?? state.session?.tree } : {}),
    // 会话名随状态落盘，/sessions 列表可直接辨识（旧读者忽略未知字段）。
    ...(state.session?.name?.trim() ? { name: state.session.name.trim() } : {}),
  } as Parameters<typeof saveSessionState>[0]);
  return { stateId, msgCount: state.history.length };
}

/**
 * WP3:树已启用时把一条新消息同步进当前分支(必须在 state.history.push 之后调用)。
 * 树尚未启用则跳过——首次 /tree 会从完整线性历史建树,不会漏消息。
 */
function recordTreeMessage(state: ReplState, msg: { role: string; content: string }): void {
  if (!state.tree && !state.session?.tree) return;
  const tree = ensureReplTree(state);
  state.tree = appendNode(tree, { role: msg.role, content: msg.content });
  if (state.session) state.session.tree = state.tree;
}

const SHELL_CONTEXT_MAX_CHARS = 20_000;

/**
 * WP13（Pi `!` / `!!` 对齐）：终端快捷命令。
 * `!command` 执行并把输出作为用户消息写入会话上下文；`!!command` 仅执行不入历史。
 */
export async function handleShellShortcut(input: string, state: ReplState): Promise<void> {
  const trimmed = input.trim();
  if (!trimmed.startsWith('!')) return;
  const includeInContext = !trimmed.startsWith('!!');
  const command = trimmed.slice(includeInContext ? 1 : 2).trim();
  if (!command) {
    console.info(chalk.yellow('用法: !<命令> 执行并带入对话上下文；!!<命令> 仅执行不带入上下文'));
    return;
  }
  if (state.agentRunning) {
    console.info(chalk.yellow('当前任务正在运行，暂不能执行终端快捷命令，请稍候再试'));
    return;
  }
  const result = await cmdBash(state.opts.workspacePath, command, state.checkpoints ?? undefined);
  if (!includeInContext || !result.ran) return;
  const rawOutput = [result.stdout, result.stderr]
    .filter((part) => part.trim().length > 0)
    .join('\n');
  const clipped = truncateToCodePoints(rawOutput, SHELL_CONTEXT_MAX_CHARS);
  const outputForContext = clipped !== rawOutput ? `${clipped}\n…(输出已截断)` : clipped;
  const content = [
    `[终端命令] ${command}`,
    `[退出码] ${result.exitCode === null ? '无' : String(result.exitCode)}${result.timedOut ? '（超时）' : ''}`,
    '[输出]',
    outputForContext.trim() || '(无输出)',
  ].join('\n');
  const msg: ChatMessage = { id: randomUUID(), role: 'user', content };
  state.history.push(msg);
  recordTreeMessage(state, msg);
  if (state.session) {
    state.session.history = state.history;
    if (state.tree) state.session.tree = state.tree;
    saveSession(state.session);
  }
}

/** WP3:把树投影回 REPL 当前历史与 session 并落盘,返回当前分支消息数。 */
function applyReplTree(state: ReplState, tree: SessionTree): number {
  const path = pathOf(tree);
  state.tree = tree;
  state.history = path.map((n) => ({
    id: n.id,
    role: n.role as ChatMessage['role'],
    content: n.content,
  }));
  if (state.session) {
    state.session.tree = tree;
    state.session.history = state.history;
    saveSession(state.session);
  }
  return path.length;
}

// === P1-4 Memory Hybrid Search 集成(复用现有 /memory search 子命令) ===

/**
 * MemoryEntry → MemoryChunk 适配器。
 * MEMORY.md 无时间戳/accessCount,用默认值填充;category 写入 ancestors[0] 保留分类。
 */
export function memoryEntryToChunk(
  entry: MemoryEntry,
  source: MemorySource = 'workspace',
): MemoryChunk {
  return {
    id: `${entry.category || 'uncategorized'}:${entry.text.slice(0, 32)}`,
    text: entry.text,
    source,
    createdAt: Date.now(),
    accessCount: 0,
    lastAccessed: Date.now(),
    ancestors: [entry.category || 'uncategorized'],
  };
}

/**
 * 从 settings 解析 embedding provider。
 * - settings.embeddingEnabled === false → undefined(纯 BM25)
 * - settings.embeddingApiBase + embeddingApiKey → ApiEmbeddingProvider
 * - 环境变量自动探测(2026-09-05 真实化):IHUI_EMBEDDING_* 或
 *   DASHSCOPE_API_KEY/SILICONCLOUD_API_KEY/IHUI_AI_SERVICE_URL → 真实 provider
 * - 否则 → MockEmbeddingProvider(兜底,零配置)
 *
 * 注意:同步 hybridSearchSync 忽略 provider(纯 FTS);/memory search 走 executeMemorySearchAsync,
 * 由 async hybridSearch 真正消费本函数返回的 provider(合并向量通道)。
 */
export function resolveEmbeddingProvider(): EmbeddingProvider | undefined {
  const settings = loadSettings() as Settings & {
    embeddingApiBase?: string;
    embeddingApiKey?: string;
    embeddingEnabled?: boolean;
  };
  if (settings.embeddingEnabled === false) return undefined;
  if (settings.embeddingApiBase && settings.embeddingApiKey) {
    // 2026-11-26 记忆生产化:真实 provider 一律套持久缓存 —— 同一 chunk 只 embed 一次,
    // 进程重启后命中磁盘向量,不再每次 /memory search 全量重算。
    return withEmbeddingCache(new ApiEmbeddingProvider({
      apiBase: settings.embeddingApiBase,
      apiKey: settings.embeddingApiKey,
    }));
  }
  const detected = detectEmbeddingProvider();
  if (detected) return withEmbeddingCache(detected);
  return new MockEmbeddingProvider();
}

interface MemorySearchResult {
  text: string;
  category: string;
  source: 'global' | 'project';
  score: number;
  matchedBy: string;
}

/**
 * hybrid 搜索结果 → 命令层结果(纯映射,同步/异步路径共用)。
 * 空结果降级到 substring 兜底,保持原行为。
 */
function toMemorySearchResults(
  entries: MemoryEntry[],
  query: string,
  searchResults: readonly SearchResult[],
): MemorySearchResult[] {
  if (searchResults.length === 0) {
    // hybrid search 返回空 → fallback 到 substring
    return searchMemory(entries, query).map((e) => ({
      text: e.text,
      category: e.category,
      source: e.source,
      score: 0,
      matchedBy: 'substring-fallback',
    }));
  }
  return searchResults.map((r) => ({
    text: r.chunk.text,
    category: r.chunk.ancestors?.[0] ?? 'general',
    source: r.chunk.source === 'global' ? 'global' : 'project',
    score: r.score,
    matchedBy: r.matchedBy,
  }));
}

/**
 * 执行 memory 搜索(核心逻辑,从 REPL handler 提取以便测试)。
 * 优先用 hybridSearchSync(BM25 + 时间衰减 + MMR),失败或返回空则降级到 substring。
 * 注意:同步路径不消费 provider(仅关键词通道),命令层请用 executeMemorySearchAsync。
 */
export function executeMemorySearch(
  entries: MemoryEntry[],
  query: string,
  provider?: EmbeddingProvider,
): MemorySearchResult[] {
  if (entries.length === 0) return [];

  try {
    const chunks = entries.map((e) =>
      memoryEntryToChunk(e, e.source === 'global' ? 'global' : 'workspace'),
    );
    const searchResults = hybridSearchSync({
      query,
      chunks,
      provider,
      maxResults: 10,
    });
    return toMemorySearchResults(entries, query, searchResults);
  } catch {
    // hybridSearchSync 抛错 → fallback 到 substring
    return toMemorySearchResults(entries, query, []);
  }
}

/**
 * 向量感知版 memory 搜索(/memory search 实际调用)。
 * 走 async hybridSearch:provider 存在时合并向量通道(沿用 hybrid-search 既有融合口径),
 * 无 provider(纯关键词)或仅 Mock provider 时与 executeMemorySearch 结果一致。
 */
export async function executeMemorySearchAsync(
  entries: MemoryEntry[],
  query: string,
  provider?: EmbeddingProvider,
): Promise<MemorySearchResult[]> {
  if (entries.length === 0) return [];

  // Mock 仅用于测试(sha256 哈希不是语义向量,余弦≈0 会让所有条目都算"向量命中"),
  // 视为无向量能力 → 保持原关键词行为;真实 provider 才启用向量通道。
  const vectorProvider =
    provider instanceof MockEmbeddingProvider ? undefined : provider;

  const chunks = entries.map((e) =>
    memoryEntryToChunk(e, e.source === 'global' ? 'global' : 'workspace'),
  );
  try {
    const searchResults = await hybridSearch({
      query,
      chunks,
      provider: vectorProvider,
      maxResults: 10,
    });
    return toMemorySearchResults(entries, query, searchResults);
  } catch {
    // embedding 调用失败 → 退回纯关键词路径,不因向量通道失败拖垮检索
    return executeMemorySearch(entries, query);
  }
}

// === P2-2 REPL Abort + Drain 增强:可测试的工厂函数 ===

/**
 * P2-2 创建 REPL SIGINT handler(可测试,不依赖真实 process 信号)。
 *
 * 行为契约:
 * - 两次 SIGINT 间隔 < 1s → 调 onForceExit(由调用方实现 process.exit(130))
 * - agent 未运行(agentRunning=false)→ 维持 Node 默认行为(不调 abort,Node 自动打印 ^C)
 * - agent 运行中(agentRunning=true)→ 调 abortController.abort() + onAbort 回调
 *
 * 导出供单元测试:测试可注入 now() 假时钟 + mock 回调,无需真实 process 信号。
 *
 * @param state REPL 状态(读 agentRunning/abortController,写 aborted)
 * @param opts.onForceExit 强杀回调(REPL 注入 () => process.exit(130))
 * @param opts.onAbort 中止成功回调(REPL 注入打印中文提示)
 * @param opts.now 时间戳获取(测试用假时钟)
 */
export function createReplSigintHandler(
  state: {
    agentRunning: boolean;
    aborted: boolean;
    abortController: AbortController | null;
  },
  opts: {
    onForceExit?: () => void;
    onAbort?: () => void;
    now?: () => number;
  } = {},
): () => void {
  let lastSigintTime = 0;
  return () => {
    const now = (opts.now ?? Date.now)();
    // 双击 SIGINT 间隔 < 1s → 强杀退出(标准 SIGINT 退出码 130)
    if (now - lastSigintTime < 1000) {
      opts.onForceExit?.();
      return;
    }
    lastSigintTime = now;
    // agent 未运行:维持 Node 默认行为(不调 abort,Node 自动打印 ^C,等下一次输入或第二次 SIGINT 退出)
    if (!state.agentRunning) {
      return;
    }
    // agent 运行中:触发 abort + 提示
    if (state.abortController && !state.abortController.signal.aborted) {
      state.abortController.abort();
      state.aborted = true;
      opts.onAbort?.();
    }
  };
}

/**
 * P2-2 创建 drainInterjections 回调:从 InterjectionBuffer 弹出所有 pending,
 * 包装为 InterjectionBlock[] 供 runToolLoop 在循环内注入。
 *
 * 不修改 InterjectionBuffer(没有 popAll),用 while + pop 循环模拟。
 *
 * 导出供单元测试:验证 drain 真正消费 buffer(不再返回 [])。
 */
export function createDrainInterjections(
  buffer: InterjectionBuffer,
): () => InterjectionBlock[] {
  return () => {
    const blocks: InterjectionBlock[] = [];
    while (buffer.hasPending()) {
      const ij = buffer.pop();
      if (ij) {
        blocks.push({ type: 'text', text: ij.content });
      }
    }
    return blocks;
  };
}

/**
 * P2-2 消费所有 pending interjection(无论优先级),递归调用 sendFn 触发新轮次。
 *
 * 改进点(对比原逻辑只消费 high/critical):
 * - normal/low 也加入递归消费,避免用户输入堆积在 buffer 等待下次 sendToAgent
 * - aborted 时停止消费(避免中止后继续触发新轮次)
 * - depth 限制防止无限递归(用户连续 push 的极端场景)
 *
 * 导出供单元测试:测试可注入 mock sendFn 验证递归调用次数 + 优先级覆盖。
 *
 * @param state REPL 状态(读 aborted + interjectionBuffer)
 * @param sendFn 递归发送函数(即 sendToAgent 自身)
 * @param depth 当前递归深度
 * @param maxDepth 最大深度(默认 5)
 * @param onConsume 每条 interjection 被消费时的日志回调(REPL 注入 chalk.dim 打印)
 */
export async function consumePendingInterjections(
  state: ReplState,
  sendFn: (prompt: string, state: ReplState, depth: number) => Promise<void>,
  depth: number,
  maxDepth = 5,
  onConsume?: (priority: string, content: string) => void,
): Promise<void> {
  if (depth >= maxDepth) return;
  if (state.aborted) return;
  while (true) {
    if (state.aborted) break;
    const next = state.interjectionBuffer.peek();
    if (!next) break;
    state.interjectionBuffer.pop();
    onConsume?.(next.priority, next.content);
    await sendFn(next.content, state, depth + 1);
  }
}

export async function startREPL(opts: ReplOptions): Promise<void> {
  const hooksConfig = loadHooks();
  const settings = loadSettings();
  // 2026-12-03:启动时用 `-m` 指定的模型也要落到正确通道。统一目录是第一判据;
  // 拉不到/未命中时保持 undefined(= 平台腿旧行为),不凭 id 前缀臆断。
  if (!opts.modelChannel) {
    const catalog = await loadAvailableModels();
    const hit = catalog.find((m) => m.id === opts.modelId);
    if (hit?.channel) opts.modelChannel = hit.channel;
    else {
      // 启动阶段目录不可达/未命中:保留旧行为不阻塞 REPL,但必须明说按平台兜底,
      // 不能让号池模型静默走错腿。
      console.warn(
        `模型目录未返回 ${opts.modelId},无法判定平台/号池通道;本轮按平台通道启动。如为号池模型,请先 /models 刷新目录。`,
      );
    }
  }

  const resumedId = opts.sessionId;
  const resumedLegacy = resumedId
    ? (() => {
        try {
          return loadSession(resumedId);
        } catch {
          return null;
        }
      })()
    : null;
  const initialHistory = opts.history ?? resumedLegacy?.history ?? [];
  const candidateTree = opts.tree ?? resumedLegacy?.tree;
  const initialTree =
    candidateTree && sessionTreeMatchesHistory(candidateTree, initialHistory) ? candidateTree : undefined;
  if (resumedLegacy) {
    resumedLegacy.history = initialHistory;
    if (initialTree) resumedLegacy.tree = initialTree;
    else delete resumedLegacy.tree;
  }
  const state: ReplState = {
    opts,
    statusLine: createTaskStatusLine(),
    history: initialHistory,
    session: resumedId ? resumedLegacy : createSession(opts.workspacePath, opts.modelId, opts.modelChannel),
    ...(initialTree ? { tree: initialTree } : {}),
    checkpoints: null,
    agentReady: false,
    systemPrompt: null,
    ctx: null,
    skills: [],
    memory: [],
    rewindStack: [],
    interjectionBuffer: new InterjectionBuffer(),
    agentRunning: false,
    // P2-2 REPL Abort:初始化中止状态
    aborted: false,
    abortController: null,
    // W10 工具调用记录(/tool 回看)
    toolLog: [],
    toolResultMetadata: {},
    // P3-3 Prompt Queue:初始化提示词队列
    promptQueue: new PromptQueue(),
    // D38 默认 steer(维持现状:运行中输入进插话缓冲);/queue mode 可切 queue
    followUpMode: 'steer',
    queueInterruptOnce: false,
    ...(opts.reasoningEffort ? { reasoningEffort: opts.reasoningEffort } : {}),
  };
  // 钩子唤醒腿接线(2026-10-31 第二笔):async 钩子 exit 2 的回灌唤醒走**本会话**这份提示队列。
  // 未接线时 hooks 层只落 stderr 审计行 + droppedNoQueue 计数(不静默丢);接线后一次 exit2
  // 恰好入队一次(claim 语义在 hooks 层,宿主不复制判定)。
  setHookRewakeQueue(state.promptQueue);
  // Sessions 模块集成:若 opts.sessionId 提供且 history 为空,尝试从新 sessions 模块加载
  // (兼容老 session.ts 模块:若老模块已加载 history,新模块不覆盖)
  if (opts.sessionId && state.history.length === 0) {
    const loaded = loadSessionState(opts.sessionId);
    if (loaded?.messages && Array.isArray(loaded.messages) && loaded.messages.length > 0) {
      // 2026-09-14:ChatMessage 改为 @ihui/types 完整版(id 必填 / role 不含 'tool'),
      // SessionMessage.role 含 'tool' → 断言保留既有恢复行为(repairMessages 入 LLM 前清理)。
      state.history = loaded.messages.map((m) => ({
        id: randomUUID(),
        role: m.role as ChatMessage['role'],
        content: m.content,
      }));
      const rawTree = (loaded as { tree?: unknown }).tree;
      if (sessionTreeMatchesHistory(rawTree, state.history)) {
        state.tree = rawTree;
        if (state.session) state.session.tree = rawTree;
      }
      if (state.session) state.session.history = state.history;
      console.info(chalk.dim(`  📂 已从 sessions 模块恢复 ${loaded.messages.length} 条消息`));
    } else if (opts.sessionId) {
      console.info(chalk.yellow(`  session not found: ${opts.sessionId},启动新会话`));
    }
  }
  if (state.session) {
    state.checkpoints = new CheckpointManager({
      sessionId: state.session.id,
      workspacePath: opts.workspacePath,
    });
  }

  const sessionHookCtx = {
    workspacePath: opts.workspacePath,
    sessionId: state.session?.id ?? opts.sessionId,
  };

  // IHUI AI 品牌 banner — ansi_shadow 字母 art,外框 + 系统信息行,与 web icon 同源品牌色
  const version = readCliPackage(import.meta.url)?.version ?? '1.0.0';
  const bannerLines = [
    '██╗██╗  ██╗██╗   ██╗██╗     █████╗ ██╗',
    '██║██║  ██║██║   ██║██║    ██╔══██╗██║',
    '██║███████║██║   ██║██║    ███████║██║',
    '██║██╔══██║██║   ██║██║    ██╔══██║██║',
    '██║██║  ██║╚██████╔╝██║    ██║  ██║██║',
    '╚═╝╚═╝  ╚═╝ ╚═════╝ ╚═╝    ╚═╝  ╚═╝╚═╝',
  ];
  const bannerWidth = bannerLines[0]!.length;
  const horizontalLine = '─'.repeat(bannerWidth + 4);
  console.info('');
  console.info(chalk.cyan(`┌${horizontalLine}┐`));
  // 渐变 banner:truecolor 终端下 cyan → magenta 渐变,否则单色 cyan
  const gradientBanner = renderBannerGradient(bannerLines);
  for (const line of gradientBanner) {
    console.info(chalk.cyan(`│  `) + line + chalk.cyan(`  │`));
  }
  console.info(chalk.cyan(`└${horizontalLine}┘`));
  const workspaceName = path.basename(opts.workspacePath);
  const sysInfo = `  v${version}  ·  模型 ${chalk.cyan(opts.modelId)}  ·  ${workspaceName}`;
  const hintLine = `  ${opts.workspacePath}`;
  console.info(chalk.dim(sysInfo));
  console.info(chalk.dim(hintLine));

  // P0 CLI 友好度优化(2026-07-31):能力摘要 + 模型/配置切换提示 + 快速入门 + todo 进度条 + statusline
  // 遵循统一工程规范
  const capParts: string[] = [];
  capParts.push(opts.enableMcp ? chalk.green('MCP ✓') : chalk.dim('MCP ✗'));
  capParts.push(opts.allowDangerous ? chalk.red('危险工具 ⚠') : chalk.dim('危险工具 需确认'));
  const permColor = opts.permissionMode === 'bypassPermissions'
    ? chalk.red
    : opts.permissionMode === 'acceptEdits'
      ? chalk.yellow
      : chalk.green;
  capParts.push(`权限 ${permColor(opts.permissionMode ?? 'default')}`);
  capParts.push(`循环 ${opts.maxIterations}`);
  console.info(`  ${chalk.dim('能力:')} ${capParts.join(chalk.dim('  ·  '))}`);

  // G-153:权限档的后果说明(只报档名 = 让用户盲选);未知档不打印
  const permNote = permissionModeNote(opts.permissionMode ?? 'default');
  if (permNote) {
    const paint =
      opts.permissionMode === 'bypassPermissions'
        ? chalk.red
        : opts.permissionMode === 'acceptEdits'
          ? chalk.yellow
          : chalk.dim;
    console.info(`  ${chalk.dim('权限说明:')} ${paint(permNote)}`);
  }

  // 模型切换 + 配置入口提示(用户反馈"不知道在哪里切换模型配置模型 不明显")
  console.info(`  ${chalk.dim('切换:')} ${chalk.cyan('/model')} 切模型  ${chalk.cyan('/config')} 改配置  ${chalk.cyan('/models')} 看列表`);

  // 任务进度条(紧凑一行,无任务不显示)
  const progressLine = renderTasksProgress(opts.workspacePath);
  if (progressLine) {
    console.info(`  ${progressLine}`);
  }

  // 快速入门提示
  console.info(`  ${chalk.dim('入门:')} ${chalk.cyan('/quickstart')} 看 5 个示例  ${chalk.cyan('/status')} 看状态面板  ${chalk.cyan('/help')} 看全部命令`);

  // 底部 statusline 常驻快捷键提示
  console.info(chalk.dim(`  ${'─'.repeat(Math.min(bannerWidth + 4, 60))}`));
  console.info(chalk.dim('  快捷键: /help · /model · /tasks · /config · /status · /quickstart · Tab 补全 · /exit'));
  console.info('');

  // P2-2 公告系统:启用时异步拉取最新公告 + 显示未读横幅(失败静默,不阻塞 REPL;offline 模式跳过)
  if (settings.announcements?.enabled === true && settings.offline !== true) {
    void (async () => {
      try {
        const apiUrl = settings.announcements?.apiUrl ?? opts.apiUrl;
        const list = await getAnnouncements({ apiUrl, cacheTtlMs: settings.announcements?.cacheTtlMs });
        if (list.length === 0) return;
        const seen = loadSeenIds(getDefaultSeenPath());
        const banner = formatStartupBanner(list, seen);
        if (banner) {
          console.info(chalk.yellow(banner));
          console.info('');
        }
      } catch {
        // 公告拉取失败不影响 REPL 启动
      }
    })();
  }

  // 多段式 prompt:[workspace] model ❯ 颜色分层,workspace dim/模型 cyan/箭头 green
  // P0 CLI 友好度优化(2026-07-31):集成 Tab 补全 completer
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: buildReplPrompt(opts.modelId, opts.workspacePath),
    completer: (line: string) => slashCompleter(line),
  });

  /**
   * 待回答的 AI 提问(2026-11-13 立)。
   *
   * CLI 是单线程交互:流式输出与 stdin 同时活着。这里用"有值 = 正在等答案"做状态位,
   * 让 `rl.on('line')` 把输入路由到答复而不是插话缓冲区(见那里的分支注释)。
   */

  /**
   * 提交提问答复。判据来自共享层 `interpretQuestionResponse`(端内不复制三档归宿):
   *  - blocking:服务端认下 ⇒ 卡片关掉,流自动续跑(不能再起一轮)
   *  - legacy(404/旧服务端):回退旧链路 —— CLI 的做法是提示用户重述,不擅自发消息,
   *    因为 CLI 一轮的上下文由 runToolLoop 持有,凭空 sendToAgent 会开新回合。
   *  - failed:如实打一行,卡片保留让用户重打。
   */
  const resolveQuestion = async (
    q: PendingQuestionForCli,
    resp: { action: 'answer' | 'withdraw'; selectedOptionIds: string[]; customText?: string },
  ): Promise<void> => {
    const sid = state.session?.id ?? state.opts.sessionId
    if (!sid) {
      state.statusLine.noteLine(t('cli.questionNoSession'))
      return
    }
    // 传输走包内封装(取 stream 基址 + token + 读 body),判据走共享层三档归宿。
    // 端内不拼 URL、不写认证头、不判 status —— 三件事各自都已有一份真相源。
    const r = await postQuestionAnswerResponse(sid, {
      questionId: q.questionId,
      action: resp.action,
      selectedOptionIds: resp.selectedOptionIds,
      ...(resp.customText ? { customText: resp.customText } : {}),
    })
    if (r.networkError !== undefined) {
      state.statusLine.noteLine(t('cli.questionFailed'))
      return
    }
    const outcome = interpretQuestionResponse(r.httpStatus, r.data)
    if (outcome.kind === 'failed') state.statusLine.noteLine(t('cli.questionFailed'))
    else if (outcome.kind === 'legacy') state.statusLine.noteLine(t('cli.questionLegacy'))
    // blocking:服务端认下,流会自己续跑 —— 不再起新一轮,也不额外打行
  }

  const startResult = await runSessionStartHooks(hooksConfig, sessionHookCtx);
  if (!startResult.proceed) {
    console.error(chalk.red(`\n❌ 会话启动被钩子阻断: ${startResult.reason ?? '未知'}`));
    process.exit(1);
  }

  // P2-2 REPL Abort:注册 SIGINT handler
  // - agent 未运行:维持 Node 默认行为(打印 ^C,等下一次输入或第二次 SIGINT 退出)
  // - agent 运行中:abort + 中文提示,不杀进程
  // - 两次 SIGINT 间隔 < 1s:强杀退出(标准 SIGINT 退出码 130)
  const sigintHandler = createReplSigintHandler(state, {
    onForceExit: () => {
      console.info(chalk.red('\n⚠ 强制退出'));
      process.exit(130);
    },
    onAbort: () => {
      console.info(chalk.yellow('\n[正在取消当前任务,请稍候...]'));
    },
  });
  process.on('SIGINT', sigintHandler);

  rl.prompt();

  rl.on('line', async (line: string) => {
    const input = line.trim();
    if (!input) {
      rl.prompt();
      return;
    }
    // 2026-11-13(提问卡):AI 主动提问时,输入的**不是**插话而是答案。
    // 必须排在 interjection 分支之前 —— 否则用户在提问卡等着的时候打字,
    // 会被当成"插话"塞进 buffer,而那条流仍在等 question-response,永远等不到。
    if (pendingQuestionRef.current) {
      const q = pendingQuestionRef.current
      pendingQuestionRef.current = null
      const answer = input.trim()
      if (answer) {
        state.statusLine.noteLine(t('cli.questionAnswered', { answer }))
        void resolveQuestion(q, { action: 'answer', selectedOptionIds: [], customText: answer })
      } else {
        // 空行 = 关闭该提问(等价于撤回),与服务端 withdrawn 语义一致
        void resolveQuestion(q, { action: 'withdraw', selectedOptionIds: [] })
      }
      rl.prompt()
      return
    }
    // P0-2 Interject:agent 运行中,非斜杠输入进入 buffer(不取消当前回合)
    // 斜杠命令仍立即执行(如 /exit /clear 等紧急命令不能等 agent 完成)
    // P0-4 扩展:输入包装为 text block(支持 image block 的统一数据结构)
    // WP13：`!` / `!!` 终端快捷命令（在 agentRunning 分支前分流，运行中由 handleShellShortcut 明确拒绝）
    if (input.startsWith('!')) {
      await handleShellShortcut(input, state);
      rl.prompt();
      return;
    }
    if (state.agentRunning && !input.startsWith('/')) {
      // D38 setMode:queue 模式下运行中输入排队优先(判据/模式集来自共享层 FOLLOW_UP_MODES)
      if (state.followUpMode === 'queue') {
        const qItem = state.promptQueue.enqueue(input);
        console.info(
          chalk.dim(`  ↳ ${t('cli.queue.enqueued', { id: qItem.id, n: state.promptQueue.size() })}`),
        );
        rl.prompt();
        return;
      }
      state.interjectionBuffer.push(input);
      console.info(chalk.dim(`  ↳ 已追加到 interjection buffer(当前 ${state.interjectionBuffer.size()} 条),agent 下一轮处理`));
      rl.prompt();
      return;
    }
    if (input.startsWith('/')) {
      await handleSlashCommand(input, state, rl);
      rl.prompt();
      return;
    }
    await sendToAgent(input, state);
    rl.prompt();
  });

  rl.on('close', () => {
    // P2-2 REPL Abort:清理 SIGINT handler,避免内存泄漏
    process.off('SIGINT', sigintHandler);
    // 清理后台任务和 loop 定时器,避免僵尸进程
    clearAllLoops();
    clearAllTasks();
    runSessionEndHooks(hooksConfig, sessionHookCtx);
    // Sessions 模块集成:退出时持久化当前会话状态(静默保存,失败不影响退出)
    try {
      const saved = persistSessionStateSnapshot(state);
      if (saved) {
        console.info(chalk.dim(`  · session ${saved.stateId.slice(0, 8)} · ${saved.msgCount} 条消息`));
      }
    } catch {
      // 静默失败:session 保存失败不影响退出
    }
    // 退出 banner:分隔条 + 品牌 + 消息计数,告别单行 emoji
    const sepW = 40;
    console.info('');
    console.info(chalk.cyan('─'.repeat(sepW)));
    console.info(chalk.cyan('  IHUI AI · 会话已保存'));
    console.info(chalk.dim('─'.repeat(sepW)));
    console.info(chalk.dim('  再见 👋\n'));
    process.exit(0);
  });
}

/**
 * 后台任务台账的呈现点 —— **只报不恢复**。
 *
 * 为什么所有判断都不在这里:`classifyLedgerRecord()` 是"是不是 detached-unknown"的唯一实现,
 * 呈现层再算一次就是第二份真相(本仓最高频的失效型就是两份判据漂移)。
 * 这里只做一件事:把已经判好的东西逐条念出来,并且**绝不**把它念成"完成"。
 */
function printBackgroundLedger(liveIds: readonly string[]): void {
  const ledger = summarizeLedger({ liveIds });
  const c = ledger.counts;
  console.info(chalk.cyan(`\n╭─ background ledger · ${ledger.total} record(s) @ ${ledger.path}`));
  console.info(
    chalk.dim(
      `│  settled: succeeded=${c.succeeded} failed=${c.failed} cancelled=${c.cancelled} ended-unknown=${c['ended-unknown']}`,
    ),
  );
  const unsettledCount =
    c['detached-unknown'] + c['outcome-unknown'] + c['owned-elsewhere'] + c['running-here'];
  if (unsettledCount > 0) {
    console.info(
      chalk.yellow(
        `│  NOT completed (${unsettledCount}): detached-unknown=${c['detached-unknown']} ` +
          `outcome-unknown=${c['outcome-unknown']} owned-elsewhere=${c['owned-elsewhere']} running-here=${c['running-here']}`,
      ),
    );
    for (const e of ledger.unsettled.slice(0, 10)) {
      const basis = e.basis ? chalk.dim(`  ${e.basis}`) : '';
      console.info(
        `│    ${chalk.bold(e.record.id)}  ${ledgerStateLabel(e.state)}  kind=${e.record.kind} ` +
          `${chalk.dim(`since=${e.record.startedAt} lastSeen=${e.record.lastSeenAt}`)}` +
          `${chalk.dim(` exit=${e.record.exitCode ?? '-'}`)}${basis}`,
      );
    }
    if (ledger.unsettled.length > 10) {
      console.info(chalk.dim(`│    …${ledger.unsettled.length - 10} more unsettled record(s)`));
    }
    console.info(
      chalk.dim('│  report-only ledger: nothing here gets re-run, re-labelled as a terminal state, or deleted'),
    );
  }
  if (ledger.malformedLines > 0) {
    console.info(chalk.yellow(`│  malformed ledger line(s) skipped: ${ledger.malformedLines}`));
  }
  if (ledger.oversize) {
    console.info(
      chalk.red(
        `│  LEDGER OVER LIMIT: ${ledger.oversize.lines} lines / ${ledger.oversize.bytes} B — ` +
          `AUTO-CLEAN REFUSED. Clean it by hand: /bg prune (or pruneLedger({ confirm: true }))`,
      ),
    );
  }
  console.info(chalk.cyan('╰─ /bg ledger re-reads it at any time'));
  console.info('');
  // 写不上账 / 规模闸 / 人工清理都只在这里喊一次 —— 静默降级等于伪造完整性(AGENTS §30)。
  for (const alert of drainLedgerAlerts()) console.info(chalk.red(`⚠ ${alert}`));
}

/**
 * 斜杠命令装载器(唯一分发口)。导出理由:装车证明必须从**分发路径**打进去,
 * 只测被调函数等于没证明"这条命令真会走到那一格"(AGENTS §0.9)。
 */
/**
 * CLI 侧的提问视图(2026-11-13 立)。
 *
 * 字段与 `@ihui/api-client` 的 onQuestion 载荷同形;端内只投影出**渲染需要**的那几个,
 * 不是重新定义契约(契约在共享 sse-parse 与 api-client)。
 */
interface PendingQuestionForCli {
  questionId: string;
  prompt: string;
  options: Array<{ id: string; label: string }>;
  allowCustom: boolean;
  allowMultiple: boolean;
}

/**
 * 模块级待答提问槽(2026-11-13)。
 *
 * 为什么必须在模块级:`onQuestion` 回调住在 `sendToAgent`(流消费侧),
 * 而输入的读取口在 `startRepl` 的 `rl.on('line')` —— 跨函数作用域。
 * 单 REPL 进程同时只有一条活跃流,所以一个模块级槽是正确抽象;
 * 若将来支持多会话并发,这里要改成按 sessionId 键的表。
 */
const pendingQuestionRef: { current: PendingQuestionForCli | null } = { current: null }

export async function handleSlashCommand(input: string, state: ReplState, rl: readline.Interface): Promise<void> {
  const [cmdRaw, ...args] = input.slice(1).split(/\s+/);
  const cmd = cmdRaw ?? '';
  switch (cmd) {
    case 'help':
      console.info(renderSlashHelp());
      break;

    case 'exit':
    case 'quit':
      rl.close();
      break;

    case 'clear':
      state.history = [];
      resetReplTree(state);
      if (state.session) {
        state.session.history = [];
        saveSession(state.session);
      }
      console.info(chalk.green('对话历史已清除'));
      break;

    case 'sessions': {
      // Sessions 模块集成:列出/恢复历史 session(从新 sessions 模块读取)
      const sub = args[0] ?? '';
      if (sub === 'resume') {
        const id = args[1] ?? '';
        if (!id) {
          console.info(chalk.yellow('用法: /sessions resume <id>'));
          break;
        }
        const loaded = loadSessionState(id) as (ReturnType<typeof loadSessionState> & { tree?: unknown; name?: unknown });
        if (!loaded || !loaded.messages || loaded.messages.length === 0) {
          console.info(chalk.yellow(`未找到 session: ${id}(/sessions 查看可用列表)`));
          break;
        }
        // 2026-09-14:ChatMessage 改为 @ihui/types 完整版(id 必填 / role 不含 'tool'),
      // SessionMessage.role 含 'tool' → 断言保留既有恢复行为(repairMessages 入 LLM 前清理)。
        const resumedTree = isSessionTree(loaded.tree) ? loaded.tree : null;
        const resumedPath = resumedTree ? pathOf(resumedTree, resumedTree.activeBranchId) : [];
        const treeMatchesMessages =
          resumedTree !== null && sessionTreeMatchesHistory(resumedTree, loaded.messages);
        state.history = treeMatchesMessages
          ? resumedPath.map((n) => ({
              id: n.id,
              role: n.role as ChatMessage['role'],
              content: n.content,
            }))
          : loaded.messages.map((m) => ({
              id: randomUUID(),
              role: m.role as ChatMessage['role'],
              content: m.content,
            }));
        if (state.session) {
          // 恢复后当前会话身份切到被恢复的 id：后续 /tree 切换与新消息写回同一份会话文件，
          // 不再落到启动时随机生成的新 id 上，避免恢复后的改动与旧会话脱节。
          state.session.id = id;
          state.session.history = state.history;
          if (typeof loaded.name === 'string' && loaded.name.trim().length > 0) {
            state.session.name = loaded.name;
          } else {
            delete state.session.name;
          }
          if (treeMatchesMessages && resumedTree) {
            state.tree = resumedTree;
            state.session.tree = resumedTree;
          } else {
            resetReplTree(state);
          }
          saveSession(state.session);
        } else if (treeMatchesMessages && resumedTree) {
          state.tree = resumedTree;
        }
        // G-632:会话装配出口(switch 到另一分支)⇒ 代数 +1,使在飞旧轮结果到期作废
        bumpBranchGeneration('sessions-resume');
        console.info(chalk.green(`✓ 已恢复 session ${id}(${loaded.messages.length} 条消息)`));
      } else {
        const list = listSessionStates();
        if (list.length === 0) {
          console.info(chalk.dim('暂无 sessions(退出 REPL 时自动保存)'));
        } else {
          const top = list.slice(0, 10);
          console.info(chalk.cyan(`\n╭─ 历史 sessions · ${list.length} 条(显示前 ${top.length})`));
          console.info(chalk.cyan('│'));
          for (const s of top) {
            const time = new Date(s.updatedAt).toLocaleString('zh-CN', { hour12: false });
            const loaded = loadSessionState(s.id) as (ReturnType<typeof loadSessionState> & { name?: unknown });
            const msgCount = loaded?.messages?.length ?? 0;
            const sessionName = typeof loaded?.name === 'string' && loaded.name.trim().length > 0 ? `「${loaded.name}」 ` : '';
            const statusIcon = s.status === 'completed' ? chalk.green('●') : chalk.yellow('●');
            console.info(`│  ${chalk.bold(s.id.slice(0, 8))}  ${sessionName}${statusIcon} ${chalk.dim(time)}  ${chalk.cyan(`${msgCount}条`)}`);
          }
          console.info(chalk.cyan('╰─ /sessions resume <id> 恢复指定 session'));
          console.info('');
        }
      }
      break;
    }

    case 'resume': {
      // WP14（Pi 顶层 `/resume` 对齐）：无参列历史会话，带 id 直接恢复（复用 /sessions 唯一实现）。
      if (args[0]) {
        await handleSlashCommand(`/sessions resume ${args[0]}`, state, rl);
      } else {
        await handleSlashCommand('/sessions', state, rl);
      }
      break;
    }

    case 'clone': {
      // 对等 Pi `/clone`：把当前激活分支历史与整棵会话树复制到新会话文件，不改当前会话。
      if (!state.session) {
        console.info(chalk.yellow(t('cli.clone.noSession')));
        break;
      }
      if (state.history.length === 0) {
        console.info(chalk.yellow(t('cli.clone.empty')));
        break;
      }
      const copied = createSession(state.opts.workspacePath, state.opts.modelId, state.opts.modelChannel);
      copied.history = state.history.map((m) => ({ ...m }));
      copied.tree = JSON.parse(JSON.stringify(ensureReplTree(state))) as SessionTree;
      saveSession(copied);
      console.info(chalk.green(t('cli.clone.done', { id: copied.id, count: copied.history.length })));
      break;
    }

    case 'copy': {
      // 对等 Pi `/copy`：复制最后一条 assistant 回复，复用既有跨平台剪贴板写入实现。
      const lastAssistant = [...state.history].reverse().find(
        (m) => m.role === 'assistant' && m.content.trim().length > 0,
      );
      if (!lastAssistant) {
        console.info(chalk.yellow(t('cli.copy.empty')));
        break;
      }
      const copied = writeClipboardWithOutcome(lastAssistant.content);
      if (!copied.ok) {
        console.info(chalk.yellow(t('cli.copy.failed')));
        break;
      }
      console.info(chalk.green(t('cli.copy.done', { chars: lastAssistant.content.length })));
      if (copied.truncated) {
        console.info(chalk.yellow(t('cli.copy.truncated', { dropped: copied.droppedChars })));
      }
      break;
    }

    case 'new': {
      // 对等 Pi `/new`：保存当前会话后切到一份全新的空会话，不结束 REPL。
      if (state.agentRunning) {
        console.info(chalk.yellow(t('cli.new.busy')));
        break;
      }
      if (state.history.length > 0) {
        if (state.session) {
          state.session.history = state.history.map((m) => ({ ...m }));
          state.session.tree = ensureReplTree(state);
          saveSession(state.session);
        }
        try {
          persistSessionStateSnapshot(state);
        } catch {
          // 状态快照失败不阻塞新会话；旧会话文件已经保存，可继续通过 /sessions 恢复。
        }
      }
      const fresh = createSession(state.opts.workspacePath, state.opts.modelId, state.opts.modelChannel);
      state.session = fresh;
      state.history = [];
      resetReplTree(state);
      state.rewindStack = [];
      state.toolLog = [];
      state.toolResultMetadata = {};
      state.queueInterruptOnce = false;
      bumpBranchGeneration('new');
      console.info(chalk.green(t('cli.new.done', { id: fresh.id })));
      break;
    }

    case 'name': {
      // 对等 Pi `/name`：给当前会话一个可读名称，/sessions 列表与恢复后都能看到。
      if (!state.session) {
        console.info(chalk.yellow(t('cli.name.noSession')));
        break;
      }
      const desired = args.join(' ').trim();
      if (!desired) {
        const current = state.session.name?.trim();
        console.info(current ? chalk.cyan(t('cli.name.show', { name: current })) : chalk.dim(t('cli.name.unnamed')));
        break;
      }
      if (desired.length > 80) {
        console.info(chalk.yellow(t('cli.name.tooLong', { max: 80 })));
        break;
      }
      state.session.name = desired;
      saveSession(state.session);
      console.info(chalk.green(t('cli.name.done', { name: desired })));
      break;
    }

    case 'export': {
      // 复用既有 ShareManager（会话快照 + 离线 HTML/Markdown/JSON + 防篡改 hash），
      // 不另写第二套渲染器。把当前 REPL 会话先同步落盘，再导出到工作区快照目录。
      const format = (args[0] ?? 'markdown').toLowerCase();
      if (format !== 'markdown' && format !== 'html' && format !== 'json') {
        console.info(chalk.yellow(t('cli.export.invalidFormat', { format, formats: 'markdown|html|json' })));
        break;
      }
      if (!state.session) {
        console.info(chalk.yellow(t('cliEntry.shareNoSession')));
        break;
      }
      state.session.history = state.history;
      if (state.tree) state.session.tree = state.tree;
      try {
        saveSession(state.session);
        const result = await new ShareManager(state.opts.workspacePath).share(state.session.id, { format });
        console.info(chalk.green(t('cli.export.done')));
        console.info(chalk.dim(t('cliEntry.shareShortUrl', { url: result.url })));
        console.info(chalk.dim(t('cliEntry.shareHash', { hash: result.hash })));
        console.info(chalk.dim(t('cliEntry.shareSize', { sizeBytes: result.sizeBytes })));
      } catch (err) {
        console.info(chalk.yellow(t('cli.export.failed', { error: errorMessage(err) })));
      }
      break;
    }

    case 'model':
      if (args[0]) {
        const models = await loadAvailableModels();
        const selected = models.find((m) => m.id === args[0]);
        if (!selected) {
          // 2026-12-03:目录没返回这个 id 时不能默认 platform —— 号池模型会被送错腿。
          // 宁可拒绝切换并要求先刷新目录,也不静默走平台。
          console.info(
            chalk.yellow(
              `模型目录未返回 ${args[0]},无法判定平台/号池通道;未切换。请用 /models 查看当前可用模型。`,
            ),
          )
          break;
        }
        const selectedChannel = channelOfModel(selected);
        if (!isToolCapableModel(selected)) {
          console.info(chalk.yellow(t('cli.modelSwitch.notCapable', { id: args[0] })));
          break;
        }
        state.opts.modelId = args[0];
        state.opts.modelChannel = selectedChannel;
        if (state.session) {
          state.session.modelId = args[0]!;
          state.session.modelChannel = selectedChannel;
          saveSession(state.session);
        }
        rl.setPrompt(buildReplPrompt(state.opts.modelId, state.opts.workspacePath));
        console.info(
          chalk.green(`模型已切换为: ${args[0]}`) +
            (selectedChannel === 'pool' ? chalk.dim('(号池通道)') : ''),
        );
      } else {
        await interactiveModelSelect(state);
        rl.setPrompt(buildReplPrompt(state.opts.modelId, state.opts.workspacePath));
      }
      break;

    case 'thinking': {
      // WP11（Pi `/thinking` 对齐）：查看或切换当前模型推理档位；下一条消息透传 streamChat。
      const raw = (args[0] ?? '').trim().toLowerCase();
      if (!raw) {
        console.info(
          chalk.cyan(
            `当前思考档位: ${state.reasoningEffort ?? '默认（跟随模型）'}\n` +
              '可选档位: minimal / low / medium / high / xhigh / max / ultra；输入 /thinking default 恢复默认',
          ),
        );
        break;
      }
      if (raw === 'default' || raw === 'auto') {
        delete state.reasoningEffort;
        console.info(chalk.green('✓ 思考档位已恢复默认（下一条消息生效）'));
        break;
      }
      const level = parseReasoningEffort(raw);
      if (!level) {
        console.info(chalk.yellow(`无效思考档位: ${raw}（可选: minimal / low / medium / high / xhigh / max / ultra）`));
        break;
      }
      state.reasoningEffort = level;
      console.info(chalk.green(`✓ 思考档位已设为 ${level}（下一条消息生效）`));
      break;
    }

    case 'models':
      // 2026-08-29:支持 `/models --all` 查看历史/专用模型(默认只看最新最强)
      await handleModelsList(state, args.includes('--all') || args.includes('-a'));
      break;

    case 'workspace':
      console.info(`工作区: ${state.opts.workspacePath}`);
      break;

    case 'tools': {
      const { listTools } = await import('../tools/index.js');
      const { BUILTIN_TOOLS } = await import('../tools/builtins.js');
      const tools = listTools().length > 0 ? listTools() : BUILTIN_TOOLS;
      console.info(chalk.cyan(`\n╭─ 可用工具 · ${tools.length} 项`));
      const nameWidth = Math.max(...tools.map((t) => t.name.length), 8);
      for (const t of tools) {
        const name = chalk.cyan(t.name.padEnd(nameWidth));
        console.info(`│  ${name}  ${chalk.dim(t.description)}`);
      }
      console.info(chalk.cyan('╰─ 工具权限:--tools / --disallowed-tools 控制'));
      console.info('');
      break;
    }

    case 'init':
      await handleInit(state);
      break;

    case 'mcp':
      handleMcpList();
      break;

    // P0 CLI 友好度优化(2026-07-31):4 个新命令 handler
    case 'config': {
      const rest = args.join(' ');
      console.info(handleConfigCommand(rest));
      break;
    }

    case 'tasks': {
      const rest = args.join(' ');
      console.info(handleTasksCommand(rest, state.opts.workspacePath));
      break;
    }

    case 'status': {
      const snap: StatusSnapshot = {
        modelId: state.opts.modelId,
        workspacePath: state.opts.workspacePath,
        permissionMode: state.opts.permissionMode ?? 'default',
        enableMcp: state.opts.enableMcp ?? false,
        planFirst: state.opts.planFirst ?? false,
        planApproved: state.planApproved,
        sessionId: state.session?.id ?? state.opts.sessionId,
        history: state.history,
        skills: state.skills,
        memory: state.memory,
        maxIterations: state.opts.maxIterations,
        allowDangerous: state.opts.allowDangerous ?? false,
      };
      console.info(renderStatusPanel(snap));
      break;
    }

    case 'session': {
      // WP15（Pi `/session` 对齐）：薄聚合当前会话关键信息；详细诊断仍走 /status 与 /context。
      const msgCount = state.history.length;
      const tokens =
        msgCount > 0
          ? estimateMessagesTokens(
              state.history.map((m) => ({ role: m.role as 'system' | 'user' | 'assistant', content: m.content })),
            )
          : 0;
      const capacity = getModelContextCapacity(state.opts.modelId);
      const sessionName = state.session?.name?.trim() || '未命名';
      console.info(chalk.cyan('╭─ 当前会话'));
      console.info(`│ 名称: ${sessionName}`);
      console.info(`│ ID: ${state.session?.id ?? state.opts.sessionId ?? '未分配'}`);
      console.info(`│ 工作区: ${state.opts.workspacePath}`);
      console.info(`│ 模型: ${state.opts.modelId}${state.opts.modelChannel === 'pool' ? '（号池通道）' : ''}`);
      console.info(`│ 消息数: ${msgCount}`);
      console.info(`│ 上下文: ${tokens} / ${capacity} tokens`);
      console.info(`│ 思考档位: ${state.reasoningEffort ?? '默认（跟随模型）'}`);
      console.info(chalk.cyan('╰─ /context 查看上下文明细 · /status 查看完整状态'));
      break;
    }

    case 'reload': {
      // WP14（Pi `/reload` 对齐）：使下一次发送自动重建 agent 上下文（AGENTS.md/skills/memory/plugins）。
      // 自定义命令每次调用实时读取；hooks 与启动期配置仍在启动时加载，此处明确说明边界。
      state.agentReady = false;
      state.ctx = null;
      state.systemPrompt = null;
      console.info(
        chalk.green('✓ 已标记重新加载：下一条消息将重新读取 AGENTS.md、skills、memory 与 plugins（自定义命令本已实时读取）'),
      );
      break;
    }

    case 'quickstart': {
      const rest = args.join(' ');
      console.info(handleQuickstartCommand(rest));
      break;
    }

    case 'skills': {
      // W4 装车票(2026-11-05):清单走 `readSkillCatalog` 那一格(首屏读缓存 + 命中/失效出声)。
      // 判据不在本文件复算(§0.6);`state.skills` 仍是 `/skill <name>` 取正文的来源(缓存不含正文)。
      showSkillsCatalog({ cwd: state.opts.workspacePath });
      break;
    }

    case 'skill': {
      const name = args[0];
      if (!name) {
        console.info(chalk.yellow('用法: /skill <name>'));
        break;
      }
      const skill = findSkill(state.skills, name);
      if (!skill) {
        console.info(chalk.yellow(`未找到 skill: ${name}(/skills 查看可用列表)`));
        break;
      }
      const listing = admitSkillListing(skill.frontmatter?.listing);
      if (listing.disposition !== 'listed') {
        console.info(chalk.yellow(`skill ${skill.name} is not listed (${listing.reason}). Body was not shown.`));
        break;
      }
      const invocation = decideSkillInvocation('user', skill.frontmatter?.userInvocable);
      if (invocation.disposition !== 'allow') {
        console.info(chalk.yellow(`skill ${skill.name} is not open on /skill (${invocation.reason}). Body was not shown.`));
        break;
      }
      console.info(chalk.cyan(`\n╭─ ${chalk.bold(skill.name)}`));
      console.info(chalk.cyan('│'));
      console.info(`│  ${chalk.dim('来源:')} ${chalk.magenta(skill.source)}`);
      console.info(`│  ${chalk.dim('描述:')} ${skill.description}`);
      console.info(chalk.cyan('│'));
      console.info(chalk.cyan('├─ 内容 ' + '─'.repeat(40)));
      console.info(skill.body);
      console.info(chalk.cyan('╰─'));
      console.info('');
      break;
    }

    case 'memory': {
      const sub = args[0] ?? 'show';
      const store = getMemoryStore(state.opts.workspacePath);
      if (sub === 'on') {
        setMemoryEnabled(true);
        console.info(chalk.green('✓ memory 已启用'));
      } else if (sub === 'off') {
        setMemoryEnabled(false);
        console.info(chalk.yellow('✓ memory 已关闭'));
      } else if (sub === 'show') {
        let entries: ReturnType<typeof loadMemory>;
        try {
          entries = loadMemory(state.opts.workspacePath);
        } catch (err) {
          console.info(chalk.yellow(err instanceof Error ? err.message : 'memory 读不到,不能把它说成没有条目'));
          break;
        }
        if (entries.length === 0) {
          console.info(chalk.dim('暂无 memory 条目(/memory add <text> 添加)'));
        } else {
          const globalCount = entries.filter((e) => e.source === 'global').length;
          const projCount = entries.length - globalCount;
          console.info(chalk.cyan(`\n╭─ memory · ${entries.length} 条(全局 ${globalCount} · 项目 ${projCount})`));
          for (const e of entries) {
            const tag = e.source === 'global' ? chalk.magenta('🌐') : chalk.cyan('📁');
            const cat = chalk.dim(`[${e.category}]`);
            console.info(`│  ${tag} ${cat} ${e.text}`);
          }
          console.info(chalk.cyan('╰─ /memory search <关键词> 检索'));
          console.info('');
        }
      } else if (sub === 'add') {
        const text = args.slice(1).join(' ');
        if (!text) {
          console.info(chalk.yellow('用法: /memory add <text> [--global] [--category <名称>]'));
          break;
        }
        const isGlobal = args.includes('--global');
        const catIdx = args.indexOf('--category');
        const category = catIdx >= 0 ? args[catIdx + 1] ?? '通用' : '通用';
        const target = isGlobal ? store.globalPath : store.projectPath;
        const written = addMemoryEntry(target, text, category, {
          sessionId: state.session?.id ?? state.opts.sessionId,
          at: new Date().toISOString(),
        });
        if (!written || written.disposition !== 'rotate') {
          console.info(chalk.yellow(`memory was not written (${written?.reason ?? 'session-invalid'}).`));
          break;
        }
        console.info(chalk.green(`✓ 已添加 memory(${isGlobal ? '全局' : '项目'}): ${text}`));
        // 重新加载到 state
        state.memory = loadMemory(state.opts.workspacePath);
      } else if (sub === 'clear') {
        const isGlobal = args.includes('--global');
        const target = isGlobal ? store.globalPath : store.projectPath;
        const cleared = clearMemory(target, {
          sessionId: state.session?.id ?? state.opts.sessionId,
          at: new Date().toISOString(),
        });
        if (cleared && cleared.disposition !== 'rotate') {
          console.info(chalk.yellow(`memory was not cleared (${cleared.reason}).`));
          break;
        }
        console.info(chalk.green(`✓ 已清空 ${isGlobal ? '全局' : '项目'} memory`));
        state.memory = loadMemory(state.opts.workspacePath);
      } else if (sub === 'search') {
        const query = args.slice(1).join(' ').trim();
        if (!query) {
          console.info(chalk.yellow('用法: /memory search <关键词>'));
          break;
        }
        let entries: ReturnType<typeof loadMemory>;
        try {
          entries = loadMemory(state.opts.workspacePath);
        } catch (err) {
          console.info(chalk.yellow(err instanceof Error ? err.message : 'memory 读不到,不能把它说成没有条目'));
          break;
        }
        if (entries.length === 0) {
          console.info(chalk.dim('  memory 为空,先用 /memory add <text> 添加'));
          break;
        }
        const provider = resolveEmbeddingProvider();
        // F-089:走异步 hybridSearch,真正消费 provider 合并向量通道(无 provider 时等价纯关键词)
        const results = await executeMemorySearchAsync(entries, query, provider);
        if (results.length === 0) {
          console.info(chalk.dim(`  未找到匹配 "${query}" 的 memory`));
        } else {
          console.info(chalk.cyan(`\n╭─ memory 检索 · ${results.length} 条匹配 "${query}"`));
          for (const r of results) {
            const tag = r.source === 'global' ? chalk.magenta('🌐') : chalk.cyan('📁');
            const cat = chalk.dim(`[${r.category}]`);
            const scoreStr = r.matchedBy === 'substring-fallback'
              ? chalk.dim(' (substring)')
              : chalk.yellow(` (score ${r.score.toFixed(3)}, ${r.matchedBy})`);
            console.info(`│  ${tag} ${cat} ${r.text}${scoreStr}`);
          }
          console.info(chalk.cyan('╰─'));
          console.info('');
        }
      } else {
        console.info(chalk.yellow('用法: /memory [on|off|show|add <text>|clear|search <关键词>]'));
      }
      break;
    }

    case 'todo': {
      // P0-9 TodoWrite 工具配套 slash 命令:显示/清除 todo 清单
      const sub = args[0] ?? 'show';
      if (sub === 'clear') {
        const cleared = clearTodoFile(state.opts.workspacePath);
        if (cleared === 'cleared') console.info(chalk.green('✓ todo 清单已清空'));
        else if (cleared === 'absent') console.info(chalk.dim('当前无 todo 清单文件'));
        else console.info(chalk.yellow('任务清单读不到,不能把它说成已经清空'));
      } else if (sub === 'show') {
        const ctx = state.ctx ?? { workspacePath: state.opts.workspacePath };
        let todos: ReturnType<typeof readTodoList>;
        try {
          todos = readTodoList(ctx);
        } catch (error) {
          console.info(chalk.yellow(error instanceof Error ? error.message : '任务清单读不到,不能把它说成没有任务'));
          break;
        }
        if (todos.length === 0) {
          console.info(chalk.dim('暂无 todo(Agent 可通过 todo_write 工具创建)'));
        } else {
          // W10 渲染抽到 ui-tool-cards(与 todo_write 常驻刷新共用单一事实源)
          for (const line of renderTodoChecklist(todos)) console.info(line);
        }
      } else {
        console.info(chalk.yellow('用法: /todo [show|clear]'));
      }
      break;
    }

    case 'tool': {
      // W10 工具调用回看:显示最近第 N 次调用的完整参数与输出(diff 红绿着色)
      const n = args[0] ? parseInt(args[0], 10) : 1;
      if (!Number.isFinite(n) || n < 1) {
        console.info(chalk.yellow('用法: /tool [倒数第N次,默认1]'));
        break;
      }
      const rec = state.toolLog[state.toolLog.length - n];
      if (!rec) {
        console.info(chalk.dim('暂无工具调用记录(仅记录本次 REPL 会话)'));
        break;
      }
      console.info(chalk.cyan(`\n╭─ 工具调用 #${rec.index} · ${chalk.bold(rec.name)} · ${rec.success ? chalk.green('成功') : chalk.red('失败')} ${chalk.dim(`${rec.durationMs}ms`)}`));
      console.info(chalk.cyan(`│  ${chalk.dim('参数:')}`));
      for (const line of rec.argsJson.split('\n')) console.info(`│  ${line}`);
      console.info(chalk.cyan('│'));
      console.info(chalk.cyan(`│  ${chalk.dim('输出(')}${rec.output.split('\n').length}${chalk.dim(' 行):')}`));
      // 完整输出 + diff 红绿着色(整体判定 diff,逐行打印;仅超长兜底截断)
      for (const line of colorizeDiffText(rec.output).split('\n')) {
        console.info(`│  ${line.length > 500 ? `${line.slice(0, 500)}…` : line}`);
      }
      console.info(chalk.cyan('╰─'));
      console.info('');
      break;
    }

    case 'plugin': {
      // P1-4 Plugin Marketplace:委托 handlePluginMarketplaceCommand,受 settings.pluginMarketplace.enabled 控制
      const result = await handlePluginMarketplaceCommand(args);
      if (result.ok) {
        console.info(chalk.green(`✓ ${result.message}`));
      } else {
        console.info(chalk.yellow(result.message));
      }
      break;
    }

    case 'plan': {
      const sub = args[0] ?? 'show';
      if (sub === 'on') {
        state.opts.planFirst = true;
        state.planApproved = false;
        // 实例化 PlanMachine 直接进入 gathering 状态(写入被硬阻断)
        // 灵感来源:参考行业 Agent 框架的强制阻断式 Plan Mode(gathering 期间所有工具调用跳过)
        state.planMachine = new PlanMachine('gathering');
        console.info(chalk.green('✓ Plan Mode 已启用:LLM 必须先输出 plan 块再执行工具(PlanMachine: gathering,写入硬阻断)'));
      } else if (sub === 'off') {
        state.opts.planFirst = false;
        state.planApproved = false;
        // 销毁 PlanMachine(进入 initialized 终结态,无阻断)
        state.planMachine = undefined;
        console.info(chalk.green('✓ Plan Mode 已关闭'));
      } else if (sub === 'approve') {
        state.planApproved = true;
        // gathering → executing(写入允许)
        if (state.planMachine && state.planMachine.canTransition('gather_complete')) {
          state.planMachine.transition('gather_complete', { approved: true });
        }
        console.info(chalk.green('✓ Plan 已批准,后续工具调用将直接执行(PlanMachine: executing)'));
      } else if (sub === 'reject') {
        // 拒绝当前 plan:重置 planApproved,推入 user 消息要求 LLM 重新规划
        state.planApproved = false;
        // 重置 PlanMachine 回到 gathering(再次阻断写入)
        if (state.planMachine) {
          state.planMachine.reset();
          state.planMachine.transition('start');
        }
        const rejectMsg = '用户拒绝了上一个 plan,请重新规划任务步骤(输出 ```plan 代码块),再执行工具。';
        state.history.push({ id: randomUUID(), role: 'user', content: rejectMsg });
        if (state.session) {
          state.session.history = state.history;
          saveSession(state.session);
        }
        console.info(chalk.yellow('✓ Plan 已拒绝,已要求 LLM 重新规划(PlanMachine: gathering,写入硬阻断)'));
      } else if (sub === 'edit') {
        // 简化版 edit:提示用户用 /rewind 回退到 plan 之前重新规划
        console.info(chalk.cyan('\n编辑 Plan:'));
        console.info(chalk.dim('  Plan 块已记录在 history 中。要修改:'));
        console.info(chalk.dim('  1. /rewind 1   回退到 plan 之前的状态'));
        console.info(chalk.dim('  2. 重新发送你的任务消息'));
        console.info(chalk.dim('  3. LLM 会重新输出 plan 块'));
        console.info(chalk.dim('  或者直接 /plan reject 让 LLM 重新规划\n'));
      } else if (sub === 'show') {
        const planState = state.opts.planFirst
          ? (state.planApproved ? 'on (approved)' : 'on (pending)')
          : 'off';
        const machineState = state.planMachine ? state.planMachine.getCurrentState() : 'inactive';
        console.info(`Plan Mode: ${planState} (PlanMachine: ${machineState})`);
        // 尝试显示最近的 plan 块
        for (let i = state.history.length - 1; i >= 0; i--) {
          const m = state.history[i]!;
          const planMatch = m.content.match(/```plan\n([\s\S]*?)```/);
          if (planMatch) {
            console.info(chalk.cyan(`\n╭─ 最近的 Plan (来自消息 #${i + 1})`));
            console.info(chalk.cyan('│'));
            const planContent = (planMatch[1] ?? '').trim();
            for (const planLine of planContent.split('\n')) {
              console.info(`│  ${planLine}`);
            }
            console.info(chalk.cyan('╰─'));
            console.info('');
            break;
          }
        }
      } else {
        console.info(chalk.cyan('\n╭─ /plan 用法'));
        console.info(`│  ${chalk.bold('/plan on')}       启用 plan mode`);
        console.info(`│  ${chalk.bold('/plan off')}      关闭`);
        console.info(`│  ${chalk.bold('/plan approve')}  批准当前 plan`);
        console.info(`│  ${chalk.bold('/plan reject')}   拒绝并要求重新规划`);
        console.info(`│  ${chalk.bold('/plan show')}     显示最近的 plan`);
        console.info(chalk.cyan('╰─'));
        console.info('');
      }
      break;
    }

    case 'context': {
      // 真实窗口走唯一容量出口（旧版写死 24k 是在"猜"，猜小了会让用户误以为还有余量）。
      const contextCapacity = getModelContextCapacity(state.opts.modelId);
      const historyTokens = estimateMessagesTokens(
        state.history.map((m) => ({ role: m.role as 'system' | 'user' | 'assistant', content: m.content })),
      );
      // 记忆分层：先按预算规划注入段（去重 + 分层 + 裁剪），再把实际字节喂给分区预算。
      const memoryPlan = planMemoryInjection(
        state.memory.map((entry) => ({
          text: entry.text,
          category: entry.category,
          source: entry.source,
        })),
      );
      const budget = planContextBudget({
        contextLimitTokens: contextCapacity,
        messagesTokens: historyTokens,
        memoryBytes: memoryPlan.bytes,
      });
      console.info(formatContextStats(state.history, {
        planFirst: state.opts.planFirst,
        planApproved: state.planApproved,
        skills: state.skills.length,
        memoryCount: state.memory.length,
        maxTokens: contextCapacity,
        budget,
        memory: {
          bytes: memoryPlan.bytes,
          included: memoryPlan.included.length,
          dropped: memoryPlan.dropped.length,
          truncated: memoryPlan.truncated,
          budgetBytes: memoryPlan.budgetBytes,
        },
      }));
      console.info('');
      break;
    }

    case 'compact': {
      // /compact 手动压缩(2026-09-01 立,对齐 claude-code/codex /compact + 修复 reminders.ts
      // 提示了不存在命令的 bug):伪造 contextLimit = 当前 tokens / 0.87,使 v2/v1 触发检查
      // 自然通过,压缩目标 = 当前 ~69%,零共享包/Python 改动。
      if (state.history.length < 3) {
        console.info(chalk.yellow('对话消息太少,无需压缩'));
        break;
      }
      const compactSettings = loadSettings() as Settings;
      const customInstructions = args.join(' ').trim();
      if (customInstructions && compactSettings.compactionV2?.enabled !== true) {
        console.info(
          chalk.yellow(
            '自定义压缩要求需要启用 compactionV2（在 settings.json 设置 compactionV2.enabled=true）后使用；本次未执行压缩',
          ),
        );
        break;
      }
      const currentTokens = estimateMessagesTokens(state.history);
      const forcedLimit = Math.max(2000, Math.ceil(currentTokens / 0.87));
      console.info(
        chalk.dim(
          `  🗜️ 手动压缩中...(${currentTokens} tokens,${state.history.length} 条消息)` +
            (customInstructions ? '，已附加自定义压缩要求' : ''),
        ),
      );
      const compactResult = await decideCompaction(state.history, compactSettings, {
        contextLimit: forcedLimit,
        modelId: state.opts.modelId,
        modelChannel: state.opts.modelChannel,
        sessionId: state.session?.id ?? state.opts.sessionId,
        // 关键:阈值覆盖 0.87 < 0.88,否则 ceil(t/0.87)*0.88 恒 > t 永不触发(API 端点同此数学)
        triggerRatioOverride: 0.87,
        ...(customInstructions ? { customInstructions } : {}),
      });
      if (compactResult.compressed) {
        // 运行时安全:state.history 只含 user/assistant(tool 消息仅在 agent 循环内部,
        // 不回填此处),压缩输出不会新增 tool role;shared ChatRole 含 'tool' 而此处类型较窄
        state.history = compactResult.messages as ChatMessage[];
        resetReplTree(state);
        if (state.session) {
          state.session.history = state.history;
          saveSession(state.session);
        }
        const saved = compactResult.originalTokens - compactResult.compressedTokens;
        console.info(chalk.green(
          `✓ 压缩完成:${compactResult.originalTokens} → ${compactResult.compressedTokens} tokens` +
          `(节省 ${saved},移除 ${compactResult.removedCount} 条原始消息,归档可查)`,
        ));
      } else {
        console.info(chalk.yellow('当前上下文已无可压缩空间(结构化摘要收益不足),保持原样'));
      }
      break;
    }

    case 'announcements':
    case 'announce': {
      await handleAnnouncements(args, state);
      break;
    }

    case 'voice': {
      await handleVoice(args, state);
      break;
    }

    case 'queue': {
      handleQueue(args, state);
      break;
    }

    case 'custom': {
      // 传"命令名之后的全部原始文本"而不是 args —— 正文里的 $ARGUMENTS / $1 必须原样落盘。
      handleCustomCommandSave(input.slice(1 + cmd.length).trim());
      break;
    }

    case 'rewind': {
      // W12 可视化选择:不带参数时弹出快照候选列表(最近优先),带 N 保持旧行为
      let steps: number;
      if (args[0]) {
        const raw = Number(args[0]);
        steps = Number.isFinite(raw) ? raw : 1;
      } else if (state.rewindStack.length > 0) {
        const choices = buildRewindChoices(state.rewindStack);
        const { pick } = await inquirer.prompt([{
          type: 'list',
          name: 'pick',
          message: `选择回退到哪个快照(共 ${choices.length} 个)?`,
          choices: choices.map((c) => ({ name: c.label, value: c.steps })),
        }]);
        steps = pick;
      } else {
        steps = 1;
      }
      const result = rewindHistory(state.history, state.rewindStack, steps);
      state.history = result.history;
      state.rewindStack = result.stack;
      resetReplTree(state);
      if (state.session) {
        state.session.history = state.history;
        saveSession(state.session);
      }
      if (result.actualSteps > 0) {
        console.info(chalk.green(result.message));
      } else {
        console.info(chalk.yellow(result.message));
      }
      break;
    }

    case 'fork': {
      let forkIndex: number;
      if (args[0]) {
        const parsed = Number(args[0]);
        if (!Number.isFinite(parsed)) {
          console.info(chalk.yellow('用法: /fork [msg-index]'));
          break;
        }
        forkIndex = parsed;
      } else {
        let lastUserIdx = -1;
        for (let i = state.history.length - 1; i >= 0; i--) {
          if (state.history[i]!.role === 'user') {
            lastUserIdx = i;
            break;
          }
        }
        if (lastUserIdx === -1) {
          console.info(chalk.yellow('history 为空或无 user 消息,无法 fork'));
          break;
        }
        forkIndex = lastUserIdx + 1;
      }
      const result = forkHistory(state.history, forkIndex);
      if (!result.ok) {
        console.info(chalk.yellow(`fork 失败: ${result.error}`));
        break;
      }
      const newSession = createSession(state.opts.workspacePath, state.opts.modelId, state.opts.modelChannel);
      newSession.history = result.forkedHistory;
      newSession.tree = buildTreeFromHistory(result.forkedHistory);
      saveSession(newSession);
      // G-632:分支装配出口(fork 出新分支)⇒ 代数 +1,使在飞旧轮结果到期作废
      bumpBranchGeneration('fork');
      console.info(chalk.green(
        `已 fork 新 session: ${newSession.id},从消息 #${forkIndex} 分叉,包含 ${result.forkedHistory.length} 条消息`,
      ));
      break;
    }

    case 'tree': {
      // WP3 本地会话树:在任意消息处开支线/列出/切换/生成支线摘要提示词。
      // 与服务端 /branch、截断拷贝 /fork 互不重叠,均保持原语义。
      const sub = args[0] ?? 'list';
      if (sub === 'list') {
        const tree = ensureReplTree(state);
        console.info(chalk.cyan(t('cli.tree.listHeader')));
        for (const b of describeBranches(tree)) {
          const marker = b.active ? '●' : '○';
          console.info(
            `  ${t('cli.tree.row', { marker, name: b.name, id: b.id, count: b.messageCount })}`,
          );
        }
        break;
      }
      if (sub === 'new') {
        const tree = ensureReplTree(state);
        const currentPath = activeHistory(tree);
        let index = currentPath.length;
        let name = args.slice(1).join(' ').trim();
        if (args[1] && /^\d+$/.test(args[1])) {
          index = Number(args[1]);
          name = args.slice(2).join(' ').trim();
        }
        if (!name) {
          console.info(chalk.yellow(t('cli.tree.usage')));
          break;
        }
        const fired = forkAtMessageIndex(tree, index, name);
        if (!fired.ok) {
          console.info(chalk.yellow(fired.error));
          break;
        }
        const count = applyReplTree(state, fired.tree);
        console.info(chalk.green(
          t('cli.tree.created', {
            name: fired.branch.name,
            id: fired.branch.id,
            index,
            count,
          }),
        ));
        break;
      }
      if (sub === 'switch') {
        const switchArgs = args.slice(1);
        const wantSummary = switchArgs.includes('--summarize');
        const target = switchArgs.filter((a) => a !== '--summarize').join(' ').trim();
        if (!target) {
          console.info(chalk.yellow(t('cli.tree.usage')));
          break;
        }
        const tree = ensureReplTree(state);
        const targetBranch = findBranch(tree, target);
        if (!targetBranch) {
          const missing = switchBranch(tree, target);
          console.info(chalk.yellow(missing.ok ? '' : missing.error));
          break;
        }
        let treeForSwitch = tree;
        if (wantSummary && targetBranch.id !== tree.activeBranchId) {
          const leaving = findBranch(tree, tree.activeBranchId);
          const leavingPath = branchSummaryPath(tree, tree.activeBranchId, targetBranch.id);
          if (leavingPath.length > 0) {
            const leavingName = leaving?.name ?? tree.activeBranchId;
            console.info(chalk.cyan(t('cli.tree.merging', { name: leavingName })));
            let summary = '';
            try {
              summary = (await sampleOneShotText({
                model: state.opts.modelId,
                modelChannel: state.opts.modelChannel,
                messages: [{ role: 'user', content: buildSideQuestSummaryPrompt(leavingPath) }],
                timeoutMs: 90_000,
              })).trim();
            } catch (err) {
              console.info(chalk.yellow(t('cli.tree.mergeFailed', { error: errorMessage(err) })));
              break;
            }
            if (!summary) {
              console.info(chalk.yellow(t('cli.tree.mergeEmpty')));
              break;
            }
            treeForSwitch = appendNodeToBranch(tree, targetBranch.id, {
              role: 'system',
              content: `【支线「${leavingName}」摘要】\n${summary}`,
            });
          }
        }
        const sw = switchBranch(treeForSwitch, targetBranch.id);
        if (!sw.ok) {
          console.info(chalk.yellow(sw.error));
          break;
        }
        const count = applyReplTree(state, sw.tree);
        console.info(chalk.green(
          t('cli.tree.switched', { name: sw.branch.name, id: sw.branch.id, count }),
        ));
        break;
      }
      if (sub === 'merge') {
        const tree = ensureReplTree(state);
        const wanted = args.slice(1).join(' ').trim();
        const branch = findBranch(tree, wanted || tree.activeBranchId);
        if (!branch) {
          console.info(chalk.yellow(t('cli.tree.mergeMissing', { name: wanted })));
          break;
        }
        if (branch.id === MAIN_BRANCH_ID) {
          console.info(chalk.yellow(t('cli.tree.mergeMain')));
          break;
        }
        const prompt = buildSideQuestSummaryPrompt(historyOf(tree, branch.id));
        console.info(chalk.cyan(t('cli.tree.merging', { name: branch.name })));
        let summary = '';
        try {
          summary = (await sampleOneShotText({
            model: state.opts.modelId,
            modelChannel: state.opts.modelChannel,
            messages: [{ role: 'user', content: prompt }],
            timeoutMs: 90_000,
          })).trim();
        } catch (err) {
          console.info(chalk.yellow(t('cli.tree.mergeFailed', { error: errorMessage(err) })));
          break;
        }
        if (!summary) {
          console.info(chalk.yellow(t('cli.tree.mergeEmpty')));
          break;
        }
        const withSummary = appendNodeToBranch(tree, MAIN_BRANCH_ID, {
          role: 'system',
          content: `【支线「${branch.name}」摘要】\n${summary}`,
        });
        const onMain = switchBranch(withSummary, MAIN_BRANCH_ID);
        if (!onMain.ok) {
          console.info(chalk.yellow(onMain.error));
          break;
        }
        const count = applyReplTree(state, onMain.tree);
        console.info(chalk.green(t('cli.tree.merged', { name: branch.name, count })));
        break;
      }
      console.info(chalk.yellow(t('cli.tree.unknownSub', { sub })));
      console.info(chalk.dim(t('cli.tree.usage')));
      break;
    }

    case 'branch': {
      // D44 服务端会话分叉。args 由 handleSlashCommand 剥掉命令名后传入(与 /queue 同形态)。
      const parsedBranch = parseBranchArgs(args);
      if (!parsedBranch.ok) {
        console.info(chalk.yellow(formatBranchArgsError(parsedBranch)));
        console.info(chalk.dim(usageLine()));
        break;
      }
      const branchOutcome = await runBranch(parsedBranch.args);
      if (branchOutcome.ok) {
        // G-632:分支装配出口(远端分叉成功)⇒ 代数 +1,使在飞旧轮结果到期作废
        bumpBranchGeneration('branch');
        // 用了"最近活跃远端会话"兜底时必须点名动的是谁 —— 终端里没有可见的会话选择器
        if (branchOutcome.usedFallbackConversation) {
          console.info(chalk.dim(formatResolvedSource(branchOutcome)));
        }
        console.info(chalk.green(formatBranchSuccess(branchOutcome)));
        break;
      }
      // 失败要响:原因 + 状态码 + 服务端原文一并打出,绝不静默 break。
      console.info(chalk.red(formatBranchFailure(branchOutcome)));
      break;
    }

    case 'repair': {
      // P1-1 会话历史自愈:清理非法 role / 空 content / 连续重复 / interjection 残留
      const before = state.history.length;
      const { repaired, removed, reasons } = repairSessionHistory(state.history);
      state.history = repaired;
      resetReplTree(state);
      if (state.session) {
        state.session.history = state.history;
        saveSession(state.session);
      }
      console.info(chalk.cyan(`\n🔧 会话历史自愈完成:`));
      console.info(`  修复前: ${before} 条 → 修复后: ${repaired.length} 条(移除 ${removed} 条)`);
      if (reasons.length > 0) {
        console.info(chalk.dim('  修复原因:'));
        for (const r of reasons.slice(0, 10)) {
          console.info(chalk.dim(`    - ${r}`));
        }
        if (reasons.length > 10) {
          console.info(chalk.dim(`    ...(还有 ${reasons.length - 10} 条)`));
        }
      } else if (removed === 0) {
        console.info(chalk.dim('  历史结构正常,无需修复'));
      }
      console.info('');
      break;
    }

    case 'bg':
    case 'background': {
      const sub = args[0] ?? '';
      if (!sub) {
        console.info(chalk.dim('用法:/bg <cmd> | /bg list | /bg ledger | /bg prune | /bg live <id> | /bg out <id> [N] | /bg wait <id> [ms] | /bg kill <id>'));
        break;
      }
      if (sub === 'list') {
        const list = listTasks();
        if (list.length === 0) {
          console.info(chalk.dim('当前无后台任务'));
        } else {
          const running = list.filter((t) => t.status === 'running').length;
          const exited = list.filter((t) => t.status === 'exited').length;
          console.info(chalk.cyan(`\n╭─ 后台任务 · ${list.length} 个(${chalk.green(`${running} running`)} · ${chalk.dim(`${exited} exited`)})`));
          for (const t of list) {
            const icon = t.status === 'running' ? chalk.green('●') : t.status === 'exited' ? chalk.dim('●') : chalk.red('●');
            const cmd = t.command.length > 50 ? `${t.command.slice(0, 50)}…` : t.command;
            const exitStr = t.exitCode !== null ? chalk.dim(` exit=${t.exitCode}`) : '';
            console.info(`│  ${icon} ${chalk.bold(t.id)}  ${chalk.dim(`[${t.status}]`)}  ${chalk.cyan(cmd)}${exitStr}`);
          }
          console.info(chalk.cyan('╰─ /bg out <id> 查看输出 · /bg wait <id> 等待 · /bg kill <id> 终止'));
          console.info('');
        }
        // ---- 后台任务台账(跨进程可见)----
        // 只报不恢复:进程重启后遗留任务在这里被逐条点名,状态一律由 background-ledger 判,
        // 本处不做任何"进程不在就算失败/完成"的推断(AGENTS §30)。
        printBackgroundLedger(list.filter((t) => t.status === 'running').map((t) => t.id));
      } else if (sub === 'ledger') {
        printBackgroundLedger(listTasks().filter((t) => t.status === 'running').map((t) => t.id));
      } else if (sub === 'prune') {
        // S3 接线(2026-11-01):pruneLedger 的人工命令入口。它的设计口径是"只有 confirm:true
        // 才动文件、且只搬走已落终态的记录"(未终态的是证据,永久保留)—— 敲下 /bg prune
        // 这个显式动作本身即人工确认。结论逐条打印(ok/原因 + archived/retained 计数)。
        const result = pruneLedger({ confirm: true });
        console.info(chalk.cyan('\n╭─ bg ledger prune'));
        console.info(`│  ${result.ok ? chalk.green(result.message) : chalk.yellow(result.message)}`);
        console.info(chalk.cyan('╰─'));
        console.info('');
      } else if (sub === 'live') {
        // W11 后台任务 live tail:增量跟随输出直至退出(遵循统一工程规范)
        const id = args[1] ?? '';
        if (!id) { console.info(chalk.red('缺少 task_id')); break; }
        if (!getTaskOutput(id)) { console.info(chalk.red(`任务 ${id} 不存在`)); break; }
        console.info(chalk.cyan(`\n╭─ live tail ${id}${chalk.dim('(随任务结束自动停止,上限 5 分钟)')}`));
        let printedOut = 0;
        let printedErr = 0;
        const deadline = Date.now() + 300_000;
        for (;;) {
          const snap = getTaskOutput(id);
          if (!snap) break; // 任务被清理
          if (snap.stdout.length > printedOut) {
            process.stdout.write(colorizeDiffText(snap.stdout.slice(printedOut)));
            printedOut = snap.stdout.length;
          }
          if (snap.stderr.length > printedErr) {
            process.stdout.write(chalk.yellow(snap.stderr.slice(printedErr)));
            printedErr = snap.stderr.length;
          }
          if (snap.status !== 'running' || Date.now() > deadline) {
            console.info(chalk.cyan(`\n╰─ ${snap.status} · exit=${snap.exitCode ?? '-'}`));
            break;
          }
          await new Promise((r) => setTimeout(r, 500));
        }
      } else if (sub === 'out') {
        const id = args[1] ?? '';
        const tail = args[2] ? Number(args[2]) : undefined;
        if (!id) { console.info(chalk.red('缺少 task_id')); break; }
        const output = getTaskOutput(id, tail);
        if (!output) { console.info(chalk.red(`任务 ${id} 不存在`)); break; }
        console.info(chalk.cyan(`\n╭─ 任务 ${output.id}`));
        console.info(`│  ${chalk.dim('状态:')} ${output.status}  ${chalk.dim('exit:')} ${output.exitCode ?? '-'}`);
        if (output.stdout) console.info(chalk.cyan('├─ stdout ────────────'));
        if (output.stdout) console.info(output.stdout.trimEnd());
        if (output.stderr) console.info(chalk.yellow('├─ stderr ────────────'));
        if (output.stderr) console.info(chalk.yellow(output.stderr.trimEnd()));
        if (output.truncated) console.info(chalk.dim('[输出被截断]'));
        console.info(chalk.cyan('╰─'));
      } else if (sub === 'wait') {
        const id = args[1] ?? '';
        const timeoutMs = args[2] ? Number(args[2]) : 30_000;
        if (!id) { console.info(chalk.red('缺少 task_id')); break; }
        console.info(chalk.dim(`等待 ${id} (超时 ${timeoutMs}ms)...`));
        const result = await waitForTask(id, timeoutMs);
        if (!result.snapshot) { console.info(chalk.red('任务不存在或已被清理')); break; }
        const snap = result.snapshot;
        // 超时不等于已结束:这一行必须自己说清楚它是"结论"还是"该时刻的观测",
        // 否则用户读到 running 会以为命令自己卡住了,而不是我们没等到。
        const verdictLabel =
          result.state === 'settled' ? '状态' :
          result.state === 'timed-out-unknown' ? '此刻状态(未等到终态)' :
          result.state === 'still-running' ? '此刻状态(仍在运行)' : '状态';
        console.info(chalk.cyan(`任务 ${snap.id}  ${verdictLabel}: ${snap.status}  exit: ${snap.exitCode ?? '-'}`));
        if (result.state === 'timed-out-unknown') console.info(chalk.yellow(`等待 ${timeoutMs}ms 用尽,未观察到终态(不等于已结束)`));
        if (snap.stdoutBuf) console.info(snap.stdoutBuf.trimEnd().slice(-2000));
      } else if (sub === 'kill') {
        const id = args[1] ?? '';
        if (!id) { console.info(chalk.red('缺少 task_id')); break; }
        const result = await killTask(id, 'user');
        if (result.killed) console.info(chalk.green(`✓ 任务 ${id} 已终止`));
        else console.info(chalk.red(`终止失败: ${result.reason ?? '未知'}`));
      } else {
        // /bg <cmd> — 启动后台任务
        const cmd = args.join(' ');
        const handle = runSandboxedAsync(cmd, {
          cwd: state.opts.workspacePath,
          timeoutMs: 600_000,
          allowedPaths: [state.opts.workspacePath],
        });
        if (!handle.process) {
          console.info(chalk.red('启动失败(沙盒拒绝)'));
          break;
        }
        const taskId = registerTask(handle.process, cmd);
        console.info(chalk.green(`✓ 后台任务已启动: ${taskId}`));
        console.info(chalk.dim(`  命令: ${cmd}`));
        console.info(chalk.dim(`  /bg out ${taskId} 查看输出, /bg wait ${taskId} 等待, /bg kill ${taskId} 终止`));
      }
      break;
    }

    case 'loop': {
      const sub = args[0] ?? '';
      if (!sub) {
        console.info(chalk.dim('用法:/loop <intvl> <cmd> | /loop list | /loop stop <id> | /loop clear'));
        console.info(chalk.dim('  intvl 格式: Ns/Nm/Nh/Nd(如 5m = 5 分钟)'));
        break;
      }
      if (sub === 'list') {
        const list = listLoops();
        if (list.length === 0) {
          console.info(chalk.dim('当前无 loop 任务'));
        } else {
          console.info(chalk.cyan(`\n╭─ Loop 任务 · ${list.length} 个`));
          for (const l of list) {
            const cmd = l.command.length > 60 ? `${l.command.slice(0, 60)}…` : l.command;
            console.info(`│  ${chalk.bold(l.id)}  ${chalk.cyan(`每 ${l.intervalMs}ms`)}  ${chalk.dim(`运行 ${l.runCount} 次`)}`);
            console.info(`│  ${' '.repeat(l.id.length)}  ${chalk.dim(`↳ ${cmd}`)}`);
            if (l.lastRunAt) console.info(`│  ${' '.repeat(l.id.length)}  ${chalk.dim(`上次: ${l.lastRunAt}`)}`);
          }
          console.info(chalk.cyan('╰─ /loop stop <id> 停止 · /loop clear 全部停止'));
          console.info('');
        }
      } else if (sub === 'stop') {
        const id = args[1] ?? '';
        if (!id) { console.info(chalk.red('缺少 loop_id')); break; }
        if (stopLoop(id)) console.info(chalk.green(`✓ Loop ${id} 已停止`));
        else console.info(chalk.red(`Loop ${id} 不存在`));
      } else if (sub === 'clear') {
        clearAllLoops();
        console.info(chalk.green('✓ 所有 loop 已停止'));
      } else {
        // /loop <intvl> <cmd>
        const intvl = sub;
        const cmd = args.slice(1).join(' ');
        if (!cmd) { console.info(chalk.red('缺少命令')); break; }
        const spawn = (command: string): string => {
          const handle = runSandboxedAsync(command, {
            cwd: state.opts.workspacePath,
            timeoutMs: 600_000,
            allowedPaths: [state.opts.workspacePath],
          });
          if (!handle.process) return '';
          return registerTask(handle.process, command);
        };
        const result = startLoop({ command: cmd, interval: intvl, spawn });
        if ('error' in result) {
          console.info(chalk.red(result.error));
        } else {
          console.info(chalk.green(`✓ Loop 已启动: ${result.id}`));
          console.info(chalk.dim(`  间隔: ${result.intervalMs}ms, 命令: ${cmd}`));
          console.info(chalk.dim(`  /loop list 查看, /loop stop ${result.id} 停止`));
        }
      }
      break;
    }

    case 'checkpoint':
    case 'cp':
      await handleCheckpoint(state, args);
      break;

    case 'rollback':
    case 'rb':
      await handleRollback(state, args);
      break;

    case 'diff':
      handleDiff(state, args);
      break;

    case 'lease':
      handleLease(state, args);
      break;

    case 'read':
      cmdRead(state.opts.workspacePath, args[0] ?? '');
      break;

    case 'ls':
      cmdLs(state.opts.workspacePath, args[0] ?? '');
      break;

    case 'grep':
      cmdGrep(state.opts.workspacePath, args[0] ?? '', args[1] ?? '');
      break;

    case 'glob':
      cmdGlob(state.opts.workspacePath, args[0] ?? '');
      break;

    case 'bash':
      await cmdBash(state.opts.workspacePath, args.join(' '), state.checkpoints ?? undefined);
      break;

    case 'sh':
      await cmdBash(state.opts.workspacePath, args.join(' '), state.checkpoints ?? undefined);
      break;

    default: {
      // 自定义命令的唯一入口,刻意落在 default: —— 内置命令都是本 switch 的 case,
      // 所以「/sessions.md 抢走内置 /sessions」这类劫持在结构上不可能发生,
      // 不依赖保留名清单是否列全(slash-registry 对少数分支本就漏项)。
      let invocation: CustomCommandInvocation;
      try {
        invocation = buildCustomCommandInvocation(cmd, input.slice(1 + cmd.length).trim(), state.opts.workspacePath);
      } catch (e) {
        // 命令确实存在,只是这一条跑不了(动态 shell / 参数不足 / 空正文 / 名字不合法)。
        // 文案已可操作,念出来即可 —— 不许吞,也不许退化成"未知命令"(那是把真缺陷说成拼错)。
        if (e instanceof CustomCommandError) {
          console.info(chalk.yellow(`\n✗ ${e.message}\n`));
          break;
        }
        throw e;
      }
      if (invocation.handled) {
        await sendToAgent(invocation.prompt, state);
        break;
      }
      reportUnknownSlashCommand(cmd);
      // reason==='reserved' 时不补提示:名单漏项才会走到这里,而那时内置分支已经接住了。
      if (invocation.message) console.info(chalk.dim(`  ↳ ${invocation.message}`));
      console.info('');
      break;
    }
  }
}

/** 「这不是命令」的既有报告形态,原样保留(近似建议对拼错内置名的用户仍然最有用)。 */
function reportUnknownSlashCommand(cmd: string): void {
  console.info(chalk.yellow(`\n✗ 未知命令: /${cmd}`));
  const suggestions = suggestSlashCommands(cmd);
  if (suggestions.length > 0) {
    console.info(chalk.dim(`  ↳ 你是否想用:`));
    for (const s of suggestions) {
      console.info(`    ${chalk.cyan(`/${s.name.padEnd(12)}`)}  ${chalk.dim(s.description)}`);
    }
  } else {
    console.info(chalk.dim('  ↳ /help 查看所有可用命令'));
  }
}

/**
 * `/custom save <name> [正文…]` —— 「保存一条自定义命令」的唯一屏幕入口。
 *
 * 参数 `rest` 是**命令名之后的原始文本**(由分派处按 `input.slice(1 + cmd.length).trim()` 传进来,
 * 与 default 分支喂给自定义命令的那一份同形)。四条不漂的写法:
 *  - 正文 = 名字之后的全部剩余原文,不经任何再解析。用户写 `$ARGUMENTS` / `$1` 要的就是它们
 *    原样落盘 —— 插值只发生在 `expandCustomCommandPrompt()` 那一处,在这里当占位符吃掉,
 *    用户就永远存不出带占位符的命令。
 *  - 校验一律复用 `saveCustomCommand()` 的四道闸(名字形态 → 保留名 → 空正文 → 动态 shell),
 *    本函数不重抄判据、不重排顺序;缺正文走它的 `empty_body`,不在这里另造一种说法。
 *    四道闸全在写盘之前 ⇒ 拒因分支不需要"回滚",磁盘上不会出现半条命令。
 *  - 文案只从语言包取:回执 `cli.custom.saved`,拒因经 `describeCustomCommandFailure()`。
 *  - 用法行现读 slash-registry 的那条 usage(拿不到才退化成 ASCII 兜底,绝不静默)——
 *    /help 与报错处因此不可能各写一份而漂开。
 */
export function handleCustomCommandSave(rest: string): void {
  const usage = findSlashCommand('custom')?.usage ?? '/custom save <name> [body…]';
  const tokens = rest.split(/\s+/).filter((token) => token.length > 0);
  const sub = tokens[0] ?? '';
  const name = tokens[1] ?? '';
  if (sub !== 'save' || name === '') {
    console.info(chalk.yellow(`\n✗ ${usage}`));
    return;
  }
  // afterSub 一定以 name 开头(它就是切出来的第一个 token),按长度剥掉即是"名字之后的剩余"
  const afterSub = rest.slice(sub.length).replace(/^\s+/, '');
  const body = afterSub.slice(name.length).trim();
  try {
    const saved = saveCustomCommand({ name, body });
    console.info(chalk.green(`\n✓ ${t('cli.custom.saved', { name: saved.name, path: saved.path })}\n`));
  } catch (e) {
    if (!(e instanceof CustomCommandError)) throw e;
    // 命令确实没存下,且必须说清为什么没存下 —— 退化成"未知命令"会把真缺陷说成用户拼错。
    console.info(chalk.yellow(`\n✗ ${describeCustomCommandFailure(e.code, e.commandName, e.details)}`));
    console.info(chalk.dim(`  ↳ ${usage}`));
    console.info('');
  }
}

/**
 * 交互式模型选择(2026-08-29 改造)
 *
 * 后端 /llm/models 会返回上千个模型,绝大多数是历史过时版本和嵌入/语音/图像等
 * 非对话专用模型。默认只列「最新最强 + 对话类」,末尾给一个"历史模型 (N)"入口,
 * 选中后进入二级列表(标注用途分类)—— 与 Web / mobile-rn / 小程序口径一致。
 * 后端未返回分类字段时(老后端/兜底列表)一律按最新模型处理,不隐藏任何模型。
 */
async function interactiveModelSelect(state: ReplState): Promise<void> {
  try {
    const models = filterToolCapableModels(await loadAvailableModels());
    if (models.length === 0) {
      console.info(chalk.yellow(t('cli.modelSwitch.emptyList')));
      return;
    }
    const { primary, archived } = splitModelTiers(models);

    const toChoice = (m: LlmModel) => ({
      name: `${m.name || m.id}  ${chalk.dim(`[${m.provider}${channelOfModel(m) === 'pool' ? ' · 号池' : ''}]`)}`,
      value: m.id,
      short: m.id,
    });

    // 兜底:默认区为空时(分类字段缺失或整批被判非 latest)直接列全部,避免空菜单
    const useTierSplit = primary.length > 0 && archived.length > 0;
    const choices = useTierSplit
      ? [
          ...primary.map(toChoice),
          {
            name: chalk.dim(`历史模型 (${archived.length}) — 展开历史版本与专用模型`),
            value: HISTORY_ENTRY_VALUE,
            short: '历史模型',
          },
        ]
      : models.map(toChoice);

    const answers = await inquirer.prompt([
      {
        type: 'select',
        name: 'model',
        message: '选择模型:',
        choices,
        default: state.opts.modelId,
        pageSize: 15,
      },
    ]);

    // 选中"历史模型"入口 → 进入二级列表
    if (answers.model === HISTORY_ENTRY_VALUE) {
      const archivedChoices = archived.map((m) => ({
        name: `${m.name || m.id}  ${chalk.dim(`[${m.provider} · ${categoryLabel(normalizeCategory(m.category))}]`)}`,
        value: m.id,
        short: m.id,
      }));
      const picked = await inquirer.prompt([
        {
          type: 'select',
          name: 'model',
          message: `历史模型(${archived.length} 个):`,
          choices: archivedChoices,
          pageSize: 15,
        },
      ]);
      answers.model = picked.model;
    }

    const selected = models.find((m) => m.id === answers.model);
    const selectedChannel = selected ? channelOfModel(selected) : 'platform';
    state.opts.modelId = answers.model;
    state.opts.modelChannel = selectedChannel;
    if (state.session) {
      state.session.modelId = answers.model;
      state.session.modelChannel = selectedChannel;
      saveSession(state.session);
    }
    console.info(
      chalk.green(`模型已切换为: ${answers.model}`) +
        (selectedChannel === 'pool' ? chalk.dim('(号池通道)') : ''),
    );
  } catch {
    console.info(chalk.dim('请使用 /model <id> 指定模型'));
  }
}

/** /models 命令:列出所有可用模型(从后端拉取,FALLBACK 兜底)— 与其他端模型列表展示对齐 */
/**
 * /models 命令:列出可用模型(2026-08-29 改造)
 *
 * 默认只列「最新最强 + 对话类」并标注用途分类;历史过时版本与专用模型单独收在
 * 末尾"历史模型"区块,不混进主列表。加 `--all` 可查看全量(与 models 命令一致)。
 */
async function handleModelsList(state: ReplState, showAll = false): Promise<void> {
  const models = filterToolCapableModels(await loadAvailableModels());
  if (models.length === 0) {
    console.info(chalk.yellow(t('cli.modelSwitch.emptyList')));
    return;
  }
  const { primary, archived } = splitModelTiers(models);
  const list = showAll ? models : primary;

  const renderList = (items: LlmModel[]): void => {
    const byProvider = new Map<string, LlmModel[]>();
    for (const m of items) {
      const group = byProvider.get(m.provider) ?? [];
      group.push(m);
      byProvider.set(m.provider, group);
    }
    for (const p of [...byProvider.keys()].sort()) {
      const group = byProvider.get(p)!;
      console.info(chalk.magenta(`\n  ${p} · ${group.length} 个`));
      for (const m of group) {
        const current = m.id === state.opts.modelId ? chalk.green(' ✓') : '';
        const ctx = chalk.dim(` (${(m.context_length / 1000).toFixed(0)}k)`);
        const tierTag =
          m.model_tier === 'latest'
            ? ''
            : chalk.dim(` [${categoryLabel(normalizeCategory(m.category))}]`);
        const channelTag = m.channel === 'pool' ? chalk.dim(' [号池]') : '';
        console.info(`    ${chalk.bold(m.name || m.id)}${ctx}${tierTag}${channelTag}${current}`);
        if (m.name && m.id !== m.name) console.info(chalk.dim(`      id: ${m.id}`));
      }
    }
  };

  console.info(chalk.cyan(`\n📋 最新最强模型(${primary.length} 个,共 ${models.length} 个可用):`));
  renderList(list);

  if (!showAll && archived.length > 0) {
    console.info(
      chalk.dim(
        `\n  另有 ${archived.length} 个历史/专用模型已折叠(过时版本 + 嵌入·语音·图像等),用 /models --all 查看`,
      ),
    );
  }
  console.info('');
}

async function handleInit(state: ReplState): Promise<void> {
  const wsPath = state.opts.workspacePath;
  if (agentsMdExists(wsPath)) {
    console.info(chalk.yellow('AGENTS.md 已存在'));
    return;
  }
  await writeAgentsMd(wsPath);
  console.info(chalk.green(`已创建: ${path.join(wsPath, 'AGENTS.md')}`));
}

/** P2-2 公告系统命令处理:/announcements [list|unread|read <id>|read-all|refresh] */
async function handleAnnouncements(args: string[], state: ReplState): Promise<void> {
  const settings = loadSettings();
  const flagEnabled = settings.announcements?.enabled === true;
  const apiUrl = settings.announcements?.apiUrl ?? state.opts.apiUrl;
  if (!flagEnabled) {
    console.info(chalk.dim('公告系统未启用(在 settings.announcements.enabled=true 开启)'));
    return;
  }
  const seenPath = getDefaultSeenPath();
  const sub = args[0] ?? 'list';
  const opts = { apiUrl, cacheTtlMs: settings.announcements?.cacheTtlMs };
  try {
    if (sub === 'refresh') {
      const list = await refreshAnnouncements(opts);
      const seen = loadSeenIds(seenPath);
      console.info(chalk.green(`✓ 已刷新,共 ${list.length} 条公告,未读 ${countUnread(list, seen)} 条`));
      return;
    }
    if (sub === 'read-all') {
      const list = await getAnnouncements(opts);
      markAllSeen(seenPath, list);
      console.info(chalk.green(`✓ 已将 ${list.length} 条公告标记为已读`));
      return;
    }
    if (sub === 'read') {
      const idx = args[1] ? Number(args[1]) : NaN;
      if (!Number.isFinite(idx) || idx < 1) {
        console.info(chalk.yellow('用法: /announcements read <序号>(先用 /announcements 查看序号)'));
        return;
      }
      const list = await getAnnouncements(opts);
      const target = list[idx - 1];
      if (!target) {
        console.info(chalk.yellow(`序号 ${idx} 超出范围(共 ${list.length} 条)`));
        return;
      }
      markSeen(seenPath, target.id);
      console.info(chalk.green(`✓ 已标记公告 #${idx} 为已读: ${target.title}`));
      return;
    }
    // list / unread / 无参数
    const onlyUnread = sub === 'unread';
    const list = await getAnnouncements(opts);
    if (list.length === 0) {
      console.info(chalk.dim('暂无公告(后端未返回或网络异常)'));
      return;
    }
    const seen = loadSeenIds(seenPath);
    const unread = countUnread(list, seen);
    console.info(chalk.cyan(`\n╭─ 公告 · ${list.length} 条(${unread} 未读${onlyUnread ? ' · 仅显示未读' : ''})`));
    console.info(chalk.cyan('│'));
    const formatted = formatAnnouncements(list, seen, { showOnlyUnread: onlyUnread });
    for (const line of formatted.split('\n')) {
      console.info(`│  ${line}`);
    }
    console.info(chalk.cyan('╰─'));
    console.info(chalk.dim('  /announcements read <序号>  标记已读'));
    console.info(chalk.dim('  /announcements read-all      全部标记已读'));
    console.info(chalk.dim('  /announcements refresh        强制刷新缓存'));
    console.info('');
  } catch {
    console.info(chalk.yellow('公告获取失败(请检查后端 API 是否可用)'));
  }
}

function handleMcpList(): void {
  const config = loadMcpConfig();
  if (config.servers.length > 0) {
    console.info(chalk.cyan(`\n╭─ MCP 服务器 · ${config.servers.length} 个(~/.ihui/mcp.json)`));
    const nameWidth = Math.max(...config.servers.map((s) => s.name.length), 8);
    for (const s of config.servers) {
      const argStr = s.args && s.args.length > 0 ? ' ' + s.args.join(' ') : '';
      const cmd = `${s.command ?? ''}${argStr}`;
      const cmdDisplay = cmd.length > 60 ? `${cmd.slice(0, 60)}…` : cmd;
      console.info(`│  ${chalk.bold(s.name.padEnd(nameWidth))}  ${chalk.cyan(cmdDisplay)}`);
    }
    console.info(chalk.cyan('╰─'));
    console.info('');
  } else {
    console.info(chalk.dim('\n本地无 MCP 服务器配置'));
  }
}

/**
 * P2-6 Voice STT 命令处理:/voice [秒数] [--lang <code>]
 *
 * 行为契约:
 * - settings.voice.enabled !== true 时提示未启用(零回归)
 * - 解析秒数参数(默认 settings.voice.durationSec 或 5)
 * - 解析 --lang 参数(覆盖 settings.voice.language;支持 --lang en / --lang zh / --lang ja 等)
 * - 检测 ffmpeg 可用性(不可用时友好提示安装)
 * - 调用 voiceInput({ durationSec, apiUrl, language }) 录音 + 转写
 * - 显示录音 + 转写结果
 * - 转写文本注入下一条 user 消息(进入 sendToAgent)
 *
 * 多语言支持:
 *   - 默认语言来自 settings.voice.language(可选)
 *   - /voice --lang en     强制英文识别
 *   - /voice --lang zh     强制中文识别
 *   - /voice --lang ja     强制日文识别
 *   - /voice 10 --lang en  录音 10 秒 + 强制英文
 *   - 不传 --lang 时使用 settings.voice.language(可能为 undefined,后端自动检测)
 *
 * 灵感来源:参考行业 Agent 框架的 voice input slash 命令。
 */
async function handleVoice(args: string[], state: ReplState): Promise<void> {
  const settings = loadSettings();
  // 2026-07-28:默认开启(后端 faster-whisper 零成本),只有显式 false 才关闭
  const flagEnabled = settings.voice?.enabled !== false;
  if (!flagEnabled) {
    console.info(chalk.dim('语音输入已关闭(在 settings.voice.enabled=true 重新开启)'));
    return;
  }

  // 解析 --lang 参数(支持 --lang en / --lang=zh 两种格式)
  let cliLanguage: string | undefined;
  const positionalArgs: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--lang' && i + 1 < args.length) {
      cliLanguage = args[i + 1];
      i += 1; // 跳过下一个
    } else if (a?.startsWith('--lang=')) {
      cliLanguage = a.slice('--lang='.length);
    } else if (a) {
      positionalArgs.push(a);
    }
  }

  // 解析秒数参数:优先命令行位置参数,其次 settings,最后默认 5
  const argNum = positionalArgs[0] ? Number(positionalArgs[0]) : NaN;
  const durationSec = Number.isFinite(argNum) && argNum > 0
    ? Math.min(Math.floor(argNum), 60)  // 限制 1-60 秒
    : (settings.voice?.durationSec ?? 5);
  const apiUrl = settings.voice?.apiUrl ?? state.opts.apiUrl;
  // 语言优先级:CLI --lang > settings.voice.language > undefined(后端自动检测)
  const language = cliLanguage ?? settings.voice?.language;

  // 检测 ffmpeg 可用性
  if (!checkMicrophoneAvailable()) {
    console.info(chalk.yellow('✗ 未检测到 ffmpeg(请先安装 ffmpeg 并加入 PATH)'));
    console.info(chalk.dim('  Windows: choco install ffmpeg'));
    console.info(chalk.dim('  macOS:   brew install ffmpeg'));
    console.info(chalk.dim('  Linux:   sudo apt install ffmpeg'));
    return;
  }

  const langTag = language ? ` [语言: ${language}]` : '';
  console.info(chalk.cyan(`\n🎤 开始录音 ${durationSec} 秒${langTag}(请对麦克风说话)...`));
  try {
    const result = await voiceInput({
      durationSec,
      apiUrl,
      language,
      apiKey: state.opts.apiKey,
    });
    console.info(chalk.green(formatRecordResult(result.record)));
    console.info(chalk.green(formatTranscribeResult(result.transcribe)));
    console.info(chalk.dim('\n  ↳ 转写文本将作为下一条 user 消息发送\n'));
    // 转写文本非空时注入 sendToAgent
    const text = result.text.trim();
    if (text.length > 0) {
      await sendToAgent(text, state);
    } else {
      console.info(chalk.yellow('转写结果为空,已跳过'));
    }
  } catch (err) {
    const msg = errorMessage(err);
    console.info(chalk.red(`✗ 语音输入失败: ${msg}`));
  }
}

/** P3-3 Prompt Queue:/queue 命令处理器 */
function handleQueue(args: string[], state: ReplState): void {
  const sub = args[0] ?? '';
  // /queue <prompt>  → 入队(子命令 list/clear/rm/help 之外的文本都视为 prompt)
  // /queue           → 显示队列(默认)
  // /queue list      → 显示队列(显式)
  // /queue clear     → 清空所有 pending
  // /queue rm <id>   → 取消指定 id 的 pending 项
  // /queue help      → 显示用法
  if (sub === '' || sub === 'list') {
    const items = state.promptQueue.snapshot();
    const pending = items.filter((it) => it.status === 'pending');
    const running = items.filter((it) => it.status === 'running');
    const done = items.filter((it) => it.status === 'completed' || it.status === 'cancelled');
    if (items.length === 0) {
      console.info(chalk.dim('队列为空(/queue <prompt> 排队新提示词)'));
      return;
    }
    console.info(chalk.cyan(`\n╭─ 提示词队列 · ${items.length} 项(${pending.length} pending · ${running.length} running · ${done.length} done)`));
    for (const it of items) {
      const statusLabel = formatQueueStatus(it);
      const preview = it.prompt.length > 50 ? `${it.prompt.slice(0, 50)}…` : it.prompt;
      console.info(`│  ${chalk.bold(it.id)}  ${statusLabel}  ${chalk.dim(preview)}`);
    }
    console.info(chalk.cyan('╰─ /queue <prompt> 排队 | /queue rm <id> 取消 | /queue clear 清空'));
    console.info('');
    return;
  }
  if (sub === 'help') {
    console.info(chalk.cyan('\n╭─ /queue 用法'));
    console.info(chalk.cyan('│'));
    console.info(`│  ${chalk.bold('/queue <prompt>')}   排队新提示词(agent 完成后自动执行)`);
    console.info(`│  ${chalk.bold('/queue')}            显示队列`);
    console.info(`│  ${chalk.bold('/queue list')}       显示队列(同上)`);
    console.info(`│  ${chalk.bold('/queue rm <id>')}    取消指定 id 的 pending 项`);
    console.info(`│  ${chalk.bold('/queue clear')}      清空所有 pending 项`);
    // D38 队列交互子命令(判据 = @ihui/shared/chat/queue-interactions,许可门复用 D69)
    console.info(`│  ${chalk.bold('/queue move <f> <t>')}  ${t('cli.queue.helpMove')}`);
    console.info(`│  ${chalk.bold('/queue edit <id> <text>')}  ${t('cli.queue.helpEdit')}`);
    console.info(`│  ${chalk.bold('/queue run')}      ${t('cli.queue.helpRun')}`);
    console.info(`│  ${chalk.bold('/queue mode <steer|queue>')}  ${t('cli.queue.helpMode')}`);
    console.info(chalk.cyan('╰─'));
    console.info('');
    return;
  }
  if (sub === 'clear') {
    const before = state.promptQueue.size();
    state.promptQueue.cancel();
    console.info(chalk.green(`✓ 已取消 ${before} 个 pending 项`));
    return;
  }
  if (sub === 'rm') {
    const id = args[1] ?? '';
    if (!id) {
      console.info(chalk.yellow('用法: /queue rm <id>(/queue 查看可用 id)'));
      return;
    }
    const before = state.promptQueue.snapshot().find((it) => it.id === id);
    if (!before) {
      console.info(chalk.yellow(`未找到 id: ${id}(/queue 查看可用 id)`));
      return;
    }
    // D38 undo:撤回先过共享层许可门(队列空即拒;deniedKey 与 D69 deniedNotice 同键)
    const undoVerdict = cliQueueInteractionAllowed('undo', {
      hasQueuedMessages: state.promptQueue.snapshot().some((it) => it.status === 'pending'),
      streaming: state.agentRunning,
    });
    if (!undoVerdict.allowed) {
      console.info(chalk.yellow(undoVerdict.deniedKey ? t(`cli.queue.${undoVerdict.deniedKey}`) : t('cli.queue.denied.undo')));
      return;
    }
    state.promptQueue.cancel(id);
    console.info(chalk.green(`✓ 已取消 ${id}`));
    return;
  }
  // ---- D38 队列交互(重排/编辑/打断并执行/模式切换;判据见 src/commands/queue-ops.ts)----
  if (sub === 'move') {
    const from = Number(args[1]);
    const to = Number(args[2]);
    if (!Number.isInteger(from) || !Number.isInteger(to)) {
      console.info(chalk.yellow(t('cli.queue.usageMove')));
      return;
    }
    const verdict = cliQueueInteractionAllowed('reorder', {
      hasQueuedMessages: state.promptQueue.snapshot().some((it) => it.status === 'pending'),
      streaming: state.agentRunning,
    });
    if (!verdict.allowed) {
      console.info(chalk.yellow(verdict.deniedKey ? t(`cli.queue.${verdict.deniedKey}`) : t('cli.queue.denied.reorder')));
      return;
    }
    if (state.promptQueue.reorderPending(from, to)) {
      console.info(chalk.green(t('cli.queue.reordered', { from, to })));
    } else {
      console.info(chalk.yellow(t('cli.queue.noopMove')));
    }
    return;
  }
  if (sub === 'edit') {
    const id = args[1] ?? '';
    const text = args.slice(2).join(' ').trim();
    if (!id || !text) {
      console.info(chalk.yellow(t('cli.queue.usageEdit')));
      return;
    }
    const verdict = cliQueueInteractionAllowed('edit', {
      hasQueuedMessages: state.promptQueue.snapshot().some((it) => it.status === 'pending'),
      streaming: state.agentRunning,
    });
    if (!verdict.allowed) {
      console.info(chalk.yellow(verdict.deniedKey ? t(`cli.queue.${verdict.deniedKey}`) : t('cli.queue.denied.undo')));
      return;
    }
    if (state.promptQueue.editPendingText(id, text)) {
      console.info(chalk.green(t('cli.queue.edited', { id })));
    } else {
      console.info(chalk.yellow(t('cli.queue.noopEdit', { id })));
    }
    return;
  }
  if (sub === 'run') {
    const head = state.promptQueue.snapshot().find((it) => it.status === 'pending');
    const plan = cliInterruptRunPlan(
      {
        hasQueuedMessages: Boolean(head),
        streaming: state.agentRunning,
      },
      head?.id ?? null,
    );
    if (!plan.allowed) {
      console.info(chalk.yellow(plan.deniedKey ? t(`cli.queue.${plan.deniedKey}`) : t('cli.queue.denied.interject')));
      return;
    }
    if (plan.stopFirst && plan.thenRun) {
      // 打断并执行:中止当前流(SIGINT 同一 abort 通道),drain 仅放行队首一项
      state.aborted = true;
      state.queueInterruptOnce = true;
      state.abortController?.abort();
      console.info(chalk.cyan(t('cli.queue.interrupting', { id: plan.thenRun })));
    } else if (plan.thenRun) {
      console.info(chalk.dim(t('cli.queue.noRunning', { id: plan.thenRun })));
    } else {
      console.info(chalk.yellow(t('cli.queue.runEmpty')));
    }
    return;
  }
  if (sub === 'mode') {
    const res = cliResolveFollowUpMode(args[1] ?? '');
    if (!res.ok) {
      console.info(chalk.yellow(t('cli.queue.usageMode')));
      return;
    }
    state.followUpMode = res.resolution.mode;
    // 降级句直取共享包既有键(cli 合并 shared,不另立第二份文案)
    const degradedNote = res.resolution.degradedKey
      ? t('cli.queue.degradedNote', { reason: t(`ai.pane.queueOps.${res.resolution.degradedKey}`) })
      : '';
    console.info(chalk.green(t('cli.queue.modeSet', { mode: res.resolution.mode }) + degradedNote));
    return;
  }
  // 其他文本视为 prompt 入队
  const prompt = args.join(' ').trim();
  if (!prompt) {
    console.info(chalk.yellow('用法: /queue <prompt> | /queue list | /queue clear | /queue rm <id>'));
    return;
  }
  const item = state.promptQueue.enqueue(prompt);
  console.info(chalk.green(`✓ 已入队 [${item.id}](当前队列 ${state.promptQueue.size()} 项,agent 完成后自动执行)`));
}

/** 格式化队列项状态标签 */
function formatQueueStatus(it: PromptQueueItem): string {
  switch (it.status) {
    case 'pending':
      return chalk.yellow('⏳ pending');
    case 'running':
      return chalk.cyan('▶ running');
    case 'completed':
      return chalk.green('✓ completed');
    case 'cancelled':
      return chalk.dim('✗ cancelled');
    default:
      return chalk.dim(it.status);
  }
}

async function handleCheckpoint(state: ReplState, args: string[]): Promise<void> {
  if (!state.checkpoints) {
    console.info(chalk.yellow('会话未初始化,无法管理检查点'));
    return;
  }
  if (args.length === 0) {
    let list: ReturnType<CheckpointManager['list']>;
    try {
      list = state.checkpoints.list();
    } catch (err) {
      console.info(chalk.yellow(errorMessage(err)));
      return;
    }
    if (list.length === 0) {
      console.info(chalk.dim('暂无检查点'));
      return;
    }
    console.info(chalk.cyan(`\n╭─ 检查点 · ${list.length} 个(会话 ${state.session?.id?.slice(0, 8) ?? '-'})`));
    for (const m of list) {
      const time = new Date(m.createdAt).toLocaleString('zh-CN', { hour12: false });
      const fc = Object.keys(m.files).length;
      const reasonTag = m.reason === 'manual_repl' ? chalk.cyan('[manual]') : chalk.dim(`[${m.reason}]`);
      console.info(`│  ${chalk.bold(m.id.slice(0, 12))}  ${chalk.dim(time)}  ${reasonTag}  ${chalk.cyan(`${fc} 文件`)}`);
    }
    console.info(chalk.cyan('╰─ /rollback <id> 回滚 · /diff <id> 查看差异'));
    console.info('');
    return;
  }
  try {
    const meta = await state.checkpoints.snapshot(args, 'manual_repl');
    console.info(chalk.green(`✓ 已创建检查点: ${meta.id} (${Object.keys(meta.files).length} 文件)`));
  } catch (err) {
    console.info(chalk.red(`✗ 快照失败: ${errorMessage(err)}`));
  }
}

async function handleRollback(state: ReplState, args: string[]): Promise<void> {
  if (!state.checkpoints) {
    console.info(chalk.yellow('会话未初始化'));
    return;
  }
  const id = args[0];
  if (!id) {
    console.info(chalk.yellow('用法: /rollback <checkpoint-id> | /rollback auto'));
    return;
  }
  let targetId = id;
  if (id === 'auto') {
    const autoCp = state.checkpoints.list().find((c) => c.reason === 'auto_pre_bash');
    if (!autoCp) {
      console.info(chalk.yellow('暂无自动检查点(auto_pre_bash)'));
      return;
    }
    targetId = autoCp.id;
    console.info(chalk.dim(`  找到自动检查点: ${targetId}`));
  }
  try {
    const result = await state.checkpoints.restore(targetId);
    if (result.notRestored.length > 0) {
      console.info(chalk.yellow(`检查点 ${targetId} 有 ${result.notRestored.length} 个文件没有写回`));
    } else {
      console.info(chalk.green(`✓ 已回滚到检查点: ${targetId}`));
    }
    console.info(chalk.dim(`  恢复: ${result.restored.length} 个 / 移除: ${result.removed.length} 个`));
  } catch (err) {
    console.info(chalk.red(`✗ 回滚失败: ${errorMessage(err)}`));
  }
}

function handleDiff(state: ReplState, args: string[]): void {
  if (!state.checkpoints) {
    console.info(chalk.yellow('会话未初始化'));
    return;
  }
  let entries: ReturnType<CheckpointManager['diff']>;
  try {
    entries = state.checkpoints.diff(args[0]);
  } catch (err) {
    console.info(chalk.yellow(errorMessage(err)));
    return;
  }
  if (entries.length === 0) {
    console.info(chalk.dim('无差异'));
    return;
  }
  const mod = entries.filter((e) => e.status === 'modified').length;
  const add = entries.filter((e) => e.status === 'added').length;
  const del = entries.filter((e) => e.status === 'removed').length;
  const unknown = entries.filter((e) => e.status === 'unmeasured').length;
  console.info(chalk.cyan(`\n╭─ 差异 · ${entries.length} 项(${chalk.yellow(`M ${mod}`)} · ${chalk.green(`+ ${add}`)} · ${chalk.red(`- ${del}`)} · ${chalk.dim(`? ${unknown}`)})`));
  for (const e of entries) {
    const icon = e.status === 'modified' ? chalk.yellow('M') : e.status === 'added' ? chalk.green('+') : e.status === 'unmeasured' ? chalk.dim('?') : chalk.red('-');
    console.info(`│  ${icon} ${e.path}`);
  }
  console.info(chalk.cyan('╰─'));
  console.info('');
}

/**
 * `/lease` 的租约作用域前缀 —— 与 cli-flag 档的 `cli-agent:` 区分,
 * audit.jsonl 里一眼可辨授予来源(REPL 交互授予 vs 命令行 flag)。
 */
const REPL_LEASE_SCOPE_PREFIX = 'cli-repl:';

/**
 * `/lease` —— 交互式授予/查看/撤销限时权限租约(grantor:'repl-command')。
 *
 * 三态:
 *  1. `/lease <工具1,工具2> [--ttl=分钟] [--turns=轮] [--digest]` ⇒ 显式授予
 *     (`--digest` = 打开内容绑定档:这是**收紧** —— 清单内工具须先拿到一次真人批准才被钉住,
 *      此后调用内容一变旧批准即失效。缺省不带该 flag ⇒ 传给构造口的对象与改前逐字相同);
 *  2. `/lease` 裸命令 ⇒ 打印当前租约(scope/能力/剩余秒/轮次进度/auditRef)+ 摘要绑定档与已绑定槽位数,
 *     无租约明写"未授予(默认档)";
 *  3. `/lease off` ⇒ 立即撤销并回显审计引用。
 *
 * 失败方向与 cli-flag 档同形:非法输入只打印一行拒因、**当前租约状态逐字不变** ——
 * 绝不把"清空当前租约"当成报错的副作用。通配/空清单/无到期/叠租约由唯一构造出口判死,
 * 这里只把拒因转译成可读提示,不重复实现第二份黑名单(重复必然漂移)。
 */
export function handleLease(state: ReplState, args: string[]): void {
  // —— 撤销态 ——
  if (args[0] === 'off') {
    if (args.length > 1) {
      console.info(chalk.yellow(t('cliEntry.replLeaseInvalid', { reason: '/lease off takes no extra arguments' })));
      return;
    }
    const current = activePermissionLease();
    if (!current) {
      console.info(chalk.dim(t('cliEntry.replLeaseNothingToRevoke')));
      return;
    }
    // 走既有唯一撤销出口(落 permission_lease_revoked 审计行),不在这里再拼一份撤销语义
    const revoked = revokePermissionLease('repl:/lease off (interactive revoke)');
    console.info(
      revoked
        ? chalk.green(t('cliEntry.replLeaseRevoked', { auditRef: current.auditRef }))
        : chalk.dim(t('cliEntry.replLeaseNothingToRevoke')),
    );
    return;
  }

  // —— 查看态(裸命令)——
  if (args.length === 0) {
    const lease = activePermissionLease();
    if (!lease) {
      console.info(chalk.dim(t('cliEntry.replLeaseNone')));
      return;
    }
    if (!isPermissionLeaseLive(lease)) {
      console.info(chalk.yellow(t('cliEntry.replLeaseExpired', { auditRef: lease.auditRef })));
      return;
    }
    const remainingSeconds = Math.max(0, Math.floor((leaseExpiryMs(lease) - Date.now()) / 1000));
    console.info(
      chalk.cyan(
        t('cliEntry.replLeaseActive', {
          scope: lease.scope,
          tools: lease.capabilities.join(','),
          remainingSeconds: String(remainingSeconds),
          turnsUsed: String(lease.turnsUsed),
          turnsTotal: lease.expiresAfterTurns === undefined ? '—' : String(lease.expiresAfterTurns),
          expiresAt: lease.expiresAt,
          auditRef: lease.auditRef,
        }),
      ),
    );
    // 档位与槽位数**两行都要报**:bind-on-first-approval 的租约出生时槽位表是空的,
    // 只报其中一个就会把"开着但还没绑"读成"没开"(状态读数与语义分叉)。
    console.info(
      chalk.dim(
        isDigestTrackedLease(lease)
          ? t('cliEntry.replLeaseDigestStateOn', { slots: String(digestSlotCountOf(lease)) })
          : t('cliEntry.replLeaseDigestStateOff'),
      ),
    );
    return;
  }

  // —— 授予态 ——
  const positional: string[] = [];
  let ttlRaw: string | undefined;
  let turnsRaw: string | undefined;
  let digestOn = false;
  for (const token of args) {
    if (token.startsWith('--ttl=')) ttlRaw = token.slice('--ttl='.length);
    else if (token.startsWith('--turns=')) turnsRaw = token.slice('--turns='.length);
    // 只认裸 `--digest`:`--digest=0` 这类"带值的开关"落到下面的未知项分支失败关闭,
    // 不去猜它的语义(关掉就写 `/lease a,b` 不带这个 flag,或设 IHUI_LEASE_SLOT_DIGEST=0)。
    else if (token === '--digest') digestOn = true;
    else if (token.startsWith('--')) {
      // 未知 flag 一律失败关闭:猜它的语义等于悄悄换一套授予规则
      console.info(
        chalk.yellow(
          t('cliEntry.replLeaseInvalid', {
            reason: `unknown option: ${token} (allowed: --ttl=<minutes>, --turns=<turns>, --digest)`,
          }),
        ),
      );
      return;
    } else positional.push(token);
  }
  const parsed = parseLeaseTools(positional.join(','));
  if (parsed.error) {
    console.info(chalk.yellow(t('cliEntry.replLeaseInvalid', { reason: parsed.error })));
    return;
  }
  if (parsed.tools.length === 0) {
    // 写了授予形态却没点任何工具(如 `/lease --ttl=5`):这不是"没给清单",
    // 静默转成查看态就是把操作员要的语义换成另一套 ⇒ 失败关闭。
    console.info(
      chalk.yellow(
        t('cliEntry.replLeaseInvalid', {
          reason: 'no tool names given (usage: /lease <tool1,tool2> [--ttl=minutes] [--turns=<turns>])',
        }),
      ),
    );
    return;
  }
  const ttlMinutes = resolveLeaseTtlMinutes(ttlRaw);
  const turns = resolveLeaseTurns(turnsRaw);
  const target = (state.session?.id ?? '').trim() || `pid-${process.pid}`;
  // 档位在位时才多带这两个键:关档时传给构造口的对象与改前逐字相同 ⇒ 既有 `/lease` 使用者零变化。
  // 身份仍只经 leaseWorkspaceIdOf 取(与 CLI 授予侧、消费侧 recordApprovedInvocation 同一份映射);
  // 拿不到身份 ⇒ 唯一构造出口自身判死(requireText),本命令走下面的 catch 打印拒因、状态逐字不变。
  const digestFields = digestOn
    ? { workspaceId: leaseWorkspaceIdOf(state.opts.workspacePath), digestTrackOnApproval: true }
    : {};
  try {
    // 唯一构造出口:判死(空清单/通配/无到期/叠租约)都在它内部,本命令只转译拒因
    const lease = grantPermissionLease({
      scope: `${REPL_LEASE_SCOPE_PREFIX}${target}`,
      capabilities: parsed.tools,
      grantor: 'repl-command',
      ttlMs: ttlMinutes * 60_000,
      expiresAfterTurns: turns,
      ...digestFields,
    });
    console.info(
      chalk.green(
        t('cliEntry.replLeaseGranted', {
          tools: lease.capabilities.join(','),
          ttl: String(ttlMinutes),
          turns: String(turns),
          expiresAt: lease.expiresAt,
          auditRef: lease.auditRef,
        }),
      ),
    );
    // 打开这一档是**收紧**,不是放宽:必须当场把这件事与关闭出口说清楚。
    if (isDigestTrackedLease(lease)) {
      console.info(chalk.yellow(t('cliEntry.replLeaseDigestGranted')));
    }
  } catch (err) {
    const reason = errorMessage(err);
    console.info(chalk.yellow(t('cliEntry.replLeaseInvalid', { reason })));
  }
}

async function sendToAgent(prompt: string, state: ReplState, depth = 0): Promise<void> {
  if (!state.agentReady) {
    const result = await setupAgentTools({
      workspacePath: state.opts.workspacePath,
      checkpoints: state.checkpoints ?? undefined,
      enableMcp: state.opts.enableMcp,
      silent: true,
      toolExecutorKind: state.opts.toolExecutorKind,
      ptcRetained: state.opts.ptcRetained,
      ptcOsSandbox: state.opts.ptcOsSandbox,
      ...(state.opts.ptcOsSandboxRoot === undefined
        ? {}
        : { ptcOsSandboxRoot: state.opts.ptcOsSandboxRoot }),
      maxPtcToolCalls: state.opts.maxPtcToolCalls,
      maxPtcTurnCalls: state.opts.maxPtcTurnCalls,
      maxPtcConcurrentCalls: state.opts.maxPtcConcurrentCalls,
      maxPtcScopeCalls: state.opts.maxPtcScopeCalls,
      maxPtcScopeConcurrentCalls: state.opts.maxPtcScopeConcurrentCalls,
      maxPtcPriorityAging: state.opts.maxPtcPriorityAging,
      maxPtcBindingTimeoutMs: state.opts.maxPtcBindingTimeoutMs,
      maxPtcTurnConcurrentCalls: state.opts.maxPtcTurnConcurrentCalls,
      planFirst: state.opts.planFirst,
      permissions: state.opts.permissions,
      permissionMode: state.opts.permissionMode,
      subagentParent: {
        modelId: state.opts.modelId,
        apiUrl: state.opts.apiUrl,
        apiKey: state.opts.apiKey,
        allowDangerous: state.opts.allowDangerous,
      },
      // 策略收口到唯一出口(五处手写之一,人机确认这条通路保留 inquirer 原文案):
      // flag 自动放行时原有的中文「自动允许危险操作」提示逐字保留,经 onDecision 挂回
      // 86H:这一站是终端里真人批准的主通路,决策经包装器落审计链(入参原文不上线)。
      confirmDangerous: createAuditedDangerGate({
        allowDangerous: state.opts.allowDangerous === true,
        silent: true,
        auditSessionId: state.opts.sessionId,
        prompt: async (tool, args) => {
          // G-729:这一行也是"上屏"—— 确认框把入参摘要打给真人看,曾走裸 JSON.stringify(args)
          // + UTF-16 slice,与工具卡片同型泄漏;现与卡片同源(先脱敏、再按码点截断)。
          const argSummary = projectToolArgsForScreen(args).display;
          const { confirm } = await inquirer.prompt([{
            type: 'confirm',
            name: 'confirm',
            message: `⚠ 工具 ${tool.name} 将执行危险操作(${argSummary}),是否继续?`,
            default: false,
          }]);
          return confirm;
        },
        onDecision: ({ route, tool }) => {
          if (route === 'flag') {
            console.info(chalk.yellow(`  ⚠ 自动允许危险操作: ${tool.name}`));
          }
        },
      }),
    });
    state.systemPrompt = result.systemPrompt;
    state.ctx = result.ctx;
    state.skills = result.skills;
    state.memory = result.memory;
    state.pluginRegistry = result.pluginRegistry;
    state.agentReady = true;
  }

  state.rewindStack.push(state.history.map((m) => ({ ...m })));
  if (state.rewindStack.length > 20) {
    state.rewindStack.shift();
  }
  // avoidSeed 接线:上一轮用户输入 = push 之前 history 里最后一条 user 消息
  // (读既有状态,不新增状态源;首轮为 undefined ⇒ 共享池走"未传"分支)
  const previousPrompt = state.history.findLast((m) => m.role === 'user')?.content;
  const userTurn: ChatMessage = { id: randomUUID(), role: 'user', content: prompt };
  state.history.push(userTurn);
  recordTreeMessage(state, userTurn);

  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    { role: 'system', content: state.systemPrompt! },
    ...state.history.map((m) => ({ role: m.role as 'system' | 'user' | 'assistant', content: m.content })),
  ];

  // P2-2 删除原机制 1(formatForLLM 注入 system 消息):
  // 改为 drain 机制在 runToolLoop 循环内每轮注入(避免与 formatForLLM 双重注入)
  // drain 逻辑见下方 createDrainInterjections

  // Hook 埋点:userPromptSubmit(REPL 入口埋一次,避免与 agent.ts 重复)
  runHook('userPromptSubmit', {
    workspacePath: state.opts.workspacePath,
    sessionId: state.session?.id ?? state.opts.sessionId,
    prompt,
  });

  // P2-2 创建 AbortController,SIGINT handler 可调 .abort() 中止当前 agent 运行
  const controller = new AbortController();
  state.abortController = controller;
  state.aborted = false;
  state.agentRunning = true;

  // 启动行:在 LLM 首 token 到达前给用户视觉反馈,避免静默等待
  const promptPreview = prompt.length > 60 ? `${prompt.slice(0, 60)}…` : prompt;
  console.info(
    chalk.cyan(
      `\n▶ ${state.opts.modelId}${state.opts.modelChannel === 'pool' ? '(号池)' : ''}  ·  ${chalk.dim(promptPreview)}`,
    ),
  );

  // 首 token 等待 spinner — onDelta 首次回调时停止
  // D79:固定串"正在思考..."升级为等待态文案池(agent 象限,按首轮/追问分阶段,
  // seed = 本轮 prompt 取模 → 确定性可复现)。文案派生在 waiting-text.ts,用例钉在该模块。
  const waitingSpinner = createWaitingSpinner(
    buildWaitingSpinnerText({
      modelId: state.opts.modelId,
      prompt,
      historyLength: state.history.length,
      previousPrompt,
    }),
  );
  waitingSpinner.start();
  let firstTokenReceived = false;

  // LLM 流式输出接入 markdown 渲染器 — 累积 delta,按行喂给 markdown 渲染器
  const mdRenderer: MarkdownRenderer = createMarkdownRenderer();
  let pendingLine = '';

  // P2-2 恢复 drain 机制:从 InterjectionBuffer 弹出所有 pending,供 runToolLoop 循环内注入
  // 替代原 `() => []` 禁用代码:agent 循环内每轮调一次 drain,interjection 内容追加到 messages
  const drainInterjections = createDrainInterjections(state.interjectionBuffer);

  try {
    // 工具调用追踪:记录每个工具的起始时间,用于卡片显示耗时
    const toolStartTime = new Map<string, number>();
    let toolCallCount = 0;
    // W10 当前工具调用参数(onToolCall 记录,onToolResult 写入 toolLog)
    let currentToolArgsJson = '';
    // 当前工具入参对象(结果度量算 +x/-y 需要真实 args,不能用 '(无参数)' 反解)
    let currentToolArgs: Record<string, unknown> = {};
    // 当前工具运行中的 spinner(每个工具独立)
    let currentToolSpinner: Spinner | null = null;
    // 差距①(2026-11-13):本轮发送的稳定输入 ID(共享 createInputId 生成,端内不造第二源)。
    // 一次用户提交只生成一次 —— 重连重发沿用同值,否则服务端会把它当成"另一条发送"。
    const cliRoundInputId = createInputId();
    /** 本轮若排过队,记下 queuedTurnId;晋升(accepted)时据此补一行"已开始执行" */
    let cliQueuedTurnId: string | null = null;
    // D113(2026-09-27)流中 diff 预览:本端工具在进程内执行,服务端 tool-delta 帧
    // 永不到达 CLI,故预览由 `runToolLoop` 在执行前本地派生(agent.ts 的发帧点紧跟
    // onToolCall、同一轮次内同步完成)。状态语义与 web/RN/小程序同形:
    // 按 toolCallId **整帧覆盖**、result 到达即清除、仅"卡片还开着"时输出。
    const previewStore = createToolDeltaPreviewStore();
    /** 已出帧、尚未落终态的预览(按 name 精确配对 result,不做位置对齐) */
    const openPreviews: Array<{ toolCallId: string; toolName: string }> = [];
    /** 最近一次 onToolCall 的工具名 —— 帧与它同一次派发内同步到达,故即本批帧的主人 */
    let lastToolCallName = '';

    // plan_updated 快照 → 实时任务状态行(agent.ts 已透传,见 RunToolLoopOptions.onPlanUpdate)
    state.statusLine.beginTurn();
    const result = await runToolLoop({
      modelId: state.opts.modelId,
      modelChannel: state.opts.modelChannel,
      ...(state.reasoningEffort ? { sampler: { reasoningEffort: state.reasoningEffort } } : {}),
      messages,
      ctx: state.ctx!,
      maxIterations: state.opts.maxIterations,
      maxParallelToolCalls: state.opts.maxParallelToolCalls,
      maxPtcToolCalls: state.opts.maxPtcToolCalls,
      maxPtcTurnCalls: state.opts.maxPtcTurnCalls,
      maxPtcConcurrentCalls: state.opts.maxPtcConcurrentCalls,
      maxPtcScopeCalls: state.opts.maxPtcScopeCalls,
      maxPtcScopeConcurrentCalls: state.opts.maxPtcScopeConcurrentCalls,
      maxPtcPriorityAging: state.opts.maxPtcPriorityAging,
      maxPtcBindingTimeoutMs: state.opts.maxPtcBindingTimeoutMs,
      maxPtcTurnConcurrentCalls: state.opts.maxPtcTurnConcurrentCalls,
      toolExecutorKind: state.opts.toolExecutorKind,
      ptcRetained: state.opts.ptcRetained,
      ptcOsSandbox: state.opts.ptcOsSandbox,
      ...(state.opts.ptcOsSandboxRoot === undefined
        ? {}
        : { ptcOsSandboxRoot: state.opts.ptcOsSandboxRoot }),
      sessionId: state.session?.id ?? state.opts.sessionId,
      signal: controller.signal,  // P2-2 传 signal,SIGINT 触发后 runToolLoop 内部响应 abort
      // plan_updated 快照 → 实时任务状态行(agent.ts 已透传,见 RunToolLoopOptions.onPlanUpdate)
      onPlanUpdate: asPlanUpdateSink(state.statusLine),
      // D34/D39 交代帧 → 终端一行。此前该端对这两帧 0 命中:流里确实发生了"带了哪些上下文"
      // 与"上游换 key 退避重试",用户在终端里完全看不到(只会觉得卡住了)。
      onInjectionApplied: (event) => state.statusLine.noteLine(injectionNoteText(event)),
      onRetryScheduled: (event) => state.statusLine.noteLine(retryNoteText(event)),
      // #11 引用溯源:后端在 done 前一次性给全量去重后的来源,故整行替换式打印一次
      onCitations: (event) => {
        if (!event.citations.length) return
        state.statusLine.noteLine(
          citationNoteText(
            event.citations.map((x: { source: string; label: string }) => ({ source: x.source, label: x.label })),
          ),
        )
      },
      // D106 引导交代:用户中途 steer 注入生效(ai-service 已写入 messages)时终端一行。
      // 逐字段显式承接,不透传整个事件对象;steerNoteText 返回空串(空白文本/未知 phase)则不打印。
      onSteer: (event) => {
        const { phase, text } = event;
        const note = steerNoteText({ phase, text });
        if (note) state.statusLine.noteLine(note);
      },
      // 额度分档告警:网关在流首给 warning(80~95%)/critical(95~100%) 两档,本条消息照常生成,
      // 只是让用户在终端里也知道"今天快用完了"。此前该端 0 命中 —— 换 key 退避与注入都能看见,
      // 唯独额度看不见,而 CLI 用户恰恰是最容易撞上日限额的一类。
      onBudget: (event) => state.statusLine.noteLine(budgetNoteText(event)),
      // 2026-11-13:上下文自动压缩交代。此前本端对该帧 0 命中 —— 用户只会觉得
      // "回答到一半上下文突然短了",而服务端明明在 88% 阈值处压缩并告知了。
      // 出口复用 noteLine(与 onBudget / onRetryScheduled 同一族),不新立 UI。
      // 2026-11-13:子代理活动流水三帧。此前本端 0 命中 —— 派发子代理时终端一片安静,
      // 用户不知道"它在并行干活"。CLI 无卡片宿主,故每帧打一行(与 onBudget 同一出口)。
      // 2026-11-13:终端任务开始。本端此前只接 onTerminalDelta(拿输出),没接 start ——
      // 用户看到输出却不知道是哪条命令、什么时候开始的。一行交代即可,出口同 noteLine。
      // 2026-11-13:模型降级交代。换备用模型时若不交代,用户会发现"回答风格变了"
      // 却找不到原因 —— 与 onRetryScheduled 同族(都是发生了但用户看不见的事)。
      // 2026-11-13:工具汇总与委派。汇总让用户知道"这一轮调了多少次工具"(此前零交代);
      // 委派让用户知道"工具被交给别处执行了"(否则只会看到结果却不知谁干的)。
      // 出口同 noteLine 家族,不新立 UI —— CLI 本身就是终端。
      // 2026-11-13:截断交代。判据走共享助手(端内不复制"哪些值算截断"的判据)。
      onFinishReason: (event) => {
        if (isMaxTokensTruncatedFinishReason(event.finishReason)) {
          state.statusLine.noteLine(t('chat.truncation.maxLengthNotice'))
        }
      },
      onToolSummary: (event) =>
        state.statusLine.noteLine(t('ai.stream.toolSummary', { calls: event.totalCalls })),
      onToolDelegate: (event) =>
        state.statusLine.noteLine(`${event.tool_name} → ${event.session_id}`),
      onFallback: (event) =>
        state.statusLine.noteLine(t('ai.stream.fallback', { model: event.backupModel })),
      // 2026-11-13:终端任务结束。本端已接 start(哪条命令开始)与 delta(输出),
      // 唯独缺 end —— 用户看到一堆输出却不知道命令**跑完没有**、成功还是失败。
      // 这是同一族三帧里最该有的收尾交代,出口同 noteLine。
      // 2026-11-13:AI 主动提问(阻塞式)。后端流挂着等答复,不答则等到 timeout。
      // 本端把待答项挂进 pendingQuestionRef,rl.on('line') 据此把输入路由成**答案**
      // 而不是插话(见那里的分支注释 —— 排在 interjection 之前是必须的)。
      onQuestion: (q) => {
        const view: PendingQuestionForCli = {
          questionId: q.questionId,
          prompt: q.prompt,
          options: q.options,
          allowCustom: q.allowCustom,
          allowMultiple: q.allowMultiple,
        };
        pendingQuestionRef.current = view;
        state.statusLine.noteLine(t('cli.questionAsk', { prompt: q.prompt }));
        for (const opt of q.options) {
          state.statusLine.noteLine(`  ${opt.id}) ${opt.label}`);
        }
        state.statusLine.noteLine(
          q.allowCustom ? t('cli.questionAskCustom') : t('cli.questionAskHint'),
        );
      },
      // 提问结算:服务端在 answered/timeout/withdrawn/interrupted 四态都发。
      // 按 questionId **精确**清理 —— 无条件清空会把"另一条更新的提问"误清。
      // 非用户主动关闭的三态(超时/撤回/打断)若不清,提示会一直挂着等一个已失效的问题。
      onQuestionResolved: (resolved) => {
        if (pendingQuestionRef.current?.questionId === resolved.questionId) {
          pendingQuestionRef.current = null;
          state.statusLine.noteLine(t('cli.questionResolved'));
        }
      },
      onTerminalEnd: (event) =>
        state.statusLine.noteLine(t('ai.stream.terminal', { status: event.status })),
      onTerminalStart: (event) =>
        state.statusLine.noteLine(t('ai.stream.terminal', { status: event.command ?? 'start' })),
      onSubagentSpawn: (event) =>
        state.statusLine.noteLine(t('ai.stream.subagent', { phase: `${event.role} → ${event.task}` })),
      onSubagentProgress: (event) =>
        state.statusLine.noteLine(t('ai.stream.subagent', { phase: event.phase ?? 'running' })),
      onSubagentEnd: (event) =>
        state.statusLine.noteLine(t('ai.stream.subagent', { phase: event.status })),
      onCompaction: (info) =>
        state.statusLine.noteLine(
          t('chat.compactionNotice', {
            before: info.tokensBefore,
            after: info.tokensAfter,
            removed: info.removedCount,
          }),
        ),
      // 差距①(2026-11-13):发送准入回执 —— 与上面 onBudget / onRetryScheduled 同一出口
      // (statusLine.noteLine)。CLI 本身就是终端,不需要卡片宿主,所以"呈现位"本就是现成的。
      //
      // 只对**有信息量**的档位打一行:accepted 与"我发出去了"同义反复(用户已经看到自己的
      // 输入被接受);queued/rejected/duplicate 才是服务端新增的信息。
      // ⚠️ accepted 虽不打新行,但**必须收回 queued 那一行**(2026-11-13 同批修):
      // 后端在排队回合被晋升时会再发一帧 accepted,noteLine 写进去的是终端滚动区的一行,
      // 不会自己消失 —— 但 CLI 的 noteLine 是**追加式日志**,"收回"语义上不适用(已打印的
      // 行无法抹除,那是终端的物理事实)。
      // 因此本端的正确做法是:晋升时补打一行"已开始执行",让两行连起来读得通,
      // 而不是假装能擦掉历史。这与 mobile-rn 的处理同型(那边出口也是不可撤回的 toast)。
      inputId: cliRoundInputId,
      onSendAdmissionReceipt: (receipt) => {
        if (receipt.disposition === 'accepted') {
          // 只有真的排过队才补这一行,避免直通场景凭空多打一行
          if (receipt.queuedTurnId && receipt.queuedTurnId === cliQueuedTurnId) {
            cliQueuedTurnId = null
            state.statusLine.noteLine(t('streamErrors.admission.admitted'))
          }
          return
        }
        const key = `streamErrors.admission.${receipt.disposition}`
        const label = t(key)
        let text = label === key ? receipt.disposition : label
        if (receipt.disposition === 'queued' && typeof receipt.ahead === 'number') {
          text = `${text} · ${t('chat.admissionAhead', { n: receipt.ahead })}`
        }
        state.statusLine.noteLine(text)
        cliQueuedTurnId = receipt.disposition === 'queued' ? (receipt.queuedTurnId ?? null) : null
      },
      // D19(2026-09-25 接):terminal_delta 实时输出增量 —— 后端命令执行期间逐块下发
      // stdout/stderr,本端把**已完整成行**的输出打进 noteLine 家族同一出口(半行缓冲在
      // sink 内部拼接,不把正文打碎);空帧丢弃。CLI 此前对该帧 0 命中 = 静默丢帧。
      onTerminalDelta: createTerminalDeltaSink((line) => state.statusLine.noteLine(line)),
      // D151(本票接):terminal_interaction —— 命令**停住了、在等你敲一行**(与上面那条
      // "它在输出"是两件事)。此前本端对该帧 0 命中 = 静默丢帧,用户在终端里只会看到"卡住"。
      // 渲染位置仍走 noteLine 家族同一出口(CLI 本身就是终端,不需要卡片宿主);固定两行:
      // 先说"在等什么",再原样给出命令自己打的那句提示(`Password:` / `(y/n)` 这类)。
      // 措辞取共享词包 chat.terminal.*(五语言已在,不新增界面字符串);promptTail 是**内容**
      // 不是界面 chrome,故原样内插、不做本地化、也不持久化。
      // 如实登记的边界:本票只让状态**可见**。把键入送回服务端的上行通道(api-client 的
      // POST /llm/complete/stream/{sessionId}/terminal-input)在 CLI 侧尚无宿主 —— 那是另一票。
      onTerminalInteraction: (event) => {
        state.statusLine.noteLine(t('chat.terminal.waitingInput'));
        const promptTail = event.promptTail.trim();
        if (promptTail) state.statusLine.noteLine(t('chat.terminal.promptLabel', { prompt: promptTail }));
      },
      planFirst: state.opts.planFirst,
      planApproved: state.planApproved,
      planMachine: state.planMachine,
      autoApprovePlan: state.opts.autoApprovePlan,
      plugins: state.pluginRegistry,
      drainInterjections,
      // P0-C(2026-09-17) 审批门接线:REPL 交互审批回调 — LLM 提出 plan 块时弹 inquirer 确认,
      // 通过则同步 state.planApproved + PlanMachine→executing,拒绝则要求 LLM 重新规划。
      // 与 /plan approve|reject 命令共享同一状态源,避免双轨。
      onPlanApproval: async (plan) => {
        // flush 残留 markdown 行,确保 plan 展示不被代码块渲染污染
        if (pendingLine) {
          const rendered = mdRenderer.pushLine(pendingLine);
          for (const r of rendered) console.info(r);
          pendingLine = '';
        }
        console.info(chalk.cyan('\n╭─ Plan 提案(等待审批)'));
        const planContent = plan.trim();
        for (const line of planContent.split('\n')) console.info(chalk.cyan(`│  ${line}`));
        console.info(chalk.cyan('╰─'));
        // W10 结构化计划步骤卡:plan-<sessionId>.json 存在时渲染步骤视图(勾选状态一目了然)
        if (state.session) {
          try {
            const structured = new StructuredPlanStore(state.opts.workspacePath).load(state.session.id);
            if (structured && structured.steps.length > 0) {
              for (const line of renderPlanStepsCard(structured.steps)) console.info(line);
            }
          } catch {
            // 结构化计划读取失败不阻塞审批流程
          }
        }
        const { approve } = await inquirer.prompt([{
          type: 'confirm',
          name: 'approve',
          message: '是否批准该 plan 并允许执行工具?',
          default: false,
        }]);
        if (approve) {
          state.planApproved = true;
          if (state.planMachine && state.planMachine.canTransition('gather_complete')) {
            state.planMachine.transition('gather_complete', { approved: true });
          }
          console.info(chalk.green('✓ Plan 已批准,开始执行(PlanMachine: executing)'));
        } else {
          state.planApproved = false;
          if (state.planMachine) {
            state.planMachine.reset();
            state.planMachine.transition('start');
          }
          console.info(chalk.yellow('✕ Plan 已拒绝,将要求 LLM 重新规划(PlanMachine: gathering)'));
        }
        return approve;
      },
      onDelta: (delta) => {
        // 首 token 到达,停止等待 spinner
        if (!firstTokenReceived) {
          firstTokenReceived = true;
          waitingSpinner.stop();
          // 换行让 LLM 输出从新行开始
          process.stdout.write('\n');
        }
        // 流式 markdown 渲染:按 \n 切分,完整行交给 renderer,残片累积
        pendingLine += delta;
        let nlIdx: number;
        while ((nlIdx = pendingLine.indexOf('\n')) !== -1) {
          const line = pendingLine.slice(0, nlIdx);
          pendingLine = pendingLine.slice(nlIdx + 1);
          const rendered = mdRenderer.pushLine(line);
          for (const r of rendered) console.info(r);
        }
      },
      onToolCall: (name, args) => {
        // 首 token 等待 spinner 保险停止(避免与工具调用 spinner 冲突)
        if (!firstTokenReceived) {
          firstTokenReceived = true;
          waitingSpinner.stop();
          process.stdout.write('\n');
        }
        // flush 残留 markdown 行(避免代码块未闭合就进入工具卡片)
        if (pendingLine) {
          const rendered = mdRenderer.pushLine(pendingLine);
          for (const r of rendered) console.info(r);
          pendingLine = '';
        }
        toolCallCount++;
        const callId = `call-${toolCallCount}`;
        toolStartTime.set(callId, Date.now());
        // W10 记录完整参数(/tool 回看用)
        // G-701:此处曾是裸 `JSON.stringify(args)` 原文入 toolLog,`/tool`(:1267 逐行原样回显)
        // 会把「值形状不像凭据而键名是凭据语义」的明文(如 {"api_key":"abc"})整类原样打出;
        // 换走 redactObjectDeepKeyed(键名档 ∪ 形状档 ∪ 大文本档,并集非替换)。
        // G-729:但**上屏**那一份(argStr/argDisplay)当时仍是裸 JSON.stringify(args) + UTF-16
        // slice —— 卡片首行与 spinner 打的是未脱敏入参。现两份同源:projectToolArgsForScreen
        // 先脱敏、再按码点截断,上屏的那一份就是脱敏后的那一份。
        const argsView = projectToolArgsForScreen(args);
        currentToolArgsJson = argsView.redacted;
        const argDisplay = argsView.redacted === NO_ARGS_PLACEHOLDER ? chalk.dim(NO_ARGS_PLACEHOLDER) : argsView.display;
        currentToolArgs = args;
        lastToolCallName = name;
        // 活动行语言:功能名 · 对象(单一真相源 describeToolCall,禁直显英文码名)
        const activity = describeToolActivityLine({ toolName: name, args });
        const activityHead = activity.subject
          ? `${activity.title} · ${activity.subject}`
          : activity.title;
        console.info(chalk.cyan(`\n  ┌─ ${chalk.bold(activityHead)} ${chalk.dim(`#${toolCallCount}`)}`));
        console.info(chalk.cyan(`  │  ${chalk.dim('参数:')} ${argDisplay}${argsView.truncated ? chalk.dim(' (+字符 — /tool 查看)') : ''}`));
        // 启动工具运行 spinner(显示在卡片下方)
        currentToolSpinner = createToolSpinner(activity.title, argDisplay);
        currentToolSpinner.start();
        // 状态行:记录工具调用(供共享层折叠文件变更)+ "此刻在做什么"(功能名 · 对象)
        state.statusLine.recordToolCall({ toolName: name, args });
        state.statusLine.setCurrentActivity(toolActivityLabel(name, args));
      },
      // D113:文件写类工具执行前的流中预览(本端本地派生的帧批)。逐帧覆盖式入 store,
      // 渲染只读"当前累积值"—— 终端没有原地重绘(见 task-status-line.ts 的选型说明),
      // 而帧本就是累积文本,末帧即全量,故一批帧只落一次输出。
      // 长文本沿用本端既有的结果卡片截断(CARD_MAX_LINES + 「/tool 查看」提示),不新造一套。
      onToolDeltaFrames: (events) => {
        for (const evt of events) previewStore.apply(evt);
        const last = events[events.length - 1];
        if (!last) return;
        const text = pickToolDeltaPreviewText({
          running: currentToolSpinner !== null,
          preview: previewStore.get(last.toolCallId),
        });
        if (text === null) return;
        openPreviews.push({ toolCallId: last.toolCallId, toolName: lastToolCallName });
        const card = formatToolResultForCard(text);
        console.info(chalk.cyan(`  │  ${card.text.replace(/\n/g, '\n  │  ')}`));
      },
      onToolResult: (name, success, output, display) => {
        // 停止工具运行 spinner
        if (currentToolSpinner) {
          currentToolSpinner.stop();
          currentToolSpinner = null;
        }
        const callId = `call-${toolCallCount}`;
        // G-109:有界 display 才落库(未触发裁剪就没有第二条账要记)。写侧唯一入口
        // buildToolResultMetadata —— 它的入参结构上没有 output,全文进不了 metadata。
        if (display) {
          const meta = buildToolResultMetadata({ toolCallId: callId, toolName: name, display });
          if (meta) state.toolResultMetadata[callId] = meta;
        }
        const startTime = toolStartTime.get(callId);
        const durationMs = startTime ? Date.now() - startTime : 0;
        const durationStr = durationMs > 0 ? chalk.dim(` ${durationMs}ms`) : '';
        const icon = success ? chalk.green('✓') : chalk.red('✗');
        const statusLabel = success ? chalk.green('成功') : chalk.red('失败');
        // 结果度量:写类文件 +x -y / 读取 N 行 / 检索 N 个结果(与共享层同一口径,无度量则空)
        const resultMetric = describeToolActivityLine({
          toolName: name,
          args: currentToolArgs,
          result: output,
          status: success ? 'success' : 'error',
        }).metric;
        const metricStr = resultMetric ? chalk.dim(` · ${resultMetric}`) : '';
        // W10 卡片显示:多行截断 + diff 红绿着色 + /tool 提示;完整输出进 toolLog
        const card = formatToolResultForCard(output);
        state.toolLog.push({
          index: toolCallCount,
          name,
          argsJson: currentToolArgsJson,
          output,
          success,
          durationMs,
        });
        if (state.toolLog.length > 20) state.toolLog.shift();
        console.info(chalk.cyan(`  │  ${icon} ${chalk.dim('结果:')} ${card.text.replace(/\n/g, '\n  │  ')}`));
        console.info(chalk.cyan(`  └─ ${statusLabel}${metricStr}${durationStr} ${chalk.dim('────')}`));
        // W10 todo 常驻渲染:todo_write 成功后即时刷新勾选列表
        if (name === 'todo_write' && success) {
          const todoCtx = state.ctx ?? { workspacePath: state.opts.workspacePath };
          const todos = readTodoList(todoCtx);
          for (const line of renderTodoChecklist(todos)) console.info(line);
          // 状态行同步:todo 清单是该端现成的步骤来源
          state.statusLine.setSteps(planStepsFromTodos(todos));
        }
        // D113:tool-result 到达即清流中预览(最终 diff 以 result 为准,与三端同一条纪律)。
        // 按工具名找**第一个**仍在场的预览配对,不按位置 —— 一次调用没出帧就不会入队,
        // 位置对齐会整体错位一格(同 stream-tool-ledger 拒绝按下标对齐的理由)。
        const previewIdx = openPreviews.findIndex((p) => p.toolName === name);
        if (previewIdx !== -1) {
          const [settled] = openPreviews.splice(previewIdx, 1);
          if (settled) previewStore.clear(settled.toolCallId);
        }
        // 状态行:回填工具结果(决定 +x/-y 是否可信)并刷新输出
        state.statusLine.recordToolResult(name, success, output);
      },
      onError: (err) => {
        // 错误卡片化:╭─ ERROR ╮ 边框 + 红色高亮
        if (currentToolSpinner) {
          currentToolSpinner.stop();
          currentToolSpinner = null;
        }
        // D113:流中断/工具报错时预览一并清 —— 留在屏上的"将要写入什么"若没有对应的
        // result 交代,会被读成"已经写成这样了",与"失败必须响"是同一条禁令的反面。
        previewStore.clearAll();
        openPreviews.length = 0;
        const msg = typeof err === 'string' ? err : String(err);
        const cardLines = renderErrorCard(msg, {
          title: 'Agent 错误',
        });
        for (const line of cardLines) console.error(line);
        // G-152:错误必须带出口。终端形态没有"重试按钮",出口就是把上一条提问递到用户手上
        // (readline 的 ↑ 历史是本端现成能力,此前只是没说)。
        console.error(chalk.dim(`  ${t('cli.retryHint')}`));
      },
    });

    // LLM 输出结束 — flush 残留 markdown(未闭合代码块等)
    if (!firstTokenReceived) {
      // 整个 sendToAgent 期间没有 delta(纯工具调用),停止 spinner
      waitingSpinner.stop();
    } else {
      // flush 最后一行(未带 \n 的残片)
      if (pendingLine) {
        const rendered = mdRenderer.pushLine(pendingLine);
        for (const r of rendered) console.info(r);
        pendingLine = '';
      }
      const flushed = mdRenderer.flush();
      for (const r of flushed) console.info(r);
      console.info('');  // 收尾空行
    }

    state.agentRunning = false;

    // G-632:结果落地前的代际比对。解算在飞期间 /fork、/branch、/sessions resume
    // 任一装配成功都会使代数 +1;此处代数不等 ⇒ 本轮结果作废 —— 不 push 进
    // state.history、不 saveSession,绝不把旧分支的答复写进新分支的会话/账本。
    // 作废必须可观测:计数(recordSupersededBranchResult 内)+ 下面这行日志,不许静默丢。
    if (!isBranchGenerationCurrent(result.branchGeneration)) {
      const supersedeNote = recordSupersededBranchResult(result.branchGeneration, {
        sessionId: state.session?.id ?? state.opts.sessionId,
      });
      console.info(chalk.yellow(supersedeNote));
    } else {
      if (result.assistantText) {
        const assistantTurn: ChatMessage = { id: randomUUID(), role: 'assistant', content: result.assistantText };
        state.history.push(assistantTurn);
        recordTreeMessage(state, assistantTurn);
      }
      if (state.session) {
        state.session.history = state.history;
        saveSession(state.session);
      }
    }
    const u = result.usage;
    const cost = u.estimatedCostUsd > 0 ? `$${u.estimatedCostUsd.toFixed(4)}` : 'plan 套餐';
    // 完成统计:分隔条 + 三段统计(轮次 / tokens / 成本)
    const sepWidth = 50;
    console.info(chalk.dim('\n' + '─'.repeat(sepWidth)));
    console.info(chalk.green(`✨ 完成 · ${result.stopReason}`));
    const statsLine = [
      `${chalk.bold('轮次')} ${result.iterations}`,
      `${chalk.bold('tokens')} ${u.totalTokens}`,
      `${chalk.bold('成本')} ${cost}`,
    ].join(chalk.dim('  │  '));
    console.info(`  ${statsLine}`);
    if (u.promptTokens > 0 || u.completionTokens > 0) {
      console.info(chalk.dim(`  prompt ${u.promptTokens} + completion ${u.completionTokens}`));
    }
    console.info(chalk.dim('─'.repeat(sepWidth) + '\n'));
  } catch (err) {
    // sendToAgent 整体失败的兜底错误卡片化
    if (!firstTokenReceived) waitingSpinner.stop();
    const msg = errorMessage(err);
    const stack = err instanceof Error ? err.stack : undefined;
    const cardLines = renderErrorCard(msg, {
      title: '会话错误',
      kind: err instanceof Error ? err.name : undefined,
      stack,
    });
    for (const line of cardLines) console.error(line);
    console.error(chalk.dim(`  ${t('cli.retryHint')}`));
    throw err;
  } finally {
    // 状态行落终态:中止 → interrupted,其余由状态行按步骤/结果自行判定
    const aborted = state.abortController?.signal.aborted ?? false;
    state.statusLine.endTurn(aborted ? 'interrupted' : undefined);
    // P2-2 确保无论成功/失败/中止都清理 abort 状态,避免泄漏到下次 sendToAgent
    state.agentRunning = false;
    state.abortController = null;
  }

  // P2-2 循环结束后自动消费所有 pending interjection(无论优先级)
  // 改进:原逻辑只消费 high/critical,normal/low 必须等用户再发新 prompt 才会被 formatForLLM 注入
  // 现在改为:所有 pending interjection 都自动消费,用 rewindStack 快照保证可回退
  // aborted 时停止消费(避免中止后继续触发新轮次,语义对齐 SIGINT 用户意图)
  // depth 限制防止无限递归(用户连续 push 的极端场景)
  await consumePendingInterjections(
    state,
    sendToAgent,
    depth,
    5,
    (priority, content) => {
      console.info(chalk.dim(`  ↳ 自动处理 [${priority}] interjection: ${content.slice(0, 50)}`));
    },
  );

  // P3-3 Prompt Queue drain:只在顶层(depth=0)执行,避免递归时重复 drain
  // aborted 时不 drain(语义对齐 SIGINT 用户意图:用户中止后剩余队列项保留,用户可 /queue 查看)
  // D38 interruptAndRun 例外:queueInterruptOnce 标记允许 abort 后仅放行队首一项(循环顶部即清)
  if (depth === 0 && (!state.aborted || state.queueInterruptOnce)) {
    while ((!state.aborted || state.queueInterruptOnce) && state.promptQueue.size() > 0) {
      // 循环顶部即清:abort 后仅放行队首一项,后续轮次回到「中止即停 drain」原语义
      state.queueInterruptOnce = false;
      const next = state.promptQueue.dequeue();
      if (!next) break;
      const preview = next.prompt.length > 80 ? `${next.prompt.slice(0, 80)}...` : next.prompt;
      console.info(chalk.cyan(`\n▶ 执行队列 [${next.id}]: ${preview}`));
      try {
        await sendToAgent(next.prompt, state);
        state.promptQueue.complete(next.id);
      } catch {
        // sendToAgent 内部已处理错误,这里只标记完成避免无限重试
        state.promptQueue.complete(next.id);
      }
      // sendToAgent 不重置 state.aborted(只在 start 时重置),这里检查本次是否被中止
      if (state.aborted) {
        console.info(chalk.yellow(`⚠ 已中止,剩余 ${state.promptQueue.size()} 个队列项未执行(/queue 查看)`));
        break;
      }
    }
  }
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠