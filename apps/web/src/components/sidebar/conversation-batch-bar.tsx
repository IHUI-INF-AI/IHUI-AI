// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useState } from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useTranslations } from 'next-intl'
import { Archive, ArchiveRestore, FolderInput, Star } from 'lucide-react'
import type { BatchConversationAction } from '@ihui/api-client'
import { Button, Checkbox } from '@ihui/ui-react'
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog'

/**
 * 侧栏批量动作条(V3 #62 第 62 票)。
 *
 * 契约:它**不持有**选中集 —— 全部选中状态由 useConversationSelection 单一持有者
 * 经 props 传入。这样"已选 N 项"与行内复选框不可能分叉。
 * 唯一的本地状态是"批量删除二次确认"这个瞬时 UI 态(不是选中集,不构成第二真相)。
 *
 * 动作面与侧栏行菜单、/chat/history 整页列表同口径:收藏 / 取消收藏 / 归档 / 取消归档 / 删除;
 * 2026-12-30 补齐收藏两枚(行菜单已新增收藏,批量动作不再缺位)。
 */
interface ConversationBatchBarProps {
  /** 当前可见且被选中的数量 */
  selectedCount: number
  /** 当前可见列表总数(为 0 时全选不可用) */
  totalCount: number
  /** 全选(复选框打勾) */
  allSelected: boolean
  /** 部分选中(复选框 indeterminate) */
  someSelected: boolean
  /** 批量请求在飞:所有动作互斥,避免两个批量写并行打架 */
  busy: boolean
  /** D186:在飞的具体动作(批量归档在途时归档钮文案切「正在归档任务...」) */
  busyAction?: BatchConversationAction | null
  /** 全选 / 全不选 */
  onToggleAll: (checked: boolean) => void
  /** 反选 */
  onInvert: () => void
  /** 批量移动到文件夹(选中集由宿主持有,这里只负责发起) */
  onMove: () => void
  /** 发起批量动作(delete 会先走二次确认,由本组件内部拦下) */
  onBatch: (action: BatchConversationAction) => void
  /**
   * 「取消选择」= 清空选中,但**留在**多选态。
   * 退出多选态的开关是标题行那枚 aria-pressed 的切换按钮,不重复一个出口:
   * 一个按钮同时"清空"和"退出",用户想重挑就得再点一次开关。
   */
  onCancel: () => void
}

export function ConversationBatchBar({
  selectedCount,
  totalCount,
  allSelected,
  someSelected,
  busy,
  busyAction = null,
  onToggleAll,
  onInvert,
  onMove,
  onBatch,
  onCancel,
}: ConversationBatchBarProps) {
  const t = useTranslations('chatHistory')
  const [pendingBatchDelete, setPendingBatchDelete] = useState(false)
  // 一次只能有一个动作在飞;删除二次确认打开时其余动作也一并禁用,避免
  // 确认框还在读旧的 count 而列表已被另一个动作改掉。
  const disabled = busy || selectedCount === 0

  return (
    <>
      <div
        role="group"
        aria-label={t('selectedCount', { count: selectedCount })}
        aria-live="polite"
        data-testid="conversation-batch-bar"
        className="flex flex-wrap items-center gap-1 px-1.5 py-1"
      >
        <Checkbox
          checked={allSelected ? true : someSelected ? 'indeterminate' : false}
          onCheckedChange={(checked) => onToggleAll(checked === true)}
          disabled={totalCount === 0}
          aria-label={t('selectAll')}
          data-testid="batch-select-all"
        />
        <span className="min-w-0 truncate text-size-caption font-medium tabular-nums text-muted-foreground">
          {t('selectedCount', { count: selectedCount })}
        </span>
        <Button
          variant="ghost"
          size="xs"
          onClick={onInvert}
          disabled={disabled || totalCount === 0}
          data-testid="batch-invert"
        >
          <span>{t('invertSelection')}</span>
        </Button>
        <Button
          variant="ghost"
          size="xs"
          onClick={onMove}
          disabled={disabled}
          data-testid="batch-move"
        >
          <FolderInput className="mr-1 h-3.5 w-3.5" />
          <span>{t('moveSelectedToGroup')}</span>
        </Button>
        <Button
          variant="ghost"
          size="xs"
          onClick={() => onBatch('favorite')}
          disabled={disabled}
          data-testid="batch-favorite"
        >
          <Star className="mr-1 h-3.5 w-3.5" />
          <span>{t('batchFavorite')}</span>
        </Button>
        <Button
          variant="ghost"
          size="xs"
          onClick={() => onBatch('unfavorite')}
          disabled={disabled}
          data-testid="batch-unfavorite"
        >
          <span>{t('batchUnfavorite')}</span>
        </Button>
        <Button
          variant="ghost"
          size="xs"
          onClick={() => onBatch('archive')}
          disabled={disabled}
          data-testid="batch-archive"
        >
          <Archive className="mr-1 h-3.5 w-3.5" />
          {/* D186:批量归档在途 →「正在归档任务...」(aria-busy 同步给读屏) */}
          <span aria-busy={busyAction === 'archive'}>
            {busyAction === 'archive' ? t('archivingChats') : t('batchArchive')}
          </span>
        </Button>
        <Button
          variant="ghost"
          size="xs"
          onClick={() => onBatch('unarchive')}
          disabled={disabled}
          data-testid="batch-unarchive"
        >
          <ArchiveRestore className="mr-1 h-3.5 w-3.5" />
          <span>{t('batchUnarchive')}</span>
        </Button>
        <RowDeleteButton
          variant="ghost"
          size="xs"
          className="text-destructive"
          onClick={() => setPendingBatchDelete(true)}
          disabled={disabled}
          data-testid="batch-delete-btn"
          tone="default"
          iconClassName="mr-1 h-3.5 w-3.5"
        >
          <span>{t('batchDelete')}</span>
        </RowDeleteButton>
        <Button
          variant="ghost"
          size="xs"
          onClick={onCancel}
          disabled={busy}
          data-testid="batch-cancel"
        >
          <span>{t('cancelSelection')}</span>
        </Button>
      </div>

      <ConfirmDialog
        open={pendingBatchDelete}
        title={t('batchDelete')}
        content={t('confirmBatchDelete', { count: selectedCount })}
        confirmText={t('batchDelete')}
        cancelText={t('cancelSelection')}
        variant="danger"
        loading={busy}
        onConfirm={() => {
          setPendingBatchDelete(false)
          onBatch('delete')
        }}
        onCancel={() => setPendingBatchDelete(false)}
      />
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
