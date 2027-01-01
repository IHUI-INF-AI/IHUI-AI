// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { MasterAcceptance, MasterUndoChange } from '@ihui/shared/master/chat'
import { formatMonthDayTime } from '@/lib/format'

export type { MasterAcceptance, MasterUndoChange }

/**
 * 总管对话面板的类型与时间格式（2026-12-10 O76 第三十七刀），从 MasterChatPanel 原样抽出。
 *
 * 这些形状是「后端 JSON ↔ 共用消息组件」之间的翻译表：字段名一个都不许改，
 * 改了等于把后端契约悄悄改名。props 也放这里，让面板本体只剩状态与装配。
 */

export interface MasterToolCallRecord {
  tool?: string
  arguments?: Record<string, unknown>
  result?: unknown
  ok?: boolean
  duration_ms?: number
}

/** 本轮对话结束时后端回传的「长期记忆沉淀结果」（2026-12-16）。 */
export interface MasterMemoryDistilled {
  added?: number
  merged?: number
  skipped?: number
  total?: number
  /** 本轮真新增条目的 memory_id，前端「撤销」按它逐条删。 */
  added_ids?: string[]
}

export interface MasterReply {
  final_response?: string
  session_id?: string
  display_name?: string
  model?: string
  /** 这一轮实际生效的档位（auto/fast/strong，服务端 2026-12-14 起回显）。 */
  model_tier?: string
  tool_calls?: MasterToolCallRecord[]
  trace?: unknown[]
  /** 仅在「本轮确实沉淀了长期记忆」时出现；没沉淀就没有这个字段。 */
  memory_distilled?: MasterMemoryDistilled
}

export interface MasterHistoryMessage {
  role?: string
  content?: string
  created_at?: string | null
  tool_calls?: MasterToolCallRecord[]
  /** 异步派发写回的结构化对账（2026-12-30）；旧消息没有这个字段。 */
  acceptance?: MasterAcceptance | null
}

/** GET /chat/sessions 的一行(2026-12-04)。 */
export interface MasterSessionSummary {
  session_id: string
  title: string
  last_message: string
  /** 会话内全部 user/assistant 正文的拼接(截断 2000 字),供历史下拉做正文搜索。 */
  search_text?: string
  updated_at: string | null
}

/**
 * 会话时间显示(月-日 时:分)。
 * 用 Intl 而不是手拼 —— 手拼要自己处理补零与 12/24 小时制,是全仓反复踩过的坑。
 */
export const formatSessionTime = formatMonthDayTime

export interface MasterHistoryReply {
  code?: number
  message?: string
  data?: { session_id?: string; messages?: MasterHistoryMessage[] }
}

/**
 * 总管对话所看到的「这一页」（2026-12-16）。
 *
 * 悬浮窗与停靠面板共用同一份形状：页面名、路径、标题、可见提示。
 * 原先形状散在 props 与 buildMasterChatBody 两处，抽出来后新增宿主
 * 不必再各写一遍。
 */
export interface MasterChatPageContext {
  pageName: string
  pathname: string
  heading?: string | null
  alert?: string | null
}

export interface MasterChatPanelProps {
  masterName?: string
  /** 当前总管对话 sessionId(面板重开时继续同一会话;由 ai-panel store 提供) */
  initialSessionId?: string
  /** 会话创建/续接时把 sessionId 交给外层,供总管对话续接；运行列表按 owner 收口，不再按会话裁剪 */
  onSessionIdChange?: (sessionId: string | null) => void
  /** 挂载后把光标交给输入框（桌面悬浮窗唤起即说，2026-12-05）。默认关，其他宿主行为不变。 */
  focusOnMount?: boolean
  /**
   * 主窗口当前所在页（2026-12-05 立，桌面悬浮窗专用）。
   *
   * 悬浮窗是独立 BrowserWindow，读不到主窗口的路由；由 `master-page-bridge`
   * 跨窗口广播过来。传了就把这段拼在用户话前面一起上送，让总管开口就知道
   * 用户在哪儿、这一页写着什么 —— 否则它只能反问"你现在在哪个页面"。
   * `heading` / `alert` 是主窗口采好的页面标题与可见提示（可能是 null：
   * DOM 还没就绪时采集不到，这时只报页名，不编内容）。
   * 不传则完全不影响请求体（浏览器里的总管面板、其他宿主行为不变）。
   */
  pageContext?: MasterChatPageContext | null
  /**
   * 输入框上方是否再画一枚页面上下文胶囊（2026-12-16）。
   *
   * 停靠面板没有别处显示当前页，默认画；桌面悬浮窗头部已经有一条
   * 「在某某页」，再画一遍就是同一件事说两遍，那里显式关掉。
   */
  showPageContextCapsule?: boolean
  /**
   * /master 首屏精简欢迎（2027-01-01 Y1-Q1-02）：隐藏今日总账与重复示例，
   * 只留欢迎语和可折叠能力地图；其他宿主（浮窗、手机页、其他路由）保持默认完整欢迎。
   */
  minimalWelcome?: boolean
  /**
   * 桌面悬浮窗 2.0（2027-01-01 Y1-Q4-02）：回答结束后在输入框上方显示「最近结果」卡
   * 与三枚一键追问。只在 420×640 悬浮窗开启，其他宿主保持原样。
   */
  floatAssist?: boolean
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
