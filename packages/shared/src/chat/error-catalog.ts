// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// D71 Turn 错误分类族(G-98,2026-09-24 立)
//
// **自证结论(改本表前先读)**:attachErrorMeta(packages/api-client/src/client.ts:1117)
// 只做一件事 —— 把 SSE error 帧的 errorCode 原样挂到 Error 上;真正给用户看标题的是
// formatSSEError(同文件),而它**只按 HTTP 码分支**(401/403/429/5xx/4xx/abort/network),
// errorCode 从头到尾没参与判据 —— 于是后端产出的 96 个业务码在 web 侧全部退化成
// 「AI 服务异常」一类兜底,worst case 直接落 severity 'unknown' + 裸 rawMessage。
// 本表补的正是这一层:**errorCode → 中文标题 + 建议动作**,落点与 attachErrorMeta
// 的字段名(errorCode)完全对齐,与 web 错误卡(mcp-view-failure.tsx 的
// 「分类标题 + 错误码 + 建议动作」三行结构)同形。
//
// **零「未知错误」兜底**:表内没有 UNKNOWN 条目、没有 fallback 常量。判据靠
// scripts/check-error-code-coverage.mjs 机械守住 —— 我方产出的 errorCode 只要有一个
// 没进这张表,那支脚本 exit 1。未收录的码一律返回 null(宁可不渲染标题,也不臆造
// 「未知错误」四个字 —— 误报比不报更贵)。
//
// 分类沿用 D92 view-failure-taxonomy 的 ViewFailureKind(**不另立第二套分类学**);
// 本表只增补"业务错误码 → 该分类"的映射,与 MCP/插件视图失败卡共用同一套分类语义。

import type { ViewFailureKind } from '../utils/view-failure-taxonomy'

/** 分类沿用 D92 既有分类学(15 类),**不另立第二套**。 */
export type ErrorCategory = ViewFailureKind

export interface ErrorCatalogEntry {
  /** `ai.pane.errorCatalog` 内的标题键(相对路径,供 `t()` 直接用) */
  readonly titleKey: string
  /** `ai.pane.errorCatalog` 内的建议动作键;缺省表示该码没有可行动作 */
  readonly actionKey?: string
  readonly category: ErrorCategory
}

/** 词包命名空间(web 侧 `useTranslations('ai.pane.errorCatalog')`) */
export const ERROR_CATALOG_NAMESPACE = 'ai.pane.errorCatalog' as const

/**
 * 台账 D71 明文点名的八类(对齐原文逐字落在 zh-CN 词包里,测试逐字断言)。
 * 其中 TIMEOUT / INTERNAL_ERROR 我方已在产出,其余六类是我方**尚未产出**的码:
 * 先在本表登记(契约先行),等后端真正产出时词包与判据都已就位。
 */
export const TURN_ERROR_CLASSES = [
  'CONTEXT_TOO_LONG',
  'MEDIA_COUNT_EXCEEDED',
  'MODEL_REFUSED',
  'REQUEST_TIMEOUT',
  'INTERNAL_ERROR',
  'VERSION_TOO_LOW',
  'ACCOUNT_RESTRICTED',
  'TOKEN_EXPIRED',
] as const
export type TurnErrorClass = (typeof TURN_ERROR_CLASSES)[number]

/**
 * errorCode → { titleKey, actionKey, category }。
 *
 * 键即后端产出的原始错误码(不改名、不归一 —— 归一会让排障时 grep 不到)。
 * 每条一行三字段是这里的书写习惯,但**不是**对账判据的前提:守门 94 按对象体解析,
 * 任一条被改写成多行也不会让它读空(2026-09-26 一枚"只加两行"的提交把整表换成多行,
 * 旧逐行判据当场把 106 条读成"未收录"—— 判据不得依附在排版上)。
 */
export const ERROR_CODE_CATALOG: Readonly<Record<string, ErrorCatalogEntry>> = Object.freeze({
  // —— 守门 94(R1)补录 2026-12-12:TOOL_OUTPUT_INVALID 由 apps/ai-service/app/routers/llm.py
  //   (_annotate_output_contract_error)在工具返回值没过自身 outputSchema 时产出。语义是
  //   "工具确实跑了、但它吐出的东西不合约" —— 与 INVALID_ARGUMENTS(送进去的不合约)同档
  //   invalidResponse,动作相同:重试一次,仍失败换工具或调参数;五语言词包早在目录补齐前就已落了。
  TOOL_OUTPUT_INVALID: {
    titleKey: 'TOOL_OUTPUT_INVALID.title',
    actionKey: 'TOOL_OUTPUT_INVALID.action',
    category: 'invalidResponse',
  },
  // —— 守门 94(R1)补录:present_files 三码由 apps/ai-service/app/services/mcp_server.py
  //   (`_tool_present_files`)真实产出,分档按"病灶"而不是按"哪个工具"：
  //   INVALID_ARGUMENTS / INVALID_PATH 都是"送进来的内容不合约"(files 不是非空数组、单项不是对象、
  //   path 为空/含控制字符/超长)⇒ invalidResponse,与 EMPTY_TASKS / ADVISOR_PROMPT_EMPTY 同档,
  //   动作是"按契约重传";TOO_MANY_FILES 是撞上限(一次超过 8 个)⇒ resourceLimitExceeded,
  //   与 TEXT_TOO_LONG / BUDGET_EXHAUSTED 同档,动作是"只挑最终交付物"。
  INVALID_ARGUMENTS: {
    titleKey: 'INVALID_ARGUMENTS.title',
    actionKey: 'INVALID_ARGUMENTS.action',
    category: 'invalidResponse',
  },
  INVALID_PATH: {
    titleKey: 'INVALID_PATH.title',
    actionKey: 'INVALID_PATH.action',
    category: 'invalidResponse',
  },
  TOO_MANY_FILES: {
    titleKey: 'TOO_MANY_FILES.title',
    actionKey: 'TOO_MANY_FILES.action',
    category: 'resourceLimitExceeded',
  },
  // —— 守门 94(R1)补录 2026-12-11:定时任务越权码。由
  //   apps/ai-service/app/services/master_tools/schedule.py(553/602 行)真实产出,语义是
  //   「要动的那条定时任务不属于当前账号」⇒ authForbidden,动作是「切回自己的任务列表」。
  TASK_FORBIDDEN: {
    titleKey: 'TASK_FORBIDDEN.title',
    actionKey: 'TASK_FORBIDDEN.action',
    category: 'authForbidden',
  },
  // —— 守门 94(R1):TOOL_AUTO_REVIEW_DENIED 由 apps/ai-service/app/routers/llm.py 的 auto 审查闸
  //   deny 分支产出(工具未执行)。语义是"策略明确拒绝执行",与 CREDIT_APPROVAL_REQUIRED /
  //   ACCOUNT_RESTRICTED 同档(authForbidden);动作是"调整审查规则/改用被允许的编辑方式",
  //   而不是原地重试(重试会再被拒一次)。
  TOOL_AUTO_REVIEW_DENIED: {
    titleKey: 'TOOL_AUTO_REVIEW_DENIED.title',
    actionKey: 'TOOL_AUTO_REVIEW_DENIED.action',
    category: 'authForbidden',
  },
  // —— 守门 94(R1)补录:INVALID_PLAN 由 apps/ai-service/app/routers/agents.py 的 run_tool_plan 产出(执行计划(步骤数组)不合约:空、超过 8 步、步骤不是对象、arguments 不是对象)。
  INVALID_PLAN: {
    titleKey: 'INVALID_PLAN.title',
    actionKey: 'INVALID_PLAN.action',
    category: 'invalidResponse',
  },
  // —— 守门 94(R1)补录:INVALID_PLAN_ARGUMENTS 由 apps/ai-service/app/routers/agents.py 的 run_tool_plan 产出(单步参数没过工具 schema 校验)。
  INVALID_PLAN_ARGUMENTS: {
    titleKey: 'INVALID_PLAN_ARGUMENTS.title',
    actionKey: 'INVALID_PLAN_ARGUMENTS.action',
    category: 'invalidResponse',
  },
  // —— 守门 94(R1)补录:TOOL_NOT_VISIBLE 由 apps/ai-service/app/routers/agents.py 的 run_tool_plan 产出(步骤里的工具不在当前会话/角色可见面)。
  TOOL_NOT_VISIBLE: {
    titleKey: 'TOOL_NOT_VISIBLE.title',
    actionKey: 'TOOL_NOT_VISIBLE.action',
    category: 'authForbidden',
  },
  // —— 守门 94(R1)补录:TOOL_NOT_PLANNABLE 由 apps/ai-service/app/routers/agents.py 的 run_tool_plan 产出(元工具或高风险工具不允许经 run_tool_plan 调用)。
  TOOL_NOT_PLANNABLE: {
    titleKey: 'TOOL_NOT_PLANNABLE.title',
    actionKey: 'TOOL_NOT_PLANNABLE.action',
    category: 'capabilityNotOffered',
  },
  // —— 守门 94(R1)补录:TOOL_PLAN_ERROR 由 apps/ai-service/app/routers/agents.py 的 run_tool_plan 产出(计划内单步执行抛错)。
  TOOL_PLAN_ERROR: {
    titleKey: 'TOOL_PLAN_ERROR.title',
    actionKey: 'TOOL_PLAN_ERROR.action',
    category: 'runtimeException',
  },
  // —— 守门 94(R1)补录:SKIPPED_AFTER_FAILURE 由 apps/ai-service/app/routers/agents.py 的 run_tool_plan 产出(fail_fast 下前序失败导致后续步骤跳过)。
  SKIPPED_AFTER_FAILURE: {
    titleKey: 'SKIPPED_AFTER_FAILURE.title',
    actionKey: 'SKIPPED_AFTER_FAILURE.action',
    category: 'runtimeException',
  },
  // —— 守门 94(R1)补录 2026-12-11:INVALID_PLAN_GRAPH 由 apps/ai-service/app/routers/agents.py:1126
  //   产出(计划图的依赖边/节点不合约)。与 INVALID_PLAN/INVALID_PLAN_ARGUMENTS 同档 invalidResponse;
  //   动作是"检查计划依赖后重试",不是原地硬跑。
  INVALID_PLAN_GRAPH: {
    titleKey: 'INVALID_PLAN_GRAPH.title',
    actionKey: 'INVALID_PLAN_GRAPH.action',
    category: 'invalidResponse',
  },
  // —— 守门 94(R1)补录 2026-12-11:RUN_FAILED 由 apps/ai-service/app/services/scheduler_service.py:538
  //   产出(调度器一轮执行抛错)。语义是运行时异常 ⇒ runtimeException;动作是"看执行日志后重试"。
  RUN_FAILED: {
    titleKey: 'RUN_FAILED.title',
    actionKey: 'RUN_FAILED.action',
    category: 'runtimeException',
  },
  // —— 守门 94(R1)补录 2026-12-11:SKIPPED_DEPENDENCY_FAILED 由 apps/ai-service/app/routers/agents.py:1201
  //   产出(上游依赖步骤已失败,本轮跳过)。与 SKIPPED_AFTER_FAILURE 同档 runtimeException;
  //   动作是"先修前置失败任务"。
  SKIPPED_DEPENDENCY_FAILED: {
    titleKey: 'SKIPPED_DEPENDENCY_FAILED.title',
    actionKey: 'SKIPPED_DEPENDENCY_FAILED.action',
    category: 'runtimeException',
  },
  // —— 守门 94(R1)补录:TOOL_PLAN_TIMEOUT 由 run_tool_plan 的总预算闸产出(计划总预算耗尽、后续步骤未执行)。
  TOOL_PLAN_TIMEOUT: {
    titleKey: 'TOOL_PLAN_TIMEOUT.title',
    actionKey: 'TOOL_PLAN_TIMEOUT.action',
    category: 'backendTimeout',
  },
  // —— 守门 94(R1)补录:DELEGATE_REQUIRED 由 apps/ai-service/app/services/ops_content_tools.py
  //   的 _delegate_only_handler 产出 —— 该工具只能由浏览器端用户本人会话委托执行,本地直调
  //   没有委托面即拒绝。语义是"当前调用路径没有权限面"⇒ authForbidden;动作是改用网页端聊天。
  DELEGATE_REQUIRED: {
    titleKey: 'DELEGATE_REQUIRED.title',
    actionKey: 'DELEGATE_REQUIRED.action',
    category: 'authForbidden',
  },
  ACCOUNT_RESTRICTED: {
    titleKey: 'ACCOUNT_RESTRICTED.title',
    actionKey: 'ACCOUNT_RESTRICTED.action',
    category: 'authForbidden',
  },
  // —— 守门 94(R1)补录:ADD_JOB_FAILED 由 apps/ai-service/app/services/scheduler_service.py:232 真实产出
  //   (APScheduler add_job 抛异常 ⇒ 注册失败)。任务没真正挂进调度器就不能回 ok,属服务端运行时失败
  //   ⇒ 与 SCHEDULER_ERROR 同档(runtimeException);动作是重试/请管理员检查调度服务。
  ADD_JOB_FAILED: {
    titleKey: 'ADD_JOB_FAILED.title',
    actionKey: 'ADD_JOB_FAILED.action',
    category: 'runtimeException',
  },
  // —— 守门 94(R1):PROVIDER_BUSY 由 apps/ai-service/app/services/mcp_server.py:7026 真实产出
  //   (agnes 排队类失败 → 工具层映射),必须进 catalog。语义为「服务提供商暂时繁忙/过载」,
  //   属后端侧瞬时不可用、建议稍后重试 ⇒ 分类取 backendTimeout(与 REQUEST_TIMEOUT 同档,
  //   对侧 actionKey 是「请稍后重试」)。五语言词包已在 packages/i18n/messages/web/*.json 补齐。
  PROVIDER_BUSY: {
    titleKey: 'PROVIDER_BUSY.title',
    actionKey: 'PROVIDER_BUSY.action',
    category: 'backendTimeout',
  },
  // 生图高消耗审批(对照 WorkBuddy skillApprovalRules 的 requireApproval)。
  // 产出点 apps/ai-service/app/core/mcp_tool_approval.py。未批准不调用上游。
  CREDIT_APPROVAL_REQUIRED: {
    titleKey: 'CREDIT_APPROVAL_REQUIRED.title',
    actionKey: 'CREDIT_APPROVAL_REQUIRED.action',
    category: 'authForbidden',
  },
  // —— 守门 94(R1)补录:顾问子模型五码,产出点 apps/ai-service/app/services/advisor.py 的 consult。
  //   分档依据(逐条对齐既有同族,不另立分类):ADVISOR_PROMPT_EMPTY 是"送进去的内容不合契约"
  //   (invalidResponse,与 EMPTY_TASKS / EMPTY_RESULT 同档);ADVISOR_PROMPT_TOO_LONG 与
  //   ADVISOR_BUDGET_EXHAUSTED 是撞上限(前者字符上限、后者 per-会话次数上限),与 TEXT_TOO_LONG /
  //   BUDGET_EXHAUSTED 同档(resourceLimitExceeded);ADVISOR_IDENTITY_REQUIRED 是承载层没注入
  //   属主与会话标识 —— 拿不到身份时**绝不猜一个公共预算桶**,与 INTERNAL_AUTH_UNAVAILABLE 同档
  //   (authForbidden,动作是重新登录而不是原地重试);ADVISOR_MODEL_UNAVAILABLE 是"上游报错且
  //   刻意不回落默认模型"(指定模型本身存在,故不是 capabilityNotOffered),与 ENGINE_UNAVAILABLE /
  //   LLM_ERROR 同档(runtimeException)。
  ADVISOR_BUDGET_EXHAUSTED: {
    titleKey: 'ADVISOR_BUDGET_EXHAUSTED.title',
    actionKey: 'ADVISOR_BUDGET_EXHAUSTED.action',
    category: 'resourceLimitExceeded',
  },
  ADVISOR_IDENTITY_REQUIRED: {
    titleKey: 'ADVISOR_IDENTITY_REQUIRED.title',
    actionKey: 'ADVISOR_IDENTITY_REQUIRED.action',
    category: 'authForbidden',
  },
  ADVISOR_MODEL_UNAVAILABLE: {
    titleKey: 'ADVISOR_MODEL_UNAVAILABLE.title',
    actionKey: 'ADVISOR_MODEL_UNAVAILABLE.action',
    category: 'runtimeException',
  },
  ADVISOR_PROMPT_EMPTY: {
    titleKey: 'ADVISOR_PROMPT_EMPTY.title',
    actionKey: 'ADVISOR_PROMPT_EMPTY.action',
    category: 'invalidResponse',
  },
  ADVISOR_PROMPT_TOO_LONG: {
    titleKey: 'ADVISOR_PROMPT_TOO_LONG.title',
    actionKey: 'ADVISOR_PROMPT_TOO_LONG.action',
    category: 'resourceLimitExceeded',
  },
  // —— D08① 团队任务表六码闭集(2026-10-24 补录;产出点 apps/ai-service/app/services/mcp_server.py
  // 的 _team_task_* 族)——
  // 语义分档:BOARD_FULL 是表容量上限(resourceLimitExceeded);TASK_NOT_FOUND 是条目不存在
  // (resourceNotFound);TASK_CLOSED / ALREADY_CLAIMED / INVALID_STATUS 是**请求对当前状态不适用**
  // (invalidResponse —— 与 EMPTY_* / DUAL_MODE 那批"参数或状态不匹配"同档;ALREADY_CLAIMED 不是
  // 文件并发写冲突,故不抄 CONCURRENT_MODIFICATION 的 runtimeException);FORBIDDEN 是非持有者越权
  // (authForbidden)。三条状态码的建议动作都是**换一条任务**,不是拿同一个 task_id 重试。
  ALREADY_CLAIMED: {
    titleKey: 'ALREADY_CLAIMED.title',
    actionKey: 'ALREADY_CLAIMED.action',
    category: 'invalidResponse',
  },
  API_BRIDGE_ERROR: {
    titleKey: 'API_BRIDGE_ERROR.title',
    actionKey: 'API_BRIDGE_ERROR.action',
    category: 'backendExited',
  },
  // 产出点 apps/ai-service/app/services/mcp_server.py 的 render_repo_tree:maxTokens 收不成整数
  // 就没预算可言 —— 与 BAD_PARAMS 同档(invalidResponse),因为报的是"入参不合契约",不是渲染本身失败
  // (那一枚是下面那枚 RENDER_FAILED)。
  BAD_MAX_TOKENS: {
    titleKey: 'BAD_MAX_TOKENS.title',
    actionKey: 'BAD_MAX_TOKENS.action',
    category: 'invalidResponse',
  },
  BAD_PARAMS: {
    titleKey: 'BAD_PARAMS.title',
    actionKey: 'BAD_PARAMS.action',
    category: 'invalidResponse',
  },
  BOARD_FULL: {
    titleKey: 'BOARD_FULL.title',
    actionKey: 'BOARD_FULL.action',
    category: 'resourceLimitExceeded',
  },
  BUDGET_EXHAUSTED: {
    titleKey: 'BUDGET_EXHAUSTED.title',
    actionKey: 'BUDGET_EXHAUSTED.action',
    category: 'resourceLimitExceeded',
  },
  CAPTURE_FAILED: {
    titleKey: 'CAPTURE_FAILED.title',
    actionKey: 'CAPTURE_FAILED.action',
    category: 'runtimeException',
  },
  CDP_DISABLED: {
    titleKey: 'CDP_DISABLED.title',
    actionKey: 'CDP_DISABLED.action',
    category: 'environmentInitFailed',
  },
  CDP_UNAVAILABLE: {
    titleKey: 'CDP_UNAVAILABLE.title',
    actionKey: 'CDP_UNAVAILABLE.action',
    category: 'environmentInitFailed',
  },
  CHAT_MODE_TOOL_BLOCKED: {
    titleKey: 'CHAT_MODE_TOOL_BLOCKED.title',
    actionKey: 'CHAT_MODE_TOOL_BLOCKED.action',
    category: 'authForbidden',
  },
  CONCURRENCY_LIMIT_EXCEEDED: {
    titleKey: 'CONCURRENCY_LIMIT_EXCEEDED.title',
    actionKey: 'CONCURRENCY_LIMIT_EXCEEDED.action',
    category: 'resourceLimitExceeded',
  },
  CONCURRENT_MODIFICATION: {
    titleKey: 'CONCURRENT_MODIFICATION.title',
    actionKey: 'CONCURRENT_MODIFICATION.action',
    category: 'runtimeException',
  },
  CONTEXT_TOO_LONG: {
    titleKey: 'CONTEXT_TOO_LONG.title',
    actionKey: 'CONTEXT_TOO_LONG.action',
    category: 'resourceLimitExceeded',
  },
  CRON_NOT_SUPPORTED: {
    titleKey: 'CRON_NOT_SUPPORTED.title',
    actionKey: 'CRON_NOT_SUPPORTED.action',
    category: 'invalidResponse',
  },
  DANGEROUS_COMMAND: {
    titleKey: 'DANGEROUS_COMMAND.title',
    actionKey: 'DANGEROUS_COMMAND.action',
    category: 'authForbidden',
  },
  DANGEROUS_COMMAND_BLOCKED: {
    titleKey: 'DANGEROUS_COMMAND_BLOCKED.title',
    actionKey: 'DANGEROUS_COMMAND_BLOCKED.action',
    category: 'authForbidden',
  },
  DELEGATE_ERROR: {
    titleKey: 'DELEGATE_ERROR.title',
    actionKey: 'DELEGATE_ERROR.action',
    category: 'runtimeException',
  },
  DELEGATE_NO_RESULT: {
    titleKey: 'DELEGATE_NO_RESULT.title',
    actionKey: 'DELEGATE_NO_RESULT.action',
    category: 'runtimeException',
  },
  DELEGATE_TIMEOUT: {
    titleKey: 'DELEGATE_TIMEOUT.title',
    actionKey: 'DELEGATE_TIMEOUT.action',
    category: 'backendTimeout',
  },
  DELETE_FAILED: {
    titleKey: 'DELETE_FAILED.title',
    actionKey: 'DELETE_FAILED.action',
    category: 'runtimeException',
  },
  DEP_MISSING: {
    titleKey: 'DEP_MISSING.title',
    actionKey: 'DEP_MISSING.action',
    category: 'dependencyModuleMissing',
  },
  DOWNLOAD_FAILED: {
    titleKey: 'DOWNLOAD_FAILED.title',
    actionKey: 'DOWNLOAD_FAILED.action',
    category: 'backendExited',
  },
  DUAL_MODE: {
    titleKey: 'DUAL_MODE.title',
    actionKey: 'DUAL_MODE.action',
    category: 'invalidResponse',
  },
  EMPTY_AUDIO: {
    titleKey: 'EMPTY_AUDIO.title',
    actionKey: 'EMPTY_AUDIO.action',
    category: 'invalidResponse',
  },
  EMPTY_DIFF: {
    titleKey: 'EMPTY_DIFF.title',
    actionKey: 'EMPTY_DIFF.action',
    category: 'invalidResponse',
  },
  EMPTY_OLD_STRING: {
    titleKey: 'EMPTY_OLD_STRING.title',
    actionKey: 'EMPTY_OLD_STRING.action',
    category: 'invalidResponse',
  },
  EMPTY_RESULT: {
    titleKey: 'EMPTY_RESULT.title',
    actionKey: 'EMPTY_RESULT.action',
    category: 'invalidResponse',
  },
  EMPTY_TASKS: {
    titleKey: 'EMPTY_TASKS.title',
    actionKey: 'EMPTY_TASKS.action',
    category: 'invalidResponse',
  },
  ENCODING_ERROR: {
    titleKey: 'ENCODING_ERROR.title',
    actionKey: 'ENCODING_ERROR.action',
    category: 'runtimeException',
  },
  ENGINE_ERROR: {
    titleKey: 'ENGINE_ERROR.title',
    actionKey: 'ENGINE_ERROR.action',
    category: 'runtimeException',
  },
  ENGINE_UNAVAILABLE: {
    titleKey: 'ENGINE_UNAVAILABLE.title',
    actionKey: 'ENGINE_UNAVAILABLE.action',
    category: 'runtimeException',
  },
  EXECUTION_EXCEPTION: {
    titleKey: 'EXECUTION_EXCEPTION.title',
    actionKey: 'EXECUTION_EXCEPTION.action',
    category: 'runtimeException',
  },
  EXECUTION_FAILED: {
    titleKey: 'EXECUTION_FAILED.title',
    actionKey: 'EXECUTION_FAILED.action',
    category: 'runtimeException',
  },
  EXECUTOR_DISABLED: {
    titleKey: 'EXECUTOR_DISABLED.title',
    actionKey: 'EXECUTOR_DISABLED.action',
    category: 'disabled',
  },
  EXEC_POLICY_DENIED: {
    titleKey: 'EXEC_POLICY_DENIED.title',
    actionKey: 'EXEC_POLICY_DENIED.action',
    category: 'authForbidden',
  },
  // 命令多档策略(产出点 mcp_server.py 的 adjudicate_command)。
  // 未判定不折成拒绝或放行,界面仍要有标题,不能落到「未知错误」。
  COMMAND_POLICY_DENIED: {
    titleKey: 'COMMAND_POLICY_DENIED.title',
    actionKey: 'COMMAND_POLICY_DENIED.action',
    category: 'authForbidden',
  },
  COMMAND_POLICY_UNDETERMINED: {
    titleKey: 'COMMAND_POLICY_UNDETERMINED.title',
    actionKey: 'COMMAND_POLICY_UNDETERMINED.action',
    category: 'authForbidden',
  },
  EXEC_POLICY_NEEDS_APPROVAL: {
    titleKey: 'EXEC_POLICY_NEEDS_APPROVAL.title',
    actionKey: 'EXEC_POLICY_NEEDS_APPROVAL.action',
    category: 'authForbidden',
  },
  FALLBACK_FAILED: {
    titleKey: 'FALLBACK_FAILED.title',
    actionKey: 'FALLBACK_FAILED.action',
    category: 'runtimeException',
  },
  FETCH_FAILED: {
    titleKey: 'FETCH_FAILED.title',
    actionKey: 'FETCH_FAILED.action',
    category: 'backendExited',
  },
  FILE_NOT_FOUND: {
    titleKey: 'FILE_NOT_FOUND.title',
    actionKey: 'FILE_NOT_FOUND.action',
    category: 'resourceNotFound',
  },
  FILE_TOO_LARGE: {
    titleKey: 'FILE_TOO_LARGE.title',
    actionKey: 'FILE_TOO_LARGE.action',
    category: 'resourceLimitExceeded',
  },
  FORBIDDEN: {
    titleKey: 'FORBIDDEN.title',
    actionKey: 'FORBIDDEN.action',
    category: 'authForbidden',
  },
  // 该码由 apps/ai-service/app/services/mcp_server.py 的 request_business_form **占位 handler** 产出:
  // 表单需要一条前端可渲染的通道(llm.py 发 form_request 帧 + form-response 端点收应答),
  // 而别的执行路径(agent 任务流 / 后台任务 / 未来的编排器)没有这条通道。它们拿到这个码时必须
  // "别再重试、改成在回复里直接问用户",而不是拿到"未知工具"后原地重试到 max_iterations。
  // 分类取 capabilityNotOffered(不是 runtimeException):这是一条**路径能力**的缺席,不是执行失败。
  FORM_CHANNEL_UNAVAILABLE: {
    titleKey: 'FORM_CHANNEL_UNAVAILABLE.title',
    actionKey: 'FORM_CHANNEL_UNAVAILABLE.action',
    category: 'capabilityNotOffered',
  },
  GENERATION_FAILED: {
    titleKey: 'GENERATION_FAILED.title',
    actionKey: 'GENERATION_FAILED.action',
    category: 'runtimeException',
  },
  GITHUB_API_ERROR: {
    titleKey: 'GITHUB_API_ERROR.title',
    actionKey: 'GITHUB_API_ERROR.action',
    category: 'backendExited',
  },
  IMAGE_FETCH_FAILED: {
    titleKey: 'IMAGE_FETCH_FAILED.title',
    actionKey: 'IMAGE_FETCH_FAILED.action',
    category: 'backendExited',
  },
  IMAGE_TOO_LARGE: {
    titleKey: 'IMAGE_TOO_LARGE.title',
    actionKey: 'IMAGE_TOO_LARGE.action',
    category: 'resourceLimitExceeded',
  },
  INTERNAL_AUTH_UNAVAILABLE: {
    titleKey: 'INTERNAL_AUTH_UNAVAILABLE.title',
    actionKey: 'INTERNAL_AUTH_UNAVAILABLE.action',
    category: 'authForbidden',
  },
  INTERNAL_ERROR: {
    titleKey: 'INTERNAL_ERROR.title',
    actionKey: 'INTERNAL_ERROR.action',
    category: 'runtimeException',
  },
  // 产出点 apps/ai-service/app/services/mcp_server.py 的 workflow_instance_status:实例不存在
  // **或对当前身份不可见**两种形态在引擎里同形(分了就是存在性 oracle),取到的都是"这一条拿不到",
  // 与 NO_FILE_VERSIONS / VERSION_NOT_FOUND 同档(resourceNotFound)。
  INSTANCE_NOT_VISIBLE: {
    titleKey: 'INSTANCE_NOT_VISIBLE.title',
    actionKey: 'INSTANCE_NOT_VISIBLE.action',
    category: 'resourceNotFound',
  },
  INVALID_ARGS: {
    titleKey: 'INVALID_ARGS.title',
    actionKey: 'INVALID_ARGS.action',
    category: 'invalidResponse',
  },
  INVALID_ARGUMENT: {
    titleKey: 'INVALID_ARGUMENT.title',
    actionKey: 'INVALID_ARGUMENT.action',
    category: 'invalidResponse',
  },
  // —— 守门 94(R1)补录:INVALID_CALLBACK 由 scheduler_service.py:197 产出(回调缺 type 或字段非法)。
  //   与 INVALID_TRIGGER 同属"送进来的配置不合契约" ⇒ invalidResponse。
  INVALID_CALLBACK: {
    titleKey: 'INVALID_CALLBACK.title',
    actionKey: 'INVALID_CALLBACK.action',
    category: 'invalidResponse',
  },
  INVALID_CHART_TYPE: {
    titleKey: 'INVALID_CHART_TYPE.title',
    actionKey: 'INVALID_CHART_TYPE.action',
    category: 'invalidResponse',
  },
  INVALID_CONFIG: {
    titleKey: 'INVALID_CONFIG.title',
    actionKey: 'INVALID_CONFIG.action',
    category: 'invalidResponse',
  },
  INVALID_DATA: {
    titleKey: 'INVALID_DATA.title',
    actionKey: 'INVALID_DATA.action',
    category: 'invalidResponse',
  },
  INVALID_OUTPUT_DIR: {
    titleKey: 'INVALID_OUTPUT_DIR.title',
    actionKey: 'INVALID_OUTPUT_DIR.action',
    category: 'invalidResponse',
  },
  INVALID_PARAMS: {
    titleKey: 'INVALID_PARAMS.title',
    actionKey: 'INVALID_PARAMS.action',
    category: 'invalidResponse',
  },
  INVALID_PR: {
    titleKey: 'INVALID_PR.title',
    actionKey: 'INVALID_PR.action',
    category: 'invalidResponse',
  },
  INVALID_PROVIDER: {
    titleKey: 'INVALID_PROVIDER.title',
    actionKey: 'INVALID_PROVIDER.action',
    category: 'runtimeException',
  },
  INVALID_REPO: {
    titleKey: 'INVALID_REPO.title',
    actionKey: 'INVALID_REPO.action',
    category: 'invalidResponse',
  },
  INVALID_STATUS: {
    titleKey: 'INVALID_STATUS.title',
    actionKey: 'INVALID_STATUS.action',
    category: 'invalidResponse',
  },
  INVALID_TRIGGER: {
    titleKey: 'INVALID_TRIGGER.title',
    actionKey: 'INVALID_TRIGGER.action',
    category: 'invalidResponse',
  },
  IS_A_DIRECTORY: {
    titleKey: 'IS_A_DIRECTORY.title',
    actionKey: 'IS_A_DIRECTORY.action',
    category: 'invalidResponse',
  },
  LLM_ERROR: {
    titleKey: 'LLM_ERROR.title',
    actionKey: 'LLM_ERROR.action',
    category: 'runtimeException',
  },
  LLM_FAILED: {
    titleKey: 'LLM_FAILED.title',
    actionKey: 'LLM_FAILED.action',
    category: 'runtimeException',
  },
  MEDIA_COUNT_EXCEEDED: {
    titleKey: 'MEDIA_COUNT_EXCEEDED.title',
    actionKey: 'MEDIA_COUNT_EXCEEDED.action',
    category: 'resourceLimitExceeded',
  },
  // —— 守门 94(R1)补录:四层记忆端点族(6 码),产出点 apps/ai-service/app/api/memory.py ——
  // 六枚都是各端点 `except Exception` 兜底回包(数据库 / 服务层异常),对外只给固定文案 +
  // 可枚举码,堆栈与原文只进日志;入参不合契约的 ValueError 已在 save 端点单独映射成 HTTP 400,
  // 不落在本族。故六枚统一归 runtimeException(与 WRITE_FAILED / GENERATION_FAILED 同档),
  // 建议动作一致为"稍后重试"。
  // 不按前缀做机制化收纳:本表的键就是产出方原始码,守门 94 按对象体逐键对账 —— `MEMORY_`
  // 只是命名巧合而非可省略条目的族规则,故逐条登记、共用这一段语义说明。
  MEMORY_DREAM_FAILED: {
    titleKey: 'MEMORY_DREAM_FAILED.title',
    actionKey: 'MEMORY_DREAM_FAILED.action',
    category: 'runtimeException',
  },
  MEMORY_FORGET_FAILED: {
    titleKey: 'MEMORY_FORGET_FAILED.title',
    actionKey: 'MEMORY_FORGET_FAILED.action',
    category: 'runtimeException',
  },
  MEMORY_PROCEDURAL_SAVE_FAILED: {
    titleKey: 'MEMORY_PROCEDURAL_SAVE_FAILED.title',
    actionKey: 'MEMORY_PROCEDURAL_SAVE_FAILED.action',
    category: 'runtimeException',
  },
  MEMORY_RECALL_FAILED: {
    titleKey: 'MEMORY_RECALL_FAILED.title',
    actionKey: 'MEMORY_RECALL_FAILED.action',
    category: 'runtimeException',
  },
  MEMORY_SAVE_FAILED: {
    titleKey: 'MEMORY_SAVE_FAILED.title',
    actionKey: 'MEMORY_SAVE_FAILED.action',
    category: 'runtimeException',
  },
  MEMORY_TOPICS_FAILED: {
    titleKey: 'MEMORY_TOPICS_FAILED.title',
    actionKey: 'MEMORY_TOPICS_FAILED.action',
    category: 'runtimeException',
  },
  MISSING_DATA: {
    titleKey: 'MISSING_DATA.title',
    actionKey: 'MISSING_DATA.action',
    category: 'invalidResponse',
  },
  MISSING_PARAMS: {
    titleKey: 'MISSING_PARAMS.title',
    actionKey: 'MISSING_PARAMS.action',
    category: 'invalidResponse',
  },
  MISSING_PATH_PARAM: {
    titleKey: 'MISSING_PATH_PARAM.title',
    actionKey: 'MISSING_PATH_PARAM.action',
    category: 'invalidResponse',
  },
  MISSING_SECRET: {
    titleKey: 'MISSING_SECRET.title',
    actionKey: 'MISSING_SECRET.action',
    category: 'environmentInitFailed',
  },
  MISSING_TITLE: {
    titleKey: 'MISSING_TITLE.title',
    actionKey: 'MISSING_TITLE.action',
    category: 'invalidResponse',
  },
  MODEL_NOT_CONFIGURED: {
    titleKey: 'MODEL_NOT_CONFIGURED.title',
    actionKey: 'MODEL_NOT_CONFIGURED.action',
    category: 'environmentInitFailed',
  },
  MODEL_REFUSED: {
    titleKey: 'MODEL_REFUSED.title',
    actionKey: 'MODEL_REFUSED.action',
    category: 'runtimeException',
  },
  // 2026-10-26 入站 410 守卫产出点:apps/ai-service/app/routers/llm.py(_guard_retired_model_inbound)。
  // 分类取 capabilityNotOffered(与 TOOL_MODE_UNAVAILABLE 同档):这是商务性永久退役,
  // 不是执行失败(runtimeException),也不是资源从未存在(resourceNotFound)。
  MODEL_RETIRED: {
    titleKey: 'MODEL_RETIRED.title',
    actionKey: 'MODEL_RETIRED.action',
    category: 'capabilityNotOffered',
  },
  MODEL_STREAM_IDLE: {
    titleKey: 'MODEL_STREAM_IDLE.title',
    actionKey: 'MODEL_STREAM_IDLE.action',
    category: 'backendTimeout',
  },
  MULTIPLE_MATCHES: {
    titleKey: 'MULTIPLE_MATCHES.title',
    actionKey: 'MULTIPLE_MATCHES.action',
    category: 'invalidResponse',
  },
  NEEDS_INPUT_TIMEOUT: {
    titleKey: 'NEEDS_INPUT_TIMEOUT.title',
    actionKey: 'NEEDS_INPUT_TIMEOUT.action',
    // 与 DELEGATE_TIMEOUT 同档:失败原因是"等待某一方在时限内没有回应",不是命令本身报错
    // (后者走 runtimeException)。分类复用 D92 的 15 类主干,不得为这一码另起一类。
    category: 'backendTimeout',
  },
  NESTING_DEPTH_EXCEEDED: {
    titleKey: 'NESTING_DEPTH_EXCEEDED.title',
    actionKey: 'NESTING_DEPTH_EXCEEDED.action',
    category: 'resourceLimitExceeded',
  },
  NETWORK_APPROVAL_DENIED: {
    titleKey: 'NETWORK_APPROVAL_DENIED.title',
    actionKey: 'NETWORK_APPROVAL_DENIED.action',
    category: 'authForbidden',
  },
  NETWORK_ERROR: {
    titleKey: 'NETWORK_ERROR.title',
    actionKey: 'NETWORK_ERROR.action',
    category: 'backendExited',
  },
  NOT_A_DIRECTORY: {
    titleKey: 'NOT_A_DIRECTORY.title',
    actionKey: 'NOT_A_DIRECTORY.action',
    category: 'invalidResponse',
  },
  NOT_FOUND: {
    titleKey: 'NOT_FOUND.title',
    actionKey: 'NOT_FOUND.action',
    category: 'resourceNotFound',
  },
  NO_FILE_VERSIONS: {
    titleKey: 'NO_FILE_VERSIONS.title',
    actionKey: 'NO_FILE_VERSIONS.action',
    category: 'resourceNotFound',
  },
  OLD_STRING_NOT_FOUND: {
    titleKey: 'OLD_STRING_NOT_FOUND.title',
    actionKey: 'OLD_STRING_NOT_FOUND.action',
    category: 'resourceNotFound',
  },
  PATH_NOT_ALLOWED: {
    titleKey: 'PATH_NOT_ALLOWED.title',
    actionKey: 'PATH_NOT_ALLOWED.action',
    category: 'entrypointInvalid',
  },
  PATH_NOT_IN_WORKSPACE: {
    titleKey: 'PATH_NOT_IN_WORKSPACE.title',
    actionKey: 'PATH_NOT_IN_WORKSPACE.action',
    category: 'entrypointInvalid',
  },
  PERMISSION_DENIED: {
    titleKey: 'PERMISSION_DENIED.title',
    actionKey: 'PERMISSION_DENIED.action',
    category: 'authForbidden',
  },
  // 产出点 apps/ai-service/app/services/mcp_server.py 的 agent_control / workflow_* 族:主语必须取
  // 宿主注入的已验证主体,读 arguments 里的 __user_id 等于让模型自报身份(自报即越权),因此
  // 取不到身份时**直接拒发**而不是退回"同 category 最近活跃"。归 authForbidden(与
  // INTERNAL_AUTH_UNAVAILABLE / PERMISSION_DENIED 同档):要修的是身份,不是参数。
  PRINCIPAL_REQUIRED: {
    titleKey: 'PRINCIPAL_REQUIRED.title',
    actionKey: 'PRINCIPAL_REQUIRED.action',
    category: 'authForbidden',
  },
  PROVIDER_ERROR: {
    titleKey: 'PROVIDER_ERROR.title',
    actionKey: 'PROVIDER_ERROR.action',
    category: 'runtimeException',
  },
  PROVIDER_NOT_CONFIGURED: {
    titleKey: 'PROVIDER_NOT_CONFIGURED.title',
    actionKey: 'PROVIDER_NOT_CONFIGURED.action',
    category: 'environmentInitFailed',
  },
  PROVIDER_QUOTA_EXHAUSTED: {
    titleKey: 'PROVIDER_QUOTA_EXHAUSTED.title',
    actionKey: 'PROVIDER_QUOTA_EXHAUSTED.action',
    category: 'resourceLimitExceeded',
  },
  PR_NOT_FOUND: {
    titleKey: 'PR_NOT_FOUND.title',
    actionKey: 'PR_NOT_FOUND.action',
    category: 'resourceNotFound',
  },
  RATE_LIMITED: {
    titleKey: 'RATE_LIMITED.title',
    actionKey: 'RATE_LIMITED.action',
    category: 'resourceLimitExceeded',
  },
  // 产出点 apps/ai-service/app/services/mcp_server.py 的 render_repo_tree:路径与 maxTokens 都已通过,
  // 是渲染器自己抛异常(与 SCREENSHOT_FAILED / CAPTURE_FAILED 同族 ⇒ runtimeException),
  // 不是入参问题(BAD_MAX_TOKENS)、也不是目录不存在(NOT_A_DIRECTORY)。
  RENDER_FAILED: {
    titleKey: 'RENDER_FAILED.title',
    actionKey: 'RENDER_FAILED.action',
    category: 'runtimeException',
  },
  REQUEST_TIMEOUT: {
    titleKey: 'REQUEST_TIMEOUT.title',
    actionKey: 'REQUEST_TIMEOUT.action',
    category: 'backendTimeout',
  },
  RESOURCE_NOT_REGISTERED: {
    titleKey: 'RESOURCE_NOT_REGISTERED.title',
    actionKey: 'RESOURCE_NOT_REGISTERED.action',
    category: 'resourceNotFound',
  },
  // AGENT_DISPATCH_FAILED:智能体任务派发失败:子任务没有成功下发到执行端,属运行期异常,不是参数问题
  AGENT_DISPATCH_FAILED: {
    titleKey: 'AGENT_DISPATCH_FAILED.title',
    actionKey: 'AGENT_DISPATCH_FAILED.action',
    category: 'runtimeException',
  },
  // AGENT_RUN_CANCELED:智能体运行被取消(用户或系统主动停止),不是失败也不是超时,单独一档
  AGENT_RUN_CANCELED: {
    titleKey: 'AGENT_RUN_CANCELED.title',
    actionKey: 'AGENT_RUN_CANCELED.action',
    category: 'runtimeException',
  },
  // AIHOT_ARG_INVALID:AI 热榜检索的入参校验失败(榜单/关键词/数量不合规),属提交信息有误
  AIHOT_ARG_INVALID: {
    titleKey: 'AIHOT_ARG_INVALID.title',
    actionKey: 'AIHOT_ARG_INVALID.action',
    category: 'invalidResponse',
  },
  // AIHOT_NETWORK_ERROR:AI 热榜上游网络异常,客户端重试即可解决,不涉及本地数据
  AIHOT_NETWORK_ERROR: {
    titleKey: 'AIHOT_NETWORK_ERROR.title',
    actionKey: 'AIHOT_NETWORK_ERROR.action',
    category: 'backendTimeout',
  },
  // CLOUD_EXECUTOR_DISABLED:云端执行器能力在本部署被关闭(配置级关闭),属未提供该能力,不是没权限
  CLOUD_EXECUTOR_DISABLED: {
    titleKey: 'CLOUD_EXECUTOR_DISABLED.title',
    actionKey: 'CLOUD_EXECUTOR_DISABLED.action',
    category: 'capabilityNotOffered',
  },
  // CLOUD_EXECUTOR_UNAUTHORIZED:云端执行器鉴权失败(token 缺失/失效/租户不匹配),属权限档
  CLOUD_EXECUTOR_UNAUTHORIZED: {
    titleKey: 'CLOUD_EXECUTOR_UNAUTHORIZED.title',
    actionKey: 'CLOUD_EXECUTOR_UNAUTHORIZED.action',
    category: 'authForbidden',
  },
  // CONFIRM_REQUIRED:工具调用命中确认闸(写操作/高风险动作),需要用户显式同意后才执行
  CONFIRM_REQUIRED: {
    titleKey: 'CONFIRM_REQUIRED.title',
    actionKey: 'CONFIRM_REQUIRED.action',
    category: 'runtimeException',
  },
  // COPY_TABLE_FAILED:浏览器侧复制表格到剪贴板的动作失败,属运行期异常
  COPY_TABLE_FAILED: {
    titleKey: 'COPY_TABLE_FAILED.title',
    actionKey: 'COPY_TABLE_FAILED.action',
    category: 'runtimeException',
  },
  // EMPTY_CLIPBOARD:剪贴板读取成功但内容为空,属读到的内容不合预期
  EMPTY_CLIPBOARD: {
    titleKey: 'EMPTY_CLIPBOARD.title',
    actionKey: 'EMPTY_CLIPBOARD.action',
    category: 'invalidResponse',
  },
  // EXTRACT_DOM_FAILED:从当前页面提取 DOM 内容失败(选择器过期/页面未就绪),属运行期异常
  EXTRACT_DOM_FAILED: {
    titleKey: 'EXTRACT_DOM_FAILED.title',
    actionKey: 'EXTRACT_DOM_FAILED.action',
    category: 'runtimeException',
  },
  // HANDOFF_REQUIRED:浏览器动作需要人工接管(登录取码/风控验证),系统不代做,属运行期异常
  HANDOFF_REQUIRED: {
    titleKey: 'HANDOFF_REQUIRED.title',
    actionKey: 'HANDOFF_REQUIRED.action',
    category: 'runtimeException',
  },
  // HUB_ACTION_FAILED:浏览器中枢的单个动作执行失败(点击/输入/滚动等),属运行期异常
  HUB_ACTION_FAILED: {
    titleKey: 'HUB_ACTION_FAILED.title',
    actionKey: 'HUB_ACTION_FAILED.action',
    category: 'runtimeException',
  },
  // HUB_SESSION_FAILED:浏览器中枢会话创建/恢复失败,属运行期异常
  HUB_SESSION_FAILED: {
    titleKey: 'HUB_SESSION_FAILED.title',
    actionKey: 'HUB_SESSION_FAILED.action',
    category: 'runtimeException',
  },
  // LAST_TAB:关闭标签页时只剩最后一个,不允许关到零,属请求内容不合规
  LAST_TAB: {
    titleKey: 'LAST_TAB.title',
    actionKey: 'LAST_TAB.action',
    category: 'invalidResponse',
  },
  // MASTER_NOTIFY_EMPTY:主控提醒的正文为空,属提交的信息不完整
  MASTER_NOTIFY_EMPTY: {
    titleKey: 'MASTER_NOTIFY_EMPTY.title',
    actionKey: 'MASTER_NOTIFY_EMPTY.action',
    category: 'invalidResponse',
  },
  // NO_TABLE_CANVAS:目标页面里找不到 canvas 表格,属读到的内容不合预期
  NO_TABLE_CANVAS: {
    titleKey: 'NO_TABLE_CANVAS.title',
    actionKey: 'NO_TABLE_CANVAS.action',
    category: 'invalidResponse',
  },
  // SCROLL_FAILED:浏览器滚动动作执行失败(容器不可滚/被遮挡),属运行期异常
  SCROLL_FAILED: {
    titleKey: 'SCROLL_FAILED.title',
    actionKey: 'SCROLL_FAILED.action',
    category: 'runtimeException',
  },
  // SELECT_OPTION_FAILED:下拉框选项选择动作失败(选项不存在/未展开),属运行期异常
  SELECT_OPTION_FAILED: {
    titleKey: 'SELECT_OPTION_FAILED.title',
    actionKey: 'SELECT_OPTION_FAILED.action',
    category: 'runtimeException',
  },
  // SELECTOR_NOT_FOUND:选择器在页面上没有命中任何元素,属读到的结构不合预期
  SELECTOR_NOT_FOUND: {
    titleKey: 'SELECTOR_NOT_FOUND.title',
    actionKey: 'SELECTOR_NOT_FOUND.action',
    category: 'invalidResponse',
  },
  // TAB_INDEX_OUT_OF_RANGE:标签页序号越界(请求第 N 个但没有这么多),属提交信息有误
  TAB_INDEX_OUT_OF_RANGE: {
    titleKey: 'TAB_INDEX_OUT_OF_RANGE.title',
    actionKey: 'TAB_INDEX_OUT_OF_RANGE.action',
    category: 'invalidResponse',
  },
  // TOOL_NOT_READ_ONLY:只读/计划模式下调用了写工具,被策略拦下,属权限档(与 EXEC_POLICY_DENIED 同族)
  TOOL_NOT_READ_ONLY: {
    titleKey: 'TOOL_NOT_READ_ONLY.title',
    actionKey: 'TOOL_NOT_READ_ONLY.action',
    category: 'authForbidden',
  },
  // WAIT_TIMEOUT:浏览器里等待页面元素/状态变化超过了允许时长,属后端超时档(与总超时 TIMEOUT 区分)
  WAIT_TIMEOUT: {
    titleKey: 'WAIT_TIMEOUT.title',
    actionKey: 'WAIT_TIMEOUT.action',
    category: 'backendTimeout',
  },
  RISK_CONFIRM_REQUIRED: {
    titleKey: 'RISK_CONFIRM_REQUIRED.title',
    actionKey: 'RISK_CONFIRM_REQUIRED.action',
    category: 'authForbidden',
  },
  // 产出点 apps/ai-service/app/services/mcp_server.py 的 list_scheduled_tasks:判据全住
  // scheduler_service.list_tasks(Redis 扫描 / 内存降级 / stub 三态),本层只是把它的异常具名回灌,
  // 因此归 runtimeException(服务端读取报错),不归 backendTimeout(没有时限被超出这件事)。
  SCHEDULER_ERROR: {
    titleKey: 'SCHEDULER_ERROR.title',
    actionKey: 'SCHEDULER_ERROR.action',
    category: 'runtimeException',
  },
  // —— 守门 94(R1)补录:SCHEDULER_UNAVAILABLE 由 scheduler_service.py:180 产出(调度器未启动,
  //   任务不会被触发)。与 SCHEDULER_ERROR 同族(调度服务不可用) ⇒ runtimeException,
  //   动作是稍后重试/请管理员启动调度服务。
  SCHEDULER_UNAVAILABLE: {
    titleKey: 'SCHEDULER_UNAVAILABLE.title',
    actionKey: 'SCHEDULER_UNAVAILABLE.action',
    category: 'runtimeException',
  },
  SCHEME_REJECTED: {
    titleKey: 'SCHEME_REJECTED.title',
    actionKey: 'SCHEME_REJECTED.action',
    category: 'entrypointInvalid',
  },
  SCREENSHOT_FAILED: {
    titleKey: 'SCREENSHOT_FAILED.title',
    actionKey: 'SCREENSHOT_FAILED.action',
    category: 'runtimeException',
  },
  SENSITIVE_FILE_BLOCKED: {
    titleKey: 'SENSITIVE_FILE_BLOCKED.title',
    actionKey: 'SENSITIVE_FILE_BLOCKED.action',
    category: 'authForbidden',
  },
  // 回滚的两条产出点(`apps/ai-service/app/services/file_editor.py::_apply_rollback`):快照期没读到内容,
  // 或记录自称读成功却没有内容可写 —— 两者共同的不是"执行炸了",而是**要恢复的那份内容取不到**,
  // 于是服务方拒绝执行(拿空内容覆盖 = 用"读不到"销毁现有文件)。分类与 VERSION_NOT_FOUND /
  // NO_FILE_VERSIONS 同档(resourceNotFound),不得为了"看起来像错误"顺手归 runtimeException。
  SNAPSHOT_UNREADABLE: {
    titleKey: 'SNAPSHOT_UNREADABLE.title',
    actionKey: 'SNAPSHOT_UNREADABLE.action',
    category: 'resourceNotFound',
  },
  SSRF_BLOCKED: {
    titleKey: 'SSRF_BLOCKED.title',
    actionKey: 'SSRF_BLOCKED.action',
    category: 'entrypointInvalid',
  },
  STEP_FAILED: {
    titleKey: 'STEP_FAILED.title',
    actionKey: 'STEP_FAILED.action',
    category: 'runtimeException',
  },
  SUBAGENT_FAILED: {
    titleKey: 'SUBAGENT_FAILED.title',
    actionKey: 'SUBAGENT_FAILED.action',
    category: 'runtimeException',
  },
  TASK_CLOSED: {
    titleKey: 'TASK_CLOSED.title',
    actionKey: 'TASK_CLOSED.action',
    category: 'invalidResponse',
  },
  TASK_FAILED: {
    titleKey: 'TASK_FAILED.title',
    actionKey: 'TASK_FAILED.action',
    category: 'runtimeException',
  },
  TASK_NOT_FOUND: {
    titleKey: 'TASK_NOT_FOUND.title',
    actionKey: 'TASK_NOT_FOUND.action',
    category: 'resourceNotFound',
  },
  TEXT_TOO_LONG: {
    titleKey: 'TEXT_TOO_LONG.title',
    actionKey: 'TEXT_TOO_LONG.action',
    category: 'resourceLimitExceeded',
  },
  TIMEOUT: { titleKey: 'TIMEOUT.title', actionKey: 'TIMEOUT.action', category: 'backendTimeout' },
  TOKEN_EXPIRED: {
    titleKey: 'TOKEN_EXPIRED.title',
    actionKey: 'TOKEN_EXPIRED.action',
    category: 'authForbidden',
  },
  TOOL_FAILED: {
    titleKey: 'TOOL_FAILED.title',
    actionKey: 'TOOL_FAILED.action',
    category: 'runtimeException',
  },
  TOOL_MODE_UNAVAILABLE: {
    titleKey: 'TOOL_MODE_UNAVAILABLE.title',
    actionKey: 'TOOL_MODE_UNAVAILABLE.action',
    category: 'capabilityNotOffered',
  },
  TOOL_NOT_FOUND: {
    titleKey: 'TOOL_NOT_FOUND.title',
    actionKey: 'TOOL_NOT_FOUND.action',
    category: 'resourceNotFound',
  },
  TOO_LARGE: {
    titleKey: 'TOO_LARGE.title',
    actionKey: 'TOO_LARGE.action',
    category: 'resourceLimitExceeded',
  },
  TRIAL_QUOTA_EXCEEDED: {
    titleKey: 'TRIAL_QUOTA_EXCEEDED.title',
    actionKey: 'TRIAL_QUOTA_EXCEEDED.action',
    category: 'resourceLimitExceeded',
  },
  UNKNOWN_API_TOOL: {
    titleKey: 'UNKNOWN_API_TOOL.title',
    actionKey: 'UNKNOWN_API_TOOL.action',
    category: 'resourceNotFound',
  },
  // —— 守门 94(R1)补录:UNREADABLE 由 apps/ai-service/app/services/file_editor.py:259 产出
  //   (存在性探测为"读不到":既不能说成不存在,也不能新建覆盖)。属运行期读取失败 ⇒ runtimeException。
  UNREADABLE: {
    titleKey: 'UNREADABLE.title',
    actionKey: 'UNREADABLE.action',
    category: 'runtimeException',
  },
  UNSUPPORTED_FORMAT: {
    titleKey: 'UNSUPPORTED_FORMAT.title',
    actionKey: 'UNSUPPORTED_FORMAT.action',
    category: 'invalidResponse',
  },
  UNSUPPORTED_ACTION: {
    titleKey: 'UNSUPPORTED_ACTION.title',
    actionKey: 'UNSUPPORTED_ACTION.action',
    category: 'capabilityNotOffered',
  },
  UNSUPPORTED_IMAGE_FORMAT: {
    titleKey: 'UNSUPPORTED_IMAGE_FORMAT.title',
    actionKey: 'UNSUPPORTED_IMAGE_FORMAT.action',
    category: 'invalidResponse',
  },
  VERSION_NOT_FOUND: {
    titleKey: 'VERSION_NOT_FOUND.title',
    actionKey: 'VERSION_NOT_FOUND.action',
    category: 'resourceNotFound',
  },
  VERSION_SELECTOR_REQUIRED: {
    titleKey: 'VERSION_SELECTOR_REQUIRED.title',
    actionKey: 'VERSION_SELECTOR_REQUIRED.action',
    category: 'resourceNotFound',
  },
  VERSION_TOO_LOW: {
    titleKey: 'VERSION_TOO_LOW.title',
    actionKey: 'VERSION_TOO_LOW.action',
    category: 'protocolMismatch',
  },
  VIDEO_FETCH_FAILED: {
    titleKey: 'VIDEO_FETCH_FAILED.title',
    actionKey: 'VIDEO_FETCH_FAILED.action',
    category: 'backendExited',
  },
  // 产出点 apps/ai-service/app/services/mcp_server.py 的 workflow_trigger:引擎返回空实例时,
  // "不存在 / 非本人可见 / 已禁用 / 已有实例在跑"四种成因**刻意不分家**(分了就是存在性 oracle)。
  // 因此不抄 resourceNotFound,而是与 TASK_CLOSED / ALREADY_CLAIMED / INVALID_STATUS 同族
  // (invalidResponse):请求对这份工作流当前的状态不适用,换一条工作流而不是拿同一个 id 重试。
  WORKFLOW_NOT_TRIGGERABLE: {
    titleKey: 'WORKFLOW_NOT_TRIGGERABLE.title',
    actionKey: 'WORKFLOW_NOT_TRIGGERABLE.action',
    category: 'invalidResponse',
  },
  WRITE_FAILED: {
    titleKey: 'WRITE_FAILED.title',
    actionKey: 'WRITE_FAILED.action',
    category: 'runtimeException',
  },
  // —— D200 错误码 19 缺口闭集补码(2026-09-29,竞品裁定 19G/60F/8U;证据:
  // docs/benchmark-evidence/2026-09/adjudication-2026-09-30/report-errcodes.md)——
  // 四域语义槽位闭集登记,契约先行(同 TURN_ERROR_CLASSES 八类"尚未产出先登记"口径):
  // 码尚未在我方生产端产出时,本表先行登记 + 五语言词包就位,等后端真正产出时零改动可用。
  // 8 条 UNDETERMINED(102 / issue_execution_active / origin_not_allowed / organization_mismatch /
  // project_member_removed / organization_unavailable / FILE_IDENTITY_CHANGED /
  // AGENT_TOOL_RULE_CONFLICT)已于 2026-09-30 逐条探针收口(判定文件与探针命令全文:
  // .ihui-agent/tmp/zcode-wave/d200-adjudication.md):仅 102「请求时间校验失败」判真入表
  // (见文末 UNDETERMINED 收口块),其余 7 条判 FALSE —— 语义槽位同族在位(重入互斥
  // 「会话正在执行中」/ 403 权限·归属族 / SERVICE_UNAVAILABLE 族 / 身份族 TOKEN_EXPIRED /
  // 工具策略阻止族),码名差异非文案差距,不入目录。
  // 键即产出方原始码(不改名、不归一):小写蛇形与数字码原样入表,排障时 grep 不断链。
  // 域1 文件安全扫描(7)
  FILE_SCAN_PENDING: {
    titleKey: 'FILE_SCAN_PENDING.title',
    actionKey: 'FILE_SCAN_PENDING.action',
    category: 'runtimeException',
  },
  FILE_SCAN_FAILED: {
    titleKey: 'FILE_SCAN_FAILED.title',
    actionKey: 'FILE_SCAN_FAILED.action',
    category: 'runtimeException',
  },
  FILE_SCAN_TIMEOUT: {
    titleKey: 'FILE_SCAN_TIMEOUT.title',
    actionKey: 'FILE_SCAN_TIMEOUT.action',
    category: 'backendTimeout',
  },
  FILE_SCAN_UNSCANNABLE: {
    titleKey: 'FILE_SCAN_UNSCANNABLE.title',
    actionKey: 'FILE_SCAN_UNSCANNABLE.action',
    category: 'capabilityNotOffered',
  },
  FILE_SCAN_BLOCKED: {
    titleKey: 'FILE_SCAN_BLOCKED.title',
    actionKey: 'FILE_SCAN_BLOCKED.action',
    category: 'authForbidden',
  },
  file_scan_failed: {
    titleKey: 'file_scan_failed.title',
    actionKey: 'file_scan_failed.action',
    category: 'runtimeException',
  },
  file_content_rejected: {
    titleKey: 'file_content_rejected.title',
    actionKey: 'file_content_rejected.action',
    category: 'authForbidden',
  },
  // 域2 文件下载就绪 / 完整性 / 本地缓存(6)
  FILE_NOT_READY: {
    titleKey: 'FILE_NOT_READY.title',
    actionKey: 'FILE_NOT_READY.action',
    category: 'runtimeException',
  },
  file_not_ready: {
    titleKey: 'file_not_ready.title',
    actionKey: 'file_not_ready.action',
    category: 'runtimeException',
  },
  FILE_INTEGRITY_FAILED: {
    titleKey: 'FILE_INTEGRITY_FAILED.title',
    actionKey: 'FILE_INTEGRITY_FAILED.action',
    category: 'invalidResponse',
  },
  FILE_DISK_SPACE: {
    titleKey: 'FILE_DISK_SPACE.title',
    actionKey: 'FILE_DISK_SPACE.action',
    category: 'resourceLimitExceeded',
  },
  FILE_STORAGE_INVALID: {
    titleKey: 'FILE_STORAGE_INVALID.title',
    actionKey: 'FILE_STORAGE_INVALID.action',
    category: 'environmentInitFailed',
  },
  CHAT_SESSION_HISTORY_MISSING: {
    titleKey: 'CHAT_SESSION_HISTORY_MISSING.title',
    actionKey: 'CHAT_SESSION_HISTORY_MISSING.action',
    category: 'resourceNotFound',
  },
  // 域3 配额与容量业务码(4)
  47902: {
    titleKey: '47902.title',
    actionKey: '47902.action',
    category: 'resourceLimitExceeded',
  },
  121: {
    titleKey: '121.title',
    actionKey: '121.action',
    category: 'runtimeException',
  },
  speaking_banned: {
    titleKey: 'speaking_banned.title',
    actionKey: 'speaking_banned.action',
    category: 'authForbidden',
  },
  member_capacity_exceeded: {
    titleKey: 'member_capacity_exceeded.title',
    actionKey: 'member_capacity_exceeded.action',
    category: 'resourceLimitExceeded',
  },
  // 域4 HTTP 413/422 专门档(2):映射方向沿 packages/types/src/failure-code.ts 的
  // failureCodeFromHttpStatus(413→context_limit、422→invalid_arguments);A 层 STATUS_TO_ZH 同步补档。
  context_limit: {
    titleKey: 'context_limit.title',
    actionKey: 'context_limit.action',
    category: 'resourceLimitExceeded',
  },
  invalid_arguments: {
    titleKey: 'invalid_arguments.title',
    actionKey: 'invalid_arguments.action',
    category: 'invalidResponse',
  },
  // —— D200 UNDETERMINED 探针收口(2026-09-30,8 探 1 真 7 FALSE)——
  // 102「请求时间校验失败」:探针(时间戳|时间窗|时钟偏移|时间校验|请求时间|签名|replay|nonce)
  // 我方四端 src 零用户文案位、零校验机制(「签名」命中全是文件魔数 / HMAC 回调 / SQL 结构
  // 注释,与请求时间校验无关);与 invalid 族「提交的信息有误」补救动作不同(要校准系统时钟),
  // 按 47902 同口径(专属语义 + 专属动作 = 不落通用族)契约先行登记。
  102: {
    titleKey: '102.title',
    actionKey: '102.action',
    category: 'invalidResponse',
  },
  AGENT_RESUME_CONFIRMATION_UNKNOWN_ID: {
    titleKey: 'AGENT_RESUME_CONFIRMATION_UNKNOWN_ID.title',
    actionKey: 'AGENT_RESUME_CONFIRMATION_UNKNOWN_ID.action',
    category: 'invalidResponse',
  },
  APPROVAL_REQUIRED: {
    titleKey: 'APPROVAL_REQUIRED.title',
    actionKey: 'APPROVAL_REQUIRED.action',
    category: 'runtimeException',
  },
  BACKGROUND_PARALLEL_UNSUPPORTED: {
    titleKey: 'BACKGROUND_PARALLEL_UNSUPPORTED.title',
    actionKey: 'BACKGROUND_PARALLEL_UNSUPPORTED.action',
    category: 'capabilityNotOffered',
  },
  BACKGROUND_REJECTED: {
    titleKey: 'BACKGROUND_REJECTED.title',
    actionKey: 'BACKGROUND_REJECTED.action',
    category: 'runtimeException',
  },
  COMMAND_NOT_ALLOWED: {
    titleKey: 'COMMAND_NOT_ALLOWED.title',
    actionKey: 'COMMAND_NOT_ALLOWED.action',
    category: 'authForbidden',
  },
  CONSISTENCY_GATE_BLOCKED: {
    titleKey: 'CONSISTENCY_GATE_BLOCKED.title',
    actionKey: 'CONSISTENCY_GATE_BLOCKED.action',
    category: 'runtimeException',
  },
  CONVERSATION_MISMATCH: {
    titleKey: 'CONVERSATION_MISMATCH.title',
    actionKey: 'CONVERSATION_MISMATCH.action',
    category: 'protocolMismatch',
  },
  ENDPOINT_BLOCKED: {
    titleKey: 'ENDPOINT_BLOCKED.title',
    actionKey: 'ENDPOINT_BLOCKED.action',
    category: 'authForbidden',
  },
  ENV_OVERRIDE_DENIED: {
    titleKey: 'ENV_OVERRIDE_DENIED.title',
    actionKey: 'ENV_OVERRIDE_DENIED.action',
    category: 'authForbidden',
  },
  IDENTITY_REQUIRED: {
    titleKey: 'IDENTITY_REQUIRED.title',
    actionKey: 'IDENTITY_REQUIRED.action',
    category: 'authForbidden',
  },
  IMAGE_INVALID: {
    titleKey: 'IMAGE_INVALID.title',
    actionKey: 'IMAGE_INVALID.action',
    category: 'invalidResponse',
  },
  IMAGE_TYPE_MISMATCH: {
    titleKey: 'IMAGE_TYPE_MISMATCH.title',
    actionKey: 'IMAGE_TYPE_MISMATCH.action',
    category: 'invalidResponse',
  },
  IMAGE_UNSUPPORTED_FORMAT: {
    titleKey: 'IMAGE_UNSUPPORTED_FORMAT.title',
    actionKey: 'IMAGE_UNSUPPORTED_FORMAT.action',
    category: 'invalidResponse',
  },
  INVALID_INPUT: {
    titleKey: 'INVALID_INPUT.title',
    actionKey: 'INVALID_INPUT.action',
    category: 'invalidResponse',
  },
  INVALID_TODOS: {
    titleKey: 'INVALID_TODOS.title',
    actionKey: 'INVALID_TODOS.action',
    category: 'invalidResponse',
  },
  LSP_UNAVAILABLE: {
    titleKey: 'LSP_UNAVAILABLE.title',
    actionKey: 'LSP_UNAVAILABLE.action',
    category: 'dependencyModuleMissing',
  },
  MISSING_ARGUMENTS: {
    titleKey: 'MISSING_ARGUMENTS.title',
    actionKey: 'MISSING_ARGUMENTS.action',
    category: 'invalidResponse',
  },
  MISSING_SESSION_ID: {
    titleKey: 'MISSING_SESSION_ID.title',
    actionKey: 'MISSING_SESSION_ID.action',
    category: 'invalidResponse',
  },
  MODEL_TOOL_CAPABILITY_UNVERIFIED: {
    titleKey: 'MODEL_TOOL_CAPABILITY_UNVERIFIED.title',
    actionKey: 'MODEL_TOOL_CAPABILITY_UNVERIFIED.action',
    category: 'capabilityNotOffered',
  },
  OFFSET_OUT_OF_RANGE: {
    titleKey: 'OFFSET_OUT_OF_RANGE.title',
    actionKey: 'OFFSET_OUT_OF_RANGE.action',
    category: 'invalidResponse',
  },
  ORCHESTRATION_FAILED: {
    titleKey: 'ORCHESTRATION_FAILED.title',
    actionKey: 'ORCHESTRATION_FAILED.action',
    category: 'backendCrashed',
  },
  ROLE_DENIED: {
    titleKey: 'ROLE_DENIED.title',
    actionKey: 'ROLE_DENIED.action',
    category: 'authForbidden',
  },
  SESSION_BUSY: {
    titleKey: 'SESSION_BUSY.title',
    actionKey: 'SESSION_BUSY.action',
    category: 'resourceLimitExceeded',
  },
  SESSION_NOT_FOUND: {
    titleKey: 'SESSION_NOT_FOUND.title',
    actionKey: 'SESSION_NOT_FOUND.action',
    category: 'invalidResponse',
  },
  SESSION_REQUIRED: {
    titleKey: 'SESSION_REQUIRED.title',
    actionKey: 'SESSION_REQUIRED.action',
    category: 'invalidResponse',
  },
  SESSION_SEARCH_UNAUTHORIZED: {
    titleKey: 'SESSION_SEARCH_UNAUTHORIZED.title',
    actionKey: 'SESSION_SEARCH_UNAUTHORIZED.action',
    category: 'authForbidden',
  },
  SHELL_METACHARACTER_BLOCKED: {
    titleKey: 'SHELL_METACHARACTER_BLOCKED.title',
    actionKey: 'SHELL_METACHARACTER_BLOCKED.action',
    category: 'authForbidden',
  },
  SKILL_NOT_FOUND: {
    titleKey: 'SKILL_NOT_FOUND.title',
    actionKey: 'SKILL_NOT_FOUND.action',
    category: 'dependencyModuleMissing',
  },
  SQL_FORBIDDEN_FUNCTION: {
    titleKey: 'SQL_FORBIDDEN_FUNCTION.title',
    actionKey: 'SQL_FORBIDDEN_FUNCTION.action',
    category: 'authForbidden',
  },
  SUBAGENT_ALREADY_FINISHED: {
    titleKey: 'SUBAGENT_ALREADY_FINISHED.title',
    actionKey: 'SUBAGENT_ALREADY_FINISHED.action',
    category: 'runtimeException',
  },
  SUBAGENT_BUSY: {
    titleKey: 'SUBAGENT_BUSY.title',
    actionKey: 'SUBAGENT_BUSY.action',
    category: 'resourceLimitExceeded',
  },
  SUBAGENT_NOT_FOUND: {
    titleKey: 'SUBAGENT_NOT_FOUND.title',
    actionKey: 'SUBAGENT_NOT_FOUND.action',
    category: 'invalidResponse',
  },
  SUBAGENT_SPAWN_REJECTED: {
    titleKey: 'SUBAGENT_SPAWN_REJECTED.title',
    actionKey: 'SUBAGENT_SPAWN_REJECTED.action',
    category: 'runtimeException',
  },
  TASK_BLOCKED: {
    titleKey: 'TASK_BLOCKED.title',
    actionKey: 'TASK_BLOCKED.action',
    category: 'runtimeException',
  },
  TASK_DEPENDENCY_CYCLE: {
    titleKey: 'TASK_DEPENDENCY_CYCLE.title',
    actionKey: 'TASK_DEPENDENCY_CYCLE.action',
    category: 'runtimeException',
  },
  TASK_DEPENDENCY_SELF: {
    titleKey: 'TASK_DEPENDENCY_SELF.title',
    actionKey: 'TASK_DEPENDENCY_SELF.action',
    category: 'runtimeException',
  },
  TASK_STALE_REVISION: {
    titleKey: 'TASK_STALE_REVISION.title',
    actionKey: 'TASK_STALE_REVISION.action',
    category: 'protocolMismatch',
  },
  TURN_NOT_FOUND: {
    titleKey: 'TURN_NOT_FOUND.title',
    actionKey: 'TURN_NOT_FOUND.action',
    category: 'invalidResponse',
  },
  UNKNOWN_AIS_TOOL: {
    titleKey: 'UNKNOWN_AIS_TOOL.title',
    actionKey: 'UNKNOWN_AIS_TOOL.action',
    category: 'dependencyModuleMissing',
  },
  VOICE_NOT_OWNED: {
    titleKey: 'VOICE_NOT_OWNED.title',
    actionKey: 'VOICE_NOT_OWNED.action',
    category: 'authForbidden',
  },
  WORKER_EXEC_CONTEXT_INVALID: {
    titleKey: 'WORKER_EXEC_CONTEXT_INVALID.title',
    actionKey: 'WORKER_EXEC_CONTEXT_INVALID.action',
    category: 'environmentInitFailed',
  },
  WORKSPACE_REJECTED: {
    titleKey: 'WORKSPACE_REJECTED.title',
    actionKey: 'WORKSPACE_REJECTED.action',
    category: 'authForbidden',
  },
  TERMINAL_EXITED: {
    titleKey: 'TERMINAL_EXITED.title',
    actionKey: 'TERMINAL_EXITED.action',
    category: 'backendExited',
  },
  TERMINAL_INVALID_COMMAND: {
    titleKey: 'TERMINAL_INVALID_COMMAND.title',
    actionKey: 'TERMINAL_INVALID_COMMAND.action',
    category: 'invalidResponse',
  },
  TERMINAL_INVALID_SIGNAL: {
    titleKey: 'TERMINAL_INVALID_SIGNAL.title',
    actionKey: 'TERMINAL_INVALID_SIGNAL.action',
    category: 'invalidResponse',
  },
  TERMINAL_LIMIT: {
    titleKey: 'TERMINAL_LIMIT.title',
    actionKey: 'TERMINAL_LIMIT.action',
    category: 'resourceLimitExceeded',
  },
  TERMINAL_NO_IDENTITY: {
    titleKey: 'TERMINAL_NO_IDENTITY.title',
    actionKey: 'TERMINAL_NO_IDENTITY.action',
    category: 'authForbidden',
  },
  TERMINAL_NOT_FOUND: {
    titleKey: 'TERMINAL_NOT_FOUND.title',
    actionKey: 'TERMINAL_NOT_FOUND.action',
    category: 'invalidResponse',
  },
  TERMINAL_INVALID_PATTERN: {
    titleKey: 'TERMINAL_INVALID_PATTERN.title',
    actionKey: 'TERMINAL_INVALID_PATTERN.action',
    category: 'invalidResponse',
  },
  TERMINAL_INVALID_SIZE: {
    titleKey: 'TERMINAL_INVALID_SIZE.title',
    actionKey: 'TERMINAL_INVALID_SIZE.action',
    category: 'invalidResponse',
  },
  TERMINAL_NOT_A_TTY: {
    titleKey: 'TERMINAL_NOT_A_TTY.title',
    actionKey: 'TERMINAL_NOT_A_TTY.action',
    category: 'environmentInitFailed',
  },
  TERMINAL_RESIZE_FAILED: {
    titleKey: 'TERMINAL_RESIZE_FAILED.title',
    actionKey: 'TERMINAL_RESIZE_FAILED.action',
    category: 'backendExited',
  },
  TERMINAL_PTY_UNSUPPORTED_ON_PLATFORM: {
    titleKey: 'TERMINAL_PTY_UNSUPPORTED_ON_PLATFORM.title',
    actionKey: 'TERMINAL_PTY_UNSUPPORTED_ON_PLATFORM.action',
    category: 'environmentInitFailed',
  },
  TERMINAL_SIGNAL_FAILED: {
    titleKey: 'TERMINAL_SIGNAL_FAILED.title',
    actionKey: 'TERMINAL_SIGNAL_FAILED.action',
    category: 'backendCrashed',
  },
  TERMINAL_SPAWN_FAILED: {
    titleKey: 'TERMINAL_SPAWN_FAILED.title',
    actionKey: 'TERMINAL_SPAWN_FAILED.action',
    category: 'environmentInitFailed',
  },
  TERMINAL_STDIN_CLOSED: {
    titleKey: 'TERMINAL_STDIN_CLOSED.title',
    actionKey: 'TERMINAL_STDIN_CLOSED.action',
    category: 'backendExited',
  },
  TERMINAL_WRITE_FAILED: {
    titleKey: 'TERMINAL_WRITE_FAILED.title',
    actionKey: 'TERMINAL_WRITE_FAILED.action',
    category: 'backendExited',
  },
  // —— 守门 94(R1)补录:递归子代理 / 常驻子代理族(2026-11-20)
  RECURSIVE_NODE_LIMIT: {
    titleKey: 'RECURSIVE_NODE_LIMIT.title',
    actionKey: 'RECURSIVE_NODE_LIMIT.action',
    category: 'resourceLimitExceeded',
  },
  RESIDENT_INVALID: {
    titleKey: 'RESIDENT_INVALID.title',
    actionKey: 'RESIDENT_INVALID.action',
    category: 'entrypointInvalid',
  },
  RESIDENT_LEASE_HELD: {
    titleKey: 'RESIDENT_LEASE_HELD.title',
    actionKey: 'RESIDENT_LEASE_HELD.action',
    category: 'resourceLimitExceeded',
  },
  RESIDENT_NOT_FOUND: {
    titleKey: 'RESIDENT_NOT_FOUND.title',
    actionKey: 'RESIDENT_NOT_FOUND.action',
    category: 'resourceNotFound',
  },
  RESIDENT_NOT_TEXT: {
    titleKey: 'RESIDENT_NOT_TEXT.title',
    actionKey: 'RESIDENT_NOT_TEXT.action',
    category: 'invalidResponse',
  },
  RESIDENT_PATH_NOT_ALLOWED: {
    titleKey: 'RESIDENT_PATH_NOT_ALLOWED.title',
    actionKey: 'RESIDENT_PATH_NOT_ALLOWED.action',
    category: 'authForbidden',
  },
  RESIDENT_READ_FAILED: {
    titleKey: 'RESIDENT_READ_FAILED.title',
    actionKey: 'RESIDENT_READ_FAILED.action',
    category: 'runtimeException',
  },
  RESIDENT_TOO_LARGE: {
    titleKey: 'RESIDENT_TOO_LARGE.title',
    actionKey: 'RESIDENT_TOO_LARGE.action',
    category: 'resourceLimitExceeded',
  },
  RESIDENT_UNSUPPORTED_MODE: {
    titleKey: 'RESIDENT_UNSUPPORTED_MODE.title',
    actionKey: 'RESIDENT_UNSUPPORTED_MODE.action',
    category: 'capabilityNotOffered',
  },
  ACCOUNT_LOOKUP_FAILED: {
    titleKey: 'ACCOUNT_LOOKUP_FAILED.title',
    actionKey: 'ACCOUNT_LOOKUP_FAILED.action',
    category: 'runtimeException',
  },
  CAP_CHECK_FAILED: {
    titleKey: 'CAP_CHECK_FAILED.title',
    actionKey: 'CAP_CHECK_FAILED.action',
    category: 'authForbidden',
  },
  CURSORIGNORE_DENIED: {
    titleKey: 'CURSORIGNORE_DENIED.title',
    actionKey: 'CURSORIGNORE_DENIED.action',
    category: 'invalidResponse',
  },
  LIST_FAILED: {
    titleKey: 'LIST_FAILED.title',
    actionKey: 'LIST_FAILED.action',
    category: 'runtimeException',
  },
  NO_ACCOUNT: {
    titleKey: 'NO_ACCOUNT.title',
    actionKey: 'NO_ACCOUNT.action',
    category: 'resourceNotFound',
  },
  NO_PRINCIPAL: {
    titleKey: 'NO_PRINCIPAL.title',
    actionKey: 'NO_PRINCIPAL.action',
    category: 'authForbidden',
  },
  PREFLIGHT_BLOCKED: {
    titleKey: 'PREFLIGHT_BLOCKED.title',
    actionKey: 'PREFLIGHT_BLOCKED.action',
    category: 'invalidResponse',
  },
  PROVIDER_CALL_FAILED: {
    titleKey: 'PROVIDER_CALL_FAILED.title',
    actionKey: 'PROVIDER_CALL_FAILED.action',
    category: 'runtimeException',
  },
  PROVIDER_UNAVAILABLE: {
    titleKey: 'PROVIDER_UNAVAILABLE.title',
    actionKey: 'PROVIDER_UNAVAILABLE.action',
    category: 'backendExited',
  },
  READ_ONLY_DENIED: {
    titleKey: 'READ_ONLY_DENIED.title',
    actionKey: 'READ_ONLY_DENIED.action',
    category: 'authForbidden',
  },
  SUBAGENT_FORK_SEED_MISSING: {
    titleKey: 'SUBAGENT_FORK_SEED_MISSING.title',
    actionKey: 'SUBAGENT_FORK_SEED_MISSING.action',
    category: 'runtimeException',
  },
  TERMINAL_INVALID_INPUT: {
    titleKey: 'TERMINAL_INVALID_INPUT.title',
    actionKey: 'TERMINAL_INVALID_INPUT.action',
    category: 'invalidResponse',
  },
  TERMINAL_MOUSE_DISABLED: {
    titleKey: 'TERMINAL_MOUSE_DISABLED.title',
    actionKey: 'TERMINAL_MOUSE_DISABLED.action',
    category: 'capabilityNotOffered',
  },
  WRITE_NOT_ALLOWED: {
    titleKey: 'WRITE_NOT_ALLOWED.title',
    actionKey: 'WRITE_NOT_ALLOWED.action',
    category: 'authForbidden',
  },
  SUBAGENT_RUNNING_LIMIT: {
    titleKey: 'SUBAGENT_RUNNING_LIMIT.title',
    actionKey: 'SUBAGENT_RUNNING_LIMIT.action',
    category: 'resourceLimitExceeded',
  },
  // —— 守门 94(R1)补录 2026-12-16:PATH_NOT_FOUND 由 apps/ai-service/app/services/mcp_server.py 真实产出(list_files 等文件工具在目标路径不存在时产出("不存在"是可指路的空,不是异常))。
  PATH_NOT_FOUND: {
    titleKey: 'PATH_NOT_FOUND.title',
    actionKey: 'PATH_NOT_FOUND.action',
    category: 'resourceNotFound',
  },
  // —— 守门 94(R1)补录 2026-12-16:SCRIPT_CONTENT_BLOCKED 由 apps/ai-service/app/services/mcp_server.py
  //   (第 5576 行)在脚本内容触发安全策略时产出;语义是"内容被安全策略拦下",属权限/合规禁止档。
  SCRIPT_CONTENT_BLOCKED: {
    titleKey: 'SCRIPT_CONTENT_BLOCKED.title',
    actionKey: 'SCRIPT_CONTENT_BLOCKED.action',
    category: 'authForbidden',
  },
})

/**
 * 兜底条目的**唯一**形态:键恰好是 `UNKNOWN`。
 * 刻意不放宽成"含 unknown 字样" —— UNKNOWN_API_TOOL 是真实业务码
 * (「未找到该工具」,分类 resourceNotFound),宽松判据会把它误判成兜底删掉。
 */
export const UNKNOWN_FALLBACK_CODE = 'UNKNOWN' as const

/** 查表:未收录的码返回 null(**不给「未知错误」兜底**,由守门脚本保证收录完备)。 */
export function resolveErrorCatalog(
  errorCode: string | undefined | null,
): ErrorCatalogEntry | null {
  if (!errorCode) return null
  return ERROR_CODE_CATALOG[errorCode] ?? null
}

/** 是否被本表收录(UI 据此决定渲染错误卡还是干脆不渲染)。 */
export function isKnownErrorCode(errorCode: string | undefined | null): boolean {
  return resolveErrorCatalog(errorCode) !== null
}

/** 八类是否全部登记(台账判据,防止"说覆盖其实漏了几类")。 */
export function hasAllTurnErrorClasses(): boolean {
  return TURN_ERROR_CLASSES.every((c) => isKnownErrorCode(c))
}

/**
 * 自检:表内不得出现 unknown 分类、不得出现 UNKNOWN 兜底条目(零兜底判据)。
 *
 * 分类那一半在**类型层面已被堵死**(`ErrorCategory = ViewFailureKind` 不含 'unknown'),
 * 这里仍保留运行时比较(转 string 比较,否则 tsc 会因"类型无交集"直接报错):
 * 万一将来有人把分类放宽成 `string`,这条运行时判据还在。
 */
export function hasUnknownFallback(): boolean {
  return (
    ERROR_CODE_CATALOG[UNKNOWN_FALLBACK_CODE] !== undefined ||
    Object.values(ERROR_CODE_CATALOG).some((e) => (e.category as string) === 'unknown')
  )
}
