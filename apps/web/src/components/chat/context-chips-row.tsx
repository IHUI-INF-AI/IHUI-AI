// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 统一上下文容器(2026-09-30 立,深度对齐二轮;遵循统一工程规范)。
//
// 输入框上方原本散落 6 个各自带 mb-2 的动态块(引用卡 / 已选工具卡 / 引用回复条 /
// 提及 chips / 粘贴预览条 / 输入队列),间距各写各的、视觉上堆叠无序。本容器把它们
// 收进**一个**分组:
//  - 纵向间距统一由容器 gap-1.5 接管,与 textarea 的间距由容器一处 mb-2 接管;
//  - 重卡片(引用面板 / 已选工具)保持卡片形态不拆,只统一间距(混合形态);
//  - 状态类通知(断连 / 告警 / 额度 / MCP / 润色 / diff 意见)不进容器 —— 它们走
//    InputStatusSlot 单状态槽,"上下文附件"与"运行状态"两种语义分离;
//  - 全部子件为空时容器整体不渲染,零占位契约不变。
// 所有原 testid 逐字保留:quoted-reply-chip / quoted-reply-clear / mention-chip-row /
// mention-chip-* / unified-paste-reference-preview / input-queue / input-queue-item-N /
// input-queue-remove-N,引用卡与工具卡内部自带的 testid 亦原样不动。

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { ChevronDown, ChevronUp, ListTodo, MessageCircle, Monitor, Undo2, X } from 'lucide-react'

import type { ReferenceItem } from '@/hooks/use-message-references'
import type { MentionSelection } from '@ihui/shared/chat/mention-engine'

import { ContextReferencePanel } from '@/components/ai/context-reference-panel'
import { Tooltip } from '@/components/feedback'
import { SelectedToolsPanel, type SelectedToolItem } from './selected-tools-panel'
import { MentionChips } from './mention-popover'
import { UnifiedPasteReferencePreview } from './unified-suggestion-panel'
import type { PastedReferencePreview } from './unified-suggestion-sources'
import { Button } from '@ihui/ui-react'

interface ContextChipsRowProps {
  /** 附件引用(文件 / 链接 / 粘贴文本 / 图片 / 视频 + agent 参考块) */
  references: ReferenceItem[]
  onRemoveReference: (id: string) => void
  /** b75-5#1:失败附件重试(走同一上传端点) */
  onRetryReference?: (id: string) => void
  /** D124:图片附件打开位图标注编辑器(宿主在发送前回填标注结果) */
  onAnnotateReference?: (id: string) => void
  /** 对话侧「AI 修订」:文档附件一键带着输入区正文出修订稿(宿主接修订对话框) */
  onReviseReference?: (id: string) => void
  /** 已选 MCP 工具 chips */
  tools: SelectedToolItem[]
  onRemoveTool: (id: string) => void
  /** D22 引用回复快照;null 即无 */
  quoted: { id: string; role: 'user' | 'assistant' | 'system'; content: string } | null
  onClearQuoted: () => void
  /** 当前所在工作区页面快照；null/缺省即未引用页面 */
  workspaceContext?: { title: string; path: string } | null
  onClearWorkspaceContext?: () => void
  /**
   * 提及 chips 是否非空(显示性元数据):MentionChips 自己订阅 context-mention
   * store 渲染,容器不复制那份数组,只用这个布尔参与「全空不渲染」判定。
   */
  hasMentions: boolean
  onRemoveMention: (selection: MentionSelection) => void
  /** D68 粘贴引用有效性预览(空数组不渲染) */
  pastePreviews: PastedReferencePreview[]
  onDismissPastePreviews: () => void
  /**
   * D185(2026-09-30 立,对齐竞品 composer.referencePreview.*):一键发送。
   * 传入后粘贴引用预览条升级为可编辑模拟预览编辑器;发送走 composer 既有
   * submit(overrideValue) 通道,本容器只透传不持有文本。
   */
  onSendPastePreview?: (text: string) => void
  /** W27 输入队列(流式期间排队的待发消息) */
  queueItems: readonly { text: string }[]
  onQueueRemove: (index: number) => void
  /** 运行中待发队列重排。缺省时不渲染上移/下移（单测与旧调用保持只有取消）。 */
  onQueueReorder?: (fromIndex: number, toIndex: number) => void
  /** 单条待发项「引导」(Qoder 口径):只把这一条交给当前运行中的任务。 */
  onQueueGuide?: (index: number) => void
}

export function ContextChipsRow({
  references,
  onRemoveReference,
  onRetryReference,
  onAnnotateReference,
  onReviseReference,
  tools,
  onRemoveTool,
  quoted,
  onClearQuoted,
  workspaceContext,
  onClearWorkspaceContext,
  hasMentions,
  onRemoveMention,
  pastePreviews,
  onDismissPastePreviews,
  onSendPastePreview,
  queueItems,
  onQueueRemove,
  onQueueReorder,
  onQueueGuide,
}: ContextChipsRowProps) {
  const t = useTranslations('chat')
  const tp = useTranslations('playground')
  const tq = useTranslations('ai.pane.queueOps')
  const [queueExpanded, setQueueExpanded] = useState(false)
  // 队列清空后回到默认折叠态,下一批排队重新从一行摘要开始
  useEffect(() => {
    if (queueItems.length === 0) setQueueExpanded(false)
  }, [queueItems.length])

  const hasContent =
    references.length > 0 ||
    tools.length > 0 ||
    quoted !== null ||
    Boolean(workspaceContext) ||
    hasMentions ||
    pastePreviews.length > 0 ||
    queueItems.length > 0
  if (!hasContent) return null

  return (
    <div data-testid="context-chips-row" className="mb-2 flex flex-col gap-1.5">
      {/* 附件引用卡(重形态保留,间距由容器接管) */}
      {references.length > 0 && (
        <ContextReferencePanel
          references={references}
          onRemove={onRemoveReference}
          onRetry={onRetryReference}
          onAnnotate={onAnnotateReference}
          onRevise={onReviseReference}
        />
      )}
      {/* 已选工具卡(重形态保留) */}
      {tools.length > 0 && <SelectedToolsPanel tools={tools} onRemove={onRemoveTool} />}
      {/* 工作区页面上下文条：把用户当前所在页面交给 AI，发送后自动清除 */}
      {workspaceContext && (
        <div
          data-testid="workspace-context-chip"
          className="flex items-center gap-2 rounded-lg border border-line-container bg-card px-3 py-2 text-body"
        >
          <Monitor className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-label font-medium text-foreground">
              {t('workspaceContextCurrentPage')}
            </p>
            <p className="truncate text-label text-muted-foreground">
              {workspaceContext.title} · {workspaceContext.path}
            </p>
          </div>
          {onClearWorkspaceContext ? (
            <Button variant="bare"
              type="button"
              onClick={onClearWorkspaceContext}
              data-testid="workspace-context-clear"
              aria-label={t('workspaceContextRemoveAria')}
              className="h-auto gap-0 justify-start shrink-0 rounded-md p-0.5 text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </Button>
          ) : null}
        </div>
      )}
      {/* D22 引用回复条(testid 逐字保留) */}
      {quoted && (
        <div
          data-testid="quoted-reply-chip"
          className="flex items-center gap-2 rounded-lg border border-line-selected bg-primary/5 px-3 py-2 text-body"
        >
          <MessageCircle className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-label font-medium text-primary">
              {quoted.role === 'user' ? t('quotedReplyUser') : t('quotedReplyAssistant')}
            </p>
            <p className="truncate text-label text-muted-foreground">{quoted.content}</p>
          </div>
          <Button variant="bare"
            type="button"
            onClick={onClearQuoted}
            data-testid="quoted-reply-clear"
            aria-label={t('cancel')}
            className="h-auto gap-0 justify-start shrink-0 rounded-md p-0.5 text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </Button>
        </div>
      )}
      {/* 多维提及 chips(V3 第 61 票收口):`@` / `#` 共用这一面,摘 chip 同步删正文 */}
      <MentionChips onRemove={onRemoveMention} />
      {/* D68 粘贴引用有效性预览条(空集自渲染 null);D185:传入 onSend 升级为可编辑模拟预览 */}
      <UnifiedPasteReferencePreview
        previews={pastePreviews}
        onDismiss={onDismissPastePreviews}
        onSend={onSendPastePreview}
      />
      {/* W27 输入队列:运行中发送一律先入队;默认折叠一行摘要,展开后每条可单独「引导」 */}
      {queueItems.length > 0 && (
        <div
          data-testid="input-queue"
          className="flex flex-col overflow-hidden rounded-xl border border-line-container bg-background"
        >
          <Button
            variant="bare"
            type="button"
            data-testid="input-queue-title"
            aria-expanded={queueExpanded}
            aria-label={tq(queueExpanded ? 'collapseQueue' : 'expandQueue')}
            onClick={() => setQueueExpanded((prev) => !prev)}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-size-caption text-muted-foreground transition-colors hover:bg-muted/40"
          >
            <ListTodo className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1 truncate">
              {tq('queueTitle', { count: queueItems.length })}
            </span>
            <ChevronDown
              className={
                queueExpanded
                  ? 'h-3.5 w-3.5 shrink-0 rotate-180 transition-transform'
                  : 'h-3.5 w-3.5 shrink-0 transition-transform'
              }
              aria-hidden
            />
          </Button>
          {queueExpanded ? (
            <div className="flex flex-col gap-1 px-2 pb-2 pt-1.5">
              {queueItems.map((pm, i) => (
                <div
                  key={i}
                  data-testid={`input-queue-item-${i}`}
                  className="flex items-center gap-1.5 rounded-md px-0.5 py-0.5 text-body"
                >
                  <span className="min-w-0 flex-1 truncate text-foreground">{pm.text}</span>
                  {onQueueGuide ? (
                    <Button
                      variant="bare"
                      type="button"
                      data-testid={`input-queue-guide-${i}`}
                      aria-label={tq('guideAria')}
                      onClick={() => onQueueGuide(i)}
                      className="shrink-0 rounded-md bg-primary/10 px-2 py-0.5 text-label font-medium text-primary hover:bg-primary/15"
                    >
                      {tq('guide')}
                    </Button>
                  ) : null}
                  {onQueueReorder && queueItems.length > 1 ? (
                    <>
                      <Button
                        variant="bare"
                        type="button"
                        data-testid={`input-queue-moveup-${i}`}
                        aria-label={tp('moveUp')}
                        disabled={i === 0}
                        onClick={() => {
                          if (i <= 0) return
                          onQueueReorder(i, i - 1)
                        }}
                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
                      >
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden />
                      </Button>
                      <Button
                        variant="bare"
                        type="button"
                        data-testid={`input-queue-movedown-${i}`}
                        aria-label={tp('moveDown')}
                        disabled={i >= queueItems.length - 1}
                        onClick={() => {
                          if (i >= queueItems.length - 1) return
                          onQueueReorder(i, i + 1)
                        }}
                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
                      >
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden />
                      </Button>
                    </>
                  ) : null}
                  <Tooltip content={tq('undo')}>
                    <Button
                      variant="bare"
                      type="button"
                      data-testid={`input-queue-remove-${i}`}
                      aria-label={tq('undo')}
                      onClick={() => onQueueRemove(i)}
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <Undo2 className="h-3.5 w-3.5" aria-hidden />
                    </Button>
                  </Tooltip>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
