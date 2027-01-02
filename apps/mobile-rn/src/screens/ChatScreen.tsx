// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

/**
 * ChatScreen — AI 对话社区主屏 (mobile-rn 端)
 *
 * 1:1 复刻历史 Uniapp ai_index.vue 核心结构:
 * - 顶部 NavBar:菜单入口(打开 Drawer)+ 标题"智汇AI"+ 加入按钮(二维码弹窗)
 * - 输入区:2026-12-23 移除输入框上方 7 种模型类型横滑旧按钮行(对齐 Web 主输入框);
 *   模型统一从输入框模型钮进入全量模型列表;输入框上方展示「帮我批改这份作业」快捷提示词按钮。
 * - Material 卡片区:当前对话引入的素材(materialCards),横向卡片 + 关闭按钮(对齐 Uniapp materialCards)
 *   素材库浏览弹窗(「我的创作」,来源:「+」面板主入口行 / source-handle 面板「素材库」项)
 *   用现有 MaterialList 组件(分类 tab + 网格),不支持删除;
 *   materialCards 是"引入到输入区的素材",需删除,故自定义实现。在注释中说明分工。
 * - 消息列表:FlatList 渲染气泡(user 右 / assistant 左),保留 streamChat 流式逻辑
 * - 底部输入区:输入框 + 语音 + 图片(自定义)+ 功能开关 chip 行(对齐 Uniapp ToggleButtonGroup)
 *   + BottomActionBar(发送 + 模型列表,承载 send-message / show-model-list 事件)
 * - 二维码弹窗 + 分享领智汇值弹窗(Modal)
 * - Drawer 集成(H3 重建版,管理 visible 状态)
 *
 * BottomActionBar 30+ 事件回调已全部接线:send-message/toggle-voice-input/
 * toggle-super-agent/toggle-super-agentfu/toggle-mcp/toggle-knowledge-base/
 * toggle-permanent-memory/showModelConfig/show-model-list/remove-image/update:prompt/
 * function-handle/source-handle/icon-click/start-long-press/end-long-press/
 * input-click/start-voice-animation/stop-voice-animation/modelConfigChange/
 * keyboard-show/keyboard-hide。
 *
 * 平台独占:仅 mobile-rn 端,不涉及其他端。
 */
import BlockLoading from '../components/common/Loading'
import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import { mapMyCreationItem, formatDetailValue } from '../lib/creation-item'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useTheme } from '../context/ThemeContext'
import { toDrawerConversationItem } from '../lib/conversation-drawer-item'
import { useAudioPlayer } from '@/platform/audio'
import * as DocumentPicker from '@/platform/document-picker'
import { File, Paths } from '@/platform/fs'
import {
  BackHandler,
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native'
import { AgentCanvasScreen } from './AgentCanvasScreen'
import { AppModal } from '../components/common/AppModal'
import { ListDialog } from '../components/common/ListDialog'
import type { FlatList } from 'react-native'
import * as MediaLibrary from '@/platform/media-library'
import { captureRef } from 'react-native-view-shot'
import { useIsFocused, useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import type { RootNav } from '../navigation/root-nav'
import { tokens } from '../theme/active-tokens'
import { prepareOutbound } from '../lib/on-device/facade'
// 账号级 AI 回复风格(2026-12-05):与 Web 同一份编译器、同一份云端快照。
// 启动预热一次, 发送时同步取(不 await, 不拖慢首字)。
import { getAiStyleDirective, warmAiStyleConfig } from '../lib/ai-style'
import { dialogContentHeightStyle } from '../lib/dialog-geometry'
import { resolveWebAssetUrl } from '../lib/web-asset-url'
import {
  BookOpen,
  Bot,
  Download,
  Link,
  type LucideIcon,
  MessageSquare,
  Mic,
  MonitorSmartphone,
  Paperclip,
  PenLine,
  QrCode,
  RefreshCw,
  Search,
  Star,
  Trash2,
  Volume2,
  Workflow,
  X,
} from 'lucide-react-native'
import {
  batchOperateConversations,
  claimShareFirstReward,
  compactConversation,
  createChatSessionHandoff,
  createConversation,
  deleteAgent,
  deleteConversation,
  fetchChatModels,
  fetchTextToSpeechAudio,
  formatSSEError,
  getAgents,
  getMessages,
  getModelContextCapacity,
  regenerateConversation,
  normalizeContextLength,
  getMyCreation,
  getMyCreationDetail,
  getShareFirstStatus,
  getTokenBalance,
  getWorkspacePermissionDefault,
  groupChatModelsByScope,
  hasPersonalPoolModels,
  listConversations,
  poolScopeForModelId,
  postSessionGoal,
  rateChatMessage,
  resolveFileUrl,
  sendMessage as persistChatMessage,
  setMessageFlags,
  steerChatStream,
  streamChat,
  uploadFileMultipart,
  type Agent,
  type LlmModel,
  type MessageRating,
  type MyCreationType,
} from '@ihui/api-client'
import { formatModelDisplayLabel } from '@ihui/shared/chat/model-picker'
import { mediaKindOfModel, mediaToolNameOfKind } from '@ihui/shared/chat/media-model'
import { executeMediaModelChat } from '../lib/media-model-chat'
import { appendFlowQuote } from '@ihui/shared/chat/flow-canvas-model'
import { projectActiveMessages } from '@ihui/shared/chat/message-version-family'
import { buildVersionInfoByMessageId } from '@ihui/shared/chat/message-version-family-index'
import { AI_MARKING_QUICK_PROMPT } from '@ihui/shared/constants/edu-marking-quick-prompt'
// D136(2026-10-01 立, 承 V4 #94/D84):高危工具审批 —— 面板 + 常驻待审批胶囊, // 三档 once/session/always 逐档对齐 web(tool-approval-dialog.tsx), 默认 once 最小特权。
import { useToolApprovalQueue } from '../components/ai/ToolApprovalSheet'
// D77(承 G-106):业务表单卡 RN 腿 —— 投影与判定全部走 @ihui/shared, 端内只负责 RN 形态。
import { useBusinessFormQueue } from '../components/ai/BusinessFormSheet'
// D38(承 G-42):队列交互宿主 —— 排队/撤回/编辑/重排 + 每条独立「引导」。
// 判定复用 @ihui/shared(queueInteractionPerms/interactionAllowed/planQueuedSteer/
// reorderQueue/applyQueueEdit), 端内不另立第二套判定;
// 组件形态对齐 web queue-interaction-bar.tsx(hover → 按压态, 拖拽 → ↑/↓ 重排)。
import { QueueInteractionBar } from '../components/ai/QueueInteractionBar'
import { planQueuedSteer, steerCapabilityOf } from '@ihui/shared/chat/steer-admission'
import { applyQueueEdit, reorderQueue } from '@ihui/shared/chat/queue-interactions'
// 差距①第 ① 腿:发送准入回执的稳定输入 ID —— 生成的唯一实现在共享层, 端内不造第二源。
import { createInputId } from '@ihui/shared/chat/send-admission'
import {
  HOOK_FAILURES_NAMESPACE,
  hookFailureView,
  readHookFailureEvent,
} from '@ihui/shared/chat/hook-failures'
// 2026-11-13:提问答复闭环 —— 传输走 api-client 统一封装(RN 无原生 fetch, 必须经 transport), // 判据走共享层三档归宿(与 web / miniapp / extension / cli 同一份)。
import { postQuestionAnswerResponse } from '@ihui/api-client'
import {
  buildLegacyAnswerText,
  interpretQuestionResponse,
  toggleOptionSelection,
} from '@ihui/shared/chat/question-response'

import { apiFailureToText, logger, toFriendlyOr, UPLOAD_DOCUMENT_MIMES } from '@ihui/shared/utils'
import { toUserFriendlyMessage } from '@ihui/shared'
// 按子路径取:RN 的 vitest 把 `@ihui/shared/utils` 父别名指向测试替身, 父入口取不到本模块
import { resolveEffectiveContextLimit } from '@ihui/shared/utils/context-window-tiers'
import { createUuidV4 } from '@ihui/shared/utils/client-id'
import { isMaxTokensTruncatedFinishReason } from '@ihui/shared/utils/finish-reason'
import { formatZhihui } from '@ihui/shared/utils/format'
import { publicModelLabel } from '@ihui/shared/model-vendor'
// D3(2026-11-12 修"RN 流式逐 token 全量 setState 卡顿"):打字机合帧泵三端同源(同一条子路径纪律)
import { createSmoothDeltaBatcher } from '@ihui/shared/utils/smooth-delta-batcher'
import type { SmoothDeltaBatcher } from '@ihui/shared/utils/smooth-delta-batcher'
import type { ChatMessage, CompactBoundary, ContextLedger } from '@ihui/shared'
import {
  MODEL_CATEGORY_META,
  isConversationalCategory,
  normalizeCategory,
} from '@ihui/shared/constants/model-catalog'
import {
  applyStreamError,
  isErrorTurn,
  resendTargetText,
  conversationMetaLedger,
  subscribeConversationMeta,
  getConversationMetaVersion,
} from '@ihui/shared/chat'
import { Button, CloseButton, badgeBox, badgeTextStyle, cardSurface } from '@ihui/ui-native'
import type { ModelConfigType } from '@ihui/ui-native'
import {
  ChatScreen as SharedChatScreen,
  ChatCollapsibleCard,
  ChatCompactionBanner,
  ContextUsagePanel,
  ErrorState,
  FlowVersionSwitcher,
  HeaderIconButton,
  type ChatScreenMessage,
  type ChatScreenModel,
} from '@ihui/rn-app'
import { NavBar } from '../components/NavBar'
import { AgentSelector } from '../components/chat/AgentSelector'
import { ChatSearchModal } from '../components/chat/ChatSearchModal'
import { TurnTraceSheet, TurnTraceStrip } from '../components/chat/TurnTraceSheet'
import { StreamInspectorSheet } from '../components/chat/StreamInspectorSheet'
import { GoalBanner, GoalCard } from '../components/chat/GoalCard'
import { useChatGoal } from '../hooks/use-chat-goal'
import { NotesPanel } from '../components/chat/NotesPanel'
import { QuickNotesOverlay } from './QuickNotesScreen'
import { composeInsertText } from '@ihui/shared/stores'
import { createVoiceSession, closeVoiceSession, turnVoiceSession } from '../lib/engine-voice'
import useVoiceRecorder from '../hooks/use-voice-recorder'
import { ImageAnnotator } from '../components/chat/ImageAnnotator'
import { VoicePanel } from '../components/chat/VoicePanel'
import {
  ChatMessageItem,
  type ChatScreenMessageWithReasoning,
} from '../components/chat/ChatMessageList'
// 多端一致聊天滚动淡出(2026-11-10, 与 Web 端同规格:视口上下沿各一条 24px 纯渐变)
import {
  ChatScrollFades,
  attachScrollFadesToFlatList,
  readFlatListScrollMetrics,
  useChatScrollFades,
  type ScrollFadeMetrics,
} from '../components/chat/ChatScrollFades'
import { ShareRewardDialog } from '../components/ShareRewardDialog'
import { NavChrome } from '../components/NavChrome'
// 会话失效出口唯一实现:401 流与 SSE auth 错误都必须走它(不落登出标记), 见 stores/auth-store.ts
import { expireAuth, useAuthStore } from '../stores/auth-store'
import { navigateTo } from '../navigation/navigation-ref'
// G-166:交代区(RN 端共享组件)—— 引用来源 + 本轮上下文注入, 与 AI 助手聊天页同一实现
// D135(承 V4 #93):任务进度状态条 —— 执行帧折叠结果的可读出口, 与 AI 助手聊天页同一组件
import { TaskStatusBar } from '../components/ai/TaskStatusBar'
import {
  appendCitationFrames,
  applyAssistantExecutionFrame,
  applyInjectionFrame,
  appendSteerFrames,
  buildAssistantExecutionViz,
  foldElementPackFrames,
  readAssistantExecutionVizFromMetadata,
  readSteerAppliedFromMetadata,
  type AssistantExecutionFrame,
  type AssistantExecutionViz,
  type SteerNotice,
  type SubagentReplayItem,
} from '../utils/chat-render-model'
import { parseElementPackFrames } from '@ihui/shared/chat/element-pack-history'
import { type BottomActionBarIconType } from '../components/BottomActionBar'
import { ChatInputBar } from '../components/chat/ChatInputBar'
import { McpStatusStrip } from '../components/McpStatusStrip'
// 对齐 Uniapp ai_index2.vue 行 117-131:对话页顶部「查看卡片」折叠区(智汇值卡)
import IntelligentAssistant from '../components/IntelligentAssistant'
import MaterialList, { type MaterialCategory, type MaterialItem } from '../components/MaterialList'
import { Drawer, type DrawerConversationItem, type DrawerTab } from '../components/Drawer'
import { ModelConfigDialog, type ModelConfig } from '../components/ModelConfigDialog'
import { changedModelConfigKeys, resolveModelConfig } from '../lib/model-config'
import { MATERIAL_DETAIL_FIELDS } from '../lib/material-detail-fields'
import { useModelConfigStore } from '../stores/model-config-store'
import { PanelLeftRounded } from '../components/PanelLeftRounded'
import { ModelScopeSwitch, type ModelListItem } from '../components/ModelPickerList'
import { ModelPickerDialog } from '../components/ModelPickerDialog'
import { buildRnModelPickerItems, pickDefaultRnChatModel } from '../lib/model-catalog-picker'
import { ContextLimitAxis } from '../components/ContextLimitAxis'
import { ReasoningEffortAxis } from '../components/ReasoningEffortAxis'
import type { AgentListItem } from '../components/AgentList'
import { BottomPops, appAlert } from '../components/BottomPops'
import { FloatBox, type FloatBoxType } from '../components/FloatBox'
import { NoticeLog, appendNotice, type ChatNotice } from '../components/chat/NoticeLog'
// 留痕的持久化编解码在 shared(与 web 同一份契约), 存储落到本端 AsyncStorage
import {
  clearNoticeLog,
  loadNoticeLog,
  mergeNotices,
  noticeLogStorageKey,
  placeNotices,
  saveNoticeLog,
} from '@ihui/shared/chat/notice-log'
import { noticeLogStorage } from '../lib/notice-log-storage'
import { useAuth } from '../context/AuthContext'
import { useChatInput } from '../hooks/useChatInput'
// D153b / D154(2026-09-30 立)per-user 广播消费面:会话元数据覆盖 + MCP 状态行。
// 跨端判据在 @ihui/shared/chat/user-broadcast-store, 本端只做接线与 FloatBox 提示出口适配。
import { useUserBroadcastSync } from '../hooks/use-user-broadcast-sync'
import { useChatDraftSync } from '../hooks/use-chat-draft-sync'
// 共享屏空态「问 AI」待发提示槽(2026-12-08):App.tsx 注册的 opener 写入, ChatScreen 消费
import {
  getPendingAskVersion,
  subscribePendingAsk,
  takePendingAskPrompt,
} from '../lib/ai-ask-pending'
// 票 #71(2026-10-31):chat 消息面广播 → 共享 store → 本页消息列表。
// 幂等/四态裁定在 @ihui/shared/chat 的 chat-sync-store(本屏只订阅 + 投影, 不复制判据)。
import { useRemoteChatSyncMessages } from '../stores/chat-sync'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { DRAWER_TAB_TO_RN_TAB, mainScreenForTab } from '../navigation/tab-utils'
import { useOnDeviceIntent } from '../lib/on-device/use-on-device-intent'
import { useUiTextField } from '../lib/use-ui-text-field'
// D135:额度分档告警一行措辞(两屏共用同一份, 键挂 common.*)
import { budgetNoteText, nextBudgetLevel } from '../utils/budget-note'
// 批次 3(2026-11-06):预算硬停止 / 七类上下文账本 / 压缩边界的展示与回填。
// 查询面统一走 api-client 的 fetchApi(见 api/chat-ledger);失败静默, 不阻断聊天。
import {
  fetchLatestBudgetStop,
  fetchLatestCompactionBoundary,
  fetchLatestContextLedger,
  type ChatBudgetStopRow,
} from '../api/chat-ledger'
import { BudgetStopNotice } from '../components/chat/BudgetStopNotice'
import { ContextLedgerPanel } from '../components/chat/ContextLedgerPanel'
import { CompactionBoundaryNote } from '../components/chat/CompactionBoundaryNote'
import { useI18n, t as tStatic } from '../i18n'
import {
  resolveRoundModel,
  shouldTerminateForModelSwitch,
  terminateActiveStream,
} from '../lib/model-switch'
import { addAnnotation, rehydrateSelectionAnnotations } from '../lib/selection-annotations-store'
import { formatSlashHelp } from '../lib/slash-commands'
import { rpx } from '../utils/rpx'
import { parseMessageContent } from '../utils/message-parse'
import { API_BASE_URL } from '../lib/config'

import {
  DISPLAY_GLYPH_SIZES,
  STROKE_WIDTH,
  ICON_SIZES,
  rnGeometry,
  rnSpacing,
  rnSpacingFor,
  rnType,
  FONT_WEIGHTS,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { ELEVATION_STEPS } from '@ihui/design-tokens'
import type { OnToast } from '@ihui/types'
import {
  AppImage,
  Input,
  KeyboardAware,
  log,
  OptionChip,
  Tappable,
  openExternal,
  ShareGlyph,
} from '@ihui/ui-native'
import { useHostPorts } from '../host/use-host-ports'
import { useShare } from '../share/share-service'
import { isHttpShareUrl } from '@ihui/shared/share'

import { copyText } from '../lib/clipboard-copy'
import { ensureAlbumPermission } from '../lib/album-permission'
// ── 类型定义(强类型,禁用 any) ──

/** 素材卡片(对齐 Uniapp materialCards,引入到输入区的素材,支持删除) */
interface MaterialCard {
  id: string
  /** 1文本 2图片 3视频 4音频(对齐 Uniapp materialCards.type) */
  type: 1 | 2 | 3 | 4
  title: string
  content?: string
  imageList?: string[]
  videoUrl?: string
  audioUrl?: string
  posterUrl?: string
}

// 确认弹层:已统一走共享 appAlert(见 components/BottomPops 的 AppConfirmHost),本屏不再自维护状态。

/** 底部上滑面板列表项配置(对齐 Uniapp function-handle / source-handle 子组件)。
 * function-handle 提供 6 项 AI 功能(切换模型/清空/导出/分享/转语音/收藏);
 * source-handle 提供 4 项知识来源(素材库/网页链接/文件上传/历史对话)。
 */
interface PanelItem {
  key: string
  label: string
  Icon: LucideIcon | typeof ShareGlyph
  onPress: () => void
}

// ── 转换函数 ──

// steerNotices 是端内瞬时态:@ihui/shared ChatMessage 无此字段(types 包只读不扩),
// 交集类型承载(live 由 onSteer 累积,历史由 metadata.steerApplied 读回)
type ChatMessageWithSteer = ChatMessage & {
  /** 历史行真实库 id（无 `-${idx}` 显示后缀）；live 行缺省即 m.id */
  flagTargetId?: string
  steerNotices?: SteerNotice[]
  /** D64⑤ 历史回放:metadata.elementPack 读回后的归并视图(流式消息无此字段) */
  elementPack?: SubagentReplayItem[]
  /** 历史/远端同步的执行面快照;渲染统一走 executionVizById,该字段只作投影源。 */
  executionViz?: AssistantExecutionViz
}

/** send() 的重新生成模式：不追加新用户消息，新回复按版本族 sibling 坐标入族。 */
interface SendOptions {
  regenerateVersion?: { rootId: string; siblingIndex: number }
}

/** 版本族判定统一用服务端真实消息 id（RN 历史行显示 id 带 `-${idx}` 后缀）。 */
const versionRawIdOf = (m: ChatMessage): string => (m as ChatMessageWithSteer).flagTargetId ?? m.id

/**
 * D135(承 V4 #93)交互帧的承接形状(契约见 api-client StreamChatOptions.onQuestion)。
 *
 * 2026-12-14(对齐 Web 提问卡):补 `header / expiresAt / recommendedOptionId /
 * recommendedReason / questions[]`,与 api-client 的 onQuestion 形状逐字同族。
 * 多题批非空时按子题逐题渲染,提交 `answers[]` 与 questions 同序(单题走旧形状)。
 */
interface PendingSubQuestion {
  id: string
  prompt: string
  header?: string
  options: Array<{ id: string; label: string; description?: string }>
  allowMultiple: boolean
  recommendedOptionId?: string
  recommendedReason?: string
}

interface PendingQuestionEntry {
  questionId: string
  prompt: string
  options: Array<{ id: string; label: string; description?: string }>
  allowCustom: boolean
  allowMultiple: boolean
  /** 卡片小标题(新帧可选) */
  header?: string
  /** 答复截止时间(ISO 字符串或毫秒时间戳,新帧可选) */
  expiresAt?: string | number
  /** 模型推荐项 id(默认预选 + 黑「推荐」徽章;到点服务端自动采纳它继续) */
  recommendedOptionId?: string
  recommendedReason?: string
  /** 多题批(新帧可选;非空时逐题渲染) */
  questions?: PendingSubQuestion[]
  /** 阻塞式提问所属的 ai-service 流会话 id(投答复用) */
  sessionId?: string
}

interface PendingFormEntry {
  requestId: string
  kind: string
  fieldCount: number
}

/** 单题作答草稿(多题批每题一份,键 = 子题 id) */
interface QuestionDraft {
  selectedIds: string[]
  customText: string
}

/**
 * 子题归一(单题也走同一形状):渲染与提交只有一条路径 —— 单题特判另写一套正是
 * 上一代"单题能答、多题看不见"的成因。
 */
function subQuestionsOf(q: PendingQuestionEntry): PendingSubQuestion[] {
  if (q.questions?.length) return q.questions
  return [
    {
      id: q.questionId,
      prompt: q.prompt,
      header: q.header,
      options: q.options,
      allowMultiple: q.allowMultiple,
      recommendedOptionId: q.recommendedOptionId,
      recommendedReason: q.recommendedReason,
    },
  ]
}

/** 合法推荐项判定(推荐 id 必须真的落在选项里,否则不预选也不承诺自动采纳) */
function validRecommendedIdOf(sub: PendingSubQuestion): string | null {
  if (!sub.recommendedOptionId) return null
  return sub.options.some((o) => o.id === sub.recommendedOptionId) ? sub.recommendedOptionId : null
}

/** 初始草稿:有推荐就默认预选推荐项(只预选、不自动提交 —— 用户仍可改选或自定义) */
function buildInitialDrafts(subs: PendingSubQuestion[]): Record<string, QuestionDraft> {
  const drafts: Record<string, QuestionDraft> = {}
  for (const sub of subs) {
    const recommended = validRecommendedIdOf(sub)
    drafts[sub.id] = { selectedIds: recommended ? [recommended] : [], customText: '' }
  }
  return drafts
}

/** 到点自动采纳可用性:每道子题都有合法推荐项才算(任一缺 ⇒ 服务端不自动,卡片也不许承诺) */
function autoAdoptAvailableOf(subs: PendingSubQuestion[]): boolean {
  return subs.length > 0 && subs.every((sub) => validRecommendedIdOf(sub) !== null)
}

/** expiresAt(ISO 字符串或毫秒时间戳)→ 毫秒;非法/null ⇒ null(不进入倒计时) */
function expiresAtMsOf(raw: string | number | undefined): number | null {
  if (raw === undefined || raw === null) return null
  const ms = typeof raw === 'number' ? raw : Date.parse(raw)
  return Number.isFinite(ms) ? ms : null
}

/**
 * 提问浮层卡(2026-12-14 对齐 Web 提问卡):
 *  - 贴在输入条正上方,取项目统一浮层语言(卡底 + 强描边 + xl 投影);
 *  - 每题有合法推荐项 ⇒ 黑底白字「推荐」徽章 + 一句话理由,默认预选但**不自动提交**;
 *  - 有 expiresAt ⇒ 倒计时;可自动采纳时文案预告「到点按推荐项自动继续」;
 *  - 多题批逐题序号 + 逐题作答,提交 answers[] 与 questions 同序;
 *  - 允许自定义时每题一个输入框(只填输入框也算答完)。
 */
function QuestionDock(props: {
  question: PendingQuestionEntry | undefined
  drafts: Record<string, QuestionDraft>
  now: number
  submitting: boolean
  t: (key: string, params?: Record<string, string | number>) => string
  onChangeDraft: (subId: string, updater: (prev: QuestionDraft) => QuestionDraft) => void
  onSubmit: (question: PendingQuestionEntry, action: 'answer' | 'withdraw') => void
}) {
  const { question, drafts, now, submitting, t, onChangeDraft, onSubmit } = props
  if (!question) return null
  const subs = subQuestionsOf(question)
  const autoAdopt = autoAdoptAvailableOf(subs)
  const expiresAt = expiresAtMsOf(question.expiresAt)
  const remainingSeconds =
    expiresAt === null ? null : Math.max(0, Math.ceil((expiresAt - now) / 1000))
  const expired = remainingSeconds !== null && remainingSeconds <= 0
  const disabled = submitting || expired
  const canAnswer = subs.every((sub) => {
    const draft = drafts[sub.id]
    return Boolean(
      draft &&
      (draft.selectedIds.length > 0 ||
        (question.allowCustom && draft.customText.trim().length > 0)),
    )
  })
  // 倒计时口径与 Web 同档:>60s 说"约 N 分钟",≤60s 说"N 秒";能否自动采纳决定两种措辞
  const countdownLabel =
    remainingSeconds === null
      ? null
      : remainingSeconds > 60
        ? autoAdopt
          ? t('chat.question.expiresAdoptInMinutes', { minutes: Math.ceil(remainingSeconds / 60) })
          : t('chat.question.expiresInMinutes', { minutes: Math.ceil(remainingSeconds / 60) })
        : autoAdopt
          ? t('chat.question.expiresAdoptIn', { seconds: remainingSeconds })
          : t('chat.question.expiresIn', { seconds: remainingSeconds })
  const statusLabel = expired
    ? autoAdopt
      ? t('chat.question.statusAutoAdopting')
      : t('chat.question.statusTimeout')
    : t('chat.question.waitingForAnswer')
  return (
    <View style={styles.questionDock} testID="chat-question-dock">
      <View style={styles.questionDockHead}>
        <View style={styles.questionDockDot} />
        <Text style={styles.questionDockStatus} numberOfLines={1}>
          {statusLabel}
        </Text>
        {question.header ? (
          <Text style={styles.questionDockHeader} numberOfLines={1}>
            {question.header}
          </Text>
        ) : null}
      </View>
      <ScrollView
        style={styles.questionDockScroll}
        contentContainerStyle={styles.questionDockBody}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {subs.map((sub, index) => {
          const draft = drafts[sub.id] ?? { selectedIds: [], customText: '' }
          const recommendedId = validRecommendedIdOf(sub)
          const customOnly = sub.options.length === 0
          return (
            <View key={sub.id} style={styles.questionSubBlock}>
              {subs.length > 1 ? (
                <Text style={styles.questionIndex}>
                  {t('chat.question.questionIndex', { index: index + 1, total: subs.length })}
                </Text>
              ) : null}
              <Text style={styles.questionPrompt}>{sub.prompt}</Text>
              {sub.recommendedReason ? (
                <Text style={styles.questionReason}>
                  {`${t('chat.question.recommendedReasonLabel')}${sub.recommendedReason}`}
                </Text>
              ) : null}
              {sub.options.map((opt) => {
                const checked = draft.selectedIds.includes(opt.id)
                return (
                  <OptionChip
                    key={opt.id}
                    disabled={disabled}
                    selected={checked}
                    role="button"
                    variant="outline"
                    palette={{
                      activeBg: tokens.surface.muted,
                      activeBorder: tokens.line.selected,
                      inactiveBg: 'transparent',
                      inactiveBorder: tokens.line.container,
                    }}
                    onPress={() =>
                      onChangeDraft(sub.id, (prev) => ({
                        ...prev,
                        selectedIds: toggleOptionSelection(
                          prev.selectedIds,
                          opt.id,
                          sub.allowMultiple,
                        ),
                      }))
                    }
                    style={styles.questionOption}
                    label={
                      <View style={styles.questionOptionBody}>
                        <View style={styles.questionOptionRow}>
                          <Text style={styles.questionOptionText}>{opt.label}</Text>
                          {recommendedId === opt.id ? (
                            <View style={styles.questionBadge}>
                              <Text style={styles.questionBadgeText}>
                                {t('chat.question.recommended')}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        {opt.description ? (
                          <Text style={styles.questionOptionDesc}>{opt.description}</Text>
                        ) : null}
                      </View>
                    }
                  />
                )
              })}
              {sub.options.length > 1 ? (
                <Text style={styles.questionHint}>
                  {sub.allowMultiple
                    ? t('chat.question.multiSelectHint')
                    : t('chat.question.selectHint')}
                </Text>
              ) : null}
              {question.allowCustom ? (
                <Input
                  plain
                  value={draft.customText}
                  onChangeText={(text) =>
                    onChangeDraft(sub.id, (prev) => ({ ...prev, customText: text }))
                  }
                  editable={!disabled}
                  placeholder={
                    customOnly
                      ? t('chat.question.customOnlyPlaceholder')
                      : t('chat.question.customPlaceholder')
                  }
                  placeholderTextColor={tokens.text.medium}
                  style={styles.questionCustom}
                  multiline
                  textAlignVertical="top"
                />
              ) : null}
              {!canAnswer && subs.length > 1 ? (
                <Text style={styles.questionHint}>{t('chat.question.answerAllHint')}</Text>
              ) : null}
            </View>
          )
        })}
      </ScrollView>
      <View style={styles.questionActions}>
        <Button
          variant="default"
          size="xs"
          onPress={() => onSubmit(question, 'answer')}
          disabled={disabled || !canAnswer}
          accessibilityState={{ disabled: disabled || !canAnswer }}
          accessibilityRole="button"
        >
          <Text style={styles.questionSubmitText}>
            {submitting ? t('chat.question.submitting') : t('chat.questionSubmit')}
          </Text>
        </Button>
        <Button
          variant="ghost"
          size="xs"
          onPress={() => onSubmit(question, 'withdraw')}
          disabled={submitting}
        >
          {t('chat.question.withdraw')}
        </Button>
        {countdownLabel ? <Text style={styles.questionCountdown}>{countdownLabel}</Text> : null}
      </View>
    </View>
  )
}

const toChatScreenMessage = (m: ChatMessageWithSteer): ChatScreenMessageWithReasoning => ({
  id: m.id,
  role: m.role as 'user' | 'assistant',
  content: m.content,
  // 票64:标记时刻与"不含显示后缀的真实 id"一并透传 —— 少了这一对,live 帧刷新前
  // 那两把标记在本屏就是隐形的(与本屏 reasoning/citations 的透传纪律同型)。
  pinnedAt: m.pinnedAt ?? null,
  bookmarkedAt: m.bookmarkedAt ?? null,
  flagTargetId: m.flagTargetId ?? m.id,
  parentMessageId: m.parentMessageId ?? null,
  siblingIndex: m.siblingIndex ?? null,
  // 推理过程随消息一起透传(历史/流式消息均可能带 reasoning,渲染思考过程展开块用)
  reasoning: m.reasoning,
  // G-166:交代字段同样透传(历史消息由 metadata 水合,流式消息由 SSE 回调累积)
  citations: m.citations,
  injections: m.injections,
  // D106:steer 交代透传 —— 不透传则 live 帧(映射发生在 onSteer 落 state 之后)与
  // 历史读回都在本屏静默丢失
  steerNotices: m.steerNotices,
  // D64⑤:元素包历史回放透传(历史消息由 metadata.elementPack 归并,流式消息无)
  elementPack: m.elementPack,
  // 流式无限画布透传:时间、思考/工具与失败标记在节点框里分别成框。
  error: m.error,
  errorCode: m.errorCode,
  createdAt: m.createdAt,
  toolCalls: m.toolCalls,
})

const toChatScreenModel = (m: LlmModel): ChatScreenModel => ({
  id: m.id,
  name: publicModelLabel(m.name),
  provider: m.provider,
  context_length: m.context_length,
  input_price: m.input_price,
})

// ── 常量 ──

/** 素材库分类(对齐 Uniapp MaterialList 的 4 tab:文本/图片/视频/音频) */
const MATERIAL_CATEGORY_KEYS: readonly MaterialCategory[] = [
  { key: 'text', label: 'chat.assetCatText' },
  { key: 'image', label: 'chat.assetCatImage' },
  { key: 'video', label: 'chat.assetCatVideo' },
  { key: 'audio', label: 'chat.assetCatAudio' },
] as const

/** 素材分类 tab → getMyCreation API type(对齐 Uniapp getMaterialApiType:
 *  agent=智能体创作(文本)/plugin=插件(图片)/workflow=工作流(视频);audio 无对应类型 → null 空态) */
const materialApiTypeForCategory = (key: string): MyCreationType | null => {
  switch (key) {
    case 'text':
      return 'agent'
    case 'image':
      return 'plugin'
    case 'video':
      return 'workflow'
    case 'audio':
      return null
    default:
      return null
  }
}

/** 文件上传支持类型徽章(P1.5,expo-document-picker 已装,DocumentPicker + uploadFileMultipart 真实上传) */
const FILE_TYPE_BADGES: readonly string[] = ['PDF', 'Word', 'Excel', 'TXT'] as const

/**
 * 录音时长与 message-parse 的时长位同宽(最多 3 位整数)。
 * 更长的尾巴会留在正文里,气泡旁边多出一截纯文本。
 */
const VOICE_DURATION_MAX_SEC = 999

/** 与 VOICE_MARKER_RE 同一组扩展名:没有它,标记不会被切成 audio 段。 */
const REPLAYABLE_AUDIO_EXT_RE = /\.(?:m4a|mp3|wav|aac|ogg|opus)(?:$|\?)/i

/**
 * 把已上传录音收成这条屏已经会渲染成语音气泡的正文。
 *
 * RootNavigator 的 `autoSendVoice` 契约是 `{ url, durationSec }`,渲染出口是
 * `parseMessageContent` 的 audio 段(ChatMessageList → VoiceBubble,对方点得开、听得见)。
 * 裸拼接 `[语音] ${url} ${durationSec}` 在相对路径、无音频扩展名、非整数时长时
 * 整段留在 text 里,对方看到的是纯文本。收不成唯一 audio 段就返回 null,
 * 调用方不得把这段原文当文本消息发出。
 */
function voiceBubbleContent(url: string, durationSec: number): string | null {
  const playUrl = replayableAudioUrl(url)
  if (!playUrl) return null
  const sec = voiceDurationSec(durationSec)
  const content = `[语音] ${playUrl} ${sec}`
  const segs = parseMessageContent(content)
  const audio = segs.length === 1 ? segs[0] : undefined
  if (!audio || audio.type !== 'audio') return null
  if (audio.url !== playUrl || audio.durationSec !== sec) return null
  return content
}

function replayableAudioUrl(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed || /\s/.test(trimmed)) return null
  const absolute = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : trimmed.startsWith('/')
      ? `${API_BASE_URL.replace(/\/$/, '')}${trimmed}`
      : null
  if (!absolute || !REPLAYABLE_AUDIO_EXT_RE.test(absolute)) return null
  return absolute
}

function voiceDurationSec(durationSec: number): number {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return 0
  return Math.min(VOICE_DURATION_MAX_SEC, Math.round(durationSec))
}

// DrawerTab 中 home/ai/mine 是 MainStack 路由(走 Main navigator);
// square/share 是 RootStack 路由(直接 navigate,见 handleDrawerNavigate)。

// ── ChatScreen 组件 ──

export function ChatScreen() {
  const { resolvedTheme } = useTheme()
  const { t, locale } = useI18n()
  // 账号级回复风格预热(2026-12-05):进聊天页拉一次云端外观快照(内存+本地缓存),
  // 之后的每一轮发送都用同步值拼 extraBody,不在发送链上等网络。
  useEffect(() => {
    void warmAiStyleConfig()
  }, [])
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>()
  const { onNavigate, onToast } = useHostPorts()
  const share = useShare()
  const route = useRoute<RouteProp<RootStackParamList, 'Chat'>>()
  const rootNav = navigation.getParent<RootNav>()
  const { user: authUser, token: authToken } = useAuth()
  // 录音不可用 → toast(showToast 定义在本函数后段,经 ref 桥接避免顺序依赖;
  // reason→文案与 HomeScreen handleVoiceUnavailable 逐字一致,2026-10-15 web 静默失效修复)
  const voiceUnavailableBridge = useRef<
    ((reason: 'permission-denied' | 'record-failed', message: string) => void) | null
  >(null)
  const handleVoiceUnavailableBridge = useCallback(
    (reason: 'permission-denied' | 'record-failed', message: string): void => {
      voiceUnavailableBridge.current?.(reason, message)
    },
    [],
  )
  const {
    inputFiles,
    isVoiceMode,
    isRecording,
    recordingDuration,
    onInputAddImage,
    onInputRemoveFile,
    onInputVoiceToggle,
    onInputVoiceStart,
    onInputVoiceEnd,
  } = useChatInput({
    onVoiceUnavailable: handleVoiceUnavailableBridge,
    // 2026-10-16 录音消息:松手 → 上传 → 发语音气泡(可回听)
    onVoiceRecorded: (uri, durationSec) => {
      void handleVoiceRecorded(uri, durationSec)
    },
  })

  // ── 弹窗/抽屉状态 ──
  const [drawerVisible, setDrawerVisible] = useState(false)
  const [chatSearchVisible, setChatSearchVisible] = useState(false)
  const [turnTraceVisible, setTurnTraceVisible] = useState(false)
  const [streamInspectorVisible, setStreamInspectorVisible] = useState(false)
  // 会话目标(ChatScreen 顶栏下的常驻目标条 + 全屏卡):/goal 本地缓存 + 服务端帧落点
  const [goalVisible, setGoalVisible] = useState(false)
  const [qrCodeVisible, setQrCodeVisible] = useState(false)
  const [shareValueVisible, setShareValueVisible] = useState(false)
  const [shareFirstReward, setShareFirstReward] = useState(0)
  const [showMaterialList, setShowMaterialList] = useState(false)
  const [materialTab, setMaterialTab] = useState<string>('text')
  // 素材库数据(getMyCreation 按分类映射 agent/plugin/workflow 我的创作,对齐 Uniapp loadMaterialContent)
  const [materialItems, setMaterialItems] = useState<MaterialItem[]>([])
  const [materialLoading, setMaterialLoading] = useState(false)
  // ── 素材详情弹窗(点击列表项「详情」→ getMyCreationDetail 按类型查询单条) ──
  const [materialDetailItem, setMaterialDetailItem] = useState<MaterialItem | null>(null)
  const [materialDetailLoading, setMaterialDetailLoading] = useState(false)
  const [materialDetailData, setMaterialDetailData] = useState<Record<string, unknown> | null>(null)
  const [materialDetailError, setMaterialDetailError] = useState<string>('')
  // 接入 ModelConfigDialog / ModelList / AgentList(对齐 Uniapp ai_index.vue 行 32/34/104)
  const [modelConfigVisible, setModelConfigVisible] = useState(false)
  const [modelListVisible, setModelListVisible] = useState(false)
  const [agentListVisible, setAgentListVisible] = useState(false)
  // ── 弹层内容高度:单一真相源 src/lib/dialog-geometry.ts ──
  // RN 0.86 Fabric 下百分比 maxHeight 不给子节点确定高度 ⇒ 内部 ScrollView / FlatList
  // 无法滚动,且 overflow:'hidden' 会把底部内容裁掉。此前只有「模型列表」补了确定高度,
  // 而比例与样式表里的百分比上限各写一份靠人工同步,改一处忘另一处即截断。
  // 现在比例、取整、height/maxHeight 配对全在那一个模块里,本屏所有弹层统一消费。
  const { height: windowHeight } = useWindowDimensions()
  const dialogHeightStyle = useMemo(() => dialogContentHeightStyle(windowHeight), [windowHeight])

  // ── 模型/对话状态 ──
  // 对话页顶部「查看卡片」折叠(对齐 Uniapp ai_index2.vue tishi_show:初始展开,点击 tishiHandle 切换)
  const [tishiShow, setTishiShow] = useState(true)
  // 智汇值卡(对齐 Uniapp ai_index2 tokenQuantity;数据源 getTokenBalance 真实余额,
  // 接口异常静默降级为 0,不阻塞页面;充值跳统一购买页充值 Tab)
  const [tokenQuantity, setTokenQuantity] = useState<number | undefined>(undefined)
  const [materialCards, setMaterialCards] = useState<MaterialCard[]>([])
  // 当前对话 DB id(Profile/Drawer 跳转加载历史对话时写入;新会话为 null → 收藏降级为本地 UI 状态)
  const [conversationId, setConversationId] = useState<string | null>(
    route.params?.conversationId ?? null,
  )
  // 模型采样参数按会话持久化：store 只存用户显式改过的键，callee 读默认 + 本会话覆盖。
  // 与 Web `useSamplingParamsStore` 同一语义（defaults / byConversation / 删除即回落）。
  const modelConfigDefaults = useModelConfigStore((s) => s.defaults)
  const modelConfigByConversation = useModelConfigStore((s) => s.byConversation)
  const setModelConfigParam = useModelConfigStore((s) => s.setParam)
  const promoteModelConfigDefaults = useModelConfigStore((s) => s.promoteToDefaults)
  const clearModelConfigConversation = useModelConfigStore((s) => s.clearConversation)
  const resetModelConfigDefaults = useModelConfigStore((s) => s.resetDefaults)
  const modelConfig = useMemo(
    () =>
      resolveModelConfig(
        modelConfigDefaults,
        conversationId ? modelConfigByConversation[conversationId] : undefined,
      ),
    [conversationId, modelConfigByConversation, modelConfigDefaults],
  )
  /** 当前会话真正显式覆盖的键；undefined/缺席 = 不向上游注入 */
  const modelConfigOverrides = useMemo(
    () => ({
      ...modelConfigDefaults,
      ...(conversationId ? modelConfigByConversation[conversationId] : undefined),
    }),
    [conversationId, modelConfigByConversation, modelConfigDefaults],
  )
  const chatGoal = useChatGoal(conversationId)
  const [prompt, setPrompt] = useState('')
  // 共享屏空态「问 AI」:待发槽的消费与**自动发送**统一在下方 sendRef 就绪后的 effect 里做
  // (2026-12-09 三端语义统一:RN 与 Web/小程序一致,拿到提示词即自动发出)。
  // I-03:输入草稿三端共享(本端 AsyncStorage 保底 + /api/chat/drafts 跨端)
  useChatDraftSync({ conversationId, value: prompt, setValue: setPrompt })
  useUiTextField({
    label: t('chat.inputPlaceholder'),
    value: prompt,
    setValue: setPrompt,
    multiline: true,
  })
  const [messages, setMessages] = useState<ChatMessage[]>([])
  // 版本切换只改读投影指针，不写库、不发请求（与 Web activeVersionByRoot / 小程序同义）。
  const [activeVersionByRoot, setActiveVersionByRoot] = useState<Record<string, string>>({})
  // 版本族判定/投影/位置索引全部来自 @ihui/shared 单一真相源；RN 显示 id 与服务端 raw id
  // 的差异在这里一次性归一，不把后缀 id 泄漏进族坐标。
  const versionRawRows = messages.map((m) => ({
    id: versionRawIdOf(m),
    parentMessageId: m.parentMessageId ?? null,
    siblingIndex: m.siblingIndex ?? null,
  }))
  const visibleRawIds = new Set(
    projectActiveMessages(versionRawRows, activeVersionByRoot).map((m) => m.id),
  )
  const visibleMessages = messages.filter((m) => visibleRawIds.has(versionRawIdOf(m)))
  const rawIdToDisplayId = new Map<string, string>()
  for (const m of messages) {
    const rawId = versionRawIdOf(m)
    if (!rawIdToDisplayId.has(rawId)) rawIdToDisplayId.set(rawId, m.id)
  }
  const versionDisplayRows = messages.map((m) => {
    const parentRawId = m.parentMessageId ?? null
    return {
      id: m.id,
      parentMessageId: parentRawId ? (rawIdToDisplayId.get(parentRawId) ?? parentRawId) : null,
      siblingIndex: m.siblingIndex ?? null,
      content: m.content,
    }
  })
  const versionInfoByDisplayId = buildVersionInfoByMessageId(versionDisplayRows)
  const handleSelectMessageVersion = useCallback(
    (rootDisplayId: string, targetDisplayId: string): void => {
      const rootMsg = messages.find((m) => m.id === rootDisplayId)
      const targetMsg = messages.find((m) => m.id === targetDisplayId)
      const rootKey = rootMsg ? versionRawIdOf(rootMsg) : rootDisplayId
      const targetKey = targetMsg ? versionRawIdOf(targetMsg) : targetDisplayId
      setActiveVersionByRoot((prev) =>
        prev[rootKey] === targetKey ? prev : { ...prev, [rootKey]: targetKey },
      )
    },
    [messages],
  )
  const [isStreaming, setIsStreaming] = useState(false)
  /** 本轮流式 assistant 消息 ID（对齐 Web streamingAssistantId，Steer 寻址与「打断并发送」许可门共用）。 */
  const [streamingAssistantId, setStreamingAssistantId] = useState<string | null>(null)
  // 消息富内容状态:代码块展开(msgId-partIndex) + 图片全屏预览(对齐 ai_index2 toggleCodeBlock/previewImage)
  const [expandedCodeBlocks, setExpandedCodeBlocks] = useState<Set<string>>(new Set())
  // 思考过程展开状态(msgId,对齐 ai_index2 thinking-process:默认收起,点击标题展开/收起)
  const [expandedThinking, setExpandedThinking] = useState<Set<string>>(new Set())
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null)
  // D114:选中 Agent 痕迹(AgentSelector「当前人格」摘要区数据源;RN 现状选中即跳 AI 助手,这里只留选中态)
  const [selectedAgentId, setSelectedAgentId] = useState<string | undefined>(undefined)
  // D43③ 语音笔记面板 / D124 图片标注编辑器(从图片全屏预览进入)
  const [notesVisible, setNotesVisible] = useState(false)
  // D03 会话内快捷笔记(文字纵切片)弹窗可见性
  const [quickNotesVisible, setQuickNotesVisible] = useState(false)
  const [annotatorUri, setAnnotatorUri] = useState<string | null>(null)
  // D126 实时语音(回合式 engine_voice):会话/回合/播放编排;面板只发按压事件,录音走 useVoiceRecorder 原始模式
  const [realtimeVoiceState, setRealtimeVoiceState] = useState<
    'idle' | 'connecting' | 'live' | 'error'
  >('idle')
  const [realtimeErrorText, setRealtimeErrorText] = useState<string | undefined>(undefined)
  const [turnBusy, setTurnBusy] = useState(false)
  const [turnNote, setTurnNote] = useState<string | undefined>(undefined)
  const realtimeSessionRef = useRef<string | null>(null)
  // 2027-01-01:只展示真实探测健康的模型,初始不再塞未验证的 FALLBACK 列表。
  const [modelsRaw, setModelsRaw] = useState<LlmModel[]>([])
  // 问 AI 待发槽等默认模型落定后再发，避免抢跑用兜底 auto/首个未校验档
  const [modelsReady, setModelsReady] = useState(false)
  // 已在 Chat 屏内点「问 AI」时导航不会重新聚焦，靠版本订阅立刻消费待发槽
  const isFocused = useIsFocused()
  const pendingAskVersion = useSyncExternalStore(subscribePendingAsk, getPendingAskVersion)
  // 2026-12-03:来源切换键。默认「平台+运营池」;个人档只显示本人号池。
  const [poolScope, setPoolScope] = useState<'personal' | 'ops'>('ops')
  // 2026-12-04 与 Web/小程序/扩展同一可见性契约:普通用户没有号池来源概念，
  // 强制运营档；来源切换键只对管理员渲染，避免普通用户看到「我的号池」。
  const isAdmin = useAuthStore((s) => (s.user?.roleId ?? 0) >= 1)
  const effectivePoolScope: 'personal' | 'ops' = isAdmin ? poolScope : 'ops'
  const models = useMemo(
    () => groupChatModelsByScope(modelsRaw, effectivePoolScope, isAdmin),
    [modelsRaw, effectivePoolScope, isAdmin],
  )
  const hasPersonalModels = useMemo(() => hasPersonalPoolModels(modelsRaw), [modelsRaw])
  // 2026-12-06:Android 键盘完整高度(含 IME 候选词条)。系统只按键区让位,
  // 候选词条会盖住输入卡工具行,所以用事件上报的 endCoordinates.height 自己抬。
  const [keyboardHeight, setKeyboardHeight] = useState(0)
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      setKeyboardHeight(e.endCoordinates.height)
    })
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])
  // 2026-12-03:首页选中的模型随导航参数带入。此前 ChatScreen 只认 conversationId,
  // 首页选了号池模型进聊天仍回落到列表第一个(平台模型),选择器与实际发送不一致。
  const [model, setModel] = useState<string>(route.params?.modelId ?? 'auto')
  // 当前模型容量与生效上下文上限:上下文选择条、发送链、用量面板共用同一份计算
  const currentModelCapacity = useMemo(() => {
    const hit = models.find((m) => m.id === model)
    return normalizeContextLength(hit?.context_length) ?? getModelContextCapacity(model)
  }, [models, model])
  // 推理强度轴：当前模型的展示名/能力位/上游声明档位与 Web reasoning-effort-input-axis 同口径
  const reasoningAxisMeta = useMemo(() => {
    if (model === 'auto')
      return { name: t('chat.modelAuto'), capabilities: undefined, efforts: undefined }
    const hit = modelsRaw.find((m) => m.id === model)
    const efforts = Array.isArray(hit?.reasoning_efforts) ? hit.reasoning_efforts : undefined
    return {
      name: formatModelDisplayLabel(hit?.name, model) || model,
      capabilities: hit?.capabilities,
      efforts,
    }
  }, [modelsRaw, model, t])
  const [modelsRefreshing, setModelsRefreshing] = useState(false)
  const effectiveContextLimit = useMemo(
    () => resolveEffectiveContextLimit(modelConfigOverrides.contextLimit, currentModelCapacity),
    [modelConfigOverrides.contextLimit, currentModelCapacity],
  )
  // 通道与来源档必须跟模型一起记:聚合行发送裸名时,不能再靠 id 回查列表。
  const [modelChannel, setModelChannel] = useState<'platform' | 'pool'>('platform')
  const [modelPoolScope, setModelPoolScope] = useState<'personal' | 'ops'>('ops')
  // ── G-403/G-225:本轮 usage 帧的 prompt 缓存两维(上下文归因面板的数据源)──
  // 三态口径与 web ring、小程序归因条同一条:数字(含 **0**)= 上游真回报;null = 没采到(未知)。
  // 渲染位不得把 null 折成 0 —— 0 是"一次都没命中"这个结论本身,不是"没量到"。
  const [latestCacheTokens, setLatestCacheTokens] = useState<{
    cacheReadTokens: number | null
    cacheWriteTokens: number | null
  }>({ cacheReadTokens: null, cacheWriteTokens: null })
  // 票 68:档位「最新值」的两个出口。modelRef 供 send() 在把 payload 交出去之前复核档位;
  // previousModelRef 供下面换档 effect 判「模型确实变了」—— 首帧与 fetchModels 回填两侧同值 ⇒ 不打断。
  const modelRef = useRef(model)
  const previousModelRef = useRef(model)
  const modelChannelRef = useRef(modelChannel)
  modelChannelRef.current = modelChannel
  const modelPoolScopeRef = useRef(modelPoolScope)
  modelPoolScopeRef.current = isAdmin ? modelPoolScope : 'ops'
  /** 手动刷新模型目录:force 绕过服务端快照,成功空目录也覆盖并切回 auto。 */
  const refreshModelCatalog = useCallback((): void => {
    setModelsRefreshing(true)
    void fetchChatModels({ force: true })
      .then((res) => {
        const list = res?.models ?? []
        setModelsRaw(list)
        const scope = effectivePoolScope
        const current = modelRef.current
        if (list.length === 0) {
          setPoolScope('ops')
          setModel('auto')
          setModelChannel('platform')
          setModelPoolScope('ops')
          return
        }
        if (current === 'auto' || list.some((m) => m.id === current || m.bare_model === current)) {
          return
        }
        const picked = pickDefaultRnChatModel(list, scope, [current])
        if (!picked) {
          setPoolScope('ops')
          setModel('auto')
          setModelChannel('platform')
          setModelPoolScope('ops')
          return
        }
        setModel(picked.id)
        setModelChannel(picked.channel ?? 'platform')
        setModelPoolScope(picked.poolScope ?? scope)
      })
      .catch(() => {
        // 失败保留当前已验证列表
      })
      .finally(() => setModelsRefreshing(false))
  }, [effectivePoolScope])
  const [agents, setAgents] = useState<Agent[]>([])

  // 输入框键盘焦点状态(handleInputFocus/handleInputBlur 维护,供 SharedChatScreen isInputFocused 等 UI 调整)
  const [inputFocused, setInputFocused] = useState(false)
  // 端侧模型(2026-11-28):输入停顿期预热意图分类,发送时同步读判据 —— 发送链零 await,
  // 不会把端侧推理的耗时加到首字延迟上;模型不可用时内部自动回落关键词。
  const onDeviceIntent = useOnDeviceIntent()
  // 功能面板/来源面板占位弹窗(对齐 Uniapp function-handle / source-handle,后续任务对接真实面板)
  const [functionPanelVisible, setFunctionPanelVisible] = useState<boolean>(false)
  // 无限画布只允许在 AI 对话屏内使用(2026-12-19):在对话屏内整屏承载画布,返回即回到对话。
  const [canvasOpen, setCanvasOpen] = useState<boolean>(Boolean(route.params?.openCanvas))
  // AI 面板默认主体形态 = 流式无限画布(与 Web AI 面板对齐);经典消息气泡仍可一键切回。
  const [flowCanvasMode, setFlowCanvasMode] = useState<boolean>(true)
  // 深链 ihui://chat?openModelPicker=1 直达模型选择弹窗(一次性参数,消费后清掉)
  useEffect(() => {
    if (!route.params?.openModelPicker) return
    setModelListVisible(true)
    navigation.setParams({ openModelPicker: undefined })
  }, [route.params?.openModelPicker, navigation])
  // 旧 AgentCanvas 路由跳进来时消费一次性参数,避免返回/切屏后再次自动打开画布。
  useEffect(() => {
    if (!route.params?.openCanvas) return
    setCanvasOpen(true)
    navigation.setParams({ openCanvas: undefined })
  }, [navigation, route.params?.openCanvas])
  // Android 物理返回键:画布打开时先退回对话,不退出 AI 对话屏。
  useEffect(() => {
    if (!canvasOpen) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setCanvasOpen(false)
      return true
    })
    return () => sub.remove()
  }, [canvasOpen])
  /** 输入区滑出面板(对齐 Uniapp isShowIcon:辅助按钮行 + 图标按钮组,默认隐藏,
   *  点输入行「+」toggle 滑出/收起;发送后自动收起) */
  const [inputPanelVisible, setInputPanelVisible] = useState<boolean>(false)
  // P1.1 转语音 Modal(语音类型选项 + 真实 TTS loading)
  const [ttsVisible, setTtsVisible] = useState(false)
  const [ttsLoading, setTtsLoading] = useState(false)
  const ttsPlayer = useAudioPlayer(null)
  // P1.2 收藏 UI 状态(Set 跟踪已收藏消息 id;有 conversationId 时调 batchOperateConversations,
  // 无对话 id 时降级为纯本地 UI 状态,见 toggleFavorite)
  const [favoritedMessageIds, setFavoritedMessageIds] = useState<Set<string>>(new Set())
  // P1.4 网页链接输入 Modal
  const [urlInputVisible, setUrlInputVisible] = useState(false)
  const [urlInputValue, setUrlInputValue] = useState('')
  useUiTextField({
    label: t('chat.webLinkPlaceholder'),
    value: urlInputValue,
    setValue: setUrlInputValue,
    keyboardType: 'url',
  })
  // P1.5 文件上传 Modal(expo-document-picker 已装,DocumentPicker + uploadFileMultipart 真实上传)
  const [fileUploadVisible, setFileUploadVisible] = useState(false)
  const [fileUploading, setFileUploading] = useState(false)
  const [quickMarkingBusy, setQuickMarkingBusy] = useState(false)
  // Drawer 历史对话列表(对齐 Uniapp loadHistoryChat → getModelChat API + groupDataByDate)
  const [drawerConversations, setDrawerConversations] = useState<DrawerConversationItem[]>([])
  const [drawerConversationsLoaded, setDrawerConversationsLoaded] = useState(false)
  // 上下文自动压缩提示条(chatAlert.compaction.*):当前无对话上下文压缩逻辑,
  // 仅预留渲染阀门;接入压缩逻辑时 set 前/后条数即可展示真实参数。

  const [compactionInfo, setCompactionInfo] = useState<{
    before: number
    after: number
    removed: number
  } | null>(null)
  // 手动压缩上下文请求进行中(✂ 按钮 loading + 防重复点击)
  const [compacting, setCompacting] = useState(false)
  // ── 批次 3(2026-11-06)三件账本态 ──
  // 预算硬停止:ref 供同一流内的后续 warning 同步判终态(setState 异步,闭包读不到新值)。
  const [budgetStop, setBudgetStop] = useState<ChatBudgetStopRow | null>(null)
  const budgetStopRef = useRef<ChatBudgetStopRow | null>(null)
  // 七类账本:turnIndex 是 0 起轮次下标;-1 = 尚未拿到任何一轮(首轮帧到达后 +1 → 0)。
  const [contextLedgerView, setContextLedgerView] = useState<{
    ledger: ContextLedger
    turnIndex: number
  } | null>(null)
  const ledgerTurnRef = useRef(-1)
  const ledgerCapturedAtRef = useRef<string | null>(null)
  // 压缩边界:live 帧带 boundary 时写入;进会话由查询面回填最新一条。
  const [compactionBoundary, setCompactionBoundary] = useState<CompactBoundary | null>(null)

  // 进会话/换会话时回填账本态:刷新或换端后,硬停止提示条、七类账本、压缩边界仍要可见。
  // 三个查询各自失败静默(contract:查询面失败回退到既有本地估算,不阻断聊天),代际由 AbortController 收口。
  useEffect(() => {
    if (!conversationId) {
      budgetStopRef.current = null
      setBudgetStop(null)
      setContextLedgerView(null)
      setCompactionBoundary(null)
      ledgerTurnRef.current = -1
      ledgerCapturedAtRef.current = null
      return
    }
    const controller = new AbortController()
    void fetchLatestBudgetStop(conversationId, controller.signal)
      .then((row) => {
        if (controller.signal.aborted || !row) return
        budgetStopRef.current = row
        setBudgetStop(row)
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) logger.warn('chat', 'budget-stops 查询失败', String(error))
      })
    void fetchLatestContextLedger(conversationId, controller.signal)
      .then((row) => {
        if (controller.signal.aborted || !row) return
        // live 帧先到:查询返回的旧一轮不得把屏幕上的新一轮顶掉(capturedAt 是同一把尺)
        const current = ledgerCapturedAtRef.current
        if (current !== null && current > row.ledger.capturedAt) return
        ledgerTurnRef.current = row.turnIndex
        ledgerCapturedAtRef.current = row.ledger.capturedAt
        setContextLedgerView({ ledger: row.ledger, turnIndex: row.turnIndex })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          logger.warn('chat', 'context-ledger 查询失败', String(error))
      })
    void fetchLatestCompactionBoundary(conversationId, controller.signal)
      .then((row) => {
        if (controller.signal.aborted || !row) return
        setCompactionBoundary(row.boundary)
        setCompactionInfo({
          before: row.tokensBefore,
          after: row.tokensAfter,
          removed: row.messagesSummarized,
        })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          logger.warn('chat', 'compaction-boundaries 查询失败', String(error))
        }
      })
    return () => controller.abort()
    // 只随会话 id 变;回填结果不再反向触发查询。
  }, [conversationId])

  // D136(承 V4 #94/D84):高危工具审批。host = 审批面板 + 常驻待审批胶囊(AGENTS §30:
  // 关闭 ≠ 决策,被拒/收起后仍留人工放行入口);onToolApproval 挂进 streamChat 回调表。
  const toolApproval = useToolApprovalQueue()

  // D38:侧问队列(端内本地态;web 在 chat store sideQueueByConversation,RN 无 store 层,
  // 项形与 D38 EditableQueueItem 同构:id/text/createdAt)
  const [sideQueue, setSideQueue] = useState<{ id: string; text: string; createdAt: number }[]>([])
  // 服务端 done 帧声明的插话能力(true/false/null 未声明);与 Web runtimeInterjection 同口径,
  // 只在单条「引导」时用于准入判断:明确不支持就保持排队并提示,不再有全局模式分流。
  const [runtimeInterjection, setRuntimeInterjection] = useState<boolean | null>(null)
  const queueIdCounter = useRef(0)

  const abortRef = useRef<AbortController | null>(null)
  // D3(2026-11-12):本轮两泵的 flush 桥(停止钮/换档终止在 send 闭包外,经 ref 触达)。
  const streamBatchersRef = useRef<{
    content: SmoothDeltaBatcher
    reasoning: SmoothDeltaBatcher
  } | null>(null)
  // G-248 R2:本轮帧级 traceId。`undefined` = 本轮没见过,这一态不得折成空串
  // (与 api-client 错误上报体同纪律:没见过就不写这个键)。
  const roundTraceIdRef = useRef<string | undefined>(undefined)
  const listRef = useRef<FlatList<ChatMessage> | null>(null)
  // ── 多端一致聊天滚动淡出 ──
  // 消息 FlatList 由跨端包 @ihui/rn-app 内部创建(web/小程序共同消费,本票禁改),RN 侧只经
  // onListRef 拿到实例 ⇒ 滚动度量走 attachScrollFadesToFlatList 内部桥接喂入(带静默降级保护)。
  const fades = useChatScrollFades()
  const fadeDetachRef = useRef<(() => void) | null>(null)
  // 底部遮罩 inset = 包装容器高 − 列表视口高(视口下方还有 statusSlot/queueSlot 固定 UI,
  // 遮罩必须贴视口边而不是容器边);两值分别来自容器 onLayout 与桥接度量。
  const fadeWrapHRef = useRef(0)
  const [fadeBottomInset, setFadeBottomInset] = useState(0)
  const syncFadeInset = useCallback((): void => {
    const m = fades.getLastMetrics()
    const wrapH = fadeWrapHRef.current
    if (!m || wrapH <= 0) return
    const inset = Math.max(0, wrapH - m.visibleLength)
    setFadeBottomInset((prev) => (Math.abs(prev - inset) > 0.5 ? inset : prev))
    // fades.getLastMetrics/fades.feed 均为 useChatScrollFades 内 useCallback(fn,[]) 的稳定
    // 引用(见 ChatScrollFades.tsx:71/109),eslint 无法穿透 hook 返回值推断稳定性 ⇒ 误报。
  }, [fades.getLastMetrics]) // eslint-disable-line react-hooks/exhaustive-deps
  const handleFadeMetrics = useCallback(
    (m: ScrollFadeMetrics): void => {
      fades.feed(m)
      syncFadeInset()
    },
    [fades.feed, syncFadeInset], // eslint-disable-line react-hooks/exhaustive-deps
  )
  useEffect(() => () => fadeDetachRef.current?.(), [])
  const materialCardIdCounter = useRef(0)
  const qrCodeViewRef = useRef<View | null>(null)
  // 消息气泡节点 Map(长按截图用,id → 原生节点)
  const messageRefs = useRef<Map<string, View | null>>(new Map())
  // 端侧消息 ID 用严格 UUID：既要传给网关落库（userMessageId/messageId），
  // 也要在重新生成时充当服务端消息主键（regenerateConversation 按 UUID 查行）。
  const nextId = (): string => createUuidV4()
  const nextMaterialCardId = (): string => `card-${++materialCardIdCounter.current}`

  // FloatBox 浮层提示状态(替代单按钮原生 Alert 的非阻塞反馈)
  const [toastVisible, setToastVisible] = useState(false)
  const [toastType, setToastType] = useState<FloatBoxType>('info')
  const [toastMessage, setToastMessage] = useState('')
  // 对话内「提示留痕」:每次 toast 额外落一条可回看的系统提示条。
  // 独立 state ⇒ 不进后端上下文/历史,只作客户端可视 trace(见 NoticeLog 头注)。
  const [notices, setNotices] = useState<ChatNotice[]>([])
  const noticeIdRef = useRef(0)
  /**
   * 会话内唯一前缀。**必须带它**:留痕会跨重启持久化,而计数器每次冷启都从 1 开始,
   * 若 id 只用 `notice-${n}`,重启后的新记录会和磁盘上的旧记录撞 id,
   * 合并时把旧记录覆盖掉(用户看不到「上次那条」)。
   */
  const noticeSessionRef = useRef(
    `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
  )
  /** 落一条对话内提示留痕(独立 state,不进后端上下文/历史)。返回该条 id,供撤回用。 */
  const recordNotice = useCallback((kind: FloatBoxType, text: string): string => {
    const id = `${noticeSessionRef.current}-${++noticeIdRef.current}`
    const ts = Date.now()
    setNotices((prev) => appendNotice(prev, { id, kind, text, ts }))
    return id
  }, [])
  const showToast = useCallback(
    (type: FloatBoxType, message: string, opts?: { record?: boolean }): string | null => {
      setToastType(type)
      setToastMessage(message)
      setToastVisible(true)
      // record=false:该提示已有更持久的落点(如发送失败的错误卡片),不再重复记一条
      if (opts?.record !== false) return recordNotice(type, message)
      return null
    },
    [setToastType, setToastMessage, setToastVisible, recordNotice],
  )
  // 共享屏经 onToast 端口弹出的 toast(走全局 host-toast)同样落一条对话留痕
  const handleOnToast = useCallback<OnToast>(
    (message, options) => {
      onToast(message, options)
      recordNotice(options?.kind ?? 'info', message)
    },
    [onToast, recordNotice],
  )
  const hideToast = useCallback((): void => setToastVisible(false), [])

  // ── 提示留痕的跨重启持久化(2026-11) ───────────────────────────────────
  // 用户诉求:「关掉 App 再打开还能看到」。存储键按会话分区,未绑定会话落 draft 键
  // (新会话整场都没有 conversationId,见 shared 模块头注);去重/上限/编解码全在 shared。
  const noticeScopeKey = noticeLogStorageKey(conversationId)
  /**
   * 最新作用域键:异步读回返回时用来判定「这期间会话已被切走」,过期的结果直接丢弃。
   * 在 effect 里同步而非渲染期赋值 —— 渲染期写 ref 在并发渲染下可能留下陈旧值。
   */
  const noticeScopeKeyRef = useRef(noticeScopeKey)
  useEffect(() => {
    noticeScopeKeyRef.current = noticeScopeKey
  }, [noticeScopeKey])
  /**
   * 已就绪(已读回或已主动清空)的键。**写盘必须等它就位**:
   * 否则首帧 `notices = []` 会先一步把磁盘上的旧记录清成空 —— 用户重启后什么也看不到。
   */
  const noticeReadyKeyRef = useRef<string | null>(null)

  /**
   * 读回某会话的留痕并上屏。主动调用(不用 effect 驱动),避免与「清空/切会话」竞态。
   * 读失败不静默:dev 明确告警,prod 降级为纯内存(留痕是辅助能力,不能拖垮聊天页)。
   */
  const hydrateNotices = useCallback((cid: string | null): void => {
    const key = noticeLogStorageKey(cid)
    void loadNoticeLog(noticeLogStorage, cid)
      .then((loaded) => {
        // 期间会话被切走 / 被清空 ⇒ 本次结果已过期,丢弃(否则旧会话的记录会"复活")
        if (noticeScopeKeyRef.current !== key) return
        noticeReadyKeyRef.current = key
        if (loaded.length === 0) return
        setNotices((prev) => mergeNotices(loaded, prev))
      })
      .catch((err: unknown) => {
        if (noticeScopeKeyRef.current !== key) return
        noticeReadyKeyRef.current = key
        if (__DEV__) log.warn('[notice-log] 读回失败,本次留痕仅存活于内存:', err)
      })
  }, [])

  /** 主动清空留痕:占住新键 + 抹掉新旧两个会话的盘上记录(「清空对话」是破坏性语义) */
  const resetNotices = useCallback(
    (nextConversationId: string | null): void => {
      setNotices([])
      noticeReadyKeyRef.current = noticeLogStorageKey(nextConversationId)
      const keys: Array<string | null> = [conversationId, nextConversationId]
      for (const cid of keys) {
        void clearNoticeLog(noticeLogStorage, cid).catch((err: unknown) => {
          if (__DEV__) log.warn('[notice-log] 清除失败(不影响本次使用):', err)
        })
      }
    },
    [conversationId],
  )

  /**
   * 新建对话:只归零 **draft** 键,不动任何已绑定会话的记录。
   *
   * 与 `resetNotices` 的区别是语义而非实现:新建对话只是"从当前会话走开",并不删除它 ——
   * 用户从抽屉里新建后，再回历史会话仍应看到那条会话当时的提示。若这里也清当前会话的键，
   * 就变成了"新建一次、抹掉一个历史会话的痕迹"，属于过度删除。
   */
  const resetDraftNotices = useCallback((): void => {
    setNotices([])
    noticeReadyKeyRef.current = noticeLogStorageKey(null)
    void clearNoticeLog(noticeLogStorage, null).catch((err: unknown) => {
      if (__DEV__) log.warn('[notice-log] 清除 draft 失败(不影响本次使用):', err)
    })
  }, [])

  // 挂载时读回一次;后续切会话由 loadConversationMessages / 新建对话显式读回
  const noticeBootRef = useRef(false)
  useEffect(() => {
    if (noticeBootRef.current) return
    noticeBootRef.current = true
    hydrateNotices(conversationId)
  }, [conversationId, hydrateNotices])

  // 记录变化即写盘(空列表 = 显式清空)
  useEffect(() => {
    if (noticeReadyKeyRef.current !== noticeScopeKey) return
    void saveNoticeLog(noticeLogStorage, conversationId, notices).catch((err: unknown) => {
      if (__DEV__) log.warn('[notice-log] 写盘失败,本次留痕仅在内存:', err)
    })
  }, [notices, noticeScopeKey, conversationId])

  // 录音不可用桥接的落点:reason→文案与 HomeScreen handleVoiceUnavailable 逐字一致
  voiceUnavailableBridge.current = useCallback(
    (reason: 'permission-denied' | 'record-failed', message: string): void => {
      showToast(
        'warning',
        message ||
          (reason === 'permission-denied' ? t('chat.micPermHint') : t('chat.micInitFailed')),
      )
    },
    [showToast, t],
  )

  // ── D135 执行帧接线状态(承 V4 #93) ──
  // 本轮 assistant 消息 id → 折叠后的 tool/plan/terminal 快照。折叠实现唯一在
  // chat-render-model.ts 的 applyAssistantExecutionFrame(组合三个/五个既有 reducer):
  // tool-result 到达由 applyToolCallEvent 清掉 pending、增量走 applyToolDelta、
  // 计划走 applyPlanUpdate —— 屏内不自折,没有第二份真相。
  const [executionVizById, setExecutionVizById] = useState<Record<string, AssistantExecutionViz>>(
    {},
  )

  // 消息行上的执行面投影与本地流式帧快照合并。
  // 历史消息 metadata 里的 toolCalls/planSteps 仍由上游水合入口映射,本屏不复制 AI 助手私有实现;
  // 本地流式帧优先:同一消息正在本端生成时,SSE 帧是这一格的权威;其余消息读服务端面。
  const derivedExecutionVizById = useMemo(() => {
    const map: Record<string, AssistantExecutionViz> = {}
    for (const message of messages) {
      const direct = (message as ChatMessageWithSteer).executionViz
      if (direct) {
        map[message.id] = direct
        continue
      }
      const viz = buildAssistantExecutionViz({
        ...(Array.isArray(message.toolCalls) ? { toolCalls: message.toolCalls } : {}),
        ...(Array.isArray(message.planSteps) ? { planSteps: message.planSteps } : {}),
        ...(Array.isArray(message.terminalTasks) ? { terminalTasks: message.terminalTasks } : {}),
      })
      if (viz) map[message.id] = viz
    }
    return map
  }, [messages])

  const effectiveExecutionVizById = useMemo(
    () => ({ ...derivedExecutionVizById, ...executionVizById }),
    [derivedExecutionVizById, executionVizById],
  )
  // D135 交互帧(AI 提问 / 业务表单)
  //
  // 2026-11-13 修:提问卡此前是**纯只读** —— `<Text>` 渲染 prompt 与选项、无任何 onPress,
  // 注释还写着「刻意只做可见,不造假可交互控件」。但那不是"不造假",是**半个功能**:
  // 用户看到 AI 在问,却无处作答,而服务端那条流挂着等到超时(阻塞式提问)。
  // 现在补齐作答闭环:选中态 + 提交 + 撤回,走共享判据与 api-client 统一传输封装。
  const [pendingQuestions, setPendingQuestions] = useState<PendingQuestionEntry[]>([])
  /** 作答草稿(多题批逐题一份,键 = 子题 id):有推荐项时默认预选,但**不自动提交** */
  const [questionDrafts, setQuestionDrafts] = useState<Record<string, QuestionDraft>>({})
  /** 倒计时心跳(>60s 每 10s 一拍、否则每秒一拍),驱动自动采纳预告与到点只读态 */
  const [questionNow, setQuestionNow] = useState(() => Date.now())
  const [questionSubmitting, setQuestionSubmitting] = useState(false)
  // 提问卡倒计时心跳(2026-12-14):只在屏上有带 expiresAt 的提问时跑。
  // >60s 每 10s 一拍(没必要每秒重渲染整卡),≤60s 每秒一拍;到点即停,卡自身进入只读终态。
  const questionExpiresAtMs = expiresAtMsOf(pendingQuestions[0]?.expiresAt)
  useEffect(() => {
    if (questionExpiresAtMs === null) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const tick = (): void => {
      setQuestionNow(Date.now())
      const left = questionExpiresAtMs - Date.now()
      if (left <= 0) return
      timer = setTimeout(tick, left > 60_000 ? 10_000 : 1_000)
    }
    tick()
    return () => {
      if (timer) clearTimeout(timer)
    }
  }, [questionExpiresAtMs])
  const [pendingForms, setPendingForms] = useState<PendingFormEntry[]>([])
  // D77:帧未带 messageId 时的锚点 = 本轮那条 assistant 占位消息(在 send() 里锁定,不在回调里现算"最后一条")。
  const formAnchorIdRef = useRef('')
  const businessForm = useBusinessFormQueue({ fallbackMessageId: () => formAnchorIdRef.current })
  // 无渲染位帧的计数器(最小态 = 计数 + 日志行,不静默丢帧,也不给永不触发的帧造假 UI)
  const streamDiagRef = useRef({
    response: 0,
    toolDelegate: 0,
    terminalDelta: 0,
    terminalInteraction: 0,
    subagentSpawn: 0,
    subagentProgress: 0,
    subagentEnd: 0,
    agentDelta: 0,
    memoryUpdates: 0,
  })
  /**
   * 本轮是否排在队列里(存 queuedTurnId,未排队为 null)。
   * 用于:晋升帧(accepted)到达时判断"这一轮确实排过队",只有排过才补一条"服务端已收下";
   * 直通场景下 accepted 是首帧,不该凭空多出一条提示。
   */
  const queuedTurnRef = useRef<string | null>(null)
  /**
   * pending 态留痕 id 表(2026-11-13 立)。
   * 存"X 秒后继续"这类未来时提示的留痕 id;正文到达时整批撤。
   * 与 queuedTurnRef 分开:那条有精确配对凭据(queuedTurnId),这条只能按"连接已恢复"整批撤。
   */
  const pendingNoticeIdsRef = useRef<string[]>([])

  /**
   * D153b / D154:per-user 广播接线。
   * 提示出口**复用本端已有的 FloatBox**(showToast)—— 不新立 UI 面:新立一面就触发
   * AGENTS §17 的运行时 DOM 自验,而 RN 界面本机渲染不了,那条验收只会变成"写了没人验过"。
   */
  const notifyBroadcast = useCallback(
    (message: string): void => {
      showToast('info', message)
    },
    [showToast],
  )
  // 新会话广播(2026-11-25):回调住 ref —— loadDrawerConversations 定义在本行之后,
  // 直接引用会撞 TDZ;而把它写进 useUserBroadcastSync 的依赖会让 WS 每次渲染重连。
  const reloadDrawerRef = useRef<() => void>(() => {})
  useUserBroadcastSync({
    token: authToken,
    translate: t,
    notify: notifyBroadcast,
    onConversationCreated: () => reloadDrawerRef.current(),
  })
  /**
   * 票 #71:chat 消息面跨端同步。帧由 lib/user-broadcast 投进共享 store(幂等/四态在那里),
   * 本 hook 只把"当前会话"的消息面并进页级 messages:
   *  - 已存在的行就地更新 content/reasoning,其它字段(工具卡/附件/标记)原样保留;
   *  - 本地没有的行追加(id = 服务端 messageId);
   *  - 本端流式中暂停(本端流式链路是这一格的权威),回声消息不重复追加。
   * 不改渲染语义:列表、FlatList key、滚动与流式写入路径全部不动。
   */
  useRemoteChatSyncMessages({ conversationId, setMessages, paused: isStreaming })
  // 账本被广播改过 ⇒ 版本递增 ⇒ 下面的抽屉列表重算覆盖值(不发任何 HTTP 请求)
  const broadcastMetaVersion = useSyncExternalStore(
    subscribeConversationMeta,
    getConversationMetaVersion,
  )
  /**
   * 抽屉里的会话行按广播账本盖过标题(另一端改名 ⇒ 本端不刷新就看到)。
   *
   * 覆盖发生在**渲染前的派生**而不是 setState 回写 state:state 里那份仍是上次拉取的原样,
   * 下一次 `loadDrawerConversations` 以库为准直接覆盖它 —— 账本因此不会被读成"第二份真相"。
   * 只盖 title:抽屉行没有归档列,`model` 在抽屉里是 modelConfig(名字档),
   * 把没有呈现面的字段算成"已同步"就是第二种分叉 —— 所以这条链路始终喊 pullOnly。
   */
  const drawerConversationsForRender = useMemo(
    () =>
      drawerConversations.map((item) => {
        const title = conversationMetaLedger.titleFor(item.id, item.title)
        return title === item.title ? item : { ...item, title }
      }),
    // broadcastMetaVersion 是广播账本的失效令牌(非被引用值):ledger 为模块级单例,
    // titleFor 读其当前值,React 追踪不到单例内部变化 ⇒ 有意以版本号入 deps 触发重算
    // (账本被广播改过 ⇒ 版本递增 ⇒ 本列表重算覆盖值,机制见上方 useSyncExternalStore 注释)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [drawerConversations, broadcastMetaVersion],
  )

  // ── 智汇值卡余额加载(getTokenBalance;接口异常静默降级为 0,不阻塞页面) ──
  useEffect(() => {
    let cancelled = false
    getTokenBalance()
      .then((res) => {
        if (cancelled) return
        if (res.success) setTokenQuantity(res.data.balanceCents)
        // 失败保持默认 0,静默降级
      })
      .catch(() => {
        // 接口异常不阻塞页面
      })
    return () => {
      cancelled = true
    }
  }, [])

  // ── 模型列表加载(保留原 streamChat 链路) ──
  useEffect(() => {
    let cancelled = false
    fetchChatModels()
      .then((res) => {
        if (cancelled) return
        // 2027-01-01:不再在空/失败时回退 FALLBACK_MODELS;成功空目录是合法结论。
        const list = res?.models ?? []
        setModelsRaw(list)
        const scope = isAdmin
          ? (route.params?.modelPoolScope ??
            (route.params?.modelId ? poolScopeForModelId(list, route.params.modelId) : 'ops'))
          : 'ops'
        setPoolScope(scope)
        // 默认值只从选择器过滤后的可选对话档里挑（2026-12-24）：服务端 default 可能
        // 带厂商前缀别名或指向已隐藏档，不能直接信，也绝不回落到 modelsRaw[0]。
        const picked = pickDefaultRnChatModel(list, scope, [route.params?.modelId, res?.default])
        if (!picked) {
          setPoolScope('ops')
          setModel('auto')
          setModelChannel('platform')
          setModelPoolScope('ops')
          setModelsReady(true)
          return
        }
        setModel(picked.id)
        setModelChannel(picked.channel ?? 'platform')
        setModelPoolScope(picked.poolScope ?? scope)
        setModelsReady(true)
      })
      .catch(() => {
        if (!cancelled) {
          setModelsRaw([])
          setPoolScope('ops')
          setModel('auto')
          setModelChannel('platform')
          setModelPoolScope('ops')
          setModelsReady(true)
        }
      })
    return () => {
      cancelled = true
    }
  }, [route.params?.modelId, route.params?.modelPoolScope, route.params?.modelChannel, isAdmin])

  // ── Agent 列表加载(对齐 Uniapp getAgentApiList → AgentList) ──
  useEffect(() => {
    let cancelled = false
    getAgents({ status: 'published' })
      .then((res) => {
        if (!cancelled && res.success) setAgents(res.data.list ?? [])
      })
      .catch(() => {
        // 静默失败:Agent 列表非核心功能
      })
    return () => {
      cancelled = true
    }
  }, [])

  /**
   * 加载 Drawer 历史对话(对齐 Uniapp loadHistoryChat → getModelChat API + groupDataByDate)。
   * 懒加载:首次打开 Drawer 时拉取。Drawer 的 groupByModelAndDate 在组件内实现。
   */
  const loadDrawerConversations = useCallback(async (): Promise<void> => {
    const res = await listConversations({ page: 1, pageSize: 50 })
    if (res.success) {
      setDrawerConversations(
        res.data.conversations.map((c) => toDrawerConversationItem(c, t('chat.untitledChat'))),
      )
      // D153b:把本端已知的会话 id 交进账本 —— 账本只覆盖"这一端正在显示的行",
      // 没交进去的会话收到广播会报 known:false,由 pullOnly 明示而不是凭空长出一行。
      conversationMetaLedger.remember(res.data.conversations.map((c) => c.id))
    } else {
      setDrawerConversations([])
    }
    setDrawerConversationsLoaded(true)
  }, [t])

  // 另一端新建会话(2026-11-25)⇒ 抽屉缓存作废;正开着时立刻重拉(已在看列表的人要马上看到)。
  // 只动"是否已加载"这一个既有开关,不新造 store,也不和懒加载链路抢先后。
  reloadDrawerRef.current = () => {
    setDrawerConversationsLoaded(false)
    if (drawerVisible) void loadDrawerConversations()
  }

  // Drawer 首次打开时懒加载历史对话
  useEffect(() => {
    if (drawerVisible && !drawerConversationsLoaded && authUser) {
      void loadDrawerConversations()
    }
  }, [drawerVisible, drawerConversationsLoaded, authUser, loadDrawerConversations])

  // 会话列表失效(2026-09-21,外部会话导入):重新获得焦点即作废懒加载缓存,
  // 下次打开 Drawer 走既有 loadDrawerConversations 重新拉取,新导入的会话立即可见。
  // 复用既有 drawerConversationsLoaded 开关,不新造 store / 事件总线。
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      setDrawerConversationsLoaded(false)
    })
    return unsubscribe
  }, [navigation])

  // ── 发送消息(send-message 事件) ──
  /**
   * send 的 ref 桥(2026-11-13)。
   * `submitQuestionAnswer` 的 legacy 分支要调 `send`,而 `send` 定义在后面 ——
   * 直接引用撞 TDZ。ref 在 `send` 定义后赋值,副作用只在用户点击时发生。
   */
  const sendRefForQuestion = useRef<((text: string) => void) | null>(null)

  /**
   * 提交 AI 提问的答复(2026-11-13 立;2026-12-14 扩多题批 answers)。
   *
   * 判据走共享层三档归宿(端内不复制),传输走 api-client 统一封装
   * (RN 也没有原生 fetch —— 出网统一经包内 transport)。
   */
  const submitQuestionAnswer = useCallback(
    async (q: PendingQuestionEntry, action: 'answer' | 'withdraw') => {
      if (questionSubmitting) return
      const subs = subQuestionsOf(q)
      // 作答准入:每题都要"选中或自定义"才算答完(与卡底按钮禁用判据同一份)
      const ready = subs.every((sub) => {
        const draft = questionDrafts[sub.id]
        return Boolean(
          draft && (draft.selectedIds.length > 0 || (q.allowCustom && draft.customText.trim())),
        )
      })
      if (action === 'answer' && !ready) return
      // 多题批的答复要投到帧带来的那条流会话;旧帧没有 sessionId 时回落当前实时会话
      const sid = q.sessionId ?? realtimeSessionRef.current
      if (!sid) {
        showToast('error', t('chat.questionNoSession'))
        return
      }
      const subAnswers = subs.map((sub) => {
        const draft = questionDrafts[sub.id] ?? { selectedIds: [], customText: '' }
        const customText = action === 'withdraw' ? '' : draft.customText.trim()
        return {
          id: sub.id,
          selectedOptionIds: action === 'withdraw' ? [] : draft.selectedIds,
          ...(customText ? { customText } : {}),
        }
      })
      const first = subAnswers[0]
      const payload = {
        questionId: q.questionId,
        action,
        selectedOptionIds: first?.selectedOptionIds ?? [],
        ...(action === 'answer' && first?.customText ? { customText: first.customText } : {}),
        ...(subs.length > 1 && action === 'answer' ? { answers: subAnswers } : {}),
      }
      setQuestionSubmitting(true)
      try {
        const r = await postQuestionAnswerResponse(sid, payload)
        if (r.networkError !== undefined) {
          showToast('error', t('chat.questionFailed'))
          return
        }
        const outcome = interpretQuestionResponse(r.httpStatus, r.data)
        if (outcome.kind === 'blocking') {
          // 服务端认下 ⇒ 关卡片,流自己续跑(不能再发一轮)
          setPendingQuestions((prev) => prev.filter((x) => x.questionId !== q.questionId))
          setQuestionDrafts({})
        } else if (outcome.kind === 'legacy') {
          // 旧服务端没有阻塞式端点 ⇒ 回退旧链路:把答案当普通消息发出去
          const text = buildLegacyAnswerText(q, payload)
          setPendingQuestions((prev) => prev.filter((x) => x.questionId !== q.questionId))
          setQuestionDrafts({})
          if (text) sendRefForQuestion.current?.(text)
        } else {
          showToast('error', t('chat.questionFailed'))
        }
      } finally {
        setQuestionSubmitting(false)
      }
    },
    [questionDrafts, questionSubmitting, showToast, t],
  )

  /** 运行中入队（W27 侧问队列唯一写点）：供流式发送(排队优先)与插话准入拒绝回落共用。 */
  const enqueueRunningFollowUp = (text: string): void => {
    queueIdCounter.current += 1
    // id 必须在入队前求值:setState updater 可能延后/合并执行,在 updater 里读可变 ref
    // 会让同一批两条排队项拿到同一个 id(撤回按 id 过滤时会把两条一起删掉)。
    const id = `sq-${queueIdCounter.current}`
    const createdAt = Date.now()
    setSideQueue((prev) => [...prev, { id, text, createdAt }])
    setPrompt('')
  }

  /**
   * 单条队列「引导」唯一出口(Qoder 口径,与 Web/小程序共用共享 planQueuedSteer):
   * 只把被点的这一条作为中途补充交给当前任务;准入被拒保持队列并出示原因,成功才移出该条。
   */
  const guideQueuedItem = async (itemId: string): Promise<void> => {
    const plan = planQueuedSteer(sideQueue, itemId, {
      capability: steerCapabilityOf(runtimeInterjection),
      awaitingApproval: toolApproval.awaitingApproval,
      isControlCommand: false,
      queueChanged: false,
      hasRunningTurn: Boolean(conversationId && streamingAssistantId && isStreaming),
    })
    if (plan.action === 'missing') return
    if (plan.action === 'keep') {
      showToast('warning', t(`ai.pane.inputNotices.${plan.copyKey}`))
      return
    }
    if (!conversationId || !streamingAssistantId) return
    try {
      const result = await steerChatStream({
        conversationId,
        messageId: streamingAssistantId,
        text: plan.item.text,
      })
      if (!result.success) {
        showToast('warning', t('chat.steerFailed'))
        return
      }
      setSideQueue((prev) => prev.filter((q) => q.id !== itemId))
    } catch {
      showToast('warning', t('chat.steerFailed'))
    }
  }

  const send = async (
    overrideText?: string,
    baseHistory?: ChatMessage[],
    options?: SendOptions,
  ): Promise<void> => {
    // 发送即收起滑出面板(对齐 Uniapp handleSendMessageabc:isShowIcon = false)
    setInputPanelVisible(false)
    // 登录校验:未登录提示并跳转 Login。
    // 这里**不得**走 `logout()`:那是"用户主动退出"的出口,会落登出标记
    // (packages/shared/src/auth/auto-login-policy.ts),把记住的账密压到下一次冷启动
    // 不再自动登录 —— 而此刻根本没有会话可退,只是在提示一个未登录的人去登录。
    // 未登录分支本来就挂着 Login(`RootNavigator` 两端都注册),直达即可。
    if (!authUser) {
      appAlert(t('common.hint'), t('chat.loginToSend'), [
        {
          text: t('chatAlert.loginBtn'),
          onPress: () => {
            navigateTo('Login')
          },
        },
        { text: t('common.cancel'), style: 'cancel' },
      ])
      return
    }
    // VIP 校验:付费模型(input_price > 0)需 VIP,非 VIP 提示跳转 Vip
    const currentModelInfo = models.find((m) => m.id === model)
    const isPaidModel = currentModelInfo ? currentModelInfo.input_price > 0 : false
    const isVip = authUser.isVip === 1
    if (isPaidModel && !isVip) {
      appAlert(t('common.hint'), t('chat.vipOnlyModel'), [
        {
          text: t('chat.openVipBtn'),
          onPress: () => onNavigate('Vip', { type: 'IntroducePopup' }),
        },
        { text: t('common.cancel'), style: 'cancel' },
      ])
      return
    }
    // overrideText 用于 P1.4 网页链接发送等场景;onSend 已 wrap 为 () => send() 防止 PressableEvent 传入
    // baseHistory:失败轮重试时显式传入"截到上一次提问之前"的历史,避免用渲染闭包里的旧 messages
    const text = (typeof overrideText === 'string' ? overrideText : prompt).trim()
    if (!text) return
    const regenerateVersion = options?.regenerateVersion
    if (isStreaming) {
      if (regenerateVersion) return
      // 对齐豆包/Trae/Qoder:运行中发送一律先进队列;要中途补充就点该条的「引导」。
      enqueueRunningFollowUp(text)
      return
    }
    setPrompt('')
    const userMsg: ChatMessage | null = regenerateVersion
      ? null
      : { id: nextId(), role: 'user', content: text }
    const aiMsg: ChatMessage = {
      id: nextId(),
      role: 'assistant',
      content: '',
      ...(regenerateVersion
        ? {
            parentMessageId: regenerateVersion.rootId,
            siblingIndex: regenerateVersion.siblingIndex,
          }
        : {}),
    }
    // D77:本轮表单锚点在此锁定(回调里读 state 会拿到闭包旧值,与折叠键同一口径)。
    formAnchorIdRef.current = aiMsg.id
    const history = [
      ...(baseHistory ?? (regenerateVersion ? visibleMessages : messages)),
      ...(userMsg ? [userMsg] : []),
    ]
    // 2026-12-21 机主定档:非对话模型保留在目录里;聊天页选中后由发送侧明确说明,
    // 不把 TTS/OCR/图像/视频模型发给聊天补全协议,不建会话、不调上游、不计费。
    const selectedModelRow =
      model === 'auto'
        ? undefined
        : models.find(
            (m) =>
              m.id === model ||
              m.bare_model === model ||
              m.routes?.some((r) => r.id === model || r.bare_model === model),
          )
    const selectedCategory = normalizeCategory(selectedModelRow?.category)
    if (selectedModelRow && !isConversationalCategory(selectedCategory)) {
      const mediaKind = mediaKindOfModel(model)
      if (mediaKind) {
        // 2027-01-02:非对话媒体模型不再只弹说明——按模态真实调用既有通道（Sana/Agnes 图像、
        // Agnes 视频、本地 Piper/Edge 语音、本地 SenseVoice 转写、本地 RapidOCR 识图），
        // 结果写入聊天工具卡；全程零付费，不把媒体模型送进 /chat/completions。
        const toolName = mediaToolNameOfKind(mediaKind)
        const toolCallId = nextId()
        const mediaMsg: ChatMessage = {
          ...aiMsg,
          content: '',
          toolCalls: [
            {
              id: toolCallId,
              toolName,
              args: { prompt: text, model },
              status: 'running',
            },
          ],
        }
        if (regenerateVersion) {
          setMessages((prev) => [...prev, mediaMsg])
          setActiveVersionByRoot((prev) => ({ ...prev, [regenerateVersion.rootId]: mediaMsg.id }))
        } else {
          setMessages([...history, mediaMsg])
        }
        formAnchorIdRef.current = null
        setIsStreaming(true)
        setStreamingAssistantId(mediaMsg.id)
        const controller = new AbortController()
        abortRef.current = controller
        // 媒体轮不走 chatStream 回调落库：复用普通会话的建会话 + 消息持久化接口，
        // 与媒体执行并行建会话，结果出来后把用户提问与带 Markdown 链接的助手结果写入历史。
        const roundConversationPromise = (async (): Promise<string | null> => {
          let roundConversationId = conversationId
          if (!regenerateVersion && !roundConversationId) {
            try {
              const created = await createConversation({ model })
              if (created.success && created.data?.conversation?.id) {
                roundConversationId = created.data.conversation.id
                setConversationId(roundConversationId)
              }
            } catch {
              // 建会话失败不阻断本轮媒体生成
            }
          }
          return roundConversationId
        })()
        void executeMediaModelChat({
          text,
          model,
          kind: mediaKind,
          files: inputFiles,
          signal: controller.signal,
        })
          .then(async (outcome) => {
            const media = outcome.result as {
              image_url?: unknown
              audio_url?: unknown
              video_url?: unknown
              task_id?: unknown
            }
            const mediaFields = {
              ...(typeof media.image_url === 'string' ? { image_url: media.image_url } : {}),
              ...(typeof media.audio_url === 'string' ? { audio_url: media.audio_url } : {}),
              ...(typeof media.video_url === 'string' ? { video_url: media.video_url } : {}),
              ...(typeof media.task_id === 'string' ? { task_id: media.task_id } : {}),
            }
            setMessages((prev) =>
              prev.map((m) =>
                m.id === mediaMsg.id
                  ? {
                      ...m,
                      content: outcome.content,
                      toolCalls: [
                        {
                          id: toolCallId,
                          toolName: outcome.toolName,
                          args: outcome.args,
                          status: outcome.status,
                          result: outcome.result,
                          ...mediaFields,
                          ...(outcome.error ? { error: outcome.error, isError: true } : {}),
                        },
                      ],
                    }
                  : m,
              ),
            )
            const roundConversationId = await roundConversationPromise
            if (!roundConversationId) return
            try {
              await persistChatMessage(roundConversationId, text, 'user')
              await persistChatMessage(roundConversationId, outcome.content, 'assistant')
            } catch {
              // 历史落库失败不覆盖本轮界面结果
            }
          })
          .finally(() => {
            // 已被停止/换档或已开新一轮：旧媒体轮不得把新一轮的流式状态关掉。
            if (abortRef.current !== controller) return
            abortRef.current = null
            setIsStreaming(false)
            setStreamingAssistantId((current) => (current === mediaMsg.id ? null : current))
          })
        return
      }
      const categoryLabel = t(`chat.${MODEL_CATEGORY_META[selectedCategory].labelKey}`)
      const noticeMsg: ChatMessage = {
        ...aiMsg,
        content: t('chat.nonChatModelNotice', { model, category: categoryLabel }),
      }
      if (regenerateVersion) {
        setMessages((prev) => [...prev, noticeMsg])
        setActiveVersionByRoot((prev) => ({ ...prev, [regenerateVersion.rootId]: noticeMsg.id }))
      } else {
        setMessages([...history, noticeMsg])
      }
      return
    }
    if (regenerateVersion) {
      // 函数式追加：接在 retryFlowMessage 给族根补 siblingIndex=0 的 updater 之后，避免旧闭包覆盖根坐标。
      setMessages((prev) => [...prev, aiMsg])
      setActiveVersionByRoot((prev) => ({ ...prev, [regenerateVersion.rootId]: aiMsg.id }))
    } else {
      setMessages([...history, aiMsg])
    }
    // D135:折叠键在 send() 里就锁到本轮那条 assistant 消息(不在回调里现算"最后一条",
    // 否则流式期间再来一条消息,帧就会折到错误的卡上)
    const turnAssistantId = aiMsg.id
    /** 本轮执行帧的唯一折叠出口(实现唯一在 chat-render-model,屏内不做第二份折叠) */
    const foldExecutionFrame = (frame: AssistantExecutionFrame): void => {
      setExecutionVizById((prev) => ({
        ...prev,
        [turnAssistantId]: applyAssistantExecutionFrame(prev[turnAssistantId], frame),
      }))
    }
    setIsStreaming(true)
    setStreamingAssistantId(aiMsg.id)
    const controller = new AbortController()
    abortRef.current = controller
    // D3(2026-11-12 修"逐 token 全列表重渲染卡顿",与 web #16/#9 同谱):SSE 帧只入泵 buffer,
    // 每 40ms 提交一次正文;切批按码点边界对齐(代理对不劈),与 web/小程序共用单一实现源。
    const appendTurnContent = (d: string): void => {
      setMessages((prev) => {
        const next = [...prev]
        const last = next[next.length - 1]
        if (last && last.role === 'assistant') {
          next[next.length - 1] = { ...last, content: last.content + d }
        }
        return next
      })
    }
    const appendTurnReasoning = (d: string): void => {
      setMessages((prev) => {
        const next = [...prev]
        const last = next[next.length - 1]
        if (last && last.role === 'assistant') {
          next[next.length - 1] = { ...last, reasoning: (last.reasoning ?? '') + d }
        }
        return next
      })
    }
    const contentBatcher = createSmoothDeltaBatcher(appendTurnContent)
    const reasoningBatcher = createSmoothDeltaBatcher(appendTurnReasoning)
    // D3:停止钮的 flush 桥 —— 两泵住在 send() 闭包内,terminateStream/stop 在屏级,
    // 经 ref 交出口(onDone/onError 各自 flush,abort 路径由 stop() 代 flush)。
    streamBatchersRef.current = { content: contentBatcher, reasoning: reasoningBatcher }
    // 新一轮开始,上一轮的 trace 不得挂到新消息上(与 G-403 缓存读数同一条复位纪律)
    roundTraceIdRef.current = undefined
    // G-403:新一轮开始,重置上一轮的缓存读数 —— 旧账挂到本轮归因面板就是把别人的账记到这一页
    setLatestCacheTokens({ cacheReadTokens: null, cacheWriteTokens: null })
    // 批次 3:新一轮开始,上一轮的硬停止提示条退出列表尾部(重发 = 开新一轮,不把旧终态挂着)
    budgetStopRef.current = null
    setBudgetStop(null)
    // 失败轮不进下一轮上下文(与 web send-message.ts 同规则):
    // 否则"请求出错"那句会被模型当成自己上一轮的回答读进去
    const apiMessages = history
      .filter((m) => !isErrorTurn(m))
      .map((m) => ({ role: m.role, content: m.content }))
    // AI 操控本端(2026-09-21):只对"这一句"做意图判定,system/历史不参与 ——
    // 否则提示词里的"打开/进入"字样会让每次请求都带上工具,打字机流式首字延迟被拖进 tool 往返。
    const agentTools = regenerateVersion ? [] : onDeviceIntent.resolveTools(text)
    // 票 68:把 payload 交出去之前复核一次档位 —— streamChat 在触达网关前仍有 await,这期间用户
    // 换了档就得跟到新档(而不是拿入口快照发新一轮);最新档为空(回填中间态)则退回入口档。
    const roundModel = resolveRoundModel(model, modelRef.current)
    // 2026-12-03 统一目录:通道由模型行决定,发送时显式声明(平台行也发 platform)。
    const roundChannel = modelChannelRef.current === 'pool' ? ('pool' as const) : undefined
    const roundPoolScope = roundChannel ? modelPoolScopeRef.current : undefined
    // 账号级回复风格快照:一次取两个用途(判空 + 塞 extraBody),避免同轮两次编译
    // 第二参数 = 当前界面语言,给"auto + 未勾跟随提问"的用户兜底(界面英文 ⇒ 回答英文)
    const styleDirective = getAiStyleDirective(locale)
    // 模型配置弹窗里的自定义 system prompt 与账号级风格、文档修订指令同形合并：
    // 只有用户显式改过 systemPrompt 才计入，空串不写键（与 Web send-message 的合并顺序一致）。
    const customSystemPrompt = modelConfigOverrides.systemPrompt ?? ''
    const mergedSystemPrompt = [customSystemPrompt, styleDirective]
      .map((s) => s.trim())
      .filter((s) => s.length > 0)
      .join('\n\n')
    // 差距①第 ① 腿(2026-11-13,对齐小程序端/ web 同一形态):本轮发送的稳定输入 ID。
    // 由共享 `createInputId()` 生成(端内不造第二源);服务端凭它回显准入回执并判 duplicate。
    // 一次 sendMessage 只生成一次 ⇒ 重连重发沿用同值,不重造(否则服务端会当成新的一条)。
    const roundInputId = createInputId()
    // 容量必须跟 roundModel 走:窗口尺寸与实际发出去的模型不同源,自动压缩阈值就会算错档。
    // 聚合行发送裸名时本地表按 id 查不到,先用目录行的 context_length 兜住。
    const roundContextCapacity =
      normalizeContextLength(models.find((m) => m.id === roundModel)?.context_length) ??
      getModelContextCapacity(roundModel)
    // 新会话首条发送先建服务端会话（对齐 Web send-message.ts）：之后的消息才带 conversationId
    // 落库，重新生成才有版本族根可挂；创建失败不阻断发送，退化为旧文本流（错误由流本身呈现）。
    let roundConversationId = conversationId
    if (!regenerateVersion && !roundConversationId) {
      try {
        const created = await createConversation({ model: roundModel })
        if (created.success && created.data?.conversation?.id) {
          roundConversationId = created.data.conversation.id
          setConversationId(roundConversationId)
        }
      } catch {
        // 网络失败沿用旧本地新聊链路，不把建会话失败当成发送失败
      }
    }
    await streamChat({
      model: roundModel,
      // 显式声明:平台行也发 platform,服务端据此跳过按 id 的号池反查。
      channel: roundChannel ?? 'platform',
      ...(roundPoolScope ? { poolScope: roundPoolScope } : {}),
      messages: apiMessages,
      // 采样参数只发当前会话真正显式覆盖的键；没改过的参数缺席，沿用模型默认。
      // 这里再做一次范围守门：弹窗允许输入中间态，非法值宁可不发也不能让整轮 400。
      ...(typeof modelConfigOverrides.temperature === 'number' &&
      modelConfigOverrides.temperature >= 0 &&
      modelConfigOverrides.temperature <= 2
        ? { temperature: modelConfigOverrides.temperature }
        : {}),
      ...(typeof modelConfigOverrides.topP === 'number' &&
      modelConfigOverrides.topP >= 0 &&
      modelConfigOverrides.topP <= 1
        ? { topP: modelConfigOverrides.topP }
        : {}),
      ...(typeof modelConfigOverrides.topK === 'number' &&
      Number.isInteger(modelConfigOverrides.topK) &&
      modelConfigOverrides.topK >= 1 &&
      modelConfigOverrides.topK <= 1000
        ? { topK: modelConfigOverrides.topK }
        : {}),
      ...(typeof modelConfigOverrides.maxTokens === 'number' &&
      Number.isInteger(modelConfigOverrides.maxTokens) &&
      modelConfigOverrides.maxTokens >= 1
        ? { maxTokens: modelConfigOverrides.maxTokens }
        : {}),
      // 差距①(2026-11-13):上行两把配对键。
      // ① inputId —— 服务端生产判据:缺席 ⇒ 不发 admission 帧。
      // ② metadata.conversationId —— 回执**有信息量**的前提:ai-service 的 take_admission
      //    头注写明「conversation_id 缺席 ⇒ 无从配对留痕,恒 accepted 且不登记」,而
      //    queued/rejected 两档全由会话 lane 产生 ⇒ 只补 inputId 拿到的是恒 accepted 常量,
      //    与本端首帧 onDelta 已证明的事同义反复(台账禁止接进没有信息量的出口)。
      // 会话主键取本屏的会话 id:无会话(纯本地新聊)时不补 —— 那时服务端也无从配对。
      inputId: roundInputId,
      // 2026-11-16 Web 用户定档:ChatMode 手动切换已全部移除,发送链固定 build
      // (全工具开放,由 AI 自主决定是否用工具)。与 Web 同键同值,走 extraBody。
      // 2026-12-05:账号级回复风格(Web 外观设置里配的语言/语气/篇幅等)在这里补上 ——
      // 与 Web 的 send-message.ts 同一形态(extraBody.systemPrompt),全默认时为空串不写该键,
      // 请求体与接线前逐字节一致。
      extraBody: {
        mode: 'build',
        ...(mergedSystemPrompt ? { systemPrompt: mergedSystemPrompt } : {}),
      },
      ...(roundConversationId
        ? {
            metadata: {
              conversationId: roundConversationId,
              messageId: aiMsg.id,
              // 与 Web send-message.ts 同契约：用户消息带 UUID 提前落库（顺序屏障），
              // 助手回调沿用同一个 messageId 落成同一条行，重新生成才能按它查族根。
              ...(userMsg
                ? {
                    userMessageId: userMsg.id,
                    userMessageContent: text,
                  }
                : {}),
              ...(regenerateVersion
                ? {
                    parentMessageId: regenerateVersion.rootId,
                    siblingIndex: regenerateVersion.siblingIndex,
                  }
                : {}),
            },
          }
        : {}),
      // 不命中意图时连字段都不出现,请求体与改造前逐字节一致
      ...(agentTools.length > 0 ? { agentTools } : {}),
      signal: controller.signal,
      // 2026-08-16 修复:显式声明流式,避免后端/中间件对 request.stream 做严格字段检测时关闭 SSE。
      stream: true,
      // 容量必须跟 roundModel 走:窗口尺寸与实际发出去的模型不同源,自动压缩阈值就会算错档。
      // 聚合行发送裸名时本地表按 id 查不到,先用目录行的 context_length 兜住。
      contextLimit: resolveEffectiveContextLimit(
        modelConfigOverrides.contextLimit,
        roundContextCapacity,
      ),
      ...(modelConfigOverrides.reasoningEffort
        ? { reasoningEffort: modelConfigOverrides.reasoningEffort }
        : {}),
      onDelta: (delta) => {
        // 2026-11-13(中间态收回):首个正文 delta 到达 = 重试已成功 ⇒ 撤掉 pending 留痕。
        // 只撤我们自己标记过的那几条,不碰工具结果/处置结果等实事实行。
        if (pendingNoticeIdsRef.current.length > 0) {
          const stale = new Set(pendingNoticeIdsRef.current)
          pendingNoticeIdsRef.current = []
          setNotices((prev) => prev.filter((n) => !stale.has(n.id)))
        }
        // D3(2026-11-12):帧入泵;提交节拍与 setData 由共享 smooth batcher 统一(web 同谱)
        contentBatcher.batch(delta)
      },
      // 2026-08-25 立:思考过程流式同步(对齐 Uniapp ai_index2 thinking-process,
      // 后端 SSE reasoning_content/type==='reasoning' 增量,追加到当前流式 assistant 消息)
      onReasoning: (delta) => {
        // D4/D3(2026-11-12):思考流并入同泵(帧入 buffer,节拍统一)
        reasoningBatcher.batch(delta)
      },
      // ── D135(承 V4 #93):23 个缺失回调逐个接线。实现复用 chat-render-model 既有
      // reducer / AI 助手屏同款出口 / 本端既有组件,不在屏内复制任何折叠实现。 ──
      // 工具调用可视化:tool-call-start/tool-result 折叠进本轮 viz(TaskStatusBar 渲染)
      onToolCall: (event) => {
        foldExecutionFrame({ kind: 'tool-call', event })
      },
      // D113 文件写类工具流中 diff 预览:按 seq 收敛追加 partialDiff,tool-result 到达即清(同一出口)
      onToolDelta: (event) => {
        foldExecutionFrame({ kind: 'tool-delta', event })
      },
      // 工具调用汇总:主屏暂无摘要卡渲染位,最小态 = 落消息 meta(数据不静默丢)
      onToolSummary: (summary) => {
        setMessages((prev) => {
          const next = [...prev]
          const last = next[next.length - 1]
          if (last && last.role === 'assistant') {
            next[next.length - 1] = { ...last, meta: { ...last.meta, toolCallSummary: summary } }
          }
          return next
        })
      },
      // 高危工具审批(交互帧):D136 四点手术已接(toolApproval.onToolApproval),此处不重复
      // 工具委派(浏览器端 fs 执行族):RN 无工作区句柄,最小态 = 计数 + 日志行
      onToolDelegate: (event) => {
        streamDiagRef.current.toolDelegate += 1
        log.info(
          `[chat] tool-delegate #${streamDiagRef.current.toolDelegate} ${event.tool_name} iter=${event.iteration}`,
        )
      },
      // 计划步骤可视化:plan 为权威快照整体替换(TaskStatusBar 渲染)
      onPlanUpdate: (event) => {
        foldExecutionFrame({ kind: 'plan-update', event })
      },
      // 会话目标:服务端主副本变更帧,落到 useChatGoal 的本地缓存(与 Web send-message 同口径)。
      // cleared 单帧清空;progress / blockers 是端内维度,由 applyGoalFrame 保留。
      onGoalUpdate: (event) => {
        chatGoal.applyServerGoal(event)
      },
      // 终端任务生命周期:折叠进本轮 viz(气泡内最小可视态 = 命令 + 状态 + 耗时)
      onTerminalStart: (event) => {
        foldExecutionFrame({ kind: 'terminal-start', event })
      },
      // 终端实时输出增量:主屏无终端面板(AI 助手屏才有),最小态 = 计数 + 日志行
      onTerminalDelta: (event) => {
        streamDiagRef.current.terminalDelta += 1
        log.info(
          `[chat] terminal-delta #${streamDiagRef.current.terminalDelta} id=${event.terminalId} len=${event.text?.length ?? 0}`,
        )
      },
      // D151 终端"等待键盘输入"(与 AI 助手屏同一帧源):主屏无终端面板,AI 助手屏的
      // 降级态(等待行)也长在它的终端面板里,本屏无挂载位 —— 最小态 = 计数 + 日志行
      // (与 onTerminalDelta 同一约定),不接 postTerminalInput(手机上代答是假 affordance)。
      onTerminalInteraction: (event) => {
        streamDiagRef.current.terminalInteraction += 1
        log.info(
          `[chat] terminal-interaction #${streamDiagRef.current.terminalInteraction} id=${event.terminalId}`,
        )
      },
      // 终端任务收尾:终态/输出/退出码/耗时折叠进本轮 viz
      onTerminalEnd: (event) => {
        foldExecutionFrame({ kind: 'terminal-end', event })
      },
      // 子代理生命周期:主屏无 SubAgentActivityFeed 渲染位,最小态 = 计数 + 日志行
      onSubagentSpawn: (event) => {
        streamDiagRef.current.subagentSpawn += 1
        log.info(
          `[chat] subagent-spawn #${streamDiagRef.current.subagentSpawn} id=${event.id} task=${event.task}`,
        )
      },
      onSubagentProgress: (event) => {
        streamDiagRef.current.subagentProgress += 1
        log.info(
          `[chat] subagent-progress #${streamDiagRef.current.subagentProgress} id=${event.id} phase=${event.phase}`,
        )
      },
      onSubagentEnd: (event) => {
        streamDiagRef.current.subagentEnd += 1
        log.info(
          `[chat] subagent-end #${streamDiagRef.current.subagentEnd} id=${event.id} status=${event.status}`,
        )
      },
      // token 用量:写进消息 meta.totalTokens(与 AI 助手屏 totalTokens 同义,主屏渲染位另行票面)
      // G-403:缓存两维**无条件**接住 —— 不得排在 totalTokens<=0 的早退之后,否则"上游报了缓存、
      // 本轮总量为 0"会被读成"没采到",把三态里已知的一档折成未知。`?? null` 把"字段缺席(旧帧)"
      // 与"显式 null"一并归未知;数字(含 0=真没命中)原样保留,渲染位不造 0。
      onUsage: (usage) => {
        setLatestCacheTokens({
          cacheReadTokens: usage.cacheReadTokens ?? null,
          cacheWriteTokens: usage.cacheWriteTokens ?? null,
        })
        if (usage.totalTokens <= 0) return
        // 批次 3:七类账本随 usage 帧下发,按轮次快照落到用量面板下方(不入消息 meta)。
        if (usage.contextLedger) {
          const ledger = usage.contextLedger
          if (ledgerCapturedAtRef.current !== ledger.capturedAt) {
            ledgerCapturedAtRef.current = ledger.capturedAt
            ledgerTurnRef.current += 1
          }
          setContextLedgerView({ ledger, turnIndex: ledgerTurnRef.current })
        }
        setMessages((prev) => {
          const next = [...prev]
          const last = next[next.length - 1]
          if (last && last.role === 'assistant') {
            next[next.length - 1] = {
              ...last,
              meta: { ...last.meta, totalTokens: usage.totalTokens },
            }
          }
          return next
        })
      },
      // 额度分档告警:复用两屏共用的一行措辞(utils/budget-note → @ihui/shared)
      // 批次 3:stopped 是硬停止终态 —— 不走 toast,改在消息列表尾部常驻内联条;
      // 且一旦 stopped,同流后续 warning/critical 不得把它覆盖回"可继续"(nextBudgetLevel 判据)。
      onBudget: (event) => {
        const previousLevel = budgetStopRef.current?.level ?? null
        const level = nextBudgetLevel(previousLevel, event.level)
        if (previousLevel === 'stopped') return
        if (level === 'stopped') {
          const stop: ChatBudgetStopRow = {
            level: 'stopped',
            reasonCode: event.reasonCode ?? null,
            usedTokens: event.usedTokens ?? null,
            limitTokens: event.limitTokens ?? null,
            usagePercent: event.usagePercent ?? event.percent ?? null,
            remainingTokens: event.remainingTokens ?? null,
            stoppedAtIteration: event.stoppedAtIteration ?? null,
            createdAt: new Date().toISOString(),
          }
          budgetStopRef.current = stop
          setBudgetStop(stop)
          return
        }
        showToast(event.level === 'critical' ? 'warning' : 'info', budgetNoteText(event, t))
      },
      // 上下文自动压缩提示:接入本屏既有提示条渲染阀门(renderListHeader 的 compactionInfo)
      // 批次 3:帧带 boundary 时,额外在状态条下挂"查看压缩前关键片段"的展开位。
      onCompaction: (info) => {
        setCompactionInfo({
          before: info.tokensBefore,
          after: info.tokensAfter,
          removed: info.removedCount,
        })
        setCompactionBoundary(info.boundary ?? null)
      },
      // 模型降级(P4-2):本端无横幅位,FloatBox 是既有瞬时提示出口
      onFallback: (event) => {
        showToast(
          'info',
          t('chat.modelDegrade', { from: event.primaryModel, to: event.backupModel }),
        )
      },
      // 流式中断标记帧(G-815976 收口入契约):llm_gateway astream 异常中断且已发过
      // chunk 时发出,此后流终止不会再有 done —— 半截回答必须如实告知截断,
      // 不再与完整回答同形。提示出口复用本端既有 FloatBox(与 onFallback 同形)
      onPartialDone: () => {
        // D3(2026-11-12):截断告知前冲刺 flush —— 已产出的半句不得留在 buffer(与 web #9 同纪律)
        contentBatcher.flush()
        reasoningBatcher.flush()
        showToast('warning', t('chat.partialDoneTitle'))
      },
      // G-425(默认档"只提示"):done 帧携带上游 finish/stop reason,判"输出被
      // max_tokens 截断"用共享层唯一助手(与 web 同一份,端内不另写判据),
      // 复用本端既有 FloatBox(与 onPartialDone 同一出口,不新立 UI)。
      onFinishReason: (event) => {
        // done 帧能力声明:只认严格 boolean,缺省不覆盖既有声明(与 Web readInterjectionDeclaration 同口径)。
        const declared = event.capabilities?.interjection
        if (typeof declared === 'boolean') setRuntimeInterjection(declared)
        if (isMaxTokensTruncatedFinishReason(event.finishReason)) {
          showToast('warning', t('chat.truncation.maxLengthNotice'))
        }
      },
      // D39 重试交代:与 AI 助手屏同一句词包(否则用户在流上只看到"卡住")
      onRetryScheduled: (event) => {
        // 2026-11-13(中间态收回):"第 N/M 次重试,X 秒后继续"写的是**未来时**,
        // 重试成功后必须撤回,否则这条留痕会一直说"X 秒后",而那个 X 秒早就过去了
        // (与 queued 提示同型的缺陷)。记下留痕 id,正文到达时撤。
        const id = showToast(
          'info',
          t('aiAssistant.gatewayRetry', {
            attempt: event.attempt,
            max: event.maxRetries,
            seconds: Math.max(1, Math.round(event.retryInMs / 1000)),
          }),
        )
        if (id) pendingNoticeIdsRef.current.push(id)
      },
      // AI 主动提问(交互帧):帧到即铺草稿(有推荐默认预选,用户可直接改选/自定义)。
      // 2026-12-14:卡改浮在输入条上方,不再需要"先点回答展开"这一步。
      onQuestion: (question) => {
        const entry = question as PendingQuestionEntry
        setPendingQuestions((prev) =>
          prev.some((q) => q.questionId === entry.questionId) ? prev : [...prev, entry],
        )
        setQuestionDrafts((prev) => {
          const next = { ...prev }
          for (const [key, draft] of Object.entries(buildInitialDrafts(subQuestionsOf(entry)))) {
            // 不覆盖已有草稿:同一帧重放不能让用户已填的答案被重置
            if (!(key in next)) next[key] = draft
          }
          return next
        })
      },
      // 提问结算(2026-11-13 立):answered/timeout/withdrawn/interrupted 四态都会发这一帧。
      // 此前本端只接 onQuestion 不接结算 ⇒ 超时/撤回/打断三态永远清不掉卡,
      // 界面停在"待回答"且点了没反应(那条提问早已失效,属于假 affordance)。
      // 按 questionId 精确清理,不无条件清空 —— 否则会误清另一条更新的提问。
      onQuestionResolved: (resolved) => {
        setPendingQuestions((prev) =>
          prev.some((q) => q.questionId === resolved.questionId)
            ? prev.filter((q) => q.questionId !== resolved.questionId)
            : prev,
        )
        // 结算即清草稿:留着会让下一条提问沿用上一条的选择
        setQuestionDrafts({})
      },
      // D77 业务表单请求(交互帧):帧→渲染态投影走 @ihui/shared(与小程序 chat.tsx 同一出口),
      // 本端 pendingForms 只留"交互区可见"这一维,卡本身由 businessForm.host 渲染。
      onFormRequest: (event) => {
        businessForm.onFormRequest(event)
        setPendingForms((prev) =>
          prev.some((f) => f.requestId === event.requestId)
            ? prev
            : [
                ...prev,
                { requestId: event.requestId, kind: event.kind, fieldCount: event.fields.length },
              ],
        )
      },
      // 断线重连:提示出口复用 FloatBox(与 web"网络波动,正在重连…"同族)
      onReconnect: (attempt, delayMs) => {
        showToast(
          'info',
          t('chat.reconnecting', { attempt, countdown: Math.max(1, Math.round(delayMs / 1000)) }),
        )
      },
      // 差距①第 ③④ 腿(2026-11-13):发送准入回执上屏。
      //
      // 为什么必须真上屏而不是只计数:台账 `no-admission-receipt-chain` 明确记着
      // 「回执落进没人读的内存键 = 本分组要防的复发形态」。本端 streamDiagRef 里有多个
      // 只计数的回调(agentDelta/memoryUpdates),但那是"本端确实没有该渲染位"的最小态;
      // 回执不同 —— 它有共享词表(streamErrors.admission.*)也有现成出口(showToast),
      // 只计数等于把一件用户该知道的事写进开发者日志。
      //
      // 只对**有信息量**的档位提示:accepted 与"我发出去了"同义反复(用户已看到消息上屏),
      // 再报一次是噪音;queued/rejected/duplicate 才是服务端新增的信息。
      //
      // ⚠️ accepted 时仍要做一件事(2026-11-13 修):后端在排队回合被晋升时会再发一帧
      // `admission{disposition:'accepted', queuedTurnId}`(llm.py 现读)。本端出口是 FloatBox
      // (会自动消失,不会像 extension 的持久 notice 那样永久停留),但若不理会晋升帧,
      // 用户看到"已排队"然后它自己消失,**之后再无下文** —— 不知道到底开始了没有。
      // 所以晋升时把提示改成"服务端已收下",给出明确收束(而不是让提示静默过期)。
      onSendAdmissionReceipt: (receipt) => {
        if (receipt.disposition === 'accepted') {
          // 只在本轮确实排过队(记过 queuedTurnId)时才更新,避免给直通场景凭空造一条提示
          const qid = receipt.queuedTurnId
          if (qid && queuedTurnRef.current === qid) {
            queuedTurnRef.current = null
            showToast('info', t('streamErrors.admission.admitted'))
          }
          return
        }
        const key = `streamErrors.admission.${receipt.disposition}`
        const label = t(key)
        let text = label === key ? receipt.disposition : label
        // queued 档带位次时补一句"前面还有 N 位"(ahead=0 表示下一位)。
        // 缺席 = 服务端没量到,**不当成 0**(与共享层 send-admission.ts 的 ahead 语义同纪律):
        // 把"没量到"渲染成"下一位"是在替服务端编造一个它没说的事实。
        if (receipt.disposition === 'queued' && typeof receipt.ahead === 'number') {
          text = `${text} · ${t('chat.admissionAhead', { n: receipt.ahead })}`
        }
        showToast(receipt.disposition === 'rejected' ? 'error' : 'info', text)
        queuedTurnRef.current =
          receipt.disposition === 'queued' ? (receipt.queuedTurnId ?? null) : null
      },
      // response 已到达(冷启动 watchdog 信号):本端无该 watchdog,最小态 = 计数
      onResponse: () => {
        streamDiagRef.current.response += 1
      },
      // 多 agent 分路增量:主屏无 agent 运行时面板(web 专用),最小态 = 计数 + 日志行
      onAgentDelta: (agentId, delta) => {
        streamDiagRef.current.agentDelta += 1
        log.info(
          `[chat] agent-delta #${streamDiagRef.current.agentDelta} agent=${agentId} len=${delta.length}`,
        )
      },
      // 记忆更新:主屏无「已记住」提示条,最小态 = 计数 + 日志行(条目数)
      // 2026-11-13 修「假接」:本端此前只把该帧写进 streamDiagRef + console.info ——
      // 那是**开发者日志**,用户看不到任何东西,而门禁按「回调已注册」判定为已接。
      // 这正是台账反复禁止的「把用户该知道的事写进只有开发者能发现的痕迹」。
      // 现在补上真出口:用 showToast 打一条「已记住 N 条」(与 web 的 memory-notice-bar 同语义,
      // 折叠展开属 web 特有形态,移动端保留计数即可,不新立 UI)。
      // 空数组 = 本轮无新记忆 ⇒ 不打扰(载荷注释明确了这个语义)。
      // 2026-11-13:hook 执行失败交代。hook 是用户配的自动化,跑挂了不交代,
      // 用户只会觉得"我配的没生效"。判据走共享层(端内不复制六态收窄)。
      onHookFailure: (event) => {
        const rec = readHookFailureEvent(event)
        if (!rec) return
        const view = hookFailureView(rec.state, rec.context)
        const name = rec.context.hookName ?? rec.context.hookEvent ?? '?'
        showToast(
          rec.state === 'timedOut' ? 'error' : 'info',
          `${t('chat.hookFailureTitle', { name })} · ${t(`${HOOK_FAILURES_NAMESPACE}.${view.titleKey}`)}`,
        )
      },
      onMemoryUpdates: (event) => {
        streamDiagRef.current.memoryUpdates += 1
        if (event.items.length === 0) return
        showToast('info', t('ai.stream.memoryRemembered', { n: event.items.length }))
      },
      // D155 下行告警(2026-11-13 收编):后端在流首产 deprecation-notice(厂商下发的
      // `deprecation_date` 进入 30 天提醒窗口时)。不接这三条回调 ⇒ 帧被静默丢弃,
      // 用户继续用一个即将下线的模型,直到某天它突然 404。
      //
      // 为什么接三条而不是一条统一回调:api-client 的解析层就是按帧分成三个
      // callback(与 web 的 send-message.ts:1502-1510 同一组),RN 不自造第二套
      // 归并层 —— 那会让"web 收到告警、RN 收不到"这类漂移无从对照。
      // severity 已由解析层归一成 info/warning/critical,这里只做色阶映射。
      onConfigWarning: (evt) => showToast('info', evt.message),
      onDeprecationNotice: (evt) => showToast('info', evt.message),
      onGuardianWarning: (evt) => showToast('info', evt.message),
      onError: (err, info) => {
        // D3(2026-11-12):错误前先 flush 累积 token,避免最后一批内容丢失(web #9 同纪律;
        // applyStreamError 只标错误态不裁正文,已产出的半句必须留在气泡里)
        contentBatcher.flush()
        reasoningBatcher.flush()
        // info 透传:errorCode 是"厂商账号额度耗尽"等稳定码的唯一判据(HTTP 仍回落默认 502)
        const formatted = formatSSEError(new Error(err), info)
        // G-248 R2:失败轮把本轮帧级 trace 一起进客户端日志(非视觉消费,不上屏)。
        // 值由 @ihui/api-client 认领并透传,端内不再解帧、不再重写 trace 合法性判据(§0.6/§22c)。
        {
          const roundTraceId = roundTraceIdRef.current
          logger.error(
            'mobile-rn/ChatScreen',
            'stream failed',
            roundTraceId === undefined
              ? { code: formatted.code, errorCode: formatted.errorCode, message: formatted.message }
              : {
                  code: formatted.code,
                  errorCode: formatted.errorCode,
                  message: formatted.message,
                  traceId: roundTraceId,
                },
          )
        }
        // 失败轮要"可辨认":此前只 toast,那条空 assistant 气泡既不进上下文也不给出口,
        // 界面上看成一轮"回答完了"。标记后由 renderMessage 渲染错误卡片 + 重试。
        setMessages((prev) => applyStreamError(prev, formatted.message))
        setIsStreaming(false)
        setStreamingAssistantId(null)
        abortRef.current = null
        if (formatted.severity === 'auth') {
          appAlert(formatted.title, formatted.message, [
            {
              text: t('chat.reloginBtn'),
              onPress: () => {
                // 服务端把这次会话判死了 ⇒ 走**被动失效**出口:先跳(同步可达),再清本地
                // 凭据。`expireAuth()` 不落登出标记(那是用户主动退出的语义),否则一次
                // 过期就把"记住密码/自动登录"永久压住 —— 与 RootNavigator 的 401 出口同形。
                navigateTo('Login')
                void expireAuth()
              },
            },
            { text: t('common.cancel'), style: 'cancel' },
          ])
        } else {
          // 失败轮已由 applyStreamError 落成对话内错误卡片(可回看 + 重试),不再重复记一条提示
          showToast('error', formatted.message, { record: false })
        }
      },
      // G-166:交代帧在本屏此前 0 注册 —— 后端发了 citations / injection_applied,
      // 端内回调表不认这两个 type 就什么都看不到(与"parser 有帧 ≠ 端内显示"同因)。
      // 累积口径与 AI 助手屏一致:引用**追加+去重**(整替会抹掉流首那批),注入按 kind 幂等追加。
      onCitations: (event) => {
        setMessages((prev) => {
          const next = [...prev]
          const last = next[next.length - 1]
          if (last && last.role === 'assistant') {
            next[next.length - 1] = {
              ...last,
              citations: appendCitationFrames(
                last.citations,
                (event.citations ?? []).map((x) => ({
                  source: x.source,
                  label: x.label,
                  ...(typeof x.url === 'string' ? { url: x.url } : {}),
                })),
              ),
            }
          }
          return next
        })
      },
      onInjectionApplied: (event) => {
        setMessages((prev) => {
          const next = [...prev]
          const last = next[next.length - 1]
          if (last && last.role === 'assistant') {
            next[next.length - 1] = {
              ...last,
              injections: applyInjectionFrame(last.injections, event),
            }
          }
          return next
        })
      },
      // D106 Steer(中途引导):ai-service 在 tool loop 边界注入引导后下发 steer 事件,
      // 这里逐字段承接(phase/text/timestamp/messageId)累积到最后一条 assistant 消息;
      // 空文本帧由 appendSteerFrames 整帧丢弃,不渲染空交代(与 AI 助手屏同一累积口径)。
      onSteer: (event) => {
        // steerNotices:@ihui/shared ChatMessage 无此字段(types 包只读不扩),
        // 流式期间以本地交集类型承载(落库由 api 侧写 metadata.steerApplied,读回见
        // loadConversationMessages),渲染透传见 toChatScreenMessage。
        type StreamMessageWithSteer = ChatMessageWithSteer
        setMessages((prev) => {
          const next = [...prev]
          const last = next[next.length - 1] as StreamMessageWithSteer | undefined
          if (last && last.role === 'assistant') {
            const notices = appendSteerFrames(last.steerNotices, event)
            if (notices.length > 0) {
              next[next.length - 1] = { ...last, steerNotices: notices } as StreamMessageWithSteer
            }
          }
          return next
        })
      },
      // D136(承 V4 #94/D84):高危工具审批帧 —— 载荷已由 streamChat 内置解析
      // (api-client tryParseToolApproval,与 web 同一投影),这里只交给审批队列;
      // 不注册回调 ⇒ 帧照旧静默丢弃(本票立因:手机上高危操作没有任何弹窗)。
      onToolApproval: (event) => {
        // D-07(2026-10-26):失效留痕帧不弹审批浮层 —— 该 approvalId 已无活等待者,
        // 只给用户一条可读提示(与 web 同一条共享键,端内不抄第二份措辞)。
        if (event.expired) {
          showToast('info', t('chat.approvalExpiredNotice', { toolName: event.toolName }))
          return
        }
        toolApproval.onToolApproval(event)
      },
      // G-248 R2:帧级 traceId 的端内消费出口(值=本轮第一个被判为合法的帧带的那个,只认一次)。
      onTraceId: (traceId) => {
        if (roundTraceIdRef.current !== undefined) return
        roundTraceIdRef.current = traceId
        logger.info('mobile-rn/ChatScreen', 'stream traceId', traceId)
      },
      onDone: () => {
        // D3(2026-11-12):定稿前冲刺 flush —— 末批 token 还在 pending 时不得收帧
        // (web 1792 行同款注释:"否则最后一批内容会被 cancel 直接丢弃")
        contentBatcher.flush()
        reasoningBatcher.flush()
        setIsStreaming(false)
        setStreamingAssistantId(null)
        abortRef.current = null
      },
    })
  }

  // 桥接:供提问卡的 legacy 回退调用(定义在 send 之后,避免 TDZ)
  sendRefForQuestion.current = (text: string) => void send(text)

  /**
   * 票 68:终止在途流的唯一出口。「停止」按钮与下面的换档 effect 都走这里,
   * 差别只在要不要给用户一个看得见的理由(notice)—— 用户自己点停止不需要解释。
   * 提示出口复用本端已有的 FloatBox(showToast),不新立 UI 面(AGENTS §17)。
   */
  const terminateStream = useCallback(
    (notice?: string): boolean => {
      // D3(2026-11-12):终止前冲刺 flush —— 停止/换档掐流时,已产出但未提交的末批
      // 内容留在屏上(与 onDone/onError 同纪律;web 的 cancel 档只用于切换会话后内容已定稿的场合)。
      streamBatchersRef.current?.content.flush()
      streamBatchersRef.current?.reasoning.flush()
      return terminateActiveStream({
        abortRef,
        reclaimStreaming: () => {
          setIsStreaming(false)
          setStreamingAssistantId(null)
        },
        ...(notice ? { notice, showNotice: (message: string) => showToast('info', message) } : {}),
      })
    },
    [showToast],
  )

  const stop = (): void => {
    terminateStream()
    // 置空是这条路径改造前就有的行为(停止钮按下去立刻回落);换档那条不置空,
    // 控制器交给该流自己的 onError/onDone 回收。
    abortRef.current = null
  }

  // 票 68(语义照 web `use-chat.ts` 与小程序 `pkg-ai/ai/chat.tsx` 的换档 effect):
  // 流式中切换模型 ⇒ 终止当前这一轮,并让本轮/下一轮自动带入新模型(用户不必重发、也不必重开对话)。
  // 首帧与 fetchModels 回填时 previous/current 相同 ⇒ 判据不成立 ⇒ 什么都不做(不该凭空打断)。
  useEffect(() => {
    const previousModel = previousModelRef.current
    modelRef.current = model
    previousModelRef.current = model
    if (
      !shouldTerminateForModelSwitch({
        previousModel,
        currentModel: model,
        hasLiveStream: Boolean(abortRef.current),
      })
    ) {
      return
    }
    terminateStream(t('chat.modelSwitchStopped', { model }))
  }, [model, terminateStream, t])

  /** 失败轮重试:重发最后一条用户提问,并把历史截到它之前(失败轮不留进上下文)
   *  send 未包 useCallback(每轮渲染重建),故经 ref 间接调用,免得 retryLastTurn 身份每轮都变 */
  const sendRef = useRef(send)
  /** 重新生成链（先取版本族坐标再起流）的防重入锁，避免连点两下发两条同族请求。 */
  const regeneratePendingRef = useRef(false)
  useEffect(() => {
    sendRef.current = send
  })

  // D38/W27:流结束自动补答 —— 队列非空即出队队首重发（对齐 Web controller，不区分
  // 模式；steer 模式下显式「打断并发送」入队的条目同样由这里补答）。
  useEffect(() => {
    if (isStreaming) return
    if (sideQueue.length === 0) return
    const head = sideQueue[0]
    if (!head) return
    setSideQueue((prev) => prev.filter((q) => q.id !== head.id))
    void sendRef.current(head.text)
  }, [isStreaming, sideQueue])

  // ── D38 队列交互动作(许可判定在 QueueInteractionBar 内复用 D69/D38,这里只做状态写) ──
  const handleQueueReorder = (fromIndex: number, toIndex: number): void => {
    setSideQueue((prev) => [...reorderQueue(prev, fromIndex, toIndex)])
  }
  const handleQueueUndo = (itemId: string): void => {
    const item = sideQueue.find((q) => q.id === itemId)
    setSideQueue((prev) => prev.filter((q) => q.id !== itemId))
    // W27 同形:撤回 = 移除并把文本退回输入框(已有内容换行拼接)
    if (item) setPrompt((p) => (p ? `${p}\n${item.text}` : item.text))
  }
  const handleQueueEdit = (itemId: string, text: string): void => {
    setSideQueue((prev) => [...applyQueueEdit(prev, itemId, { text })])
  }
  const handleQueueGuide = (itemId: string): void => {
    void guideQueuedItem(itemId)
  }
  const retryLastTurn = useCallback((): void => {
    const lastUserIdx = messages.map((m) => m.role).lastIndexOf('user')
    const text = resendTargetText(messages)
    if (lastUserIdx < 0 || !text) return
    const base = messages.slice(0, lastUserIdx)
    void sendRef.current(text, base)
  }, [messages])

  /** 画布错误节点重试 / 最新回答重新生成：
   *  - 失败轮/纯本地新聊/未落库消息：沿用旧链路（截断后普通重发），不伪造版本族；
   *  - 已落库会话：与 Web/小程序同一契约先 POST /regenerate 取 rootId/nextSiblingIndex，
   *    再以 sibling 坐标复用 send 的流式链路（不重复追加用户消息、旧回复保留可切换）。 */
  const retryFlowMessage = useCallback(
    async (messageId: string): Promise<void> => {
      if (isStreaming || regeneratePendingRef.current) return
      const targetIdx = messages.findIndex((m) => m.id === messageId)
      const target = targetIdx >= 0 ? messages[targetIdx] : undefined
      if (!target || target.role !== 'assistant') return
      const visibleTargetIdx = visibleMessages.findIndex((m) => m.id === target.id)
      const source = visibleTargetIdx >= 0 ? visibleMessages : messages
      const idx = visibleTargetIdx >= 0 ? visibleTargetIdx : targetIdx
      let userIdx = idx - 1
      while (userIdx >= 0 && source[userIdx]?.role !== 'user') userIdx -= 1
      if (userIdx < 0) return
      const text = source[userIdx]?.content?.trim()
      if (!text) return
      if (isErrorTurn(target) || !conversationId) {
        void sendRef.current(text, source.slice(0, userIdx))
        return
      }
      regeneratePendingRef.current = true
      try {
        const rawTargetId = versionRawIdOf(target)
        const res = await regenerateConversation(conversationId, rawTargetId)
        if (!res.success || !res.data) throw new Error(res.error || 'regenerate rejected')
        const { rootId, nextSiblingIndex } = res.data
        // 族根首次开族时服务端补 siblingIndex=0；本地同步补坐标，投影/rootInSet 防御才认得出族根。
        setMessages((prev) =>
          prev.map((m) =>
            versionRawIdOf(m) === rootId &&
            (m.siblingIndex === null || m.siblingIndex === undefined)
              ? { ...m, parentMessageId: null, siblingIndex: 0 }
              : m,
          ),
        )
        const context = source.slice(0, userIdx + 1)
        void sendRef
          .current(text, context, {
            regenerateVersion: { rootId, siblingIndex: nextSiblingIndex },
          })
          .finally(() => {
            regeneratePendingRef.current = false
          })
      } catch {
        regeneratePendingRef.current = false
        showToast('error', t('ai.messageVersion.regenerateFailed'))
      }
    },
    [messages, visibleMessages, conversationId, isStreaming, showToast, t],
  )

  // ── 素材库(「我的创作」) ──
  /** 按分类加载素材库(对齐 Uniapp loadMaterialContent;数据源 getMyCreation,按分类映射 API type;
   *  audio 无对应类型 → 空态) */
  const loadMaterials = useCallback(
    (category: string): void => {
      setMaterialLoading(true)
      const apiType = materialApiTypeForCategory(category)
      if (apiType === null) {
        // 音频无对应后端类型,直接空态(对齐 Uniapp tab4 加载空列表)
        setMaterialItems([])
        setMaterialLoading(false)
        return
      }
      void getMyCreation(apiType, { page: 1, pageSize: 50 })
        .then((res) => {
          if (res.success) {
            setMaterialItems(res.data.list.map((it) => mapMyCreationItem(it, category, t)))
          } else {
            setMaterialItems([])
          }
        })
        .catch(() => setMaterialItems([]))
        .finally(() => setMaterialLoading(false))
    },
    [t],
  )

  /** 切素材分类:先切 tab 再加载对应类型数据(对齐 Uniapp handleMaterialTabChange → loadMaterialContent) */
  const handleMaterialCategoryChange = useCallback(
    (key: string): void => {
      setMaterialTab(key)
      loadMaterials(key)
    },
    [loadMaterials],
  )

  /**
   * 我的创作:入口在输入行「+」面板主入口行;
   *  打开素材库默认切回文本 tab 并加载,对齐 Uniapp materialTab=1 + loadMaterialContent(1)
   */
  const showMyCreation = useCallback((): void => {
    setShowMaterialList(true)
    setMaterialTab('text')
    void loadMaterials('text')
  }, [loadMaterials])

  /** 关闭素材库弹窗(仅收弹窗) */
  const closeMaterialList = useCallback((): void => {
    setShowMaterialList(false)
  }, [])

  // ── BottomActionBar 核心事件回调(10 个核心) ──

  /** toggle-voice-input:切换语音输入(复用 useChatInput 平台能力) */
  const toggleVoiceInput = (): void => {
    onInputVoiceToggle()
  }

  /** showModelConfig:显示模型配置(对齐 Uniapp ai_index.vue 行 104 ModelConfigDialog) */
  const showModelConfig = (): void => {
    setModelConfigVisible(true)
  }

  /** show-model-list:显示模型列表(对齐 Uniapp ai_index.vue 行 32 ModelList) */
  const showModelList = (): void => {
    setModelListVisible(true)
  }

  /** show-agent-list:显示 Agent 列表(对齐 Uniapp ai_index.vue 行 34 AgentList) */
  const showAgentList = (): void => {
    setAgentListVisible(true)
  }

  /** 当前选中模型 category → ModelConfigDialog 期望的 ModelConfigType。
   *  旧的输入框上方横滑模型类型按钮已移除（2026-12-23，对齐 Web 主输入框）：
   *  模型统一从输入框模型钮进入全量列表，配置弹窗形态由实际选中的模型分类决定。 */
  const getModelConfigType = (): ModelConfigType => {
    const category = models.find((m) => m.id === model)?.category
    switch (category) {
      case 'image':
        return 'image'
      case 'video':
        return 'video'
      case 'tts':
      case 'asr':
        return 'audio'
      default:
        return 'text'
    }
  }

  /** remove-image:删除图片(复用 useChatInput onInputRemoveFile) */
  const removeImage = useCallback(
    (id: string): void => {
      onInputRemoveFile(id)
    },
    [onInputRemoveFile],
  )

  /** update:prompt:更新输入内容 */
  const updatePrompt = (value: string): void => {
    setPrompt(value)
  }

  // ── BottomActionBar 其余事件 stub(对齐 Uniapp 30+ 事件,后续 H22 补全) ──
  // H22 接线:handleInputFocus/handleInputBlur 记录键盘焦点状态 inputFocused(供 isInputFocused 等 UI 调整)。
  const handleInputFocus = (): void => setInputFocused(true)
  const handleInputBlur = (): void => setInputFocused(false)

  /** function-handle:打开功能面板(对齐 Uniapp function-handle 子组件,6 项 AI 功能)。
   *  面板(BottomPops)与滑出区(isShowIcon)解耦:开一个面板时关另一个,互斥防叠加 */
  const handleFunctionHandle = (): void => {
    setFunctionPanelVisible(true)
  }

  /** 文件上传(对齐 Uniapp source-handle 文件上传:DocumentPicker 选文件 → uploadFileMultipart 上传) */
  const handleFileUpload = useCallback(async (): Promise<void> => {
    setFileUploadVisible(false)
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [...UPLOAD_DOCUMENT_MIMES],
        copyToCacheDirectory: true,
        multiple: false,
      })
      if (result.canceled || result.assets.length === 0) return
      const asset = result.assets[0]!
      setFileUploading(true)
      const up = await uploadFileMultipart({
        uri: asset.uri,
        type: asset.mimeType ?? 'application/octet-stream',
        name: asset.name ?? `file-${Date.now()}`,
      })
      if (up.success && up.data?.path) {
        const fileName = asset.name ?? t('home.fallbackFileName')
        const fileUrl = up.data.path
        setPrompt((p) =>
          p ? `${p}\n[文件] ${fileName} ${fileUrl}` : `[文件] ${fileName} ${fileUrl}`,
        )
        showToast('success', t('home.uploadedNameToast', { name: fileName }))
      } else {
        showToast('warning', t('home.fileUploadFailed'))
      }
    } catch {
      showToast('warning', t('home.filePickRetry'))
    } finally {
      setFileUploading(false)
    }
  }, [showToast, setPrompt, t])

  /** 关闭功能/来源面板 */
  const closeFunctionPanel = (): void => setFunctionPanelVisible(false)

  /**
   * 2026-10-16 录音消息:长按录音松手 → 上传本地 m4a → 按已有语音气泡结构发送
   * (`voiceBubbleContent`:能被 parseMessageContent 切成唯一 audio 段,对方可回听)。
   * 上传走既有 uploadFileMultipart(后端白名单已开 m4a/mp3/wav/aac);
   * 发送复用 send(登录/VIP/流式入队校验齐全),不新造 LLM 调用链。
   * 收不成气泡的地址不发,避免把标记原文当纯文本送出去。
   */
  const handleVoiceRecorded = useCallback(
    async (uri: string, durationSec: number): Promise<void> => {
      if (!uri) return
      try {
        const up = await uploadFileMultipart({
          uri,
          type: 'audio/m4a',
          name: `voice-${Date.now()}.m4a`,
        })
        if (up.success && up.data?.path) {
          const content = voiceBubbleContent(resolveFileUrl(up.data.path), durationSec)
          if (!content) {
            showToast('warning', t('home.voiceUploadRetry'))
            return
          }
          void sendRef.current(content)
        } else {
          showToast('warning', t('home.voiceUploadRetry'))
        }
      } catch {
        showToast('warning', t('home.voiceUploadRetry'))
      }
    },
    [showToast, t],
  )

  /**
   * 2026-12-23:作业拍照批改快捷按钮。
   * 已有图片附件 ⇒ 直接上传并带「帮我批改这份作业」发送；没有图 ⇒ 先弹相册，选中后自动上传并发送。
   * 复用 uploadFileMultipart + sendRef.current，不新造发送链。
   */
  const handleQuickMarkingPrompt = useCallback(async (): Promise<void> => {
    if (quickMarkingBusy || isStreaming) return
    setQuickMarkingBusy(true)
    try {
      let targets = inputFiles.filter((file) => file.type === 'image')
      if (targets.length === 0) {
        const picked = await onInputAddImage()
        if (!picked) return
        targets = [picked]
      }
      const imageLines: string[] = []
      for (let index = 0; index < targets.length; index += 1) {
        const file = targets[index]!
        const up = await uploadFileMultipart({
          uri: file.url,
          type: 'image/jpeg',
          name: file.filename ?? `homework-${Date.now()}-${index}.jpg`,
        })
        if (!up.success || !up.data?.path) {
          showToast('warning', t('eduMarking.uploadFailed'))
          return
        }
        imageLines.push(`![作业图](${up.data.path})`)
      }
      for (const file of targets) onInputRemoveFile(file.id)
      const content = `${imageLines.join('\n')}\n${AI_MARKING_QUICK_PROMPT}`
      void sendRef.current(content)
    } catch {
      showToast('warning', t('eduMarking.uploadFailed'))
    } finally {
      setQuickMarkingBusy(false)
    }
  }, [inputFiles, isStreaming, onInputAddImage, onInputRemoveFile, quickMarkingBusy, showToast, t])

  // ── D126 实时语音(回合式):建会话 → live → 按住说话(原始录音)→ 松手 turn → 播响应 ──
  const handleRealtimeTurn = useCallback(
    async (uri: string): Promise<void> => {
      const sid = realtimeSessionRef.current
      if (!sid || !uri) return
      setTurnBusy(true)
      setTurnNote(undefined)
      try {
        const blob = await (await fetch(uri)).blob()
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result))
          reader.onerror = () => reject(reader.error)
          reader.readAsDataURL(blob)
        })
        const audioBase64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
        const result = await turnVoiceSession(sid, audioBase64, { filename: 'turn.m4a' })
        setTurnNote(result.note ?? undefined)
        if (result.audioBase64) {
          // 复用 TTS 既有播放链:base64 → 缓存文件 → ttsPlayer(Hermes 内建 atob,RN>=0.74)
          const bin = atob(result.audioBase64)
          const bytes = new Uint8Array(bin.length)
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
          const audioFile = new File(Paths.cache, `voice-turn-${Date.now()}.mp3`)
          audioFile.write(bytes)
          ttsPlayer.replace(audioFile.uri)
          ttsPlayer.play()
        } else if (result.responseText.trim()) {
          setPrompt((p) => (p ? `${p}\n${result.responseText}` : result.responseText))
        }
      } catch (e) {
        showToast('warning', toFriendlyOr(e, t('chat.roundFailed')))
      } finally {
        setTurnBusy(false)
      }
    },
    [showToast, ttsPlayer, t],
  )
  // 原始录音模式:跳过 STT,松手把录音文件交给 handleRealtimeTurn(面板为 Modal,与输入条录音天然互斥)
  const realtimeRecorder = useVoiceRecorder({
    transcribe: false,
    onRecorded: (uri) => {
      void handleRealtimeTurn(uri)
    },
  })
  const startRealtimeVoice = useCallback(async (): Promise<void> => {
    if (realtimeVoiceState === 'connecting' || realtimeVoiceState === 'live') return
    setRealtimeVoiceState('connecting')
    setRealtimeErrorText(undefined)
    try {
      const session = await createVoiceSession()
      realtimeSessionRef.current = session.sessionId
      setRealtimeVoiceState('live')
    } catch (e) {
      setRealtimeVoiceState('error')
      setRealtimeErrorText(errorMessageOr(e, t('chat.connectFailRetry')))
    }
  }, [realtimeVoiceState, t])
  const handleRealtimeTalkPress = useCallback(
    (pressed: boolean): void => {
      if (pressed) {
        void realtimeRecorder.start()
        return
      }
      void realtimeRecorder.stop()
    },
    [realtimeRecorder],
  )
  const closeRealtimeVoice = useCallback((): void => {
    const sid = realtimeSessionRef.current
    realtimeSessionRef.current = null
    setRealtimeVoiceState('idle')
    setTurnNote(undefined)
    setTurnBusy(false)
    if (sid) void closeVoiceSession(sid).catch(() => {})
  }, [])

  /**
   * P1.1 转语音:打开语音类型选项 Modal,调用真实 TTS 接口并播放生成的音频。
   */
  const openTtsPanel = (): void => {
    setFunctionPanelVisible(false)
    setTtsVisible(true)
  }
  const handleTtsSelect = async (voiceType: string): Promise<void> => {
    const lastAi = [...messages]
      .reverse()
      .find((message) => message.role === 'assistant' && message.content.trim())
    if (!lastAi) {
      setTtsVisible(false)
      showToast('info', t('chat.noMsgToTts'))
      return
    }

    setTtsLoading(true)
    try {
      const voice =
        voiceType === '女声' ? 'longyue' : voiceType === '儿童' ? 'longxiaochun' : 'longxiaochun'
      const audio = await fetchTextToSpeechAudio(lastAi.content, voice)
      const audioFile = new File(Paths.cache, `tts-${Date.now()}.mp3`)
      audioFile.write(new Uint8Array(await audio.arrayBuffer()))
      ttsPlayer.replace(audioFile.uri)
      ttsPlayer.play()
      setTtsVisible(false)
      showToast('success', t('chat.ttsSuccess', { voice: voiceType }))
    } catch {
      showToast('error', t('chat.ttsFailRetry'))
    } finally {
      setTtsLoading(false)
    }
  }

  /**
   * P1.2 收藏:切换最近一条 assistant 消息的收藏状态。
   * 已接入 batchOperateConversations('favorite'/'unfavorite', [conversationId])(对话级收藏,
   * 后端 /api/chat/conversations/batch)。当前对话无 DB id(新会话/纯本地消息)时降级为
   * 本地 Set 跟踪 UI 状态 + toast,接口异常不阻塞收藏流程。
   */
  const toggleFavorite = useCallback((): void => {
    setFunctionPanelVisible(false)
    const lastAi = [...messages].reverse().find((m) => m.role === 'assistant' && m.content.trim())
    if (!lastAi) {
      showToast('info', t('chat.noMsgToFav'))
      return
    }
    const isFavorited = favoritedMessageIds.has(lastAi.id)
    const applyLocalToggle = (): void => {
      setFavoritedMessageIds((prev) => {
        const next = new Set(prev)
        if (isFavorited) next.delete(lastAi.id)
        else next.add(lastAi.id)
        return next
      })
    }
    // 无 conversationId(未关联后端对话)时降级:仅本地 UI 状态,不调 API
    if (!conversationId) {
      applyLocalToggle()
      showToast('success', isFavorited ? t('chat.favOff') : t('chat.favOn'))
      return
    }
    void batchOperateConversations(isFavorited ? 'unfavorite' : 'favorite', [conversationId])
      .then((res) => {
        if (res.success) {
          applyLocalToggle()
          showToast('success', isFavorited ? t('chat.favOff') : t('chat.favOn'))
        } else {
          showToast('error', t('chat.favOpFail', { reason: res.error ?? t('mat.unknown') }))
        }
      })
      .catch(() => showToast('error', t('chat.favFailRetry')))
  }, [conversationId, favoritedMessageIds, messages, showToast, t])

  /**
   * P1.4 网页链接确认:将输入的 URL 作为消息发送。
   * 复用 send(overrideText) 走完整的登录/VIP/流式校验链路。
   */
  const handleUrlConfirm = async (): Promise<void> => {
    const url = urlInputValue.trim()
    setUrlInputVisible(false)
    setUrlInputValue('')
    if (!url) return
    await send(url)
  }

  /** 清空对话(对齐 Uniapp ai_index.vue clearMessages,二次确认 + 重置 messages/materialCards/prompt) */
  const confirmClearMessages = (): void => {
    setFunctionPanelVisible(false)
    if (messages.length === 0) {
      showToast('warning', t('chat.chatEmptyToast'))
      return
    }
    appAlert(t('chat.clearDialogTitle'), t('chat.clearDialogBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('chat.clearOk'),
        style: 'destructive',
        onPress: () => {
          setMessages([])
          setActiveVersionByRoot({})
          // 清空对话是破坏性语义:内存清空 + 盘上记录一并抹掉(见 resetNotices)
          resetNotices(null)
          setMaterialCards([])
          setPrompt('')
          terminateStream()
          abortRef.current = null
          // 清空后视为新会话,收藏降级为本地 UI 状态
          setConversationId(null)
        },
      },
    ])
  }

  /** 把当前消息列表格式化为可分享文本(对齐 Uniapp 导出对话格式) */
  const formatMessagesText = useCallback((): string => {
    if (messages.length === 0) return t('chat.exportEmptyTitle')
    const lines: string[] = [t('chat.exportHeader'), '================']
    messages.forEach((m) => {
      const speaker = m.role === 'user' ? '我' : m.role === 'assistant' ? 'AI' : m.role
      lines.push(`【${speaker}】${m.content}`)
    })
    return lines.join('\n')
  }, [messages, t])

  // ── 分享领智汇值弹窗(对齐 Uniapp showSharePointsPopup / first/share/show) ──
  // 触发:任意分享动作成功后自动检查首次分享奖励(未领取则弹窗);领取走 /api/share/first-claim(幂等)。
  const hideSharePoints = (): void => setShareValueVisible(false)

  /** 首次分享奖励自动触发:分享成功后查询未领取状态,可领则弹分享领智汇值弹窗 */
  const maybeTriggerFirstShareReward = useCallback(async (): Promise<void> => {
    try {
      const res = await getShareFirstStatus()
      if (res.success && res.data.canClaim) {
        setShareFirstReward(res.data.rewardPoints)
        setShareValueVisible(true)
      }
    } catch {
      // 接口异常静默降级,不阻塞分享流程
    }
  }, [])

  /** 导出对话(对齐 Uniapp handleExport,统一走分享服务) */
  const handleExportMessages = async (): Promise<void> => {
    setFunctionPanelVisible(false)
    const outcome = await share({
      text: prepareOutbound(formatMessagesText(), { maskPhone: true }).text,
    })
    // 只有真的分享出去才计首次分享奖励;用户取消不算
    if (outcome === 'shared') void maybeTriggerFirstShareReward()
  }

  /** 分享对话(对齐 Uniapp handleShareChat,与导出共用统一分享,语义独立) */
  const handleShareChat = async (): Promise<void> => {
    setFunctionPanelVisible(false)
    const outcome = await share({
      text: prepareOutbound(formatMessagesText(), { maskPhone: true }).text,
    })
    // 只有真的分享出去才计首次分享奖励;用户取消不算
    if (outcome === 'shared') void maybeTriggerFirstShareReward()
  }

  /**
   * function-handle 面板 6 项列表(对齐 Uniapp function-handle 子组件)。
   * 1. 切换模型 → 复用 ModelList 弹窗(setModelListVisible)
   * 2. 清空对话 → 确认弹层二次确认
   * 3. 导出对话 → shareContent 分享对话文本
   * 4. 分享对话 → shareContent(语义独立,UI 入口分离)
   * 5. 转语音 → 真实 TTS(fetchTextToSpeechAudio + expo-audio 播放,openTtsPanel)
   * 6. 收藏 → batchOperateConversations('favorite'/'unfavorite', [conversationId])
   */
  const functionPanelItems: readonly PanelItem[] = [
    {
      key: 'switch-model',
      label: t('chat.menuSwitchModel'),
      Icon: RefreshCw,
      onPress: () => {
        setFunctionPanelVisible(false)
        setModelListVisible(true)
      },
    },
    {
      key: 'clear-messages',
      label: t('chat.menuClear'),
      Icon: Trash2,
      onPress: confirmClearMessages,
    },
    {
      key: 'export',
      label: t('chat.menuExport'),
      Icon: Download,
      onPress: () => {
        void handleExportMessages()
      },
    },
    {
      key: 'share',
      label: t('chat.menuShare'),
      Icon: ShareGlyph,
      onPress: () => {
        void handleShareChat()
      },
    },
    {
      key: 'tts',
      label: t('chat.menuToVoice'),
      Icon: Volume2,
      onPress: openTtsPanel,
    },
    {
      key: 'favorite',
      label: t('chat.menuFavorite'),
      Icon: Star,
      onPress: toggleFavorite,
    },
    // ── 素材/输入来源入口(2026-11-04 门285 收口:来源面板并入功能面板,
    //     BottomActionBar 的 onSourceHandle 已删,两端 props 面对齐且入口不丢失) ──
    {
      key: 'material',
      label: t('chat.menuMaterial'),
      Icon: BookOpen,
      onPress: () => {
        setFunctionPanelVisible(false)
        showMyCreation()
      },
    },
    {
      key: 'voice-notes',
      label: t('chat.menuVoiceNote'),
      Icon: Mic,
      onPress: () => {
        setFunctionPanelVisible(false)
        setNotesVisible(true)
      },
    },
    {
      key: 'quick-notes',
      label: t('quickNotes.menuEntry'),
      Icon: PenLine,
      onPress: () => {
        setFunctionPanelVisible(false)
        setQuickNotesVisible(true)
      },
    },
    {
      key: 'web-link',
      label: t('chat.menuWebLink'),
      Icon: Link,
      onPress: () => {
        setFunctionPanelVisible(false)
        setUrlInputVisible(true)
      },
    },
    {
      key: 'file-upload',
      label: t('chat.menuFileUpload'),
      Icon: Paperclip,
      onPress: () => {
        setFunctionPanelVisible(false)
        setFileUploadVisible(true)
      },
    },
    {
      key: 'history',
      label: t('chat.menuHistory'),
      Icon: MessageSquare,
      onPress: () => {
        setFunctionPanelVisible(false)
        setDrawerVisible(true)
      },
    },
    // 2026-12-06 用户实报「远程入口用户怎么能找到」:对话页功能面板也补一键直达,
    // 与「我的」页首屏卡片、侧边抽屉三处同源入口;未登录先走登录。
    {
      key: 'remote-control',
      label: t('chat.menuRemoteControl'),
      Icon: MonitorSmartphone,
      onPress: () => {
        setFunctionPanelVisible(false)
        if (authUser) navigation.navigate('Remote')
        else navigation.navigate('Login')
      },
    },
    {
      key: 'infinite-canvas',
      label: t('chat.menuInfiniteCanvas'),
      Icon: Workflow,
      onPress: () => {
        setFunctionPanelVisible(false)
        setCanvasOpen(true)
      },
    },
  ]

  /**
   * icon-click:图标按钮点击(按 type 分发,对齐 Uniapp handleIconClick(type))。
   * album → 相册选图;camera → 相机拍摄(待接原生,占位提示);file / wxfile → 文件选择上传。
   */
  const handleIconClick = (type: BottomActionBarIconType): void => {
    if (type === 'album') {
      onInputAddImage()
      return
    }
    if (type === 'camera') {
      showToast('info', t('chat.camSoonHint'))
      return
    }
    // file / wxfile → 文件选择上传(复用 handleFileUpload DocumentPicker 流程)
    void handleFileUpload()
  }

  /** plus-toggle:输入行「+」按钮(对齐 Uniapp functionHandle → isShowIcon 切换)。
   *  展开:收起键盘 + 关闭 BottomPops 面板(互斥);收起:仅折叠滑出区 */
  const handlePlusToggle = (): void => {
    if (!inputPanelVisible) {
      Keyboard.dismiss()
      setFunctionPanelVisible(false)
    }
    setInputPanelVisible(!inputPanelVisible)
  }

  // ── BottomActionBar 其余事件(补齐,全部纯前端逻辑,不涉及新后端接口) ──

  /** start-long-press / end-long-press:语音按钮长按开始/结束录音(复用 useChatInput 录音能力) */
  const handleStartLongPress = (): void => {
    if (!isVoiceMode) onInputVoiceToggle()
    void onInputVoiceStart()
  }
  const handleEndLongPress = (): void => {
    void onInputVoiceEnd()
  }

  /** input-click:输入框点击(标记聚焦,供 isInputFocused 等 UI 调整) */
  const handleInputClick = (): void => {
    setInputFocused(true)
  }

  /** model-config-change:模型名/配置按钮长按触发(对齐 Uniapp 长按进模型配置)→ 打开模型配置弹窗 */
  const handleModelConfigChange = (_config: unknown): void => {
    setModelConfigVisible(true)
  }

  /**
   * 模型配置弹窗编辑：把整表单 diff 成「这次实际改动的键」，逐键写 store。
   * 不把弹窗展示的默认值当覆盖写盘；某个键清空时 store 会 delete，自然回落默认。
   * conversationId 为空（纯本地新聊）时写全局 defaults，与 Web 的会话作用域同义。
   */
  const handleModelConfigEdited = (next: ModelConfig): void => {
    for (const key of changedModelConfigKeys(modelConfig, next)) {
      setModelConfigParam(conversationId, key, next[key])
    }
  }

  // ── 共享组件渲染回调 ──

  /** 领取首次分享奖励(幂等:已领过后端返回 409) */
  const handleClaimShareReward = async (): Promise<void> => {
    try {
      const res = await claimShareFirstReward()
      hideSharePoints()
      if (res.success) {
        showToast('success', t('chat.shareClaimed', { points: formatZhihui(res.data.points) }))
      } else {
        showToast('info', res.error ?? t('chat.shareClaimedOnce'))
      }
    } catch (e: unknown) {
      const detail = errorMessageOr(e, typeof e === 'string' ? e : '')
      showToast('error', detail.trim() ? toUserFriendlyMessage(e) : t('chat.shareClaimFailed'))
    }
  }

  // ── 长按消息:截图 + 分享(chatAlert.longPress.*) ──
  // 复用 shared ChatScreen 已接好的 onLongPress 传递;此处通过 renderMessage 的 Pressable 触发。
  const handleLongPressMessage = useCallback(
    async (msg: ChatScreenMessage): Promise<void> => {
      let uri: string | undefined
      const node = messageRefs.current.get(msg.id)
      if (node) {
        try {
          uri = await captureRef(node, { format: 'png', quality: 0.9 })
        } catch {
          uri = undefined
        }
      }
      const title =
        msg.role === 'user' ? t('chatAlert.longPress.myTitle') : t('chatAlert.longPress.aiTitle')
      const outboundText = prepareOutbound(msg.content, { maskPhone: true }).text
      const shareText = uri
        ? isHttpShareUrl(uri)
          ? { url: uri, text: outboundText }
          : { fileUri: uri, text: outboundText }
        : { text: outboundText }
      appAlert(title, t('chatAlert.longPress.message'), [
        {
          text: t('chatAlert.longPress.shareBtn'),
          onPress: () => {
            void share(shareText)
          },
        },
        {
          text: t('selectionAnnotations.addAnnotation'),
          onPress: () => {
            addAnnotation(conversationId, msg.id, msg.content)
            showToast('info', t('selectionAnnotations.addAnnotation'))
          },
        },
        { text: t('common.cancel'), style: 'cancel' },
      ])
    },
    [t, showToast, conversationId],
  )

  // D111:工作区权限档(null = 尚未取到/取数失败 → 整行隐藏,不假装知道档位;与 AI 助手屏同一取数)。
  const [workspaceTier, setWorkspaceTier] = useState<string | null>(null)
  useEffect(() => {
    let cancelled = false
    getWorkspacePermissionDefault()
      .then((res) => {
        if (!cancelled && res.success && res.data) setWorkspaceTier(res.data.mode)
      })
      .catch(() => {
        // 取数失败:保持 null,该行隐藏
      })
    return () => {
      cancelled = true
    }
  }, [])

  // D180 批注冷启动回填:从 AsyncStorage 取回上一轮会话留存的批注(对齐 web 的 persist rehydrate)。
  // 取不到/解析失败由 store 自己吞掉并保持空态,这里只负责在挂载时触发一次。
  useEffect(() => {
    void rehydrateSelectionAnnotations()
  }, [])

  // D111 消息反馈:点赞/点踩走 @ihui/api-client 唯一出口(rateChatMessage),不裸 fetch。
  const rateMessage = useCallback(
    async (messageId: string, next: MessageRating): Promise<void> => {
      try {
        await rateChatMessage({ messageId, rating: next })
      } catch {
        // 原实现失败完全不吭声:用户点了赞/踩,界面没有任何变化也看不出有没有记上。
        // 失败时给一条 toast,至少让他知道这次没成功、可以重试(成功态视觉属设计变更,不动)。
        showToast('error', t('common.failed'))
      }
    },
    [showToast, t],
  )

  // 票64(2026-10-18 立):消息级钉选/收藏。两把标记各发各的维度(一次点击只动它点的那一把),
  // 成功态取服务端回写的时刻而不是本地翻转;回填按 item.id 匹配 —— 历史回放那批 id 带
  // `-${idx}` 显示后缀,而那个后缀正是本屏 state 里这条消息的键,写接口却要不带后缀的 flagTargetId。
  const toggleMessageFlag = useCallback(
    async (item: ChatScreenMessage, kind: 'pinned' | 'bookmarked'): Promise<void> => {
      const targetId = item.flagTargetId ?? item.id
      const res = await setMessageFlags({
        messageId: targetId,
        ...(kind === 'pinned' ? { pinned: !item.pinnedAt } : { bookmarked: !item.bookmarkedAt }),
      })
      if (!res.success) {
        showToast('error', t('chat.flagFailed'))
        return
      }
      const written = res.data?.message
      setMessages((prev) =>
        prev.map((m) =>
          m.id === item.id
            ? {
                ...m,
                pinnedAt: written?.pinnedAt ?? null,
                bookmarkedAt: written?.bookmarkedAt ?? null,
              }
            : m,
        ),
      )
    },
    [showToast, t],
  )

  // ── 单条消息渲染:抽至 ChatMessageItem(ChatMessageList.tsx,D99 富文本锚点) ──
  const renderMessage = useCallback(
    (item: ChatScreenMessage, _index: number): React.ReactNode => {
      const versionInfo =
        item.role === 'assistant' ? versionInfoByDisplayId.get(item.id) : undefined
      return (
        <ChatMessageItem
          item={item}
          messages={visibleMessages}
          versionMenuSlot={
            versionInfo ? (
              <FlowVersionSwitcher
                t={t}
                info={versionInfo}
                colorScheme={resolvedTheme}
                onSelect={handleSelectMessageVersion}
                testID={`message-version-menu-${item.id}`}
              />
            ) : undefined
          }
          isStreaming={isStreaming}
          expandedCodeBlocks={expandedCodeBlocks}
          setExpandedCodeBlocks={setExpandedCodeBlocks}
          expandedThinking={expandedThinking}
          setExpandedThinking={setExpandedThinking}
          executionVizById={effectiveExecutionVizById}
          maybeTriggerFirstShareReward={maybeTriggerFirstShareReward}
          showToast={showToast}
          onLongPressMessage={handleLongPressMessage}
          rateMessage={rateMessage}
          retryLastTurn={retryLastTurn}
          toggleMessageFlag={toggleMessageFlag}
          t={t}
          conversationId={conversationId}
          messageRefs={messageRefs}
          setPreviewImageUrl={setPreviewImageUrl}
          workspaceTier={workspaceTier}
          onActionAnchor={(anchor) => {
            // D99 宿主分发:openurl 且 payload 为 http(s) 走系统浏览器;其余类型回落「填入输入框」
            if (
              anchor.type === 'openurl' &&
              anchor.payload &&
              /^https?:\/\//.test(anchor.payload)
            ) {
              void openExternal(anchor.payload, () => appAlert(t('common.cannotOpenLink')))
              return
            }
            setPrompt((p) => (p ? `${p} ${anchor.label}` : anchor.label))
          }}
        />
      )
    },
    [
      visibleMessages,
      versionInfoByDisplayId,
      handleSelectMessageVersion,
      resolvedTheme,
      isStreaming,
      expandedCodeBlocks,
      expandedThinking,
      effectiveExecutionVizById,
      maybeTriggerFirstShareReward,
      showToast,
      handleLongPressMessage,
      rateMessage,
      retryLastTurn,
      toggleMessageFlag,
      t,
      workspaceTier,
      setPrompt,
      conversationId,
    ],
  )

  /**
   * 素材卡片删除。定义必须早于 renderListHeader —— 后者把它放进 useCallback 的依赖数组,
   * 而依赖数组在渲染时即刻求值;放到原处(其后 270 行)会在同一轮渲染里撞 TDZ。
   * 消费面只有 renderListHeader 一处,故就近上移;并用 useCallback 固定身份,
   * 否则每轮渲染都换引用,exhaustive-deps 会判「deps 每次都变」。
   */
  const removeMaterialCard = useCallback((id: string): void => {
    setMaterialCards((prev) => prev.filter((c) => c.id !== id))
  }, [])

  const renderListHeader = useCallback((): React.ReactNode => {
    const nodes: React.ReactNode[] = []
    // 对话页顶部「查看卡片」折叠区(对齐 Uniapp ai_index2.vue 行 117-131:tishi_block + intelligent-assistant)
    nodes.push(
      <ChatCollapsibleCard
        key="tishi-block"
        t={t}
        colorScheme={resolvedTheme}
        expanded={tishiShow}
        onToggle={() => setTishiShow((v) => !v)}
        collapsedLabel={t('chat.viewCardShort')}
        expandedLabel={t('chat.closeCardShort')}
        title={t('chat.cardWord')}
        body={
          <IntelligentAssistant
            tokenQuantity={tokenQuantity}
            onRecharge={() => onNavigate('Purchase', { tab: 'topup' })}
          />
        }
      />,
    )
    if (compactionInfo) {
      nodes.push(
        <ChatCompactionBanner
          key="compaction-banner"
          t={t}
          colorScheme={resolvedTheme}
          before={compactionInfo.before}
          after={compactionInfo.after}
          removed={compactionInfo.removed}
        />,
      )
    }
    // 批次 3:压缩边界回看位(head/anchor/tail + removedRange)。状态条讲"压了多少",
    // 这里讲"压缩前保留了哪几段";默认收起,点开才展示摘录。
    if (compactionBoundary) {
      nodes.push(
        <CompactionBoundaryNote key="compaction-boundary-note" boundary={compactionBoundary} />,
      )
    }
    // 逐轮轨迹入口:与 Web 侧栏 trace 同一份派生规则;没有轮次时组件自身不渲染
    nodes.push(
      <TurnTraceStrip
        key="turn-trace-strip"
        messages={messages}
        t={t}
        onOpen={() => setTurnTraceVisible(true)}
      />,
    )
    // D135 交互帧最小可视态(列表条目):AI 提问 / 业务表单请求帧到了就得看得见;
    // 完整弹窗 + 作答/填报续流属后续票面,此处刻意只读不写(不造假可交互控件)
    // 2026-12-14:AI 提问卡迁到输入条上方的浮层位(见渲染尾部 QuestionDock),
    // 这里只留业务表单卡 —— 表单属于消息流的一部分,提问卡要贴在输入框上。
    if (pendingForms.length > 0) {
      nodes.push(
        <View key="interaction-frames" style={styles.interactionCard}>
          {/* D77:可填表单卡(批准带 values / 拒绝只带原因),取代此前那行只读中文文案。 */}
          {businessForm.host}
        </View>,
      )
    }
    if (materialCards.length > 0) {
      nodes.push(
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.materialCardsScroll}
          contentContainerStyle={styles.materialCardsContent}
        >
          {materialCards.map((card) => (
            <View key={card.id} style={styles.materialCard}>
              <Button
                variant="tertiary"
                size="icon-xs"
                hitSlop={10}
                onPress={() => removeMaterialCard(card.id)}
                style={styles.materialCardClose}
                accessibilityLabel={t('chat.matDeleteA11y')}
              >
                <X size={ICON_SIZES.md} color={tokens.text.secondary} />
              </Button>
              <Text style={styles.materialCardTitle} numberOfLines={1}>
                {card.title}
              </Text>
              <Text style={styles.materialCardPreview} numberOfLines={1}>
                {card.content
                  ? card.content.slice(0, 20)
                  : t('chat.matTypePrefix') + `${card.type}`}
              </Text>
            </View>
          ))}
        </ScrollView>,
      )
    }
    if (inputFiles.length > 0) {
      nodes.push(
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.imgsListScroll}
          contentContainerStyle={styles.imgsListContent}
        >
          {inputFiles.map((file) => (
            <View key={file.id} style={styles.imgsListItem}>
              <Button
                variant="destructive"
                size="icon-xs"
                hitSlop={10}
                onPress={() => removeImage(file.id)}
                style={styles.imgsListClose}
                accessibilityLabel={t('chat.imageDelete')}
              >
                <X size={ICON_SIZES.md} color={tokens.surface.light} />
              </Button>
            </View>
          ))}
        </ScrollView>,
      )
    }
    return nodes.length > 0 ? <>{nodes}</> : null
  }, [
    materialCards,
    messages,
    inputFiles,
    removeMaterialCard,
    removeImage,
    compactionInfo,
    compactionBoundary,
    resolvedTheme,
    pendingForms,
    businessForm.host,
    t,
    tishiShow,
    tokenQuantity,
    onNavigate,
  ])

  // ── 二维码弹窗(对齐 Uniapp showQrCode / hideQrCode) ──
  const hideQrCode = (): void => setQrCodeVisible(false)
  const handleLongPressQrCode = async (): Promise<void> => {
    try {
      if (!(await ensureAlbumPermission())) {
        showToast('warning', t('chat.qrNeedPerm'))
        return
      }
      if (!qrCodeViewRef.current) {
        showToast('error', t('chat.qrNotRendered'))
        return
      }
      const uri = await captureRef(qrCodeViewRef, { format: 'png', quality: 1 })
      await MediaLibrary.saveToLibraryAsync(uri)
      showToast('success', t('chat.qrSaved'))
    } catch {
      showToast('error', t('chat.qrSaveFail'))
    }
  }

  const handleShareClick = async (): Promise<void> => {
    await share({ text: t('chat.inviteShareBody') })
  }

  // ── Material 卡片操作(对齐 Uniapp handleMaterialItemClick / removeMaterialCard) ──
  const handleMaterialItemClick = (id: string): void => {
    // 素材库选中 → 引入到 materialCards(对齐 Uniapp handleMaterialItemClick)
    // 数据源 getMyCreation(我的创作);后端无 /api/material 端点,素材库接口未开通,
    // 此处直接复用 materialItems 中的真实标题/类型生成卡片,不做额外接口调用
    const item = materialItems.find((m) => m.id === id)
    const cardType: 1 | 2 | 3 | 4 =
      item?.type === 'image' ? 2 : item?.type === 'video' ? 3 : item?.type === 'audio' ? 4 : 1
    const card: MaterialCard = {
      id: nextMaterialCardId(),
      type: cardType,
      // item 在列表中找不到时回退占位标题(仅理论边界,勿伪造接口)
      title: item?.title ?? `${t('chat.matFallback')} ${id}`,
      content: item?.text ?? '',
    }
    setMaterialCards((prev) => [...prev, card])
    closeMaterialList()
  }
  /** 素材长按删除(对齐 Uniapp MaterialList 删除;后端 DELETE /agents/:agentId) */
  const handleMaterialDelete = useCallback(
    (item: MaterialItem): void => {
      appAlert(t('mat.deleteTitle'), t('mat.deleteBody', { title: item.title }), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            void deleteAgent(item.id)
              .then((res) => {
                if (res.success) {
                  setMaterialItems((prev) => prev.filter((m) => m.id !== item.id))
                  showToast('success', t('common.deleted'))
                } else {
                  showToast('warning', t('chat.chatDeleteFailed2'))
                }
              })
              .catch(() => showToast('warning', t('chat.chatDeleteFailed2')))
          },
        },
      ])
    },
    [showToast, t],
  )
  /** 素材详情弹窗:按当前分类 tab 推导 API type,getMyCreationDetail 拉取单条后展示
   *  audio 无对应类型 → toast 提示;失败置 error,弹窗内提供重试 */
  const handleMaterialDetail = useCallback(
    (item: MaterialItem): void => {
      const apiType = materialApiTypeForCategory(materialTab)
      if (apiType === null) {
        showToast('info', t('chat.matNoDetailHint'))
        return
      }
      setMaterialDetailItem(item)
      setMaterialDetailData(null)
      setMaterialDetailError('')
      setMaterialDetailLoading(true)
      void getMyCreationDetail(apiType, item.id)
        .then((res) => {
          if (res.success) {
            setMaterialDetailData(res.data)
          } else {
            setMaterialDetailError(apiFailureToText(res, t('chat.loadDetailFail')))
          }
        })
        .catch(() => setMaterialDetailError(t('chat.netLoadFail')))
        .finally(() => setMaterialDetailLoading(false))
    },
    [materialTab, showToast, t],
  )

  /** 关闭素材详情弹窗并清空数据 */
  const closeMaterialDetail = useCallback((): void => {
    setMaterialDetailItem(null)
    setMaterialDetailData(null)
    setMaterialDetailError('')
    setMaterialDetailLoading(false)
  }, [])

  // ── Drawer 回调 ──
  const handleDrawerNavigate = (tab: DrawerTab): void => {
    // square/share 是 RootStack 路由(非 Main),直接 navigate 到根路由
    if (tab === 'square') {
      navigation.navigate('Plaza')
      return
    }
    if (tab === 'share') {
      navigation.navigate('Main', { screen: 'NewsMain' })
      return
    }
    // home/ai/mine 是 MainStack 路由,通过 Main navigator 跳转
    // DrawerTab('mine'等)必须先映射成 RN Tab 路由名('ProfileMain'),直接 cast 会静默跳转失败
    rootNav?.navigate('Main', { screen: mainScreenForTab(DRAWER_TAB_TO_RN_TAB[tab]) })
  }
  const handleDrawerNavigateCompany = (): void => {
    // 一人公司:跳 Distribution 路由(已在 RootNavigator 注册,对齐 Uniapp gotocompany)
    navigation.navigate('Distribution')
  }
  const handleDrawerClaimFree = (): void => {
    // 复制飞书免费资料链接到剪贴板 + FloatBox 提示
    const feishuUrl =
      'https://aizhihuishe.feishu.cn/wiki/GPs7wff9PiDekQkKvBncryrmnIh?from=from_copylink'
    copyText(feishuUrl)
    showToast('success', t('chat.linkCopied'))
  }
  const handleDrawerCreateNewChat = (): void => {
    setMessages([])
    setActiveVersionByRoot({})
    // 新会话:只归零 draft 键(上一个未绑定会话的残留),不碰任何历史会话的留痕
    resetDraftNotices()
    setPrompt('')
    setMaterialCards([])
    setCompactionInfo(null)
    // D135:切新会话,本轮执行帧快照整体清(旧会话的折叠结果不挂到新会话上)
    setExecutionVizById({})
    // 新会话无后端对话 id,收藏降级为本地 UI 状态
    setConversationId(null)
  }
  /** 加载历史对话消息并填入当前消息列表(对齐 Uniapp handleShowFullList) */
  const loadConversationMessages = useCallback(
    async (id: string): Promise<void> => {
      const res = await getMessages(id, { direction: 'initial', pageSize: 100 })
      if (res.success) {
        // steerNotices:live 由 onSteer 累积(下方 onSteer 回调),历史由
        // metadata.steerApplied 读回(api 侧已随回调落库,与 SSE 帧同源)
        const loaded: ChatMessageWithSteer[] = res.data.messages.map((m, idx) => {
          // G-166:服务端已把引用/注入交代随回调落库(metadata),此前本屏只读
          // id/role/content/reasoning → 重进历史会话时交代区整段消失。逐条类型守卫:
          // 脏条目单条丢弃,缺 url 不造"点不动的假链接"。
          const meta = m.metadata as {
            citations?: unknown
            injections?: unknown
            steerApplied?: unknown
          } | null
          const citations = Array.isArray(meta?.citations)
            ? (meta?.citations as Array<Record<string, unknown>>).flatMap((c) =>
                typeof c?.source === 'string' && typeof c.label === 'string'
                  ? [
                      {
                        source: c.source,
                        label: c.label,
                        ...(typeof c.url === 'string' && c.url ? { url: c.url } : {}),
                      },
                    ]
                  : [],
              )
            : undefined
          const injections = Array.isArray(meta?.injections)
            ? (meta?.injections as Array<Record<string, unknown>>).flatMap((x) =>
                typeof x?.kind === 'string' && typeof x.collapsed === 'string'
                  ? [
                      {
                        kind: x.kind,
                        collapsed: x.collapsed,
                        ...(typeof x.fullText === 'string' ? { fullText: x.fullText } : {}),
                        ...(typeof x.count === 'number' ? { count: x.count } : {}),
                      },
                    ]
                  : [],
              )
            : undefined
          // D106 收尾:steer 交代历史读回 —— 守卫(text 非空字符串、timestamp 仅
          // string、8 条封顶)收敛在纯函数里,无 steer / 全坏 → undefined 不写字段
          const steerNotices = readSteerAppliedFromMetadata(meta?.steerApplied)
          // D64⑤ 收口:元素包历史读回 —— 收窄守卫在 shared(parseElementPackFrames,
          // 坏形态按空数组处理),归并在本端 foldElementPackFrames;无帧不写字段
          const elementPack = foldElementPackFrames(parseElementPackFrames(meta))
          // 执行面历史读回(D24 同源):toolCalls/planSteps/terminalTasks 已由回调落库在
          // metadata;此前本屏只覆盖流式帧,重进会话执行卡整段消失。守卫/归一在
          // chat-render-model 的 buildAssistantExecutionViz,坏条目单条丢弃。
          const executionViz = readAssistantExecutionVizFromMetadata(m.metadata)
          return {
            id: `${m.id}-${idx}`,
            role: m.role,
            content: m.content,
            // 票64:标记时刻读回;写入口径另存不含 `-${idx}` 后缀的真实 id
            // (这个后缀是给 FlatList 防撞 key 用的,拿去调标记接口会打不存在的行)。
            pinnedAt: m.pinnedAt ?? null,
            bookmarkedAt: m.bookmarkedAt ?? null,
            flagTargetId: m.id,
            parentMessageId: m.parentMessageId ?? null,
            siblingIndex: m.siblingIndex ?? null,
            // 历史消息思考过程透传(chat_messages.reasoning,供思考过程展开块渲染)
            reasoning: m.reasoning,
            ...(citations && citations.length > 0 ? { citations } : {}),
            ...(injections && injections.length > 0 ? { injections } : {}),
            ...(steerNotices && steerNotices.length > 0 ? { steerNotices } : {}),
            ...(elementPack.length > 0 ? { elementPack } : {}),
            ...(executionViz ? { executionViz } : {}),
          }
        })
        setMessages(loaded)
        setActiveVersionByRoot({})
        // 切会话:上一会话的提示留痕不带到新会话(先清屏,待 id 就位后从盘上读回本会话的)
        setNotices([])
        noticeReadyKeyRef.current = null
        setPrompt('')
        setMaterialCards([])
        // 切会话:只清流式帧快照;历史/远端执行面已随 messages.executionViz 投影,
        // 由下方 derivedExecutionVizById 合并(重进会话工具卡/计划/终端不再消失)。
        setExecutionVizById({})
        // 记录当前对话 DB id(供收藏 batchOperateConversations 使用)
        setConversationId(id)
        // 本会话的留痕从盘上读回(跨重启仍在,正是用户要的「关掉再打开还能看到」)
        hydrateNotices(id)
        requestAnimationFrame(() => {
          listRef.current?.scrollToEnd({ animated: true })
        })
      } else {
        showToast('error', t('chat.historyLoadFail'))
      }
    },
    [showToast, t, hydrateNotices],
  )

  // 从 ProfileScreen Drawer 跳转时携带 conversationId,自动加载对应对话
  useEffect(() => {
    const conversationId = route.params?.conversationId
    if (conversationId) void loadConversationMessages(conversationId)
  }, [route.params?.conversationId, loadConversationMessages])

  /**
   * D28 补齐层(2026-10-03):导入页「用场景分析」跳进来时带 autoSendPrompt,
   * 历史加载完成后把它作为本会话的下一条用户消息自动发出。
   *
   * 为什么必须等 conversationId 就位:分析指令要落在**这个导入会话**里,
   * 而 send() 用的是渲染闭包里的 messages —— 历史未回填就发,本轮上下文里没有导入记录,
   * 分析就退化成"凭空分析"(提示词里那句"以上是本次导入的会话记录全文"会指向不存在的上文)。
   * 本屏 loadConversationMessages 成功后才置 conversationId,故以其为"历史已就位"信号。
   *
   * 经 sendRef 调 send(与 retryLastTurn 同一约定):send 未包 useCallback、每轮重建,
   * 直接把它列进本 effect 依赖会让 effect 每轮重跑、依赖数组每轮换引用。
   * autoSendDoneRef 保证"这段提示只发一次"(StrictMode 双跑 / params 换引用都不会重发)。
   */
  const autoSendDoneRef = useRef(false)
  useEffect(() => {
    const promptText = route.params?.autoSendPrompt
    if (!promptText || autoSendDoneRef.current) return
    // 从首页新会话进入时没有 conversationId，等它永远等不到；只有明确带旧会话 id
    // 跳进来（如导入页场景分析）才等历史回填完成再发，保证上下文完整。
    if (route.params?.conversationId && !conversationId) return
    if (isStreaming) return
    autoSendDoneRef.current = true
    void sendRef.current(promptText)
  }, [route.params?.autoSendPrompt, route.params?.conversationId, conversationId, isStreaming])

  /**
   * 2026-10-16 录音消息(HomeScreen 入口):在首页大输入框长按录音 → 上传 →
   * 跳 Chat 带 autoSendVoice `{ url, durationSec }`。本 effect 把它收成
   * 已有语音气泡正文再作为本会话首条用户消息发出
   * (与 autoSendPrompt 同一 send 出口,登录/VIP/流式校验齐全)。
   * 不要求 conversationId:新会话从首页进来时本就还没有 id,等它永远等不到。
   * 收不成 audio 段则不发,避免对方只看到 `[语音] url duration` 纯文本。
   */
  const autoSendVoiceDoneRef = useRef(false)
  useEffect(() => {
    const voice = route.params?.autoSendVoice
    if (!voice?.url || autoSendVoiceDoneRef.current) return
    if (isStreaming) return
    autoSendVoiceDoneRef.current = true
    const content = voiceBubbleContent(voice.url, voice.durationSec)
    if (!content) {
      showToast('warning', t('home.voiceUploadRetry'))
      return
    }
    void sendRef.current(content)
  }, [route.params?.autoSendVoice, isStreaming, showToast, t])

  /**
   * 共享屏空态「问 AI」→ **自动发送**(2026-12-09 三端语义统一:Web/小程序早已自动发,RN 跟进)。
   * 槽位 take 即清,重复聚焦无副作用;先预填保底(未登录/流式/网络失败时输入框仍有原文,
   * 用户可手点补发),再走与 autoSendVoice 同一个 send 出口(内部负责登录校验、建会话、流式互斥)。
   * 2026-12-24 起改由聚焦态 + 版本订阅驱动:Chat 已在最前时点屏内空态「问 AI」,
   * navigate('Chat') 不再产生聚焦事件,原 useFocusEffect 消费不到待发槽。
   * 放在 sendRef 就绪之后:send 未包 useCallback、每轮重建,只能经 sendRef 调。
   */
  useEffect(() => {
    // 模型目录未落定前不消费待发槽：否则首发送会抢跑用未校验的兜底档。
    if (!isFocused || !modelsReady) return
    const pendingAsk = takePendingAskPrompt()
    if (!pendingAsk) return
    setPrompt((prev) => (prev.trim().length > 0 ? prev : pendingAsk))
    void sendRef.current(pendingAsk)
  }, [isFocused, modelsReady, pendingAskVersion])

  /**
   * /goal 上行出口(与 Web `pushGoalToServer` 同语义):先落本地缓存,再 fire-and-forget
   * 打 `POST /llm/sessions/{id}/goal`;没有会话 id 就不发(不猜地址)。`accepted:false`
   * 不弹错 —— 服务端对「没这条会话」与「不是你的」刻意同形回包。
   */
  const pushGoalToServer = useCallback(
    (action: 'set' | 'pause' | 'resume' | 'clear', objective?: string): void => {
      if (!conversationId) return
      void postSessionGoal(conversationId, {
        action,
        ...(objective ? { objective } : {}),
      })
        .then((ack) => {
          if (!ack.accepted) {
            logger.info(
              'mobile-rn/ChatScreen',
              'goal push not accepted',
              `action=${action} session=${conversationId}`,
            )
          }
        })
        .catch((e: unknown) => {
          logger.warn(
            'mobile-rn/ChatScreen',
            'goal push failed',
            `action=${action} ${(e as Error)?.message ?? String(e)}`,
          )
        })
    },
    [conversationId],
  )

  // ── 手动压缩上下文(2026-09-02 立,对齐 web 端 message-input.tsx compactButton):
  // POST /api/chat/compact → compressed=true → 成功 toast + getMessages 刷新消息列表
  //   (压缩摘要已替换旧消息,本地列表需同步;仅刷新消息,不重置输入框/素材卡);
  // reason=too_few_messages / incompressible → info 提示;404/其他错误 → error 提示。
  // 仅已关联后端会话(conversationId 非空,即历史对话载入)时可用;流式中/压缩中禁止触发。
  const handleCompactContext = useCallback(async (): Promise<void> => {
    if (compacting || isStreaming) return
    if (!conversationId) {
      showToast('info', t('messageInput.compactNoSession'))
      return
    }
    setCompacting(true)
    try {
      const res = await compactConversation(conversationId)
      if (res.success && res.data) {
        if (res.data.compressed) {
          showToast(
            'success',
            t('messageInput.compactSuccess', {
              before: res.data.originalTokens,
              after: res.data.compressedTokens,
              saved: Math.max(0, res.data.originalTokens - res.data.compressedTokens),
            }),
          )
          const msgRes = await getMessages(conversationId, { direction: 'initial', pageSize: 100 })
          if (msgRes.success) {
            setActiveVersionByRoot({})
            setMessages(
              msgRes.data.messages.map((m, idx) => ({
                id: `${m.id}-${idx}`,
                role: m.role,
                content: m.content,
                reasoning: m.reasoning,
              })),
            )
            requestAnimationFrame(() => {
              listRef.current?.scrollToEnd({ animated: true })
            })
          }
        } else if (res.data.reason === 'too_few_messages') {
          showToast('info', t('messageInput.compactTooFew'))
        } else {
          showToast('info', t('messageInput.compactIncompressible'))
        }
      } else {
        showToast('error', t('messageInput.compactFailed'))
      }
    } catch {
      showToast('error', t('messageInput.compactFailed'))
    } finally {
      setCompacting(false)
    }
  }, [compacting, isStreaming, conversationId, showToast, t])

  // ── 分享智汇值弹窗自动触发(对齐 Uniapp checkFirstShareStatus API 自动检查) ──
  // Uniapp:用户进页面时若未领过智汇值则由 API 自动弹出 share-points 弹窗。
  // mobile-rn:Share2 按钮曾跳个人中心(2026-12-16 从顶栏撤掉,入口在抽屉与底栏);弹窗改由本 effect 自动触发。
  //
  // 待后端积分系统接入后启用(接口契约,对齐原项目 /resource/first/share/show):
  //   GET  /api/user/share/first-status → { data: { claimed: boolean } }  // 是否已领
  //   POST /api/user/share/first-claim   → { data: { granted: number } }  // 领取智汇值
  // 前端接入点(放开下方注释即启用):
  //   useEffect(() => {
  //     void (async () => {
  //       const res = await fetchApi<{ claimed: boolean }>('/api/user/share/first-status')
  //       if (res.success && res.data && !res.data.claimed) setShareValueVisible(true)
  //     })()
  //   }, [])
  // 关闭弹窗时若用户已分享,调 POST /api/user/share/first-claim 完成领取;
  // 当前不自动弹出(避免"弹了但领不到"误导,符合禁空承诺铁律)。

  const handleDrawerSelectConversation = (id: string): void => {
    setDrawerVisible(false)
    void loadConversationMessages(id)
  }
  const handleDrawerDeleteConversation = (id: string): void => {
    appAlert(t('chat.delConvTitle'), t('chat.delConvBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.confirm'),
        style: 'destructive',
        onPress: () => {
          // 乐观删除:先从本地列表移除,API 失败时回滚
          const snapshot = drawerConversations
          setDrawerConversations((prev) => prev.filter((c) => c.id !== id))
          void (async () => {
            const res = await deleteConversation(id)
            if (!res.success) {
              setDrawerConversations(snapshot)
              showToast('error', t('chat.chatDeleteFail'))
            }
          })()
        },
      },
    ])
  }
  const handleDrawerOpenSettings = (): void => {
    navigation.navigate('Settings')
  }
  const handleDrawerOpenMessages = (): void => {
    navigation.navigate('MessageCenter')
  }
  const handleDrawerGoHome = (): void => {
    navigation.navigate('Main', { screen: 'HomeMain' })
  }
  /**
   * 跨设备接力(2026-12-05):当前会话签发 10 分钟一次性 token,交给系统分享面板。
   * 目标设备打开 ihui://chat/handoff?token= 即兑换并落到同一会话。新会话没有 DB id,
   * 不能签发 —— 明说而不是给一个点了没反应的入口。
   */
  const handleHandoffToDevice = (): void => {
    if (!conversationId) {
      showToast('info', t('drawer.handoffNeedConversation'))
      return
    }
    void (async () => {
      try {
        const res = await createChatSessionHandoff(conversationId)
        if (!res.success) {
          showToast('error', t('drawer.handoffFailed'))
          return
        }
        const message = res.data.webLink
          ? `电脑打开：${res.data.webLink}\n手机打开：${res.data.deepLink}`
          : res.data.deepLink
        await share({ title: t('drawer.handoffToDevice'), text: message })
      } catch {
        showToast('error', t('drawer.handoffFailed'))
      }
    })()
  }

  // ── Drawer user 映射(AuthUser → Drawer user) ──
  const drawerUser = {
    avatar: authUser?.avatar,
    nickname: authUser?.nickname ?? authUser?.username ?? t('profile.notLoggedIn'),
    level: (authUser?.isVip === 1 ? 'vip' : 'normal') as 'vip' | 'normal',
  }

  // ── 素材库列表(getMyCreation 按分类映射 agent/plugin/workflow 我的创作,对齐 Uniapp loadMaterialContent) ──
  // (materialItems/materialLoading 为 state,见组件顶部)

  // ── 模型选择器条目(由 models 派生) ──
  // category / modelTier 原样透传给 ModelPickerList:默认只展示 latest + 对话/视觉类,
  // 其余(历史版本 + embedding/rerank/TTS/ASR/图像等非对话模型)收进「历史模型」折叠区。
  // 字段缺失(老后端)时由共享层兜底为 latest+chat,不会误藏模型。
  const modelPickerItems: ModelListItem[] = useMemo(
    () => buildRnModelPickerItems(modelsRaw, effectivePoolScope, isAdmin),
    [modelsRaw, effectivePoolScope, isAdmin],
  )

  /** 来源档切换:尽量按 model_key 留住当前模型;没有则选新档第一项。管理员两档均全量可见。 */
  const handleModelScopeChange = useCallback(
    (nextScope: 'personal' | 'ops') => {
      if (!isAdmin) return
      const active = models.find(
        (m) =>
          m.id === model ||
          m.bare_model === model ||
          m.routes?.some((route) => route.id === model || route.bare_model === model),
      )
      const nextModels = groupChatModelsByScope(modelsRaw, nextScope, isAdmin)
      const keep = active ? nextModels.find((m) => m.model_key === active.model_key) : undefined
      const fallback = keep ?? nextModels[0]
      setPoolScope(nextScope)
      if (fallback) {
        setModel(fallback.id)
        setModelChannel(fallback.channel ?? 'platform')
        setModelPoolScope(fallback.pool_scope ?? nextScope)
      }
    },
    [models, model, modelsRaw, isAdmin],
  )

  // ── AgentList items(由 agents 派生,对齐 Uniapp getAgentApiList → AgentList) ──
  const agentListItems: AgentListItem[] = agents.map((a) => ({
    id: a.agentId,
    name: a.name,
    avatar: resolveWebAssetUrl(a.avatar) ?? undefined,
    description: a.description,
    category: a.categoryId ?? undefined,
  }))

  // ── AgentList 选中回调 ──
  const handleAgentSelect = (id: string): void => {
    setAgentListVisible(false)
    // D114:留下选中痕迹,AgentSelector 摘要区据此显示「当前人格」
    setSelectedAgentId(id)
    // 对齐 Uniapp:Agent 选中后跳 AiAssistant 传 agentId 参数
    // (AiAssistant 路由 params 已更新为 { agentId?: string; title?: string })
    // 对齐 Uniapp ai_index.vue handleAgentPitch → /pages/tools/ai_assistant(智能体对话页)
    onNavigate('AgentChat', { agentId: id, name: t('aiAssistant.title') })
  }
  // BottomActionBar 已切换到 prompt 模式(模型条 + 开关 + 输入 + 发送 + 辅助行 + 图标组)
  // bottomActions 旧 API 已移除,所有交互通过 prompt 模式 props 传入

  // 任务进度状态条数据源(对齐 web / AI 助手那条口径):plan_updated 权威快照写在
  // "那一条 assistant 消息"上,取最后一条带 planSteps 的 assistant 消息(倒序扫描)。
  const planViz = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i]
      if (m?.role !== 'assistant') continue
      const viz = effectiveExecutionVizById[m.id]
      if ((viz?.planSteps?.length ?? 0) > 0) return viz
    }
    return undefined
  }, [messages, effectiveExecutionVizById])

  // ── 共享组件数据准备 ──
  const sharedModels: ChatScreenModel[] = models.map(toChatScreenModel)
  const sharedMessages: ChatScreenMessageWithReasoning[] = visibleMessages
    .filter((m) => m.role !== 'system')
    .map(toChatScreenMessage)

  // 2026-12-10(用户口径「别是现在这个结构在这里显示，而是真正在 ai 对话流里显示」):
  // 提示留痕不再作为一整块日志挂在列表尾,改为按发生时刻挂进对应消息之后 —— 共享列表
  // `messageListSlots.tailNodes` 的既有契约(id → 节点,渲染在该行之后)。
  // 归属判据与 web/小程序同源:`@ihui/shared/chat/notice-log` 的 `placeNotices`。
  const noticePlacement = useMemo(
    () =>
      placeNotices(
        notices,
        messages.filter((m) => m.role !== 'system').map((m) => ({ id: m.id, at: m.createdAt })),
      ),
    [notices, messages],
  )
  const noticeTailNodes = useMemo(() => {
    const map = new Map<string, React.ReactNode>()
    for (const [messageId, list] of noticePlacement.afterMessage) {
      map.set(messageId, <NoticeLog notices={list} />)
    }
    return map
  }, [noticePlacement])

  /**
   * 搜索结果点选定位(2026-12-05):FlatList 没开 getItemLayout,长会话里
   * scrollToIndex 可能因目标未测量失败 —— 失败时退到按均高估算 offset,
   * 宁可粗定位也不让点击无反应。
   */
  const handleSearchSelectMessage = (messageId: string): void => {
    const index = sharedMessages.findIndex((m) => m.id === messageId)
    if (index < 0) return
    try {
      listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.4 })
    } catch {
      listRef.current?.scrollToOffset({ offset: Math.max(0, index * 72), animated: true })
    }
  }

  const handleFlowQuote = useCallback(
    (text: string): void => {
      setPrompt((prev) => appendFlowQuote(prev, text))
      showToast('success', t('chat.flowCanvas.quoted'))
    },
    [setPrompt, showToast, t],
  )
  const handleFlowCopy = useCallback((text: string): void => {
    copyText(text)
  }, [])

  // 无限画布作为 AI 对话屏内的一种主体形态(与 Web AI 面板一致),不另开独立页面/路由。
  if (canvasOpen) {
    return <AgentCanvasScreen onClose={() => setCanvasOpen(false)} />
  }

  return (
    <View style={styles.root}>
      {/* 推送通知弹窗由 RootNavigator 全局挂载(见该处 <NotificationPanel />);
          此处曾另挂一份,两者读同一个 store 的 visible,打开通知会叠出两个相同面板。 */}

      {/* 顶部导航区(对齐 Uniapp navigation-bars:菜单 + 标题 + 加入) */}
      <NavChrome>
        <NavBar
          title="智汇AI"
          leftActions={[
            {
              icon: PanelLeftRounded,
              a11yLabel: t('chat.topBarMenu'),
              onPress: () => setDrawerVisible(true),
            },
          ]}
          rightAction={
            <View style={styles.navRight}>
              <HeaderIconButton
                icon={Search}
                onPress={() => setChatSearchVisible(true)}
                accessibilityLabel={t('chat.searchMessages')}
                colorScheme={resolvedTheme}
              />
              <HeaderIconButton
                icon={Bot}
                onPress={showAgentList}
                accessibilityLabel={t('chat.topBarAgent')}
                colorScheme={resolvedTheme}
              />
              {/* 2026-12-16 真机 v382:「我的」按钮从顶栏撤掉;2026-12-19 抽屉菜单归左侧
                  (与其余主 Tab 一致),右槽只留 3 枚 = 116dp,不再压住绝对居中的「智汇AI」标题。 */}
              <HeaderIconButton
                icon={QrCode}
                onPress={() => setQrCodeVisible(true)}
                accessibilityLabel={t('chat.topBarCommunity')}
                colorScheme={resolvedTheme}
              />
            </View>
          }
        />
      </NavChrome>

      {/* 标题栏下沿到首块容器统一 pagePadTop(2026-12-19 全页统一顶部呼吸) */}
      <View style={{ height: rnSpacingFor.pagePadTop }} />

      {/* 上下文占用归因面板(共享引擎,G-403/G-225 最后一格):此前本屏只有 onUsage 帧里的
          totalTokens 落进消息 meta,缓存两维接了却无人渲染 —— web 有 ring、小程序有归因条,
          RN 什么都没有。这里复用同一个 ContextUsagePanel(不是第三份实现),口径与两端一致:
          没采到传 null(显示"不可得"),不在渲染位造 0。 */}
      {messages.length ? (
        <ContextUsagePanel
          t={t}
          messages={sharedMessages}
          maxTokens={effectiveContextLimit}
          colorScheme={resolvedTheme}
          cacheReadTokens={latestCacheTokens.cacheReadTokens}
          cacheWriteTokens={latestCacheTokens.cacheWriteTokens}
        />
      ) : null}
      {/* 批次 3:七类账本挂在用量面板下方(不是第三份归因实现,后者继续讲缓存命中)。
          只渲染最新一轮;查询面失败时 contextLedgerView 保持 null,此处零占位。 */}
      {messages.length && contextLedgerView ? (
        <ContextLedgerPanel
          ledger={contextLedgerView.ledger}
          turnIndex={contextLedgerView.turnIndex}
        />
      ) : null}

      {/* 会话目标常驻条:有目标才出现,点开完整卡;不占顶栏图标位 */}
      {chatGoal.goal ? (
        <GoalBanner goal={chatGoal.goal} onPress={() => setGoalVisible(true)} />
      ) : null}

      <KeyboardAware
        style={[
          styles.body,
          // 2026-12-06 真机:Android 的 IME 候选词条是悬浮层,系统 adjustResize 只让出键盘键区,
          // KeyboardAvoidingView 自算高度会漏掉候选词条,工具行与送键被盖住。
          // 这里直接用键盘事件上报的完整高度做 padding,盖住候选词条也算进去。
          Platform.OS === 'android' ? { paddingBottom: keyboardHeight } : null,
        ]}
        keyboardVerticalOffset={0}
      >
        {/* 滚动淡出包装层:消息列表是 SharedChatScreen 首个可见子节点(header/模型条均关)
            ⇒ 视口上沿 = 容器上沿;底部 inset 由 syncFadeInset 扣除视口下方固定 UI */}
        <View
          style={styles.fadeWrap}
          onLayout={(e) => {
            fadeWrapHRef.current = e.nativeEvent.layout.height
            // 画布模式没有 FlatList 视口,不让旧列表的滚动淡出遮罩叠在画布上。
            if (flowCanvasMode) return
            // 键盘/固定 UI 出现引起的视口变化:先补读一次内部度量,再重判溢出与 inset
            const m = readFlatListScrollMetrics(listRef.current)
            if (m) handleFadeMetrics(m)
            else syncFadeInset()
          }}
        >
          <SharedChatScreen
            t={t}
            messages={sharedMessages}
            inputText={prompt}
            isStreaming={isStreaming}
            error=""
            models={sharedModels}
            model={model}
            pickerOpen={false}
            navItems={[]}
            inputFiles={inputFiles}
            isInputFocused={inputFocused}
            isVoiceMode={isVoiceMode}
            isRecording={false}
            isSending={isStreaming}
            inputError=""
            showHeader={false}
            showModelBar={false}
            showInput={false}
            flowCanvas={flowCanvasMode}
            flowConversationKey={conversationId ?? 'new'}
            flowQuote={handleFlowQuote}
            flowCopy={handleFlowCopy}
            flowRetry={retryFlowMessage}
            flowVersionInfoByMessageId={versionInfoByDisplayId}
            flowSelectMessageVersion={handleSelectMessageVersion}
            onFlowCanvasToggle={() => setFlowCanvasMode((v) => !v)}
            renderMessage={renderMessage}
            renderListHeader={
              (
                <>
                  {renderListHeader()}
                  {noticePlacement.beforeFirst.length > 0 ? (
                    <NoticeLog notices={noticePlacement.beforeFirst} />
                  ) : null}
                </>
              ) as React.ReactNode
            }
            // 批次 3:硬停止提示条挂在消息列表尾部(最后一条消息之后、脚注之前),
            // 不是请求失败卡 —— 它在流成功收口后仍常驻,直到下一轮开始或换会话。
            messageListSlots={{
              // 2026-12-10:提示留痕按发生时刻挂到对应消息之后(tailNodes),
              // 尾部只留硬停止提示条;历史/新提示都真正落在对话流里。
              tailNodes: noticeTailNodes,
              orphanTailNode: budgetStop ? <BudgetStopNotice stop={budgetStop} /> : null,
              followStream: true,
            }}
            itemSeparatorComponent={null}
            containerStyle={{ flex: 1 }}
            flatListStyle={{ flex: 1 }}
            onListRef={(ref) => {
              listRef.current = ref as FlatList<ChatMessage> | null
              // 滚动淡出桥接:实例更换即旧实例 detach、新实例 attach(挂载时先同步一次度量)
              fadeDetachRef.current?.()
              fadeDetachRef.current = ref
                ? attachScrollFadesToFlatList(ref, handleFadeMetrics)
                : null
            }}
            onInputTextChange={updatePrompt}
            onSend={() => send()}
            onStop={stop}
            onModelChange={setModel}
            // 共享层 onPickerOpenChange 语义=模型选择器开关(showModelBar 点开/关闭),
            // RN 端对应 ModelList 弹窗(modelListVisible,showModelBar=false 时不会被触发)
            onPickerOpenChange={(open) => setModelListVisible(open)}
            onLongPressMessage={(msg) => void handleLongPressMessage(msg)}
            onInputFocus={handleInputFocus}
            onInputBlur={handleInputBlur}
            onInputVoiceToggle={onInputVoiceToggle}
            onInputAddImage={onInputAddImage}
            onInputAddFile={() => void handleFileUpload()}
            onInputRemoveFile={onInputRemoveFile}
            onInputClear={() => {}}
            onInputVoiceStart={() => {}}
            onInputVoiceEnd={() => {}}
            colorScheme={resolvedTheme}
            onNavigate={onNavigate}
            onToast={handleOnToast}
            statusSlot={
              /* D135:任务进度状态条(plan/tool 执行帧折叠结果的可读出口,对齐 web / AI 助手位置:输入区上方) */
              <TaskStatusBar
                planSteps={planViz?.planSteps ?? []}
                toolCalls={planViz?.toolCalls}
                isStreaming={isStreaming}
              />
            }
            queueSlot={
              <>
                {/* D38:队列交互条(排队消息 引导/撤回/编辑/重排;空队列零占位) */}
                <QueueInteractionBar
                  items={sideQueue}
                  streaming={isStreaming}
                  runtimeSupportsInterjection={
                    steerCapabilityOf(runtimeInterjection) !== 'unsupported'
                  }
                  // G-171a:待决审批事实喂入许可门(真实来源 = useToolApprovalQueue 的 pending 非空)
                  awaitingApproval={toolApproval.awaitingApproval}
                  onReorder={handleQueueReorder}
                  onUndo={handleQueueUndo}
                  onEdit={handleQueueEdit}
                  onGuide={handleQueueGuide}
                />
                {/*
                D154(2026-10-01 收口渲染面):MCP 连接状态行,位置与小程序端一致(输入条上方)。
                数据源是共享层那一份 `mcpStatusLedger`(帧进表由 ../lib/user-broadcast 的唯一接线负责,
                本端渲染侧只读表 ⇒ 无第二条连接)。票面要求「至少显示状态行 + 桌面端管理提示」:
                FloatBox toast 会过期,这一行不会。空表 ⇒ 组件返回 null、零占位。
              */}
                <McpStatusStrip />
              </>
            }
          />
          {flowCanvasMode ? null : (
            <ChatScrollFades
              topVisible={fades.topVisible}
              bottomVisible={fades.bottomVisible}
              bottomInset={fadeBottomInset}
            />
          )}
        </View>
        {/* 2026-12-14:AI 提问卡浮在输入条正上方(Web 同位置同心智);
            卡里已含推荐徽章/理由/倒计时/多题/自定义,答完提交后由结算帧清卡。 */}
        <QuestionDock
          question={pendingQuestions[0]}
          drafts={questionDrafts}
          now={questionNow}
          submitting={questionSubmitting}
          t={t}
          onChangeDraft={(subId, updater) =>
            setQuestionDrafts((prev) => ({
              ...prev,
              [subId]: updater(prev[subId] ?? { selectedIds: [], customText: '' }),
            }))
          }
          onSubmit={(question, action) => void submitQuestionAnswer(question, action)}
        />
        <ChatInputBar
          prompt={prompt}
          onPromptChange={updatePrompt}
          // D38 + 2026-12-25 与 Web 同批:发送钮在流式中只负责发送(草稿非空)→ 一律先入队;
          // 停止是独立按钮(onStop)。不再传 onInterruptAndSend / onSteer(旧三色三按钮已收口,
          // 中途补充由输入框上方 QueueInteractionBar 每条排队项自己的「引导」处理)。
          onSend={() => send()}
          onStop={stop}
          modelName={models.find((m) => m.id === model)?.name}
          onShowModelList={showModelList}
          onShowModelConfig={showModelConfig}
          onToggleVoiceInput={toggleVoiceInput}
          onRemoveImage={
            inputFiles.length > 0 ? () => onInputRemoveFile(inputFiles[0]!.id) : undefined
          }
          onInputFocus={handleInputFocus}
          onInputBlur={handleInputBlur}
          onFunctionHandle={handleFunctionHandle}
          // 附件按钮 → 真实 DocumentPicker + uploadFileMultipart(原占位 Alert 已移除)
          onAddFile={() => void handleFileUpload()}
          onIconClick={handleIconClick}
          onQuickMarkingPrompt={() => void handleQuickMarkingPrompt()}
          quickMarkingBusy={quickMarkingBusy}
          onShowMyCreation={showMyCreation}
          onSlashCommand={(cmd) => {
            // D117 斜杠命令宿主分发:/new 清空对话(复用二次确认流)、/clear 清空输入、/model 开模型列表、
            // /compact 压缩上下文、/status 会话状态、/help 提示;模板类填充引导语后交用户确认。
            if (cmd.id === 'slashNew') {
              confirmClearMessages()
              return
            }
            if (cmd.id === 'slashClear') {
              setPrompt('')
              return
            }
            if (cmd.id === 'slashModel') {
              showModelList()
              return
            }
            if (cmd.id === 'slashCompact') {
              void handleCompactContext()
              return
            }
            if (cmd.id === 'slashStatus') {
              const modelName = models.find((m) => m.id === model)?.name ?? model
              showToast(
                'info',
                t('slashCmd.statusToast', {
                  model: modelName,
                  count: messages.length,
                  state: t(isStreaming ? 'slashCmd.stateStreaming' : 'slashCmd.stateIdle'),
                }),
              )
              return
            }
            if (cmd.id === 'slashGoal') {
              // /goal:设定 / 查看 / 完成 / 清除,与 Web tryHandleGoalSlash 同语义。
              // 命中即吞掉这条输入,不进 LLM 流。
              const rest = prompt.trim().slice('/goal'.length).trim()
              if (!rest) {
                setGoalVisible(true)
                setPrompt('')
                return
              }
              if (rest === 'done') {
                if (chatGoal.goal) {
                  chatGoal.setStatus('done')
                  showToast('success', t('chat.goalDone'))
                } else {
                  showToast('info', t('chat.goalNone'))
                }
                setPrompt('')
                return
              }
              if (rest === 'clear') {
                chatGoal.clear()
                pushGoalToServer('clear')
                showToast('success', t('chat.goalCleared'))
                setPrompt('')
                return
              }
              chatGoal.setGoal(rest)
              pushGoalToServer('set', rest)
              showToast('success', t('chat.goalSet'))
              setPrompt('')
              return
            }
            if (cmd.promptTemplate !== undefined) {
              const trailing = prompt.trim()
              setPrompt(cmd.promptTemplate + (trailing !== '' ? '\n' + trailing : ''))
              return
            }
            showToast('info', formatSlashHelp(t))
          }}
          onCompactContext={() => void handleCompactContext()}
          compactContextLoading={compacting}
          onStartLongPress={handleStartLongPress}
          onEndLongPress={handleEndLongPress}
          recording={isRecording}
          recordingDuration={recordingDuration}
          onInputClick={handleInputClick}
          onModelConfigChange={handleModelConfigChange}
          voiceInputEnabled={isVoiceMode}
          images={inputFiles.filter((f) => f.type === 'image').map((f) => f.url)}
          isLoading={isStreaming}
          onPlusToggle={handlePlusToggle}
          plusActive={inputPanelVisible}
          isShowIcon={inputPanelVisible}
          // D43 票③ RN 会话屏挂载位:语音笔记按 Web 信息架构收进「+」面板(不再常驻工具条)
          voiceNoteConversationId={conversationId}
          onVoiceNoteInsert={(text) =>
            setPrompt((prev) => (prev.trim() ? `${prev} ${text}` : text))
          }
        />
      </KeyboardAware>

      {/* D136(承 V4 #94/D84):审批面板(RN Modal,置顶)+ 常驻待审批胶囊。
          关闭/被拒后胶囊仍在,人工放行入口不随面板消失(AGENTS §30)。 */}
      {toolApproval.host}

      {/* 素材库弹窗(2026-10-18:入口从模型类型行第 8 项「素材」移入「+」面板「我的创作」
          主入口行;对齐 Uniapp showMaterialList + MaterialList 组件;头部与关闭钮
          (含 X)由 MaterialList onClose 渲染,外部不再重复造头部) */}
      {showMaterialList ? (
        <AppModal visible={showMaterialList} variant="slide" onRequestClose={closeMaterialList}>
          <Tappable style={styles.modalMask} onPress={closeMaterialList}>
            <Tappable
              feedback={false}
              style={[styles.materialPopup, dialogHeightStyle]}
              onPress={(e) => e.stopPropagation()}
            >
              <MaterialList
                categories={MATERIAL_CATEGORY_KEYS.map((c) => ({ ...c, label: t(c.label) }))}
                activeCategory={materialTab}
                onCategoryChange={handleMaterialCategoryChange}
                items={materialItems}
                onPress={handleMaterialItemClick}
                onDelete={handleMaterialDelete}
                onDetail={handleMaterialDetail}
                loading={materialLoading}
                onClose={closeMaterialList}
              />
            </Tappable>
          </Tappable>
        </AppModal>
      ) : null}

      {/* 素材详情弹窗(点击列表项「详情」→ getMyCreationDetail;居中列表对话框,走唯一底座 ListDialog) */}
      <ListDialog
        visible={materialDetailItem !== null}
        onClose={closeMaterialDetail}
        title={materialDetailItem?.title ?? t('mat.detailLabel')}
        closeLabel={t('common.close')}
      >
        <View style={styles.detailDialogBody}>
          {materialDetailLoading ? (
            <BlockLoading />
          ) : materialDetailError ? (
            <ErrorState
              dense
              message={materialDetailError}
              onRetry={() => materialDetailItem && handleMaterialDetail(materialDetailItem)}
              retryLabel={tStatic('chat.voiceNote.action.retry')}
              colorScheme={resolvedTheme}
            />
          ) : materialDetailData ? (
            <ScrollView style={styles.detailDialogScroll}>
              {MATERIAL_DETAIL_FIELDS.map((f) => {
                const value = formatDetailValue(
                  materialDetailData[f.key],
                  t('home.boolYes'),
                  t('home.boolNo'),
                )
                if (!value) return null
                return (
                  <View key={f.key} style={styles.detailDialogFieldRow}>
                    <Text style={styles.detailDialogFieldLabel}>{t(f.label)}</Text>
                    <Text style={styles.detailDialogFieldValue}>{value}</Text>
                  </View>
                )
              })}
            </ScrollView>
          ) : null}
        </View>
      </ListDialog>

      {/* 二维码弹窗(对齐 Uniapp qr-code-modal) */}
      <AppModal visible={qrCodeVisible} variant="fade" onRequestClose={hideQrCode}>
        <Tappable style={styles.modalMask} onPress={hideQrCode}>
          <Tappable
            feedback={false}
            style={styles.qrCodeContent}
            onPress={(e) => e.stopPropagation()}
          >
            <CloseButton
              size="xl"
              hitSlop={8}
              onPress={hideQrCode}
              accessibilityLabel={t('common.close')}
              style={styles.qrCodeClose}
            />
            <Tappable
              ref={qrCodeViewRef}
              style={styles.qrCodePlaceholder}
              collapsable={false}
              onLongPress={handleLongPressQrCode}
            >
              <QrCode size={DISPLAY_GLYPH_SIZES.qrCanvas} color={tokens.text.primary} />
            </Tappable>
            <Text style={styles.qrCodeTitle}>{tStatic('home.qrHint')}</Text>
            <Tappable onLongPress={handleLongPressQrCode} style={styles.qrCodeHint}>
              <Text style={styles.qrCodeHintText}>{tStatic('uiText.longPressQrToSave')}</Text>
            </Tappable>
          </Tappable>
        </Tappable>
      </AppModal>

      {/* 分享领智汇值弹窗(对齐 Uniapp share-points-popup)
       *  2026-10-15 深度重构:抽共享组件 ShareRewardDialog(金渐变纪念币 Hero +
       *  brandAccent 渐变 CTA),Home/Chat 两屏统一 */}
      <ShareRewardDialog
        visible={shareValueVisible}
        reward={shareFirstReward}
        onClaim={handleClaimShareReward}
        onClose={hideSharePoints}
        secondaryLabel={t('chat.shareInviteNow')}
        onSecondaryPress={handleShareClick}
      />

      {/* P1.1 转语音 Modal(语音类型选项 + 真实 TTS loading) —— 抽至 VoicePanel(D126) */}
      <VoicePanel
        visible={ttsVisible}
        loading={ttsLoading}
        onSelect={handleTtsSelect}
        onClose={() => {
          setTtsVisible(false)
          closeRealtimeVoice()
        }}
        onStartRealtimeVoice={startRealtimeVoice}
        realtimeState={realtimeVoiceState}
        realtimeErrorText={realtimeErrorText}
        onTalkPress={handleRealtimeTalkPress}
        turnBusy={turnBusy}
        turnNote={turnNote}
      />

      {/* D43③ 语音笔记面板:列表选一条回填输入框;「新建录音」走既有语音输入链路 */}
      <NotesPanel
        visible={notesVisible}
        onInsertNote={(note) => {
          const text = note.transcript ? `${note.title} ${note.transcript}` : note.title
          setPrompt((p) => (p ? `${p}\n${text}` : text))
          setNotesVisible(false)
        }}
        onRecordNew={() => {
          setNotesVisible(false)
          toggleVoiceInput()
        }}
        onClose={() => setNotesVisible(false)}
      />

      {/* D03 快捷笔记面板:可建/可编/可归档/可搜索,选一条经 composeInsertText 回填输入框 */}
      <QuickNotesOverlay
        visible={quickNotesVisible}
        onClose={() => setQuickNotesVisible(false)}
        onInsert={(note) => {
          const text = note.content.trim() || note.title
          setPrompt((p) => composeInsertText(p, text))
          setQuickNotesVisible(false)
        }}
      />

      {/* P1.4 网页链接输入 Modal */}
      <ListDialog
        visible={urlInputVisible}
        onClose={() => setUrlInputVisible(false)}
        title={tStatic('chat.menuWebLink')}
        closeLabel={t('common.close')}
      >
        <View style={styles.urlInputBody}>
          <Input
            plain
            style={styles.urlInputField}
            value={urlInputValue}
            onChangeText={setUrlInputValue}
            placeholder={t('chat.webLinkPlaceholder')}
            placeholderTextColor={tokens.text.secondary}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            autoFocus
          />
          <Button
            variant="default"
            size="lg"
            onPress={() => {
              void handleUrlConfirm()
            }}
            accessibilityRole="button"
            accessibilityLabel={t('chat.sendLink')}
          >
            <Text style={styles.urlInputConfirmText}>{tStatic('chat.send')}</Text>
          </Button>
        </View>
      </ListDialog>

      {/* P1.5 文件上传 Modal(expo-document-picker 已装,DocumentPicker + uploadFileMultipart 真实上传) */}
      <ListDialog
        visible={fileUploadVisible}
        onClose={() => setFileUploadVisible(false)}
        title={tStatic('chat.menuFileUpload')}
        closeLabel={t('common.close')}
      >
        <View style={styles.fileUploadBody}>
          <Text style={styles.fileUploadDesc}>{tStatic('uiText.supportedFileTypes')}</Text>
          <View style={styles.fileUploadTypeList}>
            {FILE_TYPE_BADGES.map((t) => (
              <View key={t} style={styles.fileUploadTypeBadge}>
                <Text style={styles.fileUploadTypeText}>{t}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.fileUploadHint}>{tStatic('uiText.fileUploadHint')}</Text>
          <Button
            variant="default"
            size="lg"
            style={styles.fileUploadConfirmBtn}
            onPress={() => void handleFileUpload()}
            accessibilityRole="button"
            accessibilityLabel={t('chat.selectFile')}
          >
            <Text style={styles.fileUploadConfirmText}>
              {fileUploading ? t('chat.uploadingShort') : t('chat.selectFile')}
            </Text>
          </Button>
        </View>
      </ListDialog>

      {/* ModelConfigDialog 模型配置弹窗(对齐 Uniapp ai_index.vue 行 104 ModelConfigDialog) */}
      <ModelConfigDialog
        visible={modelConfigVisible}
        modelType={getModelConfigType()}
        config={modelConfig}
        onChange={handleModelConfigEdited}
        onClose={() => setModelConfigVisible(false)}
        onPromoteToDefaults={
          conversationId ? () => promoteModelConfigDefaults(conversationId) : undefined
        }
        onResetAll={
          conversationId
            ? () => clearModelConfigConversation(conversationId)
            : resetModelConfigDefaults
        }
      />

      {/* 模型选择弹窗:首页与本屏共用 ModelPickerDialog 唯一外壳 */}
      <ModelPickerDialog
        visible={modelListVisible}
        onClose={() => setModelListVisible(false)}
        items={modelPickerItems}
        selectedIds={[model]}
        topContent={
          <>
            {isAdmin ? (
              <ModelScopeSwitch
                value={effectivePoolScope}
                onChange={handleModelScopeChange}
                personalAvailable={isAdmin || hasPersonalModels}
              />
            ) : null}
            <ReasoningEffortAxis
              value={modelConfigOverrides.reasoningEffort}
              capabilities={reasoningAxisMeta.capabilities}
              efforts={reasoningAxisMeta.efforts}
              disabled={isStreaming}
              modelName={reasoningAxisMeta.name}
              onRefreshModels={refreshModelCatalog}
              refreshingModels={modelsRefreshing}
              onChange={(next) => setModelConfigParam(conversationId, 'reasoningEffort', next)}
            />
            <ContextLimitAxis
              value={modelConfigOverrides.contextLimit}
              capacity={currentModelCapacity}
              disabled={isStreaming}
              onChange={(next) => setModelConfigParam(conversationId, 'contextLimit', next)}
            />
          </>
        }
        onSelectAuto={() => {
          if (effectivePoolScope !== 'ops') return
          setModel('auto')
          setModelChannel('platform')
          setModelPoolScope('ops')
          setModelListVisible(false)
        }}
        autoDisabled={effectivePoolScope === 'personal'}
        autoSelected={effectivePoolScope === 'ops' && model === 'auto'}
        showPlatformGroups={isAdmin}
        onManageModels={() => {
          setModelListVisible(false)
          navigation.navigate('LlmSettings')
        }}
        onSelectChange={(ids) => {
          const next = ids[0]
          if (next) {
            setModel(next)
            setModelListVisible(false)
          }
        }}
        onSelectItem={(item) => {
          setModelChannel(item.channel ?? 'platform')
          setModelPoolScope(item.poolScope ?? effectivePoolScope)
        }}
      />

      {/* AgentList 弹窗(对齐 Uniapp ai_index.vue 行 34 AgentList) —— 抽至 AgentSelector(D114) */}
      <AgentSelector
        visible={agentListVisible}
        onClose={() => setAgentListVisible(false)}
        items={agentListItems}
        onSelect={handleAgentSelect}
        selectedAgentId={selectedAgentId}
        subtitleField="description"
      />

      {/* 功能面板(对齐 Uniapp function-handle 子组件,底部上滑 6 项 AI 功能) */}
      <BottomPops
        visible={functionPanelVisible}
        onClose={closeFunctionPanel}
        title={t('chat.fnTitle')}
      >
        {functionPanelItems.map((item) => (
          // 守门 131 改型:panelItem 无边距、有定高 ⇒ 外层不设 style(父列默认拉伸+内容定高,
          // 命中盒与原 Pressable 全等),可视行盒 + pressed 淡出落内层。
          <Tappable
            key={item.key}
            onPress={item.onPress}
            accessibilityRole="button"
            accessibilityLabel={item.label}
          >
            {({ pressed }) => (
              <View style={[styles.panelItem, pressed && styles.panelItemPressed]}>
                <View style={styles.panelIconTile}>
                  <item.Icon size={ICON_SIZES.xl} color={tokens.text.primary} />
                </View>
                <Text style={styles.panelItemText}>{item.label}</Text>
              </View>
            )}
          </Tappable>
        ))}
        <Button
          variant="tertiary"
          size="lg"
          onPress={closeFunctionPanel}
          style={styles.panelCancelBtnSlot}
          accessibilityLabel={t('common.cancel')}
        >
          {tStatic('auth.twoFactorCancel')}
        </Button>
      </BottomPops>

      {/* 逐轮轨迹(整个会话每一轮的时间/token/工具账) */}
      <TurnTraceSheet
        visible={turnTraceVisible}
        messages={messages}
        t={t}
        onClose={() => setTurnTraceVisible(false)}
        onOpenStreamInspector={() => {
          setTurnTraceVisible(false)
          // 两个弹层不能在同一帧交接：等轨迹面板收起动画走完再打开流帧面板
          setTimeout(() => setStreamInspectorVisible(true), 320)
        }}
      />

      {/* 原始 SSE 流帧检查器(与 Web stream-inspector 共用 api-client 环形缓冲) */}
      <StreamInspectorSheet
        visible={streamInspectorVisible}
        t={t}
        onClose={() => setStreamInspectorVisible(false)}
        onToast={(message, type) => {
          showToast(type ?? 'info', message)
        }}
      />

      {/* 会话内搜索(对齐 Web 结果预览列表;点结果回列表定位) */}
      <ChatSearchModal
        visible={chatSearchVisible}
        messages={sharedMessages}
        t={t}
        onClose={() => setChatSearchVisible(false)}
        onSelectMessage={handleSearchSelectMessage}
      />

      {/* 会话目标卡(/goal):本地缓存 + 服务端 pause/resume;自动续跑直接走本屏 send */}
      <GoalCard
        visible={goalVisible}
        goal={chatGoal.goal}
        conversationId={conversationId}
        onClose={() => setGoalVisible(false)}
        onSetGoal={chatGoal.setGoal}
        onRenameGoal={chatGoal.renameGoal}
        onSetProgress={chatGoal.setProgress}
        onAdvance={chatGoal.advance}
        onAddBlocker={chatGoal.addBlocker}
        onRemoveBlocker={chatGoal.removeBlocker}
        onSetStatus={chatGoal.setStatus}
        onClear={() => {
          chatGoal.clear()
          pushGoalToServer('clear')
        }}
        onContinue={(text) => {
          setGoalVisible(false)
          void send(text)
        }}
        notify={showToast}
      />

      {/* Drawer(H3 重建版,管理 visible 状态) */}
      <Drawer
        visible={drawerVisible}
        onClose={() => setDrawerVisible(false)}
        user={drawerUser}
        conversations={drawerConversationsForRender}
        onNavigate={handleDrawerNavigate}
        onNavigateCompany={handleDrawerNavigateCompany}
        onClaimFree={handleDrawerClaimFree}
        onCreateNewChat={handleDrawerCreateNewChat}
        onSelectConversation={handleDrawerSelectConversation}
        onDeleteConversation={handleDrawerDeleteConversation}
        onOpenSettings={handleDrawerOpenSettings}
        onOpenMessages={handleDrawerOpenMessages}
        onGoHome={handleDrawerGoHome}
        onHandoffToDevice={handleHandoffToDevice}
      />
      <FloatBox visible={toastVisible} type={toastType} message={toastMessage} onHide={hideToast} />

      {/* 消息图片全屏预览(对齐 Uniapp ai_index2 previewImage) */}
      <AppModal
        visible={previewImageUrl !== null}
        variant="fade"
        onRequestClose={() => setPreviewImageUrl(null)}
      >
        <View style={styles.imagePreviewOverlay}>
          <Tappable
            feedback={false}
            style={StyleSheet.absoluteFill}
            onPress={() => setPreviewImageUrl(null)}
          />
          {previewImageUrl ? (
            <AppImage
              source={{ uri: previewImageUrl }}
              style={styles.imagePreviewFull}
              resizeMode="contain"
              accessibilityLabel={t('chat.imagePreviewA11y')}
            />
          ) : null}
          <CloseButton
            size="xl"
            tone="primary"
            hitSlop={10}
            onPress={() => setPreviewImageUrl(null)}
            accessibilityLabel={t('home.closePreview')}
            style={styles.imagePreviewClose}
          />
          <Button
            variant="secondary"
            size="icon-lg"
            hitSlop={10}
            onPress={() => {
              if (previewImageUrl) setAnnotatorUri(previewImageUrl)
            }}
            style={styles.imagePreviewAnnotate}
            accessibilityLabel={t('chat.menuAnnotateImage')}
          >
            {/* D124:图片标注编辑器入口(与关闭钮同一行,左移一个按钮位) */}
            <PenLine size={ICON_SIZES.md} color={tokens.text.primary} />
          </Button>
        </View>
      </AppModal>

      {/* D124 图片标注编辑器:从图片全屏预览进入;保存 → 标注概要回填输入框
          (位图合成/随消息附图依赖 D42 图片附件管线,当前以文本概要为过渡口径) */}
      <ImageAnnotator
        visible={annotatorUri !== null}
        imageUri={annotatorUri ?? ''}
        onCancel={() => setAnnotatorUri(null)}
        onSave={(data, capturedUri) => {
          // D124 收尾:位图合成成功 → 上传 PNG → 裸 URL 进输入框(message-parse 渲染成图片段);
          // 截屏失败降级 → 维持标注概要回填的过渡口径
          if (capturedUri) {
            void (async () => {
              try {
                const up = await uploadFileMultipart({
                  uri: capturedUri,
                  type: 'image/png',
                  name: `annotated-${Date.now()}.png`,
                })
                if (up.success && up.data?.path) {
                  const url = resolveFileUrl(up.data.path)
                  setPrompt((p) => (p ? `${p}\n${url}` : url))
                  showToast('success', t('chat.annotAdded'))
                  setAnnotatorUri(null)
                  return
                }
              } catch {
                // 落到概要回填
              }
              const textCount = data.texts?.length ?? 0
              const summary = `[图片标注] 笔画 ${data.strokes.length} 段${
                textCount > 0 ? ` · 文字 ${textCount} 处` : ''
              }`
              setPrompt((p) => (p ? `${p}\n${summary}` : summary))
              setAnnotatorUri(null)
              showToast('success', t('chat.annotAdded'))
            })()
            return
          }
          const textCount = data.texts?.length ?? 0
          const summary = `[图片标注] 笔画 ${data.strokes.length} 段${
            textCount > 0 ? ` · 文字 ${textCount} 处` : ''
          }`
          setPrompt((p) => (p ? `${p}\n${summary}` : summary))
          setAnnotatorUri(null)
          showToast('success', t('chat.annotAdded'))
        }}
      />
    </View>
  )
}

// ── 辅助函数(对齐 Uniapp getModelChat → DrawerConversationItem 映射) ──

/**
 * 把 API 返回的 ConversationDetail 映射为 DrawerConversationItem。
 * 对齐 Uniapp getModelChat 返回的 { id, title, time, modelName } 结构。
 */
// ── 样式(StyleSheet + tokens,禁用 rounded-full / 禁用分割线,compact 紧凑) ──

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: tokens.surface.bg,
  },
  body: {
    flex: 1,
  },
  // 滚动淡出包装容器:与消息视口同界(遮罩绝对定位覆盖其上、下沿)
  fadeWrap: {
    flex: 1,
  },
  navRight: {
    flexDirection: 'row',
    alignItems: 'center',
    // 动作组间距统一 rnSpacing.xs = 4dp(与 NavBar 槽、PageHeader trailing 同档)。
    gap: rnSpacing.xs,
  },
  // ── 对话页顶部「查看卡片」折叠区(对齐 Uniapp ai_index2.vue tishi_block) ──
  // ── 上下文自动压缩提示条(chatAlert.compaction.*) ──
  // ── D135 执行/交互帧最小可视态 ──
  interactionCard: {
    ...cardSurface(tokens),
    marginBottom: rnSpacingFor.cardGap,
    padding: rnSpacing['xs-loose'],
    gap: rnSpacing.xs,
  },
  questionOption: {
    alignSelf: 'stretch',
    paddingVertical: rnSpacing.xs,
  },
  questionOptionBody: { flex: 1 },
  questionActions: { flexDirection: 'row', gap: rnSpacing.xs, marginTop: rnSpacing['2xs'] },
  questionSubmitText: {
    color: tokens.brand.ctaForeground,
    fontWeight: FONT_WEIGHTS.semibold,
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
  },
  // ── 提问浮层卡(2026-12-14):贴输入条上方,项目统一浮层语言 ──
  questionDock: {
    marginHorizontal: rnSpacing['xs-loose'],
    marginBottom: rnSpacing.xs,
    padding: rnSpacing.sm,
    borderRadius: rnRadiusFor.panel,
    backgroundColor: tokens.surface.card,
    borderWidth: STROKE_WIDTH.base,
    borderColor: tokens.line.containerStrong,
    gap: rnSpacing['xs-loose'],
    ...ELEVATION_STEPS.lg,
  },
  questionDockHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
  questionDockDot: {
    width: rpx(6),
    height: rpx(6),
    borderRadius: rpx(3),
    backgroundColor: tokens.brand.cta,
  },
  questionDockStatus: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.text.medium,
    flexShrink: 1,
  },
  questionDockHeader: {
    fontSize: rnType.caption.size,
    color: tokens.text.medium,
    marginLeft: 'auto',
  },
  questionDockScroll: { maxHeight: rpx(320) },
  questionDockBody: { gap: rnSpacing['xs-loose'] },
  questionSubBlock: { gap: rnSpacing.xs },
  questionIndex: {
    fontSize: rnType.badge.size,
    lineHeight: rnType.badge.lineHeight,
    color: tokens.text.medium,
  },
  questionPrompt: {
    fontSize: rnType.body.size,
    color: tokens.text.primary,
    fontWeight: FONT_WEIGHTS.medium,
  },
  questionReason: {
    fontSize: rnType.caption.size,
    color: tokens.text.medium,
    borderLeftWidth: STROKE_WIDTH.emphasis,
    borderLeftColor: tokens.line.containerStrong,
    paddingLeft: rnSpacing.xs,
  },
  questionOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.xs,
  },
  questionOptionText: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.text.primary,
    flexShrink: 1,
  },
  questionOptionDesc: {
    fontSize: rnType.caption.size,
    color: tokens.text.medium,
    marginTop: rnSpacing['2xs'],
  },
  questionBadge: { ...badgeBox, backgroundColor: tokens.brand.cta },
  questionBadgeText: {
    ...badgeTextStyle,
    color: tokens.brand.ctaForeground,
  },
  questionHint: {
    fontSize: rnType.badge.size,
    lineHeight: rnType.badge.lineHeight,
    color: tokens.text.medium,
  },
  questionCustom: {
    minHeight: rpx(38),
    maxHeight: rpx(96),
    paddingVertical: rnSpacing.xs,
    paddingHorizontal: rnSpacing['xs-loose'],
    borderRadius: rnRadiusFor.popover,
    borderWidth: STROKE_WIDTH.base,
    borderColor: tokens.line.container,
    backgroundColor: tokens.surface.inputBg,
    color: tokens.text.primary,
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
  },
  questionCountdown: {
    fontSize: rnType.badge.size,
    lineHeight: rnType.badge.lineHeight,
    color: tokens.text.medium,
    marginLeft: 'auto',
  },
  // ── 消息列表 ──
  // 失败轮错误卡片(与 web D22 / miniapp 同形态:警示头 + 正文 + 重试出口)
  // ── 消息富内容:图片(点击全屏预览) ──
  // ── 消息富内容:代码块(展开/收起 + 复制,对齐 ai_index2 code-block) ──
  // ── 消息富内容:思考过程(推理 reasoning,对齐 ai_index2 thinking-process) ──
  // 用浅灰/中性色区分代码块(深色底):思考过程是半成品,别和最终代码混淆
  // ── 消息图片全屏预览 ──
  imagePreviewOverlay: {
    flex: 1,
    // 全屏看图是"深色画布"而非"模态遮罩":取 surface.dark 档(不透明深色,随主题),
    // 不再写死 rgba(0,0,0,0.92) 当第二份真相。
    backgroundColor: tokens.surface.dark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imagePreviewFull: {
    width: '94%',
    height: '80%',
  },
  imagePreviewClose: {
    position: 'absolute',
    top: rnSpacing['2xs'] * 26,
    right: rnSpacing.xl,
  },
  // D124 标注入口:与关闭钮同一行,左移一个按钮位(right 20 + tapBox + 8 间距);高度走 icon-lg 36 档
  imagePreviewAnnotate: {
    position: 'absolute',
    top: rnSpacing['2xs'] * 26,
    right: 20 + rnGeometry.tapBox + 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // ── 素材库弹窗(滑动弹层,容器走 BottomPops 形态;头部由 MaterialList 自画) ──
  materialPopup: {
    // 高度由 dialogHeightStyle 统一注入(禁止在此写百分比上限,见 dialog-geometry.ts)
    width: '88%',
    backgroundColor: tokens.surface.card,
    borderRadius: rnRadiusFor.card,
    overflow: 'hidden',
  },
  // ── Material 卡片区 ──
  materialCardsScroll: {
    maxHeight: rnSpacing['2xs'] * 36,
  },
  materialCardsContent: {
    paddingHorizontal: rnSpacing.md,
    gap: rnSpacing.sm,
  },
  materialCard: {
    ...cardSurface(tokens),
    width: rnSpacing['2xs'] * 60,
    height: rnSpacing['2xs'] * 28,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['xs-loose'],
    justifyContent: 'center',
  },
  materialCardClose: {
    position: 'absolute',
    top: rnSpacing['2xs'],
    right: rnSpacing['2xs'],
  },
  materialCardTitle: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.text.primary,
    fontWeight: FONT_WEIGHTS.medium,
  },
  materialCardPreview: {
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
    marginTop: rnSpacing['2xs'],
  },
  // ── 图片附件列表 ──
  imgsListScroll: {
    maxHeight: rnSpacing['2xs'] * 30,
  },
  imgsListContent: {
    paddingHorizontal: rnSpacing.md,
    gap: rnSpacing.sm,
  },
  imgsListItem: {
    position: 'relative',
    width: rnSpacing['5xl'],
    height: rnSpacing['5xl'],
    borderRadius: rnRadiusFor.popover,
    backgroundColor: tokens.surface.card,
  },
  imgsListClose: {
    position: 'absolute',
    top: -rnSpacing.xs,
    right: -rnSpacing.xs,
  },
  // ── 功能开关组(ToggleButtonGroup 容器) ──
  // ── 二维码弹窗 ──
  modalMask: {
    flex: 1,
    backgroundColor: tokens.overlay.modal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrCodeContent: {
    width: rnSpacing['2xs'] * 160,
    backgroundColor: tokens.surface.card,
    borderRadius: rnRadiusFor.panel,
    padding: rnSpacing.xl,
    alignItems: 'center',
  },
  qrCodeClose: {
    position: 'absolute',
    top: rnSpacing['sm-loose'],
    right: rnSpacing['sm-loose'],
  },
  qrCodePlaceholder: {
    width: rnSpacing['2xs'] * 140,
    height: rnSpacing['2xs'] * 140,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.surface.muted,
    borderRadius: rnRadiusFor.card,
    marginBottom: rnSpacing.md,
  },
  qrCodeTitle: {
    fontSize: rnType.title.size,
    lineHeight: rnType.title.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.text.primary,
    marginBottom: rnSpacing['sm-loose'],
  },
  qrCodeHint: {
    padding: rnSpacing.xs,
  },
  qrCodeHintText: {
    fontSize: rnType.label.size,
    color: tokens.text.secondary,
  },
  // ── 列表弹窗(ModelList / AgentList 共用容器) ──
  // 2026-12-12:居中列表对话框已收编到 common/ListDialog(本屏四处消费点全部委托),
  // 原先此处的 content/header/title/close 四段样式逐字与底座同值,删掉免再生第二份。
  // 模型来源切换键:我的号池 / 平台+运营池(与 Web 选择器同一档位口径)
  modelScopeSwitch: {
    flexDirection: 'row',
    alignSelf: 'center',
    backgroundColor: tokens.surface.muted,
    borderRadius: rnRadiusFor.control,
    padding: rnSpacing['2xs'],
    marginBottom: rnSpacing['xs-loose'],
  },
  modelScopeOption: {
    paddingHorizontal: rnSpacing['sm-loose'],
    paddingVertical: rnSpacing.xs,
    borderRadius: rnRadiusFor.panel,
  },
  modelScopeOptionDisabled: {
    opacity: 0.45,
  },
  modelScopeOptionText: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
  },
  // ── 素材详情弹窗内容区(容器/标题/关闭钮由 ListDialog 提供,以下为正文/字段/错误态) ──
  detailDialogBody: {
    paddingHorizontal: rnSpacing.lg,
    paddingVertical: rnSpacing.sm,
    minHeight: rnSpacing['2xs'] * 60,
  },
  detailDialogScroll: {
    alignSelf: 'stretch',
  },
  detailDialogFieldRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    // AGENTS §4 禁分割线:字段行靠行距分层,不用 hairline 划界(原 borderBottom 已删)
    paddingVertical: rnSpacing['xs-loose'],
  },
  detailDialogFieldLabel: {
    width: rpx(140),
    fontSize: rnType.label.size,
    color: tokens.text.medium,
  },
  detailDialogFieldValue: {
    flex: 1,
    fontSize: rnType.body.size,
    lineHeight: rnType.body.size + 4,
    color: tokens.text.primary,
  },
  // ── 功能面板/来源面板(BottomPops 子内容样式) ──
  panelItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rnSpacing.lg,
    height: rnSpacing['2xs'] * 28,
    gap: rnSpacing['md-loose'],
  },
  panelItemPressed: {
    opacity: 0.6,
  },
  // 面板行图标砖:与 AddPanel heroItem 同一设计语言(36 方砖 muted 底,压在 card 白底上)
  panelIconTile: {
    width: rnGeometry.tapBox,
    height: rnGeometry.tapBox,
    borderRadius: rnRadiusFor.popover,
    backgroundColor: tokens.surface.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelItemText: {
    flex: 1,
    // 入口行走 geometry 的正文档(原 16 不在档上,与 MaterialList 行标题同归 textBody)
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.text.primary,
  },
  // 功能面板取消钮:外槽位留白,视觉档走共享 Button tertiary/touch。
  panelCancelBtnSlot: {
    marginHorizontal: rnSpacing.lg,
    marginTop: rnSpacing.sm,
  },
  // ── P1.1 转语音 Modal ──
  // 守门 131 改型:ttsOptionBtn 的 marginHorizontal 搬到外层槽位档,可视盒原样留内层。
  // ── P1.4 网页链接输入 Modal ──
  urlInputBody: {
    padding: rnSpacing.lg,
    gap: rnSpacing.md,
  },
  urlInputField: {
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing['sm-loose'],
    borderRadius: rnRadiusFor.card,
    borderWidth: STROKE_WIDTH.hairline,
    borderColor: tokens.line.container,
    backgroundColor: tokens.surface.inputBg,
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.text.primary,
  },
  urlInputConfirmText: {
    fontSize: rnType.strong.size,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.brand.ctaForeground,
  },
  // ── P1.5 文件上传 Modal ──
  fileUploadBody: {
    padding: rnSpacing.lg,
    gap: rnSpacing.md,
  },
  fileUploadDesc: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.text.primary,
    fontWeight: FONT_WEIGHTS.medium,
  },
  fileUploadTypeList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rnSpacing.sm,
  },
  fileUploadTypeBadge: { ...badgeBox, backgroundColor: tokens.surface.muted },
  fileUploadTypeText: { ...badgeTextStyle, color: tokens.text.secondary },
  fileUploadHint: {
    fontSize: rnType.label.size,
    color: tokens.text.medium,
  },
  fileUploadConfirmBtn: {
    marginTop: rnSpacing.xs,
  },
  fileUploadConfirmText: {
    fontSize: rnType.strong.size,
    lineHeight: rnType.strong.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.brand.ctaForeground,
  },
})

export default ChatScreen
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
