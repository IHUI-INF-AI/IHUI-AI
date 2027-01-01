// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'
import { Copy, Highlighter, MapPin, Trash2, X } from 'lucide-react'
import {
  TapTarget,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Textarea,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { workspacePortalHost } from '@/lib/workspace-fixed-layer'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { NEWS_READER_BODY_ID, scrollReaderRectIntoView } from './news-reader'
import {
  READER_NOTE_COLORS,
  READER_NOTE_COLOR_LABEL,
  READER_NOTE_MAX_TEXT_LENGTH,
  READER_NOTE_SWATCH_HEX,
  findReaderAnnotationMark,
  type ReaderNoteColor,
} from './news-reader-notes'
import {
  READER_SELECTION_TOOLBAR_WIDTH,
  type NewsReaderAnnotationsController,
} from './use-news-reader-annotations'

const ANNOTATION_STYLE = `
  #news-reader-body mark[data-news-annotation-id] {
    color: inherit;
    border-radius: var(--radius-xs);
    padding: 0 1px;
    cursor: pointer;
    box-decoration-break: clone;
    -webkit-box-decoration-break: clone;
    transition: background-color 150ms ease, box-shadow 150ms ease;
  }
  #news-reader-body mark[data-news-annotation-id][data-news-annotation-color='yellow'] {
    color: #1a1a1a;
    background-color: #fbe4ad;
    /* 豁免类别：批注下划线效果光,不是层级投影 */
    box-shadow: inset 0 -2px 0 rgba(217, 148, 20, 0.7);
  }
  #news-reader-body mark[data-news-annotation-id][data-news-annotation-color='green'] {
    color: #1a1a1a;
    background-color: #d5efe2;
    /* 豁免类别：批注下划线效果光,不是层级投影 */
    box-shadow: inset 0 -2px 0 rgba(36, 138, 96, 0.65);
  }
  #news-reader-body mark[data-news-annotation-id][data-news-annotation-color='blue'] {
    color: #1a1a1a;
    background-color: #d7e5fb;
    /* 豁免类别：批注下划线效果光,不是层级投影 */
    box-shadow: inset 0 -2px 0 rgba(55, 114, 204, 0.62);
  }
  #news-reader-body mark[data-news-annotation-id][data-news-annotation-color='pink'] {
    color: #1a1a1a;
    background-color: #f8dbe6;
    /* 豁免类别：批注下划线效果光,不是层级投影 */
    box-shadow: inset 0 -2px 0 rgba(207, 76, 126, 0.62);
  }
`

function scrollToAnnotationMark(id: string): void {
  const root = document.getElementById(NEWS_READER_BODY_ID)
  if (!root) return
  const mark = findReaderAnnotationMark(root, id)
  if (!mark) return
  const toolbar = document.querySelector<HTMLElement>('.news-reader-toolbar')
  const topInset = (toolbar?.getBoundingClientRect().height ?? 0) + 28
  scrollReaderRectIntoView(mark.getBoundingClientRect(), mark, topInset)
}

function NoteSwatch({ color }: { color: ReaderNoteColor }) {
  return (
    <span
      aria-hidden
      className="h-2.5 w-2.5 shrink-0 rounded-full"
      style={{ backgroundColor: READER_NOTE_SWATCH_HEX[color] }}
    />
  )
}

export function NewsReaderAnnotations({
  controller,
}: {
  controller: NewsReaderAnnotationsController
}) {
  const {
    annotations,
    panelOpen,
    setPanelOpen,
    activeId,
    setActiveId,
    color,
    setColor,
    selection,
    dismissSelection,
    saveHighlight,
    updateNote,
    removeAnnotation,
    clearAll,
    copyNotesMarkdown,
  } = controller
  const [confirmClear, setConfirmClear] = React.useState(false)
  const confirmTimer = React.useRef<number | null>(null)

  React.useEffect(() => {
    if (!panelOpen) setConfirmClear(false)
  }, [panelOpen])

  React.useEffect(
    () => () => {
      if (confirmTimer.current) window.clearTimeout(confirmTimer.current)
    },
    [],
  )

  const handleClearClick = () => {
    if (!confirmClear) {
      setConfirmClear(true)
      if (confirmTimer.current) window.clearTimeout(confirmTimer.current)
      confirmTimer.current = window.setTimeout(() => setConfirmClear(false), 3000)
      return
    }
    if (confirmTimer.current) window.clearTimeout(confirmTimer.current)
    setConfirmClear(false)
    clearAll()
  }

  const handleLocate = (id: string) => {
    setPanelOpen(false)
    window.setTimeout(() => scrollToAnnotationMark(id), 80)
  }

  // 2026-12-28:批注选区工具条属于工作区内容,portal 进 [data-workspace-card] 并按卡片内坐标定位
  // (卡内 fixed 包含块=卡片)、层级取 z-overlay(高于页面粘性栏,低于弹窗);卡外回退 body 视口口径。
  const portalHost = typeof document === 'undefined' ? null : workspacePortalHost()
  const portalCardRect =
    portalHost && typeof document !== 'undefined' && portalHost !== document.body
      ? portalHost.getBoundingClientRect()
      : null
  let toolbarStyle: React.CSSProperties | null = null
  if (selection) {
    if (portalCardRect) {
      const width = Math.min(
        READER_SELECTION_TOOLBAR_WIDTH,
        Math.max(120, portalCardRect.width - 16),
      )
      const left = Math.min(
        Math.max(8, selection.left - portalCardRect.left),
        Math.max(8, portalCardRect.width - width - 8),
      )
      const top = Math.min(
        Math.max(8, selection.top - portalCardRect.top),
        Math.max(8, portalCardRect.height - 52),
      )
      toolbarStyle = { top, left, width }
    } else if (typeof window !== 'undefined') {
      const width = Math.min(READER_SELECTION_TOOLBAR_WIDTH, Math.max(120, window.innerWidth - 16))
      const left = Math.min(Math.max(8, selection.left), Math.max(8, window.innerWidth - width - 8))
      const top = Math.min(Math.max(8, selection.top), Math.max(8, window.innerHeight - 52))
      toolbarStyle = { top, left, width }
    }
  }

  return (
    <>
      <style>{ANNOTATION_STYLE}</style>

      {portalHost &&
        createPortal(
          <>
            {selection && (
              <TapTarget asChild><div
                data-news-annotation-toolbar
                role="toolbar"
                aria-label="批注选区工具"
                className="fixed z-overlay flex items-center gap-0.5 rounded-lg border border-line-container bg-card p-1.5 text-foreground shadow-elevation-sm"
                style={toolbarStyle ?? undefined}
                onMouseDown={(event) => event.preventDefault()}
              >
                {READER_NOTE_COLORS.map((item) => (
                  <Button
                    key={item}
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={READER_NOTE_COLOR_LABEL[item]}
                    aria-pressed={color === item}
                    className={cn(
                      'shrink-0',
                      color === item
                        ? 'border border-line-selected bg-accent'
                        : 'border border-transparent',
                    )}
                    onClick={() => setColor(item)}
                  >
                    <span
                      aria-hidden
                      className="h-3.5 w-3.5 rounded-full"
                      style={{ backgroundColor: READER_NOTE_SWATCH_HEX[item] }}
                    />
                  </Button>
                ))}
                <span aria-hidden className="mx-0.5 h-4 shrink-0" />
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  className="shrink-0"
                  onClick={() => saveHighlight(false)}
                >
                  高亮
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="secondary"
                  className="shrink-0"
                  onClick={() => saveHighlight(true)}
                >
                  写想法
                </Button>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label="关闭选区工具栏"
                  className="ml-auto shrink-0"
                  onClick={dismissSelection}
                >
                  <X aria-hidden />
                </Button>
              </div></TapTarget>
            )}
          </>,
          portalHost,
        )}

      <Dialog open={panelOpen} onOpenChange={setPanelOpen}>
        <DialogContent className="grid-cols-1 max-h-[82vh] max-w-lg overflow-x-hidden overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Highlighter className="h-4 w-4" aria-hidden />
              精读批注
            </DialogTitle>
            <DialogDescription>
              {annotations.length > 0
                ? `本文共 ${annotations.length} 条批注，选中文字即可高亮或写想法；内容只保存在当前浏览器。`
                : '划选正文文字即可高亮或写想法；批注只保存在当前浏览器。'}
            </DialogDescription>
          </DialogHeader>

          {annotations.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-xl bg-muted-soft px-4 py-8 text-center text-body-sm text-muted-foreground">
              <p>
                还没有批注。关闭本窗口后，在正文中划选一段文字，选择颜色并点击“高亮”或“写想法”。
              </p>
              <AiAssistButton ctx={{ channel: 'list', errorCode: 'news.reader.no_annotations' }} />
            </div>
          ) : (
            <div className="space-y-2">
              {annotations.map((item, index) => {
                const active = item.id === activeId
                return (
                  <article
                    key={item.id}
                    className={cn(
                      'rounded-xl border p-3 transition-colors',
                      active
                        ? 'border-line-selected bg-accent'
                        : 'border-line-container bg-card hover:bg-muted/40',
                    )}
                  >
                    <Button
                      size="auto"
                      type="button"
                      variant="ghost"
                      aria-expanded={active}
                      className="w-full items-start justify-start whitespace-normal p-0 text-left font-normal hover:bg-transparent"
                      onClick={() => setActiveId(active ? null : item.id)}
                    >
                      <NoteSwatch color={item.color} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-caption text-muted-foreground">
                          {READER_NOTE_COLOR_LABEL[item.color]} · 批注 {index + 1}
                        </span>
                        <span className="mt-0.5 line-clamp-2 block text-body-sm text-foreground">
                          “{item.quote}”
                        </span>
                        {!active && item.note.trim() && (
                          <span className="mt-1.5 line-clamp-2 block text-caption text-muted-foreground">
                            想法：{item.note.trim()}
                          </span>
                        )}
                      </span>
                    </Button>

                    {active && (
                      <div className="mt-3 space-y-2">
                        <Textarea
                          value={item.note}
                          rows={3}
                          maxLength={READER_NOTE_MAX_TEXT_LENGTH}
                          aria-label="批注想法"
                          placeholder="写下你的想法…（自动保存）"
                          onChange={(event) => updateNote(item.id, event.target.value)}
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            size="xs"
                            variant="secondary"
                            onClick={() => handleLocate(item.id)}
                          >
                            <MapPin className="h-3.5 w-3.5" aria-hidden />
                            定位原文
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant="ghost"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => removeAnnotation(item.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden />
                            删除
                          </Button>
                        </div>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              {annotations.length > 0 && (
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  className={cn(
                    'text-muted-foreground hover:text-destructive',
                    confirmClear && 'text-destructive',
                  )}
                  onClick={handleClearClick}
                >
                  {confirmClear ? '再点一次确认清空' : '清空全部'}
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="xs"
                variant="secondary"
                disabled={annotations.length === 0}
                onClick={() => void copyNotesMarkdown()}
              >
                <Copy className="h-3.5 w-3.5" aria-hidden />
                复制笔记 MD
              </Button>
              <Button type="button" size="xs" onClick={() => setPanelOpen(false)}>
                完成
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
