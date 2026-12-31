// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ArrowUpRight } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Copy, Check, Trash2 } from 'lucide-react'

import type { NoticeDetailData } from '@ihui/types'
import { noticeDetailCopyText } from '@ihui/shared/notifications'
import { Loading, Button } from '@ihui/ui-react'
import { Modal } from '@/components/feedback'
import { formatDate } from '@/lib/date-utils'
import { useCopyFeedback } from '@/hooks/use-copy-feedback'
import { NOTICE_TYPE_META } from './NotificationCenter'

export interface NoticeDetailDialogProps {
  /** null = 关闭;非空 = 显示该条全文 */
  detail: NoticeDetailData | null
  onClose: () => void
  /** 「查看会话」:detail.sessionId 存在且传了回调才渲染入口 */
  onOpenSession?: (sessionId: string) => void
  /** 删除本条:不传则不渲染删除入口(系统公告等只读消息不提供删除) */
  onDelete?: (id: string) => void
  /** 删除进行中:禁用删除入口并显示加载态,避免重复提交 */
  deletePending?: boolean
  /** 删除失败回显:留在详情弹层内,不关闭也不丢正文 */
  deleteError?: string | null
}

/** 站内消息全文弹窗(2026-11-27 三端统一口径:单击消息 = 就地看全文)。
 *
 *  列表行只显示截断的标题/摘要,详情必须给出**完整正文**(换行保留、可滚动),
 *  并把「复制」「查看会话」放进弹层,而不是让用户点一下只看到"已读"状态变化。
 *  Web 端壳;RN/小程序共用 packages/app 的同字段 Sheet,数据投影三端共用 @ihui/shared。 */
export function NoticeDetailDialog({
  detail,
  onClose,
  onOpenSession,
  onDelete,
  deletePending = false,
  deleteError = null,
}: NoticeDetailDialogProps) {
  const t = useTranslations('messageDetail')
  const tc = useTranslations('common')
  const locale = useLocale()
  const { copied, copy, reset: resetCopied } = useCopyFeedback()

  // 每次换一条消息都要重置复制态,否则上一条的「已复制」会串到这一条。
  React.useEffect(() => {
    resetCopied()
  }, [detail?.id, resetCopied])

  const handleCopy = () => {
    if (!detail) return
    const text = noticeDetailCopyText(detail)
    if (!text) return
    void copy(text)
  }

  // 列表与详情的类型图标同源(NotificationCenter 的 NOTICE_TYPE_META),不端内另抄一份。
  const meta = NOTICE_TYPE_META[detail?.level ?? 'info'] ?? NOTICE_TYPE_META.info
  const Icon = meta.icon

  return (
    <Modal open={detail !== null} onClose={onClose} size="md" title={t('title')}>
      {detail && (
        <div className="flex flex-col gap-3">
          <div className="flex items-start gap-2.5">
            <span
              className={`mt-[calc(var(--spacing-2xs)_-_1px)] flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${meta.tone}`}
            >
              <Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="break-words section-title-sm leading-snug text-foreground">
                {detail.title || t('title')}
              </p>
              {detail.createdAt && (
                <p className="mt-0.5 text-label tabular-nums text-muted-foreground">
                  {formatDate(detail.createdAt, locale)}
                </p>
              )}
            </div>
          </div>
          {/* 全文区:保留换行与长串换行,超长内容内部滚动,不把弹窗撑出屏幕 */}
          <div className="max-h-[55vh] overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted-soft px-3 py-2.5 text-body leading-relaxed text-foreground">
            {detail.content || t('notFound')}
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="sm" onClick={handleCopy} disabled={!detail.content}>
                {copied ? (
                  <Check className="mr-1 h-3.5 w-3.5" />
                ) : (
                  <Copy className="mr-1 h-3.5 w-3.5" />
                )}
                {copied ? t('copied') : t('copy')}
              </Button>
              {onDelete && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => onDelete(detail.id)}
                  disabled={deletePending}
                  aria-busy={deletePending || undefined}
                  data-testid="notice-detail-delete"
                >
                  {deletePending ? (
                    <Loading iconOnly size="md" className="mr-1 h-3.5 w-3.5" />
                  ) : (
                    <Trash2 className="mr-1 h-3.5 w-3.5" />
                  )}
                  {tc('delete')}
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              {detail.sessionId && onOpenSession && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenSession(detail.sessionId as string)}
                >
                  {t('viewSession')}
                  <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
                </Button>
              )}
              <Button size="sm" onClick={onClose} data-testid="notice-detail-close">
                {tc('close')}
              </Button>
            </div>
          </div>
          {deleteError && (
            <p role="alert" className="text-label text-destructive">
              {deleteError}
            </p>
          )}
        </div>
      )}
    </Modal>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
