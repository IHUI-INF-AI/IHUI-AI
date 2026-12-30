// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { Maximize2 } from '@/components/icons/lucide-safe'
import { Button, Input } from '@ihui/ui-react'
import {
  CANVAS_AI_ACTIVITY_EVENT,
  CANVAS_AI_REFRESH_EVENT,
  getCanvasNodeSpec,
  type CanvasNode,
} from '@ihui/shared/canvas'
import {
  AI_PANEL_TOOL_TABS,
  aiPanelTabOfNodeType,
  type AiPanelToolTabKey,
} from '@ihui/shared/canvas/registry'
import { usePaneChatStore } from '@/stores/chat-pane-context'
import { useAuthStore } from '@/stores/auth'
import { useChat } from '@/hooks/use-chat'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { ChatFlowCanvas } from '@/components/chat/chat-flow-canvas'
import { CanvasAiPanelPreview } from './canvas-ai-panel-preview'

function CanvasAiPanelLoading() {
  const t = useTranslations('canvasUi')
  return <div className="p-3 text-size-caption text-muted-foreground">{t('loadingComponent')}</div>
}

// 与 AI 侧面板同一份动态导入(不重复第二套组件);画布节点内只渲染单个组件内容
const AiSidePanelTools = dynamic(
  () => import('@/components/ai/ai-side-panel-tools').then((m) => m.AiSidePanelTools),
  {
    ssr: false,
    loading: () => <CanvasAiPanelLoading />,
  },
)

/**
 * AI 对话节点(2026-12-17 重做为活画布):
 * 节点内直接嵌入 ChatFlowCanvas,输入框发出的指令走真实聊天管线,
 * 助手输出会以一个个节点框在节点内向下流式生成,不再跳回首页。
 */
function CanvasChatNodeBody() {
  const t = useTranslations('canvasUi')
  const chatStore = usePaneChatStore()
  const messages = chatStore((s) => s.messages)
  const conversationId = chatStore((s) => s.conversationId)
  const isStreaming = chatStore((s) => s.isStreaming)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  // 性能(2026-12-17 对标 Chrome):本件只需要发送/停止动作,消息与流式态已由上面的
  // usePaneChatStore 精确订阅;不再让 useChat 默认再订阅一份 messages 造成每 token 双重通知。
  const { sendMessage, stop } = useChat({ subscribeMessages: false })
  const [draft, setDraft] = React.useState('')

  const submit = () => {
    const content = draft.trim()
    if (!content || isStreaming) return
    if (!isAuthenticated) {
      openLoginDialogOnce(
        typeof window === 'undefined' ? '/chat' : window.location.pathname + window.location.search,
      )
      return
    }
    setDraft('')
    const notifyCanvasRefresh = () => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(CANVAS_AI_REFRESH_EVENT))
      }
    }
    const notifyCanvasActivity = (active: boolean, outcome?: 'done' | 'error') => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent(CANVAS_AI_ACTIVITY_EVENT, {
            detail: {
              active,
              phase: 'thinking',
              toolName: 'canvas_ops',
              ...(outcome ? { outcome } : {}),
            },
          }),
        )
      }
    }
    // 画布对话节点:固定携带 canvas_ops 全权限画布工具;stayOnPage 防止首条消息建会话后
    // 被聊天深链拽离当前页面,保证画布宿主不卸载、AI 的操作结果立刻回显在当前画布上。
    notifyCanvasActivity(true)
    void sendMessage(content, { extraTools: ['canvas_ops'], stayOnPage: true })
      .then((ok) => {
        notifyCanvasActivity(false, ok ? 'done' : 'error')
        notifyCanvasRefresh()
        if (!ok) setDraft((current) => current || content)
      })
      .catch(() => {
        notifyCanvasActivity(false, 'error')
        notifyCanvasRefresh()
        setDraft((current) => current || content)
      })
  }

  return (
    <div className="nodrag nopan nowheel flex h-full min-h-0 flex-col gap-2">
      <div className="flex items-center justify-between text-size-caption text-muted-foreground">
        <span>
          {conversationId ? t('chatMessages', { count: messages.length }) : t('chatWaiting')}
        </span>
        {isStreaming ? (
          <span className="inline-flex items-center gap-1 text-primary">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
            {t('streaming')}
          </span>
        ) : (
          <span>{t('aiCanOperate')}</span>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-hidden rounded-md">
        <ChatFlowCanvas messages={messages} isStreaming={isStreaming} compact className="h-full" />
      </div>
      <div className="flex items-center gap-1.5" data-flow-no-pan>
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              submit()
            }
          }}
          placeholder={t('chatPlaceholder')}
          className="h-7 flex-1 text-size-caption"
        />
        {isStreaming ? (
          <Button type="button" size="sm" variant="outline" onClick={stop}>
            {t('stop')}
          </Button>
        ) : (
          <Button type="button" size="sm" onClick={submit} disabled={!draft.trim()}>
            {t('send')}
          </Button>
        )}
      </div>
    </div>
  )
}

/**
 * AI 面板节点正文:
 *  - ai-panel:chat → 会话摘要节点
 *  - ai-panel:<tab> → 内嵌 AI 侧面板同名组件(AiSidePanelTools embeddedTab)
 */
export const CanvasAiPanelNodeBody = React.memo(
  function CanvasAiPanelNodeBody({
    node,
    live = true,
    detail = true,
  }: {
    node: CanvasNode
    live?: boolean
    /** 画布缩放达到可读阈值后才显示分组与说明文字,默认缩放下只留干净的内容预览 */
    detail?: boolean
  }) {
    const t = useTranslations('canvasUi')
    const tab = aiPanelTabOfNodeType(node.type)
    if (!tab) return <CanvasChatNodeBody />
    // AI 对话节点:总览态与其它 AI 面板节点同走内容型预览,放大或选中后再挂真实聊天流
    if (tab === 'chat' && live) return <CanvasChatNodeBody />
    const tabKey = tab as AiPanelToolTabKey
    const meta = tab === 'chat' ? null : AI_PANEL_TOOL_TABS.find((item) => item.key === tabKey)
    if (tab !== 'chat' && !meta) {
      return (
        <div className="flex h-full items-center justify-center p-3 text-size-caption text-muted-foreground">
          {t('panelUnavailable', { tab: tab ?? '' })}
        </div>
      )
    }
    if (!live) {
      const spec = getCanvasNodeSpec(node.type)
      const runSummary =
        typeof node.data.runSummary === 'string' && node.data.runSummary.trim()
          ? node.data.runSummary.trim()
          : null
      const runSummaryNode = runSummary ? (
        <p
          data-testid={`canvas-panel-run-summary-${node.id}`}
          className="line-clamp-1 shrink-0 border-t border-line-divider/70 px-3 py-1.5 text-size-badge text-muted-foreground"
        >
          {runSummary}
        </p>
      ) : null
      if (!detail) {
        return (
          <div className="flex h-full min-h-0 flex-col bg-card text-left">
            <div className="min-h-0 flex-1 overflow-hidden">
              <CanvasAiPanelPreview tab={tab} framed={false} />
            </div>
            {runSummaryNode}
          </div>
        )
      }
      return (
        <div className="flex h-full flex-col bg-card px-3 pb-2.5 pt-1.5 text-left">
          <div className="flex items-center justify-between gap-2 text-size-badge font-medium text-muted-foreground/80">
            <span className="truncate">{spec.group}</span>
            <Maximize2
              aria-hidden="true"
              className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
            />
          </div>
          <div className="mt-1 min-h-0 flex-1 overflow-hidden">
            <CanvasAiPanelPreview tab={tab} framed={false} />
          </div>
          <p className="mt-1.5 line-clamp-2 shrink-0 text-size-caption leading-snug text-muted-foreground/90">
            {spec.description}
          </p>
          {runSummaryNode}
        </div>
      )
    }
    return (
      <div className="nodrag nopan nowheel flex h-full min-h-0">
        <AiSidePanelTools embeddedTab={tabKey} />
      </div>
    )
  },
  (prev, next) =>
    prev.node.id === next.node.id &&
    prev.node.type === next.node.type &&
    prev.node.accent === next.node.accent &&
    prev.live === next.live &&
    prev.detail === next.detail,
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
