// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { Eye, EyeOff } from '@/components/icons/lucide-safe'
import { Button } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import type * as React from 'react'
import { Copy, Check, RefreshCw, Pencil } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
import { ACTION_BTN_CLASS } from './message-item-parts'
import { MessageMoreMenu, type MessageMoreMenuItem } from './message-more-menu'
import { MessageStyleMenu } from './message-style-menu'
import { MessageVersionMenu, type MessageVersionEntry } from './message-version-menu'
import { MessageFeedbackActions } from './message-feedback-actions'

/** O76b-4(2026-12-28 抽):消息操作区。原住在 MessageItem 的 `{showActions && …}` 块,
 *  整段原样搬出,只把父件作用域的标识符换成 props —— 行为、样式值、注释一字未改。 */

/** 消息评分(AI 反馈条的口径,与 message-feedback-actions 内部 Rating 同值域) */
type MessageActionsBarRating = 'like' | 'dislike'

interface MessageActionsBarVersionInfo {
  rootId: string
  index: number
  total: number
  entries: MessageVersionEntry[]
}

interface MessageActionsBarProps {
  /** 消息 id(操作按钮 testid / 版本切换 activeId 用) */
  messageId: string
  /** 是否用户消息(可见性 / 反馈 / 重新生成 与 编辑 的分叉) */
  isUser: boolean
  /** 本条是否正在流式输出(重新生成按钮禁用) */
  streamingThis: boolean
  /** 整轮是否流式(编辑按钮禁用) */
  isStreaming: boolean
  /** 本条正文长度:>0 才渲染反馈条 */
  contentLength: number
  /** 初始评分(null = 未评) */
  rating: MessageActionsBarRating | null
  /** 版本族位置(缺省 = 不渲染版本切换器) */
  versionInfo?: MessageActionsBarVersionInfo | undefined
  /** 切换版本族激活版本 */
  onSelectMessageVersion?: ((rootId: string, messageId: string) => void) | undefined
  /** 内容可见性 */
  contentVisible: boolean
  /** 复制态(复制成功后短暂为 true,显示对勾) */
  copied: boolean
  /** 复制按钮 tooltip / aria-label */
  copyLabel: string
  /** 「更多」下拉条目 */
  moreItems: MessageMoreMenuItem[]
  onToggleVisibility: () => void
  /** 复制回调：需要事件对象做 stopPropagation，不能写成无参签名（否则运行时 e 为 undefined） */
  onCopy: (e: React.MouseEvent | React.KeyboardEvent) => void | Promise<void>
  onRegenerate: () => void
  onEdit: () => void
}

export function MessageActionsBar({
  messageId,
  isUser,
  streamingThis,
  isStreaming,
  contentLength,
  rating,
  versionInfo,
  onSelectMessageVersion,
  contentVisible,
  copied,
  copyLabel,
  moreItems,
  onToggleVisibility,
  onCopy,
  onRegenerate,
  onEdit,
}: MessageActionsBarProps) {
  const t = useTranslations('chat')
  return (
    <div className="flex items-center gap-1" data-testid={`message-actions-${messageId}`}>
      {/* 票59 2/3(2026-10-22 立):版本族切换器 —— 交互与 CanvasVersionMenu 同构
        (History 图标 + 下拉 + 点选)。只有族内 ≥2 个版本才渲染;切换只改读投影的
        激活版本,不写库、不发请求。 */}
      {versionInfo && onSelectMessageVersion && (
        <MessageVersionMenu
          versions={versionInfo.entries}
          activeId={messageId}
          onSelect={(id) => onSelectMessageVersion(versionInfo.rootId, id)}
        />
      )}
      {/* 外观 v3:单条消息样式覆盖(字号/字体/行高/字距/对齐/代码字号) */}
      <MessageStyleMenu messageId={messageId} />
      {/* AI 消息:Eye/EyeOff(内容可见性切换)— 原项目 toggleAssistantContentVisibility */}
      {!isUser && (
        <Tooltip content={contentVisible ? t('message.hideContent') : t('message.showContent')}>
          <Button
            variant="bare"
            size="icon-2xs"
            type="button"
            onClick={onToggleVisibility}
            data-testid={`message-visibility-${messageId}`}
            aria-label={contentVisible ? t('message.hideContent') : t('message.showContent')}
            className={ACTION_BTN_CLASS}
          >
            {contentVisible ? (
              <Eye className="h-4 w-4" aria-hidden />
            ) : (
              <EyeOff className="h-4 w-4" aria-hidden />
            )}
          </Button>
        </Tooltip>
      )}
      {/* Copy(复制)— AI + 用户,原项目 copyMessage */}
      <Tooltip content={copyLabel} side="top">
        <Button
          variant="bare"
          size="icon-2xs"
          type="button"
          onClick={onCopy}
          data-testid={`message-copy-${messageId}`}
          aria-label={copyLabel}
          className={ACTION_BTN_CLASS}
        >
          {copied ? (
            <Check className="h-4 w-4" aria-hidden />
          ) : (
            <Copy className="h-4 w-4" aria-hidden />
          )}
        </Button>
      </Tooltip>
      {/* 2026-11-16 降密度:钉选/收藏、朗读、下载、分享、分享回合、元数据、回退、发布、
          编辑(用户新版本/AI)、回复、评论、删除 —— 全部收进下方「更多」下拉。
          操作栏只保留三枚高频:可见性 / 复制 / 重新生成(或用户消息的编辑)。 */}
      {!isUser && !streamingThis && contentLength > 0 && (
        <MessageFeedbackActions messageId={messageId} initialRating={rating} />
      )}
      {/* AI 消息:Regenerate(重新生成)— 原项目 regenerateMessage,streaming 时禁用 */}
      {!isUser && (
        <Tooltip content={t('message.regenerate')} side="top">
          <span className="inline-flex">
            <Button
              variant="bare"
              size="icon-2xs"
              type="button"
              onClick={onRegenerate}
              disabled={streamingThis}
              data-testid={`message-regenerate-${messageId}`}
              aria-label={t('message.regenerate')}
              className={cn(ACTION_BTN_CLASS, 'disabled:opacity-40 disabled:cursor-not-allowed')}
            >
              <RefreshCw className="h-4 w-4" aria-hidden />
            </Button>
          </span>
        </Tooltip>
      )}
      {/* 用户消息:Edit(编辑)— 2026-09-12 立,四竞品对齐 P0-1,保存后从该条重跑。高频,留在外面。 */}
      {isUser && (
        <Tooltip content={t('message.edit')} side="top">
          <span className="inline-flex">
            <Button
              variant="bare"
              size="icon-2xs"
              type="button"
              onClick={onEdit}
              disabled={isStreaming}
              data-testid={`message-edit-${messageId}`}
              aria-label={t('message.edit')}
              className={cn(ACTION_BTN_CLASS, 'disabled:opacity-40 disabled:cursor-not-allowed')}
            >
              <Pencil className="h-4 w-4" aria-hidden />
            </Button>
          </span>
        </Tooltip>
      )}
      {/* 2026-11-16「更多」下拉:收纳其余低频操作。仅当确实存在可显示项时才渲染(≥1 条)。 */}
      {/* testid = message-more-<id>:组件 docstring 约定的稳定锚点,pin/bookmark/share/metadata 等用例据此展开菜单。 */}
      <MessageMoreMenu
        label={t('message.moreActions')}
        items={moreItems}
        testId={`message-more-${messageId}`}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
