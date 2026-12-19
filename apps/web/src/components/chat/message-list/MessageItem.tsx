// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import dynamic from 'next/dynamic'
import {
  Share2,
  Pencil,
  Trash2,
  MessageCircle,
  Download,
  Code,
  Megaphone,
  RotateCcw,
  Volume2,
  Square,
  Ban,
  Pin,
  PinOff,
  Bookmark,
  BookmarkCheck,
  MessagesSquare,
  Link2,
} from 'lucide-react'
import { type MessageMoreMenuItem } from './message-more-menu'
import { useTranslations } from 'next-intl'
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle } from '@ihui/ui-react'
import type { ChatMessage } from '@/stores/chat'
import type { InlineDiffInfo } from '@/components/ai/types'
import { resolveRegistryInspectTarget } from '@/components/ai/tool-call-card'
import { MasterAgentLinks } from './master-agent-links'
import { type FileMention } from '@/components/ai/markdown-stream'
import { useAppearanceStore } from '@/stores/appearance-settings'
import { extractRefs } from './file-chips'
import { resolveFileMention } from '@/lib/file-mention'
import { openWorkspaceFileInIde } from '@/lib/workspace-file-open'
// D04(2026-10-24 接线):模型输出里的白名单动作锚点(<action>/<detail>/<link>…)走
// chat 侧唯一受控渲染器(与 t.rich 共用同一张表),**不**打开裸 HTML 通道。
// D129:用户气泡的正文渲染器(附件拍平形态的止血;详见该文件头注)
import { messageStyleVars, useAppearanceScopeStore } from '@/stores/appearance-scope'
import { UserMessageBody } from './user-message-body'
import { type MessageVersionEntry } from './message-version-menu'
import { SelectionActions } from './message-item-selection-actions'
import { MessageMetadata } from './message-item-metadata'
import { MessageStepSections } from './message-item-step-sections'
import { MessageActionsBar } from './message-item-actions'
import { MessageAnswerBody } from './message-answer-body'
import { useMessageItemActions } from './use-message-item-actions'
// D87(2026-09-23 立):AI 回复文本批注双向锚点(圈选回复选区 → 持久锚点 + 失效态 + 再编辑/删除)
// D94 尾票(2026-09-25 接线):失败位产出可对外提交的脱敏交接单
import { HandoffPackageCard } from '@/components/ai/handoff-package-card'
// O60i(2026-09-25):失败卡两份实现合一 —— 本文件的内联卡已删,唯一出口是这张组件卡
import { MessageErrorCard } from '@/components/chat/message-list/MessageErrorCard'
import { StreamGroup } from '@/components/chat/stream/stream-ui'
import {
  describeToolCall,
  humanizeToolText,
  summarizeToolActivity,
} from '@ihui/shared/chat'
import {
  resolveViewFailure,
  VIEW_FAILURE_NAMESPACE,
  VIEW_FAILURE_ERROR_CODE_KEY,
} from '@ihui/shared/utils/view-failure-taxonomy'
import { ThinkingSection } from '@/components/ai/progress-sections/thinking-section'
import { CitationBar } from '@/components/ai/progress-sections/citation-bar'
import { ContextAssemblyBar } from '@/components/ai/injection-bar'
import { RetryNotice } from '@/components/ai/progress-sections/retry-notice'
import { MemoryNoticeBar } from '@/components/ai/progress-sections/memory-notice-bar'
// Steer(中途引导,2026-09-19 立):消息级「已引导」提示条(store 旁路 steerNoticesByMessageId)
import { SteerNoticeBar } from '@/components/ai/progress-sections/steer-notice-bar'
// D115(G-229,2026-10-24 立):review 结论卡(store 旁路 reviewFindingsByMessageId)
import {
  ReviewFindingsCard,
  buildFixDispatchPreset,
  type ReviewFinding,
} from '@/components/chat/message-list/review-findings-card'
// 2026-09-19 立:上下文压缩分隔线(compaction 命名帧 → onCompaction → store setMessageCompaction)
import { CompressionDivider } from '@/components/ai/progress-sections/compression-divider'
import { plainTextForClipboard } from '@/components/ai/progress-sections/message-context-menu'
import { MessageFileChips } from '@/components/chat/message-list/file-chips'
import { TurnChangesCard } from '@/components/chat/message-list/turn-changes-card'
import { matchesPaneEvent, useOptionalPaneId, usePaneChatStore } from '@/stores/chat-pane-context'
import { useTts } from '@/hooks/use-tts'
// D35(2026-10-31 接线):metadata 九类在列表读面只回摘要,展开时按消息懒取全文;
// 失败状态由本钩子给出码,渲染位负责降级为占位(不抛、不白屏)。
// D60(2026-09-23 渲染位):失败轮草稿保留提示与 toast 同源取词,不另立文案/状态
import { resolvePersistTexts } from '@/hooks/use-chat/persistence'
import { cn } from '@/lib/utils'
import { formatDuration } from '@/lib/permission-mode-history'
import { toolActivitySummaryText } from '@/lib/tool-activity-summary-text'
// 2026-10-29 立:单条消息内工具卡列表窗口化 —— 默认只挂首段,展开后全量。
// 与 `windowing.ts`(消息行级几何窗口)分工不同:本档是交互驱动、消息级 state。
// 此处刻意**不用** content-visibility/contain-intrinsic-size(G-828 明文禁恢复)。
import { ACTIVITY_WINDOW_LIMIT, windowActivities } from '@/lib/activity-window'
// Qoder 借鉴清单第 4 项(2026-10-29 立):语义折叠归组 —— 连续同类工具活动折成一行
// 计数短语(「读取 5 个文件 · 执行 3 条命令」),而不是 20 张卡平铺。
// 与下行 `./fold-policy`(折叠开关策略 D21)是两件事,同名不同物(见 lib 侧头注)。
import { buildFoldRows, foldSummaryText, foldedAwayIds } from '@/lib/fold-policy'
import {
  TypingIndicator,
  formatMessageTimestamp,
  MessageUsageBadge,
  MessageUsageMetrics,
  LiveUsageChip,
} from './message-item-parts'
// D21(2026-09-19 立):中间步骤折叠策略 — 自适应(字数/工具数/耗时)+ 用户可配置
// (auto/collapsed/expanded,localStorage + 事件广播,复用 voice-toolbar 模板)
import {
  readFoldPolicyMode,
  resolveInitialStepsOpen,
  resolveProcessTextInitialOpen,
  FOLD_POLICY_EVENT,
  type FoldPolicyMode,
} from './fold-policy'
// D180(2026-09-30 立,对齐竞品 chatSession.selectionAnnotations.*):会话划词批注 ——
// 选段生成带序号批注清单(可选评论/悬停查看/单条/全部移除),状态 persist 于
// stores/d180-selection-annotations(conversationId+messageId 归属,刷新可重放)。
import { SelectionAnnotationBar } from './d180-selection-annotations'
// D125(2026-10-23 立):逐消息评论面板 —— 协作会话最小纵向切片的 web 消费面(按需加载)
// G-87(2026-10-29 装车):hook 执行失败的六态卡 —— 判定层 `@ihui/shared/chat/hook-failures`
// 交付时 14/14 导出零消费(hook 挂了界面上完全不存在),本件补的就是那个渲染位。
// 渲染门由卡片自己把住(`records` 为空 ⇒ 返回 null),本文件只负责把数据递进去。
import { HookFailureCard, hookFailureRecordsFromMeta } from './hook-failure-card'
// 消息级低频弹窗/回放/对比卡/评论面板只在用户触发时出现，按需加载，避免拖累首屏核心包。
const CommunityPublishDialog = dynamic(
  () => import('@/components/chat/community-publish-dialog').then((m) => m.CommunityPublishDialog),
  { ssr: false },
)
const CheckpointRewindPanel = dynamic(() => import('@/components/checkpoint/CheckpointRewindPanel'), {
  ssr: false,
})
const MessageEditDialog = dynamic(
  () => import('./message-edit-dialog').then((m) => m.MessageEditDialog),
  { ssr: false },
)
const MessageAiEditDialog = dynamic(
  () => import('./message-ai-edit-dialog').then((m) => m.MessageAiEditDialog),
  { ssr: false },
)
const DispatchSubagentDialog = dynamic(
  () => import('@/components/ai/dispatch-subagent-dialog').then((m) => m.DispatchSubagentDialog),
  { ssr: false },
)
const BestOfCompare = dynamic(
  () => import('@/components/ai/best-of-compare').then((m) => m.BestOfCompare),
  { ssr: false },
)
const TraceReplay = dynamic(
  () => import('@/components/ai/trace-replay').then((m) => m.TraceReplay),
  { ssr: false },
)
const FeedbackSurveyCard = dynamic(
  () => import('@/components/chat/feedback-survey-card').then((m) => m.FeedbackSurveyCard),
  { ssr: false },
)
const MessageCommentPanel = dynamic(
  () => import('./MessageCommentPanel').then((m) => m.MessageCommentPanel),
  { ssr: false },
)

// D64 ⑤:点踩触发的问卷是用户显式动作,免打扰三反例(已答/已问过/失败轮次)恒不成立;
// 失败消息在渲染位另行拦截(m.error 不挂卡),不在此造第二套判定。
const SURVEY_ASKABLE_CONTEXT = {
  alreadyAnswered: false,
  alreadyAskedInSession: false,
  turnFailed: false,
} as const

interface MessageItemProps {
  message: ChatMessage
  isLast: boolean
  isStreaming: boolean
  assistantLabel: string
  onApplyDiff?: (messageId: string, toolCallId: string, diffInfo: InlineDiffInfo) => Promise<void>
  onRejectDiff?: (messageId: string, toolCallId: string) => void
  /** W5(2026-09-18 立):hunk 级部分应用回调,newContent 为已接受 hunk 重组后的最终内容 */
  onApplyPartialDiff?: (
    messageId: string,
    toolCallId: string,
    diffInfo: InlineDiffInfo,
    newContent: string,
  ) => Promise<void>
  /** #14 批量 Accept 回调(2026-09-13 立):消息内全部待决 diff 卡逐文件顺序应用 */
  onApplyAllDiffs?: (messageId: string) => Promise<void>
  /** #14 批量 Reject 回调(2026-09-13 立):消息内全部待决 diff 卡整体标记 rejected */
  onRejectAllDiffs?: (messageId: string) => void
  isHighlighted?: boolean
  isFocused?: boolean
  onContextMenu?: (e: React.MouseEvent) => void
  linkedPlanStepId?: string | null
  onMessageHover?: (messageId: string, planStepId: string | null) => void
  /** Phase 23: 搜索匹配的消息(ring-1 ring-yellow-400/40) */
  isSearchMatch?: boolean
  /** Phase 23: 搜索当前定位的消息(ring-2 ring-yellow-400) */
  isSearchCurrent?: boolean
  /** 代码块默认折叠行数,<=0 表示不折叠 */
  codeCollapseLines?: number
  /** 票59 2/3(2026-10-22 立):该消息的版本族位置。缺省 = 不在版本族 / 族内单版本
   *  ⇒ 不渲染版本切换器(1/1 没有可切的东西)。由 MessageList 按
   *  `versionFamilyPosition` 统一算出后透传,本组件不二次判族。 */
  versionInfo?: {
    rootId: string
    index: number
    total: number
    entries: MessageVersionEntry[]
  }
  /** 票59 2/3:切换版本族激活版本(rootId + 目标消息 id),由宿主转交 store */
  onSelectMessageVersion?: (rootId: string, messageId: string) => void
  /** 差距⑤(2026-10-30):该消息所属轮次序号(1 起,服务端 createMessage 口径)。
   *  由 MessageList 按 `projectTurnOrdinals` 统一算出后透传;null = 序号不可推导
   *  (窗口/截断页),此时不渲染「分享此回合」入口 —— 宁可无入口,不猜号。 */
  turnOrdinal?: number | null
  /** 差距⑥(2026-10-30 立):该消息是否为回合内的**过程叙述文本段**
   *  (thinkingAgent 容器非末条,判据 `presentation-units.blockIsProcessNarration`,
   *  由 MessageList 透传)。缺省 false ⇒ 折叠策略差距⑥类目不触发,渲染与接入前逐格一致。 */
  isProcessText?: boolean
  /** 差距⑥:该回合终态是否已确认(流收口 ∧ 本轮无正在流式的消息,既有 store 事实投影)。
   *  仅 `isProcessText` 为真时被类目读取;缺省 false ⇒ 进行中语义(不折叠)。 */
  turnFinalTextConfirmed?: boolean
}

/**
 * 2026-12-12：总管查看完某个智能体后，在答复正文下方常驻「打开完整配置」。
 * 不放在折叠的工具卡里（默认折起来就看不见），也不出站换页；
 * 点一下只广播定义 id，由总管智能体库的只读抽屉就地接管。
 */
/** 折叠维度只在初始化与折叠策略切换时重算,不随流式正文每帧变化。 */
function stepDimsOf(message: ChatMessage, isUser: boolean) {
  return {
    contentChars: isUser ? 0 : message.content.length || (message.reasoning?.length ?? 0),
    toolCallCount: message.toolCalls?.length ?? 0,
    durationMs: (message.toolCalls ?? []).reduce((sum, tc) => sum + (tc.durationMs ?? 0), 0),
    toolNames: (message.toolCalls ?? []).map((tc) => tc.toolName),
  }
}

function MasterDefinitionLink({ toolCalls }: { toolCalls: ChatMessage['toolCalls'] }) {
  // 2026-12-13 修运行时崩溃:本组件 2026-12-12 加入时只在 MessageItem 里写了
  // `const tQuickKey = useTranslations('quickKey')`,而那行不在本组件作用域 ⇒
  // 231 行的 tQuickKey('openFullConfig') 在渲染时必然抛 ReferenceError
  // (任何带 registry-inspect 命中的总管答复下方都会崩)。声明归本组件自己持有。
  const tQuickKey = useTranslations('quickKey')
  const target = React.useMemo(() => {
    for (const call of toolCalls ?? []) {
      const hit = resolveRegistryInspectTarget(call.toolName, call.status, call.result)
      if (hit) return hit
    }
    return null
  }, [toolCalls])
  if (!target) return null
  return (
    <div className="mt-2">
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          if (window.location.pathname.startsWith('/master')) {
            window.dispatchEvent(
              new CustomEvent('master:open-definition', { detail: { id: target.id } }),
            )
            return
          }
          // 不在总管页时没有抽屉可接管，同页跳到智能体库，由 ?edit= 打开。
          window.location.assign(`/master?edit=${encodeURIComponent(target.id)}`)
        }}
      >
        {tQuickKey('openFullConfig')}
      </Button>
    </div>
  )
}

const MessageItem = React.memo(function MessageItem({
  message: m,
  isLast,
  isStreaming,
  onApplyDiff,
  onRejectDiff,
  onApplyPartialDiff,
  onApplyAllDiffs,
  onRejectAllDiffs,
  isHighlighted = false,
  isFocused = false,
  onContextMenu,
  linkedPlanStepId = null,
  onMessageHover,
  isSearchMatch = false,
  isSearchCurrent = false,
  codeCollapseLines,
  versionInfo,
  onSelectMessageVersion,
  turnOrdinal = null,
  isProcessText = false,
  turnFinalTextConfirmed = false,
}: MessageItemProps) {
  const t = useTranslations('chat')
  // D125:评论开关按钮取词走既有 `comments` 顶层命名空间(零新增键)
  const tComments = useTranslations('comments')
  // 票60 步序四:窗格寻址。根窗格无 Provider ⇒ 单例;非根窗格读各自实例。
  const chatStore = usePaneChatStore()
  const paneId = useOptionalPaneId()
  // 2026-09-12 立:Checkpoint/Rewind 相关文案走 aiChat 命名空间(与 CheckpointRewindPanel 保持一致)
  const tAiChat = useTranslations('aiChat')
  // 外观 v2:长消息折叠按钮文案走外观设置命名空间(与设置页同源)
  const tAppearance = useTranslations('appearanceSettings')
  // 消息流活动区统一文面(与 stream-ui 基元同一命名空间)
  const tStream = useTranslations('taskStatus')
  // diff 卡取不到路径时的占位(工具卡同一文案源)
  const tTool = useTranslations('ai.toolCall')
  // D92(2026-09-24):错误卡与 MCP 面板共用同一张失败分类表(单一真相,禁止另起)
  const tFailure = useTranslations(VIEW_FAILURE_NAMESPACE)
  // 外观设置(2026-11-15):页脚三段(时间戳/用量/操作按钮)与时间格式由设置页统一管理。
  // 读 store 而不是 props:MessageItem 的记忆化边界不因这些偏好变化而扩大。
  const showTimestamps = useAppearanceStore((s) => s.showTimestamps)
  const showUsage = useAppearanceStore((s) => s.showUsage)
  const showActions = useAppearanceStore((s) => s.showActions)
  const timestampFormat = useAppearanceStore((s) => s.timestampFormat)
  // 外观 v2:长消息折叠(默认关闭,不改变既有观感)
  const longMessageCollapse = useAppearanceStore((s) => s.longMessageCollapse)
  const collapseLines = useAppearanceStore((s) => s.collapseLines)
  const [messageExpanded, setMessageExpanded] = React.useState(false)
  const toggleMessageExpanded = React.useCallback(() => setMessageExpanded((previous) => !previous), [])
  // 外观 v3:单条消息样式覆盖(只产出 --message-* 增量变量)
  const messageOverride = useAppearanceScopeStore((s) => s.messages[m.id])
  const messageVars = React.useMemo(() => messageStyleVars(messageOverride), [messageOverride])
  const failureResolution = m.error
    ? resolveViewFailure({ errorCode: m.errorCode, message: m.content })
    : null
  // 回落态(unknown)刻意不套表的标题/动作:分类不到就不要把"未判定"说成结论。
  const errorViewFailure =
    failureResolution && !failureResolution.isFallback ? failureResolution : null
  // 单独提出:errorCodeText 类型是 `string | null`,直接塞给 t() 会撞 TS2322(参数不收 null)
  const errorCodeText = errorViewFailure?.errorCodeText ?? null
  const errorCardTitle = errorViewFailure
    ? tFailure(errorViewFailure.entry.titleKey)
    : t('errorCardTitle')
  const isUser = m.role === 'user'
  // D22(2026-09-19 立):system 角色独立渲染分支 — /chat 请求侧已拒绝 system(防上下文注入),
  // 渲染侧仅服务历史会话回放/恢复场景后端下发的只读 system 条目:居中灰字提示条,无操作栏。
  const isSystem = m.role === 'system'
  // 2026-11-14(遵循统一工程规范):行内 code 文件引用只认本轮真实产出/交付。
  // 产出 = 成功的写/改工具;交付 = present_files 的 files;artifacts 同属产物。
  // 歧义/未知由 resolveFileMention 保持惰性(不按后缀或 cwd 猜),点了才落 IDE。
  const fileMention = React.useMemo<FileMention | undefined>(() => {
    if (isUser) return undefined
    const paths: string[] = []
    const successful = (m.toolCalls ?? []).filter((tc) => tc.status === 'success')
    for (const ref of extractRefs(successful)) {
      if (ref.action === 'changedFile' || ref.action === 'createdFile') paths.push(ref.path)
    }
    for (const tc of successful) {
      if (tc.toolName === 'present_files') {
        const files = tc.args?.files
        if (Array.isArray(files)) {
          for (const file of files) {
            const path =
              typeof file === 'string'
                ? file
                : file && typeof (file as { path?: unknown }).path === 'string'
                  ? String((file as { path: string }).path)
                  : ''
            if (path.trim()) paths.push(path.trim())
          }
        }
      }
      for (const artifact of tc.summary_data?.artifacts ?? []) {
        if (artifact && typeof artifact.path === 'string' && artifact.path.trim()) {
          paths.push(artifact.path.trim())
        }
      }
    }
    if (paths.length === 0) return undefined
    return {
      resolve: (value: string) => resolveFileMention(value, paths),
      open: (path: string) => openWorkspaceFileInIde(path),
    }
  }, [isUser, m.toolCalls])
  // #17 折叠中间步骤区总数(四类区段)。2026-11-05 上移到此:showTyping 必须复用它。
  // 「活动组 StreamGroup」挂在 showTyping 三元表达式的 else 分支里 —— 助手正文为空
  // 且流式时若恒走 typing 占位,工具卡/计划/终端/子代理整段都不进 DOM,逐分片
  // 渐进渲染对用户不可见(浏览器实测:卡片直到正文 chunk 到达才一次性以 success
  // 终态出现)。判据改为「已有任一活动区段即退出 typing 占位」,把活动组挂载与
  // 正文是否为空解耦;无活动区段的纯思考/等待轮次仍保持原 typing 行为不变。
  const stepSectionsCount =
    (m.toolCalls?.length ?? 0) +
    (m.planSteps?.length ?? 0) +
    (m.terminalTasks?.length ?? 0) +
    (m.subagentActivities?.length ?? 0)
  const showTyping = !isUser && m.content === '' && isStreaming && stepSectionsCount === 0
  const streamingThis = !isUser && isStreaming && isLast
  // 2026-09-12 立:Checkpoint 面板按会话维度的 session_id 查询,
  // 前端当前可用的会话标识即 chat store 的 conversationId(详见交付说明)。
  const conversationId = chatStore((s) => s.conversationId)
  // P1 #27 记忆更新可视化(2026-09-16 立):按 messageId 取本轮「已记住」条目。
  // 用叶子布尔/数组选择器订阅(memoryUpdateNotices 引用仅在 appendMemoryNotice 时变更),
  // 避免整棵树因无关 store 变更重渲染。
  const memoryNoticeItems = chatStore(
    React.useCallback(
      (s) => s.memoryUpdateNotices.find((n) => n.messageId === m.id)?.items ?? null,
      [m.id],
    ),
  )
  // Steer(中途引导,2026-09-19 立):按 messageId 取本轮已注入的引导记录。
  // 叶子数组选择器订阅(steerNoticesByMessageId 引用仅在 appendSteerNotice 时变更),
  // 与 memoryNoticeItems 同款模式,避免无关 store 变更触发重渲染。
  const steerNotices = chatStore(
    React.useCallback((s) => s.steerNoticesByMessageId[m.id] ?? null, [m.id]),
  )
  // G-87(2026-10-29 装车):本条回答上的 hook 执行失败记录。
  // 数据面:消息 `meta.hookFailures`(见 `hookFailureRecordsFromMeta` 的判据说明)。
  // memo 依赖收窄到 `m.meta` 本身 —— store 每帧替换被追加的那一条消息对象,
  // meta 引用随之一并变;历史消息的 meta 引用稳定 ⇒ 不因别条流式而重算。
  const hookFailureRecords = React.useMemo(() => hookFailureRecordsFromMeta(m.meta), [m.meta])
  // D115:按 messageId 取本轮审查结论;数组引用仅在 appendReviewFinding 时变更。
  const reviewFindings = chatStore(
    React.useCallback((s) => s.reviewFindingsByMessageId[m.id] ?? null, [m.id]),
  )
  // O76b-9:动作状态/回调整体下沉,父件只保留渲染消费面。
  const {
    copied,
    copyLabel,
    handleCopy,
    handleRegenerate,
    flagPending,
    handleToggleFlag,
    handleDelete,
    handleShare,
    handleShareTurn,
    handleReply,
    editDialogOpen,
    setEditDialogOpen,
    editDraft,
    setEditDraft,
    editRollbackFiles,
    setEditRollbackFiles,
    hasFileChangesAfter,
    handleEdit,
    handleEditSave,
    aiEditDialogOpen,
    setAiEditDialogOpen,
    aiEditDraft,
    setAiEditDraft,
    handleAiEdit,
    handleAiEditSave,
    contentVisible,
    handleToggleVisibility,
    messageImages,
    imageGallery,
    galleryIndexByCallId,
    galleryIndices,
    setGalleryIndices,
    handleDownloadImages,
    metadataExpanded,
    summarizedMetadata,
    lazyMetadata,
    handleToggleMetadata,
    hasMetadata,
    publishDialogOpen,
    setPublishDialogOpen,
    handleRetry,
    surveyOpen,
    handleSurveySubmit,
    contentAreaRef,
    selectionText,
    handleQuoteSelection,
    handleAddSelectionAttachment,
    handleAnnotateSelection,
  } = useMessageItemActions({
    message: m,
    isUser,
    isSystem,
    isStreaming,
    paneId,
    conversationId,
    turnOrdinal: turnOrdinal ?? undefined,
    chatStore,
  })

  // D06 一键派发修复(2026-10-25):点某条 finding ⇒ 用该条自身字段预填**既有**
  // `DispatchSubagentDialog`,由用户在既有表单里确认后走既有 `/api/subagents/dispatch`
  // (票面 ③ 的 dispatch_subagent)。只改被点那一条,不动其他 finding 的状态。
  const [fixDispatchFinding, setFixDispatchFinding] = React.useState<ReviewFinding | null>(null)
  const dispatchFix = React.useCallback((finding: ReviewFinding) => {
    setFixDispatchFinding(finding)
  }, [])
  // D60(2026-09-23 渲染位):persist 失败保存的草稿(store 层早已落,此前无组件消费)。
  // 叶子选择器订阅 string|null,值比较天然防无关变更重渲染;仅失败卡消费,
  // 文案经 resolvePersistTexts 与 toast 同源(TRANSITIONAL 英文口径,零新键)。
  const failedDraft = chatStore((s) => s.failedDraft)
  const failedDraftStatus = chatStore((s) => s.failedDraftStatus)
  // 2026-09-12 立:Checkpoint 回退弹窗开关
  const [rewindDialogOpen, setRewindDialogOpen] = React.useState(false)
  // D125(2026-10-23 立):逐消息评论面板开关(会话级开关在服务端,这里只管展开)
  const [commentsOpen, setCommentsOpen] = React.useState(false)
  // #17:折叠中间步骤(工具卡 + plan 步骤)。D21(2026-09-19 立):初始态改由折叠策略驱动 —
  // 用户配置 auto(自适应:字数/工具数/耗时)/ collapsed(强制折叠)/ expanded(强制展开,
  // 遵循统一工程规范);竞品默认口径已分化故不强制。用户显式展开/收起后 stepsOverrideRef
  // 锁定,策略与配置变更不再覆盖用户选择;FoldPolicyButton 切换配置经事件广播实时同步。
  const stepsOverrideRef = React.useRef<boolean | null>(null)
  const [foldPolicyMode, setFoldPolicyMode] = React.useState<FoldPolicyMode>(() =>
    readFoldPolicyMode(),
  )
  // 自适应三维输入:正文字数(正文未到时用 reasoning 字数兜底,覆盖"先想后答"场景)/
  // 工具调用数/工具耗时求和(BaseToolCall.durationMs)
  // 2026-10-29 补第四维 `toolNames`(语义维):语义例外集(永不折叠工具)此前只在类目卡层
  // 生效,**消息级「中间步骤」开关吃不到** —— 于是含 AskUserQuestion / Agent / ImageGen
  // 这类"等人回话 / 子代理树 / 独立 UI"的轮次,三维读数一大照样被折叠收起。
  // 判据不在此处另立:名单与判定只在 `tool-category.ts`(经 `fold-policy` 转出),
  // 本处只负责把工具名如实递进去(§0.6 单一真相源)。
  // 步骤区只吃消息元数据引用:正文追加每帧换引用时不应带动工具卡/计划卡重渲染。
  const latestMessageRef = React.useRef(m)
  const latestIsUserRef = React.useRef(isUser)
  latestMessageRef.current = m
  latestIsUserRef.current = isUser
  const [stepDims, setStepDims] = React.useState(() => stepDimsOf(m, isUser))
  // 2026-10-29 立:单条消息内工具卡窗口化(默认挂前 ACTIVITY_WINDOW_LIMIT 张,
  // 点「展开其余 N 项」全量挂载)。展开态是消息级、不持久化:
  // 流式追加使 toolCalls 变长时,已展开的保持展开(布尔不变),未展开的按新长度
  // 重算 hiddenCount(判据只在纯函数 @/lib/activity-window 里,组件不复算)。
  const [activityExpanded, setActivityExpanded] = React.useState(false)
  const toolCallWindow = React.useMemo(
    () => windowActivities(m.toolCalls ?? [], ACTIVITY_WINDOW_LIMIT, activityExpanded),
    [m.toolCalls, activityExpanded],
  )
  // ─── Qoder 借鉴清单第 4 项:语义折叠归组(2026-10-29 立)──────────────────
  // 归组判据全在纯函数 `@/lib/fold-policy`(本组件零分类表、零工具名);这里只做两件事:
  //   ① 默认把摘要行显示成一行可读短语(「读取 5 个文件 · 执行 3 条命令」);
  //   ② 用户点一下才真的**收起**被折的那些卡(`foldedView`)。
  //
  // 为什么默认不收起(与 D21 规则①"用户显式操作最优先"同一条纪律):
  // 折叠是**信息密度取舍**,不是正确性判断 —— 同一轮里"折了更清爽"和"我要盯着每一张卡"
  // 都可能是用户此刻的意图。默认收起等于替用户做决定,而本轮的既有入口
  // (`toolCallWindow` 窗口化)已经在做"长列表只挂首段",再叠一层默认隐藏会让
  // "工具卡少了一张"这种失效方向变得不可归因(究竟是窗口裁的还是折叠收的?)。
  // 于是:摘要恒显示(纯增量、不减少任何一张卡),收起必须由用户显式触发。
  //
  // 与 `toolCallWindow` 的关系:**不改它**。窗口化仍按原条数切前 N 条;折叠视图只在
  // 窗口内那批里再筛一次(于是"挂载数 ≤ 窗口上限"这条不变量保持成立)。
  const foldRows = React.useMemo(() => buildFoldRows(m.toolCalls ?? []), [m.toolCalls])
  const foldedAway = React.useMemo(() => foldedAwayIds(foldRows), [foldRows])
  const foldSummaryLine = React.useMemo(
    // 2026-11-21 修:折叠计数短语的键在 `chat` 命名空间(fold-policy 的 FOLD_LABEL_KEYS
    // 注释与词表位置都指向 chat.foldXxx),此处却传了 tStream(taskStatus) ⇒ 全部 miss,
    // 界面直接吐出裸键 `taskStatus.foldOthers`。改回 t(chat) 后与词表同源。
    () => foldSummaryText(foldRows, (key, values) => t(key, values)),
    [foldRows, t],
  )
  const [foldedView, setFoldedView] = React.useState(false)
  // 折叠视图下一张都不挂时不必留着开关(`foldedAway` 为空 ⇒ 折叠没有意义)
  const canFold = foldedAway.size > 0
  const visibleToolCalls = React.useMemo(
    () =>
      foldedView && canFold
        ? toolCallWindow.visible.filter((tc) => !foldedAway.has(tc.id))
        : toolCallWindow.visible,
    [foldedView, canFold, foldedAway, toolCallWindow.visible],
  )
  const [showSteps, setShowStepsState] = React.useState<boolean>(() =>
    resolveInitialStepsOpen(foldPolicyMode, stepDims),
  )
  // 统一 set 入口:任何显式展开/收起都登记 override(含 onOpenChange 的函数式更新)
  const setShowSteps = React.useCallback((action: boolean | ((prev: boolean) => boolean)) => {
    if (typeof action === 'function') {
      setShowStepsState((prev) => {
        const next = action(prev)
        stepsOverrideRef.current = next
        return next
      })
    } else {
      stepsOverrideRef.current = action
      setShowStepsState(action)
    }
  }, [])
  // D21:监听配置变更事件(FoldPolicyButton 写入 localStorage + 广播)→
  // 未被用户显式操作过的消息按新策略重解析;操作过的保持用户选择不被覆盖
  React.useEffect(() => {
    const sync = () => {
      const mode = readFoldPolicyMode()
      setFoldPolicyMode(mode)
      if (stepsOverrideRef.current === null) {
        const nextDims = stepDimsOf(latestMessageRef.current, latestIsUserRef.current)
        setStepDims(nextDims)
        setShowStepsState(resolveInitialStepsOpen(mode, nextDims))
      }
    }
    window.addEventListener(FOLD_POLICY_EVENT, sync)
    return () => window.removeEventListener(FOLD_POLICY_EVENT, sync)
  }, [])
  // ─── 差距⑥(2026-10-30 立):终态确认后过程文本折叠 ───────────────────────
  // 追加类目 `resolveProcessTextInitialOpen` 的消费位(判据不在本组件复算):
  //   · 回合进入终态(`turnFinalTextConfirmed` 由 MessageList 从既有 store 事实投影)
  //     ⇒ 过程叙述段默认折进**既有折叠载体** StreamGroup(不造新 UI 形态);
  //   · 流式进行中不折叠(活动块纪律保持);
  //   · 用户显式展开/收起登记 override(与 D21 规则①同款纪律),回合生命周期内保持,
  //     策略重解析(配置变更/终态翻转)不覆盖用户选择。
  // D21 阈值类目(`showSteps` 一族)与本块互不读写对方状态 —— 并列分域,零行为交叉。
  const processTextOverrideRef = React.useRef<boolean | null>(null)
  const [processTextOpen, setProcessTextOpenState] = React.useState<boolean>(() =>
    resolveProcessTextInitialOpen(foldPolicyMode, {
      isProcessText,
      finalTextConfirmed: turnFinalTextConfirmed,
    }),
  )
  const setProcessTextOpen = React.useCallback((action: boolean | ((prev: boolean) => boolean)) => {
    if (typeof action === 'function') {
      setProcessTextOpenState((prev) => {
        const next = action(prev)
        processTextOverrideRef.current = next
        return next
      })
    } else {
      processTextOverrideRef.current = action
      setProcessTextOpenState(action)
    }
  }, [])
  // 无 override 时按(用户档位 ∧ 终态位)重解析:配置广播与"流收口瞬间"都走这条;
  // 有 override 时保持用户选择(规则①)。foldPolicyMode 由上方 D21 事件同步 effect 更新。
  React.useEffect(() => {
    if (processTextOverrideRef.current === null) {
      setProcessTextOpenState(
        resolveProcessTextInitialOpen(foldPolicyMode, {
          isProcessText,
          finalTextConfirmed: turnFinalTextConfirmed,
        }),
      )
    }
  }, [foldPolicyMode, isProcessText, turnFinalTextConfirmed])
  // AI 回复朗读(TTS):speaking 时按钮显示停止态
  const { speaking, speak, stop } = useTts()
  // 2026-07-28 立:Reasoning 折叠状态(2026-07-28 抽出为独立 state,供外部事件如键盘 Enter 切换)
  // 默认 false(折叠),点击展开按钮 / 收到 'ihui:toggle-reasoning' 事件时切换
  const [reasoningExpanded, setReasoningExpanded] = React.useState(false)

  // #17 折叠中间步骤区总数:定义已上移到 isUser 之后(供 showTyping 判据复用,
  // 单一真相源)。四类区段总数既做折叠区 gate,也做组头「N 个步骤」计数,语义一致。

  // 流式期间组头 = 此刻正在做的这一行(遵循统一工程规范
  // 而不是一句"展开查看更多步骤"的哑标题);结束后组头回落到步数摘要(由 StreamGroup 渲染)。
  // 头行禁止出现英文工具码名 —— 映射不到的插件/MCP 名走 "调用 {tool}" 措辞。
  const stepsHeadline = React.useMemo(() => {
    const activeToolCall =
      m.toolCalls?.find((tc) => tc.status === 'running') ?? m.toolCalls?.[m.toolCalls.length - 1]
    const activeCallView = activeToolCall
      ? describeToolCall({
          toolName: activeToolCall.toolName,
          args: activeToolCall.args,
          status: activeToolCall.status,
        })
      : null
    const activeCallTitle = activeCallView
      ? activeCallView.nameKey
        ? tStream(activeCallView.nameKey)
        : tStream('activityTool', { tool: activeCallView.codeName })
      : ''
    const activeStepTitle = m.planSteps?.find((s) => s.status === 'in_progress')?.step
    return !streamingThis
      ? undefined
      : activeCallTitle !== ''
        ? `${activeCallTitle}${activeCallView?.subject ? ` ${activeCallView.subject}` : ''}`
        : activeStepTitle
          ? humanizeToolText(activeStepTitle, (key) => tStream(key))
          : tStream('statusRunning')
  }, [streamingThis, m.toolCalls, m.planSteps, tStream])

  // 完成后的组头 → 语义摘要(2026-10-29):把哑标题"N 个步骤"升级成
  // "2 个文件 · 1 次检索 · 1 次分析"。分类判据只走 shared 的 toolCategory(§0.6),
  // 本组件不识别任何工具名;零工具的消息不产摘要(idleActivityHeadline 为 undefined)。
  const toolActivitySummary = React.useMemo(
    () =>
      summarizeToolActivity(
        (m.toolCalls ?? []).map((tc) => ({ toolName: tc.toolName, status: tc.status })),
      ),
    [m.toolCalls],
  )
  const idleActivityHeadline = React.useMemo(
    () =>
      streamingThis
        ? undefined
        : toolActivitySummaryText(toolActivitySummary, (key, values) => tStream(key, values)),
    [streamingThis, toolActivitySummary, tStream],
  )

  // #14 批量 Accept/Reject 派生统计(2026-09-13 立):
  // 统计消息内 diff 卡(hasDiffCard)的 applyStatus 分布,驱动消息级批量按钮条与聚合徽章
  const diffStats = React.useMemo(() => {
    const cards = (m.toolCalls ?? []).filter(
      (tc) => !!tc.diffInfo || (tc.applyStatus !== undefined && tc.applyStatus !== null),
    )
    let pending = 0
    let applied = 0
    let rejected = 0
    let applying = false
    for (const tc of cards) {
      if (tc.applyStatus === 'applied') applied++
      else if (tc.applyStatus === 'rejected') rejected++
      else if (tc.applyStatus === 'applying') applying = true
      else pending++
    }
    return { total: cards.length, pending, applied, rejected, applying }
  }, [m.toolCalls])
  // 2026-08-29 修复:思考过程自动展开/收起生命周期
  // - 思考中(reasoning 流式)自动展开;思考结束(正文开始输出或流结束)自动收起
  // - autoExpandedRef 标记"本次展开是自动的":用户手动 toggle 过则不再自动收起
  // - userTouchedRef 标记"用户手动操作过":手动收起后流式期间不再被自动展开打扰
  const autoExpandedRef = React.useRef(false)
  const userTouchedRef = React.useRef(false)
  // 统一手动 toggle 入口:清除自动标记,后续思考结束不再自动收起
  const toggleReasoning = React.useCallback(() => {
    userTouchedRef.current = true
    autoExpandedRef.current = false
    setReasoningExpanded((prev) => !prev)
  }, [])
  // 监听全局 'ihui:toggle-reasoning' 事件:键盘 Enter 聚焦消息触发,只响应本条消息。
  // 票60 后续切片(2026-10-23):补窗格门控 —— 两窗格同开一会话时同一 messageId 会各挂
  // 一个监听器,只按 messageId 匹配 ⇒ A 格按 Enter 把 B 格的思考区也翻(跨窗格串话)。
  // 派发侧(use-message-list-scroll)detail 带上本窗格 paneId,这里用同一把尺子 matchesPaneEvent。
  React.useEffect(() => {
    // 2026-08-02 修复: Bug 6 — 把 if (!m.reasoning) return 移到 listener 内部,
    // 否则 m.reasoning 后到达时才注册 listener,之前 toggle 事件已丢失。
    const onToggle = (e: Event) => {
      if (!m.reasoning) return
      const detail = (e as CustomEvent<{ messageId: string; paneId?: string | null }>).detail
      if (detail?.messageId !== m.id) return
      if (!matchesPaneEvent(detail.paneId, paneId)) return
      toggleReasoning()
    }
    window.addEventListener('ihui:toggle-reasoning', onToggle as EventListener)
    return () => window.removeEventListener('ihui:toggle-reasoning', onToggle as EventListener)
  }, [m.id, m.reasoning, toggleReasoning, paneId])

  // 自动展开仅用于"正文输出中新思考交错到达"场景(思考区已挂载,用户可感知新思考);
  // "先想后答"模型的思考在 TypingIndicator 阶段(content 为空)已完成,
  // 思考区挂载时思考已结束,直接折叠 — 不做"先展开再收起",避免闪烁(用户手动操作过则不干预)
  // 判据:正文开始时刻的 reasoning 长度基线,基线之后新增的思考才视为"新思考"
  const reasoningBaselineRef = React.useRef<number | null>(null)

  // 维护基线:正文开始时快照当前 reasoning 长度;content 清空(regenerate)时重置。
  // 只在"有无正文"翻转时触发,避免流式每帧重跑 effect。
  const messageHasContent = m.content.length > 0
  const reasoningLength = m.reasoning?.length ?? 0
  const latestReasoningLengthRef = React.useRef(reasoningLength)
  latestReasoningLengthRef.current = reasoningLength
  React.useEffect(() => {
    if (!messageHasContent) {
      reasoningBaselineRef.current = null
    } else if (reasoningBaselineRef.current === null) {
      reasoningBaselineRef.current = latestReasoningLengthRef.current
    }
  }, [messageHasContent])

  // 流式正文中检测到基线之外新增的 reasoning → 自动展开。
  const shouldAutoExpandReasoning =
    streamingThis &&
    messageHasContent &&
    !!m.reasoning &&
    reasoningBaselineRef.current !== null &&
    reasoningLength > reasoningBaselineRef.current &&
    !reasoningExpanded &&
    !userTouchedRef.current
  React.useEffect(() => {
    if (shouldAutoExpandReasoning) {
      autoExpandedRef.current = true
      setReasoningExpanded(true)
    }
  }, [shouldAutoExpandReasoning])

  // 2026-08-29:流结束后 — 自动展开的思考区收起(让位正文);
  // 同时重置手动标记,使 regenerate 能恢复完整自动生命周期
  React.useEffect(() => {
    if (streamingThis) return
    if (autoExpandedRef.current) {
      autoExpandedRef.current = false
      setReasoningExpanded(false)
    }
    userTouchedRef.current = false
  }, [streamingThis])

  // 2026-08-29 立:交错思考增长指示 — 正文流式输出期间 reasoning 超出基线继续增长,
  // 传给 ThinkingSection 显示脉冲光标/"思考中"loader;流结束(streamingThis=false)自动消失。
  // 渲染期读 ref 安全:m.reasoning 变化本身就会触发本组件重渲染(memo 比较失败)。
  const reasoningGrowing =
    streamingThis &&
    m.content.length > 0 &&
    !!m.reasoning &&
    reasoningBaselineRef.current !== null &&
    m.reasoning.length > reasoningBaselineRef.current
  // D64③ 双态(G-75):无思考却有引用时,引用条**收进思考卡**(标题即计数),
  // 而不是在卡下方再列一份 —— 引用集合仍只有 `m.citations` 一处真相源。
  const citationsCount = m.citations?.length ?? 0
  // 卡片是否该以"引用态"出现(无思考但有引用)
  const refsThinkingCardEligible = !m.reasoning && citationsCount > 0
  // 引用条**展开后**才收进思考卡(标题即计数);折叠态留在卡外 ——
  // 否则不点卡片就完全看不到来源，等于把信息藏进默认收起的容器里。
  const refsRenderedInsideThinkingCard = refsThinkingCardEligible && reasoningExpanded

  // Phase 19(2026-07-28 立):反向联动 — hover 消息时同步高亮 plan step,
  // 通过 onMessageHover 回调通知父组件 → ProgressJumpStore.setHoveredPlanStep
  const handleMouseEnter = React.useCallback(() => {
    onMessageHover?.(m.id, linkedPlanStepId)
  }, [onMessageHover, m.id, linkedPlanStepId])
  const handleMouseLeave = React.useCallback(() => {
    onMessageHover?.(m.id, null)
  }, [onMessageHover, m.id])

  // 时间戳移到按钮区内部，这里不再常驻计算

  // D22(2026-09-19 立):system 角色独立渲染分支 — 居中灰字只读提示条。
  // 注意:此 early return 位于组件全部 hooks 之后,符合 Rules of Hooks;
  // system 条目不提供 Reply/重试等任何操作(防上下文注入通道,请求侧已同步拒绝)。
  if (isSystem) {
    return (
      <div
        className="mx-auto my-1 max-w-[80%] rounded-md bg-muted/60 px-3 py-1.5 text-center text-label text-muted-foreground"
        data-message-id={m.id}
        data-role="system"
        data-testid={`message-system-${m.id}`}
      >
        <span className="whitespace-pre-wrap break-words">{m.content}</span>
      </div>
    )
  }

  // D79 接线(此前 TypingIndicator 只传 reasoning/toolCalls ⇒ 生产恒走固定串 "等待响应…"):
  // 对话流的等待对象就是智能体 ⇒ quadrant=agent;阶段按"本条之前是否已有用户消息"分首轮/追问;
  // seed 取"最近一条用户输入长度 + 4s 时间桶"⇒ 同一次等待内稳定(不 flicker、不与读屏 announcer 抢播报),
  // 跨轮/跨等待期会轮换。缺省语义由 parts 组件兜底(不传即回退固定串),故这里只在要显示时算。
  const typingTurn = showTyping
    ? (() => {
        const all = chatStore.getState().messages
        const mine = all.findIndex((x) => x.id === m.id)
        const before = mine < 0 ? all : all.slice(0, mine)
        const priorUser = before.filter((x) => x.role === 'user')
        const lastUser = priorUser[priorUser.length - 1]
        return {
          phase: (priorUser.length === 0 ? 'first' : 'followup') as 'first' | 'followup',
          seed: (lastUser?.content ?? '').length + Math.floor(Date.now() / 4000),
        }
      })()
    : null

  // 差距⑥(2026-10-30 立):正文块抽出为单一构造点 —— 过程段要折进 StreamGroup、
  // 非过程段原样直出,两处**共用同一份 JSX**(不产生第二套正文渲染口径,§0.6)。
  // 2026-12-12 O76b-8:正文渲染 + 长消息折叠整体搬到 message-answer-body.tsx。
  const answerBody = (
    <MessageAnswerBody
      messageId={m.id}
      content={m.content}
      conversationId={conversationId ?? undefined}
      isUser={isUser}
      streamingThis={streamingThis}
      codeCollapseLines={codeCollapseLines}
      fileMention={fileMention}
      messageVars={messageVars}
      isCustomStyle={Boolean(messageOverride)}
      longMessageCollapse={longMessageCollapse}
      collapseLines={collapseLines}
      messageExpanded={messageExpanded}
      onToggleExpanded={toggleMessageExpanded}
      tAppearance={tAppearance}
    />
  )

  // 操作栏不可见时不构造菜单项闭包,避免流式每帧白做。
  const actionBarVisible = !streamingThis && m.content.length > 0 && (showTimestamps || showUsage || showActions)
  const moreItems: MessageMoreMenuItem[] = []
  if (actionBarVisible) {
  if (!isSystem) {
    moreItems.push({
      key: 'pin',
      // 2026-11-28:aria-pressed 常驻开关真值态画开启态图标(与下方 bookmark 的 BookmarkCheck 同型);
      // 原写法已钉画 PinOff,"已开启+高亮"读成未开启(§4 toggle 图标语义)。
      icon: m.pinnedAt ? Pin : PinOff,
      label: m.pinnedAt ? t('message.unpin') : t('message.pin'),
      onSelect: () => void handleToggleFlag('pinned'),
      testId: `message-pin-${m.id}`,
      pressed: !!m.pinnedAt,
      disabled: flagPending,
    })
    moreItems.push({
      key: 'bookmark',
      icon: m.bookmarkedAt ? BookmarkCheck : Bookmark,
      label: m.bookmarkedAt ? t('message.unbookmark') : t('message.bookmark'),
      onSelect: () => void handleToggleFlag('bookmarked'),
      testId: `message-bookmark-${m.id}`,
      pressed: !!m.bookmarkedAt,
      disabled: flagPending,
    })
  }
  if (!isUser) {
    moreItems.push({
      key: 'readAloud',
      icon: speaking ? Square : Volume2,
      label: speaking ? t('message.stopReadAloud') : t('message.readAloud'),
      onSelect: () => (speaking ? stop() : void speak(m.content)),
      testId: `message-read-aloud-${m.id}`,
      disabled: streamingThis,
    })
  }
  if (!isUser && messageImages.length > 0) {
    moreItems.push({
      key: 'download',
      icon: Download,
      label: t('message.downloadImages'),
      onSelect: handleDownloadImages,
      testId: `message-download-${m.id}`,
    })
  }
  if (!isUser) {
    moreItems.push({
      key: 'share',
      icon: Share2,
      label: t('message.share'),
      onSelect: () => void handleShare(),
      testId: `message-share-${m.id}`,
    })
    if (typeof turnOrdinal === 'number') {
      moreItems.push({
        key: 'shareTurn',
        icon: Link2,
        label: t('message.shareTurn'),
        onSelect: () => void handleShareTurn(),
        testId: `message-share-turn-${m.id}`,
      })
    }
    if (hasMetadata) {
      moreItems.push({
        key: 'metadata',
        icon: Code,
        label: t('message.toggleMetadata'),
        onSelect: handleToggleMetadata,
        testId: `message-metadata-${m.id}`,
        pressed: metadataExpanded,
      })
    }
    moreItems.push({
      key: 'rewind',
      icon: RotateCcw,
      label: tAiChat('checkpoint.rewindHere'),
      onSelect: () => setRewindDialogOpen(true),
      testId: `message-rewind-${m.id}`,
      disabled: !conversationId,
    })
    moreItems.push({
      key: 'publish',
      icon: Megaphone,
      label: t('message.publishToCommunity'),
      onSelect: () => setPublishDialogOpen(true),
      testId: `message-publish-${m.id}`,
    })
  }
  // 用户「编辑」保留在工具栏(高频),不进下拉,避免重复入口。
  if (!isUser && !isSystem) {
    moreItems.push({
      key: 'aiEdit',
      icon: Pencil,
      label: t('message.editAiReply'),
      onSelect: handleAiEdit,
      testId: `message-ai-edit-${m.id}`,
      disabled: isStreaming,
    })
  }
  moreItems.push({
    key: 'reply',
    icon: MessageCircle,
    label: t('message.reply'),
    onSelect: handleReply,
    testId: `message-reply-${m.id}`,
  })
  moreItems.push({
    key: 'comments',
    icon: MessagesSquare,
    label: tComments('title'),
    onSelect: () => setCommentsOpen((v) => !v),
    testId: `message-comments-toggle-${m.id}`,
    pressed: commentsOpen,
    disabled: !conversationId,
  })
  if (isUser) {
    moreItems.push({
      key: 'delete',
      icon: Trash2,
      label: t('message.delete'),
      onSelect: handleDelete,
      testId: `message-delete-${m.id}`,
      danger: true,
    })
  }
  }

  return (
    <div
      className={cn(
        'group/msg relative flex w-full flex-col gap-1 px-1',
        isUser ? 'items-end' : 'items-start',
        isHighlighted && 'ring-1 ring-line-focus animate-message-highlight-pulse',
        // Phase 23: 搜索匹配高亮(当前匹配 ring-2 优先于普通匹配 ring-1);
        // 2026-11-28:yellow-400 裸色亮色下对白底 1.4:1 几乎不可见且无暗档 → amber 亮暗双档
        isSearchMatch && !isSearchCurrent && 'ring-1 ring-line-selected',
        isSearchCurrent && 'ring-2 ring-line-selected',
      )}
      data-message-id={m.id}
      data-message-focused={isFocused ? 'true' : 'false'}
      data-search-match={isSearchMatch ? 'true' : 'false'}
      data-search-current={isSearchCurrent ? 'true' : 'false'}
      onContextMenu={onContextMenu}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* 2026-08-02:用户消息保留气泡(rounded-lg),AI 消息无气泡平铺 */}
      {/* 2026-08-06:用户消息气泡 bg-primary → bg-muted + text-foreground(亮色浅灰黑字/暗色深灰白字,降低视觉突兀感) */}
      {/* 2026-11-15:bg-muted → bg-muted-soft(更贴近画布的实色档,不用 /N 透明度) */}
      {/* 2026-08-06:AI 消息 w-full 占满可用宽度 —— 原 max-w-[85%] 导致右侧 15% 留白、
          表格(如架构表)被压缩到 85% 内显示不全;表格自身 overflow-x-auto 已保证超宽可横滚 */}
      <div
        className={cn(
          isUser
            ? 'relative rounded-lg rounded-br-md bg-muted-soft px-4 py-2.5 text-foreground'
            : 'w-full text-left',
        )}
        style={isUser ? { maxWidth: 'var(--chat-user-bubble-width, 85%)' } : undefined}
      >
        {showTyping ? (
          // P0 修复(2026-08-02):TypingIndicator 加 fade-in,流式开始时平滑出现;
          // 内容区(下方 div)也加 fade-in,第一个 token 到达时平滑替换 TypingIndicator,
          <div className="animate-in fade-in-0 duration-(--duration-unified) ease-unified fill-mode-both">
            <TypingIndicator
              reasoning={m.reasoning}
              toolCalls={m.toolCalls}
              waitQuadrant={typingTurn ? 'agent' : undefined}
              waitPhase={typingTurn?.phase}
              waitSeed={typingTurn?.seed}
            />
          </div>
        ) : m.error ? (
          // D22(2026-09-19 内联立)→ O60i(2026-09-25 合一):同一张失败卡在仓里曾有**两份实现**
          // (本文件内联 + `MessageErrorCard.tsx`),且**两份都发 `message-error-card-${id}`** ——
          // 于是"页面上有这个 testid"的探针根本分不出挂的是哪一张,而组件那份带的
          // D34 三态倒计时 / D39 额度动作族 / D67 归属分型卡**永远进不了屏幕**。
          // 现在宿主唯一出口是组件;标题由宿主算完再传(回落态判 `isFallback` 的权力留在拿得到
          // 分类结果的一侧,不在卡里另起一张表)。
          <MessageErrorCard
            messageId={m.id}
            content={m.content}
            t={(key: string) => t(key)}
            titleText={errorCardTitle}
            onRetry={() => handleRetry()}
            draftPreservedText={
              failedDraft !== null
                ? resolvePersistTexts(failedDraftStatus ?? 'failed_retryable').title
                : null
            }
          >
            {errorViewFailure && (
              <>
                {/* D92(2026-09-24 接线):有后端业务错误码时按**统一分类表**取错误码行/建议动作
                    (`@ihui/shared/utils/view-failure-taxonomy`,与 MCP 面板同一张表,不另起)。 */}
                {errorCodeText && (
                  <div
                    className="break-all px-3 pb-1 font-mono text-size-caption text-muted-foreground tabular-nums"
                    data-testid={`message-error-code-${m.id}`}
                  >
                    {tFailure(VIEW_FAILURE_ERROR_CODE_KEY, { errorCode: errorCodeText })}
                  </div>
                )}
                <p
                  className="px-3 pb-1 text-label leading-relaxed text-muted-foreground"
                  data-testid={`message-error-action-${m.id}`}
                >
                  {tFailure(errorViewFailure.entry.actionKey)}
                </p>
              </>
            )}
            {/* D94 尾票(2026-09-25 接线):失败位除"标题 + 错误码 + 建议动作"外,
                产出一份**可直接对外提交的脱敏交接单**(诊断方法／已试修复／证据／界面位置四段)。
                ctx 三项全部取自本条消息的真实字段:错误原文、分类表给出的错误码、消息创建时间;
                缺哪项就留缺 —— 共享层对缺证据写"未提供",不臆造(见 handoff-package.ts:182-201)。 */}
            <HandoffPackageCard
              ctx={{
                errorMessage: m.content.replace(/^⚠\s*/, ''),
                localSignals: { errorCode: errorCodeText ?? undefined },
                occurredAt: Number.isFinite(m.createdAt)
                  ? new Date(m.createdAt).toISOString()
                  : undefined,
              }}
              data-testid={`message-handoff-${m.id}`}
            />
          </MessageErrorCard>
        ) : isUser ? (
          // D129(2026-09-29):此前这一行是 `<p className="whitespace-pre-wrap">{m.content}</p>`,
          // 不过任何解析 —— 而发送侧把附件拍平成 `![label](url)` / `<video …>` / fenced block /
          // `> 📎 label` 四种文本形态,于是用户自己上传的东西在他自己的气泡里显示成源码。
          // 2026-10-01 S15 按 V4 #87 止血步翻转:交给 UserMessageBody 拆附件渲染,
          // **正文与助手侧走同一套 MarkdownStream**(危险项天然关闭 —— 无 rehype-raw),
          // 被拒不安全/判不出的行由共享层摘出、组件按字面渲染,绝不静默消失。
          <div style={messageVars} data-message-style={messageOverride ? 'custom' : undefined}>
            <UserMessageBody
              content={m.content}
              testId={`user-message-body-${m.id}`}
              secretMaskLabels={{
                show: t('secretMaskShow'),
                hide: t('secretMaskHide'),
              }}
            />
          </div>
        ) : (
          <div
            ref={contentAreaRef}
            className={cn(
              'space-y-0 animate-in fade-in-0 duration-(--duration-unified) ease-unified fill-mode-both',
              // 2026-08-02:内容可见性切换(Eye/EyeOff)— 折叠时限高,仅显示前几行
              !contentVisible && 'max-h-20 overflow-hidden',
            )}
          >
            {/* 2026-09-19 立:上下文压缩分隔线 — 本消息生成前发生了上下文压缩
                (compaction 命名帧 → onCompaction → store setMessageCompaction 写入),
                置于消息内容区顶部(思考区之前),提示"上方历史已压缩为摘要"。 */}
            {m.compaction && <CompressionDivider compaction={m.compaction} />}
            {(m.reasoning || refsThinkingCardEligible) && (
              <ThinkingSection
                content={m.reasoning ?? ''}
                currentNode={null}
                // 2026-08-29:isStreaming 收紧为"思考进行中" — 正文开始输出后思考区
                // 立即进入已完成态(停掉"思考中..."loader / 闪烁光标 / 耗时 tick)
                isStreaming={streamingThis && !m.content}
                // 2026-08-29:正文流式期间 reasoning 交错到达 → 增长指示(脉冲光标)
                isGrowing={reasoningGrowing}
                // D64③:标题双态判定在共享层(有思考→"思考过程" / 无思考有引用→"使用了 N 个引用")
                refsCount={citationsCount}
                refsSlot={
                  refsRenderedInsideThinkingCard ? (
                    <CitationBar citations={m.citations ?? []} />
                  ) : undefined
                }
                expanded={reasoningExpanded}
                onToggle={toggleReasoning}
              />
            )}
            {/* 2026-09-13 批次 2 #17:折叠中间步骤(工具卡 + plan 步骤 + 终端任务)
                初始态由折叠策略驱动(D21,2026-09-19 立),点击组头「N 个步骤」展开后显示完整内容
                2026-09-14 修正:gate 由"仅 toolCalls"改为四类区段总数(见 stepSectionsCount)
                D21:key={foldPolicyMode} — 配置变更时重挂载,动画状态与新初始态一致 */}
            <MessageStepSections
              message={m}
              toolCallSummary={m.toolCallSummary}
              toolCalls={m.toolCalls}
              planSteps={m.planSteps}
              t={t}
              tTool={tTool}
              streamingThis={streamingThis}
              foldPolicyMode={foldPolicyMode}
              stepSectionsCount={stepSectionsCount}
              stepsHeadline={stepsHeadline}
              idleActivityHeadline={idleActivityHeadline}
              showSteps={showSteps}
              setShowSteps={setShowSteps}
              diffStats={diffStats}
              onApplyAllDiffs={onApplyAllDiffs}
              onRejectAllDiffs={onRejectAllDiffs}
              foldSummaryLine={foldSummaryLine}
              visibleToolCalls={visibleToolCalls}
              imageGallery={imageGallery}
              galleryIndexByCallId={galleryIndexByCallId}
              galleryIndices={galleryIndices}
              setGalleryIndices={setGalleryIndices}
              onApplyDiff={onApplyDiff}
              onRejectDiff={onRejectDiff}
              onApplyPartialDiff={onApplyPartialDiff}
              toolCallWindow={toolCallWindow}
              setActivityExpanded={setActivityExpanded}
              canFold={canFold}
              foldedView={foldedView}
              setFoldedView={setFoldedView}
            />
            {/* 差距⑥(2026-10-30 立):过程叙述文本段在回合终态确认后折进既有折叠载体
                (StreamGroup,与「中间步骤」同一可展开形态,不造新 UI)。
                gate:`isProcessText` ∧ 正文非空 —— 空内容消息不套折叠壳(空组头是纯噪音);
                非过程段(最终答复/游离消息)直出 `answerBody`,渲染树与接入前逐格一致。
                `active` 恒 false:过程段本身不再流式(正在流式的是本轮末条答复段),
                组头不亮"正在做"动效,与活动块纪律同一口径。 */}
            {isProcessText && m.content.length > 0 ? (
              <StreamGroup
                active={false}
                kind="narration"
                stepCount={0}
                headline={t('processNarrationGroup')}
                open={processTextOpen}
                onOpenChange={setProcessTextOpen}
                testId={`message-process-text-group-${m.id}`}
                className="mt-0"
              >
                {/* 组内左让位由 StreamGroup 一处施加(2026-11-21 收口),调用方不再套
                    STREAM_GROUP_BODY_CLASS —— 再套一份就是双倍缩进。 */}
                {answerBody}
              </StreamGroup>
            ) : (
              answerBody
            )}
            {/* #21(2026-12-03 立):流式中的实时费用徽章 —— 只有本轮正在生成的回答挂载;
                每 500ms 按「输入估算 + 已生成输出」刷新,流结束即卸载,由终态权威使用量接管。 */}
            {streamingThis && showUsage && Boolean(m.meta?.usage) && (
              <LiveUsageChip usage={m.meta?.usage} model={m.model} />
            )}
            {/* 2026-11-26 产品口径(auto 无感):自动换腿不在气泡里留交代行。
                历史消息上的 metadata.fallback 仍照旧水合进 store(排障面板/导出可用),
                只是正文区域不再向用户宣告"刚才换过模型"。 */}
            {/* G-1104168(2026-10-10 立):会话快照中断痕迹 —— 数据侧(ai-service
                conversation.py)只在有正文的取消路径落 metadata.interrupted,历史水合
                挂消息字段;词与 fallback 交代行同区(chat ns 两键),reason 缺省只渲染
                主标注。零字符取消不落泡(数据侧保证),空内容消息不会渲染出空泡。 */}
            {!isUser && m.interrupted && (
              <p
                data-testid={`message-interrupted-${m.id}`}
                className="flex items-center gap-1 px-3 pb-1 text-label text-muted-foreground"
              >
                <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
                {m.interruptReason === 'user_cancelled'
                  ? t('interruptedNoticeUserCancelled')
                  : t('interruptedNotice')}
              </p>
            )}
            {/* #11 Citations 全链路(2026-09-13 立):引用溯源条 inline 到消息正文下方。
                D64③ 起:无思考时该条已收进思考卡(同一集合只呈现一次),故此处让位。 */}
            {!refsRenderedInsideThinkingCard && m.citations && m.citations.length > 0 && (
              <CitationBar citations={m.citations} />
            )}
            {/* D34 上下文注入交代(2026-09-22 立) + D37 聚合装配查看器(2026-09-24 立):
                聚合条默认收起(计数徽章,与 D21 fold-policy 联动),点击展开逐条 kind
                本地化交代 + fullText 可展开,收编原 InjectionBar 的散列单条渲染 */}
            {m.injections && m.injections.length > 0 && (
              <ContextAssemblyBar injections={m.injections} />
            )}
            {/* D39/D108 上游重试交代:换 key / 退避重试时给一行"第 N/M 次重试,X 秒后继续" */}
            {m.retryNotice && <RetryNotice notice={m.retryNotice} />}
            {/* G-87(2026-10-29 装车):hook 执行失败 —— 数据面 `meta.hookFailures` 非空才出现。
                位置在"引用/装配/重试"交代族之后、"记忆/引导"之前:它们同属"这一轮附带发生了什么"
                的交代层,顺序按引擎生命周期(hook 在工具执行前后 → 早于记忆落库)。
                无数据时卡片自己返回 null,不占位、不常驻空卡。 */}
            {hookFailureRecords.length > 0 && <HookFailureCard records={hookFailureRecords} />}
            {/* P1 #27 记忆更新可视化(2026-09-16 立):本轮新增长期记忆「已记住」提示条。
                数据来自 done 事件 memoryUpdates(store 旁路,不落 ChatMessage 字段),
                每轮限 1 条摘要 + 计数 + 管理入口。 */}
            {memoryNoticeItems && memoryNoticeItems.length > 0 && (
              <MemoryNoticeBar items={memoryNoticeItems} />
            )}
            {/* Steer(中途引导,2026-09-19 立):流式期间用户注入的引导记录提示条。
                数据来自 SSE steer 事件回执(tool loop 边界已生效确认,store 旁路,
                不落 ChatMessage 字段),展开可回看每条引导文本预览。 */}
            {steerNotices && steerNotices.length > 0 && (
              <SteerNoticeBar notices={steerNotices} messageId={m.id} />
            )}
            {/* D115 review 结论卡:一 finding 一帧累积在 store,按 P1/P2/Nit 分组;
                点击落点由卡片自己走 IDE 出口(行级揭示经 revealAt);每条可一键派发修复。 */}
            {!isUser && reviewFindings && reviewFindings.length > 0 && (
              <div data-testid={`message-review-findings-${m.id}`}>
                <ReviewFindingsCard findings={reviewFindings} onDispatchFix={dispatchFix} />
                {fixDispatchFinding && (
                  <DispatchSubagentDialog
                    open
                    onOpenChange={(next) => {
                      if (!next) setFixDispatchFinding(null)
                    }}
                    preset={buildFixDispatchPreset(fixDispatchFinding)}
                  />
                )}
              </div>
            )}
            {/* P3 #36 多模型并排对比(2026-09-16 立):/bestof 的 assistant 消息按
                meta.bestOfRunId 关联结果,消息流内直接渲染并排对比卡(可改选/落盘),
                不再只能切到工具面板查看;刷新后 store 映射仍在,历史消息可回看。 */}
            {!isStreaming && typeof m.meta?.bestOfRunId === 'string' && (
              <BestOfCompare
                runId={m.meta.bestOfRunId}
                onAdopt={(content) => {
                  chatStore.getState().addMessage({
                    role: 'assistant',
                    content,
                    model: m.model,
                  })
                }}
              />
            )}
            {/* #19 + #20 流结束后:turn 级变更汇总卡 + 文件引用 chip(先卡后 chips) */}
            {!isStreaming && (
              <>
                {/* P3 #39 执行轨迹即文档(2026-09-16 立):toolCalls≥2 时提供时序重演回放
                    (播放/单步/重置,每步停留按真实耗时温和加权),静态工具卡片之外的节奏视角 */}
                {!isStreaming && m.toolCalls && m.toolCalls.length >= 2 && (
                  <TraceReplay toolCalls={m.toolCalls} />
                )}
                <TurnChangesCard message={m} conversationId={conversationId} />
                <MessageFileChips toolCalls={m.toolCalls} />
              </>
            )}
            {!isUser ? (
              <>
                {/* 2026-12-18：本轮工具回执里真实涉及的智能体 → 一排可点名字（单聊直达）。 */}
                <MasterAgentLinks toolCalls={m.toolCalls} />
                <MasterDefinitionLink toolCalls={m.toolCalls} />
              </>
            ) : null}
          </div>
        )}
      </div>
      {/* D1 消息级计量徽章行(2026-09-19 立):AI 回复底部紧凑用量,无 usage 数据不渲染
          2026-11-26:不再传 fallbackModel —— 模型名对用户隐藏(计费真值仅在后台可见) */}
      {!isUser && <MessageUsageMetrics messageId={m.id} model={m.model} />}
      {/* 2026-08-02:消息交互按钮区(完全复用原项目 AIChat.vue 9 按钮 + _message-list.scss 样式)
          - 2026-08-06 修正:从气泡容器内挪到气泡外(与气泡容器同级,作为消息项子节点)
            避免被 bg-primary 包裹导致按钮显示在气泡内部
          - opacity:1 始终显示(原项目 _message-list.scss line 199-205)
          - gap:8px(原项目 .message-actions gap:8px)
          - 按钮 28x28px / 6px 圆角 / 16px 图标(原项目 --fcd-btn-size/--fcd-btn-radius/--fcd-btn-icon-size)
          - AI 消息(9按钮): Eye/EyeOff / Like / Copy / Download(条件) / Share / Code(条件) / Regenerate / Megaphone / Reply
          - 用户消息(4按钮): Copy / Edit / Reply / Delete */}
      {actionBarVisible && (
        <div className="msg-hover-reveal flex items-center gap-1">
          {/* 时间戳 — 随按钮一起 hover 显示;时间戳/用量可分别在设置页关闭 */}
          {(showTimestamps || showUsage) &&
            (() => {
              const label = formatMessageTimestamp(m.createdAt, timestampFormat) || '--'
              // 2026-09-13 批次 2 #16:消息级运行时长 + 工具调用计数
              const durationMs = m.meta?.durationMs as number | undefined
              const toolCallCount = m.meta?.toolCallCount as number | undefined
              return (
                <span
                  className="text-label text-muted-foreground shrink-0 mr-auto flex items-center gap-1"
                  data-testid={`message-timestamp-${m.id}`}
                >
                  {showTimestamps && <span>{label}</span>}
                  {showTimestamps && durationMs !== undefined && durationMs > 0 && (
                    <span className="text-muted-foreground/70">· {formatDuration(durationMs)}</span>
                  )}
                  {showTimestamps && toolCallCount !== undefined && toolCallCount > 0 && (
                    <span className="text-muted-foreground/70">
                      · {tStream('toolCallCount', { n: toolCallCount })}
                    </span>
                  )}
                  {/* W12(2026-09-13 立):AI 消息 token/成本内联徽章 `· 1.2k tok · ¥0.0034` */}
                  {showUsage && !isUser && (
                    <MessageUsageBadge usage={m.meta?.usage} model={m.model} messageId={m.id} />
                  )}
                </span>
              )
            })()}
          {showActions && (
            <MessageActionsBar
              messageId={m.id}
              isUser={isUser}
              streamingThis={streamingThis}
              isStreaming={isStreaming}
              contentLength={m.content.length}
              rating={m.rating ?? null}
              versionInfo={versionInfo}
              onSelectMessageVersion={onSelectMessageVersion}
              contentVisible={contentVisible}
              copied={copied}
              copyLabel={copyLabel}
              moreItems={moreItems}
              onToggleVisibility={() => {
                void handleToggleVisibility()
              }}
              onCopy={handleCopy}
              onRegenerate={() => {
                void handleRegenerate()
              }}
              onEdit={() => {
                void handleEdit()
              }}
            />
          )}
        </div>
      )}
      {/* AI 消息:元数据展开面板(Code 按钮切换)— 原项目 metadata 详情
            展示 promptTokens / completionTokens / totalTokens 细分。
            D35(2026-10-31):列表读面的九类过程信息只有摘要信封 ⇒ 展开时懒取全文;
            懒取失败只降级为一行占位(不抛、不白屏),下次展开可重试。 */}
      {!isUser && hasMetadata && metadataExpanded && (
        <MessageMetadata
          messageId={m.id}
          usage={m.meta?.usage}
          model={m.model}
          summarizedMetadata={summarizedMetadata}
          lazyMetadata={lazyMetadata}
          t={t}
        />
      )}

      {/* D125(2026-10-23 立):逐消息评论面板(评论开关触发)— 挂操作区之下,
          与元数据面板/问卷卡同一挂载带;conversationId 缺失时不渲染(未落库会话无处评论)。 */}
      {commentsOpen && conversationId && (
        <MessageCommentPanel
          conversationId={conversationId}
          messageId={m.id}
          onClose={() => setCommentsOpen(false)}
        />
      )}

      {/* D64 ⑤(2026-09-26 挂载):反馈问卷卡 —— 点踩后展开,挂在消息反馈位(操作区之下)。
          仅 assistant 非失败消息;判定层 shouldShowSurvey 兜底,本处不重复实现免打扰。 */}
      {!isUser && !m.error && surveyOpen && (
        <FeedbackSurveyCard
          messageId={m.id}
          context={SURVEY_ASKABLE_CONTEXT}
          onSubmit={(p) => void handleSurveySubmit(p)}
          className="mt-1 w-full"
          data-testid={`feedback-survey-${m.id}`}
        />
      )}

      {/* D22(2026-09-19 立):圈选 AI 回复入上下文 — 选中本消息文本后在尾部浮现
            「引用选中」按钮,点击把选中文本投递到输入区引用 chips(useMessageReferences)。
            置于操作按钮区之前,与 hover 操作栏解耦(选区操作时鼠标不在 hover 态也能点到)。
            D184(2026-09-29 立,对齐竞品 chatSession.selectionActions):补第二出口「作为附件添加」
            —— 选中文本包装为 .txt 附件经 ihui:add-selection-attachment 事件走附件 chip 通道
            (三档校验/上传复用 G-833 链路),两按钮共组 role=group + 选中文本操作组名。
            D180(2026-09-30 立,对齐竞品 chatSession.selectionAnnotations):补第三出口「添加批注」
            —— 选段直写 d180 批注 store,下方批注条浮现(带序号清单/悬停查看/评论/单删/全删)。 */}
      <SelectionActions
        messageId={m.id}
        hasError={Boolean(m.error)}
        isUser={isUser}
        selectionText={selectionText}
        t={t}
        onQuote={handleQuoteSelection}
        onAddAttachment={handleAddSelectionAttachment}
        onAnnotate={handleAnnotateSelection}
      />

      {/* D180(2026-09-30 立):划词批注条 — 本消息已有批注时挂在选区动作组之后(常驻,
          不依赖当前选区);批注归属 = conversationId + messageId,持久化刷新后仍可重放。 */}
      {!isUser && !m.error && (
        <SelectionAnnotationBar conversationId={conversationId ?? ''} messageId={m.id} />
      )}

      {/* 2026-08-02:社区发布对话框(Megaphone 按钮触发)— 原项目 publishToCommunity */}
      {!isUser && publishDialogOpen && (
        <CommunityPublishDialog
          open={publishDialogOpen}
          onOpenChange={setPublishDialogOpen}
          content={plainTextForClipboard(m.content)}
          images={messageImages}
        />
      )}
      {/* 2026-09-12 立(修复 D9):Checkpoint/Rewind 面板(RotateCcw 按钮触发)。
          面板为纯内容组件 + 自带网络调用,故用项目既有 Dialog 包裹;无 checkpoint 时面板显示空态。 */}
      {!isUser && rewindDialogOpen && (
        <Dialog open onOpenChange={setRewindDialogOpen}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>{tAiChat('checkpoint.title')}</DialogTitle>
            </DialogHeader>
            <CheckpointRewindPanel sessionId={conversationId ?? ''} />
          </DialogContent>
        </Dialog>
      )}
      {/* 2026-09-12 立(四竞品对齐 P0-1):消息编辑 Dialog(Edit 按钮触发)。
          保存并重跑 → 派发 ihui:edit-message → MessageList → editMessageAndRerun:
          后端事务更新用户消息内容 + 删除其后消息,前端截断后以新内容流式重跑。 */}
      {isUser && editDialogOpen && (
        <MessageEditDialog
          open={editDialogOpen}
          onOpenChange={(open) => {
            setEditDialogOpen(open)
            if (!open) setEditDraft('')
          }}
          draft={editDraft}
          onDraftChange={setEditDraft}
          rollbackFiles={editRollbackFiles}
          onRollbackChange={setEditRollbackFiles}
          onSave={handleEditSave}
          canSave={!!editDraft.trim() && editDraft.trim() !== m.content && !isStreaming}
          hasFileChangesAfter={hasFileChangesAfter}
          messageId={m.id}
          t={t}
        />
      )}
      {/* 票64(2026-10-18 立):AI 消息编辑 Dialog(保存为新版本)。
          保存 → 派发 ihui:edit-ai-message → MessageList → editAiMessageAsVersion:
          服务端在版本族里落新 sibling,原版本保留可切换;不重跑、不截断后续消息。 */}
      {!isUser && !isSystem && aiEditDialogOpen && (
        <MessageAiEditDialog
          open={aiEditDialogOpen}
          onOpenChange={(open) => {
            setAiEditDialogOpen(open)
            if (!open) setAiEditDraft('')
          }}
          draft={aiEditDraft}
          onDraftChange={setAiEditDraft}
          onSave={handleAiEditSave}
          canSave={!!aiEditDraft.trim() && aiEditDraft.trim() !== m.content && !isStreaming}
          messageId={m.id}
          t={t}
        />
      )}
    </div>
  )
})

export { MessageItem }
export type { MessageItemProps }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
