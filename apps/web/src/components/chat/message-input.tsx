// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { ArrowUp, Square, Zap, ListFilter, ListTodo } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  ICON_BUTTON_ACTION_BASE_CLASS,
  ICON_BUTTON_ACTION_DISABLED_CLASS,
} from '@ihui/design-tokens'
import type { ChatAttachmentInput } from '@ihui/types'

import { cn } from '@/lib/utils'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import { MENU_ITEM_CLASS, MENU_ITEM_ICON_CLASS } from '@/lib/menu-item'
import { SlashCommandPalette } from '@/components/ai/slash-command-palette'
import { VoiceToolbar } from './voice-toolbar'
import { RealtimeVoiceButton } from './realtime-voice-button'
import { VoiceCompanion } from './voice-companion'
import { VoiceNote } from './voice-note'
import { readHandsFree } from '@/components/chat/voice-stream-speaker'
import { ModelSelector } from '@/components/chat/model-selector'
import { AgentPicker } from '@/components/chat/agent-picker'
import { LaserHaloRing } from '@/components/chat/laser-halo-ring'
import { AgentNoticeBar } from '@/components/chat/agent-notice-bar'
import { BrowserCheckpointNotice } from '@/components/chat/browser-checkpoint-notice'
import { ContextUsageRing } from '@/components/ai/context-usage-ring'
import { FileMentionPopover } from '@/components/ai/file-mention-popover'
import type { SelectedToolItem } from '@/components/chat/selected-tools-panel'
import { ContextChipsRow } from '@/components/chat/context-chips-row'
import { usePaneMentionStore } from '@/stores/context-mention'
import { useMentionWiring } from '@/hooks/use-mention-wiring'
// D68 统一多源建议面板(2026-09-26):六源聚合 + 逐源来源标注 + 部分失败三句降级 +
// 粘贴引用有效性预览;"旧三浮层入口不回归"为硬验收,FileMentionPopover /
// ContextSelectorPopover / SlashCommandPalette 的挂载与触发一律原样保留。
import { UnifiedSuggestionPanel } from '@/components/chat/unified-suggestion-panel'
import {
  capReferences,
  previewPastedReferences,
  type PastedReferencePreview,
  type UnifiedSuggestionItem,
} from '@/components/chat/unified-suggestion-sources'
import { useUnifiedSuggestions } from '@/hooks/use-unified-suggestions'
import { WebInputCore, type WebInputCoreHandle } from './web-input-core'
import {
  PermissionModePopover,
  isHighRiskPermissionMode,
} from '@/components/ai/permission-mode-popover'
import { PermissionShortcutsModal } from '@/components/ai/permission-shortcuts-modal'
import { PermissionModeInfoModal } from '@/components/ai/permission-mode-info-modal'
import {
  AgentProgressTrigger,
  AgentProgressShortcutHost,
} from '@/components/ai/agent-progress-trigger'
import { SamplingParamsButton, SamplingParamsPanel } from '@/components/chat/sampling-params-panel'
import { TaskCenterToggle, ToolsPanelToggle } from '@/components/chat/tools-panel-toggle'
// D130(2026-09-30 立):推理强度第三轴 —— 输入区的档位控件。摘掉下面 JSX 里那一行挂载,
// 档位就永远进不了请求(展示件、store、发送链全都还在,typecheck/lint 一路绿),
//  apps/web/src/components/chat/__tests__/reasoning-effort-axis-mount.test.tsx 的①③正是守这一行。
import { ReasoningEffortInputAxis } from '@/components/chat/reasoning-effort-input-axis'
import { FullAccessConfirmBridge } from '@/components/chat/full-access-confirm-bridge'
import { HighRiskWarningBanner } from '@/components/chat/high-risk-warning-banner'
// D117(2026-09-27):/diff 会话改动总览弹窗(全局单实例,useSessionDiffStore 驱动)
import { SessionDiffDialog } from '@/components/ai/session-diff-dialog'
// D06 审查对象选择器(2026-10-27 装车):选择条 + 发送正文判定。此前两个文件只有测试引用
// (生产面零引用 = 票面「审查对象选择器」格未装车),装车点在下方 JSX 与 submitAndDismissLinkPreview。
import { ReviewTargetSelector } from '@/components/chat/review-target-selector'
import {
  isReviewSelectionReady,
  type ReviewSourceSelection,
} from '@/components/chat/review-context'
import { planReviewSend } from '@/components/chat/review-target-send'
import { runManualCompact } from '@/hooks/use-chat/manual-compact'
// P3 #30 diff 意见条 / D154 MCP 状态行(2026-09-30 起)由 InputStatusSlot 统一按优先级挂载
// 任务进度常驻状态条:输入框上方动态显示"在做什么 / 第几步 / 改了多少文件",plan_updated 驱动
import { TaskStatusBar } from '@/components/ai/task-status-bar'
import { PendingCommandHint } from '@/components/chat/pending-command-hint'
import { AddMenuPopover } from '@/components/chat/add-menu-popover'
// D124(G-238):发送前位图标注 —— 图片附件可进 canvas 标注编辑器,结果回填为新附件
import { ImageAnnotator, dataUrlToFile } from '@/components/chat/image-annotator'
import { INPUT_ATTACHMENT_BAR_CLASS } from '@/lib/nav-styles'
import { useSlashCommands } from '@/hooks/use-slash-commands'
import { usePermissionModeCycle } from '@/hooks/use-permission-mode-cycle'
import { useSlashAction } from '@/hooks/use-slash-action'
import {
  CHAT_ATTACHMENT_ACCEPT,
  CHAT_ATTACHMENT_MAX_FILES,
  CHAT_ATTACHMENT_MAX_SIZE_BYTES,
  canSendReferences,
  useMessageReferences,
} from '@/hooks/use-message-references'
import { useContextSelector } from '@/hooks/use-context-selector'
// V3 第 61 票:`@` 与 `#` 的「有哪些维度」与「触发符怎么解」都归到引擎那一份表,
// 本组件不再自写触发正则、不再自持九类目表、也不再自持一份 # 侧 chip 局部 state。
import { plainTitleText } from '@ihui/shared'
import { parseMentionTrigger } from '@ihui/shared/chat/mention-engine'
import { ContextSelectorPopover } from '@/components/ai/context-selector-popover'
import { useAgentMdReference, AGENT_REF_PREFIX } from '@/hooks/use-agent-md-reference'
import { useMessageSend } from '@/hooks/use-message-send'
// D166 链接预览(承 V4 §9.4③):粘贴 http(s) 链接的发送前可达性提示卡
import { useLinkPreview } from '@/hooks/use-link-preview'
import { LinkPreviewCard } from './link-preview-card'
import { peekInitialDraft, usePromptDrafts } from '@/hooks/use-prompt-drafts'
import { getChatDraftStorage } from '@/lib/chat-draft-storage'
import { usePromptHistory } from '@/hooks/use-prompt-history'
import { useMentionFiles, useAiSkills } from '@/hooks/use-lazy-resource-hooks'
import type { WorkspacePermissionMode } from '@ihui/api-client/endpoints/workspace'
import { Tooltip } from '@/components/feedback'
import { toast } from '@/components/common'
// 票60 步序二(2026-10-18):消费面按窗格寻址 —— 无 ChatPaneProvider 时恒回落单例
// useChatStore,行为零变化;窗格挂载(发送链路窗格化后)即读独立实例
import { matchesPaneEvent, useOptionalPaneId, usePaneChatStore } from '@/stores/chat-pane-context'
import { answerSideQuestion } from '@/hooks/use-chat/slash-commands'
// D38 队列语义完整交互(G-42):交互条只做展示与回调上抛,许可判定一律走 D69 的
// queueInteractionPerms(与本文件下方 queueCtx 同一对象),动作落 store 的四个新 action。
import { QueueInteractionBar } from '@/components/chat/queue-interaction-bar'
// D75 侧任务生命周期最小真实腿(2026-11-01 装车):卡片不取数,task/onAction 由本宿主注入;
// 过期与清理判据一律走 @ihui/shared/chat/side-task-lifecycle(端内不重算 TTL)。
import { SideTaskLifecycleCard } from '@/components/ai/side-task-lifecycle-card'
import { sideTaskFromQueueItem } from '@/lib/side-task-projection'
import {
  needsCloseConfirm,
  type CleanedSideTaskEntry,
  type SideTaskAction,
} from '@ihui/shared/chat/side-task-lifecycle'
// V3 #69 额度条 / D155 下行告警条 / D131 连接状态位(2026-09-30 起)由 InputStatusSlot 统一挂载
import { queueInteractionPerms } from '@ihui/shared/chat/input-notices'
// Runtime 插话能力声明的**唯一回落判点**(未声明 ⇒ false,与写死 false 同形)
import { resolveInterjectionSupport } from '@/hooks/use-chat/runtime-capabilities'
// G-171a:审批待决事实源(turn-status-line 的 waitingConfirm 同一位,不另取数)
import { useToolApprovalPending } from '@/components/ai/tool-approval-dialog'
import { refillDraftAfterWithdraw } from '@ihui/shared/chat/steer-admission'
import {
  followUpAutoFlushAllowed,
  QUEUE_OPS_NAMESPACE,
  type FollowUpMode,
} from '@ihui/shared/chat/queue-interactions'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useFileHandoffStore } from '@/stores/file-handoff'
import { useChatDocRevisionStore } from '@/stores/chat-doc-revision'
import { ChatRevisionDialog } from '@/components/chat/chat-revision-dialog'
import { getMessages } from '@ihui/api-client'
import { MARKET_PLUGINS, PROJECT_PLUGINS, getPluginIntegration } from '@ihui/shared/plugins-data'

// 连接器能力的虚拟 pluginId(2026-11-25 立,同日扩写):与 use-chat/tool-config.ts 的
// PLUGIN_ID_TO_TOOLS['connectors-readonly'] 一一对应;挂载后 mergeAgentTools 会并入
// connector_capabilities/connector_call_read(只读)+ connector_write_capabilities/
// connector_call_write(写,后端判 high 走审批)。ID 字面量保留兼容已存会话状态,
// 语义已含读写;改名须两处同步。
const CONNECTORS_TOOL_ID = 'connectors-readonly'
import { AiSkillInvokeDialog, AiSkillResultDialog } from '@/components/chat/skill-library'
import type { AiSkillMeta, AiSkillInvokeResponse } from '@ihui/api-client/endpoints/ai-skills'
// 权限档取词(G-166):档位归一与词表键的共享真相源,见 packages/shared/src/chat/permission-tier.ts
// (2026-09-30 底栏单行化:权限徽章标题行删除,permissionTierText 直读点迁入
//  permission-mode-popover / permission-history-panel,本文件不再直读)
// D82 就地润色与失败保稿(G-95):单次生成复用既有 /api/best-of-n/run 通道
// (与 /btw、/side、/commit 同一条 REST),提示词复用既有 /polish 命令文案(`chat.cmdPolish`),
// **不新建提示词栈**;状态迁移一律走共享判定层。
import { runBestOfN } from '@/api/best-of-api'
import {
  applyPolishResult,
  beginPolish,
  canStartPolish,
  createPolishState,
  polishPhaseKey,
  type PolishPhase,
  type PromptPolishState,
} from '@ihui/shared/chat/prompt-polish'

// A 节单状态槽(2026-09-30 深度对齐二轮):六源通知按优先级单槽展开 + +N 弹层
import { InputStatusSlot } from './input-status-slot'
import { TapTarget } from '@ihui/ui-react'

/** D82:从失败对象里取「需重启生效」原因码。后端未给则 null —— **不臆造**重启提示。 */
function polishRestartReasonOf(error: unknown): string | null {
  const code = (error as { code?: unknown } | null)?.code
  return typeof code === 'string' ? code : null
}

export interface PromptPolishEntryProps {
  /** 判定层状态(草稿 = 当前输入框内容);空 / 纯空白草稿时入口禁用(canStartPolish 同源) */
  state: PromptPolishState
  /** 外部禁用(如流式生成中) */
  disabled?: boolean
  onPolish: () => void
  /** 形态(2026-09-30 底栏单行化):
   *  - 'toolbar'(默认):原工具栏紧凑按钮,单测 Harness 直接渲染的就是这一形态;
   *  - 'menu-item':"添加"菜单内的菜单项行(带相位说明,menuitem 语义) */
  variant?: 'toolbar' | 'menu-item'
}

/**
 * D82 润色入口按钮。
 * 判定与取词都走共享层 / 词包:`disabled` 由 `canStartPolish(state.draft)` 决定,
 * 文案走 `ai.pane.promptPolish.*`,**不硬编码中文**。
 */
const PromptPolishIcon = semanticIconComponent('aiMagic')

export function PromptPolishEntry({
  state,
  disabled,
  onPolish,
  variant = 'toolbar',
}: PromptPolishEntryProps) {
  const t = useTranslations('ai.pane.promptPolish')
  // next-intl 要求静态键字面量:四相位集中映射一次,与判定层 polishPhaseKey 同源
  const phaseLabel: Record<PolishPhase, string> = {
    idle: t('phase.idle'),
    polishing: t('phase.polishing'),
    succeeded: t('phase.succeeded'),
    failed: t('phase.failed'),
  }
  const busy = state.phase === 'polishing'
  const emptyDraft = !canStartPolish(state.draft)
  const disabledReason = emptyDraft ? 'emptyDraft' : 'none'
  if (variant === 'menu-item') {
    return (
      <button
        type="button"
        role="menuitem"
        data-testid="prompt-polish-entry"
        data-polish-phase={state.phase}
        data-polish-key={polishPhaseKey(state.phase)}
        data-polish-disabled-reason={disabledReason}
        disabled={disabled === true || busy || emptyDraft}
        onClick={onPolish}
        aria-label={t('ariaLabel')}
        className={MENU_ITEM_CLASS}
      >
        <PromptPolishIcon className={MENU_ITEM_ICON_CLASS} aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{t('entryLabel')}</span>
        <span className="shrink-0 text-size-badge text-muted-foreground">
          {phaseLabel[state.phase]}
        </span>
      </button>
    )
  }
  return (
    <TapTarget
      type="button"
      data-testid="prompt-polish-entry"
      data-polish-phase={state.phase}
      data-polish-key={polishPhaseKey(state.phase)}
      data-polish-disabled-reason={disabledReason}
      disabled={disabled === true || busy || emptyDraft}
      onClick={onPolish}
      aria-label={t('ariaLabel')}
      title={`${t('entryLabel')} · ${phaseLabel[state.phase]}`}
      className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md px-2 text-label text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
    >
      <PromptPolishIcon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{t('entryLabel')}</span>
    </TapTarget>
  )
}

// 模板源统一为 5 个核心模板,与 message-list 空状态共用同一组 i18n key,
// 避免 email/report/review/refactor 4 个无 i18n key 的项显示原始 key 的问题。
// PROMPT_TEMPLATE_IDS / TPL_NAME_KEY_MAP / TPL_CONTENT_KEY_MAP / promptTemplates
// 已提取到 useSlashAction hook(2026-07-29),组件内不再持有模板常量。
// DANGEROUS_PATTERN_KEY 已提取到 useMessageSend hook(2026-07-30)。
// mimeToLabel / useMentionFiles / useAiSkills 已提取到 use-lazy-resource-hooks(2026-07-30)。

interface MessageInputProps {
  /** onSend 返回 true=已提交可清空输入框,false=未发送需保留输入内容(如未登录/创建会话失败);attachments=由服务端提正文的文档类附件 */
  onSend: (content: string, attachments?: ChatAttachmentInput[]) => Promise<boolean> | boolean
  onStop: () => void
  isStreaming: boolean
  placeholder: string
  sendLabel: string
  stopLabel: string
  model: string
  /** 2026-12-02:第二参带通道(platform|pool),宿主 setModel 原样落 store;
   *  不接第二参的旧宿主行为不变。 */
  onModelChange: (model: string, channel?: 'platform' | 'pool') => void
  modelLabel: string
  /** auto 模式下当前对话实际使用的模型(宿主传入),模型按钮据此显示真实模型名 */
  autoResolvedModel?: string
  /** 浮窗档:工具栏只有 添加/模型/发送 三项,≤465 容器的 icon-only 降级属误伤,强制显示文字 */
  forceToolbarText?: boolean
  /** 浮窗折叠态头部按钮(展开/停靠/最小化),与 AgentProgressTrigger 同行渲染在输入卡片内 */
  floatHeader?: React.ReactNode
  /** 浮窗折叠态拖拽回调,绑定在合并行上 */
  onFloatDragStart?: (e: React.PointerEvent) => void
  /** 浮窗折叠态点击 AgentProgressTrigger 时展开面板(setFloatCollapsed(false)) */
  onTriggerClick?: () => void
  /** 折叠浮窗专用:取消输入卡片上方的 12px 额外留白,使顶部间距与左右 16px 一致 */
  compactTop?: boolean
  /** 挂载后把光标交给输入框。ref + effect 实现,不用 autoFocus(jsx-a11y 判红且会抢键盘导航焦点) */
  focusOnMount?: boolean
}

export function MessageInput({
  onSend,
  onStop,
  isStreaming,
  placeholder,
  sendLabel,
  stopLabel,
  model,
  onModelChange,
  modelLabel,
  autoResolvedModel,
  forceToolbarText,
  floatHeader,
  onFloatDragStart,
  compactTop,
  focusOnMount,
}: MessageInputProps) {
  const t = useTranslations('chat')
  const tNav = useTranslations('nav')
  // 语音栈实例 id(2026-11-04):常驻 Companion 与 + 菜单里的入口行按同一实例分桶,
  // 侧栏浮窗 / 主聊天 / 工作台多输入区并存时录音与快捷键不串台。
  const voiceCompanionId = React.useId()
  // 差距③配套(2026-10-30 立):「打断并发送」按钮文案复用既有 ai.pane.queueOps 词包
  // (与 QueueInteractionBar 的 interruptAndRun 动词同源,不新增 key)
  const tq = useTranslations(QUEUE_OPS_NAMESPACE)
  // 票60 步序二(2026-10-18):chat store 消费面按窗格寻址。本组件内对 chat 状态的
  // 读/写全部经 chatStore(getState/setState/selector 同一实例,内部自洽);
  // 无 Provider 时它是单例 useChatStore 本尊 —— 本轮行为零变化。
  const chatStore = usePaneChatStore()
  const paneId = useOptionalPaneId()
  // 2026-08-02 修复: Bug 3 — useRouter 替代 window.location.href,避免整页刷新丢失状态
  const router = useRouter()
  // 权限模式循环切换 hook(2026-07-29 提取自本文件,深度遵循统一工程规范):
  // - shortcutsOpen: ? 键唤起/关闭 PermissionShortcutsModal
  // - cyclePermissionMode: Shift+Tab 在 3 个模式间循环切(default → accept-edits → bypass-permissions)
  // hook 同时暴露 openShortcuts(供外部按钮触发),本组件未消费故不解构
  // 详见 apps/web/src/hooks/use-permission-mode-cycle.ts
  const { shortcutsOpen, closeShortcuts, cyclePermissionMode } = usePermissionModeCycle()
  // 当前工作区权限模式(2026-07-25 深化,高风险模式持久化视觉警告)
  const activeWorkspace = useAiPanelStore((s) => s.activeWorkspace)
  const activeWorkspaceMode = activeWorkspace?.mode
  const isHighRisk = isHighRiskPermissionMode(activeWorkspaceMode)
  // 2026-11-20 机主定案:去掉"完全访问 1 小时后自动撤回"——高风险模式只在用户
  // 自己切换时结束,这里不再持有倒计时 hook(见 high-risk-warning-banner 注释)
  // 当前会话 ID(W27 草稿 per-conversation 化;手动压缩上下文按钮也消费;未持久化会话按钮禁用)
  const conversationId = chatStore((s) => s.conversationId)
  // W27(2026-09-14):草稿 key 按会话隔离 —— 新会话(未持久化)共用 'chat:draft',
  // 已持久化会话用 'chat:draft:{id}',切换会话时草稿互不串扰
  const draftKey = conversationId ? `chat:draft:${conversationId}` : 'chat:draft'
  // P1 草稿自动保存(2026-07-23):刷新/路由切换不丢失未发送内容
  // W27 升级:初始读取按当前 conversationId 对应的草稿 key
  // 2026-10-06(O59⑤):改走加密通道。桌面端值是密文、peekSync 恒返 null ⇒ 初值先空,
  // 由 usePromptDrafts 内部解密完成后一次性回填(机主拍板:不闪旧明文)。
  // BUG-27②:首帧确定值(空串),SSR/CSR 一致。草稿是客户端状态(localStorage),
  // 不能在 useState 初始化函数里同步读 —— 浏览器明文路径 peekSync 直接返回真值,
  // 会造成「SSR '' / CSR 草稿正文」首帧不一致、整块子树被丢弃重建。改由 useEffect
  // 水合后回填(桌面端解密回填仍由 usePromptDrafts 负责)。
  const [value, setValue] = React.useState('')
  React.useEffect(() => {
    const convId = chatStore.getState().conversationId
    const draft = peekInitialDraft(convId ? `chat:draft:${convId}` : 'chat:draft')
    if (draft) setValue(draft)
    // chatStore 是模块级单例(引用稳定),列进依赖只为满足 exhaustive-deps;仍只跑一次。
  }, [chatStore])
  const [slashOpen, setSlashOpen] = React.useState(false)
  const [mentionOpen, setMentionOpen] = React.useState(false)
  // D68 统一多源建议面板:单一聚合入口(工具栏按钮),旧三浮层入口原样保留不回归。
  const tSuggest = useTranslations('unifiedSuggestion')
  const [unifiedOpen, setUnifiedOpen] = React.useState(false)
  const [unifiedCapRejected, setUnifiedCapRejected] = React.useState(false)
  const [pastedRefPreviews, setPastedRefPreviews] = React.useState<PastedReferencePreview[]>([])
  // D166 链接预览(2026-10-02 接线):粘贴文本带 http(s) 链接时轻量探测一次(同 URL
  // 单实例只发一次,后端 3s 时限),输入区上方三态卡呈现 —— 读到了(标题/摘要)/
  // 读不到(404/410/5xx)/未判定(需登录/超时/内网,未判定 ≠ 读不到)。
  // fire-and-forget:预览失败绝不阻断发送(票面显式断言,探测侧已自证)。
  const linkPreview = useLinkPreview()
  // D06 审查对象选择器(2026-10-27 装车):selection 住输入层(随窗格隔离);
  // 2026-11-16 模式入口移除后,选择条改为「输入 /review 或已选中目标」时出现。
  const [reviewSelection, setReviewSelection] = React.useState<ReviewSourceSelection | null>(null)
  const unifiedAddedIdsRef = React.useRef<Set<string>>(new Set())
  // V3 第 61 票(2026-09-27):`@` 与 `#` 的提及状态与正文落点都收进 useMentionWiring(下方,
  // 需在 inputCoreRef 之后构造)—— 这里原先是一份 contextChips 局部 state + addContextChip +
  // removeContextChip,与 stores/context-mention 并存的第二份提及状态,正是票面「两套引擎」的一半。
  // references 状态管理(2026-07-29 提取到 useMessageReferences hook):
  // - addFileReference / addTextReference / addCodeReference 三种类型添加
  // - removeReference 移除 + 释放 objectURL
  // - resetReferences 发送后清空
  // G-833(2026-09-29):附件三档校验批量入口与预筛/提交拆分(选/拖/贴入口聚合提示用)
  const {
    references,
    addFileReference,
    addFileReferences,
    screenAttachments,
    commitFileReference,
    retryReference,
    addTextReference,
    removeReference,
    resetReferences,
    detachReferences,
    getPendingFile,
  } = useMessageReferences()
  // AI finding handoff: 引用 chip 落位后自动发送，避免“交给主 AI”只停在输入框。
  // 值放在 ref，等 references 真正更新后再提交，确保 submit 闭包拿到新增引用；同一事件只发一次。
  const autoSendAfterReference = React.useRef<string | null>(null)
  const referencesBeforeAutoSend = React.useRef(references.length)
  // 强制加载工作区所有 agent 规则文件(AGENTS.md/CLAUDE.md 等,任意层级)作为可见参考块(2026-08-29)
  const agentMdRefs = useAgentMdReference()
  // 被用户手动移除的 agent 参考块 id(仅隐藏展示,不影响 workspaceContext 注入)
  const [dismissedAgentIds, setDismissedAgentIds] = React.useState<Set<string>>(new Set())
  const handleRemoveReference = React.useCallback(
    (id: string) => {
      if (id.startsWith(AGENT_REF_PREFIX)) {
        setDismissedAgentIds((prev) => {
          const next = new Set(prev)
          next.add(id)
          return next
        })
        return
      }
      removeReference(id)
    },
    [removeReference],
  )
  // G-845:空输入框上按 Backspace 删最后一个附件(判据与消费在 WebInputCore 内部,
  // 这里是附件清单与 remove 出口的接线;removeReference 由 use-message-references 提供,只调用不改)。
  // 取 references(用户添加的附件)而非 allReferences:后者还并了自动加载的 agent 规则块,
  // 那是工作区上下文、不是附件,Backspace 不该删它。
  const handleRemoveLastAttachment = React.useCallback(() => {
    const last = references[references.length - 1]
    if (!last) return false
    removeReference(last.id)
    return true
  }, [references, removeReference])
  /**
   * 对话 → 文档修订(2026-11-28 立):附件卡上的「AI 修订」。
   * 指令取输入区当次正文(用户正在写的"把付款条款改成 30 天"这句话),
   * 空则交给修订面板用默认指令;原始 File 从引用 hook 的 pendingFiles 取,
   * 上传失败/未上传也照样能修订(不依赖 serverUrl)。
   */
  const handleReviseReference = React.useCallback(
    (id: string) => {
      const file = getPendingFile(id)
      if (!file) return
      useChatDocRevisionStore.getState().open(file, value)
    },
    [getPendingFile, value],
  )
  const chatRevisionRequest = useChatDocRevisionStore((s) => s.request)

  // D124:位图标注目标(按 id 跟随 references,附件被移除时对话框自动关闭)
  const [annotateTargetId, setAnnotateTargetId] = React.useState<string | null>(null)
  const annotateTarget = React.useMemo(
    () => (annotateTargetId ? (references.find((r) => r.id === annotateTargetId) ?? null) : null),
    [annotateTargetId, references],
  )
  // 标注结果回填:先摘原附件、再走 commitFileReference 既有上传通道 —— 不新造上传逻辑,
  // 且不经过三档数量校验(一摘一补,总数不变)。新文件名带 -annotated 便于识别。
  const handleApplyAnnotation = React.useCallback(
    (dataUrl: string) => {
      if (!annotateTarget) return
      const baseName = annotateTarget.label.replace(/\.[^.]+$/, '') || 'image'
      const file = dataUrlToFile(dataUrl, `${baseName}-annotated.png`)
      removeReference(annotateTarget.id)
      commitFileReference(file)
      setAnnotateTargetId(null)
    },
    [annotateTarget, removeReference, commitFileReference],
  )

  const allReferences = React.useMemo(() => {
    const visibleAgentRefs = agentMdRefs.filter((r) => !dismissedAgentIds.has(r.id))
    return [...visibleAgentRefs, ...references]
  }, [agentMdRefs, dismissedAgentIds, references])
  // 共享层 WebInputCore 内部托管 textarea ref + 自动高度(forwardRef 暴露 focus/setSelectionRange/resize)
  const inputCoreRef = React.useRef<WebInputCoreHandle>(null)
  // 唤起即说(2026-12-05):桌面总管悬浮窗每次显示都希望"问完就走",光标先落位。
  // 只跑一次,不参与后续重渲染;其他宿主不传就完全不执行。
  React.useEffect(() => {
    if (!focusOnMount) return
    const frame = window.requestAnimationFrame(() => inputCoreRef.current?.focus())
    return () => window.cancelAnimationFrame(frame)
  }, [focusOnMount])
  // V3 第 61 票:`@` / `#` 提及的唯一落点(写那份 store + 把 insertText 顶进正文 + 摘 chip 删正文)。
  // 判定的那一份实现在 @ihui/shared/chat/mention-engine,这里只是接线(可被 renderHook 直接验)。
  const mentionWiring = useMentionWiring({ setValue, inputRef: inputCoreRef })
  // 统一上下文容器「全空不渲染」判定用(渲染仍由容器内 MentionChips 订阅 store 自理)
  // 票60 普查(2026-10-21):按本窗格的提及草稿判定(无 Provider 的根窗格回落单例,行为零变化)
  const mentionStore = usePaneMentionStore()
  const hasMentions = mentionStore((s) => s.mentions.length > 0)
  // D36 会话内输入历史栈接线(纯逻辑在 @ihui/shared/chat,本组件只做 DOM 接线):
  // - getHistoryKey 按 conversationId 分桶(chat:prompt-history:{id}),未持久化会话共用 chat:prompt-history
  // - applyHistoryText 仅回填文本并把光标移到行尾,绝不触碰 references(附件保持不动)
  // - handleArrowKey 内部判定多行首行 / 草稿态,未消费时交还 textarea 默认光标移动
  const getHistoryKey = React.useCallback(
    () => (conversationId ? `chat:prompt-history:${conversationId}` : 'chat:prompt-history'),
    [conversationId],
  )
  const applyHistoryText = React.useCallback(
    (text: string) => {
      setValue(text)
      requestAnimationFrame(() => {
        const len = text.length
        inputCoreRef.current?.focus()
        inputCoreRef.current?.setSelectionRange(len, len)
        inputCoreRef.current?.resize()
      })
    },
    [setValue],
  )
  const promptHistory = usePromptHistory({
    getHistoryKey,
    getCaretPosition: () => inputCoreRef.current?.getCaretPosition() ?? 0,
    applyText: applyHistoryText,
  })
  // 发送 / 拖拽 / 粘贴 / 文件输入 handler(2026-07-30 提取到 useMessageSend hook):
  // - isDragOver 状态由 hook 内部管理(原 React.useState(false))
  // - submit / doSend(内部)/ handleDragOver / handleDragLeave / handleDrop / handlePaste
  //   / handleFileInputChange 全部内聚到 hook,主组件只消费返回值
  // - 危险命令检测(DANGEROUS_PATTERN_KEY)随同迁移,主组件不再持有
  const awaitingApproval = useToolApprovalPending()
  const {
    isDragOver,
    reportAttachmentRejections,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handlePaste,
    handleFileInputChange,
    submit,
    pendingMessages,
    removePendingMessage,
    sendPendingMessage,
    reorderPendingMessage,
    steer,
    interruptAndSend,
  } = useMessageSend({
    value,
    setValue,
    isStreaming,
    isHighRisk,
    // 注意:agent 参考块仅用于展示,不参与发送。
    // doSend 会把 references 转成 "> 📎 label" 附加到消息正文,
    // agent 文件内容已通过 workspaceContext 注入 system prompt,重复传入会污染消息。
    references,
    resetReferences,
    detachReferences,
    addFileReference,
    // G-833:批量校验 + 预筛/提交拆分入口,供选/拖/贴三入口"先聚合再报"
    addFileReferences,
    screenAttachments,
    commitFileReference,
    addTextReference,
    onSend,
    inputCoreRef,
    draftKey,
    onSent: promptHistory.pushSent,
    // 差距③配套(2026-10-30 立):「打断并发送」的停流出口 = W2 既有 onStop(唯一出口)
    onStop,
    awaitingApproval,
  })
  // D166:发送即收卡 —— 包装保持 submit 原签名 `(overrideValue?: string) => Promise<void>`,
  // 发送动作与结果零变更,仅在发送链启动后关闭链接预览卡(探测失败本就不阻断发送)。
  // D06 审查对象选择器(2026-10-27 装车):本包装是本轮"选择 → 正文"的唯一判定点
  // (`planReviewSend` 纯函数,映射逐档有单测):
  //   · slash 档 ⇒ 正文改写为 `/review uncommitted|branch <ref>|commit <sha>`,交给
  //     send-message 既有拦截链只读收集 diff(前端不跑第二份 git);用户已输入的草稿
  //     不随命令送出,发送 resolve 后回填,不静默丢稿;
  //   · file/snippet 档 ⇒ 内联审查块追加到正文尾部(只影响发给 LLM 的正文);
  //   · 未选 / 未 ready ⇒ 正文逐字不变(与接线前同一路径)。
  const submitAndDismissLinkPreview = (overrideValue?: string): Promise<void> => {
    const base = overrideValue ?? value
    const plan = planReviewSend(base, reviewSelection, reviewTargetReady)
    const result = submit(plan.mode === 'plain' ? base : plan.text)
    result
      // 2026-11-26:此前这里是 `catch(() => {})` —— 发送链里任何异常都被静默吞掉,
      // 正文留在输入框、界面零反馈,用户看到的正是"按 Enter 没反应"。异常路径改为显式提示,
      // 正常发送零新增噪音(成功分支一行都不走这里)。
      .catch((error: unknown) => {
        toast.error(t('sendFailed'))
        console.error('[chat] send failed', error)
      })
      .finally(() => {
        linkPreview.reset()
        if (plan.mode === 'plain') return
        // 目标命令/内联块已交给发送链:草稿回填(slash 档有则回填),选择条清空。
        // 发送失败时 submit 会把正文回填进输入框,选择条不自动复原(重发需重新点档)——
        // "成功位"要发送链回传才判得准,归 send-message 持有席,本席不在此猜。
        if (plan.mode === 'slash' && plan.restoreDraft) setValue(plan.restoreDraft)
        setReviewSelection(null)
      })
    return result
  }
  // W20 九类 # 上下文选择器(键盘导航在 textarea 层拦截);
  // V3 第 61 票:选中结果的落点从局部 chip state 改成那份唯一的 mention engine store。
  const contextSelector = useContextSelector({
    value,
    setValue,
    inputRef: inputCoreRef,
    onSelect: mentionWiring.addMention,
  })
  // AI Skills 列表 + @ 提及文件列表:懒加载逻辑已提取到 use-lazy-resource-hooks(2026-07-30)
  const { aiSkills, skillsLoading } = useAiSkills(slashOpen)
  const { mentionFiles } = useMentionFiles(mentionOpen || unifiedOpen)
  // D68:把 @ 提及文件映射为建议面板 file 源条目(复用 useMentionFiles 懒加载链,
  // 不新建第二条取数出口;provenance 取 file 源默认档 userRemote —— 文件经服务端资产库)
  const unifiedFileItems = React.useMemo<UnifiedSuggestionItem[]>(
    () =>
      mentionFiles.map((f) => ({
        id: `file:${f.id}`,
        source: 'file' as const,
        label: f.name,
        detail: f.path,
      })),
    [mentionFiles],
  )
  const unifiedSuggestions = useUnifiedSuggestions(unifiedOpen, unifiedFileItems)
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  // 输入区容器锚点:FileMentionPopover 的 PortalPanel 以它做定位(2026-09-15 对齐浮层收敛契约)
  const inputAreaRef = React.useRef<HTMLDivElement>(null)
  // /permission 切换 toast 首弹记录(2026-07-29 提取到 useSlashAction hook):
  // - permissionToastShownRef / markPermissionToastShown / localStorage 持久化
  // - 已在 hook 内部管理,组件不再持有
  // "添加"下拉菜单状态(2026-07-25 合并):收纳"提示词模板 / 添加引用 / Skill 库 / 添加附件 / 插件市场"5 类动作
  // addMenuMode 决定 Popover content:
  // - menu:5 项主菜单(模板/引用/Skill 库/附件/插件)
  // - prompt:PromptTemplates 弹层
  // - skill:SkillLibrary 弹层
  const [addMenuOpen, setAddMenuOpen] = React.useState(false)
  // 2026-11-15 层级修复:模型弹层 footer 里的采样参数入口不再把 Dialog 挂在菜单内部。
  // 打开面板前先关模型弹层;面板由宿主常驻挂载,菜单关闭不会带走 Dialog 状态。
  const [modelMenuOpen, setModelMenuOpen] = React.useState(false)
  const [samplingOpen, setSamplingOpen] = React.useState(false)
  const [addMenuMode, setAddMenuMode] = React.useState<
    'menu' | 'prompt' | 'skill' | 'voice' | 'tools'
  >('menu')
  // D28 /side 快速侧问(2026-09-20 立):当前会话侧问队列(store 持久化,切会话不丢)
  const sideQueue = chatStore((s) =>
    conversationId ? s.sideQueueByConversation[conversationId] : undefined,
  )
  const queuePaused = chatStore((s) => {
    if (!conversationId) return null
    const pauseMap = s.capacityQueuePausedByConversation
    if (pauseMap === null || pauseMap === undefined) return null
    return pauseMap[conversationId] === true
  })
  // D75 侧任务生命周期最小真实腿(2026-11-01):补答入口不再 shift 摘条,
  // 改由 chatStore.getState().peekPendingSideQuestion 取待答首条(见下方 answerCurrentSideQuestion)。
  // D75 装腿后队列分两格:交互条仍列**整桶**(重排下标与桶一一对应,零改动),
  // 生命周期卡只交代最近一枚任务的状态 —— 两者读同一份桶,不各存一套真相。
  // 卡面承载体:桶里最后一条(= 最近一枚侧问任务,状态由共享判据说话)
  const sideTask = React.useMemo(() => {
    const bucket = sideQueue ?? []
    const last = bucket[bucket.length - 1]
    return last ? sideTaskFromQueueItem(last) : null
  }, [sideQueue])
  // D75 动作面:关闭确认弹层由宿主决定何时展开(判据仍是共享 needsCloseConfirm,端内不另判);
  // 被清理清单留在本面会话级状态 —— 内容已不可取,只留「来自已清理的 {标题}」这一行交代。
  const [sideTaskConfirmOpen, setSideTaskConfirmOpen] = React.useState(false)
  const [cleanedSideTasks, setCleanedSideTasks] = React.useState<CleanedSideTaskEntry[]>([])
  // D38 队列模式偏好(steer=插话优先 / queue=排队优先),持久化在 chat store
  const followUpQueueMode = chatStore((s) => s.followUpQueueMode)
  // Runtime 插话能力声明(null = 生产者还没说话,经 resolveInterjectionSupport 回落 false)。
  // 数据源 = 流帧载荷(send-message/send-answer 的 noteRuntimeCapabilities)+ 会话元数据
  // (ai-side-panel 的 getConversation 分支),均落在 chat store 这一个键上。
  const runtimeInterjection = chatStore((s) => s.runtimeInterjection)
  const runtimeSupportsInterjection = resolveInterjectionSupport(runtimeInterjection)
  // G-171a:queueChanged 的调用方态 —— 由 QueueInteractionBar 实测的编辑窗口正文漂移
  // 上抛(用户看到的正文与队列现值不一致 = 队列已变),喂进 D69 perms 同一判定。
  const [editQueueDrift, setEditQueueDrift] = React.useState(false)
  // 补答一条侧问文本(runBestOfN 单候选,回答以 sidechat 消息入本地流,不入主线历史);
  // 失败仅 toast 提示,不打断主流程。
  // G-171b:发送 promise 的 settle 点 —— 队列项(带 queuedItemId)成功→sent、失败→failed,
  // 经 chat store recordQueueSendOutcome 落 D162 终态台账;非队列即答(无 itemId)不落账。
  const answerWithToast = React.useCallback(
    (text: string, queuedItemId?: string) => {
      void answerSideQuestion(text, t, chatStore, {
        conversationId: conversationId ?? undefined,
        itemId: queuedItemId,
      })
        .then(() => {
          if (queuedItemId && conversationId) {
            chatStore.getState().recordQueueSendOutcome(conversationId, queuedItemId, 'sent')
          }
        })
        .catch((error: unknown) => {
          if (queuedItemId && conversationId) {
            chatStore.getState().recordQueueSendOutcome(conversationId, queuedItemId, 'failed')
          }
          toast.error(
            t('sideAnswerFailed', {
              error: error instanceof Error ? error.message : String(error),
            }),
          )
        })
    },
    [t, conversationId, chatStore],
  )
  // 从当前会话队列取**第一条待答**侧问并补答(流结束自动补答 / 「立即补答」共用)。
  // D75 装腿后不再 shift 摘除:条目留在桶里,由 answerSideQuestion 的流末瞬间写成 completed,
  // 之后由生命周期卡的 close / cleanup 收走 —— .peekPendingSideQuestion 只回 running,
  // 所以同一条目不会被下一轮流末重复补答。
  const answerCurrentSideQuestion = React.useCallback(() => {
    if (!conversationId) return
    const item = chatStore.getState().peekPendingSideQuestion(conversationId)
    if (item) answerWithToast(item.text, item.id)
  }, [conversationId, chatStore, answerWithToast])
  // D75 生命周期卡四档动作(close / confirmClose / cancelClose / cleanup)—— 每一档都落真写操作:
  //   close:是否需要确认由共享 `needsCloseConfirm` 判(端内不另判),纯 completed 不打扰;
  //   confirmClose:摘除该枚条目(临时任务的产物随之一并消失,已由 ephemeralNotice 事先交代);
  //   cancelClose:只收弹层,不动桶;
  //   cleanup:过期条目由共享 `collectExpiredSideTasks` 判出并被 store 真收走,清单回灌卡片。
  const handleSideTaskAction = React.useCallback(
    (action: SideTaskAction) => {
      if (!conversationId || !sideTask) return
      const store = chatStore.getState()
      if (action === 'close') {
        if (needsCloseConfirm(sideTask)) setSideTaskConfirmOpen(true)
        else store.removeSideQuestion(conversationId, sideTask.id)
        return
      }
      if (action === 'confirmClose') {
        setSideTaskConfirmOpen(false)
        store.removeSideQuestion(conversationId, sideTask.id)
        return
      }
      if (action === 'cancelClose') {
        setSideTaskConfirmOpen(false)
        return
      }
      const cleaned = store.cleanupExpiredSideTasks(conversationId, Date.now())
      if (cleaned.length > 0) setCleanedSideTasks((prev) => [...prev, ...cleaned])
      setSideTaskConfirmOpen(false)
    },
    [conversationId, chatStore, sideTask],
  )
  // 流式结束后自动发送预备消息(2026-08-14 立,遵循统一工程规范)
  // D28(2026-09-20):流结束后预备消息优先(W27);无预备消息时补答当前会话队首侧问
  // (每轮流结束最多补答一条,与 W27 队列同节奏)
  const wasStreamingRef = React.useRef(isStreaming)
  React.useEffect(() => {
    // isStreaming 从 true 变为 false:流式结束,发送队首预备消息
    if (wasStreamingRef.current && !isStreaming) {
      wasStreamingRef.current = false
      if (followUpAutoFlushAllowed(queuePaused)) {
        if (pendingMessages.length > 0) {
          void sendPendingMessage()
        } else if (sideQueue && sideQueue.length > 0) {
          answerCurrentSideQuestion()
        }
      }
    }
    wasStreamingRef.current = isStreaming
  }, [
    isStreaming,
    pendingMessages,
    sendPendingMessage,
    sideQueue,
    answerCurrentSideQuestion,
    queuePaused,
  ])
  // W27(2026-09-14)→ D36(2026-09-28):草稿持久化收编进 usePromptDrafts hook ——
  // 防抖写入、会话切换回写/载入、超长截断、桶配额淘汰都在 hook + shared 纯逻辑里,
  // 本组件只保留 draftKey 计算(与 useMessageSend 清稿同源)与 resize 回调接线。
  usePromptDrafts({
    draftKey,
    value,
    setValue,
    onRestored: React.useCallback(() => {
      requestAnimationFrame(() => inputCoreRef.current?.resize())
    }, []),
  })

  // 消费 chat store 中的 draftInput(由 PromptTemplates 等外部触发),填充到 textarea 后清空
  // draftAutoSend(2026-09-08 立,首页「立即体验」CTA):预填后立即自动发送发起对话
  const draftInput = chatStore((s) => s.draftInput)
  const clearDraftInput = chatStore((s) => s.clearDraftInput)
  const draftAutoSend = chatStore((s) => s.draftAutoSend)
  const clearDraftAutoSend = chatStore((s) => s.clearDraftAutoSend)
  // 已选工具(用户从插件市场点击"+"添加到对话的 pluginId 列表)
  const selectedToolsIds = chatStore((s) => s.selectedTools)
  const removeSelectedTool = chatStore((s) => s.removeSelectedTool)
  // D22 引用回复(2026-09-19 立,遵循统一工程规范):待引用消息快照 chip + 清除
  // (store 只暴露 setQuotedMessage,以 setQuotedMessage(null) 充当清除)
  const quotedMessage = chatStore((s) => s.quotedMessage)
  const setQuotedMessage = chatStore((s) => s.setQuotedMessage)
  // D22 圈选 AI 回复入上下文:MessageItem 内选中文本后浮现「引用选中」按钮,
  // 派发 ihui:add-text-reference,输入框统一消费转成文本引用 chip
  React.useEffect(() => {
    const onAddTextRef = (e: Event) => {
      const detail = (
        e as CustomEvent<{
          text?: string
          paneId?: string | null
          autoSend?: boolean
          autoSendPrompt?: string
        }>
      ).detail
      if (!matchesPaneEvent(detail?.paneId, paneId)) return
      const text = detail?.text
      if (text) {
        if (detail?.autoSend) {
          autoSendAfterReference.current =
            detail.autoSendPrompt?.trim() || '请处理这条 AI 预审结论。'
        }
        addTextReference(text)
      }
    }
    window.addEventListener('ihui:add-text-reference', onAddTextRef as EventListener)
    return () =>
      window.removeEventListener('ihui:add-text-reference', onAddTextRef as EventListener)
  }, [addTextReference, paneId])
  // 自动发送 effect 需要“当前渲染”的 submit 闭包(其中 references 已包含新 chip),
  // 但不应因为函数每次换身份而重跑 effect;这里保留最新引用,effect 只观察 references 数量。
  const submitLatestRef = React.useRef(submitAndDismissLinkPreview)
  submitLatestRef.current = submitAndDismissLinkPreview
  React.useEffect(() => {
    const prompt = autoSendAfterReference.current
    if (prompt !== null && references.length > referencesBeforeAutoSend.current) {
      autoSendAfterReference.current = null
      void submitLatestRef.current(prompt)
    }
    referencesBeforeAutoSend.current = references.length
  }, [references.length])
  // D184(2026-09-29 立,对齐竞品 chatSession.selectionActions):选中文本作为附件 ——
  // MessageItem「作为附件添加」按钮派发 ihui:add-selection-attachment,此处包装为
  // "选中的文本.txt" 附件文件走 addFileReferences 三档校验(G-833)通道;容量满(max_files)
  // 时以 attachmentLimitReached 文案回报(竞品串"附件已达 {limit} 个,请先移除一个再添加选中文本。")。
  React.useEffect(() => {
    const onAddSelectionAttachment = (e: Event) => {
      const detail = (e as CustomEvent<{ text?: string; paneId?: string | null }>).detail
      if (!matchesPaneEvent(detail?.paneId, paneId)) return
      const text = detail?.text
      const trimmed = typeof text === 'string' ? text.trim() : ''
      if (!trimmed) return
      const file = new File([trimmed], `${t('selectionActions.attachmentName')}.txt`, {
        type: 'text/plain',
      })
      const rejections = addFileReferences([file])
      if (rejections.some((r) => r.code === 'max_files')) {
        toast.error(
          t('selectionActions.attachmentLimitReached', { limit: CHAT_ATTACHMENT_MAX_FILES }),
        )
      }
    }
    window.addEventListener(
      'ihui:add-selection-attachment',
      onAddSelectionAttachment as EventListener,
    )
    return () =>
      window.removeEventListener(
        'ihui:add-selection-attachment',
        onAddSelectionAttachment as EventListener,
      )
  }, [addFileReferences, t, paneId])
  // 文件查看器 → 主对话交接(2026-11-27 立):查看器把 File 放进跨组件队列并打开 AISidePanel,
  // 根窗格输入区在此消费。关闭态面板不挂载 MessageInput,所以必须走队列而不是一次性事件;
  // 消费即删,避免面板重开时重复上传同一份文件。
  const pendingFileHandoffs = useFileHandoffStore((s) => s.pending)
  React.useEffect(() => {
    if (pendingFileHandoffs.length === 0) return
    const items = useFileHandoffStore.getState().consumeForPane(paneId)
    if (items.length === 0) return
    let addedPrompt = ''
    for (const item of items) {
      const rejections = addFileReferences([item.file])
      for (const rejection of rejections) {
        if (rejection.code === 'max_files') {
          toast.error(
            t('selectionActions.attachmentLimitReached', { limit: CHAT_ATTACHMENT_MAX_FILES }),
          )
        } else if (rejection.code === 'accept') {
          toast.error(
            t('attachRejectType', {
              count: rejection.fileNames.length,
              names: rejection.fileNames.join('、'),
            }),
          )
        } else {
          toast.error(
            t('attachRejectSize', {
              max: Math.floor(CHAT_ATTACHMENT_MAX_SIZE_BYTES / (1024 * 1024)),
              count: rejection.fileNames.length,
              names: rejection.fileNames.join('、'),
            }),
          )
        }
      }
      if (item.prompt) addedPrompt = addedPrompt ? `${addedPrompt}\n\n${item.prompt}` : item.prompt
    }
    if (addedPrompt) {
      setValue((prev) => (prev.trim() ? `${prev.trimEnd()}\n\n${addedPrompt}` : addedPrompt))
    }
    requestAnimationFrame(() => {
      inputCoreRef.current?.focus()
      inputCoreRef.current?.resize()
    })
  }, [pendingFileHandoffs, addFileReferences, paneId, setValue, t])
  // D22 会话拖入输入框引用(2026-09-19 立,遵循统一工程规范):侧栏会话行 draggable,
  // dataTransfer 携带 application/x-ihui-conversation JSON;drop 后拉取会话消息
  // 拼成对话快照文本引用(失败回退用标题),与文件拖拽通道互不影响。
  const CONVERSATION_DRAG_TYPE = 'application/x-ihui-conversation'
  const [isConvDragOver, setIsConvDragOver] = React.useState(false)
  const handleDragOverWithConversation = React.useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      if (!isStreaming && e.dataTransfer.types.includes(CONVERSATION_DRAG_TYPE)) {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
        setIsConvDragOver(true)
        return
      }
      setIsConvDragOver(false)
      handleDragOver(e)
    },
    [isStreaming, handleDragOver],
  )
  const handleDragLeaveWithConversation = React.useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      if (e.currentTarget === e.target) setIsConvDragOver(false)
      handleDragLeave(e)
    },
    [handleDragLeave],
  )
  const handleDropWithConversation = React.useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      if (isStreaming || !e.dataTransfer.types.includes(CONVERSATION_DRAG_TYPE)) {
        setIsConvDragOver(false)
        handleDrop(e)
        return
      }
      e.preventDefault()
      setIsConvDragOver(false)
      try {
        const conv = JSON.parse(e.dataTransfer.getData(CONVERSATION_DRAG_TYPE)) as {
          id: string
          title?: string
        }
        if (!conv?.id) return
        // 引用标签会进用户消息正文(随后按 Markdown 渲染),标题先过纯文本净化。
        const refTitle = plainTitleText(conv.title ?? '') ?? '会话'
        void (async () => {
          try {
            const result = await getMessages(conv.id, { direction: 'initial', pageSize: 50 })
            const msgs = result.success && result.data ? result.data.messages : []
            if (msgs.length === 0) throw new Error('empty')
            // 对话快照:role 标注 + 内容逐条拼接,整体截断 4000 字符防超长
            const snapshot = msgs
              .map((m) => `${m.role === 'user' ? '👤' : '🤖'}: ${m.content}`)
              .join('\n\n')
              .slice(0, 4000)
            addTextReference(`【${refTitle}】\n${snapshot}`)
            toast.success(t('conversationDragReferenced'))
          } catch {
            // 拉取失败回退:仅引用会话标题
            addTextReference(`【${refTitle}】`)
            toast.success(t('conversationDragReferenced'))
          }
        })()
      } catch {
        // JSON 解析失败静默忽略(非本应用拖拽源)
      }
    },
    [isStreaming, handleDrop, addTextReference, t],
  )
  // 发送按钮可用态(2026-07-30:清除按钮已挪回 WebInputCore 内部悬浮呈现,canClear 不再需要)
  // 2026-08-14 修改:流式期间也允许发送(保存为 pending 消息,流式结束后自动发出)
  // b75-5#1:附件未到 ready(uploading/error/terminal)时阻发,防附件断链
  const refsReady = canSendReferences(references).canSend
  // D06 审查对象选择器:选中合法目标 ⇒ 即使正文为空也可发(目标本身就是本轮请求)。
  const reviewTargetReady = isReviewSelectionReady(reviewSelection)
  const canSend = (value.trim().length > 0 || reviewTargetReady) && refsReady
  // 斜杠命令选中技能时触发的调用流程状态(2026-08-08 立)
  const [skillInvokeSkill, setSkillInvokeSkill] = React.useState<AiSkillMeta | null>(null)
  const [skillInvokeResult, setSkillInvokeResult] = React.useState<AiSkillInvokeResponse | null>(
    null,
  )
  const [skillInvokeError, setSkillInvokeError] = React.useState<string | null>(null)
  // 把 pluginId 解析成 chip 展示所需的 SelectedToolItem(name + integration 标记)
  const selectedToolItems: SelectedToolItem[] = React.useMemo(() => {
    const all = [...PROJECT_PLUGINS, ...MARKET_PLUGINS]
    const byId = new Map(all.map((p) => [p.id, p]))
    return selectedToolsIds.map((id) => {
      const p = byId.get(id)
      // 连接器能力是虚拟 pluginId,不在插件目录里 —— 用导航词包的名字。
      // 2026-11-25 扩写:含写操作(执行前弹审批),不再标"只读"以免误导。
      const name = id === CONNECTORS_TOOL_ID ? tNav('connectors') : (p?.name ?? id)
      return {
        id,
        name,
        integration: id === CONNECTORS_TOOL_ID ? true : getPluginIntegration(id),
      }
    })
  }, [selectedToolsIds, tNav])
  React.useEffect(() => {
    if (draftInput) {
      setValue(draftInput)
      // 先落盘同桶再清内存态:紧随其后的 clearDraftInput 会让「登录态刷新导致的重挂载」
      // 的新实例读不到预填,面板开了输入框却空(2026-12-08 O38 浏览器实测)。
      void getChatDraftStorage()
        .write(draftKey, draftInput)
        .catch(() => undefined)
      clearDraftInput()
      if (draftAutoSend) {
        // 自动发送:显式传 draftInput 文本绕开 value state 异步更新的闭包旧值问题
        clearDraftAutoSend()
        // 已发送的指令不留在输入框(失败时 submit 内部会把正文回填,不丢稿)
        setValue('')
        void submitAndDismissLinkPreview(draftInput)
        requestAnimationFrame(() => {
          inputCoreRef.current?.resize()
          inputCoreRef.current?.focus()
        })
        return
      }
      requestAnimationFrame(() => inputCoreRef.current?.focus())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- submitAndDismissLinkPreview 是每次渲染新建的箭头,补进依赖会让这段键盘监听每渲染重挂一次
  }, [draftInput, clearDraftInput, draftAutoSend, clearDraftAutoSend, submit])

  // 权限模式可发现性增强(2026-07-25 深化,深度遵循统一工程规范):
  // - infoMode: 标题栏 ⓘ 按钮点击后展示该模式的详细说明 modal
  // shortcutsOpen / cyclePermissionMode 已提取到 usePermissionModeCycle hook(2026-07-29)
  const [infoMode, setInfoMode] = React.useState<WorkspacePermissionMode | null>(null)

  // 斜杠命令列表(2026-07-29 提取到 useSlashCommands,运行时构造逻辑下沉到 hooks/ 目录)
  const slashCommands = useSlashCommands(aiSkills, skillsLoading)

  // 斜杠命令动作 hook(2026-07-29 提取自 message-input.tsx)
  // - promptTemplates:供 <PromptTemplates templates={...} /> 使用
  // - handleCommandSelect / handleCommandArgsSelect:供 <SlashCommandPalette> 的 onSelect / onSelectArgs 使用
  // 内部封装了 commandTemplates 静态映射 + fillInput 行为 + 动作型命令 onSend 拦截 + /permission toast
  // 注意:fillInput 仍由本组件持有(handleTemplateSelect + SkillLibrary onSelect 复用),
  // hook 内部有独立的 fillInput(不导出),两者职责清晰分离
  const { promptTemplates, handleCommandSelect, handleCommandArgsSelect } = useSlashAction(
    setValue,
    inputCoreRef,
    onSend,
    React.useCallback(
      (skillId: string) => {
        const skill = aiSkills.find((s) => s.id === skillId)
        if (!skill) return
        setSkillInvokeSkill(skill)
        setSkillInvokeResult(null)
        setSkillInvokeError(null)
      },
      [aiSkills],
    ),
  )

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    // 2026-11-16 用户定档:输入不设字数上限,原样接收。
    const next = e.target.value
    // D36:用户手动编辑即脱离翻历史态,清空游标 / 草稿备份(避免 ↑ 误用旧游标)
    promptHistory.resetCursor()
    setValue(next)
    // 输入 / 作为首个字符时弹出斜杠命令面板
    if (next === '/' && !slashOpen) {
      setSlashOpen(true)
    }
    // V3 第 61 票:`@` / `#` 的触发态一律问引擎(parseMentionTrigger),本文件不再自写正则。
    // 行为与收口前逐字一致:光杆 `@` 才打开文件浮层,`@` 触发态消失才关。
    const trigger = parseMentionTrigger(next)
    if (trigger?.sigil === '@' && trigger.bare && !mentionOpen) {
      setMentionOpen(true)
    } else if (mentionOpen && trigger?.sigil !== '@') {
      setMentionOpen(false)
    }
  }

  // D68 建议面板选中:引用上限判定(拒收必须可见回显,不静默丢)+ 按源插入形态。
  // file → 反引号 path(与 @ 提及既有插入同形态);skill → /skill 模板(与斜杠面板同形态);
  // 其余源 → 反引号 label 引用标签。引用标签只是上下文引用,不新增执行授权
  // (面板底部有可见声明,见 unified-suggestion-panel.tsx)。
  const handleUnifiedSelect = (item: UnifiedSuggestionItem) => {
    const { kept, rejected } = capReferences(unifiedAddedIdsRef.current.size, [item])
    if (rejected.length > 0) {
      setUnifiedCapRejected(true)
      return
    }
    setUnifiedCapRejected(false)
    for (const k of kept) unifiedAddedIdsRef.current.add(k.id)
    const snippet =
      item.source === 'skill'
        ? `/skill ${item.label} `
        : `\`${item.source === 'file' ? (item.detail ?? item.label) : item.label}\` `
    setValue((prev) => {
      const merged = prev && !prev.endsWith(' ') ? `${prev} ${snippet}` : `${prev}${snippet}`
      return merged
    })
    setUnifiedOpen(false)
    requestAnimationFrame(() => {
      inputCoreRef.current?.focus()
      inputCoreRef.current?.resize()
    })
  }

  // D68 粘贴引用有效性预览:在既有 handlePaste 之前把剪贴板文本里的 @token / 反引号
  // path 与当前已知文件集比对,结果可见呈现在输入区上方(可关闭);粘贴行为本身零变更。
  const handlePasteWithReferencePreview = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const text = e.clipboardData?.getData('text') ?? ''
    const previews = previewPastedReferences(text, {
      paths: mentionFiles.map((f) => f.path),
      labels: mentionFiles.map((f) => f.name),
    })
    if (previews.length > 0) setPastedRefPreviews(previews)
    // D166:粘贴文本带链接时探测可达性(同 URL 只发一次;粘贴行为本身零变更)
    linkPreview.probeFromPaste(text)
    handlePaste(e)
  }

  const fillInput = (text: string) => {
    setValue(text)
    requestAnimationFrame(() => {
      inputCoreRef.current?.focus()
      inputCoreRef.current?.setSelectionRange(text.length, text.length)
      inputCoreRef.current?.resize()
    })
  }

  const handleTemplateSelect = (content: string) => {
    fillInput(content)
  }

  const handleVoiceTranscript = (text: string) => {
    // P3 #46 阶段3-a 连续语音会话:免手模式开 → 转写段落直接自动发送
    // (说→自动发→自动朗读;发送失败回填输入框由用户手动发)
    if (readHandsFree()) {
      void Promise.resolve(onSend(text)).then((sent) => {
        if (!sent) {
          setValue((prev) => {
            const merged = prev && !prev.endsWith(' ') ? `${prev} ${text}` : `${prev}${text}`
            return merged
          })
          requestAnimationFrame(() => inputCoreRef.current?.resize())
        }
      })
      return
    }
    setValue((prev) => {
      const merged = prev && !prev.endsWith(' ') ? `${prev} ${text}` : `${prev}${text}`
      return merged
    })
    requestAnimationFrame(() => inputCoreRef.current?.resize())
  }

  // D82 就地润色与失败保稿(G-95 重定义):草稿仍由 value 单一持有,
  // 这里只镜像草稿 + 持有相位 / 拒绝 / 重启提示(判定层状态机在 @ihui/shared/chat/prompt-polish)。
  const [polish, setPolish] = React.useState<PromptPolishState>(() => createPolishState(''))
  // 草稿是唯一真相源:value 变化即单向同步进判定层(绝不反向覆盖 value)
  React.useEffect(() => {
    setPolish((prev) => (prev.draft === value ? prev : { ...prev, draft: value }))
  }, [value])
  // 一键润色:空 / 纯空白草稿由判定层直接拒绝(不进入 polishing、不发请求);
  // 失败只回写相位与诊断,草稿字节级不变(保稿);二次失败仍可点「重试」(canRetry 在同处复用)。
  const handlePolish = React.useCallback(async () => {
    const started = beginPolish({ ...polish, draft: value })
    if (started.phase !== 'polishing') {
      // 空草稿被拒:写 rejection 后返回,绝不触碰草稿
      setPolish(started)
      return
    }
    setPolish(started)
    try {
      // 复用既有 /polish 命令文案(chat.cmdPolish)+ 既有 best-of-n 单副本通道(不新建提示词栈)
      const result = await runBestOfN(`${t('cmdPolish')}\n\n${value}`, 1)
      const text = result.candidates[0]?.content ?? ''
      setPolish((prev) => applyPolishResult(prev, { kind: 'succeeded', text, restartReason: null }))
      // 就地改写:成功替换草稿(判定层对空结果另有「不覆盖原稿」守护)
      if (text.trim()) setValue(text)
    } catch (error: unknown) {
      setPolish((prev) =>
        applyPolishResult(prev, {
          kind: 'failed',
          error: error instanceof Error ? error.message : String(error),
          restartReason: polishRestartReasonOf(error),
        }),
      )
    }
  }, [polish, value, t, setValue])

  // 截图入口:Web 无系统级截图 API(Tauri 未暴露截图命令),退化为文件选择,
  // 并提示可直接 Ctrl+V 粘贴剪贴板截图(粘贴链路见 useMessageSend.handlePaste)
  const handleScreenshot = React.useCallback(() => {
    if (isStreaming) return
    fileInputRef.current?.click()
    toast.info(t('screenshotHint'))
  }, [isStreaming, t])

  // 全局快捷键消费者(2026-09-18 用户规则:"这里这么多按钮都重合了 用快捷命令就能呼出使用"):
  // 输入工具栏的 / / @ / 截图 三个独立按钮已移除,改用 use-global-shortcuts.ts 派发的
  // 三个 window CustomEvent 触发等价行为(见 DEFAULT_SHORTCUTS 新增项):
  //   · Ctrl+Shift+/  → open-slash  → 打开 SlashCommandPalette
  //   · Ctrl+Shift+U  → mention-file → 末尾插入 @ 字符 + 打开 FileMentionPopover
  //   · Ctrl+Shift+M  → screenshot  → 复用 handleScreenshot(file 选择器 + toast)
  // 监听挂载在 window:整个 message-input 生命周期内始终可用,不受 textarea 是否聚焦影响
  // (与 ai-side-panel 的 Alt+P 处理一致,均用 window.addEventListener 消费事件)。
  React.useEffect(() => {
    const onOpenSlash = () => {
      if (isStreaming) return
      setSlashOpen(true)
    }
    const onMentionFile = () => {
      if (isStreaming) return
      const next = value.endsWith(' ') || value === '' ? `${value}@` : `${value} @`
      setValue(next)
      setMentionOpen(true)
      requestAnimationFrame(() => {
        inputCoreRef.current?.focus()
        const pos = next.length
        inputCoreRef.current?.setSelectionRange(pos, pos)
        inputCoreRef.current?.resize()
      })
    }
    const onScreenshot = () => {
      handleScreenshot()
    }
    window.addEventListener('global-shortcut:open-slash', onOpenSlash)
    window.addEventListener('global-shortcut:mention-file', onMentionFile)
    window.addEventListener('global-shortcut:screenshot', onScreenshot)
    return () => {
      window.removeEventListener('global-shortcut:open-slash', onOpenSlash)
      window.removeEventListener('global-shortcut:mention-file', onMentionFile)
      window.removeEventListener('global-shortcut:screenshot', onScreenshot)
    }
  }, [isStreaming, value, handleScreenshot])

  // Ctrl+Shift+J 任务进度面板(2026-11-04 第四轮):监听已抽成 AgentProgressShortcutHost
  // 组件(下方 JSX 里常驻挂载),本文件不再自持 keydown 监听 —— 单测可直接渲染该宿主,
  // 不必为一个 5 行快捷键把整条 message-input 依赖链搬进测试环境。

  // 手动压缩上下文(2026-09-02 立):点击触发 POST /api/chat/compact
  // D117(2026-09-27):实现抽到 use-chat/manual-compact.ts 的 runManualCompact 单一实现,
  // /compact 斜杠命令复用同一函数;此处只保留按钮 loading 态与流式守卫。
  const [compacting, setCompacting] = React.useState(false)
  const handleCompact = React.useCallback(async () => {
    const id = chatStore.getState().conversationId
    if (!id || compacting || isStreaming) return
    setCompacting(true)
    try {
      await runManualCompact(id, t)
    } finally {
      setCompacting(false)
    }
  }, [compacting, isStreaming, t, chatStore])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>, localComposing = false) => {
    // G-862 IME 组合守卫**必须在 contextSelector 之前**。原先它落在
    // `contextSelector.handleKeyDown(e)` 之后(只在 ↑↓ 历史那档的条件下被读到),
    // 于是中文输入法候选窗开着时按 Enter、且 # 面板有匹配项:第一行先被
    // contextSelector 消费成"选中",守卫根本没机会跑 ⇒ 行为变成"选中"而非
    // "发送/保留候选"。两条腿取或(事件腿 nativeEvent.isComposing ‖ 本地腿
    // localComposing —— 后者由 WebInputCore 的 compositionstart/end 经 onKeyDown
    // 第二参透传,住在子组件 state 里,外部单腿读事件腿会在"候选窗已关、
    // compositionend 未落"那一次 keydown 上漏判)。
    // 放在最前面 = 组合期整段键盘交还输入法,面板与提交都不得消费。
    if (e.nativeEvent.isComposing || localComposing) return
    // W20 九类 # 上下文选择器:键盘导航(↑/↓/Enter/Tab/Esc)前置拦截,消费则短路
    if (contextSelector.handleKeyDown(e)) return
    // G-816019:此处刻意**没有**外部 Enter 提交支 —— 本地 composition 腿住在 WebInputCore
    // 的 state 里,外部 handler 取不到;外部若自判提交就是单腿判定,"候选窗已关、
    // compositionend 未落"的边界会把半截中文发出去。Enter 提交完全交内部裁决
    // (shouldSubmitOnEnter 双腿判据,经 onSend={submitAndDismissLinkPreview} 同一出口),
    // 本 handler 只留 ↑↓ 历史 / Shift+Tab / Esc 三类与 Enter 无关的分支。
    // D36 会话内输入历史上翻(遵循统一工程规范):
    // ↑ 回填上一条发送文本 / ↓ 返回原始草稿;斜杠 / 提及面板打开时不抢(让面板用 ↑/↓)。
    // 未消费(草稿态 ↓ / 多行非首行 ↑)时不 preventDefault,交还 textarea 默认光标移动。
    if (
      (e.key === 'ArrowUp' || e.key === 'ArrowDown') &&
      !slashOpen &&
      !mentionOpen &&
      !e.nativeEvent.isComposing
    ) {
      const handled = promptHistory.handleArrowKey(e, { value })
      if (handled) {
        e.preventDefault()
        return
      }
    }
    // Shift+Tab 全局循环切权限模式(2026-07-25 深化,深度遵循统一工程规范)
    // - 斜杠面板/提及面板打开时不抢(让面板用 Tab)
    // - 阻止默认焦点切换(浏览器默认 Shift+Tab 是反向 focus)
    // - 即使 textarea 内有输入也直接切换(Codex 行为:全局生效,非 textarea 局部)
    if (e.key === 'Tab' && e.shiftKey && !slashOpen && !mentionOpen) {
      e.preventDefault()
      void cyclePermissionMode()
    }
    // Esc 清空草稿(2026-07-31 对齐 主流 AI IDE):
    // - 斜杠/提及面板打开时 Esc 由面板自己处理(不清空)
    // - 流式生成中禁用(避免误清下一条草稿)
    // - 有内容时清空并 resize textarea 高度
    if (e.key === 'Escape' && !slashOpen && !mentionOpen && !isStreaming && value.length > 0) {
      e.preventDefault()
      setValue('')
      requestAnimationFrame(() => inputCoreRef.current?.resize())
    }
  }

  // W27:队列条目「取消」—— 移除该条并把文本退回主输入框(已有内容则换行拼接)
  const handleQueueRemove = (i: number) => {
    const item = pendingMessages[i]
    if (!item) return
    removePendingMessage(i)
    setValue((prev) => refillDraftAfterWithdraw(prev, item.text))
    requestAnimationFrame(() => inputCoreRef.current?.resize())
  }

  // D38 起:侧问队列的「删除/立即补答」入口由 QueueInteractionBar 的 undo 与
  // interruptAndRun 两动词承担,故删去 D28 的两个本地 handler(不留第二条移除路径)。
  // D38「打断并执行」:计划由判定层产出(只含 stopFirst/thenRun),停流走 W2 既有 onStop
  // (abortRef.abort 链),取队首走 store 的 interruptAndRun —— 与 shiftSideQuestion 同为
  // queue[0] 读取路径,宿主与组件都不写第三种队首语义。
  const handleInterruptAndRun = React.useCallback(
    (plan: { readonly stopFirst: boolean; readonly thenRun: string | null }) => {
      if (!conversationId || !plan.thenRun) return
      if (plan.stopFirst) onStop()
      const head = chatStore.getState().interruptAndRun(conversationId)
      // G-171b:「打断并执行」的补答同样是队列项 → 带 id 落终态台账
      if (head && head.id === plan.thenRun) answerWithToast(head.text, head.id)
    },
    // answerWithToast 是 useCallback 稳定引用,列入依赖防闭包读旧 conversationId
    [conversationId, onStop, answerWithToast, chatStore],
  )

  // #18 流式中输入框保持可输入(2026-07-25 立):流式中 textarea 不再 disabled,用户可输入下一条消息草稿(遵循统一工程规范)。
  // 发送按钮已移入 WebInputCore(由 !isStreaming 守门,流式中显示 Stop 按钮)。
  // 流式占位符(2026-07-25 立,2026-07-29 简化):直接读 i18n key,5 语言文件齐备;末尾省略号统一加 "…" 提示持续生成。
  const streamingHint = t('streamingIndicatorHint')
  const effectivePlaceholder = isStreaming ? `${streamingHint}…` : placeholder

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
        <HighRiskWarningBanner />
        {/* 任务进度常驻状态条:此刻最该被看到的动态信息(流式时自动展开明细,空闲时零占位) */}
        <TaskStatusBar />
        {/* A 节单状态槽(2026-09-30 深度对齐二轮):断连/下行告警/MCP/润色保稿/diff 意见/
            额度 六源按优先级只展开一条,其余折叠 +N 徽章弹层;全 inactive 整体不渲染。
            高风险横幅与任务条是行动号召,保持槽外独立。 */}
        <InputStatusSlot
          isStreaming={isStreaming}
          threadId={conversationId}
          polish={polish}
          onPolishRetry={handlePolish}
        />
        {/* 统一上下文容器(2026-09-30 深度对齐二轮):引用卡 / 已选工具卡 / 引用回复条 /
            提及 chips / 粘贴预览条 / 输入队列收进一个分组,间距由容器统一接管;
            全空时整体不渲染零占位。状态类通知不进容器(走下方状态区)。 */}
        <ContextChipsRow
          references={allReferences}
          onRemoveReference={handleRemoveReference}
          onRetryReference={retryReference}
          onAnnotateReference={setAnnotateTargetId}
          onReviseReference={handleReviseReference}
          tools={selectedToolItems}
          onRemoveTool={removeSelectedTool}
          quoted={quotedMessage}
          onClearQuoted={() => setQuotedMessage(null)}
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
        <ImageAnnotator
          open={annotateTarget !== null}
          imageUrl={annotateTarget?.thumbnail ?? null}
          onClose={() => setAnnotateTargetId(null)}
          onApply={handleApplyAnnotation}
        />
        {/* 对话侧「AI 修订」对话框:附件卡点魔棒 → 带输入区正文自动出一版修订稿,
            双栏 diff / 逐处接受驳回 / 导出都复用文档中心那一份 AiRevisionPanel */}
        <ChatRevisionDialog
          request={chatRevisionRequest}
          onClose={() => useChatDocRevisionStore.getState().close()}
        />
        {/* D166 链接预览卡(2026-10-02 接线):粘贴 URL 的可达性三态提示 —— 竞品
            previewLoading / previewUnavailable 之外补"未判定"态(需登录/超时/内网,
            未判定 ≠ 读不到)。未探测/已关闭时零占位;发送或点 × 关闭。 */}
        <LinkPreviewCard preview={linkPreview.preview} onDismiss={linkPreview.reset} />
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
        <AgentNoticeBar />
        {/* 2026-11-26:浏览器检查点在对话输入区提示,补 TRAE 文章「在对话里提示确认」。 */}
        <BrowserCheckpointNotice />
        {/* D06(2026-10-27 装车)审查对象选择条:票面三类目标(未提交 diff / 指定分支 /
            指定 commit)+ 文件/片段两档补充。与 InputNoticeBanner 同区(输入框上方),
            只在 review 模式渲染;摘掉这一行 ⇒ `review-target-wiring.test.tsx` 的挂载判据红。 */}
        <ReviewTargetSelector
          visible={reviewSelection !== null || value.trimStart().startsWith('/review')}
          selection={reviewSelection}
          onChange={setReviewSelection}
          data-testid="review-target-selector"
        />{' '}
        <div ref={inputAreaRef} className="relative">
          <FileMentionPopover
            files={mentionFiles}
            open={mentionOpen}
            anchorRef={inputAreaRef}
            onSelect={mentionWiring.applyAtSelection}
            onClose={() => setMentionOpen(false)}
          />
          {/* W20 九类 # 上下文选择器浮层(2026-09-14 立,对齐统一规范):键盘导航在 textarea 层 */}
          <ContextSelectorPopover
            open={contextSelector.open}
            query={contextSelector.query}
            filtered={contextSelector.filtered}
            activeIndex={contextSelector.activeIndex}
            anchorRef={inputAreaRef}
            onHover={contextSelector.setActiveIndex}
            onSelect={contextSelector.select}
          />
          {/* D68 统一多源建议面板:六源(任务/技能/插件/连接器/Agent/文件)聚合为单一建议面。
              上方 @ / # / 斜杠 三个旧浮层挂载一律保留(硬验收「旧三浮层入口不回归」)。 */}
          <UnifiedSuggestionPanel
            open={unifiedOpen}
            anchorRef={inputAreaRef}
            onClose={() => setUnifiedOpen(false)}
            states={unifiedSuggestions.states}
            onSelect={handleUnifiedSelect}
            onRetry={unifiedSuggestions.retry}
            capRejected={unifiedCapRejected}
          />
          {/* 极简风格输入容器:textarea 主区 + 底部工具栏。拖拽文件时高亮边框。
              2026-11-23 用户定档(三端统一):静息不画描边,只留填充底;聚焦才出现一圈
              1px 墨档(亮纯黑 / 暗纯白)。描边色由 .ai-input-shell* 语义类在 globals.css
              里给(见该处注释),此处只留结构类。*/}
          <div
            onDragOver={handleDragOverWithConversation}
            onDragLeave={handleDragLeaveWithConversation}
            onDrop={handleDropWithConversation}
            className={cn(
              // 聚焦反馈由 .ai-input-shell--idle:focus-within 给一圈墨档边框;
              // 这里不再挂 ring/shadow 工具类,避免和内层 textarea 叠成第二层。
              'ai-input-shell flex flex-col rounded-xl border bg-card transition-[border-color,box-shadow] duration-200',
              // 互斥的边框逻辑:拖拽(文件或会话) > 高风险 > 默认。
              // 拖拽分支的 ring-2 有专属视觉,聚焦不覆盖它;高风险分支只留脉冲,
              // 不叠琥珀 glow(2026-10-20 用户定档:全项目禁止橙色描边,
              // 风险信号由 animate-pulse-soft 独占承担)。
              isDragOver || isConvDragOver
                ? 'ai-input-shell--dragging ring-2 ring-stroke-focus/20'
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
                {/* "添加"下拉菜单(2026-07-25 终极整合,2026-07-30 提取到 AddMenuPopover 子组件)
                  行为零变更:关闭时重置 menu 态 / disabled 状态 / 所有回调透传 */}
                <AddMenuPopover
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
                        state={polish}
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
                  /* 2026-11-04 第二轮收敛:权限 / 模式 / Agent 提到 + 菜单第一层
                     (composer-quick-settings),点 + 后再点一次即打开各自面板(2 击)。
                     第四轮修订:流式「中途引导 / 打断并发送」已回到底栏 send cluster
                     (与 Stop 并列三枚,1 击可达),菜单第一层只留三枚设置行;
                     低频项(任务进度 / 上下文环 / 语音转文字 / 语音笔记)仍在
                     「更多工具」抽屉(3 击)。 */
                  primaryMenuItems={
                    <div className="flex w-full min-w-0 flex-col gap-1">
                      {/* 第四轮(2026-11-04):流式动作已回到底栏 send cluster ——
                          原「+ 菜单第一层 2 击」的副本整体移除。同一 testid 若在菜单与
                          底栏各挂一处,Playwright strict mode 会因多元素解析直接报错;
                          产品上也不允许同一动作出现两个入口却分属两种击数。 */}
                      {/* 第三轮(2026-11-04):三枚控件统一为纵向设置行,不再并排成
                          「迷你工具栏」(图标块 / 灰胶囊 / 描边胶囊三种形态混排) */}
                      <div className="flex flex-col gap-0.5" data-testid="composer-quick-controls">
                        <PermissionModePopover
                          disabled={isStreaming}
                          onExplainMode={(mode) => setInfoMode(mode)}
                          variant="row"
                        />
                        <AgentPicker variant="row" />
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
                      {/* 2026-11-04 第四轮:Steer / 打断并发送 已回到底栏 send cluster
                          (与 Stop 并列三枚 32px 方按钮,1 击可达)。抽屉只留低频项
                          (任务进度 / 上下文环 / 语音转文字 / 语音笔记)。 */}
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
              <SlashCommandPalette
                commands={slashCommands}
                onSelect={handleCommandSelect}
                onSelectArgs={handleCommandArgsSelect}
                open={slashOpen}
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
              <input
                ref={fileInputRef}
                type="file"
                // G-833:accept 不再写死串 —— 由 use-message-references 的 UPLOADABLE_EXTENSIONS
                // 唯一白名单派生(CHAT_ATTACHMENT_ACCEPT),两处漂移即消除;拖拽/粘贴路径的
                // 同口径校验(浏览器 accept 可被拖拽绕过)已由 screenAttachmentFiles 三档判据兜住
                accept={CHAT_ATTACHMENT_ACCEPT}
                multiple
                onChange={handleFileInputChange}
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
                  <RealtimeVoiceButton disabled={isStreaming} />
                  {/* 模型选择器 + 顶部推理强度卡片(2026-11-20 用户定档):D130 第三轴由弹层
                    **底栏**上移到弹层**顶部**,样式为"模型名 + 当前档位 + 紫色滑轨"一枚卡片。
                    D130 守门判据要求 <ReasoningEffortInputAxis model={model} 挂载行留在本文件,
                    header 节点即该挂载点 —— 摘掉它档位就永远进不了请求(测试①③) */}
                  <ModelSelector
                    value={model}
                    onChange={onModelChange}
                    label={modelLabel}
                    autoResolvedModel={autoResolvedModel}
                    menuOpen={modelMenuOpen}
                    onMenuOpenChange={setModelMenuOpen}
                    header={({ refreshModels, refreshingModels }) => (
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
                    )}
                    footer={
                      <>
                        {/* 高级参数入口(P1-7,2026-09-13):temperature/top_p/top_k/max_tokens +
                          自定义 system prompt,会话级持久化,随请求下发 LLM 网关。
                          2026-11-15:先关模型弹层再开面板(面板挂在本组件,不挂在菜单里)。 */}
                        <SamplingParamsButton
                          disabled={isStreaming}
                          onOpen={() => {
                            setModelMenuOpen(false)
                            setSamplingOpen(true)
                          }}
                        />
                      </>
                    }
                  />
                  <SamplingParamsPanel open={samplingOpen} onOpenChange={setSamplingOpen} />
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
      <FullAccessConfirmBridge />
      {/* Ctrl+Shift+J 任务进度面板的全局监听宿主(2026-11-04 第四轮):
          必须常驻且全应用只挂这一处;两处同时挂载会把一次按键 toggle 成两次。 */}
      <AgentProgressShortcutHost />
      {/* D117:/diff 会话改动总览弹窗(全局单实例) */}
      <SessionDiffDialog />
      {/* 权限模式快捷键帮助面板(2026-07-25 深化,深度对齐统一规范):
          - ? 键(Shift+/)全局唤起/关闭,由本组件内 useEffect 监听
          - 排除 textarea/input/contenteditable 内,用户打字不误触
          - 3 分组:模式切换 / 高风险护栏 / 撤销与审计 */}
      <PermissionShortcutsModal open={shortcutsOpen} onClose={closeShortcuts} />
      {/* 权限模式详细说明 modal(2026-07-25 深化,可解释性增强):
          - 只在高风险模式(bypass-permissions)显示 ⓘ 按钮时唤起
          - 4 条该模式详细行为 bullet,底部"知道了"关闭 */}
      <PermissionModeInfoModal mode={infoMode} onClose={() => setInfoMode(null)} />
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

export default MessageInput
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
