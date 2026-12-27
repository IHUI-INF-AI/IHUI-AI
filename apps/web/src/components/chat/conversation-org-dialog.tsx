// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// D20 会话文件夹/标签编辑对话框(G-11)。纯受控组件:不直接碰 store / 网络,
// 元数据读写由调用方(sidebar-chat-history / 会话列表)注入;归一化与上限
// 复用 @ihui/shared conversation-org,不建第二套规则。

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { FolderOpen, Tag, X } from 'lucide-react'

import {
  DEFAULT_CONVERSATION_TITLE,
  normalizeOrgName,
  normalizeTagList,
  ORG_FOLDER_MAX_LENGTH,
  plainTitleText,
  type ConversationOrgMeta,
} from '@ihui/shared'

import { cn } from '@/lib/utils'
import { ConversationFolderAdmin } from '@/components/chat/conversation-folder-admin'
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
} from '@ihui/ui-react'

export interface ConversationOrgSubmitValue {
  folder: string | null
  tags: string[]
}

export function ConversationOrgDialog({
  open,
  onOpenChange,
  conversationTitle,
  meta,
  folders,
  saving = false,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 仅用于标题区上下文展示 */
  conversationTitle: string
  /** 打开时的已保存元数据(每次 open 重置本地编辑态) */
  meta: ConversationOrgMeta
  /** 已存在的文件夹名(点击即填入,起联想作用) */
  folders: readonly string[]
  saving?: boolean
  onSubmit: (next: ConversationOrgSubmitValue) => void
}) {
  const t = useTranslations('aiChat.org')
  const tc = useTranslations('aiChat')

  const [folderInput, setFolderInput] = React.useState('')
  const [tags, setTags] = React.useState<string[]>([])
  const [tagInput, setTagInput] = React.useState('')
  const tagInputRef = React.useRef<HTMLInputElement>(null)

  // 每次 open 以已保存元数据重置本地编辑态(关闭即弃,不做半途持久化)
  React.useEffect(() => {
    if (open) {
      setFolderInput(meta.folder ?? '')
      setTags(meta.tags ?? [])
      setTagInput('')
    }
  }, [open, meta])

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // W-05:输入法组合态的 Enter/逗号是候选词上屏,不能当成「加标签」,否则中文标签被截断
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    if (e.key !== 'Enter' && e.key !== ',') return
    e.preventDefault()
    const value = tagInput.trim()
    if (!value) return
    setTags((prev) => normalizeTagList([...prev, value]))
    setTagInput('')
    tagInputRef.current?.focus()
  }

  const handleSubmit = () => {
    const folder = normalizeOrgName(folderInput, ORG_FOLDER_MAX_LENGTH)
    onSubmit({ folder: folder || null, tags: normalizeTagList(tags) })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="min-[640px]:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
        </DialogHeader>
        {conversationTitle && (
          <p className="truncate text-label text-muted-foreground" data-testid="org-dialog-title">
            {/* 2026-11-23:弹窗里回显的会话标题也是纯文本面 —— 与侧栏同一份净化兜底。 */}
            {plainTitleText(conversationTitle) ?? DEFAULT_CONVERSATION_TITLE}
          </p>
        )}
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="flex items-center gap-1 text-body font-medium text-muted-foreground">
              <FolderOpen className="h-3.5 w-3.5" />
              {t('folderLabel')}
            </label>
            <Input
              value={folderInput}
              onChange={(e) => setFolderInput(e.target.value)}
              placeholder={t('folderPlaceholder')}
              maxLength={ORG_FOLDER_MAX_LENGTH}
              data-testid="org-folder-input"
            />
            {folders.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {folders.map((f) => (
                  <Button
                    variant="bare"
                    key={f}
                    type="button"
                    onClick={() => setFolderInput(f)}
                    className={cn(
                      'h-auto',
                      'inline-flex max-w-full items-center rounded-md border border-line-container px-1.5 py-0.5 text-size-caption transition-colors',
                      'hover:bg-muted',
                    )}
                  >
                    <span className="min-w-0 truncate">{f}</span>
                  </Button>
                ))}
              </div>
            )}
          </div>
          <div className="space-y-1.5">
            <label className="flex items-center gap-1 text-body font-medium text-muted-foreground">
              <Tag className="h-3.5 w-3.5" />
              {t('tagsLabel')}
            </label>
            <Input
              ref={tagInputRef}
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={handleTagKeyDown}
              placeholder={t('tagPlaceholder')}
              data-testid="org-tag-input"
            />
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    data-testid="org-tag-chip"
                    className="inline-flex h-5 min-w-0 items-center gap-0.5 rounded-md bg-muted px-1.5 text-size-caption"
                  >
                    <span className="min-w-0 truncate">{tag}</span>
                    <Button
                      variant="icon-muted"
                      size="icon-3xs"
                      type="button"
                      onClick={() => setTags((prev) => prev.filter((x) => x !== tag))}
                      aria-label={t('removeTagAria', { tag })}
                      data-testid={`org-tag-remove-${tag}`}
                      className="shrink-0 p-[calc(var(--spacing-2xs)_-_1px)] hover:bg-accent"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* D165:分组本身是一等实体,它的重命名/置顶/删除放在这里(容器组件自带 store 订阅),
              会话级归属仍走本对话框的 onSubmit —— 两条写路径写的是同一个服务端 store。 */}
          <ConversationFolderAdmin />
        </div>
        <DialogFooter>
          <Button variant="ghost" className="bg-muted" onClick={() => onOpenChange(false)}>
            {tc('renameDialog.cancel')}
          </Button>
          <Button onClick={handleSubmit} disabled={saving} data-testid="org-dialog-save">
            {tc('renameDialog.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default ConversationOrgDialog
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
