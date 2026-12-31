// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { toUserFriendlyMessage } from '@ihui/shared/utils/error-messages'
import type { WebInputCoreHandle } from './web-input-core'
import * as React from 'react'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'

import type { ChatAttachmentInput } from '@ihui/types'

import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import { appendHudAsk, takePendingHudAskRequest } from '@/lib/desktop-hud-ask'
import { runDesktopHudAction } from '@/lib/desktop-hud-voice'
import { isTauri } from '@/lib/tauri-bridge'
import {
  matchesVoiceDraftSnapshot,
  VOICE_DRAFT_CONSUME_EVENT,
  VOICE_DRAFT_QUERY_EVENT,
  type VoiceDraftConsumeDetail,
  type VoiceDraftQueryDetail,
} from '@/lib/realtime-voice-draft'
import { MENU_ITEM_CLASS, MENU_ITEM_ICON_CLASS } from '@/lib/menu-item'

import { readHandsFree } from '@/components/chat/voice-stream-speaker'

import type { SelectedToolItem } from '@/components/chat/selected-tools-panel'

import { usePaneMentionStore } from '@/stores/context-mention'
import { useMentionWiring } from '@/hooks/use-mention-wiring'
// D68 统一多源建议面板(2026-09-26):六源聚合 + 逐源来源标注 + 部分失败三句降级 +
// 粘贴引用有效性预览;"旧三浮层入口不回归"为硬验收,FileMentionPopover /
// ContextSelectorPopover / SlashCommandPalette 的挂载与触发一律原样保留。

import {
  capReferences,
  previewPastedReferences,
  type PastedReferencePreview,
  type UnifiedSuggestionItem,
} from '@/components/chat/unified-suggestion-sources'
import { useUnifiedSuggestions } from '@/hooks/use-unified-suggestions'
import { isHighRiskPermissionMode } from '@/components/ai/permission-mode-utils'

// D130(2026-09-30 立):推理强度第三轴 —— 输入区的档位控件。摘掉下面 JSX 里那一行挂载,
// 档位就永远进不了请求(展示件、store、发送链全都还在,typecheck/lint 一路绿),
//  apps/web/src/components/chat/__tests__/reasoning-effort-axis-mount.test.tsx 的①③正是守这一行。

// D117(2026-09-27):/diff 会话改动总览弹窗(全局单实例,useSessionDiffStore 驱动)

// D06 审查对象选择器(2026-10-27 装车):选择条 + 发送正文判定。此前两个文件只有测试引用
// (生产面零引用 = 票面「审查对象选择器」格未装车),装车点在下方 JSX 与 submitAndDismissLinkPreview。

import {
  isReviewSelectionReady,
  type ReviewSourceSelection,
} from '@/components/chat/review-context'
import { planReviewSend } from '@/components/chat/review-target-send'
import { runManualCompact } from '@/hooks/use-chat/manual-compact'
// P3 #30 diff 意见条 / D154 MCP 状态行(2026-09-30 起)由 InputStatusSlot 统一按优先级挂载
// 任务进度常驻状态条:输入框上方动态显示"在做什么 / 第几步 / 改了多少文件",plan_updated 驱动

// D124(G-238):发送前位图标注 —— 图片附件可进 canvas 标注编辑器,结果回填为新附件
import { dataUrlToFile } from '@/lib/image-data-url'

import { useSlashCommands } from '@/hooks/use-slash-commands'
import { usePermissionModeCycle } from '@/hooks/use-permission-mode-cycle'
import { useSlashAction } from '@/hooks/use-slash-action'
import {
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

import { useAgentMdReference, AGENT_REF_PREFIX } from '@/hooks/use-agent-md-reference'
import { useMessageSend } from '@/hooks/use-message-send'
// D166 链接预览(承 V4 §9.4③):粘贴 http(s) 链接的发送前可达性提示卡
import { useLinkPreview } from '@/hooks/use-link-preview'

import { peekInitialDraft, usePromptDrafts } from '@/hooks/use-prompt-drafts'
import { getChatDraftStorage } from '@/lib/chat-draft-storage'
import { usePromptHistory } from '@/hooks/use-prompt-history'
import { useMentionFiles, useAiSkills } from '@/hooks/use-lazy-resource-hooks'
import type { WorkspacePermissionMode } from '@ihui/api-client/endpoints/workspace'

import { toast } from '@/components/common'
// 纸飞机发送键 → 新用户气泡的飞行动效（Web 唯一实现；找不到气泡/减弱动态时静默跳过）
import { playSendPlaneFlight } from '@/components/chat/send-plane-flight'
// 票60 步序二(2026-10-18):消费面按窗格寻址 —— 无 ChatPaneProvider 时恒回落单例
// useChatStore,行为零变化;窗格挂载(发送链路窗格化后)即读独立实例
import { matchesPaneEvent, useOptionalPaneId, usePaneChatStore } from '@/stores/chat-pane-context'
import { answerSideQuestion } from '@/hooks/use-chat/slash-commands'
// D38 队列语义完整交互(G-42):交互条只做展示与回调上抛,许可判定一律走 D69 的
// queueInteractionPerms(与本文件下方 queueCtx 同一对象),动作落 store 的四个新 action。

// D75 侧任务生命周期最小真实腿(2026-11-01 装车):卡片不取数,task/onAction 由本宿主注入;
// 过期与清理判据一律走 @ihui/shared/chat/side-task-lifecycle(端内不重算 TTL)。

import { sideTaskFromQueueItem } from '@/lib/side-task-projection'
import {
  needsCloseConfirm,
  type CleanedSideTaskEntry,
  type SideTaskAction,
} from '@ihui/shared/chat/side-task-lifecycle'
// V3 #69 额度条 / D155 下行告警条 / D131 连接状态位(2026-09-30 起)由 InputStatusSlot 统一挂载

// Runtime 插话能力声明的**唯一回落判点**(未声明 ⇒ false,与写死 false 同形)
import { resolveInterjectionSupport } from '@/hooks/use-chat/runtime-capabilities'
// G-171a:审批待决事实源(turn-status-line 的 waitingConfirm 同一位,不另取数)
import { useToolApprovalPending } from '@/components/ai/tool-approval-helpers'
import {
  planQueuedSteer,
  refillDraftAfterWithdraw,
  steerCapabilityOf,
} from '@ihui/shared/chat/steer-admission'
import { INPUT_NOTICES_NAMESPACE } from '@ihui/shared/chat/input-notices'
import { followUpAutoFlushAllowed, QUEUE_OPS_NAMESPACE } from '@ihui/shared/chat/queue-interactions'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useFileHandoffStore } from '@/stores/file-handoff'
import { useChatDocRevisionStore } from '@/stores/chat-doc-revision'

import { getMessages, steerChatStream } from '@ihui/api-client'
// 插件目录(约 100KB 静态数据)只用于还原已选工具的名称/连接器标记,首屏未选工具时不需要;
// 改为选中工具后再按需加载,避免整套目录进入全站首屏核心包。
// 连接器能力的虚拟 pluginId(2026-11-25 立,同日扩写):与 use-chat/tool-config.ts 的
// PLUGIN_ID_TO_TOOLS['connectors-readonly'] 一一对应;挂载后 mergeAgentTools 会并入
// connector_capabilities/connector_call_read(只读)+ connector_write_capabilities/
// connector_call_write(写,后端判 high 走审批)。ID 字面量保留兼容已存会话状态,
// 语义已含读写;改名须两处同步。

export const CONNECTORS_TOOL_ID = 'connectors-readonly'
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
import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'

/** D82:从失败对象里取「需重启生效」原因码。后端未给则 null —— **不臆造**重启提示。 */
function polishRestartReasonOf(error: unknown): string | null {
  const code = (error as { code?: unknown } | null)?.code
  return typeof code === 'string' ? code : null
}

interface PromptPolishEntryProps {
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
      <Button
        variant="ghost"
        size="sm"
        type="button"
        role="menuitem"
        data-testid="prompt-polish-entry"
        data-polish-phase={state.phase}
        data-polish-key={polishPhaseKey(state.phase)}
        data-polish-disabled-reason={disabledReason}
        disabled={disabled === true || busy || emptyDraft}
        onClick={onPolish}
        aria-label={t('ariaLabel')}
        className="w-full justify-start gap-2 text-left"
      >
        <PromptPolishIcon className={MENU_ITEM_ICON_CLASS} aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{t('entryLabel')}</span>
        <span className="shrink-0 text-size-badge text-muted-foreground">
          {phaseLabel[state.phase]}
        </span>
      </Button>
    )
  }
  return (
    <Tooltip content={`${t('entryLabel')} · ${phaseLabel[state.phase]}`}>
      <span className="inline-flex">
        <Button
          variant="ghost"
          size="xs"
          type="button"
          data-testid="prompt-polish-entry"
          data-polish-phase={state.phase}
          data-polish-key={polishPhaseKey(state.phase)}
          data-polish-disabled-reason={disabledReason}
          disabled={disabled === true || busy || emptyDraft}
          onClick={onPolish}
          aria-label={t('ariaLabel')}
          className="shrink-0 gap-1 text-label"
        >
          <PromptPolishIcon className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t('entryLabel')}</span>
        </Button>
      </span>
    </Tooltip>
  )
}

// 通用五连提示词模板按钮及其数据链路已于 2026-12-27 删除;
// 斜杠命令仍由 useSlashAction 提供,组件内不再持有模板快捷按钮常量。
// DANGEROUS_PATTERN_KEY 已提取到 useMessageSend hook(2026-07-30)。
// mimeToLabel / useMentionFiles / useAiSkills 已提取到 use-lazy-resource-hooks(2026-07-30)。

export interface MessageInputProps {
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
  /**
   * 右侧模型位自定义槽（2026-12-16）：总管对话用它换成「自动/快档/强档」档位选择器，
   * 与人格设置共用同一份 modelTier，不再让通用模型下拉的 per-turn 覆盖和档位设置打架。
   * 不传 = 默认的 `<ModelSelector>`；下方 `<ReasoningEffortInputAxis model={model}>` 的挂载行
   * 必须保留（D130 守门），换槽只换外面这枚选择器。
   */
  modelSlot?: React.ReactNode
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

export function useMessageInputController(props: MessageInputProps) {
  const { onSend, onStop, isStreaming, placeholder, focusOnMount } = props

  const t = useTranslations('chat')

  const tNav = useTranslations('nav')

  const voiceCompanionId = React.useId()

  const tq = useTranslations(QUEUE_OPS_NAMESPACE)
  const tn = useTranslations(INPUT_NOTICES_NAMESPACE)

  const chatStore = usePaneChatStore()

  const paneId = useOptionalPaneId()

  const router = useRouter()

  const { shortcutsOpen, closeShortcuts, cyclePermissionMode } = usePermissionModeCycle()

  const activeWorkspace = useAiPanelStore((s) => s.activeWorkspace)

  const activeWorkspaceMode = activeWorkspace?.mode

  const isHighRisk = isHighRiskPermissionMode(activeWorkspaceMode)

  const conversationId = chatStore((s) => s.conversationId)

  const draftKey = conversationId ? `chat:draft:${conversationId}` : 'chat:draft'

  const [value, setValue] = React.useState('')

  React.useEffect(() => {
    const convId = chatStore.getState().conversationId
    const draft = peekInitialDraft(convId ? `chat:draft:${convId}` : 'chat:draft')
    if (draft) setValue(draft)
    // chatStore 是模块级单例(引用稳定),列进依赖只为满足 exhaustive-deps;仍只跑一次。
  }, [chatStore])

  const [slashOpen, setSlashOpen] = React.useState(false)

  const [mentionOpen, setMentionOpen] = React.useState(false)

  const tSuggest = useTranslations('unifiedSuggestion')

  const [unifiedOpen, setUnifiedOpen] = React.useState(false)

  const [unifiedCapRejected, setUnifiedCapRejected] = React.useState(false)

  const [pastedRefPreviews, setPastedRefPreviews] = React.useState<PastedReferencePreview[]>([])

  const linkPreview = useLinkPreview()

  const [reviewSelection, setReviewSelection] = React.useState<ReviewSourceSelection | null>(null)

  const unifiedAddedIdsRef = React.useRef<Set<string>>(new Set())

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

  const autoSendAfterReference = React.useRef<string | null>(null)

  const referencesBeforeAutoSend = React.useRef(references.length)

  const agentMdRefs = useAgentMdReference()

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

  const handleRemoveLastAttachment = React.useCallback(() => {
    const last = references[references.length - 1]
    if (!last) return false
    removeReference(last.id)
    return true
  }, [references, removeReference])

  const handleReviseReference = React.useCallback(
    (id: string) => {
      const file = getPendingFile(id)
      if (!file) return
      useChatDocRevisionStore.getState().open(file, value)
    },
    [getPendingFile, value],
  )

  const chatRevisionRequest = useChatDocRevisionStore((s) => s.request)

  const [annotateTargetId, setAnnotateTargetId] = React.useState<string | null>(null)

  const annotateTarget = React.useMemo(
    () => (annotateTargetId ? (references.find((r) => r.id === annotateTargetId) ?? null) : null),
    [annotateTargetId, references],
  )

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

  const inputCoreRef = React.useRef<WebInputCoreHandle>(null)

  // 桌面协作条 HUD 未命中本地口令时,把原话放进根窗格输入框(默认不自动发送,用户可改再发);
  // 待命打字开场传 autoSend=true 时复用既有 draftInput+draftAutoSend 自动发送 effect,不另造提交链。
  React.useEffect(() => {
    if (!matchesPaneEvent(null, paneId)) return
    const applyHudAsk = (raw: string, autoSend = false) => {
      const next = raw.trim()
      if (!next) return
      if (autoSend) {
        chatStore.setState({ draftInput: next, draftAutoSend: true })
        return
      }
      setValue((prev) => appendHudAsk(prev, next))
      requestAnimationFrame(() => {
        inputCoreRef.current?.focus()
        inputCoreRef.current?.resize()
      })
    }
    const onHudAsk = (event: Event) => {
      const detail = (
        event as CustomEvent<{ text?: string; paneId?: string | null; autoSend?: boolean }>
      ).detail
      if (!matchesPaneEvent(detail?.paneId, paneId)) return
      applyHudAsk(detail?.text ?? '', detail?.autoSend === true)
    }
    window.addEventListener('ihui:hud-ask', onHudAsk as EventListener)
    const pending = takePendingHudAskRequest()
    if (pending) applyHudAsk(pending.text, pending.autoSend)
    return () => window.removeEventListener('ihui:hud-ask', onHudAsk as EventListener)
  }, [paneId, chatStore])

  // 语音胶囊←主输入框草稿:查询只读回填;语音文字回合发送成功后再按窗格+原文核对清空(迁走草稿)。
  React.useEffect(() => {
    const onVoiceDraftQuery = (event: Event) => {
      const detail = (event as CustomEvent<VoiceDraftQueryDetail>).detail
      if (!matchesPaneEvent(detail?.paneId, paneId)) return
      const next = value.trim()
      if (next) detail?.onDraft?.(next)
    }
    const onVoiceDraftConsume = (event: Event) => {
      const detail = (event as CustomEvent<VoiceDraftConsumeDetail>).detail
      if (!matchesPaneEvent(detail?.paneId, paneId)) return
      if (!matchesVoiceDraftSnapshot(value, detail?.expectedText ?? '')) return
      setValue('')
      detail?.onConsumed?.()
      requestAnimationFrame(() => inputCoreRef.current?.resize())
    }
    window.addEventListener(VOICE_DRAFT_QUERY_EVENT, onVoiceDraftQuery as EventListener)
    window.addEventListener(VOICE_DRAFT_CONSUME_EVENT, onVoiceDraftConsume as EventListener)
    return () => {
      window.removeEventListener(VOICE_DRAFT_QUERY_EVENT, onVoiceDraftQuery as EventListener)
      window.removeEventListener(VOICE_DRAFT_CONSUME_EVENT, onVoiceDraftConsume as EventListener)
    }
  }, [paneId, value])

  React.useEffect(() => {
    if (!focusOnMount) return
    const frame = window.requestAnimationFrame(() => inputCoreRef.current?.focus())
    return () => window.cancelAnimationFrame(frame)
  }, [focusOnMount])

  const mentionWiring = useMentionWiring({ setValue, inputRef: inputCoreRef })

  const mentionStore = usePaneMentionStore()

  const hasMentions = mentionStore((s) => s.mentions.length > 0)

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

  const awaitingApproval = useToolApprovalPending()

  // 主输入区容器：发送时只从当前输入框内定位发送键，避免页面存在多个输入卡时
  // 纸飞机从别的输入框起飞（如 AI 总管面板/抽屉同时可见）。
  const inputAreaRef = React.useRef<HTMLDivElement>(null)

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
    guidePendingMessage,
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

  const submitAndDismissLinkPreview = (overrideValue?: string): Promise<void> => {
    const base = overrideValue ?? value
    const plan = planReviewSend(base, reviewSelection, reviewTargetReady)
    // 在 submit 之前同步拍下“已存在的用户气泡”快照并起飞：等新气泡挂载后飞向它
    if (base.trim() && !/^\/(?:side|btw)\b/i.test(base.trim())) {
      const localSendButton = inputAreaRef.current?.querySelector<HTMLElement>('.ihui-send-action')
      playSendPlaneFlight({ from: localSendButton })
    }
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

  const contextSelector = useContextSelector({
    value,
    setValue,
    inputRef: inputCoreRef,
    onSelect: mentionWiring.addMention,
  })

  const { aiSkills, skillsLoading } = useAiSkills(slashOpen)

  const { mentionFiles } = useMentionFiles(mentionOpen || unifiedOpen)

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

  const [addMenuOpen, setAddMenuOpen] = React.useState(false)

  const [modelMenuOpen, setModelMenuOpen] = React.useState(false)

  const [samplingOpen, setSamplingOpen] = React.useState(false)

  const [addMenuMode, setAddMenuMode] = React.useState<'menu' | 'skill' | 'voice' | 'tools'>('menu')

  const sideQueue = chatStore((s) =>
    conversationId ? s.sideQueueByConversation[conversationId] : undefined,
  )

  const queuePaused = chatStore((s) => {
    if (!conversationId) return null
    const pauseMap = s.capacityQueuePausedByConversation
    if (pauseMap === null || pauseMap === undefined) return null
    return pauseMap[conversationId] === true
  })

  const sideTask = React.useMemo(() => {
    const bucket = sideQueue ?? []
    const last = bucket[bucket.length - 1]
    return last ? sideTaskFromQueueItem(last) : null
  }, [sideQueue])

  const [sideTaskConfirmOpen, setSideTaskConfirmOpen] = React.useState(false)

  const [cleanedSideTasks, setCleanedSideTasks] = React.useState<CleanedSideTaskEntry[]>([])

  const runtimeInterjection = chatStore((s) => s.runtimeInterjection)

  const runtimeSupportsInterjection = resolveInterjectionSupport(runtimeInterjection)

  const [editQueueDrift, setEditQueueDrift] = React.useState(false)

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
              error: toUserFriendlyMessage(error),
            }),
          )
        })
    },
    [t, conversationId, chatStore],
  )

  const answerCurrentSideQuestion = React.useCallback(() => {
    if (!conversationId) return
    const item = chatStore.getState().peekPendingSideQuestion(conversationId)
    if (item) answerWithToast(item.text, item.id)
  }, [conversationId, chatStore, answerWithToast])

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

  usePromptDrafts({
    draftKey,
    value,
    setValue,
    onRestored: React.useCallback(() => {
      requestAnimationFrame(() => inputCoreRef.current?.resize())
    }, []),
  })

  const draftInput = chatStore((s) => s.draftInput)

  const clearDraftInput = chatStore((s) => s.clearDraftInput)

  const draftAutoSend = chatStore((s) => s.draftAutoSend)

  const clearDraftAutoSend = chatStore((s) => s.clearDraftAutoSend)

  const selectedToolsIds = chatStore((s) => s.selectedTools)

  const removeSelectedTool = chatStore((s) => s.removeSelectedTool)

  const quotedMessage = chatStore((s) => s.quotedMessage)

  const setQuotedMessage = chatStore((s) => s.setQuotedMessage)

  const workspaceContext = chatStore((s) => s.workspaceContext)

  const setWorkspaceContext = chatStore((s) => s.setWorkspaceContext)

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
          t('selectionActions.attachmentLimitReached', {
            limit: CHAT_ATTACHMENT_MAX_FILES,
          }),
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
            t('selectionActions.attachmentLimitReached', {
              limit: CHAT_ATTACHMENT_MAX_FILES,
            }),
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
        const refTitle = plainTitleText(conv.title ?? '') ?? t('sessionFallbackTitle')
        void (async () => {
          try {
            const result = await getMessages(conv.id, {
              direction: 'initial',
              pageSize: 50,
            })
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

  const refsReady = canSendReferences(references).canSend

  const reviewTargetReady = isReviewSelectionReady(reviewSelection)

  const canSend = (value.trim().length > 0 || reviewTargetReady) && refsReady

  const [skillInvokeSkill, setSkillInvokeSkill] = React.useState<AiSkillMeta | null>(null)

  const [skillInvokeResult, setSkillInvokeResult] = React.useState<AiSkillInvokeResponse | null>(
    null,
  )

  const [skillInvokeError, setSkillInvokeError] = React.useState<string | null>(null)

  const [pluginCatalog, setPluginCatalog] = React.useState<
    ReadonlyMap<string, { name: string; integration: boolean | 'model' | undefined }>
  >(() => new Map())
  const hasSelectedTools = selectedToolsIds.length > 0

  React.useEffect(() => {
    if (!hasSelectedTools) return
    let cancelled = false
    void import('@ihui/shared/plugins-data')
      .then(({ MARKET_PLUGINS, PROJECT_PLUGINS, getPluginIntegration }) => {
        if (cancelled) return
        const map = new Map<string, { name: string; integration: boolean | 'model' | undefined }>()
        for (const plugin of [...PROJECT_PLUGINS, ...MARKET_PLUGINS]) {
          map.set(plugin.id, {
            name: plugin.name,
            integration: getPluginIntegration(plugin.id),
          })
        }
        setPluginCatalog((prev) => (prev.size === map.size ? prev : map))
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [hasSelectedTools])

  const selectedToolItems: SelectedToolItem[] = React.useMemo(() => {
    return selectedToolsIds.map((id) => {
      const plugin = pluginCatalog.get(id)
      // 连接器能力是虚拟 pluginId,不在插件目录里 —— 用导航词包的名字。
      // 2026-11-25 扩写:含写操作(执行前弹审批),不再标"只读"以免误导。
      const name = id === CONNECTORS_TOOL_ID ? tNav('connectors') : (plugin?.name ?? id)
      return {
        id,
        name,
        integration: id === CONNECTORS_TOOL_ID ? true : (plugin?.integration ?? false),
      }
    })
  }, [selectedToolsIds, pluginCatalog, tNav])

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

  const [infoMode, setInfoMode] = React.useState<WorkspacePermissionMode | null>(null)

  const slashCommands = useSlashCommands(aiSkills, skillsLoading)

  const { handleCommandSelect, handleCommandArgsSelect } = useSlashAction(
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

  const [polish, setPolish] = React.useState<PromptPolishState>(() => createPolishState(''))

  // 2026-12-20 打字性能:草稿正文只由受控输入框持有。此前用 effect 把每个字符回写进
  // polish.draft,导致每次按键额外触发一轮 MessageInput 全树重渲染;而润色状态机只在
  // 发起润色时读草稿(下方 handlePolish 用当前 value 现拼)、菜单里的入口禁用判据在
  // 菜单打开渲染时才需要当前草稿(渲染处现拼),中间态无需逐键落 state。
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
      setPolish((prev) =>
        applyPolishResult(prev, {
          kind: 'succeeded',
          text,
          restartReason: null,
        }),
      )
      // 就地改写:成功替换草稿(判定层对空结果另有「不覆盖原稿」守护)
      if (text.trim()) setValue(text)
    } catch (error: unknown) {
      setPolish((prev) =>
        applyPolishResult(prev, {
          kind: 'failed',
          error: toUserFriendlyMessage(error),
          restartReason: polishRestartReasonOf(error),
        }),
      )
    }
  }, [polish, value, t, setValue])

  const handleScreenshot = React.useCallback(async () => {
    if (isStreaming) return
    // 桌面客户端:呼出原生微信式截屏覆盖层(与 Alt+A 同一个动作;截完回车复制到剪贴板,可直接 Ctrl+V 贴进输入框)。
    // 网页端没有原生截屏能力,或旧版桌面壳还不支持该动作时,回落到文件选择器。
    if (isTauri()) {
      const opened = await runDesktopHudAction('screenshot-open')
      if (opened) return
    }
    fileInputRef.current?.click()
    toast.info(t('screenshotHint'))
  }, [isStreaming, t])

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

  const handleQueueRemove = (i: number) => {
    const item = pendingMessages[i]
    if (!item) return
    removePendingMessage(i)
    setValue((prev) => refillDraftAfterWithdraw(prev, item.text))
    requestAnimationFrame(() => inputCoreRef.current?.resize())
  }

  const handleQueueGuidePending = (i: number): void => {
    void guidePendingMessage(i)
  }

  /**
   * 侧问队列单条「引导」唯一出口(Qoder 口径,与 RN/小程序共用 planQueuedSteer):
   * 只把被点的这一条作为中途补充交给当前任务;准入被拒保持队列并出示原因,成功才移出该条。
   */
  const handleSideQueueGuide = React.useCallback(
    async (itemId: string): Promise<void> => {
      if (!conversationId) return
      const store = chatStore.getState()
      const items = store.sideQueueByConversation[conversationId] ?? []
      const messageId = store.streamingAssistantId
      const plan = planQueuedSteer(items, itemId, {
        capability: steerCapabilityOf(store.runtimeInterjection),
        awaitingApproval,
        isControlCommand: false,
        queueChanged: false,
        hasRunningTurn: Boolean(isStreaming && messageId),
      })
      if (plan.action === 'missing') return
      if (plan.action === 'keep') {
        toast.warning(tn(plan.copyKey))
        return
      }
      if (!messageId) return
      try {
        const result = await steerChatStream({
          conversationId,
          messageId,
          text: plan.item.text,
        })
        if (!result.success) {
          toast.warning(t('steerFailed'))
          return
        }
        store.recordQueueSendOutcome(conversationId, itemId, 'deferred')
        store.removeQueued(conversationId, itemId)
        store.appendSteerNotice(messageId, {
          text: plan.item.text,
          phase: 'queued',
          queuedAt: result.data?.queuedAt ?? new Date().toISOString(),
        })
      } catch {
        toast.warning(t('steerFailed'))
      }
    },
    [conversationId, awaitingApproval, isStreaming, chatStore, t, tn],
  )

  const streamingHint = t('streamingIndicatorHint')

  const effectivePlaceholder = isStreaming ? `${streamingHint}…` : placeholder

  return {
    ...props,
    t,
    tNav,
    voiceCompanionId,
    tq,
    chatStore,
    paneId,
    router,
    shortcutsOpen,
    closeShortcuts,
    cyclePermissionMode,
    activeWorkspace,
    activeWorkspaceMode,
    isHighRisk,
    conversationId,
    draftKey,
    value,
    setValue,
    slashOpen,
    setSlashOpen,
    mentionOpen,
    setMentionOpen,
    tSuggest,
    unifiedOpen,
    setUnifiedOpen,
    unifiedCapRejected,
    setUnifiedCapRejected,
    pastedRefPreviews,
    setPastedRefPreviews,
    linkPreview,
    reviewSelection,
    setReviewSelection,
    unifiedAddedIdsRef,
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
    autoSendAfterReference,
    referencesBeforeAutoSend,
    agentMdRefs,
    dismissedAgentIds,
    setDismissedAgentIds,
    handleRemoveReference,
    handleRemoveLastAttachment,
    handleReviseReference,
    chatRevisionRequest,
    annotateTargetId,
    setAnnotateTargetId,
    annotateTarget,
    handleApplyAnnotation,
    allReferences,
    inputCoreRef,
    mentionWiring,
    mentionStore,
    hasMentions,
    getHistoryKey,
    applyHistoryText,
    promptHistory,
    awaitingApproval,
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
    guidePendingMessage,
    handleQueueGuidePending,
    steer,
    interruptAndSend,
    submitAndDismissLinkPreview,
    contextSelector,
    aiSkills,
    skillsLoading,
    mentionFiles,
    unifiedFileItems,
    unifiedSuggestions,
    fileInputRef,
    inputAreaRef,
    addMenuOpen,
    setAddMenuOpen,
    modelMenuOpen,
    setModelMenuOpen,
    samplingOpen,
    setSamplingOpen,
    addMenuMode,
    setAddMenuMode,
    sideQueue,
    queuePaused,
    sideTask,
    sideTaskConfirmOpen,
    setSideTaskConfirmOpen,
    cleanedSideTasks,
    setCleanedSideTasks,
    runtimeInterjection,
    runtimeSupportsInterjection,
    editQueueDrift,
    setEditQueueDrift,
    answerWithToast,
    answerCurrentSideQuestion,
    handleSideTaskAction,
    wasStreamingRef,
    draftInput,
    clearDraftInput,
    draftAutoSend,
    clearDraftAutoSend,
    selectedToolsIds,
    removeSelectedTool,
    quotedMessage,
    setQuotedMessage,
    workspaceContext,
    setWorkspaceContext,
    submitLatestRef,
    pendingFileHandoffs,
    CONVERSATION_DRAG_TYPE,
    isConvDragOver,
    setIsConvDragOver,
    handleDragOverWithConversation,
    handleDragLeaveWithConversation,
    handleDropWithConversation,
    refsReady,
    reviewTargetReady,
    canSend,
    skillInvokeSkill,
    setSkillInvokeSkill,
    skillInvokeResult,
    setSkillInvokeResult,
    skillInvokeError,
    setSkillInvokeError,
    selectedToolItems,
    infoMode,
    setInfoMode,
    slashCommands,
    handleCommandSelect,
    handleCommandArgsSelect,
    handleChange,
    handleUnifiedSelect,
    handlePasteWithReferencePreview,
    fillInput,
    handleVoiceTranscript,
    polish,
    setPolish,
    handlePolish,
    handleScreenshot,
    compacting,
    setCompacting,
    handleCompact,
    handleKeyDown,
    handleQueueRemove,
    handleSideQueueGuide,
    streamingHint,
    effectivePlaceholder,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
