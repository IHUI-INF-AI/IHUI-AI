// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Modal } from './Modal'
import { TapTarget, Button } from '@ihui/ui-react'

/**
 * 全站唯一确认弹窗（2026-12-13 收敛）。
 *
 * 此前 `common/ConfirmDialog`（Dialog + description）与 `feedback/ConfirmDialog`（Modal + content）
 * 各写一套，调用方按 import 路径分叉，危险色、取消键、加载态和 testid 都不一致。
 * 现在只保留这一份：同时接受 description 字符串与 content 节点，兼容 danger/destructive 两种历史命名，
 * 并保留 loading/loadingText、hideCancel 与既有 data-testid，旧调用方无需改业务代码。
 */
interface ConfirmDialogProps {
  open: boolean
  title?: string
  /** 纯文本说明（旧 common/ConfirmDialog 的 description 口径）。 */
  description?: React.ReactNode
  /** 自定义内容（旧 feedback/ConfirmDialog 的 content 口径）；与 description 同时存在时以 content 为准。 */
  content?: React.ReactNode
  confirmText?: string
  cancelText?: string
  /** destructive 是旧 common 口径，danger 是旧 feedback 口径，二者同义。 */
  variant?: 'default' | 'danger' | 'destructive'
  hideCancel?: boolean
  onConfirm: () => void
  onCancel: () => void
  loading?: boolean
  /** loading 时确认钮文案（D186 归档在途等本地化在途文案；默认保留旧兜底“处理中...”）。 */
  loadingText?: string
  /** 自定义弹层宿主（命令式确认服务从工作区触发时传工作区卡片）。 */
  portalContainer?: Element | null
}

export function ConfirmDialog({
  open,
  title,
  description,
  content,
  confirmText,
  cancelText,
  variant = 'default',
  hideCancel = false,
  onConfirm,
  onCancel,
  loading = false,
  loadingText,
  portalContainer,
}: ConfirmDialogProps) {
  const t = useTranslations('common')
  const resolvedTitle = title ?? t('confirmTitle')
  const resolvedConfirm = confirmText ?? t('confirm')
  const resolvedCancel = cancelText ?? t('cancel')
  const resolvedLoading = loadingText ?? t('processing')
  const danger = variant === 'danger' || variant === 'destructive'
  const body = content ?? description
  return (
    <Modal
      open={open}
      portalContainer={portalContainer}
      onClose={onCancel}
      title={
        <div className="flex items-center gap-2">
          {danger && <AlertTriangle className="h-5 w-5 text-destructive" />}
          {resolvedTitle}
        </div>
      }
      size="sm"
      footer={
        <>
          {!hideCancel && (
            <Button
              variant="bare"
              size="xs"
              onClick={onCancel}
              data-testid="confirm-cancel-button"
              className="rounded-md border border-line-container bg-foreground/5 px-3 text-label font-medium text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
            >
              {resolvedCancel}
            </Button>
          )}
          <TapTarget
            onClick={onConfirm}
            disabled={loading}
            data-testid="confirm-button"
            className={cn(
              'h-7 rounded-md px-3 text-label font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50',
              danger ? 'bg-destructive' : 'bg-primary',
            )}
          >
            {loading ? resolvedLoading : resolvedConfirm}
          </TapTarget>
        </>
      }
    >
      {body}
    </Modal>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
