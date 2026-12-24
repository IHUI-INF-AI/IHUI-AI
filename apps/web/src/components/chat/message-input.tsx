// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { memo, useCallback, useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { ArrowUp, Square, Zap, ListFilter, ListTodo, Monitor, PenLine, Loader2 } from 'lucide-react'
import {
  ICON_BUTTON_ACTION_BASE_CLASS,
  ICON_BUTTON_ACTION_DISABLED_CLASS,
  SHARED_QUICK_ACTION_BORDER_CLASS,
} from '@ihui/design-tokens'
import { AI_MARKING_QUICK_PROMPT } from '@ihui/shared/constants/edu-marking-quick-prompt'
import { InputShellProvider } from '@ihui/ui-react'

import { cn } from '@/lib/utils'

import { MENU_ITEM_CLASS, MENU_ITEM_ICON_CLASS } from '@/lib/menu-item'
import { RealtimeVoiceButton } from './realtime-voice-button'
import { VoiceCompanion } from './voice-companion'

import { ModelSelector, type ModelSelectorHeaderContext } from '@/components/chat/model-selector'
import { LaserHaloRing } from '@/components/chat/laser-halo-ring'
import { AgentNoticeBar } from '@/components/chat/agent-notice-bar'
import { BrowserCheckpointNotice } from '@/components/chat/browser-checkpoint-notice'

import { ContextChipsRow } from '@/components/chat/context-chips-row'
import { captureWorkspaceContext } from '@/lib/workspace-context'

// D68 统一多源建议面板(2026-09-26):六源聚合 + 逐源来源标注 + 部分失败三句降级 +
// 粘贴引用有效性预览;"旧三浮层入口不回归"为硬验收,FileMentionPopover /
// ContextSelectorPopover / SlashCommandPalette 的挂载与触发一律原样保留。
import { WebInputCore } from './web-input-core'
import { AgentProgressShortcutHost } from '@/components/ai/agent-progress-trigger'
import { AnswerStyleRow } from '@/components/chat/sampling-params-panel'
import { TaskCenterToggle, ToolsPanelToggle } from '@/components/chat/tools-panel-toggle'
// D130(2026-09-30 立):推理强度第三轴 —— 输入区的档位控件。摘掉下面 JSX 里那一行挂载,
// 档位就永远进不了请求(展示件、store、发送链全都还在,typecheck/lint 一路绿),
//  apps/web/src/components/chat/__tests__/reasoning-effort-axis-mount.test.tsx 的①③正是守这一行。
import { ReasoningEffortInputAxis } from '@/components/chat/reasoning-effort-input-axis'
import { ContextLimitInputAxis } from '@/components/chat/context-limit-input-axis'
import { FullAccessConfirmBridge } from '@/components/chat/full-access-confirm-bridge'
import { HighRiskWarningBanner } from '@/components/chat/high-risk-warning-banner'
// D117(2026-09-27):/diff 会话改动总览弹窗(全局单实例,useSessionDiffStore 驱动)
import { SessionDiffDialog } from '@/components/ai/session-diff-dialog'
// D06 审查对象选择器(2026-10-27 装车):选择条 + 发送正文判定。此前两个文件只有测试引用
// (生产面零引用 = 票面「审查对象选择器」格未装车),装车点在下方 JSX 与 submitAndDismissLinkPreview。
import { ReviewTargetSelector } from '@/components/chat/review-target-selector'

// P3 #30 diff 意见条 / D154 MCP 状态行(2026-09-30 起)由 InputStatusSlot 统一按优先级挂载
// 任务进度常驻状态条:输入框上方动态显示"在做什么 / 第几步 / 改了多少文件",plan_updated 驱动
import { TaskStatusBar } from '@/components/ai/task-status-bar'
import { PendingCommandHint } from '@/components/chat/pending-command-hint'
import { AddMenuPopover } from '@/components/chat/add-menu-popover'
import { INPUT_ATTACHMENT_BAR_CLASS } from '@/lib/nav-styles'

import { CHAT_ATTACHMENT_ACCEPT } from '@/hooks/use-message-references'

// V3 第 61 票:`@` 与 `#` 的「有哪些维度」与「触发符怎么解」都归到引擎那一份表,
// 本组件不再自写触发正则、不再自持九类目表、也不再自持一份 # 侧 chip 局部 state。

import { Tooltip } from '@/components/feedback'
import { toast } from '@/components/common'
// 票60 步序二(2026-10-18):消费面按窗格寻址 —— 无 ChatPaneProvider 时恒回落单例
// useChatStore,行为零变化;窗格挂载(发送链路窗格化后)即读独立实例

// D38 队列语义完整交互(G-42):交互条只做展示与回调上抛,许可判定一律走 D69 的
// queueInteractionPerms(与本文件下方 queueCtx 同一对象),动作落 store 的四个新 action。
import { QueueInteractionBar } from '@/components/chat/queue-interaction-bar'

// V3 #69 额度条 / D155 下行告警条 / D131 连接状态位(2026-09-30 起)由 InputStatusSlot 统一挂载
import { queueInteractionPerms } from '@ihui/shared/chat/input-notices'
// Runtime 插话能力声明的**唯一回落判点**(未声明 ⇒ false,与写死 false 同形)
// G-171a:审批待决事实源(turn-status-line 的 waitingConfirm 同一位,不另取数)
import { refillDraftAfterWithdraw } from '@ihui/shared/chat/steer-admission'
import { type FollowUpMode } from '@ihui/shared/chat/queue-interactions'
import { MASTER_COMPOSER_STREAM_SLOTS } from '@ihui/shared/ui/master-composer-spec'

import { useChatDocRevisionStore } from '@/stores/chat-doc-revision'
import { useOptionalPaneId } from '@/stores/chat-pane-context'
// AI 修订对话框只在附件卡点魔棒后打开，连同其修订面板按需加载，不占全站首屏核心包。
const ChatRevisionDialog = dynamic(
  () => import('@/components/chat/chat-revision-dialog').then((m) => m.ChatRevisionDialog),
  { ssr: false },
)
// 以下浮层/弹窗只在用户触发时出现，全部按需加载，避免把输入区低频依赖塞进全站首屏核心包。
const SlashCommandPalette = dynamic(
  () => import('@/components/ai/slash-command-palette').then((m) => m.SlashCommandPalette),
  { ssr: false },
)
const FileMentionPopover = dynamic(
  () => import('@/components/ai/file-mention-popover').then((m) => m.FileMentionPopover),
  { ssr: false },
)
const ContextSelectorPopover = dynamic(
  () => import('@/components/ai/context-selector-popover').then((m) => m.ContextSelectorPopover),
  { ssr: false },
)
const UnifiedSuggestionPanel = dynamic(
  () => import('@/components/chat/unified-suggestion-panel').then((m) => m.UnifiedSuggestionPanel),
  { ssr: false },
)
const ImageAnnotator = dynamic(
  () => import('@/components/chat/image-annotator').then((m) => m.ImageAnnotator),
  { ssr: false },
)
const PermissionModePopover = dynamic(
  () => import('@/components/ai/permission-mode-popover').then((m) => m.PermissionModePopover),
  { ssr: false },
)
// 链接预览卡只在粘贴 URL 后出现；侧任务卡只在存在待清理/确认侧任务时出现，均按需加载。
const LinkPreviewCard = dynamic(
  () => import('./link-preview-card').then((m) => m.LinkPreviewCard),
  { ssr: false },
)
const SideTaskLifecycleCard = dynamic(
  () => import('@/components/ai/side-task-lifecycle-card').then((m) => m.SideTaskLifecycleCard),
  { ssr: false },
)
const PermissionShortcutsModal = dynamic(
  () =>
    import('@/components/ai/permission-shortcuts-modal').then((m) => m.PermissionShortcutsModal),
  { ssr: false },
)
const PermissionModeInfoModal = dynamic(
  () => import('@/components/ai/permission-mode-info-modal').then((m) => m.PermissionModeInfoModal),
  { ssr: false },
)
const AgentPicker = dynamic(
  () => import('@/components/chat/agent-picker').then((m) => m.AgentPicker),
  { ssr: false },
)
const AgentProgressTrigger = dynamic(
  () => import('@/components/ai/agent-progress-trigger').then((m) => m.AgentProgressTrigger),
  { ssr: false },
)
const ContextUsageRing = dynamic(
  () => import('@/components/ai/context-usage-ring').then((m) => m.ContextUsageRing),
  { ssr: false },
)
const VoiceToolbar = dynamic(() => import('./voice-toolbar').then((m) => m.VoiceToolbar), {
  ssr: false,
})
const VoiceNote = dynamic(() => import('./voice-note').then((m) => m.VoiceNote), { ssr: false })
const SamplingParamsPanel = dynamic(
  () => import('@/components/chat/sampling-params-panel').then((m) => m.SamplingParamsPanel),
  { ssr: false },
)
const AiSkillInvokeDialog = dynamic(
  () => import('@/components/chat/skill-library-dialogs').then((m) => m.AiSkillInvokeDialog),
  { ssr: false },
)
const AiSkillResultDialog = dynamic(
  () => import('@/components/chat/skill-library-dialogs').then((m) => m.AiSkillResultDialog),
  { ssr: false },
)

// 连接器能力的虚拟 pluginId(2026-11-25 立,同日扩写):与 use-chat/tool-config.ts 的
// PLUGIN_ID_TO_TOOLS['connectors-readonly'] 一一对应;挂载后 mergeAgentTools 会并入
// connector_capabilities/connector_call_read(只读)+ connector_write_capabilities/
// connector_call_write(写,后端判 high 走审批)。ID 字面量保留兼容已存会话状态,
// 语义已含读写;改名须两处同步。

import { InputStatusSlot } from './input-status-slot'
import {
  CONNECTORS_TOOL_ID,
  PromptPolishEntry,
  useMessageInputController,
  type MessageInputProps,
} from './use-message-input-controller'
export { PromptPolishEntry }

// 2026-12-20 打字流畅度:输入区每敲一个字都会重渲染 MessageInputImpl(受控 value 在控制器里),
// 此前所有常驻子组件跟着无条件重跑。下面把不依赖草稿正文的重组件在本地 memo 化
// (无 props 的全局宿主 + 只吃稳定布尔/回调的常驻件):敲键时直接跳过,状态由各自 store 订阅驱动。
const MemoHighRiskWarningBanner = memo(HighRiskWarningBanner)
const MemoTaskStatusBar = memo(TaskStatusBar)
// 状态槽只在连接/告警/润色提示/差异/额度等状态变化时需要重渲染;重试回调随草稿每次
// 重建,只在「润色失败且重试按钮可见」时纳入比较,避免打字期间整槽空跑。
const MemoInputStatusSlot = memo(InputStatusSlot, (prev, next) => {
  if (
    prev.isStreaming !== next.isStreaming ||
    prev.threadId !== next.threadId ||
    prev.polish.phase !== next.polish.phase ||
    prev.polish.rejection !== next.polish.rejection ||
    prev.polish.restartHint !== next.polish.restartHint ||
    prev.polish.error !== next.polish.error
  ) {
    return false
  }
  if (prev.polish.phase === 'failed' && prev.onPolishRetry !== next.onPolishRetry) return false
  return true
})
const MemoAgentNoticeBar = memo(AgentNoticeBar)
const MemoBrowserCheckpointNotice = memo(BrowserCheckpointNotice)
const MemoRealtimeVoiceButton = memo(RealtimeVoiceButton)
const MemoFullAccessConfirmBridge = memo(FullAccessConfirmBridge)
const MemoAgentProgressShortcutHost = memo(AgentProgressShortcutHost)
const MemoSessionDiffDialog = memo(SessionDiffDialog)
const MemoModelSelector = memo(ModelSelector)
// 菜单关闭时它只渲染一个 + 按钮;忽略闭态期间变化的回调/子节点,开菜单那一帧再拿最新 props。
const MemoAddMenuPopover = memo(
  AddMenuPopover,
  (prev, next) => prev.open === next.open && !prev.open,
)
// 上下文条在所有槽位均为空时渲染 null:两端皆空直接跳过,有任何 chip 时照常深比。
const MemoContextChipsRow = memo(ContextChipsRow, (prev, next) => {
  const prevEmpty =
    prev.references.length === 0 &&
    prev.tools.length === 0 &&
    !prev.quoted &&
    !prev.workspaceContext &&
    !prev.hasMentions &&
    prev.pastePreviews.length === 0 &&
    prev.queueItems.length === 0
  const nextEmpty =
    next.references.length === 0 &&
    next.tools.length === 0 &&
    !next.quoted &&
    !next.workspaceContext &&
    !next.hasMentions &&
    next.pastePreviews.length === 0 &&
    next.queueItems.length === 0
  return prevEmpty && nextEmpty
})

function MessageInputImpl(props: MessageInputProps) {
  const {
    addFileReference,
    addMenuMode,
    addMenuOpen,
    addTextReference,
    allReferences,
    annotateTarget,
    autoResolvedModel,
    awaitingApproval,
    canSend,
    chatRevisionRequest,
    chatStore,
    cleanedSideTasks,
    closeShortcuts,
    compactTop,
    compacting,
    contextSelector,
    conversationId,
    editQueueDrift,
    effectivePlaceholder,
    fileInputRef,
    fillInput,
    floatHeader,
    followUpQueueMode,
    forceToolbarText,
    handleApplyAnnotation,
    handleChange,
    handleCommandArgsSelect,
    handleCommandSelect,
    handleCompact,
    handleDragLeaveWithConversation,
    handleDragOverWithConversation,
    handleDropWithConversation,
    handleFileInputChange,
    handleInterruptAndRun,
    handleKeyDown,
    handlePasteWithReferencePreview,
    handlePolish,
    handleQueueRemove,
    handleRemoveLastAttachment,
    handleRemoveReference,
    handleReviseReference,
    handleSideTaskAction,
    handleTemplateSelect,
    handleUnifiedSelect,
    handleVoiceTranscript,
    hasMentions,
    infoMode,
    inputAreaRef,
    inputCoreRef,
    interruptAndSend,
    isConvDragOver,
    isDragOver,
    isHighRisk,
    isStreaming,
    linkPreview,
    mentionFiles,
    mentionOpen,
    mentionWiring,
    model,
    modelLabel,
    modelMenuOpen,
    onFloatDragStart,
    onModelChange,
    onStop,
    pastedRefPreviews,
    pendingMessages,
    polish,
    promptTemplates,
    quotedMessage,
    refsReady,
    workspaceContext,
    setWorkspaceContext,
    removeSelectedTool,
    reorderPendingMessage,
    reportAttachmentRejections,
    retryReference,
    reviewSelection,
    router,
    runtimeSupportsInterjection,
    samplingOpen,
    selectedToolItems,
    selectedToolsIds,
    sendLabel,
    setAddMenuMode,
    setAddMenuOpen,
    setAnnotateTargetId,
    setEditQueueDrift,
    setInfoMode,
    setMentionOpen,
    setModelMenuOpen,
    setPastedRefPreviews,
    setQuotedMessage,
    setReviewSelection,
    setSamplingOpen,
    setSkillInvokeError,
    setSkillInvokeResult,
    setSkillInvokeSkill,
    setSlashOpen,
    setUnifiedOpen,
    setValue,
    shortcutsOpen,
    sideQueue,
    sideTask,
    sideTaskConfirmOpen,
    skillInvokeError,
    skillInvokeResult,
    skillInvokeSkill,
    slashCommands,
    slashOpen,
    steer,
    stopLabel,
    submitAndDismissLinkPreview,
    t,
    tSuggest,
    tq,
    unifiedCapRejected,
    unifiedOpen,
    unifiedSuggestions,
    value,
    voiceCompanionId,
  } = useMessageInputController(props)
  // 语音胶囊读取本窗格草稿时按窗格门控,多窗格互不串稿
  const paneId = useOptionalPaneId()

  // 2026-12-23:主输入框「作业拍照批改」快捷提示词按钮。
  // 有已上传作业图 ⇒ 一键直接发送「帮我批改这份作业」；没图 ⇒ 一键打开选图，上传完成后自动发送。
  const tMarking = useTranslations('eduAi.marking')
  const tChat = useTranslations('chat')
  const markingPickPendingRef = useRef(false)
  const [markingAwaitingUpload, setMarkingAwaitingUpload] = useState(false)
  const markingImages = allReferences.filter((r) => r.type === 'image')
  const hasReadyMarkingImage = markingImages.some((r) => r.uploadState === 'ready')
  const hasUploadingMarkingImage = markingImages.some((r) => r.uploadState === 'uploading')
  const markingUploadFailed = markingImages.some(
    (r) => r.uploadState === 'error' || r.uploadState === 'terminal',
  )

  const buildMarkingQuickPrompt = useCallback(() => {
    const typed = value.trim()
    return typed ? `${typed}\n${AI_MARKING_QUICK_PROMPT}` : AI_MARKING_QUICK_PROMPT
  }, [value])

  useEffect(() => {
    // 用户取消系统选图时清掉待发意图，避免下一次手动上传图片被误自动发送。
    const onWindowFocus = () => {
      window.setTimeout(() => {
        markingPickPendingRef.current = false
      }, 600)
    }
    window.addEventListener('focus', onWindowFocus)
    return () => window.removeEventListener('focus', onWindowFocus)
  }, [])

  useEffect(() => {
    if (!markingAwaitingUpload) return
    if (isStreaming) return
    if (markingUploadFailed) {
      setMarkingAwaitingUpload(false)
      return
    }
    if (hasReadyMarkingImage && refsReady) {
      setMarkingAwaitingUpload(false)
      void submitAndDismissLinkPreview(buildMarkingQuickPrompt())
    }
  }, [
    markingAwaitingUpload,
    isStreaming,
    markingUploadFailed,
    hasReadyMarkingImage,
    refsReady,
    submitAndDismissLinkPreview,
    buildMarkingQuickPrompt,
  ])

  const quickMarkingBusy =
    markingAwaitingUpload || hasUploadingMarkingImage || (hasReadyMarkingImage && !refsReady)
  const quickMarkingDisabled = isStreaming || quickMarkingBusy
  const handleMarkingQuickAction = () => {
    if (quickMarkingDisabled) return
    if (hasReadyMarkingImage && refsReady) {
      void submitAndDismissLinkPreview(buildMarkingQuickPrompt())
      return
    }
    markingPickPendingRef.current = true
    fileInputRef.current?.click()
  }

  // 稳定 ModelSelector 的头部/底部扩展节点引用:否则每次敲键都生成新函数/新元素,
  // 上面 MemoModelSelector 的浅比较必被击穿,48KB 的模型菜单组件会跟着每个字符重跑。
  const modelSelectorHeader = useCallback(
    ({ refreshModels, refreshingModels }: ModelSelectorHeaderContext) => (
      <>
        <ReasoningEffortInputAxis
          model={model}
          disabled={isStreaming}
          // auto 是路由档:传宿主解析出的实际模型 ID 供卡面换可读名;
          // 还没有信号(或信号就是 'auto')时卡面写「自动」
          resolvedModel={model === 'auto' ? autoResolvedModel : undefined}
          modelName={
            model === 'auto' && (!autoResolvedModel || autoResolvedModel === 'auto')
              ? t('modelAuto')
              : undefined
          }
          // 2026-11-21:卡片头行那枚圆钮 = 刷新模型列表(原独立菜单行已移植到此)
          onRefreshModels={refreshModels}
          refreshingModels={refreshingModels}
        />
        {/* 2026-12-23:上下文档位与推理强度同住模型选择器顶部,共用会话级采样快照 */}
        <ContextLimitInputAxis
          model={model}
          resolvedModel={model === 'auto' ? autoResolvedModel : undefined}
          disabled={isStreaming}
        />
      </>
    ),
    [model, isStreaming, autoResolvedModel, t],
  )
  return (
    <div>
      <div
        className={cn('mx-auto px-4 pb-px', compactTop ? 'pt-0' : 'pt-3')}
        style={{ maxWidth: 'var(--chat-content-width, 48rem)' }}
      >
        {/* 高风险模式持久化视觉警告(2026-07-25 深化,深度对齐统一规范)
            - 提取到 HighRiskWarningBanner 子组件(2026-07-30),行为零变更
            - 内部消费 useAiPanelStore 计算 isHighRisk + useTranslations('chat')
            - 2026-11-20 去掉倒计时透传:完全访问不再 1 小时后自动撤回 */}
        <MemoHighRiskWarningBanner />
        {/* 任务进度常驻状态条:此刻最该被看到的动态信息(流式时自动展开明细,空闲时零占位) */}
        <MemoTaskStatusBar />
        {/* A 节单状态槽(2026-09-30 深度对齐二轮):断连/下行告警/MCP/润色保稿/diff 意见/
            额度 六源按优先级只展开一条,其余折叠 +N 徽章弹层;全 inactive 整体不渲染。
            高风险横幅与任务条是行动号召,保持槽外独立。 */}
        <MemoInputStatusSlot
          isStreaming={isStreaming}
          threadId={conversationId}
          polish={polish}
          onPolishRetry={handlePolish}
        />
        {/* 统一上下文容器(2026-09-30 深度对齐二轮):引用卡 / 已选工具卡 / 引用回复条 /
            提及 chips / 粘贴预览条 / 输入队列收进一个分组,间距由容器统一接管;
            全空时整体不渲染零占位。状态类通知不进容器(走下方状态区)。 */}
        <MemoContextChipsRow
          references={allReferences}
          onRemoveReference={handleRemoveReference}
          onRetryReference={retryReference}
          onAnnotateReference={setAnnotateTargetId}
          onReviseReference={handleReviseReference}
          tools={selectedToolItems}
          onRemoveTool={removeSelectedTool}
          quoted={quotedMessage}
          onClearQuoted={() => setQuotedMessage(null)}
          workspaceContext={workspaceContext}
          onClearWorkspaceContext={() => setWorkspaceContext(null)}
          hasMentions={hasMentions}
          onRemoveMention={mentionWiring.removeSelection}
          pastePreviews={pastedRefPreviews}
          onDismissPastePreviews={() => setPastedRefPreviews([])}
          // D185:模拟预览编辑器一键发送,走 composer 既有 submit(overrideValue) 通道
          onSendPastePreview={(text) => void submitAndDismissLinkPreview(text)}
          queueItems={pendingMessages}
          onQueueRemove={handleQueueRemove}
          onQueueReorder={reorderPendingMessage}
        />
        {/* D124:图片位图标注编辑器(全局单实例,open 由 annotateTarget 决定;
            标注结果经 handleApplyAnnotation 摘旧附件 + commitFileReference 回填) */}
        {annotateTarget !== null ? (
          <ImageAnnotator
            open
            imageUrl={annotateTarget.thumbnail ?? null}
            onClose={() => setAnnotateTargetId(null)}
            onApply={handleApplyAnnotation}
          />
        ) : null}
        {/* 对话侧「AI 修订」对话框:附件卡点魔棒 → 带输入区正文自动出一版修订稿,
            双栏 diff / 逐处接受驳回 / 导出都复用文档中心那一份 AiRevisionPanel */}
        {chatRevisionRequest ? (
          <ChatRevisionDialog
            request={chatRevisionRequest}
            onClose={() => useChatDocRevisionStore.getState().close()}
          />
        ) : null}
        {/* D166 链接预览卡(2026-10-02 接线):粘贴 URL 的可达性三态提示 —— 竞品
            previewLoading / previewUnavailable 之外补"未判定"态(需登录/超时/内网,
            未判定 ≠ 读不到)。未探测/已关闭时零占位;发送或点 × 关闭。 */}
        {linkPreview.preview ? (
          <LinkPreviewCard preview={linkPreview.preview} onDismiss={linkPreview.reset} />
        ) : null}
        {/* D38(G-42)接管 D28 侧问队列渲染:五动词交互条(重排/撤回/编辑/打断并执行/模式切换)。
            许可判定复用 D69 queueInteractionPerms(与 InputNoticeBanner 同一函数,不另立第二套);
            runtimeSupportsInterjection 读 Runtime 能力声明(流帧 / 会话元数据 → store →
            resolveInterjectionSupport):**字段缺失即回落 false**,与声明落地前写死 false 同形,
            故生产者一到位即自动生效,端内不自建能力判定(判定只有 shared 那一套)。
            D162:blockCtx 只喂本面**真实已知**的条件(Runtime 不支持插话 / 流式中 Turn 在跑 /
            队列非空即有等待请求);控制命令 / 来源匹配现无生产者,恒 false,
            待各自回传链路落地后接线 —— 不臆造状态。
            G-171a:perms 新增三条件里本面有真实来源的两条已喂 —— awaitingApproval =
            useToolApprovalPending()(高危工具审批等待决策,与 turn-status-line 同一事实源);
            queueChanged = 交互条实测的编辑窗口正文漂移(editQueueDrift 上抛)。
            isControlCommand 全仓现读无生产者 ⇒ 不喂(缺省 false)。 */}
        <QueueInteractionBar
          items={(sideQueue ?? []).map((sq) => ({ id: sq.id, text: sq.text }))}
          perms={queueInteractionPerms({
            runtimeSupportsInterjection,
            streaming: isStreaming,
            hasQueuedMessages: (sideQueue?.length ?? 0) > 0,
            awaitingApproval,
            queueChanged: editQueueDrift,
          })}
          onEditDriftChange={setEditQueueDrift}
          blockCtx={{
            runtimeSupportsInterjection,
            hasRunningTurn: isStreaming,
            hasWaitingRequests: isStreaming && (sideQueue?.length ?? 0) > 0,
            isControlCommand: false,
            queueChanged: false,
            sourceMatches: false,
          }}
          mode={followUpQueueMode}
          runtimeSupportsInterjection={runtimeSupportsInterjection}
          streaming={isStreaming}
          onReorder={(from, to) => {
            if (conversationId) chatStore.getState().requeue(conversationId, from, to)
          }}
          onUndo={(id) => {
            if (!conversationId) return
            const item = (chatStore.getState().sideQueueByConversation[conversationId] ?? []).find(
              (q) => q.id === id,
            )
            // G-171b:被撤回的队列项 = 未发送 ⇒ deferred 终态(D162 两分:deferred≠failed)
            chatStore.getState().recordQueueSendOutcome(conversationId, id, 'deferred')
            chatStore.getState().removeQueued(conversationId, id)
            // 撤回不丢输入:正文回填当前输入框(与待发队列取消同一函数)。
            if (!item) return
            setValue((prev) => refillDraftAfterWithdraw(prev, item.text))
            requestAnimationFrame(() => inputCoreRef.current?.resize())
          }}
          onEdit={(id, text) => {
            if (conversationId) chatStore.getState().editQueued(conversationId, id, text)
          }}
          onModeChange={(mode: FollowUpMode) => chatStore.getState().setFollowUpQueueMode(mode)}
          onInterruptAndRun={handleInterruptAndRun}
        />
        {/* D75 侧任务生命周期卡(G-102,2026-11-01 装最小真实腿):挂在本会话侧问队列
            真正渲染的位置(与 QueueInteractionBar 同一个输入区插槽)。卡片不取数,
            task 由桶里最近一枚条目投影、cleaned 由 cleanup 动作回灌、四档动作如上。 */}
        {sideTask || cleanedSideTasks.length > 0 ? (
          <SideTaskLifecycleCard
            task={sideTask}
            cleaned={cleanedSideTasks}
            confirmOpen={sideTaskConfirmOpen}
            onAction={handleSideTaskAction}
            data-testid="side-task-lifecycle"
          />
        ) : null}
        {/* 待确认指令提示:只在草稿可能重复那条指令时才占位,平时零占高(见组件内 matchPendingDraft) */}
        <PendingCommandHint
          conversationId={conversationId ?? null}
          revision={isStreaming}
          draft={value}
        />
        {/* D01(2026-10-25 立)对话内 Agent 选择器:输入卡上方的「已切换 XX 专家」交代条。
            形态复用 steer-notice-bar 同族的 FoldableSection;未选专家时自渲染为 null。 */}
        <MemoAgentNoticeBar />
        {/* 2026-11-26:浏览器检查点在对话输入区提示,补 TRAE 文章「在对话里提示确认」。 */}
        <MemoBrowserCheckpointNotice />
        {/* D06(2026-10-27 装车)审查对象选择条:票面三类目标(未提交 diff / 指定分支 /
            指定 commit)+ 文件/片段两档补充。与 InputNoticeBanner 同区(输入框上方),
            只在 review 模式渲染;摘掉这一行 ⇒ `review-target-wiring.test.tsx` 的挂载判据红。 */}
        <ReviewTargetSelector
          visible={reviewSelection !== null || value.trimStart().startsWith('/review')}
          selection={reviewSelection}
          onChange={setReviewSelection}
          data-testid="review-target-selector"
        />{' '}
        {/* 2026-12-23:快捷提示词发送按钮 —— 作业图已上传时一键直发，不再让用户手输；
            未上传时点按钮先选作业图，上传完成自动带提示词发送（Web/RN 共用同一句提示词）。 */}
        {!isStreaming ? (
          <div
            className="mb-1.5 flex flex-wrap items-center gap-2"
            data-testid="chat-quick-prompts"
          >
            <button
              type="button"
              data-testid="ai-marking-quick-prompt"
              disabled={quickMarkingDisabled}
              onClick={handleMarkingQuickAction}
              title={tMarking('chatQuickPromptHint')}
              aria-label={`${tMarking('chatQuickPrompt')} · ${tMarking('chatQuickPromptHint')}`}
              className={cn(
                'inline-flex h-auto items-center gap-1.5 rounded-md bg-background px-3 py-1.5 text-label font-medium text-foreground/80 transition-all',
                SHARED_QUICK_ACTION_BORDER_CLASS,
                quickMarkingDisabled
                  ? 'cursor-not-allowed opacity-50'
                  : 'hover:-translate-y-px hover:bg-accent hover:text-foreground',
                'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
              )}
            >
              {quickMarkingBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" aria-hidden />
              ) : (
                <PenLine className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
              )}
              <span>{tMarking('chatQuickPrompt')}</span>
            </button>
          </div>
        ) : null}
        <div ref={inputAreaRef} className="relative">
          {mentionOpen ? (
            <FileMentionPopover
              files={mentionFiles}
              open
              anchorRef={inputAreaRef}
              onSelect={mentionWiring.applyAtSelection}
              onClose={() => setMentionOpen(false)}
            />
          ) : null}
          {/* W20 九类 # 上下文选择器浮层(2026-09-14 立,对齐统一规范):键盘导航在 textarea 层 */}
          {contextSelector.open ? (
            <ContextSelectorPopover
              open
              query={contextSelector.query}
              filtered={contextSelector.filtered}
              activeIndex={contextSelector.activeIndex}
              anchorRef={inputAreaRef}
              onHover={contextSelector.setActiveIndex}
              onSelect={contextSelector.select}
            />
          ) : null}
          {/* D68 统一多源建议面板:六源(任务/技能/插件/连接器/Agent/文件)聚合为单一建议面。
              上方 @ / # / 斜杠 三个旧浮层挂载一律保留(硬验收「旧三浮层入口不回归」)。 */}
          {unifiedOpen ? (
            <UnifiedSuggestionPanel
              open
              anchorRef={inputAreaRef}
              onClose={() => setUnifiedOpen(false)}
              states={unifiedSuggestions.states}
              onSelect={handleUnifiedSelect}
              onRetry={unifiedSuggestions.retry}
              capRejected={unifiedCapRejected}
            />
          ) : null}
          {/* 极简风格输入容器:textarea 主区 + 底部工具栏。拖拽文件时高亮边框。
              2026-11-23 用户定档(三端统一):静息不画描边,只留填充底;聚焦才出现一圈
              1px 墨档(亮纯黑 / 暗纯白)。描边色由 .ai-input-shell* 语义类在 globals.css
              里给(见该处注释),此处只留结构类。*/}
          <div
            onDragOver={handleDragOverWithConversation}
            onDragLeave={handleDragLeaveWithConversation}
            onDrop={handleDropWithConversation}
            data-no-hover-lift="true"
            className={cn(
              // 聚焦反馈由 .ai-input-shell--idle:focus-within 给一圈墨档边框;
              // 这里不再挂 ring/shadow 工具类,避免和内层 textarea 叠成第二层。
              'ai-input-shell flex flex-col rounded-xl border border-line-container bg-card transition-[border-color,box-shadow] duration-200',
              // 互斥的边框逻辑:拖拽(文件或会话) > 高风险 > 默认。
              // 拖拽分支的 ring-2 有专属视觉,聚焦不覆盖它;高风险分支只留脉冲,
              // 不叠琥珀 glow(2026-10-20 用户定档:全项目禁止橙色描边,
              // 风险信号由 animate-pulse-soft 独占承担)。
              isDragOver || isConvDragOver
                ? 'ai-input-shell--dragging ring-2 ring-line-focus'
                : isHighRisk
                  ? 'ai-input-shell--high-risk animate-pulse-soft'
                  : 'ai-input-shell--idle',
            )}
          >
            {/* 拖拽提示遮罩:仅在 isDragOver 时显示 */}
            {(isDragOver || isConvDragOver) && (
              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-primary/10">
                <p className="text-body font-medium text-primary">{t('dropAttachmentHint')}</p>
              </div>
            )}
            {/* 浮窗折叠态顶栏(2026-09-30 底栏单行化)
                这里只放窗口按钮组;拖拽手柄属于**浮窗容器**(ai-side-panel 的 aside 顶部),
                不放输入卡片内部 —— 它不是输入框的一部分,层级不能混。
                原顶部控件栏(任务进度/权限/历史/添加)已全部降位到底部工具栏。 */}
            {floatHeader && (
              <div
                onPointerDown={onFloatDragStart}
                className={INPUT_ATTACHMENT_BAR_CLASS}
                data-toolbar-float-merged="v3"
              >
                <div className="ml-auto flex cursor-move items-center gap-1">{floatHeader}</div>
              </div>
            )}
            {/* 共享层 WebInputCore(textarea + 字符计数 + 清除 + 发送/停止),契约对齐 packages/types MessageInputProps */}
            <InputShellProvider>
              <WebInputCore
                ref={inputCoreRef}
                text={value}
                placeholder={effectivePlaceholder}
                isStreaming={isStreaming}
                onTextChange={setValue}
                onSend={submitAndDismissLinkPreview}
                onStop={onStop}
                onClear={() => setValue('')}
                t={t}
                sendLabel={sendLabel}
                stopLabel={stopLabel}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                onRemoveLastAttachment={handleRemoveLastAttachment}
                onPaste={handlePasteWithReferencePreview}
              />
            </InputShellProvider>
            {/* 语音常驻宿主(2026-11-04):引擎 / Ctrl+Alt+V·B·H 监听 / 播报字幕条不能住在
                「+ → 更多工具」抽屉里 —— 菜单条件挂载,关了菜单录音即断、字幕即失、快捷键即哑。 */}
            <VoiceCompanion
              voiceId={voiceCompanionId}
              onTranscript={handleVoiceTranscript}
              disabled={isStreaming}
            />
            {/* 底部工具栏(2026-09-30 底栏单行化,深度对齐统一规范):
                单行两簇 —— 左簇"任务进度 + 添加",右簇"权限 + 模式 + 上下文 + 模型 + 语音 + 发送"。
                相比旧版(顶部栏 5 控件 + 权限标题行 + 底栏 9 控件,三处堆叠):
                - 顶部栏控件全部降位:任务进度→底栏左簇;权限→底栏右簇 icon-only;
                  历史→权限弹层内嵌;权限标题行/徽章行整行删除
                - 多源建议 / 一键润色 → "添加"菜单收纳(extraMenuItems);
                - 推理强度轴(D130)+ 采样参数 → 模型弹层 footer(footer prop)。
                容器降级阶梯见 globals.css .ai-input-toolbar(原生 CSS container query)。 */}
            <div
              className={cn(
                'ai-input-toolbar flex min-w-0 flex-wrap items-center gap-1 overflow-visible px-2 pb-2 pt-1',
                forceToolbarText && 'ai-input-toolbar--force-text',
              )}
              data-testid="ai-input-toolbar"
            >
              {/* ── 左簇:「实时状态」芯片(仅活跃时) + 「添加 +」───────────
                  2026-11-04 信息架构重构:权限、模式、Agent、上下文环、语音、语音笔记
                  移入「+ → 更多工具」抽屉;底栏锚点 = 状态芯片(条件渲染) / + / 模型 /
                  发送·停止 —— 空闲态仍是极简三锚点(对齐 Claude/ChatGPT composer)。
                  第四轮(用户规则):任务进度的实时状态不该降级到 2 击 —— 流式期间芯片
                  常驻显示当前任务与步数,点它开合右侧 Pane;与抽屉里的同一控件是同一
                  store 的两个入口(testid 不同名:status / trigger)。 */}
              <div className="ai-input-toolbar-left flex min-w-0 items-center gap-1">
                <AgentProgressTrigger variant="status" />
                {/* 引用当前页面：把用户正在看的业务页面标题、路径、筛选与可见文字一并交给 AI，
                    避免每个问题都要手工复述「我在哪一页、看到了什么」。 */}
                <button
                  type="button"
                  data-testid="workspace-context-attach"
                  disabled={isStreaming}
                  aria-label={
                    workspaceContext
                      ? tChat('workspaceContextUpdate')
                      : tChat('workspaceContextQuote')
                  }
                  title={
                    workspaceContext
                      ? tChat('workspaceContextUpdate')
                      : tChat('workspaceContextQuote')
                  }
                  onClick={() => {
                    if (isStreaming) return
                    const context = captureWorkspaceContext()
                    if (context) setWorkspaceContext(context)
                  }}
                  className={cn(
                    ICON_BUTTON_ACTION_BASE_CLASS,
                    isStreaming && ICON_BUTTON_ACTION_DISABLED_CLASS,
                    workspaceContext && 'bg-muted text-primary',
                  )}
                >
                  <Monitor className="h-4 w-4" aria-hidden />
                </button>
                {/* "添加"下拉菜单(2026-07-25 终极整合,2026-07-30 提取到 AddMenuPopover 子组件)
                  行为零变更:关闭时重置 menu 态 / disabled 状态 / 所有回调透传 */}
                <MemoAddMenuPopover
                  open={addMenuOpen}
                  onOpenChange={setAddMenuOpen}
                  mode={addMenuMode}
                  onModeChange={setAddMenuMode}
                  isStreaming={isStreaming}
                  inputValue={value}
                  promptTemplates={promptTemplates}
                  onTemplateSelect={(content) => {
                    handleTemplateSelect(content)
                    setAddMenuOpen(false)
                    setAddMenuMode('menu')
                  }}
                  onSkillSelect={(template) => {
                    fillInput(template)
                    setAddMenuOpen(false)
                    setAddMenuMode('menu')
                  }}
                  onSkillClose={() => {
                    setAddMenuOpen(false)
                    setAddMenuMode('menu')
                  }}
                  onSkillSendToChat={(content) => {
                    chatStore.setState({ draftInput: content })
                    setAddMenuOpen(false)
                    setAddMenuMode('menu')
                  }}
                  onAddFile={() => {
                    setAddMenuOpen(false)
                    setAddMenuMode('menu')
                    fileInputRef.current?.click()
                  }}
                  onVoiceRecordComplete={(blob) => {
                    // 语音录制完成(2026-09-14 接线 VoiceRecord):Blob 转 File 走统一附件引用链路,
                    // 上传/入列/移除全部复用既有附件 chip 体系,误录可在引用区删除
                    // G-863(2026-10-13):拒绝接同一汇总出口 —— 原实现忽略 addFileReference
                    // 返回值,容量满时静默失败还 toast"已添加";现被拒走三档聚合提示,成功才报。
                    // 为何 webm 恒过扩展名白名单:webm 是 UPLOADABLE_EXTENSIONS 的正式成员
                    // (服务端 EXT_MIME_MAP 亦放行),语音是自家 MediaRecorder 产出、非用户挑文件,
                    // 故 accept 档对它恒放行是设计如此;数量/容量档仍在 addFileReference 内同一判据生效,
                    // 满额时由其返回 max_files,走下方汇总出口。
                    const file = new File([blob], `voice-${Date.now()}.webm`, {
                      type: 'audio/webm',
                    })
                    const rejections = addFileReference(file)
                    if (rejections.length > 0) {
                      reportAttachmentRejections(rejections)
                      return
                    }
                    toast(t('voiceRecord.added'))
                  }}
                  onAddTextReference={() => {
                    const text = value.trim()
                    if (!text) return
                    setAddMenuOpen(false)
                    setAddMenuMode('menu')
                    addTextReference(text)
                    setValue('')
                    requestAnimationFrame(() => inputCoreRef.current?.resize())
                  }}
                  onOpenPluginMarket={() => {
                    setAddMenuOpen(false)
                    setAddMenuMode('menu')
                    // 插件/MCP 入口:跳转到 /plugins 页面
                    // 2026-08-02 修复: Bug 3 — 改用 router.push 避免整页刷新丢失输入/状态
                    router.push('/plugins')
                  }}
                  onToggleConnectors={() => {
                    setAddMenuOpen(false)
                    setAddMenuMode('menu')
                    // 连接器能力(2026-11-25,同日扩写):toggle 虚拟 pluginId,mergeAgentTools
                    // 会映射成 2 只读 + 2 写共四枚工具;写工具执行前弹审批。
                    // 授权管理仍在 /connectors 页(顶栏生态市场入口),不在此处跳转。
                    const store = chatStore.getState()
                    if (store.selectedTools.includes(CONNECTORS_TOOL_ID)) {
                      store.removeSelectedTool(CONNECTORS_TOOL_ID)
                    } else {
                      store.addSelectedTool(CONNECTORS_TOOL_ID)
                    }
                  }}
                  connectorsMounted={selectedToolsIds.includes(CONNECTORS_TOOL_ID)}
                  onOpenDeepResearch={() => {
                    setAddMenuOpen(false)
                    setAddMenuMode('menu')
                    // 深度研究入口(2026-09-07 工作线 B):跳转 /deep-research 页面
                    router.push('/deep-research')
                  }}
                  onCompactContext={handleCompact}
                  compacting={compacting}
                  compactDisabled={!conversationId}
                  extraMenuItems={
                    <>
                      {/* D68 统一多源建议面板入口(2026-09-30 底栏单行化收纳):单一聚合建议面。
                        不新增全局快捷键,复用面板内 ↑↓/Enter/ESC 键位。 */}
                      <button
                        type="button"
                        role="menuitem"
                        aria-label={tSuggest('title')}
                        aria-haspopup="dialog"
                        data-testid="unified-suggestion-entry"
                        disabled={isStreaming}
                        onClick={() => {
                          setAddMenuOpen(false)
                          setAddMenuMode('menu')
                          setUnifiedOpen(true)
                        }}
                        className={MENU_ITEM_CLASS}
                      >
                        <ListFilter className={MENU_ITEM_ICON_CLASS} />
                        <span className="min-w-0 flex-1 truncate">{tSuggest('title')}</span>
                      </button>
                      {/* D82 一键润色入口(2026-09-30 底栏单行化收纳):对当前草稿**就地改写**
                        (空草稿禁用),失败保稿见输入卡上方提示条 */}
                      <PromptPolishEntry
                        state={polish.draft === value ? polish : { ...polish, draft: value }}
                        disabled={isStreaming}
                        variant="menu-item"
                        onPolish={() => {
                          handlePolish()
                          setAddMenuOpen(false)
                          setAddMenuMode('menu')
                        }}
                      />
                    </>
                  }
                  /* 2026-11-04 第二轮收敛:权限 / 模式等高频设置有入口提到 + 菜单第一层
                     (composer-quick-settings),点 + 后再点一次即打开各自面板(2 击)。
                     2026-12-23 产品口径收口:快速设置里不再放内部 persona「智能体」切换 ——
                     普通用户不需要也不应该手动选内部专家角色;真实智能体/总管团队/部门
                     协作走各自组织入口。管理员调试入口收进「更多工具」抽屉(3 击)。
                     第四轮修订:流式「中途引导 / 打断并发送」已回到底栏 send cluster
                     (与 Stop 并列三枚,1 击可达),菜单第一层只留设置行;
                     低频项(任务进度 / 上下文环 / 语音转文字 / 语音笔记)仍在
                     「更多工具」抽屉。 */
                  primaryMenuItems={
                    <div className="flex w-full min-w-0 flex-col gap-1">
                      {/* 第四轮(2026-11-04):流式动作已回到底栏 send cluster ——
                          原「+ 菜单第一层 2 击」的副本整体移除。同一 testid 若在菜单与
                          底栏各挂一处,Playwright strict mode 会因多元素解析直接报错;
                          产品上也不允许同一动作出现两个入口却分属两种击数。 */}
                      {/* 第三轮(2026-11-04):控件统一为纵向设置行,不再并排成
                          「迷你工具栏」(图标块 / 灰胶囊 / 描边胶囊三种形态混排) */}
                      <div className="flex flex-col gap-0.5" data-testid="composer-quick-controls">
                        <PermissionModePopover
                          disabled={isStreaming}
                          onExplainMode={(mode) => setInfoMode(mode)}
                          variant="row"
                        />
                        {/* 2026-12-22 李总拍板:「回答风格」从模型弹层底部图标钮挪到 + 菜单,
                            带图标 + 名称 + 当前风格,和权限设置行同形态。
                            原采样参数四个数值旋钮只对管理员/开发者展示,收进面板底部折叠区。 */}
                        <AnswerStyleRow
                          disabled={isStreaming}
                          onOpen={() => {
                            setAddMenuOpen(false)
                            setAddMenuMode('menu')
                            setSamplingOpen(true)
                          }}
                        />
                        <ToolsPanelToggle disabled={isStreaming} />
                        <TaskCenterToggle disabled={isStreaming} />
                      </div>
                    </div>
                  }
                  toolsMenuItems={
                    <div
                      className="flex flex-col gap-0.5 px-1 pb-1"
                      data-testid="composer-tools-drawer"
                    >
                      {/* 第三轮(2026-11-04):去掉「2×2 网格」——那是把 103px 按钮、
                          裸圆环、32px 图标、96px 文字按钮硬塞进格子,导致半格悬空与
                          尺寸参差。改为四行统一设置行,逐项带标签与当前值。 */}
                      <AgentProgressTrigger leftIcon={ListTodo} variant="row" />
                      <ContextUsageRing model={model} isStreaming={isStreaming} variant="row" />
                      <VoiceToolbar
                        voiceId={voiceCompanionId}
                        disabled={isStreaming}
                        variant="row"
                      />
                      <VoiceNote conversationId={conversationId} variant="row" />
                      {/* 内部专家角色只留给管理员/开发者调试:AgentPicker 组件自身有管理员
                          闸门,普通用户在这里也渲染为空,不会多占一行或发 personas 请求。 */}
                      <AgentPicker variant="row" />
                      {/* 2026-11-04 第四轮:Steer / 打断并发送 已回到底栏 send cluster
                          (与 Stop 并列三枚 32px 方按钮,1 击可达)。抽屉只留低频项
                          (任务进度 / 上下文环 / 语音转文字 / 语音笔记 / 管理员调试角色)。 */}
                    </div>
                  }
                />
              </div>
              {/* 斜杠 / @ / 截图 三个独立按钮已移除(2026-09-18 用户规则:"这里这么多按钮都重合了"):
                  改用全局快捷键呼出(见 use-global-shortcuts.ts DEFAULT_SHORTCUTS):
                    · Ctrl+Shift+/  → global-shortcut:open-slash  → 打开 SlashCommandPalette
                    · Ctrl+Shift+U  → global-shortcut:mention-file → 插入 @ 并弹出 FileMentionPopover
                    · Ctrl+Shift+M  → global-shortcut:screenshot  → 触发 fileInputRef + 提示 Ctrl+V
                  SlashCommandPalette 仍挂载但换用隐藏 anchor:面板 PortalPanel 需要 anchor 定位,
                  这里挂一个 0 尺寸的绝对定位 span 锚定在工具栏左上角,视觉不占位。 */}
              {slashOpen ? (
                <SlashCommandPalette
                  commands={slashCommands}
                  onSelect={handleCommandSelect}
                  onSelectArgs={handleCommandArgsSelect}
                  open
                  onOpenChange={setSlashOpen}
                >
                  <span
                    aria-hidden="true"
                    tabIndex={-1}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: 0,
                      height: 0,
                      opacity: 0,
                      pointerEvents: 'none',
                    }}
                  />
                </SlashCommandPalette>
              ) : null}
              <input
                ref={fileInputRef}
                type="file"
                // G-833:accept 不再写死串 —— 由 use-message-references 的 UPLOADABLE_EXTENSIONS
                // 唯一白名单派生(CHAT_ATTACHMENT_ACCEPT),两处漂移即消除;拖拽/粘贴路径的
                // 同口径校验(浏览器 accept 可被拖拽绕过)已由 screenAttachmentFiles 三档判据兜住
                accept={CHAT_ATTACHMENT_ACCEPT}
                multiple
                onChange={(e) => {
                  const hadFiles = (e.target.files?.length ?? 0) > 0
                  handleFileInputChange(e)
                  if (hadFiles && markingPickPendingRef.current) {
                    markingPickPendingRef.current = false
                    setMarkingAwaitingUpload(true)
                  }
                }}
                className="hidden"
                aria-hidden="true"
                tabIndex={-1}
              />
              {/* ── 右簇:模型 + 流式三动作/发送 ───────────────────────────── */}
              {/* 2026-11-04 信息架构重构:右簇由 6 枚控件收敛为「模型选择 + 发送·停止」。
                  权限 / 模式 / Agent / 上下文环 / 语音 / 语音笔记移入 + 菜单的
                  「更多工具」抽屉(toolsMenuItems)。
                  第四轮:流式期间的中途引导 / 打断并发送 回到底栏 send cluster,
                  与 Stop 并列(时间敏感动作必须 1 击可达);空闲仍只有发送一枚。 */}
              <div className="ai-input-toolbar-right flex min-w-0 flex-1 flex-wrap items-center justify-end gap-1">
                <div className="ai-input-toolbar-actions flex min-w-0 flex-wrap items-center justify-end gap-1">
                  {/* 实时语音对话(2026-12-03):一击直达,与「+ 菜单」的抽屉生命周期解耦。
                      原路要 4 击且藏在条件挂载的抽屉里,说到一半鼠标移开就断线。 */}
                  <MemoRealtimeVoiceButton disabled={isStreaming} paneId={paneId} />
                  {/* 模型选择器 + 顶部推理强度卡片(2026-11-20 用户定档):D130 第三轴由弹层
                    **底栏**上移到弹层**顶部**,样式为"模型名 + 当前档位 + 紫色滑轨"一枚卡片。
                    D130 守门判据要求 <ReasoningEffortInputAxis model={model} 挂载行留在本文件,
                    header 节点即该挂载点 —— 摘掉它档位就永远进不了请求(测试①③) */}
                  {props.modelSlot ?? (
                    <MemoModelSelector
                      value={model}
                      onChange={onModelChange}
                      label={modelLabel}
                      autoResolvedModel={autoResolvedModel}
                      menuOpen={modelMenuOpen}
                      onMenuOpenChange={setModelMenuOpen}
                      header={modelSelectorHeader}
                    />
                  )}
                  {samplingOpen ? (
                    <SamplingParamsPanel open onOpenChange={setSamplingOpen} />
                  ) : null}
                  {/* 语音转文字 / 语音笔记 / 任务进度 / 权限 / 模式 / Agent / 上下文环
                      已于 2026-11-04 移入「+ → 更多工具」抽屉(toolsMenuItems)。
                      底栏常驻锚点 = 状态芯片(仅活跃时) / + / 模型 / 发送·停止三动作。 */}
                </div>
                {/* 主操作独立成组且 shrink-0:发送/停止在任何宽度下都不参与收缩,永远可见可点 */}
                <div className="ai-input-toolbar-send flex shrink-0 items-center gap-1">
                  {/* 发送/停止(2026-09-30 修订,用户规则:项目禁止圆形发送按钮,改方形 rounded-md;
                    空输入禁用(灰),有内容 bg-cta 主色 + ArrowUp;
                    流式中切三枚同规格方形:Steer(琥珀,中途引导)/ 打断并发送(紫罗兰)/
                    Stop(天蓝)。2026-10-08 用户指令:收编 token 体系 —— 尺寸同源
                    ICON_BUTTON_ACTION_BASE_CLASS(= ICON_BUTTON_SIZE,32×32 唯一尺寸,
                    与全项目图标按钮对齐),禁用态同源 ICON_BUTTON_ACTION_DISABLED_CLASS) */}
                  {isStreaming ? (
                    <>
                      {/* 2026-11-04 第四轮:流式三动作全部常驻 send cluster ——
                          Steer(琥珀,中途引导)/ 打断并发送(紫罗兰,先入队再停流)/
                          Stop(天蓝)。空输入时前两枚走同源禁用态(灰),Stop 恒可点。 */}
                      <Tooltip content={t('steer')}>
                        <span className="inline-flex">
                          <button
                            type="button"
                            onClick={() => void steer()}
                            disabled={!value.trim()}
                            className={cn(
                              ICON_BUTTON_ACTION_BASE_CLASS,
                              value.trim()
                                ? 'bg-amber-500 text-white hover:bg-amber-600'
                                : ICON_BUTTON_ACTION_DISABLED_CLASS,
                            )}
                            aria-label={t('steer')}
                            data-stream-slot={MASTER_COMPOSER_STREAM_SLOTS[0]}
                            data-testid="steer-button"
                          >
                            <Zap className="h-4 w-4" />
                          </button>
                        </span>
                      </Tooltip>
                      <Tooltip content={tq('interruptAndRun')}>
                        <span className="inline-flex">
                          <button
                            type="button"
                            onClick={() => void interruptAndSend()}
                            disabled={!value.trim()}
                            className={cn(
                              ICON_BUTTON_ACTION_BASE_CLASS,
                              value.trim()
                                ? 'bg-violet-500 text-white hover:bg-violet-600'
                                : ICON_BUTTON_ACTION_DISABLED_CLASS,
                            )}
                            aria-label={tq('interruptAndRun')}
                            data-stream-slot={MASTER_COMPOSER_STREAM_SLOTS[1]}
                            data-testid="interrupt-and-send-button"
                          >
                            <ArrowUp className="h-4 w-4" />
                          </button>
                        </span>
                      </Tooltip>
                      <Tooltip content={stopLabel ?? t('stop')}>
                        <button
                          type="button"
                          onClick={onStop}
                          className={cn(
                            ICON_BUTTON_ACTION_BASE_CLASS,
                            // relative:让「任务进行中」激光光带贴住本按钮四边;流式结束本键消失,光带随之卸载
                            'relative bg-sky-500 text-white hover:bg-sky-600',
                          )}
                          aria-label={stopLabel ?? t('stop')}
                          data-stream-slot={MASTER_COMPOSER_STREAM_SLOTS[2]}
                          data-testid="stop-button"
                        >
                          <Square className="h-4 w-4" fill="currentColor" />
                          <LaserHaloRing active />
                        </button>
                      </Tooltip>
                    </>
                  ) : (
                    <Tooltip content={sendLabel ?? t('send')}>
                      <span className="inline-flex">
                        <button
                          type="button"
                          // 包一层避免把 MouseEvent 传成 submit 的 overrideValue(TS2322)
                          onClick={() => void submitAndDismissLinkPreview()}
                          disabled={!canSend}
                          className={cn(
                            ICON_BUTTON_ACTION_BASE_CLASS,
                            canSend
                              ? 'bg-cta text-cta-foreground hover:bg-cta/90'
                              : ICON_BUTTON_ACTION_DISABLED_CLASS,
                          )}
                          aria-label={sendLabel ?? t('send')}
                          data-testid="send-button"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                      </span>
                    </Tooltip>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
        {/* AI 免责提示行放输入卡片外(2026-09-30 用户指定:对齐 ChatGPT "can make mistakes" 在框外,
            不进圆角描边卡内;字号 text-size-badge + muted;上下间距对称各 1px:上方 mt-px(卡→字),
            下方由 wrapper pb-px 承担(字→底),2026-09-30 用户指定 6px→1px) */}
        <p className="mt-px text-center text-size-badge text-muted-foreground">
          {t('aiDisclaimer')}
        </p>
        {/* 2026-07-28 用户规则调整:删除外层 hint 行,字符数固定在输入框第三行末尾(不随内容滚动),
            整体更紧凑、外层不再留空条;Enter 发送 · Shift+Enter 换行 用 textarea placeholder 承担(已有)。 */}
      </div>
      {/* 首次启用高风险模式确认弹窗(2026-07-25 深化,深度对齐统一规范)
          - 由 ai-panel store.pendingFullAccess 控制 open 状态
          - popover / Shift+Tab / /permission full 三处切到 bypass-permissions 时共用
          - 用户勾选"我了解"后才能点"继续启用"(内部 markFullAccessSuppressed/Acknowledged)
          - 确认后调 cyclePermissionMode(再次切到 bypass,此时 isFullAccessConfirmSuppressed=true,直走切换) */}
      <MemoFullAccessConfirmBridge />
      {/* Ctrl+Shift+J 任务进度面板的全局监听宿主(2026-11-04 第四轮):
          必须常驻且全应用只挂这一处;两处同时挂载会把一次按键 toggle 成两次。 */}
      <MemoAgentProgressShortcutHost />
      {/* D117:/diff 会话改动总览弹窗(全局单实例) */}
      <MemoSessionDiffDialog />
      {/* 权限模式快捷键帮助面板(2026-07-25 深化,深度对齐统一规范):
          - ? 键(Shift+/)全局唤起/关闭,由本组件内 useEffect 监听
          - 排除 textarea/input/contenteditable 内,用户打字不误触
          - 3 分组:模式切换 / 高风险护栏 / 撤销与审计 */}
      {shortcutsOpen ? <PermissionShortcutsModal open onClose={closeShortcuts} /> : null}
      {/* 权限模式详细说明 modal(2026-07-25 深化,可解释性增强):
          - 只在高风险模式(bypass-permissions)显示 ⓘ 按钮时唤起
          - 4 条该模式详细行为 bullet,底部"知道了"关闭 */}
      {infoMode ? (
        <PermissionModeInfoModal mode={infoMode} onClose={() => setInfoMode(null)} />
      ) : null}
      {/* 斜杠命令选中技能时触发的内联调用对话框(2026-08-08 立) */}
      {skillInvokeSkill && !skillInvokeResult && (
        <div className="mx-auto mt-2 px-4" style={{ maxWidth: 'var(--chat-content-width, 48rem)' }}>
          <AiSkillInvokeDialog
            skill={skillInvokeSkill}
            error={skillInvokeError}
            onCancel={() => {
              setSkillInvokeSkill(null)
              setSkillInvokeResult(null)
              setSkillInvokeError(null)
            }}
            onSuccess={(result) => {
              setSkillInvokeResult(result)
              setSkillInvokeError(null)
            }}
            onError={(err) => {
              setSkillInvokeError(err)
              setSkillInvokeResult(null)
            }}
          />
        </div>
      )}
      {skillInvokeResult && (
        <div className="mx-auto mt-2 px-4" style={{ maxWidth: 'var(--chat-content-width, 48rem)' }}>
          <AiSkillResultDialog
            result={skillInvokeResult}
            onClose={() => {
              setSkillInvokeResult(null)
              setSkillInvokeSkill(null)
            }}
            onFillInput={(text) => {
              setValue(text)
              setSkillInvokeResult(null)
              setSkillInvokeSkill(null)
              requestAnimationFrame(() => {
                inputCoreRef.current?.focus()
                inputCoreRef.current?.setSelectionRange(text.length, text.length)
                inputCoreRef.current?.resize()
              })
            }}
          />
        </div>
      )}
    </div>
  )
}

/**
 * 性能(2026-12-17 对标 Chrome):对话流式每来一个 token 都会重渲染外层宿主,
 * 输入框自身状态全在内部、入参都是稳定回调/字符串 —— 用 memo 挡住这波无效重渲染。
 */
export const MessageInput = memo(MessageInputImpl)
MessageInput.displayName = 'MessageInput'

export default MessageInput
