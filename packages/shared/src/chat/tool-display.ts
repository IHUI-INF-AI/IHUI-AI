// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FILE_WRITE_TOOLS, fileBasename, fileChangeForCall } from './task-status'

/**
 * 工具码名 → i18n 键 的展示映射(跨端单一真相源)。
 *
 * 面向用户的界面(任务状态条/消息流工具卡)禁止直接显示英文工具码名(如 read_file),
 * 必须显示工具的真实功能名(各端 i18n)。映射不到的(插件/MCP 动态名)返回 null,
 * 由调用方回落到 "调用 {name}" 式展示。
 */
const TOOL_DISPLAY_KEYS: Readonly<Record<string, string>> = {
  read_file: 'toolReadFile',
  read_tool_output: 'toolReadToolOutput',
  edit_file: 'toolEditFile',
  file_edit: 'toolEditFile',
  apply_diff: 'toolEditFile',
  replace_in_file: 'toolEditFile',
  patch: 'toolEditFile',
  write_file: 'toolWriteFile',
  create_file: 'toolCreateFile',
  delete_file: 'toolDeleteFile',
  list_files: 'toolListFiles',
  file_search: 'toolFileSearch',
  search_codebase: 'toolSearchCodebase',
  // 2026-11-20:AgentLoop 补注册了 grep/glob 两个检索工具(桥原语早已存在,此前只有 HTTP 端点),
  // 这里补映射,否则界面上会退化成裸码名 grep/glob。
  grep: 'toolSearchCodebase',
  glob: 'toolFileSearch',
  index_codebase: 'toolIndexCodebase',
  analyze_code: 'toolAnalyzeCode',
  generate_test: 'toolGenerateTest',
  run_command: 'toolRunCommand',
  sandbox_session: 'toolSandboxSession',
  run_in_background: 'toolRunCommand',
  git_operations: 'toolGitOperations',
  web_search: 'toolWebSearch',
  search_web: 'toolWebSearch',
  fetch_url: 'toolFetchUrl',
  fetch_readable: 'toolFetchUrl',
  crawl_site: 'toolCrawlSite',
  map_site: 'toolCrawlSite',
  extract_web: 'toolFetchUrl',
  screenshot_url: 'toolScreenshot',
  knowledge_lookup: 'toolKnowledgeLookup',
  context_recall: 'toolContextRecall',
  parse_document: 'toolParseDocument',
  generate_chart: 'toolGenerateChart',
  // #81 的报表工具在 HEAD 的 `_TOOLS`(`mcp_server.py:9869`)与五语言词表里都早已就位
  // (`taskStatus.toolGenerateReport` / `…Activity`),唯独这张映射漏了一行 ⇒ 界面上它退化成裸码名。
  generate_report: 'toolGenerateReport',
  // 2026-11-21:人事六枚 hr_* 此前在这张表里一行都没有 ⇒ 界面上退化成裸码名
  // (用户实报"一堆英文的调用普通用户哪会知道")。这里补全五语言功能名。
  hr_insurance_readiness: 'toolHrInsuranceReadinessCard',
  hr_payroll_calc: 'toolHrPayrollCalcCard',
  hr_my_payroll: 'toolHrMyPayrollCard',
  hr_my_payroll_periods: 'toolHrMyPayrollPeriodsCard',
  hr_my_attendance: 'toolHrMyAttendanceCard',
  hr_my_leaves: 'toolHrMyLeavesCard',
  // 总管工具族(2026-11-30 立):本机豆包会话接管后,总管会真实调用这三枚;
  // 缺映射时工具卡与轨迹回放会退化成裸码名/缺词兜底。
  agent_registry: 'toolAgentRegistry',
  // 总管查“全部三套”时会真实调这两个只读工具；缺映射时轨迹回放直接露出
  // workspace_agents / subagent_roles 两个英文码名。
  workspace_agents: 'toolWorkspaceAgents',
  subagent_roles: 'toolSubagentRoles',
  agent_ops: 'toolAgentOps',
  master_memory: 'toolMasterMemory',
  // G3 Beyond-Coding 泛化(2026-10-30 立):统一交付物工具
  create_artifact: 'toolCreateArtifact',
  // G2 Automations 产品闭环(2026-10-30 立):对话式创建定时自动化
  create_automation: 'toolCreateAutomation',
  summarize_artifacts: 'toolSummarizeArtifacts',
  // 显式交付声明(2026-11-14):命令/文档转换产物不进 filesChanged,由模型点名交付
  present_files: 'toolPresentFiles',
  image_generation: 'toolImageGeneration',
  image_edit: 'toolImageEdit',
  video_generation: 'toolVideoGeneration',
  music_generation: 'toolMusicGeneration',
  voice_tts: 'toolVoiceTts',
  audio_transcription: 'toolAudioTranscription',
  vision_analyze: 'toolVisionAnalyze',
  orchestrate_agents: 'toolDispatchSubagent',
  dispatch_subagent: 'toolDispatchSubagent',
  team_task: 'toolTeamTask',
  ai_tutor: 'toolAiTutor',
  desktop_browser: 'toolDesktopBrowser',
  search_knowledge: 'toolSearchKnowledge',
  schedule_task: 'toolScheduleTask',
  configure_automation_task: 'toolScheduleTask',
  // G-17(2026-11-28):运营内容工具(公告/轮播 CRUD)—— 注册面走 register_external_tool
  // (不在 _TOOLS 字面量,显示守门不强制),这里主动登记防界面退化成裸码名。
  announce_list: 'toolAnnounceList',
  announce_create: 'toolAnnounceCreate',
  announce_update: 'toolAnnounceUpdate',
  carousel_list: 'toolCarouselList',
  carousel_create: 'toolCarouselCreate',
  carousel_update: 'toolCarouselUpdate',
  bg_task_status: 'toolBgTaskStatus',
  // 端侧操控桥:固定动词表(与 apps/web tool-config 的 WEB_UI_CONTROL_TOOLS / API_CONTROL_TOOLS 对齐)
  web_ui_describe: 'toolUiDescribe',
  web_ui_navigate: 'toolUiNavigate',
  web_ui_click: 'toolUiClick',
  web_ui_fill: 'toolUiFill',
  web_ui_submit: 'toolUiSubmit',
  web_ui_read: 'toolUiRead',
  web_ui_invoke: 'toolUiInvoke',
  api_endpoints_search: 'toolApiSearch',
  api_endpoint_call: 'toolApiCall',
  // 教育管理:固定动词表(与 eduToolsFor 对齐)
  edu_list_students: 'toolEduListStudents',
  edu_list_arrears: 'toolEduListArrears',
  edu_list_fee_reminders: 'toolEduListReminders',
  edu_list_payment_records: 'toolEduListPayments',
  edu_payment_summary: 'toolEduPaymentSummary',
  edu_list_tuition_fees: 'toolEduTuitionFees',
  edu_my_bills: 'toolEduMyBills',
  edu_list_refunds: 'toolEduListRefunds',
  edu_create_refund: 'toolEduCreateRefund',
  edu_approve_refund: 'toolEduApproveRefund',
  edu_reject_refund: 'toolEduRejectRefund',
  edu_send_fee_reminder: 'toolEduSendReminder',
  edu_send_fee_reminder_batch: 'toolEduSendReminderBatch',
  edu_create_payment_record: 'toolEduCreatePayment',
  // 浏览器操控族(mcp_server._TOOLS 的 browser_*,遵循统一工程规范)
  browser_navigate: 'toolBrowserNavigate',
  browser_click_element: 'toolBrowserClickElement',
  browser_type_text: 'toolBrowserTypeText',
  browser_scroll: 'toolBrowserScroll',
  browser_hover: 'toolBrowserHover',
  browser_select_option: 'toolBrowserSelectOption',
  browser_get_attribute: 'toolBrowserGetAttribute',
  browser_extract_dom: 'toolBrowserExtractDom',
  browser_wait_for_element: 'toolBrowserWaitForElement',
  browser_screenshot: 'toolBrowserScreenshot',
  browser_switch_tab: 'toolBrowserSwitchTab',
  browser_close_tab: 'toolBrowserCloseTab',
  // 运行时可观测 + 语言诊断(2026-11-08):读取面,与上面 12 个动作面并列
  browser_console_messages: 'toolBrowserConsoleMessages',
  browser_network_requests: 'toolBrowserNetworkRequests',
  get_diagnostics: 'toolGetDiagnostics',
  browser_selfcheck: 'toolBrowserSelfcheck',
  browser_selfcheck_screenshot: 'toolBrowserSelfcheckScreenshot',
  // 页面语义快照句柄族(ai-service 声明、浏览器扩展执行;与上面选择器族并列但不同族)
  browser_page_snapshot: 'toolBrowserPageSnapshot',
  browser_page_click: 'toolBrowserPageClick',
  browser_page_type: 'toolBrowserPageType',
  browser_page_select: 'toolBrowserPageSelect',
  browser_page_hover: 'toolBrowserPageHover',
  browser_page_press_key: 'toolBrowserPagePressKey',
  browser_page_pick_at_point: 'toolBrowserPagePickAtPoint',
  // 电脑操控族(computer_*)
  computer_screenshot_screen: 'toolComputerScreenshotScreen',
  computer_mouse_click: 'toolComputerMouseClick',
  computer_mouse_move: 'toolComputerMouseMove',
  computer_mouse_scroll: 'toolComputerMouseScroll',
  computer_keyboard_type: 'toolComputerKeyboardType',
  computer_keyboard_press: 'toolComputerKeyboardPress',
  computer_keyboard_hotkey: 'toolComputerKeyboardHotkey',
  computer_clipboard_get: 'toolComputerClipboardGet',
  computer_clipboard_set: 'toolComputerClipboardSet',
  computer_active_window: 'toolComputerActiveWindow',
  // 其余零散内置工具
  db_query: 'toolDbQuery',
  document_tables: 'toolDocumentTables',
  extract_document_assets: 'toolExtractDocumentAssets',
  get_tool_schema: 'toolGetToolSchema',
  // 代理骨架自带的四个交互/编排工具(2026-11-10 立):守门 55 三方比对
  // `mcp_server._TOOLS × 本表 × 五语言 taskStatus`,缺这四行 ⇒ 界面退化裸码名
  // (`ask_user_question` / `skill` / `todo_read` / `todo_write`),覆盖率停在 116/120。
  ask_user_question: 'toolAskUserQuestion',
  skill: 'toolSkill',
  todo_read: 'toolTodoRead',
  todo_write: 'toolTodoWrite',
  proactive_suggestion: 'toolProactiveSuggestion',
  resolve_conflict: 'toolResolveConflict',
  review_pr: 'toolReviewPr',
  // DAP 调试会话族(apps/cli/src/tools/debug.ts,DEBUG_TOOLS 注册给模型)
  debug_launch: 'toolDebugLaunch',
  debug_attach: 'toolDebugAttach',
  debug_set_breakpoints: 'toolDebugSetBreakpoints',
  debug_continue: 'toolDebugContinue',
  debug_step: 'toolDebugStep',
  debug_get_stack_trace: 'toolDebugGetStackTrace',
  debug_get_variables: 'toolDebugGetVariables',
  debug_eval: 'toolDebugEval',
  debug_disconnect: 'toolDebugDisconnect',
  debug_list_sessions: 'toolDebugListSessions',
  // 代码导航族(apps/cli/src/tools/lsp.ts,LSP_TOOLS:2026-10-31 起在 setupAgentTools 显式注册)
  lsp_goto_definition: 'toolLspGotoDefinition',
  lsp_find_references: 'toolLspFindReferences',
  lsp_diagnostics: 'toolLspDiagnostics',
  lsp_hover: 'toolLspHover',
  lsp_server_status: 'toolLspServerStatus',
  lsp_workspace_symbol: 'toolLspWorkspaceSymbol',
  lsp_rename_symbol: 'toolLspRenameSymbol',
  lsp_code_actions: 'toolLspCodeActions',
  // 四层记忆族(apps/cli/src/tools/memory.ts,MEMORY_TOOLS:同上)
  memory_recall: 'toolMemoryRecall',
  memory_save: 'toolMemorySave',
  memory_dream: 'toolMemoryDream',
  memory_forget: 'toolMemoryForget',
  // V3 #63(2026-09-27 立):对话流业务表单请求工具(mcp_server._TOOLS 的
  // request_business_form)。守门 55 三方比对 `_TOOLS × 本表 × 五语言 taskStatus`,
  // 少这一行 ⇒ 界面上该工具退化成裸码名 `request_business_form`(界面禁止直显英文码名)。
  request_business_form: 'toolRequestBusinessForm',
  // 顾问模型族(ai-service app/services/advisor.py,advisor_consult:指定另一模型作答 + 会话级次数上限)
  advisor_consult: 'toolAdvisorConsult',
  // 2026-10-24 立:守门 55 三方比对 `mcp_server._TOOLS × 本表 × 五语言 taskStatus`,
  // `init_agents_md`(mcp_server.py 的 `_init_agents_md_guarded`,含 workspace_root 守卫)
  // 在 _TOOLS 里注册着,本表与词表却都缺 ⇒ 覆盖率停在 88/89。这是**存量红**:
  // 判定面取索引 blob 时,连纯 HEAD 索引也判红 ⇒ 任何人的提交都会被它挡住(恒红门,§0.2)。
  // 补这一行 + 五语言 `toolInitAgentsMd` / `toolInitAgentsMdActivity` 即归零 89/89。
  init_agents_md: 'toolInitAgentsMd',
  image_search: 'toolImageSearch',
  list_scheduled_tasks: 'toolListScheduledTasks',
  schedule_wakeup: 'toolScheduleWakeup',
  cancel_scheduled_task: 'toolCancelScheduledTask',
  investigate_codebase: 'toolInvestigateCodebase',
  send_team_message: 'toolSendTeamMessage',
  read_team_inbox: 'toolReadTeamInbox',
  workflow_trigger: 'toolWorkflowTrigger',
  workflow_resume: 'toolWorkflowResume',
  workflow_instance_status: 'toolWorkflowInstanceStatus',
  // G-NotebookEdit 补齐(2026-11-01 立):.ipynb 单元格结构编辑
  notebook_edit: 'toolNotebookEdit',
  // G-07 会话寻址投递(2026-10-31 立):与 send_team_message 互补的第二形态
  send_to_session: 'toolSendToSession',
  // 目录骨架渲染(mcp_server 的 render_repo_tree:按 token 预算出目录树,不是文件清单)
  render_repo_tree: 'toolRenderRepoTree',
  // 工作流执行族:与 workflow_trigger/resume/instance_status 同一族,动词入键名
  run_workflow: 'toolRunWorkflow',
  // 工作簿会话族(mcp_server 的 workbook_*:开/读区/写格/关四枚成套)
  workbook_open: 'toolWorkbookOpen',
  workbook_read_range: 'toolWorkbookReadRange',
  workbook_write_cells: 'toolWorkbookWriteCells',
  workbook_close: 'toolWorkbookClose',
  // 2026-11-19 补齐(守门 55 三方比对 `mcp_server._TOOLS × 本表 × 五语言 taskStatus` 停在
  // 120/129 的那 9 枚):界面上它们原本退化成裸码名。
  // 财务/薪资/税务三枚 = ai_* 业务委托;**terminal** 是 MCP 的终端执行动词(与 run_command 不同名
  // 不同工具,别合并成一档);**read_image** 走多模态工具结果;**session_search** 是跨会话检索;
  // **sheet_formula_eval / _validate** 是表格公式试算与校验两枚(**subagent_job** 是后台子代理作业的
  // list/wait/send,与 dispatch_subagent 的"派发"不是同一件事)。
  ai_bookkeeping: 'toolAiBookkeeping',
  ai_payroll_handoff: 'toolAiPayrollHandoff',
  ai_tax_filing: 'toolAiTaxFiling',
  // 2026-11-20 补齐(守门 55):财务三枚计算器工具(报销/社保/专项扣除)
  ai_reimbursement: 'toolAiReimbursement',
  social_insurance_calc: 'toolSocialInsuranceCalc',
  special_deduction_calc: 'toolSpecialDeductionCalc',
  // 2026-11-21 补齐(守门 55):人事六枚 hr_* 已在表前段登记(见本对象开头),
  // 当初合并时这一段又被整块搬进来一次 ⇒ 同一对象内同名键重复(tsc TS1117)。
  // 这里只保留前段那一份,本节删掉重复的 6 行;下面 6 枚(读图/跨库检索/公式/子代理/终端)才是本批新增。
  read_image: 'toolReadImage',
  session_search: 'toolSessionSearch',
  sheet_formula_eval: 'toolSheetFormulaEval',
  sheet_formula_validate: 'toolSheetFormulaValidate',
  subagent_job: 'toolSubagentJob',
  terminal: 'toolTerminal',
  // 2026-12-06 拆分试点：terminal 的 6 个公开动作拆为单动作工具（薄壳转发，行为一致）
  terminal_open: 'toolTerminalOpen',
  terminal_send: 'toolTerminalSend',
  terminal_read: 'toolTerminalRead',
  terminal_signal: 'toolTerminalSignal',
  terminal_close: 'toolTerminalClose',
  terminal_list: 'toolTerminalList',
  // 2026-11-28 补齐(守门 55):发布草稿/发布任务/财务/人事/代码检索与项目规则 22 枚工具
  // 在 mcp_server 已注册但本表无映射,界面会退化成英文码名。
  apply_patch_set: 'toolApplyPatchSet',
  auto_rebuild_codebase: 'toolAutoRebuildCodebase',
  create_publish_draft: 'toolCreatePublishDraft',
  finance_ledger_ops: 'toolFinanceLedgerOps',
  finance_tax_ops: 'toolFinanceTaxOps',
  find_import_edges: 'toolFindImportEdges',
  generate_content: 'toolGenerateContent',
  get_publish_acceptance: 'toolGetPublishAcceptance',
  get_publish_stats: 'toolGetPublishStats',
  get_publish_task: 'toolGetPublishTask',
  hr_gap_ops: 'toolHrGapOps',
  hr_lifecycle_ops: 'toolHrLifecycleOps',
  hr_payout_ops: 'toolHrPayoutOps',
  list_project_rules: 'toolListProjectRules',
  list_publish_accounts: 'toolListPublishAccounts',
  list_publish_tasks: 'toolListPublishTasks',
  list_symbol_definitions: 'toolListSymbolDefinitions',
  precheck_content: 'toolPrecheckContent',
  prepare_publish_draft: 'toolPreparePublishDraft',
  publish_preflight: 'toolPublishPreflight',
  read_project_rule: 'toolReadProjectRule',
  update_publish_draft: 'toolUpdatePublishDraft',
  // 2026-12-11(门 55 清偿):抖音账号读取已由 ai-service 的 mcp_server.py 真实注册,
  // 本表漏映射 ⇒ 界面上退化成裸码名 read_douyin_account。
  read_douyin_account: 'toolReadDouyinAccount',
}

export function toolDisplayKey(toolName: string): string | null {
  return TOOL_DISPLAY_KEYS[toolName] ?? null
}

/**
 * 把自由文本里的英文工具码名替换为本地化功能名。
 * 用于后端 plan step 标题等含 "read_file: path" 式前缀的文本 —— 界面禁止直显英文工具码名。
 * translate 接收 i18n 键(如 'toolReadFile')返回本地化功能名;无翻译时键名原样回落可接受。
 */
export function humanizeToolText(text: string, translate: (key: string) => string): string {
  let out = text
  // 2026-11-22 根治两处同源缺陷:
  // ① 后端子代理 step 的 stepAction 有时直接给**带命名空间的 i18n 键**
  //    (`taskStatus.toolDispatchSubagent`),而这里拿到的是裸键翻译器 ⇒ 查不到就原样回落,
  //    界面上于是把键名本身显示出来("taskStatus.toolDispatchSuba…")。
  // ② 下面的工具码名替换是**子串**匹配,而 `patch` 恰好嵌在 `Dispatch` 里 ⇒ 键被二次改写
  //    成 `toolDistoolEditFileSubagent`(实测)。所以"整串就是一个 i18n 键"时必须先走翻译,
  //    命中词条直接返回,不再进子串替换。
  const keyLike = /^(?:taskStatus\.)?([A-Za-z0-9_]+)$/.exec(out.trim())
  if (keyLike && keyLike[1]) {
    const bare = keyLike[1]
    const translated = translate(bare)
    if (translated !== bare) return translated
  }
  for (const [code, key] of Object.entries(TOOL_DISPLAY_KEYS)) {
    if (out.includes(code)) {
      out = out.split(code).join(translate(key))
    }
  }
  return out
}

export const __toolDisplayKeys = TOOL_DISPLAY_KEYS

/**
 * 工具行的"对象"类型 —— 决定渲染层用等宽字体还是普通文本,以及前置图标。
 * - path:文件/目录路径;query:检索词;url:网页地址;command:shell 命令;
 * - name:实体名(子代理名/任务标题);none:无可靠对象,只显示功能名。
 */
export type ToolSubjectKind = 'path' | 'query' | 'url' | 'command' | 'name' | 'task' | 'none'

/** 工具行的"结果度量"类型,渲染层用 i18n 单位键渲染成 "12 行" / "5 个结果" */
export type ToolMetricKind = 'lines' | 'results' | 'files' | 'chars' | 'none'

export interface ToolCallView {
  /** 本地化功能名的 i18n 键;映射不到为 null(插件/MCP 动态名) */
  nameKey: string | null
  /** 原始工具码名,仅在 nameKey 为 null 时作为兜底显示 */
  codeName: string
  subjectKind: ToolSubjectKind
  /** 已经过空白折叠与截断的对象文本;空串表示没有 */
  subject: string
  metricKind: ToolMetricKind
  /** 度量数值;null = 拿不到,渲染层不显示单位而不是显示 0 */
  metricValue: number | null
  /** 写类文件的增删行数(拿不到为 -1) */
  added: number
  removed: number
  /** 是否为改动工作区文件的写类工具 */
  writesFile: boolean
}

const SUBJECT_KEYS: Readonly<Record<Exclude<ToolSubjectKind, 'none'>, readonly string[]>> = {
  path: ['path', 'file_path', 'filePath', 'file', 'filename', 'target_file', 'dir', 'directory'],
  query: [
    'query',
    'keyword',
    'keywords',
    'pattern',
    'q',
    'search_term',
    'prompt',
    'description',
    'selector',
    'target',
  ],
  url: ['url', 'uri', 'link', 'target_url', 'site_url'],
  command: ['command', 'cmd', 'script'],
  name: ['agent', 'agent_name', 'subagent_type', 'name', 'title', 'task_name', 'key', 'text'],
  task: ['task', 'objective', 'topic', 'prompt'],
}

/** 工具 → 对象类型。未登记的走"按类型逐个试探"的通用兜底,避免每加一个工具都要改表 */
const TOOL_SUBJECT_KINDS: Readonly<Record<string, Exclude<ToolSubjectKind, 'none'>>> = {
  read_file: 'path',
  write_file: 'path',
  edit_file: 'path',
  file_edit: 'path',
  create_file: 'path',
  delete_file: 'path',
  list_files: 'path',
  parse_document: 'path',
  file_search: 'query',
  search_codebase: 'query',
  grep: 'query',
  glob: 'query',
  analyze_code: 'query',
  generate_test: 'query',
  knowledge_lookup: 'query',
  context_recall: 'query',
  web_search: 'query',
  search_web: 'query',
  fetch_url: 'url',
  fetch_readable: 'url',
  crawl_site: 'url',
  map_site: 'url',
  extract_web: 'url',
  screenshot_url: 'url',
  web_ui_navigate: 'url',
  run_command: 'command',
  sandbox_session: 'command',
  run_in_background: 'command',
  git_operations: 'command',
  orchestrate_agents: 'task',
  dispatch_subagent: 'name',
  schedule_task: 'name',
  configure_automation_task: 'name',
  api_endpoint_call: 'path',
  image_generation: 'query',
  image_edit: 'query',
  video_generation: 'query',
  music_generation: 'query',
  voice_tts: 'query',
  vision_analyze: 'query',
}

const SUBJECT_MAX = 160

const BLANK_SUBJECTS: ReadonlySet<string> = new Set(['none', 'null', 'undefined', 'nil', 'nan'])
/** 这两个工具的 subject 是智能体机器名；中文界面只接受回执里的中文显示名。 */
const AGENT_SUBJECT_TOOLS: ReadonlySet<string> = new Set(['agent_registry', 'agent_ops'])

function normalizeSubject(raw: string): string {
  // 路径统一分隔符,长文本折叠空白;两端留白去掉
  const collapsed = raw.replace(/\s+/g, ' ').trim()
  const slashed = collapsed.replace(/\\/g, '/')
  // 模型常把可选字段序列化成 "None"/"null"（2026-12-13 真实工具卡出现
  // 「智能体注册表 · None」）。这类占位不是对象，必须回到"没有对象"，
  // 由渲染层只显示功能名，不能把编程占位符丢给用户。
  if (BLANK_SUBJECTS.has(slashed.toLowerCase())) return ''
  return slashed.length > SUBJECT_MAX ? `${slashed.slice(0, SUBJECT_MAX - 1)}…` : slashed
}

function readArg(
  args: Record<string, unknown> | undefined | null,
  keys: readonly string[],
): string {
  if (!args) return ''
  for (const key of keys) {
    const value = args[key]
    if (typeof value === 'string' && value.trim() !== '') return value
  }
  return ''
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null
}

const COUNT_FIELDS = ['count', 'total', 'num_results', 'result_count', 'matches_count'] as const
const ARRAY_FIELDS = [
  'results',
  'matches',
  'items',
  'files',
  'entries',
  'hits',
  'documents',
  'listings',
] as const
const TEXT_FIELDS = ['content', 'text', 'output', 'body', 'markdown'] as const

/** 真实行数:末尾换行不构成额外一行(与状态条 ±行数同一口径) */
function realLineCount(text: string): number {
  if (!text) return 0
  return (text.endsWith('\n') ? text.slice(0, -1) : text).split('\n').length
}

/** 结果条数:空行不算一条(检索类文本结果按行近似) */
function entryCount(text: string): number {
  return text.split('\n').filter((line) => line.trim() !== '').length
}

function metricFromResult(
  toolName: string,
  result: unknown,
): { kind: ToolMetricKind; value: number | null } {
  const record = asRecord(result)
  if (record) {
    for (const field of ARRAY_FIELDS) {
      const list = record[field]
      if (Array.isArray(list)) {
        return {
          kind: field === 'files' || field === 'entries' ? 'files' : 'results',
          value: list.length,
        }
      }
    }
    for (const field of COUNT_FIELDS) {
      const n = record[field]
      if (typeof n === 'number' && Number.isFinite(n)) return { kind: 'results', value: n }
    }
    for (const field of TEXT_FIELDS) {
      const text = record[field]
      if (typeof text === 'string' && text !== '') {
        if (READ_LINE_TOOLS.has(toolName)) return { kind: 'lines', value: realLineCount(text) }
        if (SEARCH_TOOLS.has(toolName)) return { kind: 'results', value: entryCount(text) }
        return { kind: 'lines', value: realLineCount(text) }
      }
    }
  }
  if (typeof result === 'string' && result !== '') {
    if (SEARCH_TOOLS.has(toolName)) return { kind: 'results', value: entryCount(result) }
    const lines = realLineCount(result)
    if (lines > 1) return { kind: 'lines', value: lines }
  }
  return { kind: 'none', value: null }
}

const READ_LINE_TOOLS: ReadonlySet<string> = new Set(['read_file', 'parse_document', 'web_ui_read'])
const SEARCH_TOOLS: ReadonlySet<string> = new Set([
  'file_search',
  'search_codebase',
  'grep',
  'glob',
  'web_search',
  'search_web',
  'knowledge_lookup',
  'context_recall',
  'analyze_code',
  'api_endpoints_search',
])

/** 从智能体类工具回执里取中文显示名；取不到或不是中文名就返回空串。 */
function agentDisplayNameFromResult(result: unknown): string {
  const record = asRecord(result)
  if (!record) return ''
  for (const branch of [asRecord(record.data), asRecord(record.meta), record]) {
    if (!branch) continue
    for (const key of ['displayName', 'agentDisplayName', 'definitionDisplayName'] as const) {
      const value = branch[key]
      if (typeof value === 'string' && /\p{Script=Han}/u.test(value)) return value.trim()
    }
  }
  return ''
}

/** 从工具调用推出"一行话该怎么写"所需的视图模型(跨端单一真相源) */
export interface DescribeToolCallInput {
  toolName: string
  args?: Record<string, unknown> | null
  result?: unknown
  /** 'running' | 'success' | 'error' …;仅用于决定要不要显示结果度量 */
  status?: string
}

/**
 * 把一次工具调用描述成 "功能名 + 对象 + 结果度量"(遵循统一工程规范)。
 *
 * 界面只需要这一层信息就能把一行说清楚(如「读取文件内容 apps/web/src/app/page.tsx · 128 行」),
 * 不需要各自从 args/result 里现挖,也不允许把英文工具码名当作用户可见文案。
 */
export function describeToolCall(input: DescribeToolCallInput): ToolCallView {
  const { toolName, args, result, status } = input
  const kind = (TOOL_SUBJECT_KINDS[toolName] as ToolSubjectKind | undefined) ?? 'none'
  let subject = kind === 'none' ? '' : normalizeSubject(readArg(args, SUBJECT_KEYS[kind]))
  if (kind === 'none') {
    // 未登记的工具(插件 / MCP 动态名):按 path → url → query → command → name 试探
    for (const probe of ['path', 'url', 'query', 'command', 'name'] as const) {
      const value = normalizeSubject(readArg(args, SUBJECT_KEYS[probe]))
      if (value !== '') {
        subject = value
        break
      }
    }
  }
  // 智能体注册表/任务操作的入参常是英文机器名，回执里才有中文显示名。
  // 中文界面优先用回执的中文名，避免工具卡直出 `meeting-minutes-assistant`。
  const humanAgentName = agentDisplayNameFromResult(result)
  if (humanAgentName !== '') subject = humanAgentName
  // 失败态/历史快照没有中文名：宁可只留功能名，也不把内部机器名丢给用户。
  if (AGENT_SUBJECT_TOOLS.has(toolName) && subject !== '' && !/\p{Script=Han}/u.test(subject)) {
    subject = ''
  }

  const writesFile = FILE_WRITE_TOOLS.has(toolName)
  const change = writesFile ? fileChangeForCall(toolName, args ?? undefined, result) : null
  const metric =
    status === 'success'
      ? metricFromResult(toolName, result)
      : { kind: 'none' as ToolMetricKind, value: null }

  return {
    nameKey: toolDisplayKey(toolName),
    codeName: toolName,
    subjectKind: kind === 'none' && subject !== '' ? guessKind(subject) : kind,
    subject,
    metricKind: change ? 'none' : metric.kind,
    metricValue: change ? null : metric.value,
    added: change?.added ?? -1,
    removed: change?.removed ?? -1,
    writesFile,
  }
}

/** 通用兜底猜出来的对象长什么样,就按什么类型渲染(路径/URL/命令都有明显字形特征) */
function guessKind(subject: string): ToolSubjectKind {
  if (/^https?:\/\//i.test(subject)) return 'url'
  if (/[\\/]|\.[a-z0-9]{1,8}$/i.test(subject)) return 'path'
  if (/[;&|`$]|\s--\w/.test(subject)) return 'command'
  return 'query'
}

/** 路径末段(消息流行内优先显示相对路径,过长时由渲染层裁;这里提供统一 basename 口径) */
export function toolSubjectBasename(subject: string): string {
  return subject === '' ? '' : fileBasename(subject)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
