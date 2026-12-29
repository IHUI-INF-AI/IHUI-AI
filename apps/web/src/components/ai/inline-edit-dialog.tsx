// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle } from '@/components/icons/lucide-safe'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Check, X, Sparkles } from 'lucide-react'
import { Input, Loading, Button, CloseButton } from '@ihui/ui-react'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { useInlineEditStore } from '@/stores/inline-edit'
import { useInlineEdit } from '@/hooks/use-inline-edit'

/** 层栈 id(见 @/lib/overlay-stack):Inline Edit 对话框的 Esc 只在栈顶时被消费 */
const INLINE_EDIT_DIALOG_OVERLAY_ID = 'inline-edit-dialog'

/**
 * Inline Edit 对话框(Cmd+K 触发)。
 *
 * UX 对齐 VSCode Cmd+K:浮在编辑器顶部居中,输入修改指令 → AI 流式生成 → Accept/Reject。
 *
 * 视觉约束(AGENTS.md §4):
 * - compact 紧凑、elegant 优雅
 * - 禁止 rounded-full / divide-y / hr / 蓝色发光边框
 * - 中文字体垂直对齐自动应用(globals.css 全局规则,:where(button,a,...) > span 自动 translateY)
 */

const PREVIEW_MAX_CHARS = 200

export function InlineEditDialog() {
  const t = useTranslations('inlineEdit')
  const isOpen = useInlineEditStore((s) => s.isOpen)
  const selection = useInlineEditStore((s) => s.selection)
  const status = useInlineEditStore((s) => s.status)
  const instruction = useInlineEditStore((s) => s.instruction)
  const generatedPatch = useInlineEditStore((s) => s.generatedPatch)
  const error = useInlineEditStore((s) => s.error)
  const turns = useInlineEditStore((s) => s.turns)
  const setInstruction = useInlineEditStore((s) => s.setInstruction)

  const { startEdit, acceptPatch, rejectPatch, closeInlineEdit } = useInlineEdit()
  const inputRef = React.useRef<HTMLInputElement>(null)

  // 层栈注册:isOpen → 入栈(成为栈顶);close/unmount → 出栈。
  React.useEffect(() => {
    if (!isOpen) return
    pushOverlay(INLINE_EDIT_DIALOG_OVERLAY_ID)
    return () => popOverlay(INLINE_EDIT_DIALOG_OVERLAY_ID)
  }, [isOpen])

  // 打开时自动聚焦输入框
  React.useEffect(() => {
    if (isOpen) {
      const t = setTimeout(() => inputRef.current?.focus(), 30)
      return () => clearTimeout(t)
    }
  }, [isOpen])

  // ESC 关闭(Enter 提交,Cmd+Enter 兜底)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      // 只让栈顶那一层消费 Esc:多层同时打开时,一次 Esc 关最上层
      if (!isTopOverlay(INLINE_EDIT_DIALOG_OVERLAY_ID)) return
      e.preventDefault()
      closeInlineEdit()
      return
    }
    const isSubmit = e.key === 'Enter' && (e.metaKey || e.ctrlKey || !e.shiftKey)
    if (isSubmit && status !== 'loading' && instruction.trim()) {
      e.preventDefault()
      void startEdit(instruction)
    }
  }

  if (!isOpen || !selection) return null

  const preview =
    selection.selectedText.length > PREVIEW_MAX_CHARS
      ? selection.selectedText.slice(0, PREVIEW_MAX_CHARS) + '…'
      : selection.selectedText

  const isStreaming = status === 'loading'
  const isDone = status === 'done' && generatedPatch.length > 0
  const isError = status === 'error'

  return (
    <div
      aria-label={t('dialogAriaLabel')}
      className="absolute left-1/2 top-2 z-30 flex max-w-[min(640px,calc(100%-1rem))] -translate-x-1/2 flex-col gap-2 rounded-xl border border-line-container bg-card p-2 shadow-elevation-md"
    >
      {/* 顶部输入栏 */}
      <div className="flex items-center gap-1.5">
        <Sparkles className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        {turns.length > 0 && (
          <span className="shrink-0 rounded-md bg-muted/60 px-1.5 py-0.5 text-size-badge text-muted-foreground">
            {t('turnBadge', { n: turns.length + 1 })}
          </span>
        )}
        <Input
          ref={inputRef}
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={turns.length > 0 ? t('followUpPlaceholder') : t('editDescPlaceholder')}
          disabled={isStreaming}
          className="h-auto w-auto min-w-0 flex-1 border-0 bg-transparent px-0 py-0 text-body shadow-none outline-none placeholder:text-muted-foreground/60 disabled:opacity-60"
        />
        {isStreaming ? (
          <Button
            variant="bare"
            size="icon-3xs"
            onClick={() => {
              closeInlineEdit()
            }}
            className="text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label={t('stopAriaLabel')}
          >
            <Loading iconOnly size="md" className="h-3.5 w-3.5" />
          </Button>
        ) : (
          <CloseButton onClick={() => closeInlineEdit()} aria-label={t('closeAriaLabel')} />
        )}
      </div>

      {/* 选中代码预览(单行截断) */}
      {!isDone && !isError && (
        <div className="flex items-center gap-1.5 rounded-md bg-muted/40 px-2 py-1">
          <span className="shrink-0 text-size-badge uppercase tracking-wide text-muted-foreground/70">
            {selection.language}
          </span>
          <code className="min-w-0 flex-1 truncate font-mono text-label text-muted-foreground">
            {preview || t('emptySelection')}
          </code>
        </div>
      )}

      {/* 流式生成的 patch 预览(可滚动,最多 4 行高) */}
      {(isStreaming || isDone) && generatedPatch && (
        <pre className="max-h-28 overflow-auto rounded-md bg-muted/30 p-2 font-mono text-label text-foreground">
          {generatedPatch}
        </pre>
      )}

      {/* 错误态 */}
      {isError && (
        <div className="flex items-center gap-1.5 rounded-md bg-destructive/10 px-2 py-1 text-label text-destructive">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{error || t('errorFallback')}</span>
        </div>
      )}

      {/* 底部操作栏:仅 done 态显示 Accept/Reject(可继续输入指令迭代,1-6) */}
      {isDone && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-size-badge text-muted-foreground/70">{t('followUpHint')}</span>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              onClick={rejectPatch}
              className="flex items-center gap-1 rounded-md border border-line-container bg-background px-2 py-1 text-label text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-3 w-3" />
              <span>{t('reject')}</span>
            </Button>
            <Button
              onClick={acceptPatch}
              className="flex items-center gap-1 rounded-md bg-cta px-2 py-1 text-label text-cta-foreground hover:bg-cta/90"
            >
              <Check className="h-3 w-3" />
              <span>{t('accept')}</span>
            </Button>
          </div>
        </div>
      )}

      {/* 空闲态:键盘提示 */}
      {!isStreaming && !isDone && !isError && (
        <div className="text-size-badge text-muted-foreground/70">
          <kbd className="rounded-md border border-line-container bg-background px-1">Enter</kbd>
          <span> {t('hintSubmit')} · </span>
          <kbd className="rounded-md border border-line-container bg-background px-1">Esc</kbd>
          <span> {t('hintCancel')}</span>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
