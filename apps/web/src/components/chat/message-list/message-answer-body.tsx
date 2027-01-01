// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { Button } from '@ihui/ui-react'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { MarkdownStream, type FileMention } from '@/components/ai/markdown-stream'
import { ReplyAnnotationLayer } from '@/components/ai/reply-annotation'
import { RichAnchorText } from '@/components/chat/rich-anchor-text'
import {
  MARKDOWN_RENDER_FAILURE_EVENT,
  markdownRenderFailureFacts,
  markdownRenderModeFor,
  markdownResetKeys,
  type MarkdownRenderContext,
} from '@/components/chat/message-list/markdown-render-guard'
import { hasRichAnchors } from '@ihui/shared/chat'

interface MessageAnswerBodyProps {
  messageId: string
  content: string
  conversationId?: string
  isUser: boolean
  streamingThis: boolean
  codeCollapseLines?: number
  fileMention?: FileMention
  messageVars: React.CSSProperties
  isCustomStyle: boolean
  longMessageCollapse: boolean
  collapseLines: number
  messageExpanded: boolean
  onToggleExpanded: () => void
  tAppearance: (key: string) => string
}

/**
 * 助手/用户消息正文块（含长消息折叠）。
 * 差距⑥(2026-10-30 立)：正文块抽出为单一构造点 —— 过程段要折进 StreamGroup、
 * 非过程段原样直出，两处共用同一份 JSX（不产生第二套正文渲染口径，§0.6）。
 */
function MessageAnswerBodyImpl(props: MessageAnswerBodyProps) {
  const {
    messageId,
    content,
    conversationId,
    isUser,
    streamingThis,
    codeCollapseLines,
    fileMention,
    messageVars,
    isCustomStyle,
    longMessageCollapse,
    collapseLines,
    messageExpanded,
    onToggleExpanded,
    tAppearance,
  } = props

  // G-825:边界复位键与降级交代事实共用这一份上下文 —— 两处各算一遍必然漂开
  const markdownGuard: MarkdownRenderContext = {
    content,
    renderStreaming: streamingThis,
    mode: markdownRenderModeFor(codeCollapseLines),
  }
  // D04 判据只在共享解析层算一次(hasRichAnchors),端内不再自带正则。
  const richAnchorsPresent = hasRichAnchors(content)

  const answerBodyRaw = (
    <ReplyAnnotationLayer messageId={messageId} conversationId={conversationId ?? null}>
      {/* G-825:消息级 markdown 边界。降级形态是 pre-wrap 纯文本 ⇒ 内容还在,只是不格式化。 */}
      <ErrorBoundary
        resetKeys={markdownResetKeys(markdownGuard)}
        fallback={
          <pre
            data-testid={`message-markdown-fallback-${messageId}`}
            className="whitespace-pre-wrap break-words px-3 py-2 text-body leading-relaxed"
          >
            {content}
          </pre>
        }
        onError={() => {
          // 结构化 warn:只报量,正文一个字符都不进日志(markdownRenderFailureFacts 的契约)
          console.warn(MARKDOWN_RENDER_FAILURE_EVENT, markdownRenderFailureFacts(markdownGuard))
        }}
      >
        {richAnchorsPresent ? (
          <RichAnchorText
            text={content}
            className="whitespace-pre-wrap break-words px-3 py-2 text-size-strong leading-relaxed"
            data-testid={`message-rich-anchors-${messageId}`}
          />
        ) : (
          <MarkdownStream
            content={content}
            isStreaming={streamingThis}
            collapseLines={codeCollapseLines}
            fileMention={fileMention}
          />
        )}
      </ErrorBoundary>
    </ReplyAnnotationLayer>
  )

  const answerBodyStyled = (
    <div style={messageVars} data-message-style={isCustomStyle ? 'custom' : undefined}>
      {answerBodyRaw}
    </div>
  )

  // 外观 v2(2026-11-15):长消息折叠只对「非流式、助手侧、超过阈值」的正文生效;
  // 折叠由 CSS max-height + 底部渐隐承担,不触碰 MarkdownStream 的解析与虚拟化。
  const answerCollapsible = longMessageCollapse && !isUser && !streamingThis && content.length > 800
  const answerCollapsed = answerCollapsible && !messageExpanded

  if (!answerCollapsible) {
    return answerBodyStyled
  }

  return (
    <div
      data-testid={`message-collapse-${messageId}`}
      data-collapsed={answerCollapsed ? 'true' : 'false'}
    >
      <div className="relative">
        <div
          style={
            answerCollapsed
              ? {
                  maxHeight: `calc(${collapseLines} * var(--chat-line-height, 1.65) * 1em)`,
                  fontSize: 'calc(var(--text-strong) * var(--chat-font-scale, 1))',
                  overflow: 'hidden',
                }
              : undefined
          }
        >
          {answerBodyStyled}
        </div>
        {answerCollapsed ? (
          <div
            aria-hidden="true"
            data-testid={`message-collapse-fade-${messageId}`}
            className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-background to-transparent"
          />
        ) : null}
      </div>
      <div className="flex justify-center pt-1">
        <Button
          type="button"
          size="xs"
          variant="ghost"
          onClick={onToggleExpanded}
          aria-expanded={messageExpanded}
          data-testid={`message-collapse-toggle-${messageId}`}
        >
          {tAppearance(messageExpanded ? 'collapseMessage' : 'expandFullMessage')}
        </Button>
      </div>
    </div>
  )
}

export const MessageAnswerBody = React.memo(MessageAnswerBodyImpl)
MessageAnswerBody.displayName = 'MessageAnswerBody'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
