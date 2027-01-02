// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ChatStreamPanel — 对话「流式展示区 + AI 输入框」的唯一共享壳(2026-11-29 立)。
 *
 * 之前 `WorkbenchNewTask` / `MasterChatPanel` / `ChatPaneBody` / `AiSidePanel` 各自拼一遍
 * `<ChatScrollStream>` + `<MessageInput>` + flex 布局;视觉和交互明明是一套,
 * 却要在四处同步维护。本件把这一段收成唯一出口:
 *  - 消息流固定用内核 `ChatScrollStream`(真实流式、markdown、工具卡、diff、历史分页全继承);
 *  - 输入固定用内核 `MessageInput`(工具栏、发送/停止、附件、模型选择全继承);
 *  - 宿主只传数据与少量透传项,不再自己写第二套气泡、textarea、发送按钮。
 *
 * 空态分两种:
 *  - 传 `empty` ⇒ 空会话时渲染宿主欢迎面(如工作台 WorkbenchWelcome);
 *  - 不传 `empty` ⇒ 交给 ChatScrollStream 自带空态(总管用这个,只通过 `emptyExtra` 加开屏提示)。
 *
 * 不在这里放 transport/会话状态:总管 HTTP、主聊天 useChat、工作台 pane store 各有各的
 * 数据源,但"怎么显示、怎么发"只有这一件。唯一例外是 AiSidePanel 浮窗折叠态:它只有
 * 一条输入框、没有消息流,仍直接用 `MessageInput`(同一内核输入件,不是第二套)。
 */
'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'

import { MessageInput } from '@/components/chat/message-input'
import type { MessageListProps } from '@/components/chat/chat-stream-panel-types'
import { ChatEmptyState } from '@/components/chat/ChatEmptyState'
import { projectActiveMessages } from '@/lib/message-version-family'
import { buildVersionInfoByMessageId } from '@/lib/message-version-family-index'
import { cn } from '@/lib/utils'
import { appendFlowQuote } from '@ihui/shared/chat/flow-canvas-model'
import { regenerateMessage } from '@/hooks/use-chat/send-message'
import { usePaneChatStore } from '@/stores/chat-pane-context'

// 2026-12-20 首屏减负:消息列表 / 无限画布这两个重展示层各自拖着 Markdown 渲染管线
// (react-markdown + remark-gfm + remark-math 等)。此前静态 import 让空会话 `/chat`
// 首屏也必须下载、解析、执行整套 Markdown 栈。改为 next/dynamic 拆出独立分包:
//   - 空会话欢迎面仍由本文件的同步 EmptyState 直出(SSR 首帧可见,零空白/零骨架);
//   - 真正有消息或流式输出时才挂载重展示层;
//   - 首屏加载完成并空闲后低优先级预拉当前模式对应分包(省流量模式/慢 2G 除外),
//     用户点入输入框前分包已就绪,点击与输入不再等待上百 KB 懒加载分包。
const loadChatScrollStream = () => import('@/components/chat/chat-scroll-stream')
const loadChatFlowCanvas = () => import('@/components/chat/chat-flow-canvas')
const ChatScrollStream = dynamic(
  () => loadChatScrollStream().then((m) => m.ChatScrollStream),
  { ssr: false, loading: () => null },
)
const ChatFlowCanvas = dynamic(() => loadChatFlowCanvas().then((m) => m.ChatFlowCanvas), {
  ssr: false,
  loading: () => null,
})

type MessageInputProps = React.ComponentProps<typeof MessageInput>

type MessageListExtras = Omit<MessageListProps, 'messages' | 'isStreaming'>
type MessageInputExtras = Omit<
  MessageInputProps,
  | 'onSend'
  | 'onStop'
  | 'isStreaming'
  | 'placeholder'
  | 'sendLabel'
  | 'stopLabel'
  | 'model'
  | 'onModelChange'
  | 'modelLabel'
>

export interface ChatStreamPanelProps extends Omit<
  React.HTMLAttributes<HTMLDivElement>,
  'children'
> {
  /** 当前会话消息(宿主数据源,本件不改写) */
  messages: MessageListProps['messages']
  /** 是否正在流式生成 */
  isStreaming: MessageListProps['isStreaming']
  /** 空会话时的宿主欢迎面;不传 = 使用 ChatScrollStream 自带空态 */
  empty?: React.ReactNode
  /**
   * 主体内容替换槽(2026-12-19):传了就在消息展示区原位渲染它(AI 面板内嵌无限画布),
   * 不再渲染消息列/流式画布/空态;底部输入区与宿主工具条保持原位。
   */
  canvasSlot?: React.ReactNode
  /** 消息列上方/下方的宿主浮层(来源交代、进度 popover 等;位于滚动容器内) */
  messageListBefore?: React.ReactNode
  messageListAfter?: React.ReactNode
  /** 消息区与输入框之间的宿主工具条(工具面板、压缩/成本状态栏等) */
  beforeInput?: React.ReactNode
  /**
   * 悬浮在输入区正上方的宿主浮层(2026-12-13 立,首个使用方 = AI 提问卡)。
   *
   * 与 beforeInput 的区别:beforeInput 是**占位**元素,会把消息区压矮;本插槽用 absolute
   * 悬在输入区外壳上,不占布局,浮层投影落在消息内容上 —— 这就是"贴住输入框 + 浮起来"。
   * 浮层自身负责最大高度与内部滚动,宿主负责宽度与内边距。
   */
  floatingAboveInput?: React.ReactNode
  /** 输入框之后的宿主弹窗/终端坞 */
  afterInput?: React.ReactNode
  /** 发送入口(透传 MessageInput;附件由宿主决定是否消费) */
  onSend: MessageInputProps['onSend']
  /** 停止在途流 */
  onStop: MessageInputProps['onStop']
  placeholder: MessageInputProps['placeholder']
  /** 发送/停止/模型标签默认取 chat 命名空间,宿主只在需要改写时传 */
  sendLabel?: MessageInputProps['sendLabel']
  stopLabel?: MessageInputProps['stopLabel']
  model: MessageInputProps['model']
  onModelChange: MessageInputProps['onModelChange']
  modelLabel?: MessageInputProps['modelLabel']
  /** 是否把消息展示区换成「无限流式画布」(AI 面板默认开启;其余宿主保持消息列表) */
  flowCanvas?: boolean
  /** 流式画布会话标识(切换会话时重置画布视图) */
  flowConversationKey?: string
  /** 流式画布节点「引用」回调(把节点文字写回输入框草稿) */
  flowQuote?: (text: string) => void
  /** 流式画布错误节点「重试」回调 */
  flowRetry?: (messageId: string) => void
  /** 流式画布版本族切换态:重新生成后只把当前激活版本交给画布,避免新旧回答同时堆成两张卡片 */
  flowActiveVersionByRoot?: Readonly<Record<string, string>>
  /** 流式画布输出节点切换查看某个版本(写回宿主读投影,不写库) */
  flowSelectVersion?: (rootId: string, messageId: string) => void
  /** ChatScrollStream 的其余透传项(空态文案、历史分页、diff、模板等) */
  messageListProps?: Partial<MessageListExtras>
  /** MessageInput 的其余透传项(紧凑态、浮窗头、附件限制等) */
  inputProps?: Partial<MessageInputExtras>
  /** 输入区整块替换槽(2026-12-18:总管页接入跨端共享 MasterComposer 时使用) */
  composerSlot?: React.ReactNode
  /** 消息列外层附加类 */
  contentClassName?: string
}

export function ChatStreamPanel({
  messages,
  isStreaming,
  empty,
  canvasSlot,
  messageListBefore,
  messageListAfter,
  beforeInput,
  floatingAboveInput,
  afterInput,
  onSend,
  onStop,
  placeholder,
  sendLabel,
  stopLabel,
  model,
  onModelChange,
  modelLabel,
  flowCanvas,
  flowConversationKey,
  flowQuote,
  flowRetry,
  flowActiveVersionByRoot,
  flowSelectVersion,
  messageListProps,
  inputProps,
  composerSlot,
  className,
  contentClassName,
  ...rootProps
}: ChatStreamPanelProps) {
  const t = useTranslations('chat')
  const tCommon = useTranslations('common')
  const scrollPaneStore = usePaneChatStore()
  // 滚动壳兜底：宿主没传 flowQuote/flowRetry/flowSelectVersion 时，用与 AI 面板/ConversationStreamHost 同一套闭环
  const resolveScrollQuote = React.useCallback(
    (text: string) => {
      if (flowQuote) {
        flowQuote(text)
        return
      }
      scrollPaneStore.setState((state) => ({
        draftInput: appendFlowQuote(state.draftInput ?? '', text),
      }))
    },
    [flowQuote, scrollPaneStore],
  )
  const resolveScrollRetry = React.useCallback(
    (messageId: string) => {
      if (flowRetry) {
        flowRetry(messageId)
        return
      }
      void regenerateMessage(messageId, scrollPaneStore)
    },
    [flowRetry, scrollPaneStore],
  )
  const resolveScrollSelectVersion = React.useCallback(
    (rootId: string, messageId: string) => {
      if (flowSelectVersion) {
        flowSelectVersion(rootId, messageId)
        return
      }
      scrollPaneStore.getState().setActiveMessageVersion(rootId, messageId)
    },
    [flowSelectVersion, scrollPaneStore],
  )
  const scrollVersionInfoByMessageId = React.useMemo(
    () => buildVersionInfoByMessageId(messages),
    [messages],
  )
  const showEmpty = empty !== undefined && messages.length === 0 && !isStreaming
  // 无限画布空态同步直出(与 ChatFlowCanvas 的非 compact 空态同结构),避免等待懒加载分包。
  const showFlowEmpty = !showEmpty && flowCanvas && messages.length === 0 && !isStreaming
  // 带宿主开屏内容(emptyExtra)的空会话也同步直出 EmptyState:ChatScrollStream 已改为 next/dynamic 懒加载,
  // 若继续等它渲染空态,首帧会空白一段时间,慢网下用户先看到空壳再突然冒出欢迎面。
  // 没有 emptyExtra 的普通空态仍交给 ChatScrollStream(保持其默认行为与其他宿主不变)。
  const showSyncEmpty =
    !showEmpty &&
    !showFlowEmpty &&
    !flowCanvas &&
    messages.length === 0 &&
    !isStreaming &&
    messageListProps?.emptyExtra !== undefined
  const flowMessages = React.useMemo(
    () => (flowCanvas ? projectActiveMessages(messages, flowActiveVersionByRoot) : messages),
    [flowCanvas, messages, flowActiveVersionByRoot],
  )
  const flowVersionInfoByMessageId = React.useMemo(
    () => (flowCanvas && flowSelectVersion ? buildVersionInfoByMessageId(messages) : undefined),
    [flowCanvas, flowSelectVersion, messages],
  )
  const resolvedSendLabel = sendLabel ?? t('send')
  const resolvedStopLabel = stopLabel ?? t('stop')
  const resolvedModelLabel = modelLabel ?? t('model')

  // 用户点入输入框/开始键入时立即预拉当前展示模式分包；页面加载完成后的空闲期也会静默预拉一次,
  // 输入框挂载自动聚焦不算用户意图。省流量模式或 2G 慢网跳过空闲预拉,避免抢占首屏带宽。
  React.useEffect(() => {
    if (typeof window === 'undefined' || canvasSlot) return
    const preload = () => {
      if (flowCanvas) void loadChatFlowCanvas().catch(() => {})
      else void loadChatScrollStream().catch(() => {})
    }
    let fired = false
    let idleId = 0
    let timerId: ReturnType<typeof setTimeout> | undefined
    const idleWindow = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
      cancelIdleCallback?: (id: number) => void
    }
    const cleanup = () => {
      document.removeEventListener('pointerdown', onIntent, true)
      document.removeEventListener('keydown', onIntent, true)
      window.removeEventListener('load', scheduleIdle)
      if (idleId && typeof idleWindow.cancelIdleCallback === 'function')
        idleWindow.cancelIdleCallback(idleId)
      if (timerId !== undefined) clearTimeout(timerId)
    }
    const runPreload = () => {
      if (fired) return
      fired = true
      cleanup()
      preload()
    }
    const onIntent = (event: Event) => {
      const target = event.target as Element | null
      const focusEl = event.type === 'keydown' ? (document.activeElement as Element | null) : target
      if (!focusEl || typeof focusEl.closest !== 'function') return
      if (!focusEl.closest('textarea, [contenteditable="true"]')) return
      runPreload()
    }
    const scheduleIdle = () => {
      if (fired) return
      const connection = (
        navigator as Navigator & {
          connection?: { saveData?: boolean; effectiveType?: string }
        }
      ).connection
      if (connection?.saveData) return
      if (connection?.effectiveType && /(^|-)2g$/.test(connection.effectiveType)) return
      if (typeof idleWindow.requestIdleCallback === 'function') {
        idleId = idleWindow.requestIdleCallback(runPreload, { timeout: 4000 })
      } else {
        timerId = setTimeout(runPreload, 1500)
      }
    }
    document.addEventListener('pointerdown', onIntent, true)
    document.addEventListener('keydown', onIntent, true)
    if (document.readyState === 'complete') scheduleIdle()
    else window.addEventListener('load', scheduleIdle, { once: true })
    return cleanup
  }, [flowCanvas, canvasSlot])

  return (
    <div {...rootProps} className={cn('flex h-full min-h-0 w-full flex-col', className)}>
      <div
        className={cn(
          'min-h-0 flex-1',
          (flowCanvas || canvasSlot) && 'flex flex-col',
          contentClassName,
        )}
      >
        {canvasSlot ? (
          <div className="flex min-h-0 flex-1 flex-col" data-testid="chat-stream-canvas-slot">
            {canvasSlot}
          </div>
        ) : (
          <>
            {messageListBefore}
            {showEmpty ? (
              empty
            ) : showFlowEmpty ? (
              <div
                className={cn('relative h-full min-h-0 w-full overflow-hidden', 'min-h-0 flex-1')}
                data-testid="chat-flow-canvas-empty"
              >
                <ChatEmptyState
                  isLoading={messageListProps?.isLoading}
                  loadingLabel={messageListProps?.loadingLabel ?? t('loading')}
                  emptyTitle={messageListProps?.emptyTitle ?? t('empty')}
                  emptyHint={messageListProps?.emptyHint ?? t('emptyHint')}
                  extra={messageListProps?.emptyExtra}
                  denseExtra={messageListProps?.emptyExtraDense}
                  onTemplateSelect={
                    messageListProps?.emptyKind === 'anchor-unresolved'
                      ? undefined
                      : messageListProps?.onTemplateSelect
                  }
                  brandSlogan={
                    messageListProps?.emptyKind === 'welcome' ? tCommon('brandSlogan') : undefined
                  }
                  t={t}
                />
              </div>
            ) : showSyncEmpty ? (
              <ChatEmptyState
                isLoading={messageListProps?.isLoading}
                loadingLabel={messageListProps?.loadingLabel ?? t('loading')}
                emptyTitle={messageListProps?.emptyTitle ?? t('empty')}
                emptyHint={messageListProps?.emptyHint ?? t('emptyHint')}
                extra={messageListProps?.emptyExtra}
                denseExtra={messageListProps?.emptyExtraDense}
                onTemplateSelect={
                  messageListProps?.emptyKind === 'anchor-unresolved'
                    ? undefined
                    : messageListProps?.onTemplateSelect
                }
                brandSlogan={
                  messageListProps?.emptyKind === 'welcome' ? tCommon('brandSlogan') : undefined
                }
                t={t}
              />
            ) : flowCanvas ? (
              <ChatFlowCanvas
                className="min-h-0 flex-1"
                messages={flowMessages}
                isStreaming={isStreaming}
                isLoading={messageListProps?.isLoading}
                loadingLabel={messageListProps?.loadingLabel}
                emptyTitle={messageListProps?.emptyTitle}
                emptyHint={messageListProps?.emptyHint}
                emptyExtra={messageListProps?.emptyExtra}
                emptyKind={messageListProps?.emptyKind}
                onTemplateSelect={messageListProps?.onTemplateSelect}
                hasMoreHistory={messageListProps?.hasMoreHistory}
                loadingMoreHistory={messageListProps?.loadingMoreHistory}
                onLoadMoreHistory={messageListProps?.onLoadMoreHistory}
                onApplyDiff={messageListProps?.onApplyDiff}
                onRejectDiff={messageListProps?.onRejectDiff}
                conversationKey={flowConversationKey}
                onQuote={flowQuote}
                onRetry={flowRetry}
                versionInfoByMessageId={flowVersionInfoByMessageId}
                onSelectMessageVersion={flowSelectVersion}
              />
            ) : (
              <ChatScrollStream
                messages={messages}
                isStreaming={isStreaming}
                conversationKey={flowConversationKey}
                onQuote={resolveScrollQuote}
                onRetry={resolveScrollRetry}
                onApplyDiff={messageListProps?.onApplyDiff}
                onRejectDiff={messageListProps?.onRejectDiff}
                versionInfoByMessageId={scrollVersionInfoByMessageId}
                onSelectMessageVersion={resolveScrollSelectVersion}
                hasMoreHistory={messageListProps?.hasMoreHistory}
                onLoadMoreHistory={messageListProps?.onLoadMoreHistory}
              />
            )}
            {messageListAfter}
          </>
        )}
      </div>

      {/* 画布插槽出现时整块 AI 面板主体交给画布（输入区也作为画布节点存在），
          不再保留固定底栏，避免同一组件出现第二套不可移动的副本。 */}
      {canvasSlot ? null : (
        <>
          {/* 输入区外壳:工具条占位在上,浮层相对**输入框本身**定位(bottom 贴 textarea 上沿,
              只留 4px 呼吸位),向上展开盖在工具条与消息区之上,不占布局高度。
              浮层容器 pointer-events-none、卡片自身 pointer-events-auto —— 容器左右留白不挡
              消息区的滚动与点击。 */}
          <div className="relative flex flex-col">
            {beforeInput}

            <div className="relative">
              {floatingAboveInput ? (
                <div
                  data-testid="chat-stream-floating-layer"
                  className="pointer-events-none absolute inset-x-0 bottom-full z-20 px-2 pb-1"
                >
                  <div className="pointer-events-auto">{floatingAboveInput}</div>
                </div>
              ) : null}

              {composerSlot !== undefined ? (
                composerSlot
              ) : (
                <MessageInput
                  onSend={onSend}
                  onStop={onStop}
                  isStreaming={isStreaming}
                  placeholder={placeholder}
                  sendLabel={resolvedSendLabel}
                  stopLabel={resolvedStopLabel}
                  model={model}
                  onModelChange={onModelChange}
                  modelLabel={resolvedModelLabel}
                  {...inputProps}
                />
              )}
            </div>
          </div>
        </>
      )}

      {afterInput}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
