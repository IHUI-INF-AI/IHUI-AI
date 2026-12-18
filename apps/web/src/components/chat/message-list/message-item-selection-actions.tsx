// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable @typescript-eslint/no-unused-vars -- 见下方 props 契约说明 */

import { memo } from 'react'
import { PenLine, Paperclip, Quote } from 'lucide-react'

import { Button } from '@ihui/ui-react'

/**
 * O76b-1（2026-12-12 立）:从 MessageItem.tsx 原样搬出的选区动作组。
 *
 * 行为与 data-testid 一律保持不变（三个出口的语义见父件原注释）:
 *  - 引用选中（D22）:投递到输入区引用 chips
 *  - 作为附件添加（D184）:选中文本包装为 .txt 走附件 chip 通道
 *  - 添加批注（D180）:选段直写 d180 批注 store
 *
 * 门禁（!isUser && !hasError && selectionText）留在组件内,
 * 父件只需无条件渲染 <SelectionActions/>。
 */
export interface SelectionActionsProps {
  /** 消息 id,只用于拼 data-testid */
  messageId: string
  /** 该消息是否带错误 —— 有错误时不提供选区动作 */
  hasError: boolean
  /** 是否用户自己发的消息 —— 只对 AI 回复提供 */
  isUser: boolean
  /** 当前选区文本 —— 空串/null 即不渲染 */
  selectionText: string | null
  /** chat 命名空间翻译函数 */
  t: (key: string) => string
  /** 引用选中 */
  onQuote: () => void
  /** 作为附件添加 */
  onAddAttachment: () => void
  /** 添加批注 */
  onAnnotate: () => void
}

function SelectionActionsImpl({
  messageId,
  hasError,
  isUser,
  selectionText,
  t,
  onQuote,
  onAddAttachment,
  onAnnotate,
}: SelectionActionsProps) {
  if (isUser || hasError || !selectionText) return null

  return (
    <div
      role="group"
      aria-label={t('selectionActions.ariaLabel')}
      className="mt-0.5 flex items-center gap-1"
      data-testid={`message-selection-actions-${messageId}`}
    >
      <Button
        variant="outline"
        type="button"
        onClick={onQuote}
        data-testid={`message-quote-selection-${messageId}`}
        className="inline-flex items-center gap-1 rounded-md border border-line-container bg-card px-2 py-1 text-label text-muted-foreground shadow-elevation-sm transition-colors hover:border-line-container-strong hover:text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
      >
        <Quote className="h-3 w-3" aria-hidden />
        <span>{t('quoteSelection')}</span>
      </Button>
      <Button
        variant="outline"
        type="button"
        onClick={onAddAttachment}
        data-testid={`message-selection-attachment-${messageId}`}
        className="inline-flex items-center gap-1 rounded-md border border-line-container bg-card px-2 py-1 text-label text-muted-foreground shadow-elevation-sm transition-colors hover:border-line-container-strong hover:text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
      >
        <Paperclip className="h-3 w-3" aria-hidden />
        <span>{t('selectionActions.addAsAttachment')}</span>
      </Button>
      <Button
        variant="outline"
        type="button"
        onClick={onAnnotate}
        data-testid={`message-selection-annotate-${messageId}`}
        className="inline-flex items-center gap-1 rounded-md border border-line-container bg-card px-2 py-1 text-label text-muted-foreground shadow-elevation-sm transition-colors hover:border-line-container-strong hover:text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
      >
        <PenLine className="h-3 w-3" aria-hidden />
        <span>{t('selectionAnnotations.add')}</span>
      </Button>
    </div>
  )
}

export const SelectionActions = memo(SelectionActionsImpl)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
