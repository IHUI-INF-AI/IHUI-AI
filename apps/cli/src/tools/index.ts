// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Agent 工具系统 — Tool 接口定义与工具注册器。
 *
 * 灵感来源:参考行业 Agent 框架的 tools crate 设计,融合 codex/opencode 的工具实现。
 * 简化策略(做减法):
 *   - 用 prompt engineering 让 LLM 输出结构化 tool_call 块(不依赖后端 function calling 支持)
 *   - Tool 接口最小化:name/description/parameters schema/execute
 *   - 工具注册器统一管理,支持动态注册(MCP 工具后并入)
 *   - 执行结果统一格式化(tool_result)回传给 LLM
 *   - 危险操作(dangerLevel='dangerous')执行前需用户确认
 *
 * 工具调用格式(LLM 输出):
 * ```tool_call
 * {"name":"read_file","arguments":{"path":"src/index.ts"}}
 * ```
 */

import { redactSecrets } from '../redact.js';
import {
  TOOL_EXEC_BUDGET_ABSOLUTE_FACTOR,
  TOOL_EXEC_BUDGET_SETTLE_GRACE_MS,
  resolveToolExecBudgetMs,
  type ToolExecBudget,
} from './tool-exec-budget-policy.js';
export * from './tool-exec-budget-policy.js';
import { checkFolderTrust, type FolderTrustMap } from '../sandbox/index.js';
import { evaluateFileAccess, toAclPath, announceGuardUnjudged } from '../sandbox/file-access-policy.js';
// 产品形态能力闸(goal-b49 Y3):判定本体在 @ihui/types 的 PRODUCT_FORM_CAPABILITIES(本层零判据),
// 本文件只消费 —— 形态表里关掉/未登记的能力面,在该形态下不得被启用,且**出声**(不静默丢工具)。
import { announceProductFormGate, resolveProductForm } from '../lib/product-form.js';
import { gateToolForProductForm } from './product-form-gate.js';
import { recordPathSanitize, sanitizePathArgs } from './path-arg-sanitizer.js';
// 79 号票运行时的唯一装配点(判定本体在 @ihui/types,本文件只消费).
import {
  authorizeWritePath,
  evaluateToolAxis,
  type ResolvedPermissionAxis,
} from '../sandbox/permission-axis-runtime.js';
import { observeShadowToolCall } from '../skills/allowed-tools-shadow.js';
import { checkPermissionRules, checkRulesWithLease, isAskApproval, withPermissionKeyAliases, type PermissionRules } from './permissions.js';
import { activePermissionLease } from './permission-lease.js';
import {
  enforceValidateToolArguments,
  noteEnforceRepairRejection,
  resolveToolArgValidationMode,
  shadowValidateToolArguments,
} from './argument-validation-telemetry.js';
import { formatValidationErrorsLine, resolveSchemaOrThrow, validateToolArguments } from './argument-validator.js';
// G-916424:确认窗的 permissionRequest 钩子应答出口(deny/allow/ask/modify 四形状)。
import {
  runHook,
  runPermissionRequest,
  surfaceHookOutcome,
  runPreToolCall,
  runPostToolCall,
  runWithToolHookScope,
  shouldDispatchCentralPostHook,
  toHookToolName,
} from '../hooks/index.js';
import { noteDangerousApproval } from './danger-gate.js';
import { recordApprovedInvocation } from './permission-lease.js';
import { leaseWorkspaceIdOf } from '../utils/permission-lease-flag.js';
// G-710:失败码判定的唯一出口(守门 162 OUTLET_REQUIREMENTS)—— 结构化码先决,文本只兜底且计数。
import { classifyFailureText, RETRYABLE_FAILURE_CODES, ToolError, type FailureCode } from './failure-classification.js';
// G-710:ToolError 由工具主模块递出,handler 与消费侧共享同一个构造函数(守门 162 出口契约)。
export { ToolError };
import {
  auditToolDenial,
  buildToolDenial,
  buildToolRegistrationDenial,
  denialErrorSuffix,
  type ToolCallDenial,
} from '../utils/tool-denial.js';
import { injectHostSection } from '../utils/prompt-injection-registry.js';
import { buildToolSurface, deprecationNotice, renderStablePrefix, renderToolSchema } from './tool-surface.js'
import { isToolExamplesEnabled, lookupToolInputExamples, renderToolExampleBlock } from './tool-examples.js';
import { normalizeToolName, resolveToolName, suggestToolNames } from './tool-name-resolve.js';
import { auditToolRegistrationDecision, normalizeToolRegistration, permissionDecisionForRegistration, type ToolRegistration } from './tool-registration.js';
import { BROWSER_TOOLS } from './browser.js';
import { BROWSER_PAGE_TOOLS } from './browser-page.js';
import { AI_TASK_TEMPLATE_TOOLS } from './ai-task-template-tools.js';import {
  InMemoryRegistry,
  CompoundResolver,
  wrapTool,
  ToolNotFoundError,
  type ToolRegistry,
  type ToolHandle,
} from './hub/index.js';
import {
  projectToolInputSchema,
  buildToolResultTruncationRecord,
  type ToolContractMount,
  type ToolResultBudgetContract,
  type ToolResultTruncationFacts,
  type ToolResultTruncationRecord,
} from '@ihui/types';

export interface ToolParameter {
  type: 'string' | 'number' | 'boolean' | 'array' | 'object';
  description: string;
  enum?: string[];
  items?: ToolParameter;
  properties?: Record<string, ToolParameter>;
  required?: string[];
  /**
   * P1-3(2026-11-27):字符串格式与长度约束。声明后由 argument-validator 校验
   * (pattern_mismatch / length_mismatch),并由 schema-projection 原样发射给模型 ——
   * 「怎么校验」与「模型被告知怎么填」仍然同源。非法正则不静默跳过,一律 pattern_mismatch。
   */
  pattern?: string;
  minLength?: number;
  maxLength?: number;
  /** P1-3:数值范围(闭区间),声明后由 argument-validator 校验(range_mismatch)。 */
  minimum?: number;
  maximum?: number;
  /**
   * 闭合声明(b76-14 G-998176):`false` = 该层只收已声明键(未声明键判 unknown_field);
   * 子 schema 形 = 未声明键按值类型判。**递归语义**:每一层各自声明,嵌套层由
   * argument-validator 的 checkObject 逐层执行 —— 闭集不再只是顶层那一格。
   */
  additionalProperties?: boolean | ToolParameter;
}

/**
 * 参数组约束（2026-12-01，第二十二轮）。
 *
 * 立因：`edit_file` 的 `search` / `replace` / `patch` 全不是 required —— 模型只发一个
 * `path` 也能"通过"校验，到执行期才发现没给替换内容。类型面表达不了"这两组必须二选一"，
 * 而往 schema 里加 `minLength` / `minItems` 一类结构约束会撞 A13 投影等价性（第十九轮实测
 * 判红、已回滚）。所以组约束做成**校验器自己的判据**，不进 provider schema：
 *   - 不投影 ⇒ A13 逐字节等价不受影响；
 *   - shadow 档只记账（能观测"模型有多常漏组"），enforce 档才拦；
 *   - 缺省（不声明）= 该工具的行为与引入前逐字相同。
 *
 * 语义：`anyOf` 里每组是一串字段名，组内字段必须**同时在场**（`key in args` 且不为
 * `undefined` / `null`），任意一组满足即通过。空串算"在场"——`replace: ""` 是合法的删除动作，
 * 不能因为"看着像没填"被判成漏组。
 */
export interface ToolArgGroup {
  readonly anyOf: ReadonlyArray<ReadonlyArray<string>>;
  /** 违反时回给模型的单行修复提示（只写字段名与组结构，绝不带入参值）。 */
  readonly hint: string;
}

export interface ToolSchema {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, ToolParameter>;
    required: string[];
    /** 顶层闭合声明(G-937978 起收编;嵌套层在 ToolParameter 各自声明) */
    additionalProperties?: boolean;
  };
  /**
   * 参数组约束（第二十二轮）。**只走校验器、不投影**：`resolveSchemaOrThrow` 原样带过来，
   * `projectToolInputSchema` 一个字都不输出，所以 A13 投影等价性不受影响。
   */
  argGroups?: ReadonlyArray<ToolArgGroup>;
}

/**
 * 工具结果的一小段结构化内容。`text` 是常规正文；
 * 媒体段优先给 `path`/`url`，`data` 只作为服务端原始 base64 的暂存，
 * 执行器可以在落盘后清掉它，避免 base64 进上下文。
 */
export type ToolContentBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; mimeType?: string; data?: string; path?: string; url?: string; alt?: string }
  | { type: 'audio'; mimeType?: string; data?: string; path?: string; url?: string }
  | {
      type: 'document';
      mimeType?: string;
      data?: string;
      path?: string;
      url?: string;
      name?: string;
    }
  | {
      type: 'resource_link';
      uri: string;
      name?: string;
      mimeType?: string;
      description?: string;
    };

export interface ToolResult {
  success: boolean;
  output: string;
  error?: string;
  /** P1-4 错误类型分级,供调用方/LLM 判断是否需要重试 */
  errorType?: string;
  /**
   * 结构化多段内容（MCP 2026 / 多模态工具）：text 已并入 output；
   * image/audio/document/resource_link 让宿主能落盘、预览或直接渲染，
   * 不把 base64 整块塞进 provider 文本。
   */
  content?: ToolContentBlock[];
  /**
   * 「无活动空闲超时」的结构化 context(G-426,只由执行器边界在 budget 代结算时产出):
   * 上游 subagent/runner 的 reportActivity 语义 —— 墙钟改成"每次活动重排"后,错误必须
   * 自己说明白"为什么还是被杀了":距最后一次活动多久(idleMs)、总共跑了多久(totalMs)、
   * 绝对上限是多少(absoluteCapMs),以及调用方能不能恢复/该不该自动重试。
   * 缺席 = 这条结果不是"空闲超时"代结算,不得由渲染侧从散文里猜。
   */
  timeoutContext?: ToolExecTimeoutContext;
  /**
   * 「为什么被拒」的结构化答复(可诊断化收口票):**只在拒绝路径携带**。
   * 三条闸(权限规则 / 危险工具无确认出口 / 租约摘要漂移)在这里可被测试与上层直接断言
   * (`denial.gate` × `denial.decider`),不依赖任何人读中文短句。参数只落指纹+键名。
   * 本字段不改变任何判定 —— fail-closed 语义与引入前逐字相同。
   */
  denial?: ToolCallDenial;
  /**
   * 第三十九轮：这条结果不是本次执行产出的，是幂等账本复用的上一次成功结果。
   * 结构写在这里而不是 import `tool-replay.ts` —— 那个模块反过来依赖本文件，
   * 双向 import 会在 ESM 下把类型擦除后的初始化顺序变脆。
   */
  replayed?: {
    key: string;
    tool: string;
    /** 命中的是哪把钥匙：调用 id，还是参数指纹 */
    by: 'id' | 'args';
    /** 原结果完成的时间戳 */
    at: number;
    /** 复用的是被截断过的快照（结果不全） */
    truncated: boolean;
  };
  /**
   * 该结果不是 handler 自己产出的,而是**执行链边界**在"墙钟到点"或"外层取消"时代为结算的。
   *
   * 两个用途,缺一不可:
   * 1. `executeWithRetry` 见到它**立即停止自动重试** —— 一次预算再叠一次重试等于两倍墙钟,
   *    而超时被判成"可重试"是本票要消灭的挂死形态的延长线(`timeout` 在 `isRetryableErrorType` 里是可重试档)。
   * 2. 回灌给模型的错误里因此带着"副作用不确定"的语义:本票只能让**调用方**脱身,
   *    不合作的 handler 仍在后台继续跑完(强杀子进程树属另一票 A8E-1 的范围,不在本票)。
   */
  abortedByExecBudget?: 'budget' | 'cancelled';
  /**
   * 沙箱一层自己说得出的终态(投影见 `failure-classification.ts::mapTerminalState`)。
   * 与 `abortedByExecBudget` **不是同一格**:那一枚是"执行链边界代结算",这一枚是
   * "沙箱结果自己带着 timedOut"。缺席 = 该结果没有可证的中止,不得由渲染侧猜。
   */
  terminalState?: 'timed_out';
  /** 副作用不确定的盖章:与 `terminalState` 成对出现,单独一枚不产出(`mapTerminalState` 是唯一种它的出口)。 */
  interrupted?: true;
  /**
   * handler 的**自述事实**(G-720):这次读取/输出相对源内容截到哪了、按哪档策略。
   * 只有两枚字节数与策略,没有 `truncated` 结论位 —— 结论不由被截的那一方宣布。
   * 本字段在结果离开执行器边界时**被移除**(见 `normalizeToolResultTruncation`),
   * 所以下游没有读到它的机会,也就没有"半条账被当成结论读"的形态。
   */
  truncationFacts?: ToolResultTruncationFacts;
  /**
   * 「被截断」的类型化账目(G-720),**只由执行器边界产出**:
   * `executeWithinExecBudget` 把 handler 事实推导成它,`applyToolResultBudget` 产出/归并自己施加的裁剪。
   * 缺席 = 这条结果没有可证的截断;不得由渲染侧从散文里猜(与 `terminalState`/`interrupted` 同一条纪律)。
   * 三条口径见 `packages/types/src/tool-contract.ts` 的 `ToolResultTruncationRecord`。
   */
  truncation?: ToolResultTruncationRecord;
  /**
   * 「给人看的」有界投影(G-816039 三投影拆分)。三投影各自有界且互不代替:
   * 给模型的 = `output`(字节语义一字不动);落库账目 = `truncation`(四数);
   * 给人看的 = 本字段 —— **只在结果被预算裁剪时产出**(未裁剪时三投影本就同文,不造重复载荷)。
   * 它保存被 `output` 裁掉的那一段(受自身上限 `TOOL_RESULT_DISPLAY_LIMIT_BYTES` 管),
   * 超限置 `truncated` 并按上限截断 —— 全文不得借 display 之名整块进 metadata。
   * display 不是 output 的替代品:把喂模型的换成 display 正是上游注释点名要避免的方向。
   */
  display?: ToolResultDisplay;
  /**
   * G-109 三条独立投影之「给模型的」那一维:按 `TOOL_RESULT_MODEL_CONTENT_BUDGET_BYTES`
   * (100_000 B)截断后的内容。**`output` 的字节语义一字不动**(票面反向锁:装配前后
   * `output` 逐字同形),本字段只是新增的有界读法;新增读取方读本字段,旧调用方读
   * `output` 不受影响。截断时正文头部带 ASCII 注记,点明 truncated 结论与
   * original/returned/budget 三枚数字。
   */
  modelContent?: string;
  /**
   * G-109 三条独立投影之「落库的」那一维:`display` 全文 + serialization 四数
   * (truncated/originalBytes/returnedBytes/budgetStrategy)+ artifactPath。
   * 结构上**没有** content/output 字段 —— 全文进不了落库面(见 `ToolResultPersistence`)。
   */
  persistence?: ToolResultPersistence;
  /**
   * handler 自述的**结构化载荷**(browser-page 一族:`browser_page_snapshot` 的
   * `{scope, counts, handles}`、动作结果的 `{sideEffect, sideEffectReason, detail}`)。
   *
   * 这些 handler 早就把它随结果一起返回,只是此前没有在契约面声明 —— 于是调用方(含测试)
   * 只能靠断言才读得到,而"契约里没有"看起来又像"运行时也没有"。此处按事实补齐:
   * 仍可缺席,存在时也只是 opaque map,渲染侧不得据此臆造语义。
   */
  data?: Record<string, unknown>;
  /**
   * handler 产出的完整内容落盘路径(artifact,如 result-envelope 的 `relativePath` 口径)。
   * 只做原样搬运进 `persistence.artifactPath`,不臆造路径;缺席 = 没有可回捞的全文。
   */
  artifactPath?: string;
}

/** display 投影的自身上限(对齐上游 result-display 的"独立于 provider content 单独限长"):200 KiB。 */
export const TOOL_RESULT_DISPLAY_LIMIT_BYTES = 200 * 1024;

/** G-109 模型侧内容预算:**独立于 display**,100_000 B(上游 tool-result 的 model content 预算)。 */
export const TOOL_RESULT_MODEL_CONTENT_BUDGET_BYTES = 100_000;

/**
 * G-109 display 侧独立限长(对齐上游 result-display:hunk 8 / 行 160 / 字段 4·16 KiB / 图
 * 200 KiB·2 张)。本端 ToolResult 只有**文本**一种载荷:行数上限 160 直接生效;字段预算
 * 4 × 16 KiB 折成文本总量上限;hunk 与图片两档在文本面上无可施加对象,200 KiB 仍是总天花板
 * (`TOOL_RESULT_DISPLAY_LIMIT_BYTES`)。这些上限**只**管 display,不回灌模型侧。
 */
export const TOOL_RESULT_DISPLAY_LINE_LIMIT = 160;
export const TOOL_RESULT_DISPLAY_FIELD_COUNT = 4;
export const TOOL_RESULT_DISPLAY_FIELD_BYTES = 16 * 1024;
export const TOOL_RESULT_DISPLAY_TEXT_BUDGET_BYTES =
  TOOL_RESULT_DISPLAY_FIELD_COUNT * TOOL_RESULT_DISPLAY_FIELD_BYTES;

/**
 * 「无活动空闲超时」的错误 context(G-426)。三枚数字 + 两枚标记,全部由执行器边界在
 * 触发那一刻测算后写死进结果(不是渲染侧现算 —— 那会迟到):
 *   - `idleMs`:距最后一次 `reportExecActivity` 的毫秒数;从未报告过 ⇒ 全程时长(与旧墙钟同语义)。
 *   - `totalMs`:从执行开始到触发瞬间的总时长。
 *   - `absoluteCapMs`:绝对上限 = budget × `TOOL_EXEC_BUDGET_ABSOLUTE_FACTOR`(防无限续命的兜底)。
 *   - `recoverable: true`:调用方已脱身、系统完好,可以继续(例如收窄任务重新派发)。
 *   - `retryable: false`:**自动**重试等于把同一次挂死再跑一遍(与 `abortedByExecBudget`
 *     阻断 executeWithRetry 重试的既有纪律同一条理由,见上文字段注)。
 */
export interface ToolExecTimeoutContext {
  idleMs: number;
  totalMs: number;
  absoluteCapMs: number;
  recoverable: boolean;
  retryable: boolean;
}

/**
 * display 投影的形状(G-816039):`text` 是有界的人读视图;三枚数字与 `truncated` 结论位
 * 与上游 tool-part-metadata 存的 serialization 四数(truncated/originalBytes/returnedBytes/
 * budgetStrategy)同形 —— 一次裁剪的两本账(`truncation` 管模型侧、本记录管 display 侧)各自成立。
 */
export interface ToolResultDisplay {
  text: string;
  /** display 自身被截断的结论位(只置 true,不写 false 噪音 —— 与 `truncation.truncated` 同一口径) */
  truncated?: true;
  originalBytes: number;
  returnedBytes: number;
  budgetStrategy: 'truncate';
}

/**
 * 落库投影的形状(G-109):`display` 全文 + serialization 四数 + artifactPath。
 *
 * 刻意**没有** `content`/`output`/`modelContent` 这类模型侧全文字段 —— "把全文写进落库"
 * 在类型上不可表达。`display` 自身已由 `TOOL_RESULT_DISPLAY_*` 限长,所以落库面不会
 * 借 display 之名整块装下原始全文。形状与 `@ihui/types` 的 `ToolResultDisplaySource`
 * 同族(那里是写侧最小面,这里是端内结果上的完整投影)。
 */
export interface ToolResultPersistence {
  display: string;
  truncated: boolean;
  originalBytes: number;
  returnedBytes: number;
  budgetStrategy: 'truncate';
  artifactPath?: string;
}

/**
 * 一等工具面。
 *
 * `ToolContractMount`(packages/types/src/tool-contract.ts,A13 第一阶段)带一个**可选** `contract`,
 * 本票只让 Tool 承接契约类型,**不改任何缺省行为**:`dangerLevel` 的缺省语义仍是"按只读处理",
 * 四个既有消费者(clawdbot/permission-guard、routes/agent-runtime、ai-service/agent_engine、
 * 本端 commands/agent)一律未动。翻缺省("未声明即按最危险处理")是行为变更 —— 用户侧表现为
 * "昨天能跑今天全要批准",必须单独一票逐点复核后再做。
 *
 * 第二阶段的输入(2026-09-25 立项时实测,数字会随仓库推进漂移,**复测为准**:
 * `node scripts/check-tool-contract-declared.mjs --flip-audit`):
 *   - 契约缺席的工具字面量:102 个 —— 若把判定源整体换成 `mayWriteWorkspace`,这 102 个全部按不可信处置;
 *   - 其中**连 dangerLevel 都没写**的:16 个 —— 今天靠"缺省按只读"放行,翻缺省后立刻变成要批准。
 *   所以补档顺序应是:先给 16 个显式 dangerLevel/contract,再谈翻缺省。
 */
export interface Tool extends ToolContractMount {
  name: string;
  description: string;
  parameters: Record<string, ToolParameter>;
  required: string[];
  /** 危险级别:read(只读,默认)/ write(写入)/ dangerous(危险,需用户确认) */
  dangerLevel?: 'read' | 'write' | 'dangerous';
  /**
   * 工具注册三段式(2026-11-26 第八轮):approval / decorate / publish。
   * 缺省(省略)= 既有行为逐字节不变;声明后由 executeToolCall 与 subagent 过滤面消费。
   * 详见 `tools/tool-registration.ts` 头注。
   */
  registration?: ToolRegistration;
  /**
   * 单次执行的墙钟预算声明(缺省 = 用 `TOOL_EXEC_BUDGET_DEFAULT_MS`)。
   * 唯一解释器是 `resolveToolExecBudgetMs()`,唯一应用点是 `executeWithinExecBudget()`。
   * 结构性不可打断用 `notInterruptible` 形态,**必须带 reason**,且不得改用 `*-exempt:` 注释
   * (那条通道属守门 108 的"到期豁免账",蹭它就是给一道没有寿命的豁免开后门)。
   */
  execBudget?: ToolExecBudget;
  /**
   * 注册归属(2026-09-28 拍板,治"MCP 同名互相静默顶掉"):
   * 内建省略即视为 `'builtin'`,MCP 工具写成 `mcp:<serverName>`。
   * 注册表按它判冲突 —— 跨归属同名一律拒绝后到者并报名,同归属重连刷新允许覆盖
   * (否则 MCP 重连会留下一条指向已死连接的旧工具,那比原来的静默顶掉更糟)。
   */
  registrationOwner?: string;
  /**
   * 工具改名前的旧名(改名安全:allow/deny 需**新旧两名并查**)。
   *
   * 立因:MCP 工具从裸名 `web_search` 改为两轴名 `mcp__<server>__web_search` 后,
   * 用户升级前保存的 `--disallowed-tools web_search` 记的是**旧名** —— 权限判定若只查
   * 新名,那条黑名单会**静默失效并放行**(与上游 "改名时新旧两名并查 allow/deny" 同型)。
   * 内建工具无改名历史,省略。
   */
  nameAliases?: string[];
  /**
   * 逐工具 strict 声明位(G-464:provider 约束解码**资格**,不是命令)。
   * 语义对齐上游 contracts/tools/contract.ts:174-180:声明了也只是"有资格走 provider 的
   * 结构化/约束解码";是否真带 strict 下发由 adapter 按 provider/model 决定,strict 面
   * 表达不了的关键字(值约束一类)由消费方折进 description 后剥离。
   * 唯一消费方:`toolsToProviderSchema()`(与本位**同笔**引入 —— 有声明零消费者是守门 121
   * 禁的型)。收窄位置:全局资格开关 `useNativeTools`(commands/agent)之上的**逐工具**收窄,
   * 全局没开原生 tools 时本位无效果;开了也只影响显式声明的这一枚。
   * 缺省(省略)= 现状逐字不变。
   */
  strictSchema?: boolean;
  /**
   * Tool Use Examples（2026-11-30）：只由 `registerTools` 从 `tool-examples.ts` 注入，
   * 工具定义本身不写。语义 = 「什么时候该填哪个可选参数」的少量范式，
   * 消费方两处：`toolsToProviderSchema()`（折进 description，所有厂商都吃）与
   * `renderToolSchema()`（prompt 模式与 tool_search 命中后返回）。
   * 缺省（省略）= 逐字节回到未引入示例前的行为。
   */
  inputExamples?: ReadonlyArray<{ readonly when: string; readonly input: Readonly<Record<string, unknown>> }>;
  /**
   * 参数组约束（第二十二轮）：声明"这些字段必须成组出现，任意组满足即通过"。
   * 唯一消费方是 `argument-validator` 的 `runValidation`；不进 provider schema，
   * 也不进 description —— 遵守的是"校验器能判、投影面不动"这条线（A13 之后立的）。
   * 缺省（省略）= 该工具行为与引入前逐字相同。
   */
  argGroups?: ReadonlyArray<ToolArgGroup>;
  /**
   * 延迟装载自述位(2026-11 拍板):true = 参数 schema 默认不进常驻 prompt,只进延迟目录,
   * 由 `tool_search` 按需揭示;false = 强制常驻。
   * 缺省(省略)= 交给 `tools/defer-policy.ts` 按名字族判断 —— 注册点不必逐个改,
   * 个别工具需要破例时在这里显式声明。`dangerous` 级工具即便声明 true 也仍常驻
   * (危险动作必须让模型直接看到参数,不得先检索再确认)。
   */
  deferLoading?: boolean;
  /**
   * 第四十二轮：弃用声明。声明了的工具**默认不进常驻面**（仍留在 `tool_search` 目录里、
   * 仍可被显式调用），目录行会标出建议的替代工具。目的是不让旧工具长期占着最显眼的
   * 位置、把新工具挡住 —— 但也不硬删（硬删会打断正在依赖旧工具的工作流）。
   */
  deprecation?: {
    since?: string;
    replacement?: string;
    reason?: string;
  };
  execute(args: Record<string, unknown>, ctx: ToolContext): Promise<ToolResult>;
}

// ==================== 工具执行墙钟预算与取消下发 ====================
// W4-14:策略常量/类型/解析已独立到 tool-exec-budget-policy.ts;本文件只保留应用点。

const NOOP_UNLINK = (): void => undefined;

/**
 * 父 → 子单向 link,并**返回真正解绑的闭包**。
 *
 * 三条都不可省:
 * - 父已 aborted ⇒ 立刻 abort 子再返回(否则子控制器永远等不到这次取消);
 * - 返回值必须 `removeEventListener` ⇒ 否则每枚工具调用在长会话的父 signal 上留一个永不释放的监听器;
 * - 透传 `parent.reason` ⇒ 取消原因不得在链路中途被换成无意义的 Error。
 */
export function linkAbortSignal(
  parent: AbortSignal | undefined,
  child: AbortController,
): () => void {
  if (!parent) return NOOP_UNLINK;
  if (parent.aborted) {
    child.abort(parent.reason);
    return NOOP_UNLINK;
  }
  const relay = (): void => child.abort(parent.reason);
  parent.addEventListener('abort', relay, { once: true });
  return () => parent.removeEventListener('abort', relay);
}

/**
 * 到点/取消时代为结算的失败结果。
 *
 * 文案刻意用 ASCII:这两条是**新增**的运行时字面量,守门 70(硬编码中文基线棘轮)按
 * "该文件在 HEAD 自身的命中数"给额度,新写一行中文界面文案就是凭空+1 红(实测本文件
 * 38 > 基线 33 就是这两条买来的)。正解本是走 `t()` + 语言包,但 cli 的语言包不在本票
 * 文件清单内(§11 的"只允许以下文件");而这两串的消费方是**模型**不是终端用户界面,
 * 走英文零信息损失。将来要给用户看,再连 i18n 一起做,不得反过来把中文塞回来消红。
 */
function execBudgetResult(
  toolName: string,
  kind: 'budget' | 'cancelled',
  budgetMs: number | undefined,
  timeoutFacts?: { idleMs: number; totalMs: number; absoluteCapMs: number },
): ToolResult {
  if (kind === 'budget') {
    const limitLabel = budgetMs === undefined ? 'not-configured' : `${budgetMs}ms`;
    // G-426:idle/total 只在触发那一刻测算(调用方传入),让错误自己说明"杀的是空闲不是墙钟进度"。
    const idleLabel = timeoutFacts
      ? ` No activity for the last ${timeoutFacts.idleMs}ms (total ${timeoutFacts.totalMs}ms, absolute cap ${timeoutFacts.absoluteCapMs}ms).`
      : '';
    return {
      success: false,
      output: '',
      error:
        `Tool ${toolName} exceeded its execution budget (${limitLabel}) and was aborted.` +
        `${idleLabel} Side effects MAY already have happened - abort only releases the caller, ` +
        `the handler may still be running in background. Verify on-disk / remote state before retrying.`,
      errorType: 'timeout',
      abortedByExecBudget: 'budget',
      ...(timeoutFacts
        ? {
            timeoutContext: {
              idleMs: timeoutFacts.idleMs,
              totalMs: timeoutFacts.totalMs,
              absoluteCapMs: timeoutFacts.absoluteCapMs,
              recoverable: true,
              retryable: false,
            },
          }
        : {}),
    };
  }
  return {
    success: false,
    output: '',
    error:
      `Tool ${toolName} was cancelled by the outer scope (user interrupt or parent task stopped). ` +
      `Side effects are indeterminate - do NOT assume nothing happened.`,
    errorType: 'cancelled',
    abortedByExecBudget: 'cancelled',
  };
}

/**
 * 「被截断」账目的**唯一推导点**(G-720):把 handler 自述的 `truncationFacts` 换成结论字段
 * `truncation`,并把事实字段摘干净(结果离开本边界后不该再带着半条账)。
 *
 * 为什么推导住在这里而不是让 handler 自己写 `truncated`:那枚布尔是**结论**,而结论只能由
 * 两条字节数的大小关系得出 —— 由被截的那一方宣布,谎报与漏报在账面同形且无从复核。
 *
 * 三条不变量(各有测试钉住):
 *  1. 没有 `truncationFacts` ⇒ **返回同一对象引用**(零回归;既有"逐字节原样返回"的承诺不被动);
 *  2. 事实算不出这笔账(字节数非法 / 自相矛盾 / 策略不在值域)⇒ 只摘掉事实字段,**不产任何断言**;
 *  3. 算得出 ⇒ `truncated` 仅当 `returnedBytes < originalBytes` 时为 `true`,未截时该键**整块缺席**
 *     (绝不写 `false` 噪音)。
 */
export function normalizeToolResultTruncation(result: ToolResult): ToolResult {
  if (result.truncationFacts === undefined) return result;
  const stripped: ToolResult = { ...result };
  delete stripped.truncationFacts;
  const record = buildToolResultTruncationRecord(result.truncationFacts);
  return record ? { ...stripped, truncation: record } : stripped;
}

/**
 * 工具执行的**唯一**墙钟/取消应用点。
 *
 * @param tool 只需 name + execBudget(hub 路径拿不到本地 Tool 对象,按默认档走)
 * @param ctx  工具上下文,`ctx.signal` 是外层取消的来源
 * @param run  真正的执行体;收到的 signal 是"父取消 ∪ 预算到点"的合成信号,可能为 undefined;
 *        第二形参 `reportActivity` 是本执行窗的活动上报口(G-426),非空时调用即把空闲窗
 *        重排回完整 budget(没有工具调用它时行为与旧墙钟逐字同形)
 *
 * 覆盖面如实登记:只包 handler 本身。`confirmDangerous` 的等待发生在 `executeToolCall` 里、
 * 本函数之外 ⇒ 用户思考时间不计入预算(这是对的,否则"用户还没点确认"会被系统判成工具超时)。
 *
 * G-426 语义(对齐上游 subagent/runner 的 reportActivity):预算定时器从"单次墙钟"改为
 * "每次活动重排" —— 仍在推进的慢 handler(典型:子代理 loop)不再被杀,真正卡死的才会超时;
 * 另设**从开始计时的绝对上限** budget × TOOL_EXEC_BUDGET_ABSOLUTE_FACTOR 兜底,防无限续命。
 * 从未上报活动的执行与改前完全同形(单次 setTimeout 到点即杀)。
 */
export async function executeWithinExecBudget(
  tool: Pick<Tool, 'name' | 'execBudget'>,
  ctx: ToolContext,
  run: (signal: AbortSignal | undefined, reportActivity?: () => void) => Promise<ToolResult>,
): Promise<ToolResult> {
  const parentSignal = ctx.signal;
  if (parentSignal?.aborted) {
    // 提前拒绝:取消已经发生 ⇒ 一次 handler 都不该调
    return execBudgetResult(tool.name, 'cancelled', undefined);
  }
  const budgetMs = resolveToolExecBudgetMs(tool);
  if (budgetMs === undefined && !parentSignal) {
    // 零回归路径:结构性豁免且无外层信号 ⇒ 与改前逐字同形(不建 controller、不建 timer)。
    // 截断账目仍要推导 —— 但 normalize 在无事实时返回**同一对象引用**,所以"原样返回"没有被削弱。
    return normalizeToolResultTruncation(await run(undefined));
  }

  const controller = new AbortController();
  const unlinkParent = linkAbortSignal(parentSignal, controller);
  let budgetTimer: NodeJS.Timeout | undefined;
  let absoluteTimer: NodeJS.Timeout | undefined;
  let graceTimer: NodeJS.Timeout | undefined;
  let trigger: 'budget' | 'cancelled' | undefined;
  // G-426:活动基线。undefined = 从未上报活动 ⇒ 触发时 idleMs 退化为全程时长(旧墙钟语义)。
  let lastActivityAt: number | undefined;
  const startedAt = Date.now();

  try {
    return await new Promise<ToolResult>((resolve, reject) => {
      let settled = false;
      const settle = (r: ToolResult): void => {
        if (settled) return;
        settled = true;
        // 结算口 = 截断账目的推导口(G-720):handler 事实与边界代偿结果都只从这里出去,
        // 所以"离开本边界的结果一律不带半条账"这一条只有一个落点,不必在每条分支各写一遍。
        resolve(normalizeToolResultTruncation(r));
      };
      // handler **自己抛的错原样冒泡**(不代偿成 ToolResult):`executeToolCall` 的 hub 分支靠
      // `err instanceof ToolNotFoundError` 决定要不要回落到本地注册表,把它包成结果会让那条
      // fallback 静默失效;而 `executeWithRetry` 的 catch 已经在做同样的转换,这里不需要重复。
      const settleReject = (err: unknown): void => {
        if (settled) return;
        settled = true;
        reject(err);
      };
      // 一次故障只产出一条结论:trigger 与 settled 是同一件事的两道闸(前者定性质,后者防双结算)
      const enterGrace = (kind: 'budget' | 'cancelled'): void => {
        if (trigger) return;
        trigger = kind;
        // G-426:idle/total 在触发瞬间定格,随宽限后的代结算结果一起出去
        const at = Date.now();
        const timeoutFacts =
          kind === 'budget' && budgetMs !== undefined
            ? {
                idleMs: lastActivityAt === undefined ? at - startedAt : at - lastActivityAt,
                totalMs: at - startedAt,
                absoluteCapMs: budgetMs * TOOL_EXEC_BUDGET_ABSOLUTE_FACTOR,
              }
            : undefined;
        controller.abort(new Error(`ihui:exec-${kind}:${tool.name}`));
        graceTimer = setTimeout(
          () => settle(execBudgetResult(tool.name, kind, budgetMs, timeoutFacts)),
          TOOL_EXEC_BUDGET_SETTLE_GRACE_MS,
        );
      };
      // G-426:活动上报口 —— 每次真实推进(工具调用进度/流式输出)都把空闲窗重排回完整 budget。
      // trigger/settle 已落定后的一律忽略:宽限期与结算后不存在"续命"。
      const reportActivity =
        budgetMs === undefined
          ? undefined
          : (): void => {
              if (trigger !== undefined || settled) return;
              lastActivityAt = Date.now();
              if (budgetTimer !== undefined) clearTimeout(budgetTimer);
              budgetTimer = setTimeout(() => enterGrace('budget'), budgetMs);
            };
      if (budgetMs !== undefined) {
        budgetTimer = setTimeout(() => enterGrace('budget'), budgetMs);
        // 绝对上限:从开始计时,不随活动重排 —— 持续活动的执行最多活 budget × FACTOR。
        absoluteTimer = setTimeout(
          () => enterGrace('budget'),
          budgetMs * TOOL_EXEC_BUDGET_ABSOLUTE_FACTOR,
        );
      }
      // 父取消经 linkAbortSignal 到达本 controller;预算到点也会 abort 本 controller,
      // 但那时 trigger 已被置为 'budget',所以不会二次产出一条"已取消"(归因分叉是这条的坏状态)。
      controller.signal.addEventListener('abort', () => enterGrace('cancelled'), { once: true });
      // 用 async IIFE 包一层:handler **同步抛错**也必须走同一条结算路径,否则 timer 与
      // 父 signal 上的监听器都留在那儿(本函数是 async,同步抛错会直接冒泡,finally 拿不到机会)。
      void (async () => run(controller.signal, reportActivity))().then(settle, settleReject);
    });
  } finally {
    if (budgetTimer) clearTimeout(budgetTimer);
    if (absoluteTimer) clearTimeout(absoluteTimer);
    if (graceTimer) clearTimeout(graceTimer);
    unlinkParent();
  }
}


/**
 * 危险操作确认回调的**显式契约**(类型单源;`ToolContext.confirmDangerous` 必须用它)。
 *
 * 契约三条(判定单源 = `resolveDangerousConfirmation`;验收 = `tests/danger-confirm-contract.test.ts`):
 *   - 回调在场 ∧ resolve(true)  ⇒ 放行,并记一笔 `noteDangerousApproval`;
 *   - 回调在场 ∧ resolve(false) ⇒ 拒绝,归因 `user-declined`(人真拒了);
 *   - 回调缺席                  ⇒ 拒绝,归因 `no-confirmation-channel`(宿主没接确认渠道),
 *                                **不是**"没人应答 = 默许"。
 * 第三格是安全默认:本类型故意保持**可选**(既有 4 处构造点不强制提供),但"缺席"只能落拒绝 ——
 * `ctx.allowDangerous` 是影子披露字段,不参与本契约的判定(见下方同名注释)。
 */
export type DangerousConfirmationCallback = (
  tool: Tool,
  args: Record<string, unknown>,
) => Promise<boolean>;

/**
 * 确认回调契约的三种可观测结局(测试面按 `kind` 断言,不从布尔反推"到底有没有渠道")。
 * 互斥且必居其一:任何一次 dangerous 调用只能落在其中一档。
 */
export type DangerousConfirmationOutcome =
  | { readonly kind: 'approved'; readonly via: 'callback' }
  | { readonly kind: 'declined'; readonly via: 'callback' }
  | { readonly kind: 'no-channel'; readonly via: 'absent' };

export interface ToolContext {
  workspacePath: string;
  /**
   * 外层取消信号(Ctrl-C / 父任务停止),由 `executeWithinExecBudget()` 读取并**继续下发**给
   * handler 与被 link 出来的子 controller。
   *
   * 为什么不是可选形参了还留 `?`:`commands/agent.ts` 构造 ctx 的那一处(以及 hub 适配器、
   * server/agent-core 等 4 处构造点)不在本票文件清单内,收紧成必填会在别人的文件上产红。
   * 所以本票装的是"接收端 + 下发端"两段；父级注入那一行已由 `commands/agent.ts#runToolLoop`
   * 补上（G-424：`opts.signal` 派生进 ToolContext）。没传 signal 的调用点（部分 headless /
   * 服务端宿主）仍靠墙钟预算兜底 —— 它不依赖父信号，挂死已被收口。
   * 守门 `scripts/check-tool-exec-budget.mjs` 的 S2 继续按 HEAD 棘轮点名，不会静默。
   */
  signal?: AbortSignal;
  /**
   * TaskPrepare 的已授权源根。任务副本模式下 `workspacePath` 指向副本，
   * 这里仍指向真实源工作区；run_command 用它维持宿主连接，避免因切换 cwd
   * 而重建宿主、把已经创建的任务副本丢掉。
   */
  workspaceRoots?: readonly string[];
  /**
   * 本会话显式追加的工作根(CLI `--add-dir`,可重复)。与 `workspaceRoots` 分开:
   * 后者是 TaskPrepare 的源根,本字段是操作员逐次授权;写类工具仍走
   * `authorizeWritePath`,不是拿到本字段就免审。
   */
  additionalRoots?: readonly string[];
  /**
   * 宿主 TaskPrepare 的任务 id。存在时，文件写入必须经宿主 `service/FileWrite`
   * 落到任务副本；缺省表示普通工作区直写路径（尚未迁移）。
   */
  taskWorkspaceId?: string;
  /**
   * 当前会话 id（W4-08 三段式审计的 `PermissionDecision.sessionId` 来源）。
   * 由 runToolLoop 从 `opts.sessionId` 注入；缺省 undefined，审计用 `unbound` 明确标注，
   * 不伪造一个看似真实的会话号。
   */
  sessionId?: string;
  /**
   * 同一工具循环内稳定的已读状态作用域名。
   *
   * `executeWithinExecBudget` 会把 ctx 浅拷贝后再交给工具（加 signal / 活动上报口），
   * 对象身份逐次变化；read_file 的已读状态若只按对象存 WeakMap，write_file 的读后写
   * 校验将永远看不到“刚读过”。由 runToolLoop 每次 run 注入一个稳定值（sessionId 或
   * 随机 run id），嵌入式调用可自填；缺省时退化为按 ctx 对象隔离。
   */
  readFileStateKey?: string;
  /**
   * 当前 agent 回合 id（W4-06 幂等双键之一）。由 `runToolLoop` 从 turnTrace 注入；
   * 嵌入式调用缺省时消费方退化为进程级稳定值，绝不每次随机。
   */
  turnId?: string;
  /**
   * 当前工具调用 id（W4-06 幂等双键之二）。`executeToolCall` 按被执行的
   * `ParsedToolCall.id` 克隆上下文注入，并发批次之间互不串号。
   */
  toolCallId?: string;
  /**
   * 危险操作确认回调。契约见 `DangerousConfirmationCallback`;
   * 未提供时 dangerous 操作直接拒绝(fail-closed,拒绝归因 `no-confirmation-channel`)。
   */
  confirmDangerous?: DangerousConfirmationCallback;
  /**
   * 会话级危险旁路披露字段(--allow-dangerous;2026-09-25 L7905 收口)。
   *
   * 此前旁路事实只活在调用方构造的 confirmDangerous 闭包里,工具层结构上不可见。
   * 现由调用方随 ctx 传入(setupAgentTools 的 allowDangerous),工具层可据此追溯
   * 「本次危险放行时会话级 flag 是否在位」(executeToolCall 获准后记入
   * danger-gate.ts 的 noteDangerousApproval 披露计数)。
   *
   * 影子式扩展(刻意不改确认语义):放行决策仍 100% 由 confirmDangerous 决定,
   * 本字段**不参与任何判定** —— 为 true 但未提供 confirmDangerous 的 dangerous
   * 工具依旧拒绝(fail-closed 不变)。未传(undefined)时行为与引入前逐字节等价。
   */
  allowDangerous?: boolean;
  /**
   * 本会话"有没有能被问到的审批人"这一**事实**(不是策略):false = 没人可问。
   *
   * 为什么需要它:确认回调在场并不等于有人能应答 —— 例如 `runAgent` 的危险闸门
   * (`buildAgentDangerGate`)没有 prompt 通道,它的 `false` 是"结构上没人可问",不是
   * "有人当场拒绝"。旧归因把这两件事都写成 `user-declined`,审计面因此落下一桩假事实
   * (「The user actively declined …」),排障直接被带到"谁拒的"。
   *
   * 语义边界(刻意收窄):
   *  - 缺席(undefined)⇒ 完全沿用旧归因,行为与引入前逐字节相同(REPL / ACP / 测试不受影响);
   *  - false ⇒ 拒绝归因 `no-approver`(**不是** `user-declined`),文案里明写"本会话无审批人";
   *  - true ⇒ 归因照旧(`user-declined` / `no-confirmation-channel`)。
   * 本字段**不参与放行判定** —— 它只改"怎么说",不改"是否放"。
   */
  approverAvailable?: boolean;
  /** 沙盒配置(命令白名单 + env 过滤),由 setupAgentTools 从 settings.json 注入 */
  sandbox?: {
    /** 三态:null = 禁止一切命令,undefined / [] = 不检查(与 SandboxOptions 同口径) */
    commandAllowlist?: string[] | null;
    blockedEnvVars?: string[];
    allowedPaths?: string[];
  };
  /** 路径信任映射(可选,用于 write/edit/delete 工具的额外路径检查) */
  folderTrust?: FolderTrustMap;
  /**
   * 权限双轴(79 号票)的生效对 + 来源,由 setupAgentTools 从 settings/config profile 解析后注入。
   *
   * 缺席(undefined)= 本进程未装配双轴闸:写入面退回 folderTrust 单判、审批面退回既有
   * `requiresUserConfirmation` 单判 —— 与引入本字段前逐字节同形(测试/嵌入式调用零行为变更)。
   * 已装配时:
   *  - 写类工具先过 `authorizeWritePath`(read-only 全拒;workspace-write 限工作区+allowedPaths);
   *  - 所有工具过 `evaluateToolAxis`(deny 直接拒;ask 进人工确认,无确认渠道 ⇒ 拒)。
   */
  permissionAxis?: ResolvedPermissionAxis;
  /** P0-7 Permission rules:白名单/黑名单控制(--tools/--disallowed-tools CLI flag 注入) */
  permissions?: PermissionRules;
  /**
   * PTC 回合级绑定调用预算;由 runToolLoop 每回合新建,多个 run_code 共享。
   * 缺席(undefined)= 只按单程序预算,回合间不累计。
   */
  ptcTurnBudget?: { readonly limit: number; remaining: number };
  /** 一个 agent 回合内多个 run_code 共享的绑定调用并发闸。 */
  ptcTurnConcurrency?: {
    readonly limit: number;
    acquire(signal?: AbortSignal): Promise<() => void>;
  };
  /**
   * 本执行窗的活动上报口(G-426,由 `executeWithinExecBudget` 注入):长跑 handler(典型:
   * 子代理 loop)每有一段真实推进 —— 工具调用开始/结束、流式输出块 —— 就调用一次,
   * 把"无活动空闲超时"的定时器重排回完整预算。仍在推进的慢子代理不再被墙钟杀,
   * 真正卡死的才会超时;从未调用 ⇒ 行为与旧墙钟逐字同形。
   * 缺席(undefined)= 当前执行窗没有可重排的定时器(结构性豁免 / 无预算),调用方
   * 用可选链调用即可,不得假设它总在。
   */
  reportExecActivity?: () => void;
  /**
   * 工具**被真正调用过**的通知口(2026-11-28 立,由 setupAgentTools 注入)。
   *
   * 立因:揭示预算的 LRU 只按「被检索」排序,按名直接调用(工具来自延迟目录)不算一次热使用,
   * 于是"常用的工具被回收、搜过没用过的工具留着"。`executeToolCall` 在**成功**执行后调用一次;
   * 如何处置(升为揭示 / 刷新序 / 不管)由注入方决定,工具层不假设。
   * 缺席(undefined)= 行为与引入前逐字节相同(测试 / 嵌入式调用不受影响)。
   */
  noteToolUsage?: (toolName: string) => void;
  /**
   * 当前能力模式允许的工具名集合(2026-11-28 立,setupAgentTools 在**非 full** 档注入)。
   *
   * 立因:code-mode 此前只裁提示面 —— 注册表仍是全量,模型若凭空报出被挡工具名,
   * 执行层照旧放行(只受权限链约束)。"看不见"不等于"不能调",边界名不副实。
   * 本字段把同一份 `applyCodeMode(...).allowed` 带进执行面,`executeToolCallInner`
   * 对未列名工具直接拒绝(schema 细节也不泄露,拒绝发生在参数校验之前)。
   *
   * 缺席(undefined)= 不做模式闸:full 档 / 测试 / 嵌入式调用行为与引入前逐字节相同。
   * 只影响**顶层工具调用**;子代理走自己的 registry 裁剪(clearTools+registerTools)。
   */
  allowedToolNames?: ReadonlySet<string>;
}

const registry = new Map<string, Tool>();

// ==================== P1-5 Computer Hub 集成(feature flag 默认关闭)====================
// Hub 模式启用时,CompoundResolver 调度 local-shadows-remote;关闭时完全等同原 Map 路径(零回归)。

/** Hub 本地注册表(现有 Tool wrap 后注册到这里) */
const hubLocalRegistry = new InMemoryRegistry();
/** Hub 远程注册表(MCP 工具接入时填充,通过 setHubRemoteRegistry 设置) */
let hubRemoteRegistry: ToolRegistry | undefined;
/** Hub 组合解析器(启用时构造,禁用时置 undefined) */
let hubResolver: CompoundResolver | undefined;
/** Hub 是否启用(由 settings.toolHub.enabled 决定,默认 false) */
let hubEnabled = false;

/** 启用 hub 模式:把现有 registry 中所有工具 wrap 注册到 hubLocalRegistry,构造 CompoundResolver */
export function enableToolHub(): void {
  hubEnabled = true;
  hubLocalRegistry.clear();
  for (const tool of registry.values()) {
    hubLocalRegistry.register(wrapTool(tool));
  }
  hubResolver = new CompoundResolver(hubLocalRegistry, hubRemoteRegistry);
}

/** 禁用 hub 模式:回到原 Map 路径 */
export function disableToolHub(): void {
  hubEnabled = false;
  hubResolver = undefined;
}

/** 设置 hub remote registry(MCP 工具接入时调用;若 hub 已启用,同步重建 resolver) */
export function setHubRemoteRegistry(remote: ToolRegistry): void {
  hubRemoteRegistry = remote;
  if (hubResolver) {
    hubResolver = new CompoundResolver(hubLocalRegistry, hubRemoteRegistry);
  }
}

/** 查询 hub 是否启用 */
export function isToolHubEnabled(): boolean {
  return hubEnabled;
}

/**
 * hub remote(MCP 适配层)工具的**自述档位**(G-401 拍板②)。
 *
 * remote 工具没有本地 Tool 对象(`getTool` 查不到),权限矩阵的调用方(agent.ts
 * 的 mode 矩阵)此前只能拿到 `undefined ⇒ 'read'` 缺省,把整族 remote 工具当只读放行。
 * 本出口让调用方能查到适配层写的真实档位(缺省 'dangerous',白名单内 'read');
 * 查不到(非 remote / 未注册 / hub 未接线)⇒ undefined,调用方沿用各自既有缺省。
 */
export function getHubRemoteToolDangerLevel(name: string): 'read' | 'write' | 'dangerous' | undefined {
  return hubRemoteRegistry?.find(name)?.describe().dangerLevel;
}

/**
 * 跨归属的同名注册被拒的清单(每条形如 "工具名冲突 …")。
 * 状态面/自检可取用;不做"只 warn 完事"—— 静默覆盖的表现不是报错,而是**结果悄悄来自另一台服务器**。
 */
const registrationConflicts: string[] = [];

function ownerOf(tool: Tool): string {
  return tool.registrationOwner ?? 'builtin';
}

function registerTool(tool: Tool): void {
  const existing = registry.get(tool.name);
  const owner = ownerOf(tool);
  if (existing && ownerOf(existing) !== owner) {
    const line =
      `工具名冲突:'${tool.name}' 已由 ${ownerOf(existing)} 注册 ⇒ 拒收 ${owner} 的同名工具` +
      `(保留先到者。**不做静默覆盖** —— 覆盖会让调用悄悄跑到另一台服务器,` +
      `而 --disallowed-tools 也没法按服务器表达)。请给其中一台的工具改名,或移除重复配置。`;
    registrationConflicts.push(line);
    console.error(`[tools] ${line}`);
    return;
  }
  // 同归属 = 同一台服务器重连后刷新:必须允许覆盖,否则旧对象会一直挂在表上
  registry.set(tool.name, tool);
  // 第四十二轮:归一化同名检测。完全同名已在上面拦掉;这一档此前完全静默 ——
  // `read_file` / `readFile` 都注册成功,但模型调用时 resolveToolName 归一后命中多枚,
  // 按"歧义不猜"的纪律返回 undefined,于是**两个名字全都不可用**,用户只看到"工具不存在"。
  reportNormalizedNameCollision(tool);
}

/** 归一化同名的运行期检测(注册后调用;同键多枚 ⇒ 运行时必然歧义) */
function reportNormalizedNameCollision(tool: Tool): void {
  const key = normalizeToolName(tool.name);
  if (!key) return;
  const peers: string[] = [];
  for (const other of registry.values()) {
    if (other.name !== tool.name && normalizeToolName(other.name) === key) peers.push(other.name);
  }
  if (peers.length === 0) return;
  const line =
    `工具名归一化冲突:'${tool.name}' 与 ${peers.join(' / ')} 归一化后同名(\`${key}\`)` +
    '—— 模型发这几个变体中的任何一个都会被判歧义、解析不到(精确名仍可用,变体名永久失败)。请改名区分。';
  registrationConflicts.push(line);
  console.error(`[tools] ${line}`);
}

/** 已登记的注册冲突(只读副本)。 */
export function getToolRegistrationConflicts(): string[] {
  return [...registrationConflicts];
}

export function registerTools(tools: Tool[]): void {
  // 产品形态闸(goal-b49 Y3,2026-11-05):形态表里关掉/未登记的能力面,在该形态下**不得被启用**。
  // 判定本体在 @ihui/types 的 PRODUCT_FORM_CAPABILITIES(表 + 纯函数 evaluateProductFormCapability),
  // 本层零判据:只做「工具名 → 能力面」的映射与降权(映射在 tools/product-form-gate.ts)。
  // 失效方向(§0.10):关档与未登记一律**出声**(点名形态 · 能力 · 工具名)后不挂载,
  // 绝不静默丢工具(§0.9 静默 = 没判),也绝不静默放行。
  const form = resolveProductForm();
  for (const t of tools) {
    const gate = gateToolForProductForm(t.name, form);
    if (!gate.allowed) {
      announceProductFormGate(gate.verdict, `tools:${t.name}`);
      continue;
    }
    // 示例只在**注册入口**注入（2026-11-30）：按名字查表，键必须全在 parameters 里，
    // 脏示例直接丢弃。测试里手工构造的假工具不经此入口，因此不会被误挂示例。
    const withExamples = withToolInputExamples(t);
    registerTool(withExamples);
    // 如果 hub 已启用,同步注册到 hub local registry(后续 MCP 工具接入时也走这条路径)
    if (hubEnabled) {
      hubLocalRegistry.register(wrapTool(withExamples));
    }
  }
}

/**
 * 给真实工具挂上 `inputExamples`（唯一注入点，见 `registerTools`）。
 *
 * 守三条：① 表里没有该名字 → 原对象返回（不改引用）；
 * ② 任何一条示例出现 schema 里没有的键 → 整条丢弃（假示例比没示例更坏）；
 * ③ **原地挂载**，不复制对象 —— 「注册后取到的必须是同一实例」是既有契约
 *   （`tool-family-registration-after-setup` 按 `===` 校验），复制会破坏它。
 */
function withToolInputExamples(tool: Tool): Tool {
  if (tool.inputExamples !== undefined) return tool;
  const examples = lookupToolInputExamples(tool.name);
  if (examples.length === 0) return tool;
  const valid = examples.filter((example) =>
    Object.keys(example.input).every((key) => Object.prototype.hasOwnProperty.call(tool.parameters, key)),
  );
  if (valid.length === 0) return tool;
  tool.inputExamples = valid;
  return tool;
}

/** 注册浏览器自动化工具(幂等,重复调用仅覆盖同名工具) */
export function registerBrowserTools(): void {
  registerTools(BROWSER_TOOLS);
  // 句柄族动词与选择器族同属 browser 工具面，在这里并入一次，
  // 免得每个调用点（repl / acp / headless）各自记得加一遍 —— 漏一处就是造好没装车。
  registerTools(BROWSER_PAGE_TOOLS);
}

/**
 * 注册 AI 任务模板工具族（模板建库 + 触发执行两枚）。
 *
 * 立因（2026-12-12）：这两枚自 2026-11 就已定义并 export，却没有族级注册点，
 * 属于「造好没装车」——`check-tool-family-registered` 的未注册读数一直带着它。
 * 与浏览器族同档：幂等注册，重复调用只覆盖同名工具。
 */
export function registerAiTaskTemplateTools(): void {
  registerTools(AI_TASK_TEMPLATE_TOOLS);
}

export function getTool(name: string): Tool | undefined {
  return registry.get(name);
}

/**
 * 按注册名解析工具:精确优先;精确失败后只接受**格式差异**的归一化命中
 * (`git-merge` / `GitMerge` → `git_merge`)。跨词映射(Read→read_file)不在此处,
 * 那属于语义猜测,只走"未知工具 + 近名建议"这条路。
 */
function resolveRegisteredTool(name: string): { tool: Tool; normalized: boolean } | undefined {
  const exact = getTool(name);
  if (exact !== undefined) return { tool: exact, normalized: false };
  const canonical = resolveToolName(name, Array.from(registry.keys()));
  if (canonical === undefined) return undefined;
  const tool = getTool(canonical);
  return tool === undefined ? undefined : { tool, normalized: true };
}

export function listTools(): Tool[] {
  return Array.from(registry.values());
}

export function clearTools(): void {
  registry.clear();
}

/**
 * 强制规划段的正文(宿主指令原文)。单独成常量,是为了让下面的 `injectHostSection` 调用
 * 与 id **落在同一行** —— 守门 128 的 R1 按行配对判"这一行真走了出口"。
 */
const PLAN_FIRST_DIRECTIVE = `## 任务规划(必须先规划后执行)

在执行任何工具调用前,你必须先输出一个任务规划块:

\`\`\`plan
1. <步骤1描述>
2. <步骤2描述>
3. <步骤N描述>
\`\`\`

规划完成后再逐步执行工具调用。每完成一步,简要说明进度并继续下一步。若规划需调整,先输出新的 plan 块再继续。`;

/** `buildSystemPrompt` 的可选装配参数。 */
export interface BuildSystemPromptOptions {
  /**
   * 延迟工具目录文本(「名字 — 一句话描述」,不含参数 schema)。
   * 显式给出(含空串)= 工具面已由调用方切好(典型:`prompts/compose.ts` 经 `buildToolSurface`),
   * 本函数不再二次延迟;省略 = 由本函数按 `defer-policy` 自行切分。
   */
  deferredCatalogue?: string;
  /** 会话级已揭示集合(仅在自行切分时生效;显式给出目录时调用方已并入 promptTools) */
  revealed?: ReadonlySet<string>;
}

export function buildSystemPrompt(
  tools: Tool[],
  extraContext?: string,
  planFirst?: boolean,
  opts: BuildSystemPromptOptions = {},
): string {
  // 稳定前缀(与工具集合无关)+ 上下文 + 规划段 + 常驻 schema + 延迟目录 + 一句提示。
  // 顺序刻意固定:工具集变化只影响"常驻 schema"及其后的段落,前缀字节不移动。
  const surface = opts.deferredCatalogue !== undefined
    ? { promptTools: tools, catalogueText: opts.deferredCatalogue }
    : buildToolSurface(tools, { revealed: opts.revealed ?? new Set<string>() });

  const toolDescriptions = surface.promptTools.map((t) => renderToolSchema(t)).join('\n\n');

  const contextSection = extraContext
    ? `\n\n## 项目上下文\n\n${extraContext}\n`
    : '';

  // 强制规划段是**宿主自己下的指令**(区别于同函数里被转述的 extraContext),
  // 但它同样进模型消息 ⇒ 必须走登记出口(host_directive 档 = 过 neutralizeBoundaries)。
  // planFirst 未开启时**一律不记账**:那是"本轮没到档位"而不是"降级",
  // 记成 skipped 会让可见行每轮多一行假噪声(上一票刚回退过同一型)。
  // 出口调用与 id 必须**同一行**:守门 128 的 R1 按行配对判"这一行真走了出口",
  // 把出口写在上一行、id 孤零零占一行 = 登记了没人生产(字符串内的 `${}` 调用同样不算)。
  const planFirstDirective = planFirst
    ? injectHostSection('directive_plan_first', PLAN_FIRST_DIRECTIVE, { kind: 'host_directive' })
    : '';
  const planSection = planFirstDirective ? `\n\n${planFirstDirective}` : '';

  // 延迟目录同样是宿主指令:目录文本 + "先检索再调用"的提示一并经登记出口下发。
  // 目录为空时**不记账**(无延迟工具是常态,不是降级)。
  const catalogueDirective = surface.catalogueText
    ? injectHostSection('tool_catalogue_deferred', `## 延迟工具目录(按需检索)\n\n${surface.catalogueText}\n\n需要某个未列出参数的工具时,先调用 tool_search(关键词或工具名),拿到完整参数后再调用该工具。`, { kind: 'host_directive' })
    : '';
  const catalogueSection = catalogueDirective ? `\n\n${catalogueDirective}` : '';

  return `${renderStablePrefix()}
${contextSection}${planSection}

## 可用工具

${toolDescriptions}${catalogueSection}`;
}


export interface ParsedToolCall {
  name: string;
  arguments: Record<string, unknown>;
  /**
   * 原生函数调用 id（OpenAI `tool_calls[].id` / Anthropic `tool_use.id`）。
   * 幂等双键的一半：同一 id 在同一回合内重试必须命中同一结果；正则解析出的
   * 旧式调用没有 id，由消费方按“本回合 + 工具名 + 参数摘要”兜底。
   */
  id?: string;
}

// 2026-11-27: 部分模型会在 ``` 与 tool_call 之间插入换行(输出形如 "```\ntool_call\n{...}```"),
// 原正则要求紧邻导致解析不到、工具不执行、回合直接 end_turn。这里放宽为允许任意空白。
const TOOL_CALL_REGEX = /```\s*tool_call\s*\n([\s\S]*?)```/g;

export function parseToolCalls(text: string): ParsedToolCall[] {
  const calls: ParsedToolCall[] = [];
  let match: RegExpExecArray | null;
  while ((match = TOOL_CALL_REGEX.exec(text)) !== null) {
    try {
      const parsed = JSON.parse(match[1]!.trim());
      if (parsed && typeof parsed.name === 'string' && typeof parsed.arguments === 'object') {
        calls.push({ name: parsed.name, arguments: parsed.arguments ?? {} });
      }
    } catch {
      // 忽略解析失败的块
    }
  }
  TOOL_CALL_REGEX.lastIndex = 0;
  return calls;
}

const PLAN_BLOCK_REGEX = /```plan\s*\n([\s\S]*?)```/;

/** 从 LLM 输出中解析 plan 块,返回 plan 内容(无 ```plan 包裹),不存在返回 null。 */
export function parsePlanBlock(text: string): string | null {
  const m = PLAN_BLOCK_REGEX.exec(text);
  return m ? m[1]!.trim() : null;
}

export function formatToolResult(call: ParsedToolCall, result: ToolResult): string {
  const status = result.success ? '✓' : '✗';
  const errorPart = result.error ? `\n错误: ${result.error}` : '';
  const safeOutput = redactSecrets(result.output);
  return `[工具结果 ${status}] ${call.name}\n${safeOutput}${errorPart}`;
}

// ==================== ToolResultBudgetContract 消费(H-5,2026-09-26)====================
//
// packages/types/src/tool-contract.ts 第三节的 resultBudget 此前全仓零消费者(scripts 的
// CONTRACT_GROUPS 只做声明校验)。唯一合理消费点是本文件的 executor 边界 —— executeToolCall
// 本地路径收口处,即 handler 产出与"回灌模型上下文"之间。语义严格按契约字段注释执行:
//   - inlineLimitBytes:内联展示阈值,超过即按 policy 处置(policy='inline' = 声明方接受大结果完整内联);
//   - providerVisibleLimitBytes:回灌模型上下文的硬上限,**独立于内联展示** —— 任何 policy 下
//     最终内容都不得越过;声明不自洽(preview.bytes 更大)时硬上限赢;
//   - preview:裁剪预览形状,bytes 与 lines 是两个同时生效的上限,from 定保留侧;
//   - 'artifact' 档本仓暂无 artifact 存储承接设施,降级为 truncate 预览并在标注注明 fallback
//     (不臆造 artifact 语义,也不静默放行超限内容;存储设施落地属后续票)。
// 契约缺席(contract?.resultBudget 为 undefined)⇒ 逐字节原样返回:ToolContractMount 的可选挂载
// 是 A13 第一阶段的刻意设计(翻缺省属行为变更,须单独一票),本票只消费显式声明,不触碰
// 无契约工具的既有行为。
// 标注文案用 ASCII:消费方是模型而非终端用户界面,且本文件受守门 70 的硬编码中文基线棘轮约束
// (同款理由见上方 execBudgetResult 注释)。

/** 按 UTF-8 字节上限裁剪,from 定保留侧;切破的多字节序列由 Buffer.toString 归为 U+FFFD。 */
function clipByBytes(text: string, maxBytes: number, from: 'head' | 'tail'): string {
  const buf = Buffer.from(text, 'utf8');
  if (buf.length <= maxBytes) return text;
  const clipped =
    from === 'head' ? buf.subarray(0, maxBytes) : buf.subarray(buf.length - maxBytes);
  return clipped.toString('utf8');
}

/**
 * 相关性回收（2026-11-30）：从**被裁掉的中段**里挑回几行与本次调用最相关的片段。
 *
 * 立因：头 4K 保留对小结果够用，对 build 日志/大 grep 是灾难 —— 真正要看的
 * `FAIL ... / error TS####` 往往在中段，被一刀裁掉后模型只能再跑一次同样的命令。
 * 前沿做法是"按本次调用的关键词挑窗口"；这里做最小可用版：只在被裁量足够大时，
 * 最多回收 5 行、512B，并如实标注来源，绝不冒充完整输出。
 *
 * 纪律：
 *  - 只在 `preview.from === 'head'` 且被裁段 ≥ 2KB 时启用（tail 档本来就是留结局，不需要）；
 *  - 回收块计入 `providerVisibleLimitBytes` 硬上限，超了就把主文本再压，绝不越界；
 *  - 关键词只取本次调用的**短字符串参数**（pattern/command/query/path…），
 *    不取 content/patch 这类大文本，避免把待写入内容当查询词。
 */
const FOCUS_BLOCK_MAX_BYTES = 512;
const FOCUS_BLOCK_MAX_LINES = 5;
const FOCUS_BLOCK_MIN_OMITTED_BYTES = 2048;
const FOCUS_TERM_LIMIT = 6;
const FOCUS_TERM_MIN_LENGTH = 3;

/** 从工具入参里抽取用于回收的关键词（短、可读、非大文本）。 */
function extractFocusTerms(args: Record<string, unknown>): string[] {
  const terms: string[] = [];
  const skipKeys = new Set(['content', 'patch', 'text', 'body', 'code']);
  for (const [key, value] of Object.entries(args)) {
    if (skipKeys.has(key)) continue;
    if (typeof value !== 'string') continue;
    const raw = value.trim();
    if (raw.length < FOCUS_TERM_MIN_LENGTH) continue;
    // 正则/命令里的转义符号不进关键词（`TODO\\(` 在正文里通常写 `TODO(`）
    const tokens = raw
      .replace(/\\/g, '')
      .split(/[\s,;，；|/\\"'`(){}[\]]+/)
      .filter((token) => token.length >= FOCUS_TERM_MIN_LENGTH && token.length <= 40);
    for (const token of tokens) {
      if (terms.length >= FOCUS_TERM_LIMIT) return terms;
      if (!terms.includes(token)) terms.push(token);
    }
  }
  return terms;
}

/** 被裁段里按关键词命中数挑最多 5 行；无命中返回空串（不产出"猜的片段"）。 */
function buildFocusBlock(original: string, kept: string, focus: readonly string[]): string {
  if (focus.length === 0 || kept.length >= original.length) return '';
  const omitted = original.slice(kept.length);
  if (Buffer.byteLength(omitted, 'utf8') < FOCUS_BLOCK_MIN_OMITTED_BYTES) return '';
  const lowerTerms = focus.map((term) => term.toLowerCase());
  const lines = omitted.split('\n');
  const hits: Array<{ line: string; score: number; index: number }> = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    const trimmed = line.trim();
    if (trimmed === '') continue;
    const lower = line.toLowerCase();
    let score = 0;
    for (const term of lowerTerms) if (lower.includes(term)) score += 1;
    if (score > 0) hits.push({ line: trimmed, score, index });
  }
  if (hits.length === 0) return '';
  hits.sort((a, b) => b.score - a.score || a.index - b.index);
  const picked: string[] = [];
  let bytes = 0;
  for (const hit of hits) {
    if (picked.length >= FOCUS_BLOCK_MAX_LINES) break;
    const lineBytes = Buffer.byteLength(hit.line, 'utf8');
    if (bytes + lineBytes > FOCUS_BLOCK_MAX_BYTES - 64) break;
    picked.push(hit.line);
    bytes += lineBytes;
  }
  if (picked.length === 0) return '';
  return (
    `\n\n[tool-result-budget] 被裁剪段中与本次调用最相关的 ${picked.length} 行` +
    `（仍是部分视图，完整内容请按 budget 注记续读或重跑）:\n${picked.join('\n')}`
  );
}

/**
 * 进上下文前的**行级筛选**（2026-11-30 立，第五轮）。
 *
 * 立因：旧链路是"全量进上下文 → 头 40 行 + 被裁段回捞 5 行"。对 grep/build 日志这种
 * 几百行动辄几十 KB 的结果，头 40 行往往是无关样板，真正要的那几行散在中段 ——
 * 回捞 5 行是"补救"，不是"筛选"。前沿做法（Claude Code / Cursor）是**在结果进入
 * 上下文之前**就按本次调用的查询词做行级选择，把无关行根本不放进去。
 *
 * 只替换第①道闸（按 preview 形状裁剪）里的 head 档，且必须满足：
 *   - 关键词非空；
 *   - 命中行 ≥ 2（单命中等于没筛，交给旧的"回捞"路径更省）；
 *   - 总行数 > 行预算（小结果不需要筛）。
 * 不满足任一条返回 `null`，调用方逐字回退旧路径 —— 零行为漂移。
 *
 * 选行规则：命中行按命中词数排序优先，命中行 ±1 行作上下文；额外保留头 3 行
 * （结果开头通常是命令回显/表头，模型需要知道"这是什么"）。段间插 `…[省略 N 行]`，
 * 让模型对"哪里跳过了"有准确感知。
 */
const SELECT_HEAD_GUARD_LINES = 3;
const SELECT_CONTEXT_LINES = 1;
const SELECT_MIN_HIT_LINES = 2;
const SELECT_NOTE_RESERVE_BYTES = 96;

function selectRelevantLines(
  output: string,
  focus: readonly string[],
  maxBytes: number,
  maxLines: number,
): string | null {
  if (focus.length === 0) return null;
  const lines = output.split('\n');
  if (lines.length <= maxLines) return null;
  const terms = focus.map((term) => term.toLowerCase());
  const scores = new Array<number>(lines.length).fill(0);
  let hitLines = 0;
  for (let index = 0; index < lines.length; index += 1) {
    const lower = (lines[index] ?? '').toLowerCase();
    let score = 0;
    for (const term of terms) if (lower.includes(term)) score += 1;
    if (score > 0) {
      scores[index] = score;
      hitLines += 1;
    }
  }
  if (hitLines < SELECT_MIN_HIT_LINES) return null;
  const wanted = new Set<number>();
  for (let index = 0; index < lines.length; index += 1) {
    if (scores[index] === 0) continue;
    const from = Math.max(0, index - SELECT_CONTEXT_LINES);
    const to = Math.min(lines.length - 1, index + SELECT_CONTEXT_LINES);
    for (let neighbor = from; neighbor <= to; neighbor += 1) wanted.add(neighbor);
  }
  for (let index = 0; index < Math.min(SELECT_HEAD_GUARD_LINES, lines.length); index += 1) {
    wanted.add(index);
  }
  const ranked = Array.from(wanted).sort((a, b) => (scores[b]! - scores[a]!) || (a - b));
  const chosen = new Set<number>();
  let bytes = 0;
  for (const index of ranked) {
    if (chosen.size >= maxLines) break;
    const lineBytes = Buffer.byteLength(lines[index] ?? '', 'utf8') + 1;
    if (bytes + lineBytes > maxBytes - SELECT_NOTE_RESERVE_BYTES) break;
    chosen.add(index);
    bytes += lineBytes;
  }
  // 至少要有 2 条**命中行**真的被选上，否则这次"筛选"等于只留了头
  const chosenHits = Array.from(chosen).filter((index) => scores[index]! > 0).length;
  if (chosenHits < SELECT_MIN_HIT_LINES) return null;
  const sorted = Array.from(chosen).sort((a, b) => a - b);
  const out: string[] = [];
  let previous = -1;
  for (const index of sorted) {
    if (previous >= 0 && index > previous + 1) out.push(`…[省略 ${index - previous - 1} 行]`);
    out.push(lines[index] ?? '');
    previous = index;
  }
  if (previous < lines.length - 1) out.push(`…[省略 ${lines.length - 1 - previous} 行]`);
  return out.join('\n');
}

/** 按 preview 形状裁剪:行数与字节数两个上限同时生效(取交集),from 决定保留头还是尾。 */
function clipByPreview(output: string, preview: ToolResultBudgetContract['preview']): string {
  const lines = output.split('\n');
  let kept = lines;
  if (kept.length > preview.lines) {
    kept =
      preview.from === 'head'
        ? kept.slice(0, preview.lines)
        : kept.slice(kept.length - preview.lines);
  }
  let text = kept.join('\n');
  if (Buffer.byteLength(text, 'utf8') > preview.bytes) {
    text = clipByBytes(text, preview.bytes, preview.from);
  }
  return text;
}

/**
 * 按一份 `ToolResultBudgetContract` 处置单条工具结果(纯函数)。
 *
 * 两道闸:
 *   ① output 超过 `inlineLimitBytes` 且 policy 非 'inline' ⇒ 按 preview 裁剪('artifact' 降级同型);
 *   ② 最终内容仍超过 `providerVisibleLimitBytes` ⇒ 再按 preview 形状裁到硬上限内。
 * 裁剪发生时在 output **头部**拼标注 —— 让模型第一眼就知道看到的是部分视图,不会把截断内容
 * 当成完整事实。error 字段不裁(契约字段均围绕 output 语义,不臆造 error 的预算语义)。
 */
export function applyToolResultBudget(
  result: ToolResult,
  budget: ToolResultBudgetContract,
  focus: readonly string[] = [],
): ToolResult {
  const original = result.output;
  if (original === '') return result;
  const totalBytes = Buffer.byteLength(original, 'utf8');

  let text = original;
  let policyNote: string = budget.policy;
  let truncated = false;
  // 第五轮：head 档先做行级筛选（关键词 ≥2 行命中才生效），不生效再退回旧的头尾裁剪。
  let preFiltered = false;

  if (totalBytes > budget.inlineLimitBytes && budget.policy !== 'inline') {
    const selection =
      budget.preview.from === 'head'
        ? selectRelevantLines(original, focus, budget.preview.bytes, budget.preview.lines)
        : null;
    if (selection !== null) {
      text = selection;
      preFiltered = true;
    } else {
      text = clipByPreview(original, budget.preview);
    }
    truncated = true;
    if (budget.policy === 'artifact') {
      policyNote = 'artifact (no artifact storage wired; truncate fallback)';
    }
  }

  if (Buffer.byteLength(text, 'utf8') > budget.providerVisibleLimitBytes) {
    text = clipByBytes(
      text,
      Math.min(budget.preview.bytes, budget.providerVisibleLimitBytes),
      budget.preview.from,
    );
    truncated = true;
  }

  if (!truncated) return result;
  const noteFor = (kept: number): string =>
    `[tool-result-budget] output truncated: original ${totalBytes} bytes, showing ${kept} bytes ` +
    `(policy: ${policyNote}, preview from ${budget.preview.from}` +
    `${preFiltered ? ', 已按本次调用关键词筛选最相关行' : ''}). ` +
    `This is a partial view, not the complete tool output.`;
  // 硬上限总收口（第五轮，**只对行级筛选路径**）：`output = note + text`，note 本身也占字节。
  // 旧的头尾裁剪路径维持既有契约（正文 ≤ min(preview.bytes, providerVisibleLimitBytes)，note 另计，
  // 由 `tool-result-budget-contract-wiring` 的"声明不自洽"用例钉着 —— 不动别人的验收面）。
  if (preFiltered) {
    const noteReserve = Buffer.byteLength(noteFor(0), 'utf8') + 32;
    const textRoom = budget.providerVisibleLimitBytes - noteReserve;
    if (textRoom > 0 && Buffer.byteLength(text, 'utf8') > textRoom) {
      text = clipByBytes(text, textRoom, budget.preview.from);
    }
  }
  // 相关性回收（2026-11-30）：只对 head 档、且被裁段 ≥2KB 时生效。
  // 回收块计入硬上限：先按最坏情况（note 用当前 text 字节）算剩余空间，
  // 不够就整块放弃 —— 宁可少给，也不越过 providerVisibleLimitBytes。
  // 第五轮：行级筛选已生效时不回捞（命中行已在正文里，再补一段是重复标注）。
  let focusBlock =
    !preFiltered && budget.preview.from === 'head' ? buildFocusBlock(original, text, focus) : '';
  if (focusBlock !== '') {
    const worstNoteBytes = Buffer.byteLength(noteFor(Buffer.byteLength(text, 'utf8')), 'utf8');
    const room =
      budget.providerVisibleLimitBytes - worstNoteBytes - Buffer.byteLength(focusBlock, 'utf8') - 1;
    if (room <= 64) {
      focusBlock = '';
    } else if (Buffer.byteLength(text, 'utf8') > room) {
      text = clipByBytes(text, room, 'head');
    }
  }
  const keptBytes = Buffer.byteLength(text, 'utf8');
  const note = noteFor(keptBytes);
  // G-720:同一次裁剪的两个量落成可判字段。散文注记**原样保留** —— 它对模型仍是第一眼的事实,
  // 且 `tool-result-budget-contract-wiring.test.ts` 把它当契约钉着(动它属改别人的验收面)。
  // 记的是**实际施加**的策略:本仓 artifact 存储未接线 ⇒ 声明 artifact 时运行期降级为裁剪,
  // 那一笔就记 'truncate'(记 artifact 等于声称产出了一个并不存在的文件)。
  // 若 handler 侧已有一笔账(read_file 字节闸就是),两枚源字节取较大者归并 —— 本次的 output 尺寸
  // 不得把"文件本来多大"改小;回传字节取本次裁剪后的值。一次结果只留一枚可判事实。
  const account = buildToolResultTruncationRecord({
    originalBytes: Math.max(result.truncation?.originalBytes ?? totalBytes, totalBytes),
    returnedBytes: keptBytes,
    budgetStrategy: 'truncate',
  });
  // G-816039:display 投影的唯一生产点。保存的是**被 output 裁掉的那一段**(受自身上限管,
  // 不吃 resultBudget),`output` 的拼装一字未动 —— 给模型的字节语义与引入前逐字节同形。
  const displayText = clipByBytes(original, TOOL_RESULT_DISPLAY_LIMIT_BYTES, 'head');
  const displayReturned = Buffer.byteLength(displayText, 'utf8');
  const display: ToolResultDisplay = {
    text: displayText,
    originalBytes: totalBytes,
    returnedBytes: displayReturned,
    budgetStrategy: 'truncate',
    ...(displayReturned < totalBytes ? { truncated: true as const } : {}),
  };
  const next: ToolResult = { ...result, output: `${note}\n${text}${focusBlock}`, display };
  return account ? { ...next, truncation: account } : next;
}

/**
 * executor 边界的**唯一**预算应用点(H-5 接线位):契约在位才消费,缺席逐字节原样返回。
 * 唯一调用点 = `executeToolCall` 本地路径收口;hub 分支拿不到本地 Tool 对象,与
 * `shadowValidateToolArguments` 的已知覆盖面缺口同型,本票不扩面。
 */
export function withToolResultBudget(
  tool: Tool,
  result: ToolResult,
  focus: readonly string[] = [],
): ToolResult {
  const budget = tool.contract?.resultBudget;
  return budget ? applyToolResultBudget(result, budget, focus) : result;
}

// ==================== G-109 三条独立投影的唯一装配点 ====================
//
// 票面口径:「序列化 → 预算/截断 → 建 display → 终态」。三条投影各自有界且互不代替:
//   - modelContent / output = 给模型的,100_000 B 预算(本函数的 `TOOL_RESULT_MODEL_CONTENT_BUDGET_BYTES`);
//   - display = 给人看的,独立限长(行 160 / 文本 4×16 KiB,不吃模型预算);
//   - persistence = 落库的,只装 display 全文 + serialization 四数 + artifactPath,**不装 content**。
// `output` 维持旧读取方式:装配后它与 `modelContent` 同值(模型侧语义),旧调用方零改动;
// 新调用方读 `modelContent`/`display`/`persistence` 即可。装配只发生在 `executeToolCall`
// 的终态出口(全部 return 分支共用),不在 handler 内部改任何字节。

/** 模型侧裁剪:超预算时正文头部拼一条 ASCII 注记(结论位 + 三枚数字),总字节不越过预算。 */
function clipModelContent(original: string, originalBytes: number): string {
  if (originalBytes <= TOOL_RESULT_MODEL_CONTENT_BUDGET_BYTES) return original;
  const noteFor = (returned: number): string =>
    `[tool-result-budget] model content truncated: original ${originalBytes} bytes, ` +
    `returned ${returned} bytes (budget ${TOOL_RESULT_MODEL_CONTENT_BUDGET_BYTES} bytes, strategy: truncate). ` +
    `This is a partial view, not the complete tool output.`;
  // 注记里的 returned 位数不超过预算本身的位数(returned ≤ budget),先按预算算占位即可保证总量不越界。
  const room =
    TOOL_RESULT_MODEL_CONTENT_BUDGET_BYTES -
    Buffer.byteLength(noteFor(TOOL_RESULT_MODEL_CONTENT_BUDGET_BYTES), 'utf8') -
    1;
  const text = clipByBytes(original, Math.max(0, room), 'head');
  return `${noteFor(Buffer.byteLength(text, 'utf8'))}\n${text}`;
}

/** display 侧独立裁剪:行数 / 文本总量两道闸,任一触发都置结论位;不读也不改模型侧预算。 */
function clipDisplayText(candidate: string, originalBytes: number): ToolResultDisplay {
  let text = candidate;
  let truncated = false;
  const lines = text.split('\n');
  if (lines.length > TOOL_RESULT_DISPLAY_LINE_LIMIT) {
    text = lines.slice(0, TOOL_RESULT_DISPLAY_LINE_LIMIT).join('\n');
    truncated = true;
  }
  const textBudget = Math.min(
    TOOL_RESULT_DISPLAY_TEXT_BUDGET_BYTES,
    TOOL_RESULT_DISPLAY_LIMIT_BYTES,
  );
  if (Buffer.byteLength(text, 'utf8') > textBudget) {
    text = clipByBytes(text, textBudget, 'head');
    truncated = true;
  }
  const returnedBytes = Buffer.byteLength(text, 'utf8');
  return {
    text,
    originalBytes,
    returnedBytes,
    budgetStrategy: 'truncate',
    ...(truncated || returnedBytes < originalBytes ? { truncated: true as const } : {}),
  };
}

/**
 * 落库投影的唯一构造函数(可独立复用):有 display 就落 display 全文 + 它的四数;
 * 没有 display(短结果,三面本就同文)就按 output 建等价四数。空 output ⇒ 不产条目。
 * 结构上没有 content —— 模型侧全文不可能从这里进落库面。
 */
export function buildToolResultPersistence(
  output: string,
  display?: {
    text: string;
    truncated?: true;
    originalBytes: number;
    returnedBytes: number;
    budgetStrategy: string;
  },
  artifactPath?: string,
): ToolResultPersistence | undefined {
  if (display) {
    return {
      display: display.text,
      truncated:
        display.truncated === true || display.originalBytes > display.returnedBytes,
      originalBytes: display.originalBytes,
      returnedBytes: display.returnedBytes,
      budgetStrategy: 'truncate',
      ...(artifactPath ? { artifactPath } : {}),
    };
  }
  if (output === '') return undefined;
  const bytes = Buffer.byteLength(output, 'utf8');
  return {
    display: output,
    truncated: false,
    originalBytes: bytes,
    returnedBytes: bytes,
    budgetStrategy: 'truncate',
    ...(artifactPath ? { artifactPath } : {}),
  };
}

/**
 * 三条投影的**唯一装配点**(G-109)。顺序固定:序列化(handler 的 output 即序列化产物)
 * → 预算/截断(modelContent)→ 建 display(独立限长)→ 终态(output/modelContent/display/persistence 一次写齐)。
 *
 * 不变量:
 *  1. **反向锁(票面最硬一条)**:装配前后 `output` 逐字节同形 —— 本函数原样透传入参,
 *     不截断、不拼注记;`modelContent` 才是那枚 100_000 B 有界投影;
 *  2. display 从**原始全文**建(优先复用 `applyToolResultBudget` 已产出的 display 文本),
 *     所以模型被裁掉的那段仍能在人读面看到 —— 但受 display 自身上限管;
 *  3. persistence 只搬 display,永不搬 modelContent;`artifactPath` 只做原样透传。
 * 未裁剪的输出与空 output 都**原样返回同一对象引用**:三投影本就同文,不造重复载荷
 * (既有调用方 `toEqual({ success, output })` 这类断言逐字不变)。
 */
export function assembleToolResultProjections(result: ToolResult): ToolResult {
  const original = result.output;
  if (original === '') return result;
  const actualBytes = Buffer.byteLength(original, 'utf8');
  const needsModelClip = actualBytes > TOOL_RESULT_MODEL_CONTENT_BUDGET_BYTES;
  // display 侧两道闸:有既有 display(契约预算已裁)或原文越过 display 自身上限。
  const lines = original.split('\n').length;
  const displayTriggered =
    result.display !== undefined ||
    lines > TOOL_RESULT_DISPLAY_LINE_LIMIT ||
    actualBytes > Math.min(TOOL_RESULT_DISPLAY_TEXT_BUDGET_BYTES, TOOL_RESULT_DISPLAY_LIMIT_BYTES);
  // 未裁剪 = 三投影本就同文 ⇒ 返回同一对象引用,不造重复载荷(既有调用方逐字不变)。
  if (!needsModelClip && !displayTriggered && result.artifactPath === undefined) return result;

  // originalBytes 取"进预算之前的全文"尺寸:契约预算的 display 已记着它,否则用当前 output。
  const originalBytes = Math.max(result.display?.originalBytes ?? 0, actualBytes);
  const modelContent = needsModelClip ? clipModelContent(original, actualBytes) : original;
  const display = clipDisplayText(result.display?.text ?? original, originalBytes);
  const persistence = buildToolResultPersistence(modelContent, display, result.artifactPath);
  return {
    ...result,
    // 反向锁:output 逐字节原样透传(票面:字节语义一字不动,禁止把喂模型的换成有界投影)
    output: original,
    modelContent,
    display,
    ...(persistence ? { persistence } : {}),
  };
}

// ==================== 批准闸:要不要问人(唯一实现)====================
//
// 立票理由(2026-09-28,实测):
//  ① `packages/types/src/tool-contract.ts:202` 声明了 `alwaysAsk?: boolean`,但 apps/ 与
//     packages/ 的 src 面**零消费者**(只有 dist 产物里有它)—— 那张"无论多宽松都必须问"的
//     支票一直是空的,而账面读起来像已实现(§22c"造好没装车"同族)。
//  ② 第三方 MCP 工具的批准判定是**单轴**:`mcpToolToTool` 从不写 dangerLevel,
//     而本文件的确认分支只认 `dangerLevel === 'dangerous'`(HEAD 面那行原文:
//     `if (tool.dangerLevel === 'dangerous' || leaseContentDrifted)`,见本票 diff 的删除列)
//     ⇒ 每一个 MCP 工具都走"免批"。

/** 契约上是否**显式**标了 `alwaysAsk: true`(只认字面量 true;缺席/false 一律不算)。 */
function isAlwaysAskDeclared(tool: Tool): boolean {
  return tool.contract?.permission.alwaysAsk === true;
}

/**
 * 免批两轴是否**同时成立**(轴 A 只读 ∧ 轴 B 不碰外部世界)。
 *
 * 两轴各自为假就是不同的事:前者"只读但出网"、后者"不出网但会写",任一成立都必须问。
 * 整对缺席 ⇒ 本判据不适用(返回 false 表示"没有免批资格可谈"),内建工具行为逐字不变。
 */
function hasApprovalExemption(tool: Tool): boolean {
  const axes = tool.approvalExemption;
  if (!axes) return false;
  return axes.readonlyAxis === true && axes.closedWorldAxis === true;
}

/** 该工具是否**声明过**免批两轴(声明过却没同时成立 = 要问;没声明 = 本条不参与判定)。 */
function declaresApprovalExemption(tool: Tool): boolean {
  return tool.approvalExemption !== undefined;
}

/**
 * 批准闸"必须问人"的**唯一实现**(2026-09-28 起,四条判据,任一成立即问):
 *
 *  ① `dangerLevel === 'dangerous'` —— 既有档,语义一字未动;
 *  ② 租约槽位摘要漂移(`leaseContentDrifted`)—— 既有档,语义一字未动;
 *  ③ 契约上**显式** `alwaysAsk: true`(此前零消费者 ⇒ 本票把它接上)。
 *     **只对显式标记生效**:未标记的工具不会因本条新增"要批准",任何缺省语义
 *     (`dangerLevel ?? 'write'`、"契约缺席按只读"等)都未被触碰;
 *  ④ 第三方工具声明了免批两轴(`approvalExemption`)而两轴没同时成立。
 *     两轴是契约上的**两个独立字段**(`ApprovalExemptionAxes`),不是一个布尔、
 *     也不是 `dangerLevel === 'read'` 一档冒充两件事。
 *
 * 静态拒绝优先(规格 = `tool-contract.ts:200` 那句"绝不覆盖拒绝分支"):本函数**只**在
 * `executeToolCall` 里权限规则已经放行之后才被调用,规则 deny 那条路径在此之前就 return,
 * 所以"被 deny 的调用因 alwaysAsk 变成问一次再放行"在结构上不可能发生(由测试②钉住)。
 */
export function requiresUserConfirmation(tool: Tool, leaseContentDrifted = false): boolean {
  if (tool.dangerLevel === 'dangerous') return true;
  if (leaseContentDrifted) return true;
  // 注册声明 ask:不降 dangerous、不覆盖规则 deny,只把“本来不用问”的工具强制问一次。
  if (isAskApproval(tool.registration?.approval)) return true;
  if (isAlwaysAskDeclared(tool)) return true;
  if (declaresApprovalExemption(tool) && !hasApprovalExemption(tool)) return true;
  return false;
}

/**
 * 工具入参校验(影子/enforce 两档)的**唯一**应用点。
 *
 * 返回非 null = 这次调用必须被拒绝(调用方原样 return 该 ToolResult,不得执行);
 * 返回 null = 放行 —— enforce 的 pass-normalized 档可能已把 `call.arguments`
 * 替换成归一树(原键全保留),调用方继续原路径。
 *
 * 档位语义(A31 第①步「影子校验」/ A36 第③步「enforce」;默认 shadow,L22150 装车):
 *   off      显式关闭,校验器一次都不被调用,行为与不加这段代码时逐字相同;
 *   shadow   校验器真跑、只进遥测计数器,不改 call.arguments、不改返回值、不拦调用;
 *   enforce  先过 schema-aware 容错解析(原值即过则一次都不 re-parse),违规即拒 ——
 *            错误里带**单行**违规清单供模型修复;拒绝发生在权限/批准弹窗与限流**之前**
 *            (一条参数就不合法的调用没有可批准的事,也不该消耗限流配额);
 *            容错解析通过时**只有**这一档会替换 call.arguments(归一树,原键全保留)。
 * 与 doom-loop 检测共存:repair 不是执行器内的第二次自动重试 —— 拒绝直接 return
 * (不经 executeWithRetry;`isRetryableErrorType` 也不认 invalid_arguments*),
 * 模型是否再投由下一轮决定;而按工具名计的**连续**拒绝窗把回喂封顶在
 * TOOL_ARG_REPAIR_MAX_ATTEMPTS 次,超限硬失败并保留最后一次违规清单 ⇒ 换写法也顶得出。
 * 拒绝文案用 ASCII(守门 70 的硬编码中文基线棘轮同样约束本文件,见上方预算标注注记)。
 *
 * hub 分支与本地路径**共用**本函数(不写第二份校验):两处唯一的差别是"拿不拿得到
 * Tool 对象",见 `executeToolCall` hub 分支的覆盖面注记。
 */
function applyToolRegistration(
  tool: Tool,
  call: ParsedToolCall,
  ctx: ToolContext,
): ToolResult | null {
  const registration = normalizeToolRegistration(tool.registration);
  const decision = permissionDecisionForRegistration({ registration, ctx, toolName: call.name });
  if (tool.registration !== undefined) {
    auditToolRegistrationDecision({
      toolName: call.name,
      decision,
      args: call.arguments,
      phase: 'approval',
    });
  }
  if (registration.approval === 'deny') {
    const denial = buildToolRegistrationDenial(call.name, call.arguments);
    return {
      success: false,
      output: '',
      error: `工具 ${call.name} 的注册声明为 deny,本次调用被拒绝\n${denialErrorSuffix(denial)}`,
      errorType: 'permission_denied',
      denial,
    };
  }
  if (registration.decorate) {
    const before = call.arguments;
    try {
      call.arguments = registration.decorate(call.arguments, ctx);
      auditToolRegistrationDecision({
        toolName: call.name,
        decision: { ...decision, kind: 'allow', reasonCode: 'decorate-applied' },
        args: call.arguments,
        phase: 'decorate',
        before,
        after: call.arguments,
      });
    } catch (err) {
      auditToolRegistrationDecision({
        toolName: call.name,
        decision: { ...decision, kind: 'deny', reasonCode: 'decorate-threw' },
        args: before,
        phase: 'decorate',
        before,
      });
      return {
        success: false,
        output: '',
        error: `工具 ${call.name} 的注册装饰阶段失败: ${err instanceof Error ? err.message : String(err)}`,
        errorType: 'invalid_arguments',
      };
    }
  }
  return null;
}

/**
 * 校验失败时回灌的「参考入参」。
 *
 * 立因：模型把参数写错后，能看见的只有一行 violations（字段名 + 期望类型），
 * 往往要在同一个字段上再错一两次才摸对形状。工具自己声明过正确入参（`inputExamples`），
 * 那就把第一条示例原样回给模型——一次就够，不额外占回合。
 *
 * 三条边界：
 *   - 没有示例 ⇒ 空串（绝大多数工具走这条，文案与改前逐字相同）；
 *   - 示例序列化失败（循环引用）⇒ 空串，绝不让坏示例把拒绝路径带崩；
 *   - 超过 200 字符 ⇒ 截断加省略号，不让 repair 文案自己变成一个大结果。
 * 调用方只在**未耗尽**的窗口里拼接它：窗口已满时判据是「别再这样发了」，给样例等于鼓励重发。
 */
function formatRepairExample(tool: Tool): string {
  const example = tool.inputExamples?.[0];
  if (example === undefined) return '';
  let json: string;
  try {
    json = JSON.stringify(example.input);
  } catch {
    return '';
  }
  if (json.length > 200) json = `${json.slice(0, 200)}...`;
  // 单行:拒绝文案要能安全进 tool_result 的 error 字段(既有断言钉着"不含 CR/LF"),
  // 所以这里用空格分隔而不是换行,示例本身也因此不会把错误变成多行块。
  return ` ; example_input -> ${json}`;
}

function applyToolArgValidation(tool: Tool, call: ParsedToolCall): ToolResult | null {
  // 第五十一轮：路径卫生。**无条件执行**（不受 IHUI_TOOL_ARG_VALIDATION 三档影响）——
  // 它不改语义、只剥畸形外壳（引号 / file:// / 反斜杠 / 多重斜杠 / 尾随斜杠 / 首尾空白），
  // 放进"默认关掉的 enforce 档"里等于白做。判序在校验之前：校验器看到的是规范化之后的参数。
  const pathFix = recordPathSanitize(sanitizePathArgs(call.arguments));
  if (pathFix.fields.length > 0) {
    call.arguments = pathFix.args;
  }
  const toolArgMode = resolveToolArgValidationMode();
  if (toolArgMode === 'enforce') {
    const decision = enforceValidateToolArguments(tool, call.arguments);
    if (decision.status === 'reject') {
      const repair = noteEnforceRepairRejection(tool.name);
      const violations = formatValidationErrorsLine(decision.errors);
      const exampleHint = repair.exhausted ? '' : formatRepairExample(tool);
      return {
        success: false,
        output: '',
        error: repair.exhausted
          ? `arg_validation_exhausted: rejection #${repair.attempt} exceeds the ${repair.max}-attempt repair window; do not re-issue this call without new information. last violations -> ${violations}`
          : `arg_validation_failed (${repair.attempt}/${repair.max}): fix these fields and retry. violations -> ${violations}${exampleHint}`,
        errorType: repair.exhausted ? 'invalid_arguments_exhausted' : 'invalid_arguments',
      };
    }
    if (decision.status === 'pass-normalized') {
      call.arguments = decision.args;
    }
    // pass / undetermined(校验器抛异常,fail-open 已记 validatorThrew)→ 原路径继续。
    return null;
  }
  // 刻意放在**批准弹窗之前** —— 弹窗与"批准 = 执行"的同一引用传递链路(上一票实测出的
  // 语义)在此完全不受影响。
  shadowValidateToolArguments(tool, call.arguments);
  return null;
}

/**
 * 「确认回调契约」的**唯一判定出口**(类型契约见 `DangerousConfirmationCallback`)。
 *
 * 三条结局互斥且必居其一,不做第四档猜测:
 *   - 无回调 ⇒ `no-channel`(安全默认:拒绝,而不是"没人应答 = 放行");
 *   - 回调答 false ⇒ `declined`;
 *   - 回调答 true  ⇒ `approved`。
 * 回调自身抛错**不在此吞掉** —— 由回调实现方按其平台语义决定(`createDangerGate` 的实现
 * 会 fail-closed 答 false),本函数不擅自把异常改写成任何一种结局。
 *
 * 调用方不得自行读 `ctx.confirmDangerous` 判"有没有渠道":本地危险闸与权限轴 ask 闸
 * 都只认本函数返回值(测试 `tests/danger-confirm-contract.test.ts` 钉住三格)。
 */
export async function resolveDangerousConfirmation(
  ctx: Pick<ToolContext, 'confirmDangerous'>,
  tool: Tool,
  args: Record<string, unknown>,
): Promise<DangerousConfirmationOutcome> {
  const confirm = ctx.confirmDangerous;
  if (!confirm) return { kind: 'no-channel', via: 'absent' };
  const approved = await confirm(tool, args);
  return approved
    ? { kind: 'approved', via: 'callback' }
    : { kind: 'declined', via: 'callback' };
}

/**
 * hub remote 工具的批准闸(G-401 拍板②,唯一实现)。
 *
 * 与本地闸(requiresUserConfirmation 路径)的关系:判定源不同 —— 本地 Tool 有契约
 * (alwaysAsk / approvalExemption / 租约漂移),remote 只有 ToolHandle 自述的 dangerLevel;
 * 交互原语**同一组**:runPermissionRequest 钩子(四形状应答)+ ctx.confirmDangerous +
 * noteDangerousApproval 披露记账,不另写第二份策略。
 *
 * 钩子应答的差异(如实登记,不静默吞):
 *   - 'deny' / 钩子失败阻断:与本地同形,原样拒;
 *   - 'allow':钩子替人应答,放行(与本地 hookApproved 同语义);
 *   - 'modify':remote 没有可本地校验的 ToolParameter schema(与影子校验的 remote 覆盖面
 *     缺口同一条纪律,见 executeToolCall hub 分支注)—— 改写后的输入既不能校验也不能
 *     透传 ⇒ **不采纳改写**,落回人工确认(按原始参数问人),两个方向都不静默。
 *
 * 返回 null = 放行(或本来就不需要问);否则返回拒绝 ToolResult(fail-closed:
 * 无 confirmDangerous 回调 = 'no-confirmation-channel',回调答假 = 'user-declined')。
 */
/**
 * 危险工具的唯一放行/拒绝出口(票 A 单源面)。
 *
 * 本地闸与 remote hub 闸共用:审批面只读一次、拒绝头语只拼一次、审计只发一次。
 * `hookApproved` = 钩子已替人应答确认窗(远程闸在调用前就返回,本地闸仍要披露记账)。
 */
async function denyOrApproveDangerous(
  tool: Tool,
  call: ParsedToolCall,
  ctx: ToolContext,
  opts: {
    leaseContentDrifted?: boolean;
    hookApproved?: boolean;
    recordLease?: boolean;
    noteOnHookApproved?: boolean;
  } = {},
): Promise<ToolResult | null> {
  const dangerLevel = tool.dangerLevel ?? 'write';
  if (opts.hookApproved) {
    if (opts.noteOnHookApproved) {
      noteDangerousApproval(ctx.allowDangerous === true, tool.name);
      if (opts.recordLease) {
        recordApprovedInvocation({
          toolName: tool.name,
          invocationContent: JSON.stringify(call.arguments ?? null),
          dangerLevel,
          workspaceId: leaseWorkspaceIdOf(ctx.workspacePath),
        });
      }
    }
    return null;
  }

  // 契约判定只走唯一出口:缺席 ⇒ no-channel(拒绝),答假 ⇒ declined,答真 ⇒ approved。
  const outcome = await resolveDangerousConfirmation(ctx, tool, call.arguments);
  if (outcome.kind === 'approved') {
    noteDangerousApproval(ctx.allowDangerous === true, tool.name);
    if (opts.recordLease) {
      recordApprovedInvocation({
        toolName: tool.name,
        invocationContent: JSON.stringify(call.arguments ?? null),
        dangerLevel,
        workspaceId: leaseWorkspaceIdOf(ctx.workspacePath),
      });
    }
    return null;
  }

  const denial = buildToolDenial({
    gate: opts.leaseContentDrifted ? 'lease-digest-drift' : 'dangerous-gate',
    /**
     * 归因三档,顺序即判据:
     *  1. `ctx.approverAvailable === false` ⇒ `no-approver`(本会话没人可问,优先于下面两档:
     *     无论回调在不在场、答的是不是 false,这里都不可能是"人拒的");
     *  2. 回调答假 ⇒ `user-declined`(真有人在确认窗上说了不);
     *  3. 回调缺席 ⇒ `no-confirmation-channel`(宿主没接确认渠道)。
     */
    decider:
      ctx.approverAvailable === false
        ? 'no-approver'
        : outcome.kind === 'declined'
          ? 'user-declined'
          : 'no-confirmation-channel',
    tool: call.name,
    args: call.arguments,
  });
  auditToolDenial(denial);
  return {
    success: false,
    output: '',
    error:
      (opts.leaseContentDrifted
        ? `工具 ${call.name} 的本次参数与租约批准过的内容不符(摘要漂移)，旧批准失效，需重新确认`
        : denial.decider === 'no-approver'
          // 无审批人:文案必须点破"没人被问过",不得让读者以为有人拒绝了本次调用。
          ? `本会话无审批人，需确认的调用一律不执行: ${call.name}`
          : `危险操作被拒绝(需用户确认): ${call.name}`) + `\n${denialErrorSuffix(denial)}`,
    errorType: 'permission_denied',
    denial,
  };
}

async function gateRemoteHubTool(
  handle: ToolHandle,
  call: ParsedToolCall,
  ctx: ToolContext,
): Promise<ToolResult | null> {
  const desc = handle.describe();
  if (desc.dangerLevel !== 'dangerous') return null;
  // ctx.confirmDangerous 的签名要 Tool —— remote 没有本地 Tool 对象,给闸一个**只读视图**:
  // name/description 来自 ToolHandle 自述,档位照实 'dangerous';execute 是死桩(闸与
  // confirmDangerous 的实现都只读档位与名字,没有任何路径会调它)。
  const toolView: Tool = {
    name: call.name,
    description: desc.description,
    parameters: {},
    required: [],
    dangerLevel: 'dangerous',
    execute: async () => ({ success: false, output: '' }),
  };
  const hookRes = await runPermissionRequest(call.name, call.arguments);
  if (!hookRes.proceed) {
    return {
      success: false,
      output: '',
      error: `permissionRequest 钩子执行失败，本次调用被阻断: ${hookRes.reason ?? '未取到结果'}`,
      errorType: 'permission_denied',
    };
  }
  if (hookRes.permission === 'deny') {
    return {
      success: false,
      output: '',
      error: `钩子 "${hookRes.permissionSource ?? '-'}" 拒绝了本次调用${hookRes.reason ? `: ${hookRes.reason}` : ''}`,
      errorType: 'permission_denied',
    };
  }
  if (hookRes.permission === 'allow') return null;
  return denyOrApproveDangerous(toolView, call, ctx);
}

async function executeToolCallInner(
  call: ParsedToolCall,
  ctx: ToolContext,
): Promise<ToolResult> {
  // 能力模式执行闸(2026-11-28):与提示面同一份白名单,这里是真的拒,且必须在
  // hub 分支之前 —— hub 路径会先 dispatch 再 return,放在后面等于给远程工具留后门。
  // 归一化后再判:包装名(`functions.write_file`)按注册名裁决,不能因写法漏过。
  // 缺席(undefined)= 不介入:full 档 / 测试 / 嵌入式调用行为与引入前逐字节相同。
  if (ctx.allowedToolNames) {
    const canonical = resolveRegisteredTool(call.name)?.tool.name ?? call.name;
    if (!ctx.allowedToolNames.has(canonical)) {
      // 走统一拒绝出口:审计可见、结构化归因(code-mode / mode-deny)、出路文案唯一。
      // 与 rule-deny 分开是刻意的 —— 改启动参数救不了它,只能换模式。
      const denial = buildToolDenial({
        gate: 'code-mode',
        decider: 'mode-deny',
        tool: canonical,
        args: call.arguments,
      });
      auditToolDenial(denial);
      return {
        success: false,
        output: '',
        error:
          `工具 ${canonical} 在当前能力模式下不可用(可用工具 ${ctx.allowedToolNames.size} 枚)。` +
          `本条没有执行任何动作。\n${denialErrorSuffix(denial)}`,
        errorType: 'permission_denied',
        denial,
      };
    }
  }
  // P1-5 Computer Hub 集成:flag 启用时优先走 CompoundResolver.dispatch(local-shadows-remote)
  // ToolNotFoundError 时 fallback 到原 getTool 路径(零回归保障);其他错误转 ToolResult 返回。
  // 横切关注点(permission / rate limit / retry)在 hub 未启用或 fallback 时仍由原路径处理。
  if (hubEnabled && hubResolver) {
    const resolver = hubResolver;
    // 入参校验覆盖面(L15134-②,2026-10-15 补):本分支曾因"拿不到 Tool 对象"整体跳过
    // 影子/enforce 校验(源码注释自标"本票不扩面")。现读判据:CompoundResolver 是
    // local-shadows-remote,而 hubLocalRegistry 的每个条目都 wrap 自主 registry
    // (enableToolHub 启用时快照 + registerTools 在启用期间同步)—— 所以**本地解析**
    // 的调用(全部内建工具,以及非 hub-adapter 路径注册的 MCP 工具)用 getTool 就能
    // 拿回将要执行的那个真实 Tool,与本地路径同一判据(共用 applyToolArgValidation,
    // 不写第二份校验)。拒绝同样发生在 dispatch 之前:一条参数就不合法的调用没有
    // 可执行的事,也不该消耗墙钟预算。
    // 剩余缺口(如实登记,不假判绿):仅 **remote 解析**(hub-adapter 路径注册的 MCP
    // 工具)仍拿不到 Tool —— 其 ToolDescription.parameters 是 inputSchema 原貌
    // (mcp-adapter.ts:100-102 的约定),不是 ToolParameter 属性表;在执行器层按形状
    // 猜转换会把垃圾 schema 喂进校验器 ⇒ 假拒绝(把正常调用改红),比不校验更坏。
    // 那一族维持不校验,与 G-712"推不出 schema 不得兜空表冒充已校验"同一条纪律。
    const hubTool = getTool(call.name);
    if (hubTool) {
      // 注册三段式同样覆盖 hub 本地解析:装饰必须在 schema 校验之前，deny 必须在 dispatch 之前。
      const hubRegRejection = applyToolRegistration(hubTool, call, ctx);
      if (hubRegRejection) return hubRegRejection;
      const rejection = applyToolArgValidation(hubTool, call);
      if (rejection) return rejection;
    }
    // 79 号票双轴闸同样覆盖 hub 分支(2026-10-25):hub 路径在本地路径之前 return,
    // 若不在这里问一次,"启用 toolHub 即绕过双轴"就是一个结构性后门。remote 工具拿不到
    // 完整 Tool 对象 ⇒ 按名字 + 缺省 dangerLevel 归类(危险级缺省与 MCP 适配层同口径);
    // hub 分支没有既有确认闸,所以 ask 一律就地处理(有渠道问、无渠道拒),不传 skipIfLegacyConfirm。
    const hubAxisRejection = await gatePermissionAxis(
      hubTool ?? { name: call.name, dangerLevel: 'dangerous' },
      call,
      ctx,
      // 注册声明 ask 在 hub 分支也要问:axis=allow 时不能直接放过去。
      { forceAsk: isAskApproval(hubTool?.registration?.approval) },
    );
    if (hubAxisRejection) return hubAxisRejection;
    // 权限轴缺席时 gatePermissionAxis 整段不介入;注册声明 ask 不能因此漏问。
    if (hubTool && isAskApproval(hubTool.registration?.approval) && !ctx.permissionAxis) {
      const denied = await denyOrApproveDangerous(hubTool, call, ctx);
      if (denied) return denied;
    }
    // G-401 拍板②(2026-10-07):remote(MCP 适配层)工具的批准闸。
    // 本地 Tool 的批准闸在下方原路径(requiresUserConfirmation → 钩子 → confirmDangerous);
    // remote 工具没有本地 Tool 对象,那条路径结构上到不了 —— 此前 hub 分支对 remote 是
    // 零闸直发,而适配层又把缺省标成 'read' ⇒ 整族 remote 工具两轴全免批。
    // 现按 ToolHandle 自述档位补闸:'dangerous'(缺省档)必须过与本地同一组交互原语
    // (runPermissionRequest 钩子 + ctx.confirmDangerous),无回调一律拒(fail-closed);
    // 白名单内显式 'read'(唯一降档通道,见 hub/mcp-adapter.ts 的 MCP_READONLY_TOOL_ALLOWLIST)
    // 不进本闸。本闸只管"要批准"这一轴 —— 失败不自动重跑由 hub 分支无重试的结构保证。
    const hubResolved = resolver.resolve(call.name);
    if (hubResolved && hubResolved.kind === 'remote') {
      const gateRejection = await gateRemoteHubTool(hubResolved.handle, call, ctx);
      if (gateRejection) return gateRejection;
    }
    // G-175 扩面(2026-10-24):hub 分支的 allowed-tools 影子记账点。记账只需要工具名 ——
    // 本地可解析时取 canonical(与本地分支同形,别名不双记),remote 工具按 call.name 记。
    // 位置与本地分支同一语义:入参校验闸与 remote 批准闸都已放行、dispatch 之前,记的是
    // "这一趟真会跑";返回值必须丢弃 —— 它不是任何判定的输入,拿它分支就是 enforce。
    observeShadowToolCall(hubTool ? hubTool.name : call.name);
    try {
      // hub 路径同样收进唯一出口:拿不到本地 Tool 对象时(remote 工具)按**默认档**
      // 约束墙钟预算 —— 特性开关不得成为绕过墙钟预算的第二条执行路径。
      // G-426:活动上报口随 ctx 下发,长跑远端工具同样能重排空闲窗(与本地分支同一语义)。
      return await executeWithinExecBudget({ name: call.name }, ctx, (signal, reportActivity) =>
        resolver.dispatch(call.name, call.arguments, {
          ...ctx,
          ...(signal ? { signal } : {}),
          ...(reportActivity ? { reportExecActivity: reportActivity } : {}),
        }),
      );
    } catch (err) {
      if (!(err instanceof ToolNotFoundError)) {
        return {
          success: false,
          output: '',
          error: err instanceof Error ? err.message : String(err),
        };
      }
      // ToolNotFoundError: fallback 到原 getTool + 执行路径
    }
  }
  const resolved = resolveRegisteredTool(call.name);
  if (!resolved) {
    // 没命中不可怕,给不出下一步才可怕:近名建议是让模型在同一轮就能改对(而不是盲猜重发)。
    const suggestions = suggestToolNames(call.name, Array.from(registry.keys()));
    const tail = suggestions.length > 0 ? `; closest matches: ${suggestions.join(', ')}` : '';
    return { success: false, output: '', error: `未知工具: ${call.name}${tail}`, errorType: 'not_found' };
  }
  const { tool } = resolved;
  if (resolved.normalized) {
    // 只差格式时按注册名执行,并把 call.name 改写成注册名 —— 后续权限判定、审计台账、
    // PostToolUse 钩子看到的都必须是**真被执行的那个工具**,不能一半旧名一半新名。
    call.name = tool.name;
  }
  // 注册三段式①:静态 deny 先于参数校验/装饰/任何执行分支 —— 被下架的工具不该再泄露 schema 细节。
  // 归因复用 permission-rule/rule-deny(注册声明就是一条静态规则,不新造 decider 档)。
  // 注册三段式②:执行前装饰参数(补默认值/补元数据),装饰后仍要过同一套 schema 校验。
  const regRejection = applyToolRegistration(tool, call, ctx);
  if (regRejection) return regRejection;
  // 入参校验唯一应用点(档位语义与 repair 共存纪律见 applyToolArgValidation 头注):
  // 违规 ⇒ 拒绝直接 return(不进权限/批准/限流/执行任何一环)。
  const argRejection = applyToolArgValidation(tool, call);
  if (argRejection) return argRejection;
  // P0-7 Permission rules:白名单/黑名单拦截(在 rate limit 之前,避免被限流工具仍消耗配额)
  // 权限租约(默认关闭):`activePermissionLease()` 为 null 时走的仍是改造前那一份
  // `checkPermission` 调用,行为逐字不变;有租约时也**只**可能把 rules 里的 'ask'
  // 放宽成放行 —— 'deny'(黑名单/不在白名单)与下方 `dangerous` 确认闸都不受影响。
  let leaseContentDrifted = false;
  if (ctx.permissions) {
    const lease = activePermissionLease();
    // `dangerLevel ?? 'write'`:该参数只被用来拒绝"把 dangerous 放宽",undefined 在本函数的
    // 既有语义里等同非危险(下方确认闸判的是 `=== 'dangerous'`),取 write 档是保守写法。
    const perm = lease
      ? checkRulesWithLease(
          call.name,
          ctx.permissions,
          tool.dangerLevel ?? 'write',
          lease,
          JSON.stringify(call.arguments ?? null),
          withPermissionKeyAliases(tool.nameAliases, tool.contract?.permission?.permissionKey),
          {
            matchSources: tool.contract?.permission?.matchSources,
            invocationArguments: call.arguments,
          },
        )
      : checkPermissionRules(
          call.name,
          ctx.permissions,
          withPermissionKeyAliases(tool.nameAliases, tool.contract?.permission?.permissionKey),
          {
            matchSources: tool.contract?.permission?.matchSources,
            invocationArguments: call.arguments,
          },
        );
    if (!perm.allowed) {
      // 可诊断化收口:原错误串逐字保留(既有回归以 `toContain` 断言它),其后追加 ASCII 出路行;
      // 三问(哪道闸/出路/参数摘要)以结构化字段在返回体可断言。判定本身一个字节都没动。
      const denial = buildToolDenial({
        gate: 'permission-rule',
        decider: 'rule-deny',
        tool: call.name,
        args: call.arguments,
      });
      auditToolDenial(denial);
      const ruleMsg = perm.reason ?? `工具 ${call.name} 被权限规则拒绝`;
      return {
        success: false,
        output: '',
        error: `${ruleMsg}\n${denialErrorSuffix(denial)}`,
        errorType: 'permission_denied',
        denial,
      };
    }
    // 执行点必须把内容喂进判定,并且**必须消费漂移结论**:
    // `checkRulesWithLease` 在摘要不符时返回 `allowed:true + requiresApproval:true`,
    // 而本函数原先只看 `!perm.allowed` ⇒ 整套槽位指纹在运行时是死代码(造好没装车)。
    leaseContentDrifted = 'approvalState' in perm && perm.approvalState === 'content-drifted';
  }
  // 79 号票权限双轴闸:沙箱面在写工具内由 authorizeWritePath 判过(与路径强相关),这里判
  // 命令/技能/MCP 的沙箱面 + 所有类别的审批面。位置在 permission rules 之后、限流之前:
  // 规则是显式名单(最具体,先拒),轴是默认授权(被规则收紧后不再放回);被拒的调用不消耗限流配额。
  const axisRejection = await gatePermissionAxis(tool, call, ctx, { skipIfLegacyConfirm: true });
  if (axisRejection) return axisRejection;
  // P1-4 Rate limiting:同一工具 10 秒内最多 5 次,超限返回 error
  const rateLimit = checkRateLimit(call.name);
  if (!rateLimit.allowed) {
    return { success: false, output: '', error: rateLimit.reason, errorType: 'rate_limited' };
  }
  // 批准闸:四条"必须问"的判据集中在 `requiresUserConfirmation()` 一处(唯一实现,不在这里再抄一遍)。
  // 走到这一行时权限规则**已经放行**(上面 deny 已 return),所以 alwaysAsk 结构上
  // 不可能把一次静态拒绝变成"问一次再放行" —— 那条规格写在 tool-contract.ts:200。
  //
  // G-916424 批准闸旁路:确认窗先交 permissionRequest 钩子应答(四形状 deny/allow/ask/modify)。
  // 无 permissionRequest 钩子 / 钩子失败 / 应答残缺 ⇒ permission 缺省,下方每一格与改前逐字同形。
  let hookApproved = false;
  if (requiresUserConfirmation(tool, leaseContentDrifted)) {
    const hookRes = await runPermissionRequest(tool.name, call.arguments);
    if (!hookRes.proceed) {
      // 仅当用户显式配了 blockOnError 且钩子链失败才走到这:与 preToolCall 阻断同向。
      // 失败不猜成任何应答形状(三态不混流),审计面不伪造 denial 行。
      return {
        success: false,
        output: '',
        error: `permissionRequest 钩子执行失败，本次调用被阻断: ${hookRes.reason ?? '未取到结果'}`,
        errorType: 'permission_denied',
      };
    }
    if (hookRes.permission === 'deny') {
      // deny 是输出协议(钩子明确说"不"),与钩子失败严格分流;tool-denial 的 decider
      // 闭集没有"钩子拒绝"这一档(该文件不在本票射程),故不伪造审计行,事实进错误串。
      return {
        success: false,
        output: '',
        error: `钩子 "${hookRes.permissionSource ?? '-'}" 拒绝了本次调用${hookRes.reason ? `: ${hookRes.reason}` : ''}`,
        errorType: 'permission_denied',
      };
    }
    if (hookRes.permission === 'modify' && hookRes.modifiedInput !== undefined) {
      const modified = hookRes.modifiedInput;
      // ① 二次 schema 校验(上游 :423-428 同型):失败 ⇒ 不执行,错误带 hook 上下文
      //   (钩子名 + 违规清单),模型看到的是"钩子改坏了"而不是裸 schema error。
      let recheck: ReturnType<typeof validateToolArguments> | undefined;
      try {
        recheck = validateToolArguments(modified, resolveSchemaOrThrow(tool));
      } catch {
        // schema 缺席/畸形:与首过 shadow 校验的 fail-open 同向(不因钩子改写引入第二套
        // 缺席语义),原路径继续 —— 语义是"无从校验",不是"校验通过"。
        recheck = undefined;
      }
      if (recheck && !recheck.valid) {
        return {
          success: false,
          output: '',
          error: `钩子 "${hookRes.permissionSource ?? '-'}" 改写后的输入未通过参数校验，本次调用不执行。violations -> ${formatValidationErrorsLine(recheck.errors)}`,
          errorType: 'invalid_arguments',
        };
      }
      // ② 改后必须按改后内容重判权限(上游 permission-flow.ts:249 原话"修改后的输入不能沿用
      //    修改前的权限结果")。规则面用改后内容重跑;租约槽位摘要按 invocationContent 绑定 ⇒
      //    改后内容与旧批准摘要不符自动落 content-drifted —— 反向锁在我方的结构落点。
      let driftedAfterModify = false;
      if (ctx.permissions) {
        const lease = activePermissionLease();
        const perm2 = lease
          ? checkRulesWithLease(
              call.name,
              ctx.permissions,
              tool.dangerLevel ?? 'write',
              lease,
              JSON.stringify(modified ?? null),
              withPermissionKeyAliases(tool.nameAliases, tool.contract?.permission?.permissionKey),
              {
                matchSources: tool.contract?.permission?.matchSources,
                invocationArguments: modified ?? call.arguments,
              },
            )
          : checkPermissionRules(
              call.name,
              ctx.permissions,
              withPermissionKeyAliases(tool.nameAliases, tool.contract?.permission?.permissionKey),
              {
                matchSources: tool.contract?.permission?.matchSources,
                invocationArguments: modified ?? call.arguments,
              },
            );
        if (!perm2.allowed) {
          // 规则拒绝是真实"说不":gate/decider 与首过同形,审计行如实可记。
          const denial = buildToolDenial({
            gate: 'permission-rule',
            decider: 'rule-deny',
            tool: call.name,
            args: modified,
          });
          auditToolDenial(denial);
          const ruleMsg = perm2.reason ?? `工具 ${call.name} 被权限规则拒绝`;
          return {
            success: false,
            output: '',
            error: `${ruleMsg}\n${denialErrorSuffix(denial)}`,
            errorType: 'permission_denied',
            denial,
          };
        }
        driftedAfterModify = 'approvalState' in perm2 && perm2.approvalState === 'content-drifted';
      }
      // ③ 待判格④(上游 permission-input-recheck.ts:71-83 对"重判得 ask 但非 project-rule"
      //    选择不回问/静默放行,其注释未声明是否故意):我方**禁止抄这一格的静默** ——
      //    重判后是否仍须人批,一律以 requiresUserConfirmation(工具契约 + 改后漂移面)为准:
      //    须批 ⇒ 回人工确认窗(人在窗里看到的就是改后输入),无确认渠道 ⇒ 拒,两个方向都不静默。
      call.arguments = recheck && recheck.coercedFields.length > 0 ? recheck.coerced : { ...modified };
      leaseContentDrifted = driftedAfterModify;
      // modify ≠ allow(反向锁):改写不改授权,是否还要窗由下方用改后状态重判决定。
    } else if (hookRes.permission === 'allow') {
      // 钩子替人应答确认窗(票意:"测试环境自动 allow")。放行仍走下方披露记账路径,可追溯。
      hookApproved = true;
    }
    // 'ask' / 无应答 ⇒ 落回原人工窗(下方,逐字不变)。
  }
  if (requiresUserConfirmation(tool, leaseContentDrifted)) {
    const denied = await denyOrApproveDangerous(tool, call, ctx, {
      leaseContentDrifted,
      hookApproved,
      recordLease: true,
      noteOnHookApproved: true,
    });
    if (denied) return denied;
  }
  // G-427 第①步(机主 2026-10-10 拍板「先影子记账一周再开真门控」):allowed-tools 的影子记账点。
  // 位置刻意在**所有既有闸门放行之后、真正执行之前** —— 记的是"这一趟真会跑"。已被权限规则 /
  // 限流 / 确认窗拒掉的调用不记:白名单真生效时它们同样被拒,记两遍等于把一件事算两次。
  // 返回值必须丢弃 —— 它不是任何判定的输入,拿它分支就是 enforce(本票明令禁止)。
  // 永不抛、永不改 args、不改返回值;hub 分支的对应记账点在上方 dispatch 之前
  // (G-175 扩面,2026-10-24),两条路径共用同一本影子账。
  observeShadowToolCall(tool.name);
  // P1-5 Error recovery:read 工具失败自动重试 1 次 + 100ms 退避;write/dangerous 不重试(避免副作用)
  const executed = await executeWithRetry(tool, call.arguments, ctx);
  // H-5:ToolResultBudgetContract 在 executor 边界消费 —— handler 产出回灌模型之前按声明预算
  // 裁剪/标注。契约缺席 ⇒ 原样返回(零行为变更);hub 分支拿不到本地 Tool 对象,与上方
  // shadowValidateToolArguments 的已知覆盖面缺口同型,本票不扩面。
  // 2026-11-30:额外传本次调用的关键词，裁剪时从被裁段回收最相关的少量行（见 buildFocusBlock）。
  return withToolResultBudget(tool, executed, extractFocusTerms(call.arguments));
}

/**
 * 工具失败档的统一派发口(postToolUseFailure):工具**执行抛错**与返回失败结果两种情况
 * 都走这里,载荷带工具名与错误文本。hook 自身抛错由 runHook 内部兜底;本函数不再造第二层
 * 异常 —— 抛错路径的原始错误必须原样上抛(见 executeToolCall 的 catch)。
 */
async function firePostToolUseFailure(
  call: ParsedToolCall,
  ctx: ToolContext,
  errorText: string,
): Promise<void> {
  const res = await runHook('postToolUseFailure', {
    workspacePath: ctx.workspacePath,
    toolName: call.name,
    error: errorText,
  });
  surfaceHookOutcome('postToolUseFailure', res);
}

/**
 * 工具终态的两档事后钩子 —— **互斥且只发一次**:
 *  - 拒绝类(结果带 denial)⇒ permissionDenied(事后通知,不改判定);
 *  - 其余非成功结果 ⇒ postToolUseFailure;
 *  - 成功结果两条都不发。
 * 位置在 assembleToolResultProjections 之后:钩子看到的是最终投影,而不是中间态。
 * 钩子链的任何故障都不许改写本次 ToolResult(返回值逐字不变)。
 */
async function fireToolOutcomeHooks(
  call: ParsedToolCall,
  ctx: ToolContext,
  result: ToolResult,
): Promise<void> {
  if (result.denial) {
    const res = await runHook('permissionDenied', {
      workspacePath: ctx.workspacePath,
      toolName: call.name,
      reason: result.denial.decider,
      error: result.error,
    });
    surfaceHookOutcome('permissionDenied', res);
    return;
  }
  if (!result.success) {
    await firePostToolUseFailure(call, ctx, result.error ?? 'unknown error');
  }
}

/**
 * G-109 终态出口:全部 return 分支(hub / 本地 / 各道拒绝闸)共用同一个装配点,
 * 保证"三条投影一次写齐"不靠每条分支自觉。装配内部不改早退判定的任何字段。
 *
 * 2026-11-06 追加两档事后钩子:拒绝类(permissionDenied)与失败类(postToolUseFailure)
 * 只在这一个出口派发,不散落进各条早退分支(否则"拒绝"与"失败"会被不同分支各报一次)。
 * 抛错路径先补一条 postToolUseFailure,**然后原样 rethrow** —— 钩子侧故障不得吞掉
 * 或替换原始错误(那是把失败路径自身变成异常源)。
 */
export async function executeToolCall(
  call: ParsedToolCall,
  ctx: ToolContext,
): Promise<ToolResult> {
  return runWithToolHookScope(async () => {
    // 幂等双键：调用方给了原生 tool_call id 时，把本次调用绑定到上下文副本。
    // 不能写回共享 ctx —— 并行批次里的两条调用会互相覆盖，重试时反而串到别的 id。
    const callCtx: ToolContext = call.id
      ? { ...ctx, toolCallId: call.id }
      : ctx;
    // F-097 中央 preToolCall 闸:所有工具(含 read/list/grep/glob/skill/MCP/subagent)
    // 都从这里统一过一遍;工具体内已自己接线的第二次调用由 scope 折成"已派发空结果",
    // 不重复跑钩子(避免同一调用两次审计/两次拦截)。
    // 工具名走 toHookToolName:run_command 在 hooks.json 里长期叫 "bash",不能因中央派发
    // 改名就让既有 matchTool 配置静默失效。
    const preInput =
      call.name === 'run_command'
        ? { ...call.arguments, cwd: callCtx.workspacePath }
        : call.arguments;
    const pre = await runPreToolCall(toHookToolName(call.name), preInput, callCtx.signal);
    if (!pre.proceed) {
      return {
        success: false,
        output: '',
        error: pre.reason ?? `preToolCall 钩子阻断 ${call.name}`,
        errorType: 'permission_denied',
      };
    }
    let result: ToolResult;
    try {
      result = assembleToolResultProjections(await executeToolCallInner(call, callCtx));
    } catch (error) {
      try {
        await firePostToolUseFailure(call, callCtx, error instanceof Error ? error.message : String(error));
      } catch {
        // 钩子链故障不得替换原始错误;原始错误在下一行照常上抛。
      }
      throw error;
    }
    try {
      await fireToolOutcomeHooks(call, callCtx, result);
    } catch {
      // 钩子链故障不得改写成败/成功,也不得把结果路径变成第二异常源:结果原样返回。
    }
    // F-097 中央 postToolCall 闸:工具体内没有任何 post 派发时才补一次标准载荷
    // (一次且仅一次)。
    // F-125:载荷带**真实输出**(不是工具手写的摘要);脱敏与截断在 runPostToolCall 内统一做。
    // `path` 随参数带出:编辑类工具的内置安全扫描腿靠它定位文件(F-038),不能因载荷统一而失明。
    if (shouldDispatchCentralPostHook()) {
      try {
        const postPayload: Record<string, unknown> = {
          success: result.success,
          output: result.output,
          error: result.error,
        };
        const argPath = call.arguments?.path;
        if (typeof argPath === 'string' && argPath !== '') postPayload.path = argPath;
        await runPostToolCall(toHookToolName(call.name), postPayload, callCtx.signal, callCtx.workspacePath);
      } catch {
        // 同 fireToolOutcomeHooks:钩子故障不改结果。
      }
    }
    // 热使用上报(2026-11-28):只报**成功**执行 —— 失败调用不构成"这枚工具常用",
    // 不该被揭示预算的 LRU 保护。缺席注入口时零行为变化。
    if (result.success && typeof callCtx.noteToolUsage === 'function') {
      try {
        callCtx.noteToolUsage(call.name);
      } catch {
        // 上报是旁路:不得因它改变工具结果。
      }
    }
    // 第四十二轮:弃用工具被真的调用了,就在结果尾部补一句「建议改用 X」。
    // 不改 output 的结构、只在尾部追加一行文本:模型读到的是同一次调用结果 + 一条迁移提示。
    // 未声明 deprecation 的工具零行为变化(当前内置工具都没有声明)。
    const deprecated = deprecationNoticeOf(call.name);
    if (deprecated !== null && result.success) {
      result = { ...result, output: `${result.output}\n\n[提示] ${deprecated}` };
    }
    return result;
  });
}

/** 按名字(含归一化兜底)找工具的弃用提示;找不到或没声明都返回 null */
function deprecationNoticeOf(name: string): string | null {
  const direct = registry.get(name);
  if (direct) return deprecationNotice(direct);
  const resolved = resolveToolName(name, Array.from(registry.keys()));
  if (!resolved) return null;
  const tool = registry.get(resolved);
  return tool ? deprecationNotice(tool) : null;
}

/**
 * 权限双轴执行闸(79 号票在工具执行面的**唯一**应用点;判定本体在 @ihui/types)。
 *
 * 三态处理:
 *  - `deny` ⇒ 直接拒绝,错误串 = 机器可读 reason + 可执行出路(hint),errorType=permission_denied;
 *  - `ask` ⇒ **既有确认闸已经会问的**(requiresUserConfirmation)交给它,避免同一次调用问两遍;
 *    只有既有闸不会问的那几格(如 untrusted / on-failure 下的写工具)才在这里补问;
 *    非交互会话没有确认渠道 ⇒ 拒(fail-closed,不把"没人可问"读成"默许");
 *  - `allow` ⇒ 放行,后续既有链路一字不变。
 *
 * `ctx.permissionAxis` 缺席 ⇒ 整段不介入(嵌入式调用/测试零行为变更);这不是"默认放宽":
 * 生产装配点 `setupAgentTools` 无条件注入(settings 缺配置时落 DEFAULT_SANDBOX_PROFILE)。
 */
async function gatePermissionAxis(
  tool: Pick<Tool, 'name' | 'dangerLevel'>,
  call: ParsedToolCall,
  ctx: ToolContext,
  opts: { skipIfLegacyConfirm?: boolean; forceAsk?: boolean } = {},
): Promise<ToolResult | null> {
  const axis = ctx.permissionAxis;
  if (!axis) return null;
  const gate = evaluateToolAxis(axis, tool);
  if (gate.decision === 'allow' && opts.forceAsk !== true) return null;
  const detail = [gate.reason, gate.hint].filter((v): v is string => !!v).join('\n');
  if (gate.decision === 'deny') {
    return {
      success: false,
      output: '',
      error: `权限轴拒绝: ${detail}`,
      errorType: 'permission_denied',
    };
  }
  // 本地路径:既有确认闸已经会问的交给它(避免同一次调用问两遍)。hub 分支没有既有确认闸,
  // 所以不传 skipIfLegacyConfirm ⇒ ask 一律在这里问/拒(比现状只严不宽)。
  if (opts.skipIfLegacyConfirm && requiresUserConfirmation(tool as Tool)) return null;
  // 与本地危险闸共用同一份契约判定(不在这里再抄一遍"有没有渠道"):
  // 缺席 ⇒ no-channel 拒绝;答假 ⇒ declined 拒绝;答真 ⇒ 放行并记账。
  const outcome = await resolveDangerousConfirmation(ctx, tool as Tool, call.arguments);
  if (outcome.kind === 'no-channel') {
    return {
      success: false,
      output: '',
      error: `需要用户确认但当前会话没有确认渠道,本次调用不执行: ${detail}`,
      errorType: 'permission_denied',
    };
  }
  if (outcome.kind === 'declined') {
    return {
      success: false,
      output: '',
      error: `用户拒绝了本次调用: ${detail}`,
      errorType: 'permission_denied',
    };
  }
  noteDangerousApproval(ctx.allowDangerous === true, tool.name);
  return null;
}

// ==================== P1-4 Rate limiting(滑动窗口计数)====================

export interface RateLimitOptions {
  windowMs?: number;
  maxCalls?: number;
}

/** 限流参数可 env 覆盖:派单会话的侦察阶段(连续 read/grep)会被 5 次/10 秒卡死。 */
function rateLimitEnvInt(name: string): number | undefined {
  const raw = process.env[name]
  if (!raw) return undefined
  const n = Number(raw)
  return Number.isInteger(n) && n > 0 ? n : undefined
}
const DEFAULT_RATE_LIMIT_WINDOW_MS = rateLimitEnvInt('IHUI_TOOL_RATE_LIMIT_WINDOW_MS') ?? 10_000;
// 2026-12-12:5 → 20。实测自治会话第一轮就撞「10 秒内已调用 5 次」被拒,
// 模型被迫反复等 4~5 秒,6 轮预算里光等待就吃掉一半。20 次对读代码够用,
// 仍远小于失控批量(每次工具调用还要过沙盒/权限两道),防失控语义不变。
const DEFAULT_RATE_LIMIT_MAX_CALLS = rateLimitEnvInt('IHUI_TOOL_RATE_LIMIT_MAX') ?? 20;
const toolCallTimestamps = new Map<string, number[]>();
let globalRateLimitOpts: RateLimitOptions = {};

/**
 * 检查工具调用频率是否超限(滑动窗口算法)。
 *
 * 默认:同一工具 10 秒内最多 5 次。超限返回 { allowed: false, reason },executeToolCall 会以此拒绝执行。
 * 滑动窗口比固定窗口更公平 — 不会因为跨越窗口边界而突然允许突发流量。
 */
export function checkRateLimit(toolName: string, opts: RateLimitOptions = {}): { allowed: boolean; reason?: string } {
  const windowMs = opts.windowMs ?? globalRateLimitOpts.windowMs ?? DEFAULT_RATE_LIMIT_WINDOW_MS;
  const maxCalls = opts.maxCalls ?? globalRateLimitOpts.maxCalls ?? DEFAULT_RATE_LIMIT_MAX_CALLS;
  const now = Date.now();
  const timestamps = toolCallTimestamps.get(toolName) ?? [];
  const recent = timestamps.filter((t) => now - t < windowMs);
  if (recent.length >= maxCalls) {
    const oldest = recent[0]!;
    const waitMs = windowMs - (now - oldest);
    return {
      allowed: false,
      reason: `工具 ${toolName} 触发限流:${windowMs / 1000} 秒内已调用 ${recent.length} 次(上限 ${maxCalls}),请 ${Math.max(waitMs, 1)}ms 后再试`,
    };
  }
  recent.push(now);
  toolCallTimestamps.set(toolName, recent);
  return { allowed: true };
}

/** 重置限流器状态(主要用于测试) */
export function resetRateLimiter(): void {
  toolCallTimestamps.clear();
}

/** 配置全局限流参数(可选,用于灵活调整窗口大小和最大次数) */
export function setGlobalRateLimitOpts(opts: RateLimitOptions): void {
  globalRateLimitOpts = opts;
}

// ==================== P1-5 Error recovery(读工具自动重试)====================

const READ_TOOL_RETRY_DELAY_MS = 100;
const READ_TOOL_MAX_RETRIES = 1;

/**
 * 执行工具,对 dangerLevel='read' 的幂等读工具失败时自动重试。
 *
 * 策略:
 *   - read 工具:失败后等待 100ms 重试 1 次(应对瞬时网络/文件系统抖动)
 *   - write/dangerous 工具:不重试(避免重复写入/删除等副作用)
 *   - 抛异常和返回 success=false 都视为失败
 */
export async function executeWithRetry(
  tool: Tool,
  args: Record<string, unknown>,
  ctx: ToolContext,
): Promise<ToolResult> {
  const maxRetries = tool.dangerLevel === 'read' ? READ_TOOL_MAX_RETRIES : 0;
  let lastResult: ToolResult = { success: false, output: '', error: '未执行' };
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      // G-426:活动上报口随 ctx 注入 —— handler 经 `ctx.reportExecActivity?.()` 报告真实推进,
      // 把本执行窗的空闲定时器重排回完整预算(长跑子代理不再被墙钟误杀)。
      const result = await executeWithinExecBudget(tool, ctx, (signal, reportActivity) =>
        tool.execute(args, {
          ...ctx,
          ...(signal ? { signal } : {}),
          ...(reportActivity ? { reportExecActivity: reportActivity } : {}),
        }),
      );
      if (result.success) return result;
      lastResult = result;
      // 墙钟/取消代偿的失败**不进重试**:errorType 'timeout' 在 `isRetryableErrorType` 里是
      // 可重试档,照旧走一遍等于把一次挂死延长成两倍预算 —— 那正是本票要收口的形态。
      if (result.abortedByExecBudget) break;
    } catch (err) {
      lastResult = {
        success: false,
        output: '',
        error: err instanceof Error ? err.message : String(err),
        // G-710:抛出方给码(ToolError)⇒ 码直进 errorType,文本档只在该码缺席时兜底(下方 ?? 链)。
        ...(err instanceof ToolError ? { errorType: err.code } : {}),
      };
    }
    // P1-4 仅对可重试错误类型进行重试,避免对 permission/unknown 等无效重试
    if (attempt < maxRetries) {
      const errorType = lastResult.errorType ?? classifyError(lastResult.error);
      if (!isRetryableErrorType(errorType)) break;
      await new Promise((resolve) => setTimeout(resolve, READ_TOOL_RETRY_DELAY_MS));
    }
  }
  // P1-4 错误分级:优先保留工具显式标记,其次启发式分类
  if (lastResult.errorType === undefined) {
    lastResult = { ...lastResult, errorType: classifyError(lastResult.error) };
  }
  return lastResult;
}

// ==================== P1-4 Error classification ====================

/**
 * 错误分级词表(G-710 收口后与 `failure-classification.ts` 的失败码闭集对齐):
 * 六档既有档逐字保留;新增档(cancelled/driver/context_limit/client_error/parse)只来自
 * 抛出方显式给码(`ToolError`),文本兜底不会产出它们。
 */
export type ErrorType = FailureCode;

/**
 * G-710:classifyError 降级为**只在无码时兜底**的文本档 —— 判据字面量全部搬进
 * `failure-classification.ts` 的数据表(逐字未变),且每一次兜底使用都按站点计数报名
 * (站点 'tools/classifyError',台账见 `getFailureFallbackStats`)。
 * 有码路径不经本函数:handler 抛 `ToolError` ⇒ 码直进 errorType(见 executeWithRetry),
 * handler 自报 errorType ⇒ `??` 短路同样不经本函数。
 */
export function classifyError(error?: string | null): ErrorType {
  return classifyFailureText(error, 'tools/classifyError').code;
}

/** 判断错误类型是否可重试(network/timeout/rate_limited)—— 口径逐字未变,改读闭集(G-710)。 */
export function isRetryableErrorType(errorType: string | undefined): boolean {
  return errorType !== undefined && RETRYABLE_FAILURE_CODES.has(errorType as FailureCode);
}

/** 判断错误类型是否为致命错误(仅 permission)。 */
export function isFatalErrorType(errorType: string | undefined): boolean {
  return errorType === 'permission';
}

/**
 * 检查路径是否允许写操作。
 * 返回 { allowed: boolean, reason?: string }
 *
 * 两道闸,顺序 = 双轴沙箱面 → folderTrust(结构性信任面):
 *  1. `ctx.permissionAxis` 存在时先问它(G-212/票79):read-only 全拒;workspace-write 只允许
 *     工作区与 `sandbox.allowedPaths` 内;danger-full-access 放行。拒绝串带下一步出路。
 *  2. folderTrust(forbidden / read-only)照旧 —— 它是"这个目录被标成不可写"的结构性意图,
 *     比轴更具体,不能被更宽的轴翻掉(方向只能是更严)。
 */
export function checkPathWritePermission(
  filePath: string,
  ctx: ToolContext,
  op: 'write' | 'delete' = 'write',
): { allowed: boolean; reason?: string } {
  const axis = ctx.permissionAxis;
  if (axis) {
    const decision = authorizeWritePath(axis, ctx.workspacePath, filePath, ctx.sandbox?.allowedPaths ?? []);
    if (!decision.allowed) {
      const reason = [decision.reason, decision.hint].filter((v): v is string => !!v).join('\n');
      return { allowed: false, reason };
    }
  }
  // 2. folderTrust(结构性信任面)。缺省没有 trustMap 时**不得**提前返回 ——
  //    上一枚提交把第 3 层挂在 `if (!ctx.folderTrust) return` 之后,而 trustMap 缺省才是常态,
  //    后果是文件访问裁决结构性无人问(即"装了但没接线",§0.9)。现改为各层独立生效。
  if (ctx.folderTrust) {
    const level = checkFolderTrust(filePath, ctx.folderTrust);
    if (level === 'forbidden') {
      return { allowed: false, reason: `路径 ${filePath} 被 folder_trust 标记为 forbidden,禁止修改` };
    }
    if (level === 'read-only') {
      return { allowed: false, reason: `路径 ${filePath} 被 folder_trust 标记为 read-only,禁止修改` };
    }
  }
  // 3. 文件访问裁决(goal-b49 复现对侧 per-op ACL,见 sandbox/file-access-policy.ts):
  //    守护件/凭据族走这一层。folder_trust 的结构性意图已经赢在前面,本层只会更严不会更松。
  //    op 由调用方给出:删除由 delete 轴定论,改写由 write 轴定论 —— 两轴语义本来就不同
  //    (.env 不可改也不可删,但"删一个守护件"要的是定向说明而不是禁止修改),
  //    把删除一律折到写轴 = 只复现了"分维"这个名字,没复现它。
  const acl = evaluateFileAccess(op, toAclPath(ctx.workspacePath, filePath), ctx.workspacePath);
  // 守护面清单不可判 ⇒ 出声一次(S7:unjudged 透到消费点;只补一次定向说明,不改判据、不升档)
  announceGuardUnjudged(ctx.workspacePath, acl.guard, `checkPathWritePermission:${op}`);
  if (acl.blocked) {
    return { allowed: false, reason: acl.note ?? `路径 ${filePath} 被文件访问裁决标记为不可${op === 'delete' ? '删' : '写'}` };
  }
  // advisory 命中也要出声:静默放行等于"判了但不语"(§5e 那条禁令的反面)。
  if (acl.note) {
    try {
      process.stderr.write(`${acl.note}\n`);
    } catch {
      // 报名通道不可用不改判据结论
    }
  }
  return { allowed: true };
}

// ==================== LSP Tools(Wave 1 P0:对齐 OpenCode 开箱即用 LSP)====================
import { registerLspTools } from './lsp.js';
export { registerLspTools };
registerLspTools();

// ==================== 四层记忆 + Dream 梦境工具(2026-07-22 新增,遵循统一工程规范)====================
import { registerMemoryTools } from './memory.js';
export { registerMemoryTools };
registerMemoryTools();

// ==================== Git 工作流深化工具(Wave 8,2026-07-22 新增,遵循统一工程规范)====================
// 高级 Git 工具(branch/merge/rebase/stash/conflict/tag/remote)+ GitHub PR 工具(PR/Issue/Release)
// 通过 git.ts 的 GIT_TOOLS 统一注册到 agent.ts,GIT_ADVANCED_TOOLS/GITHUB_PR_TOOLS 在此 re-export 供按需导入
// ==================== 原生 Function Calling(OpenAI / Anthropic 兼容)====================

/** OpenAI 兼容的 provider 工具 schema 条目 */
export interface ProviderToolSchema {
  type: 'function';
  function: {
    name: string;
    description: string;
    /**
     * G-464:仅 `Tool.strictSchema === true` 的工具产出 —— 资格在本面(OpenAI 兼容)可表达
     * ⇒ 命令化落点。未声明的工具不产这个键,线上形态与引入前逐字节同形。
     */
    strict?: boolean;
    parameters: {
      type: 'object';
      properties: Record<string, unknown>;
      required: string[];
    };
    /**
     * Tool Use Examples（2026-11-30）：Anthropic 原生面字段；OpenAI 兼容面不认识它，
     * 因此本字段只在 adapter 显式声明支持时发射，缺省不发（不污染 OpenAI 请求体）。
     * 所有厂商都能吃到的那份示例，走 description 尾部折叠（见 toolsToProviderSchema）。
     */
    input_examples?: ReadonlyArray<{ input: Readonly<Record<string, unknown>> }>;
  };
}

// ==================== 逐工具 strict 资格位 → 严格解码面改造(G-464,与声明位同笔)====================

/** strict 结构化解码不解释、只能折进 description 的值约束关键字(provider 拒不认识的关键字,留着会被整单拒)。 */
const STRICT_INEXPRESSIBLE_KEYS: readonly string[] = [
  'minimum',
  'maximum',
  'minLength',
  'maxLength',
  'pattern',
];

function isStrictRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** 把一条"线上表达不了"的事实折进该节点 description —— 信息不丢,只是改走散文通道。 */
function foldStrictNote(node: Record<string, unknown>, note: string): void {
  const base = typeof node.description === 'string' && node.description !== '' ? `${node.description} ` : '';
  node.description = `${base}(strict-schema 折入: ${note})`;
}

/**
 * 把一份已投影的 parameters **就地**改造成 strict 解码面可接受的形态(三件事,其余逐键不动):
 *   ① 值约束关键字(`STRICT_INEXPRESSIBLE_KEYS`)剥离,原样折进本节点 description;
 *   ② 每个 object 层收成 `additionalProperties: false`(strict 面要求显式闭集;true/子 schema 形无法表达);
 *   ③ 未列于 required 的属性并入 required(strict 面要求全属性 required),"可省略"语义折进该属性 description。
 * 只被 `strictSchema === true` 的工具走到;缺省路径一次都不进,现状逐字不变。
 */
function conditionSchemaForStrict(node: unknown, path: string): void {
  if (!isStrictRecord(node)) return;
  for (const key of STRICT_INEXPRESSIBLE_KEYS) {
    if (key in node) {
      foldStrictNote(node, `${key}=${JSON.stringify(node[key])}`);
      delete node[key];
    }
  }
  if (isStrictRecord(node.items)) conditionSchemaForStrict(node.items, `${path}.items`);
  if (node.type === 'object' && isStrictRecord(node.properties)) {
    const props = node.properties;
    for (const [name, child] of Object.entries(props)) {
      conditionSchemaForStrict(child, `${path}.properties.${name}`);
    }
    const required = new Set(
      Array.isArray(node.required)
        ? node.required.filter((r): r is string => typeof r === 'string')
        : [],
    );
    for (const [name, child] of Object.entries(props)) {
      if (!required.has(name) && isStrictRecord(child)) {
        required.add(name);
        foldStrictNote(child, '本参数可省略(strict 面要求全属性 required,以本声明为准)');
      }
    }
    node.required = [...required];
    const ap = node.additionalProperties;
    if (ap !== false) {
      if (ap !== undefined) {
        foldStrictNote(node, `additionalProperties=${JSON.stringify(ap)} 无法表达,已收为 false`);
      }
      node.additionalProperties = false;
    }
  }
}

/**
 * 把 Tool[] 转为 OpenAI 兼容的 tools schema 数组,用于原生 function calling 下发。
 * 输出为深拷贝 — 修改 schema 不会影响原 Tool 定义。
 *
 * 模型可见面自本票起**只由投影器产出**(`@ihui/types/schema-projection`)。原先这里有一份手写的
 * `toJsonProperty` 递归转换 —— 它与校验面(argument-validator 读的同一份 `parameters`)各写一遍,
 * 正是"发给 provider 的参数形态"与"我们自己校验用的规则"能分叉的成因。删掉后只剩一条出口。
 *
 * 等价性取证(2026-09-25,替换前跑的 A/B,两侧同瞬间吃真 Tool 对象):
 * `apps/cli/node_modules/.bin/tsx .ihui-agent/tmp/a13-baseline/ab-equality.mts`
 * → 覆盖 158 个真工具对象(含 factory 产出的多实例),**158/158 线字节相同 + 属性名集合相同 +
 * required 集合相同**,归一化账本零动作。数字会随仓库推进漂移,复测请按上面命令跑。
 *
 * 逐工具 strict 分叉(G-464):`strictSchema === true` 的工具先经 `conditionSchemaForStrict`
 * 改造成严格解码面形态,再落 `function.strict = true`(资格 → 命令的唯一落点);其余工具
 * 与该分支引入前逐字同形。全局资格(`useNativeTools`,commands/agent)不开时本函数根本不会被调,
 * 本位在其之上只做逐工具收窄。
 */
export function toolsToProviderSchema(tools: Tool[]): ProviderToolSchema[] {
  // 可见性(契约 shape.visibleToProvider):显式 false ⇒ 不投影给 provider。
  // 缺省(无契约 / 字段缺席 / 非字面量)= 可见,与引入本字段前逐字节同结论;
  // 第三方动态装配的工具没有 contract,天然保留(不得因本字段被摘)。
  return tools
    .filter((tool) => tool.contract?.shape?.visibleToProvider !== false)
    .map((tool) => {
    // Tool Use Examples：只有登记了示例的高频工具才会多这一小段（≤600B/工具）。
    // 示例来源是 `tool.inputExamples`（注册时注入），不再按名字二次查表 ——
    // 保证「同名假工具」不会被误挂。
    const exampleBlock = isToolExamplesEnabled()
      ? renderToolExampleBlock(tool.name, { examples: tool.inputExamples ?? [] })
      : '';
    const entry: ProviderToolSchema = {
      type: 'function' as const,
      function: {
        name: tool.name,
        description: exampleBlock === '' ? tool.description : `${tool.description}${exampleBlock}`,
        parameters: projectToolInputSchema(tool.parameters, tool.required),
      },
    };
    if (tool.strictSchema === true) {
      conditionSchemaForStrict(entry.function.parameters, '$');
      entry.function.strict = true;
    }
    return entry;
  });
}

/** 解析 arguments 字段:JSON 字符串 / 对象 / 非法值 → {} */
function parseToolArguments(raw: unknown): Record<string, unknown> {
  if (raw === null || raw === undefined) return {};
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (typeof raw === 'object') return raw as Record<string, unknown>;
  return {};
}

/**
 * 按原生 content 结构解析工具调用,支持 4 种形态:
 *   1. OpenAI 消息形态 { role:'assistant', tool_calls: [...] }(arguments 为 JSON 字符串或对象)
 *   2. 裸 tool_calls 数组容器 { tool_calls: [...] }
 *   3. Anthropic content block 数组([{type:'tool_use', name, input}, ...])
 *   4. 纯文本 / null → 返回 [](非法条目安全跳过)
 */
export function parseNativeToolCalls(content: unknown): ParsedToolCall[] {
  const calls: ParsedToolCall[] = [];
  if (content === null || content === undefined) return calls;
  // 形态 3:Anthropic content block 数组
  if (Array.isArray(content)) {
    for (const block of content) {
      if (!block || typeof block !== 'object') continue;
      const b = block as Record<string, unknown>;
      if (b.type === 'tool_use' && typeof b.name === 'string') {
        calls.push({
          name: b.name,
          arguments: parseToolArguments(b.input),
          ...(typeof b.id === 'string' && b.id.trim() !== '' ? { id: b.id } : {}),
        });
      }
    }
    return calls;
  }
  if (typeof content !== 'object') return calls;
  const obj = content as Record<string, unknown>;
  if (!Array.isArray(obj.tool_calls)) return calls;
  // 形态 1/2:OpenAI tool_calls(裸容器或完整消息)
  for (const entry of obj.tool_calls) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Record<string, unknown>;
    const fn = (e.function ?? e) as Record<string, unknown> | undefined;
    if (!fn || typeof fn !== 'object') continue;
    const name = fn.name;
    if (typeof name !== 'string' || name.length === 0) continue;
    const id = typeof e.id === 'string' && e.id.trim() !== '' ? e.id : undefined;
    calls.push({
      name,
      arguments: parseToolArguments(fn.arguments),
      ...(id ? { id } : {}),
    });
  }
  return calls;
}

/**
 * 提取工具调用:原生 content 结构解析优先,解析不到降级走 parseToolCalls 正则
 * (兼容无 function calling 能力的模型 prompt 模式)。
 */
export function extractToolCalls(content: unknown, text: string): ParsedToolCall[] {
  const native = parseNativeToolCalls(content);
  if (native.length > 0) return native;
  return parseToolCalls(text);
}

export { GIT_ADVANCED_TOOLS } from './git-advanced.js';
export { GITHUB_PR_TOOLS } from './github-pr.js';
// 会话级 worktree 隔离工具族(enter_worktree / exit_worktree):创建/回收与子代理共用同一实现
export { WORKTREE_TOOLS } from './worktree.js';
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠