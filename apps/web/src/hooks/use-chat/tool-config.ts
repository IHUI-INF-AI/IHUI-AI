// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useChatStore } from '@/stores/chat'
import type { ChatStore } from '@/stores/chat-pane-context'
// 工具结果里的 URL 与粘贴预览共用同一份边界判据(中文紧跟/全角标点必须截断在主机处)
import { detectPastedUrl } from '@/hooks/use-link-preview'
import { createAppControlToolSelector } from '@ihui/shared/utils/app-control-intent'

/** Agent 工具名列表(2026-07-22 立,AI 浏览器/电脑控制):
 *  传入 streamChat → api /ai/chat/stream → ai-service /api/llm/complete/stream
 *  ai-service 收到后从 mcp_server 加载完整 schema,走 tool loop(complete→tool_calls→execute→astream)
 *  2026-07-27 补齐 12 核心 MCP 工具(read_file/search_codebase/file_search 等),共 34 个 */
/**
 * 页面语义快照句柄族(2026-09-25 立,用户授权把该能力开放为对外产品能力)。
 *
 * 与 browser_*(选择器形态)同 category='browser'、同执行端(浏览器扩展 content script),
 * 但定位方式不同:这一族只认 `browser_page_snapshot` 交回的**页内活句柄** `el:<scope8>:<serial36>`,
 * 每轮重新解析 CSS 的那条路在改版页面上会点错位。服务端注册面 =
 * `apps/ai-service/app/services/page_control_bridge.py`,两族动词由
 * `tests/test_page_control_bridge.py` 与共享包契约 `PAGE_ACTIONS` 逐字对账。
 *
 * 为什么只挂在 AGENT_TOOLS(而不是同时塞进 13 个浏览器插件清单):这一族读的是用户此刻正在
 * 浏览的**任意站点**,授权口径因此比"选了某个浏览器插件"更严 —— 需要 ①Agent 工具面被显式
 * 携带 ②该用户在线的扩展端申报了 browserPageActions(服务端闸
 * `control_autonomy.filter_unauthorized_page_tools`,查不到即摘,fail-closed)。
 * 双条件里第 ① 条就是这张清单;第 ② 条在服务端兜,客户端不复制判定。
 */
export const BROWSER_PAGE_CONTROL_TOOLS = [
  'browser_page_snapshot',
  'browser_page_click',
  'browser_page_type',
  'browser_page_select',
  'browser_page_hover',
  'browser_page_press_key',
  'browser_page_pick_at_point',
  // 2026-11-12 契约新增的三枚(CLI 与 ai-service 同日接入);携带清单漏一条 = 模型看不见该能力。
  'browser_page_scroll',
  'browser_page_wait_for',
  'browser_page_drag',
] as const

export const AGENT_TOOLS = [
  // ===== 核心 MCP 工具(2026-07-27 补齐,对齐 AI 工作台 + Codex 工具集)=====
  // 之前只传 browser/computer 工具,LLM 看不到 read_file/search_codebase 等核心工具 schema,
  // 导致用户问"读一下 xxx 文件"时 LLM 无法调用 read_file,只能瞎编。
  // 现在补齐普通用户可用的核心工具(admin only 工具由后端 mcp_server 权限检查兜底)。
  'read_file',
  'search_codebase',
  'file_search',
  'analyze_code',
  'generate_test',
  'search_web',
  'vision_analyze',
  'knowledge_lookup',
  // orchestrate_agents 不进默认 AGENT_TOOLS(2026-08-02)。
  // 只在构建模式(ChatMode build,对齐 Agent/Edit)由 mergeAgentTools 按模式开关追加。
  // 问答(ask)与未传模式的普通路径不带它,避免每条闲聊都进工具循环。
  'summarize_artifacts',
  // 显式交付声明(2026-11-14,遵循统一工程规范):命令/文档转换产物不进 filesChanged,
  // 由模型点名交付;只登记不读盘,普通用户可用。
  'present_files',
  'proactive_suggestion',
  // 交互类提问(2026-12-13 接线):模型需要用户拍板时调用,ai-service 拦截后阻塞等答复,
  // 前端 InlineQuestionCard 浮在输入框上方渲染。此前工具面从未携带它 ⇒ 提问卡只能被
  // 「伪造提问」触发、真实模型永远弹不出来(造好没装车)。它无任何系统副作用,只有阻塞语义。
  'ask_user_question',
  // 12 browser tools
  'browser_screenshot',
  'browser_click_element',
  'browser_type_text',
  'browser_scroll',
  'browser_navigate',
  'browser_extract_dom',
  'browser_wait_for_element',
  'browser_get_attribute',
  'browser_hover',
  'browser_select_option',
  'browser_switch_tab',
  'browser_close_tab',
  // 2 browser observability tools(2026-11-08 立,后端 Browser Hub + CDP 执行;
  // 与上面 12 个 extension 动作面不同,这两枚是读取面,故只进 AGENT_TOOLS,
  // 不进 PLUGIN_ID_TO_TOOLS 的浏览器插件清单 —— 扩展端没有这两个能力)。
  'browser_console_messages',
  'browser_network_requests',
  // 语言服务诊断(2026-11-08):复用 api/v1/lsp 判据,编辑后自检用。
  'get_diagnostics',
  // 7 page-handle tools(2026-09-25 立,浏览器扩展执行的页面语义快照句柄族;与上面 12 个
  // browser_* 同 category、同执行端,但只认快照交回的活句柄而非 CSS 选择器。清单单一来源 =
  // BROWSER_PAGE_CONTROL_TOOLS,这里展开它而不是再抄一遍:两处名单必然漂移,漂移的结果是
  // 服务端注册了而客户端不带 ⇒ 模型永远看不见(静默),没有报错会提醒。)
  ...BROWSER_PAGE_CONTROL_TOOLS,
  // 10 computer tools
  'computer_screenshot_screen',
  'computer_mouse_move',
  'computer_mouse_click',
  'computer_keyboard_type',
  'computer_mouse_scroll',
  'computer_keyboard_press',
  'computer_keyboard_hotkey',
  'computer_active_window',
  'computer_clipboard_get',
  'computer_clipboard_set',
  // 7 web UI tools(2026-09-20 立,AI 全量操控本站页面,web 前端桥接执行)
  'web_ui_describe',
  'web_ui_navigate',
  'web_ui_click',
  'web_ui_fill',
  'web_ui_submit',
  'web_ui_read',
  'web_ui_invoke',
  // API 桥接入口两件(2026-09-20 立):后端端点工具数百,schema 不进上下文,
  // 由这两个名字恒定的工具"先搜后调"抵达任意端点
  'api_endpoints_search',
  'api_endpoint_call',
] as const

/**
 * 插件市场 pluginId → ai-service MCP 工具名映射(2026-07-22 立)。
 *
 * 用户在插件市场点击"+"添加到对话后,selectedTools 存 pluginId。
 * sendMessage 时通过 mergeAgentTools() 把对应 MCP 工具名合并到 agentTools,
 * 传给后端 ai-service /api/llm/complete/stream。
 *
 * 仅 realIntegrated=true 的插件有真实 MCP 工具映射;'model' 接入类和
 * 仅 prompt 意图类无映射,不参与 mergeAgentTools(避免污染 AGENT_TOOLS)。
 */
export const PLUGIN_ID_TO_TOOLS: Record<string, readonly string[]> = {
  // /start 八卡直接把能力工具名写进 selectedTools：这里做名字自映射，
  // 否则 mergeAgentTools 只认插件 id，会让卡片点了却把工具静默丢掉。
  prepare_publish_draft: ['prepare_publish_draft'],
  create_publish_draft: ['create_publish_draft'],
  get_publish_stats: ['get_publish_stats'],
  list_publish_accounts: ['list_publish_accounts'],
  search_knowledge: ['search_knowledge'],
  image_generation: ['image_generation'],
  video_generation: ['video_generation'],
  ai_tutor: ['ai_tutor'],
  parse_document: ['parse_document'],
  // 12 browser tools(所有浏览器类插件共用同一组 browser_* 工具)
  'playwright-mcp': [
    'browser_screenshot',
    'browser_click_element',
    'browser_type_text',
    'browser_scroll',
    'browser_navigate',
    'browser_extract_dom',
    'browser_wait_for_element',
    'browser_get_attribute',
    'browser_hover',
    'browser_select_option',
    'browser_switch_tab',
    'browser_close_tab',
  ],
  puppeteer: [
    'browser_screenshot',
    'browser_click_element',
    'browser_type_text',
    'browser_scroll',
    'browser_navigate',
    'browser_extract_dom',
    'browser_wait_for_element',
    'browser_get_attribute',
    'browser_hover',
    'browser_select_option',
    'browser_switch_tab',
    'browser_close_tab',
  ],
  'browser-use': [
    'browser_screenshot',
    'browser_click_element',
    'browser_type_text',
    'browser_scroll',
    'browser_navigate',
    'browser_extract_dom',
    'browser_wait_for_element',
    'browser_get_attribute',
    'browser_hover',
    'browser_select_option',
    'browser_switch_tab',
    'browser_close_tab',
  ],
  stagehand: [
    'browser_screenshot',
    'browser_click_element',
    'browser_type_text',
    'browser_scroll',
    'browser_navigate',
    'browser_extract_dom',
    'browser_wait_for_element',
    'browser_get_attribute',
    'browser_hover',
    'browser_select_option',
    'browser_switch_tab',
    'browser_close_tab',
  ],
  skyvern: [
    'browser_screenshot',
    'browser_click_element',
    'browser_type_text',
    'browser_scroll',
    'browser_navigate',
    'browser_extract_dom',
    'browser_wait_for_element',
    'browser_get_attribute',
    'browser_hover',
    'browser_select_option',
    'browser_switch_tab',
    'browser_close_tab',
  ],
  selenium: [
    'browser_screenshot',
    'browser_click_element',
    'browser_type_text',
    'browser_scroll',
    'browser_navigate',
    'browser_extract_dom',
    'browser_wait_for_element',
    'browser_get_attribute',
    'browser_hover',
    'browser_select_option',
    'browser_switch_tab',
    'browser_close_tab',
  ],
  playwright: [
    'browser_screenshot',
    'browser_click_element',
    'browser_type_text',
    'browser_scroll',
    'browser_navigate',
    'browser_extract_dom',
    'browser_wait_for_element',
    'browser_get_attribute',
    'browser_hover',
    'browser_select_option',
    'browser_switch_tab',
    'browser_close_tab',
  ],
  multion: [
    'browser_screenshot',
    'browser_click_element',
    'browser_type_text',
    'browser_scroll',
    'browser_navigate',
    'browser_extract_dom',
    'browser_wait_for_element',
    'browser_get_attribute',
    'browser_hover',
    'browser_select_option',
    'browser_switch_tab',
    'browser_close_tab',
  ],
  axiom: [
    'browser_screenshot',
    'browser_click_element',
    'browser_type_text',
    'browser_scroll',
    'browser_navigate',
    'browser_extract_dom',
    'browser_wait_for_element',
    'browser_get_attribute',
    'browser_hover',
    'browser_select_option',
    'browser_switch_tab',
    'browser_close_tab',
  ],
  brightdata: [
    'browser_screenshot',
    'browser_click_element',
    'browser_type_text',
    'browser_scroll',
    'browser_navigate',
    'browser_extract_dom',
    'browser_wait_for_element',
    'browser_get_attribute',
    'browser_hover',
    'browser_select_option',
    'browser_switch_tab',
    'browser_close_tab',
  ],
  browserbase: [
    'browser_screenshot',
    'browser_click_element',
    'browser_type_text',
    'browser_scroll',
    'browser_navigate',
    'browser_extract_dom',
    'browser_wait_for_element',
    'browser_get_attribute',
    'browser_hover',
    'browser_select_option',
    'browser_switch_tab',
    'browser_close_tab',
  ],
  browserless: [
    'browser_screenshot',
    'browser_click_element',
    'browser_type_text',
    'browser_scroll',
    'browser_navigate',
    'browser_extract_dom',
    'browser_wait_for_element',
    'browser_get_attribute',
    'browser_hover',
    'browser_select_option',
    'browser_switch_tab',
    'browser_close_tab',
  ],
  // 10 computer tools(所有电脑控制类插件共用同一组 computer_* 工具)
  'anthropic-computer-use': [
    'computer_screenshot_screen',
    'computer_mouse_move',
    'computer_mouse_click',
    'computer_keyboard_type',
    'computer_mouse_scroll',
    'computer_keyboard_press',
    'computer_keyboard_hotkey',
    'computer_active_window',
    'computer_clipboard_get',
    'computer_clipboard_set',
  ],
  'open-interpreter': [
    'computer_screenshot_screen',
    'computer_mouse_move',
    'computer_mouse_click',
    'computer_keyboard_type',
    'computer_mouse_scroll',
    'computer_keyboard_press',
    'computer_keyboard_hotkey',
    'computer_active_window',
    'computer_clipboard_get',
    'computer_clipboard_set',
  ],
  'auto-gpt': [
    'computer_screenshot_screen',
    'computer_mouse_move',
    'computer_mouse_click',
    'computer_keyboard_type',
    'computer_mouse_scroll',
    'computer_keyboard_press',
    'computer_keyboard_hotkey',
    'computer_active_window',
    'computer_clipboard_get',
    'computer_clipboard_set',
  ],
  babyagi: [
    'computer_screenshot_screen',
    'computer_mouse_move',
    'computer_mouse_click',
    'computer_keyboard_type',
    'computer_mouse_scroll',
    'computer_keyboard_press',
    'computer_keyboard_hotkey',
    'computer_active_window',
    'computer_clipboard_get',
    'computer_clipboard_set',
  ],
  'self-operating-computer': [
    'computer_screenshot_screen',
    'computer_mouse_move',
    'computer_mouse_click',
    'computer_keyboard_type',
    'computer_mouse_scroll',
    'computer_keyboard_press',
    'computer_keyboard_hotkey',
    'computer_active_window',
    'computer_clipboard_get',
    'computer_clipboard_set',
  ],
  'claude-desktop': [
    'computer_screenshot_screen',
    'computer_mouse_move',
    'computer_mouse_click',
    'computer_keyboard_type',
    'computer_mouse_scroll',
    'computer_keyboard_press',
    'computer_keyboard_hotkey',
    'computer_active_window',
    'computer_clipboard_get',
    'computer_clipboard_set',
  ],
  // 其他真集成插件:filesystem / postgres / search / code-exec / github / langgraph
  'filesystem-mcp': ['read_file', 'write_file'],
  'postgres-mcp': ['db_query'],
  duckduckgo: ['search_web'],
  'code-interpreter-mcp': ['run_command'],
  e2b: ['run_command'],
  'github-mcp': ['run_command'],
  langgraph: ['run_command'],
  // 连接器能力(2026-11-25 立,同日扩写):虚拟 pluginId,挂载后把连接器读 + 写四枚
  // MCP 工具并入 agentTools。只读 connector_call_read 免审批;写 connector_call_write
  // 在后端 llm.py/agent_loop_v2 判 high,执行前必弹审批帧,用户批准才真正执行。
  // 后端 handler 只对当前用户已授权连接器放行,身份服务端注入、confirm 恒 True。
  // 新增工具须同步后端注册面与其高危映射,勿只改一侧造成"模型看得见但调不动"。
  'connectors-readonly': [
    'connector_capabilities',
    'connector_call_read',
    'connector_write_capabilities',
    'connector_call_write',
  ],
} as const

/**
 * 合并默认 AGENT_TOOLS + 用户已选插件对应的 MCP 工具(2026-07-22 立)。
 *
 * 调用时机:sendMessage / sendAnswer 构造 streamChat 参数前。
 * 去重保证工具名唯一,ai-service 收到后从 mcp_server 加载完整 schema。
 *
 * 阶段 2(2026-08-02 立):恢复 fs 类工具(read_file/search_codebase/file_edit 等)。
 * 阶段 1 在 web 非 Tauri 环境下移除这些工具(因 ai-service 在远程服务器无法访问本地文件);
 * 阶段 2 实现"前端工具执行代理"后,LLM 调用 fs 工具时 ai-service 通过 SSE tool-delegate
 * 事件委托前端用 FileSystemDirectoryHandle 执行,通过 POST API 回传结果,恢复 tool loop。
 *
 * 2026-08-29 修复(前端"一次性全显"根因):此前无条件返回 34 个 AGENT_TOOLS,
 * 导致普通问答请求也携带 agentTools → 后端命中 `if req.agent_tools:` 走 tool loop 分支,
 * 第一轮用非流式 complete() 等完整回复,LLM 无工具调用时把整个 content 一次性 yield,
 * 前端收到单个超大 chunk,内容"一下全出"。
 * 现在仅当用户显式启用插件工具(selectedTools 非空)才返回工具列表;普通问答返回空数组,
 * 调用方不携带 agentTools 字段 → 后端直接走流式 astream()(逐 token)输出,恢复打字机效果。
 * 带工具场景仍携带 AGENT_TOOLS + 插件工具,后端 tool loop 已兜底流式,不影响打字机。
 */
/** 构建模式才放进模型工具表的编排工具。不进 AGENT_TOOLS 常量,避免问答路径连带带上。 */
const ORCHESTRATE_AGENTS_TOOL = 'orchestrate_agents'

/**
 * 现有对话模式开关(stores/mode.ts 的 ChatMode)里,只有 build 是 Agent/Edit 执行档。
 * ask 是问答;plan/review 只读;spec 是规格文档。未传模式视为普通路径,不派工。
 */
function dispatchToolForMode(mode: string | null | undefined): readonly string[] {
  return mode === 'build' ? [ORCHESTRATE_AGENTS_TOOL] : []
}

export function mergeAgentTools(
  // 票60 步序四:工具选择面(selectedTools/webSearchEnabled)按调用方传入的 store
  // 实例读取(默认单例,零回归)—— 发送链路此前读根单例:窗格输入框(MessageInput
  // 已窗格寻址)写入的是窗格实例,组装请求时读根单例 ⇒ 窗格里选的工具静默不生效。
  chatStore: ChatStore = useChatStore,
  // 第二参是现有 ChatMode,不是新模式。缺省保持「不带 orchestrate_agents」。
  mode?: string | null,
): string[] {
  const { selectedTools: selected, webSearchEnabled } = chatStore.getState()
  const dispatch = dispatchToolForMode(mode)
  // 2026-08-29:未显式启用任何插件工具(普通问答)时不携带工具,返回空数组
  // D22(2026-09-19 立):网页搜索开关打开时,普通问答也携带 web_search 最小工具集
  // (仅 web_search 单工具,不携带全套 AGENT_TOOLS,保住打字机流式效果)
  // 构建模式即使没选插件,也只追加 orchestrate_agents,让多步任务能派到既有 worker。
  if (selected.length === 0 && !webSearchEnabled) return [...dispatch]
  if (selected.length === 0) return [...new Set(['search_web', ...dispatch])]
  const extra = selected.flatMap((id) => PLUGIN_ID_TO_TOOLS[id] ?? [])
  return [...new Set([...AGENT_TOOLS, ...extra, ...dispatch])]
}

/**
 * 按消息内容检测教育管理意图,返回需要条件携带的 edu 工具名(2026-09-19 立)。
 *
 * 与 ai-service 侧 conversation._EDU_INTENT_PATTERNS 预路由同源(双保险):
 * 前端在用户消息含教育业务关键词(催费/欠费/学费/缴费/退费/账单等)时,
 * 把对应 edu_* 工具名合并进 agentTools;普通问答返回空数组不携带,
 * 保住"无工具 → 打字机逐 token"的流式效果(2026-08-29 先例)。
 *
 * 策略:读操作关键词即触发;写操作要求出现明确动作词(登记/催费/批准等),
 * 且顺带携带关联读工具(如催费前常需先查欠费名单拿 enrollmentId)。
 * LLM 侧另有 _EDU_RENDER_PROMPT 强制写操作二次确认,api 侧 RBAC 兜底权限。
 */
/**
 * 操控本站所需的工具族(2026-09-21 立)。
 *
 * 为什么需要这个函数而不是直接把 AGENT_TOOLS 全发:mergeAgentTools() 在"未选插件且未开
 * 网页搜索"时刻意返回 [] (2026-08-29 修"回复一次性全显"),而 llm.py 的 tool loop 入口是
 * `if req.agent_tools` —— 于是普通对话里 web_ui_* / api_* 全都进不了模型视野,
 * 端侧桥接写得再对也是死代码。这里按"用户在要求操作本站"做强信号预筛,
 * 与同文件 eduToolsFor 完全同一范式:命中才带,普通问答仍返回 [] 保住打字机流式。
 * (与 ai-service conversation._app_control_intent_tools 同思路,客户端这份负责主链 llm.py。)
 */
export const WEB_UI_CONTROL_TOOLS = [
  'web_ui_describe',
  'web_ui_read',
  'web_ui_navigate',
  'web_ui_click',
  'web_ui_fill',
  'web_ui_submit',
  'web_ui_invoke',
] as const

export const API_CONTROL_TOOLS = ['api_endpoints_search', 'api_endpoint_call'] as const

/**
 * 操控本站意图 → 本端工具名(2026-09-21)。
 *
 * 判断逻辑与关键词表在 @ihui/shared/utils/app-control-intent:web/desktop/RN/小程序要在同一处
 * 闸门上做同一个判断,各端复制必然漂移。本端只注入"命中后带哪些名字"。
 */
export const uiControlToolsFor = createAppControlToolSelector({
  ui: WEB_UI_CONTROL_TOOLS,
  api: API_CONTROL_TOOLS,
})

/**
 * 文件工具族 → 文件/代码意图条件携带(2026-09-21,用户实测"请调用 read_file 读取 xxx"
 * 模型只能干答):普通对话不携带 agentTools 时,后端 llm.py 根本不进 tool loop,
 * 模型永远没有 read_file 可调,任务进度状态条也永远无步骤可显示。
 * 只读族宽松召回(读/看/分析/搜 文件·代码·路径);写族仅明确修改动词才携带。
 */
/**
 * 文件族工具的意图策略已搬到单一源 @ihui/shared/chat/file-tool-intent(2026-09-27)。
 * 搬的理由不是整洁,是安全面:这张表决定哪些话术会让模型拿到 write_file/edit_file,
 * 而第二份真相迟早漂成一端能写、另一端不能写。此处保留 re-export 是为了不打断既有 import 面
 * (web 内多处从本文件取 fileToolsFor),行为逐字不变。
 * 只 re-export 函数、不 re-export 两张名单:共享层的名单名与 @ihui/shared/chat 里那张
 * 「文件变更识别白名单」FILE_WRITE_TOOLS 同词不同义,并列出口会让调用侧拿数组去 `.has()`。
 */
export { fileToolsFor } from '@ihui/shared/chat/file-tool-intent'
// 媒体族同款:意图判据单一源在共享层(视频是计费工具,多端必须同一把尺子)
export { videoToolsFor } from '@ihui/shared/chat/media-tool-intent'
// 运营内容族同款(G-17,2026-11-28):公告/轮播意图判据单一源在共享层;
// 仅 web 消费 —— 该族执行前提是端侧有委托执行面(见 ops-content-intent.ts 头注)。
export { opsContentToolsFor } from '@ihui/shared/chat/ops-content-intent'

/**
 * 文档修订意图 → 主 AI 主动修订所需的 UI 桥工具(2026-11-28 立)。
 *
 * 普通对话不携带 agentTools(2026-08-29 打字机修复),于是"帮我按合规要求改一下这份合同"
 * 这类话术里,模型根本看不见 web_ui_invoke,只能回一段干巴巴的文字,无法主动打开修订面板。
 * 与 edu/finance/hr 同一范式:命中"文档名词 + 修订动词"才条件携带这两枚,普通问答仍返回 []。
 *
 * 修订动作本身由 `document.revise` 命令执行(端侧按附件文件名取回 File,见
 * ui-action-registry / chat-attachment-registry),不在这里复制第二套执行逻辑。
 */
const DOC_REVISE_NOUN_RE =
  /合同|协议|文档|文书|条款|报告|方案|简历|通知|说明|论文|文案|稿件|材料|章程|细则|标书|docx|\.doc\b|\.pdf|document|contract|agreement|proposal|report/i
const DOC_REVISE_VERB_RE =
  /修订|修改|改写|润色|校对|纠错|重写|改一版|帮我改|调整.*(措辞|表述|条款|语气)|优化.*(措辞|表述|语气)|revis|polish|rewrite|proofread|edit this document/i

export const DOC_REVISE_TOOLS = ['web_ui_describe', 'web_ui_invoke'] as const

export function docReviseToolsFor(content: string): string[] {
  if (!content) return []
  if (!DOC_REVISE_NOUN_RE.test(content)) return []
  if (!DOC_REVISE_VERB_RE.test(content)) return []
  return [...DOC_REVISE_TOOLS]
}

/**
 * 无限画布意图 → 携带 canvas_ops 全权限画布工具。
 * 普通页面只在消息明确提到画布时带入;画布内嵌 AI 对话节点通过 extraTools 强制携带,
 * 保证用户只说“放一张图片、把节点连起来”时模型也能直接操作当前画布。
 */
const CANVAS_INTENT_RE =
  /画布|无限画布|canvas|添加节点|加个节点|放一?张|放个.*(图片|视频|节点)|连起来|连线|自动排版|生成.{0,6}(图片|视频).{0,6}(画布|节点)/i

export function canvasToolsFor(content: string): string[] {
  if (!content) return []
  return CANVAS_INTENT_RE.test(content) ? ['canvas_ops'] : []
}

export function eduToolsFor(content: string): string[] {
  if (!content) return []
  const text = content.toLowerCase()
  const has = (...kws: string[]) => kws.some((kw) => text.includes(kw))
  const out = new Set<string>()
  // ---- 读操作 ----
  if (has('学员', '学生名单', '学生列表', '花名册', '在读学生', 'students'))
    out.add('edu_list_students')
  if (has('欠费', '欠款', '未缴费', '欠缴', '催缴名单', 'arrears')) out.add('edu_list_arrears')
  if (has('催费记录', '催缴记录', '提醒记录', '催费历史')) out.add('edu_list_fee_reminders')
  if (has('缴费记录', '收款记录', '支付记录', 'payment record')) out.add('edu_list_payment_records')
  if (has('缴费汇总', '收款汇总', '缴费统计', '学费统计', '收入统计', '营收'))
    out.add('edu_payment_summary')
  if (has('学费', '收费标准', 'tuition')) out.add('edu_list_tuition_fees')
  if (has('我的账单', '我的缴费', 'my bills')) out.add('edu_my_bills')
  // ---- 退费类:读记录 + 写动词区分 ----
  if (has('退费', '退款', 'refund')) {
    out.add('edu_list_refunds')
    out.add('edu_create_refund')
  }
  if (has('批准退费', '同意退费', '通过退费', '审批退费')) out.add('edu_approve_refund')
  if (has('驳回退费', '拒绝退费', '否决退费')) out.add('edu_reject_refund')
  // ---- 催费类:写动词触发,顺带带欠费名单(查 enrollmentId 用)----
  if (has('催费', '催缴', '提醒缴费', '发提醒')) {
    out.add('edu_send_fee_reminder')
    out.add('edu_list_arrears')
  }
  if (has('批量催费', '批量催缴', '一键催费', '全部催费', '批量提醒'))
    out.add('edu_send_fee_reminder_batch')
  // ---- 缴费登记 ----
  if (has('登记缴费', '缴费登记', '登记收款', '录入缴费', '记一笔缴费'))
    out.add('edu_create_payment_record')
  // ---- 作业/试卷拍照批改(复用 ai_tutor.grade → /api/ai-marking/grade) ----
  // 仅在「有图片 + 明确批改意图」时携带，普通问答/普通助教仍走已有链路；
  // 图片链接在消息正文里以 ![name](url) 形式存在，由模型原样传给 ai_tutor.images。
  const hasImage =
    /!\[[^\]]*\]\([^)]+\)/.test(content) || /\/uploads\/[A-Za-z0-9._-]+/.test(content)
  if (
    hasImage &&
    has(
      '批改',
      '改作业',
      '判作业',
      '批作业',
      '检查作业',
      '作业检查',
      '判分',
      '评分',
      '打分',
      '对错',
      '错了没',
      '错在哪',
      '错哪了',
      '得多少分',
      '多少分',
    )
  )
    out.add('ai_tutor')
  return [...out]
}

/**
 * 财务部(RP-46/RP-47)条件携带:与 eduToolsFor 同一范式(命中才带,普通问答仍返回 [] 保住
 * "无工具 → 打字机逐 token"的流式效果,2026-08-29 先例)。词面与 ai-service 侧
 * conversation._FINANCE_INTENT_PATTERNS + expert_route 财务包 terms 双保险同源。
 * 平台动词(电子税务局/社保/医保/底账/回单)命中时把内置浏览器执行面(browser_*)一并带上
 * —— ai_* 的 phase=automation 只产计划,执行腿就是这组 browser_* 工具(经 tool-delegate
 * 落到用户已连接的浏览器/WorkPanel 端;缺这组 = 计划无人执行 = 造好没装车同型)。
 */
export const FINANCE_BOOKKEEPING_TOOLS = ['ai_bookkeeping'] as const
export const FINANCE_TAX_TOOLS = ['ai_tax_filing'] as const
export const FINANCE_DATA_TOOLS = ['parse_document', 'document_tables'] as const
export const FINANCE_BROWSER_SURFACE_TOOLS = [
  'browser_screenshot',
  'browser_navigate',
  'browser_click_element',
  'browser_type_text',
  'browser_extract_dom',
  'browser_wait_for_element',
  'browser_scroll',
] as const

export function financeToolsFor(content: string): string[] {
  if (!content) return []
  const text = content.toLowerCase()
  const has = (...kws: string[]) => kws.some((kw) => text.includes(kw))
  const out = new Set<string>()
  if (
    has(
      '一键代账',
      '代账',
      '做账',
      '记账',
      '凭证',
      '结账',
      '试算平衡',
      '科目余额表',
      '账簿',
      '登账',
    )
  )
    out.add('ai_bookkeeping')
  if (
    has(
      '报税',
      '纳税申报',
      '申报纳税',
      '申报表',
      '计税',
      '缴税',
      '欠税',
      '税费计算',
      '电子税务局',
      '税务局',
      '个税申报',
      '增值税申报',
      '所得税申报',
    )
  )
    out.add('ai_tax_filing')
  // 社保/医保/公积金单位业务:报税与代账两侧都可能落(计划器按 targets 分流),都给
  if (has('社保', '医保', '公积金', '增减员')) {
    out.add('ai_tax_filing')
    out.add('ai_bookkeeping')
  }
  if (out.size === 0) return []
  // 平台取数/网报动词命中 ⇒ 内置浏览器执行面随计划进对话(RP-47 自动化腿)
  if (
    has(
      '电子税务局',
      '税务局',
      '发票底账',
      '底账',
      '勾选认证',
      '勾选',
      '银行回单',
      '银行流水',
      '回单',
      '网上申报',
      '报税',
      '社保',
      '医保',
      '增减员',
      '自动化',
    )
  ) {
    for (const t of FINANCE_BROWSER_SURFACE_TOOLS) out.add(t)
  }
  // 数据腿:平台导出物与上传票据要解析,凡进入财务意图即随带
  for (const t of FINANCE_DATA_TOOLS) out.add(t)
  return [...out]
}

/**
 * 人事部条件携带(2026-11-21 立)。
 *
 * 病灶: web 发送链当年只给财务(ai_bookkeeping/ai_tax_filing)、教育、文件、视频这四族
 * 条件携带,人事六枚 hr_* 一枚都没进 agentTools —— 用户在 AI 输入框里说"帮我算工资",
 * 模型视野里根本没有 hr_payroll_calc(真机实测模型的答复是"我没有找到这个人事工具"),
 * 与"在 AI 输入框里一键记账/算薪"的验收口径直接冲突(= 造好没装车)。
 *
 * 与 financeToolsFor 同一范式:
 * - 命中才带,普通问答返回 [] 保住打字机流式;
 * - 带工具只表示"模型可见",权限仍由 apps/api 逐请求判(hr:payroll:manage / requireSelf),
 *   越权调用会 403,不会因为前端带了名字就放宽;
 * - 人名对账:工具名必须与 ai-service 的 hr_tools._TOOLS + mcp_server 注册名逐字相等,
 *   拼错即静默失效,由 __tests__/hr-tools-intent.test.ts 钉住。
 */
export const HR_SELF_TOOLS = [
  'hr_my_payroll',
  'hr_my_payroll_periods',
  'hr_my_attendance',
  'hr_my_leaves',
] as const
export const HR_MANAGE_TOOLS = ['hr_payroll_calc', 'hr_insurance_readiness'] as const
export const HR_TOOLS = [...HR_SELF_TOOLS, ...HR_MANAGE_TOOLS] as const

/** 工资/薪资 + 结算动词 ⇒ 管理面(算薪、体检)同带,让模型自己选先体检还是直接算 */
const HR_PAYROLL_WORDS = ['工资', '薪资', '薪酬'] as const
const HR_ACT_WORDS = ['算', '结算', '核算', '计算', '发放', '补发'] as const
/** 续做说法(2026-11-21 补):"再跑一次 11 月工资""试试工具"这类句子里没有"算"字,
 *  此前被判据漏掉 ⇒ 模型看不见工具,只会答"我目前没有算薪工具"(真机实测)。 */
const HR_REPEAT_WORDS = [
  '再',
  '又',
  '继续',
  '还是',
  '试试',
  '试一下',
  '跑一次',
  '重跑',
  '重算',
] as const
const HR_SELF_ONLY_WORDS = [
  '工资条',
  '我的考勤',
  '打卡记录',
  '我的请假',
  '请假余额',
  '年假余额',
] as const
const HR_MANAGE_ONLY_WORDS = [
  '算薪',
  '工资表',
  '应发',
  '实发',
  '社保基数',
  '社保费率',
  '社保配置',
  '公积金基数',
  '公积金配置',
  '薪资方案',
  '薪资配置',
  'hr_payroll_calc',
  'hr_insurance_readiness',
] as const

export function hrToolsFor(content: string): string[] {
  if (!content) return []
  const text = content.toLowerCase()
  const has = (...kws: readonly string[]) => kws.some((kw) => text.includes(kw))
  const out = new Set<string>()
  const payroll = has(...HR_PAYROLL_WORDS)
  const selfie = has('我的', '本人', '个人')
  if ((payroll && selfie) || has(...HR_SELF_ONLY_WORDS)) {
    for (const t of HR_SELF_TOOLS) out.add(t)
  }
  // 2026-11-21 修:动作词之外再认续做说法。此前只认"算/结算/核算…",于是
  // "再跑一次 11 月工资"这类延续句漏带 hr 工具,模型看不见工具时不会说自己缺工具,
  // 只会回"我目前没有算薪工具"(真机实测),用户会误判成能力不存在。
  // 失效方向必须是"多带一个工具",不是"少带一次";纯知识问句(无动作/续做词)仍不带。
  if (
    has(...HR_MANAGE_ONLY_WORDS) ||
    (payroll && (has(...HR_ACT_WORDS) || has(...HR_REPEAT_WORDS)))
  ) {
    for (const t of HR_SELF_TOOLS) out.add(t)
    for (const t of HR_MANAGE_TOOLS) out.add(t)
  }
  return [...out]
}

/** 浏览器类工具:命中即自动在右侧 WorkPanel 打开 URL(2026-07-22 立,P2 联动) */
export const BROWSER_TOOL_NAMES = new Set([
  'browser_navigate',
  'browser_click',
  'browser_extract',
  'browser_screenshot',
  'web_search',
  'search_web',
  'fetch-url',
  'fetch_url',
  'web_fetch',
])

/** 从 tool args/result 提取 URL(与 tool-call-card.tsx extractUrl 逻辑一致) */
export function extractToolUrl(args?: Record<string, unknown>, result?: unknown): string | null {
  if (args) {
    const fromArgs =
      (args.url as string) ||
      (args.href as string) ||
      (args.link as string) ||
      (args.target as string)
    if (typeof fromArgs === 'string' && /^https?:\/\//i.test(fromArgs)) return fromArgs
  }
  if (typeof result === 'string') {
    // 与链接预览同一判据:工具结果常是"标题+URL+中文正文"连写,正则式提前截断会吞正文
    return detectPastedUrl(result)
  } else if (result && typeof result === 'object') {
    const obj = result as Record<string, unknown>
    const fromResult = (obj.url as string) || (obj.href as string) || (obj.link as string)
    if (typeof fromResult === 'string' && /^https?:\/\//i.test(fromResult)) return fromResult
  }
  if (Array.isArray(result)) {
    const first = result.find((r) => {
      if (typeof r === 'object' && r !== null) {
        const u = (r as Record<string, unknown>).url
        return typeof u === 'string' && /^https?:\/\//i.test(u)
      }
      return false
    })
    if (first) return (first as Record<string, unknown>).url as string
  }
  return null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
