// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Redo2, Save, Trash2, Undo2, X } from 'lucide-react'
import { Button, Input, Loading, NativeSelect, StatusPill } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { downloadBlob } from '@/lib/download'
import { useBeforeUnloadGuard } from '@/hooks/use-before-unload-guard'
import {
  addBoardConnector,
  addBoardElement,
  boardConnectorEndpoints,
  boardToSvg,
  bringBoardElementToFront,
  createBoardElement,
  duplicateBoardElement,
  parseBoard,
  removeBoardConnector,
  removeBoardElement,
  sendBoardElementToBack,
  serializeBoard,
  updateBoardConnectorLabel,
  updateBoardElement,
  type BoardDoc,
  type BoardElement,
  type BoardElementType,
} from './board-model'

interface BoardEditPanelProps {
  readonly file: Blob
  readonly name: string
  readonly onClose: () => void
  /** 保存成功后把编辑稿交给查看器刷新预览并写入版本链。 */
  readonly onSaved?: (blob: Blob, name: string) => void
  /** 把未保存状态与保存能力交给查看器：退出编辑或关闭查看器前确认，避免丢改稿。 */
  readonly registerSaveHandle?: (
    handle: {
      isDirty: () => boolean
      save: () => Promise<boolean>
    } | null,
  ) => void
}

const TYPE_LABEL: Record<BoardElementType, string> = {
  note: '便签',
  text: '文本',
  rect: '矩形',
}

interface DragState {
  mode: 'move' | 'resize'
  id: string
  startX: number
  startY: number
  orig: { x: number; y: number; w: number; h: number }
  snapshot: BoardDoc
}

const HISTORY_LIMIT = 50

/** 画板编辑面板：加载 .iboard → 画布拖拽移动/缩放 + 属性编辑（文案/坐标/颜色/置顶/删除）→ 保存为新版本。 */
export function BoardEditPanel({
  file,
  name,
  onClose,
  onSaved,
  registerSaveHandle,
}: BoardEditPanelProps) {
  const [doc, setDoc] = React.useState<BoardDoc | null>(null)
  const [error, setError] = React.useState<'invalid' | 'load' | null>(null)
  const [dirty, setDirty] = React.useState(false)
  useBeforeUnloadGuard(dirty)
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [connectTarget, setConnectTarget] = React.useState('')
  const [history, setHistory] = React.useState<{ past: BoardDoc[]; future: BoardDoc[] }>({
    past: [],
    future: [],
  })
  const docRef = React.useRef<BoardDoc | null>(null)
  const dragRef = React.useRef<DragState | null>(null)

  React.useEffect(() => {
    let cancelled = false
    docRef.current = null
    setDoc(null)
    setError(null)
    setDirty(false)
    setSelectedId(null)
    setHistory({ past: [], future: [] })
    void file
      .text()
      .then((text) => {
        if (cancelled) return
        const parsed = parseBoard(text)
        docRef.current = parsed
        setDoc(parsed)
      })
      .catch(() => {
        if (cancelled) return
        setError('invalid')
      })
    return () => {
      cancelled = true
    }
  }, [file])

  const apply = (
    updater: (current: BoardDoc) => BoardDoc,
    options?: { readonly record?: boolean },
  ): void => {
    const current = docRef.current
    if (!current) return
    const next = updater(current)
    if (next === current) return
    docRef.current = next
    setDoc(next)
    if (options?.record !== false) {
      setHistory((previous) => ({
        past: [...previous.past.slice(-(HISTORY_LIMIT - 1)), current],
        future: [],
      }))
    }
    setDirty(true)
  }

  const undo = (): void => {
    const previous = history.past[history.past.length - 1]
    const current = docRef.current
    if (!previous || !current) return
    docRef.current = previous
    setDoc(previous)
    setHistory({
      past: history.past.slice(0, -1),
      future: [current, ...history.future].slice(0, HISTORY_LIMIT),
    })
    setDirty(true)
  }

  const redo = (): void => {
    const next = history.future[0]
    const current = docRef.current
    if (!next || !current) return
    docRef.current = next
    setDoc(next)
    setHistory({
      past: [...history.past.slice(-(HISTORY_LIMIT - 1)), current],
      future: history.future.slice(1),
    })
    setDirty(true)
  }

  const addElement = (type: BoardElementType): void => {
    const count = docRef.current?.elements.length ?? 0
    const element = createBoardElement(type, {
      x: 40 + (count % 5) * 60,
      y: 40 + (count % 4) * 70,
      text: type === 'note' ? '便签' : type === 'text' ? '文本' : '',
    })
    apply((current) => addBoardElement(current, element))
    setSelectedId(element.id)
  }

  const beginDrag = (
    event: React.PointerEvent<HTMLElement>,
    element: BoardElement,
    mode: DragState['mode'],
  ): void => {
    event.preventDefault()
    event.stopPropagation()
    setSelectedId(element.id)
    const snapshot = docRef.current
    if (!snapshot) return
    dragRef.current = {
      mode,
      id: element.id,
      startX: event.clientX,
      startY: event.clientY,
      orig: { x: element.x, y: element.y, w: element.w, h: element.h },
      snapshot,
    }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLElement>): void => {
    const drag = dragRef.current
    if (!drag) return
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    if (drag.mode === 'move') {
      apply(
        (current) =>
          updateBoardElement(current, drag.id, { x: drag.orig.x + dx, y: drag.orig.y + dy }),
        { record: false },
      )
    } else {
      apply(
        (current) =>
          updateBoardElement(current, drag.id, { w: drag.orig.w + dx, h: drag.orig.h + dy }),
        { record: false },
      )
    }
  }

  const endDrag = (): void => {
    const drag = dragRef.current
    dragRef.current = null
    if (!drag) return
    const current = docRef.current
    if (current && current !== drag.snapshot) {
      setHistory((previous) => ({
        past: [...previous.past.slice(-(HISTORY_LIMIT - 1)), drag.snapshot],
        future: [],
      }))
    }
  }

  const save = (): void => {
    if (!doc) return
    const blob = new Blob([serializeBoard(doc)], { type: 'application/json' })
    setDirty(false)
    onSaved?.(blob, name)
  }

  React.useEffect(() => {
    if (!registerSaveHandle) return
    registerSaveHandle({
      isDirty: () => dirty,
      save: async () => {
        const current = docRef.current
        if (!current) return false
        const blob = new Blob([serializeBoard(current)], { type: 'application/json' })
        setDirty(false)
        onSaved?.(blob, name)
        return true
      },
    })
    return () => registerSaveHandle(null)
  })

  const handleSaveShortcut = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.nativeEvent.isComposing) return
    const target = event.target as HTMLElement | null
    const editingText =
      !!target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
    if (!editingText && selectedId && (event.key === 'Delete' || event.key === 'Backspace')) {
      event.preventDefault()
      event.stopPropagation()
      apply((current) => removeBoardElement(current, selectedId))
      setSelectedId(null)
      return
    }
    if (!editingText && event.key === 'Escape' && selectedId) {
      event.preventDefault()
      setSelectedId(null)
      return
    }
    if (
      !editingText &&
      selectedId &&
      (event.key === 'ArrowLeft' ||
        event.key === 'ArrowRight' ||
        event.key === 'ArrowUp' ||
        event.key === 'ArrowDown')
    ) {
      event.preventDefault()
      event.stopPropagation()
      const step = event.shiftKey ? 10 : 1
      const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0
      const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0
      apply((current) => {
        const target = current.elements.find((element) => element.id === selectedId)
        if (!target) return current
        return updateBoardElement(current, selectedId, { x: target.x + dx, y: target.y + dy })
      })
      return
    }
    const mod = event.metaKey || event.ctrlKey
    if (!mod) return
    const key = event.key.toLowerCase()
    if (key === 'd' && selectedId) {
      event.preventDefault()
      event.stopPropagation()
      const current = docRef.current
      if (!current) return
      const next = duplicateBoardElement(current, selectedId)
      if (next === current) return
      const copied = next.elements[next.elements.length - 1]
      apply(() => next)
      if (copied) setSelectedId(copied.id)
      return
    }
    if (key === 's') {
      event.preventDefault()
      event.stopPropagation()
      if (dirty) save()
    } else if (key === 'z') {
      event.preventDefault()
      event.stopPropagation()
      if (event.shiftKey) redo()
      else undo()
    } else if (key === 'y') {
      event.preventDefault()
      event.stopPropagation()
      redo()
    }
  }

  const exportSvg = (): void => {
    if (!doc) return
    const blob = new Blob([boardToSvg(doc)], { type: 'image/svg+xml;charset=utf-8' })
    downloadBlob(blob, `${(doc.name || name || '画板').replace(/\.iboard$/i, '')}.svg`)
  }

  if (error) {
    return (
      <div
        role="alert"
        data-testid="board-edit-error"
        className="m-4 rounded-xl border border-destructive/20 bg-destructive/5 px-3 py-3 text-body text-destructive"
      >
        画板文件格式无效，无法编辑。
      </div>
    )
  }
  if (!doc) {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="board-edit-loading"
        className="empty-state-center"
      >
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        加载中…
      </div>
    )
  }

  const selected = selectedId
    ? (doc.elements.find((element) => element.id === selectedId) ?? null)
    : null

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- 根容器监听编辑器级保存快捷键(Ctrl+S)，具体交互由内部控件处理，容器本身无需交互 role。
    <div
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden bg-shell-panel p-4"
      data-testid="board-edit-panel"
      onKeyDown={handleSaveShortcut}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="min-w-0 flex-1 truncate text-body font-medium">{doc.name || name}</span>
        {dirty ? <StatusPill className="bg-primary/10 text-foreground">未保存</StatusPill> : null}
        <div className="ml-auto flex items-center gap-2">
          <Tooltip content="撤销 · Ctrl+Z">
            <span className="inline-flex">
              <Button
                variant="ghost"
                size="icon-xs"
                data-testid="board-undo"
                aria-label="撤销"
                disabled={!doc || history.past.length === 0}
                onClick={undo}
              >
                <Undo2 className="h-3.5 w-3.5" />
              </Button>
            </span>
          </Tooltip>
          <Tooltip content="重做 · Ctrl+Y">
            <span className="inline-flex">
              <Button
                variant="ghost"
                size="icon-xs"
                data-testid="board-redo"
                aria-label="重做"
                disabled={!doc || history.future.length === 0}
                onClick={redo}
              >
                <Redo2 className="h-3.5 w-3.5" />
              </Button>
            </span>
          </Tooltip>
          <Button variant="outline" size="sm" data-testid="board-export-svg" onClick={exportSvg}>
            导出 SVG
          </Button>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="mr-1 h-3.5 w-3.5" />
            取消
          </Button>
          <Tooltip content="保存 · Ctrl+S">
            <span className="inline-flex">
              <Button size="sm" data-testid="board-save" disabled={!dirty} onClick={save}>
                <Save className="mr-1 h-3.5 w-3.5" />
                保存
              </Button>
            </span>
          </Tooltip>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-md border border-line-container bg-muted/20 px-2 py-1.5">
        <Button
          variant="outline"
          size="sm"
          data-testid="board-add-note"
          onClick={() => addElement('note')}
        >
          添加便签
        </Button>
        <Button
          variant="outline"
          size="sm"
          data-testid="board-add-text"
          onClick={() => addElement('text')}
        >
          添加文本
        </Button>
        <Button
          variant="outline"
          size="sm"
          data-testid="board-add-rect"
          onClick={() => addElement('rect')}
        >
          添加矩形
        </Button>
      </div>

      <div
        className="relative min-h-64 overflow-auto rounded-md border border-line-container bg-muted/20"
        data-testid="board-canvas"
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div className="relative" style={{ width: 960, height: 520 }}>
          {(doc.connectors ?? []).map((connector) => {
            const points = boardConnectorEndpoints(doc, connector)
            if (!points) return null
            return (
              <svg
                key={connector.id}
                className="pointer-events-none absolute inset-0 text-muted-foreground"
                width={960}
                height={520}
              >
                <line
                  x1={points.x1}
                  y1={points.y1}
                  x2={points.x2}
                  y2={points.y2}
                  stroke="currentColor"
                  strokeWidth={2}
                />
                {connector.label ? (
                  <text
                    x={(points.x1 + points.x2) / 2}
                    y={(points.y1 + points.y2) / 2 - 4}
                    textAnchor="middle"
                    className="fill-muted-foreground text-size-badge"
                  >
                    {connector.label}
                  </text>
                ) : null}
              </svg>
            )
          })}
          {doc.elements.length === 0 ? (
            <p className="p-4 text-body text-muted-foreground">画板还是空的，先添加一个元素。</p>
          ) : null}
          {doc.elements.map((element) => (
            <div
              key={element.id}
              data-testid={`board-canvas-element-${element.id}`}
              onPointerDown={(event) => beginDrag(event, element, 'move')}
              className={`absolute flex cursor-move select-none items-center justify-center overflow-hidden whitespace-pre-wrap break-words rounded-md border p-2 text-body text-foreground ${
                element.id === selectedId ? 'border-primary' : 'border-line-container'
              }`}
              style={{
                left: element.x,
                top: element.y,
                width: element.w,
                height: element.h,
                ...(element.color ? { backgroundColor: element.color } : {}),
              }}
            >
              {element.text || (element.type === 'rect' ? '' : TYPE_LABEL[element.type])}
              {element.id === selectedId ? (
                <span
                  data-testid="board-resize-handle"
                  onPointerDown={(event) => beginDrag(event, element, 'resize')}
                  className="absolute bottom-0 right-0 h-3 w-3 cursor-se-resize bg-primary"
                />
              ) : null}
            </div>
          ))}
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[200px_1fr] gap-3 overflow-hidden">
        <div className="flex min-h-0 flex-col gap-1 overflow-y-auto rounded-md border border-line-container p-2">
          {doc.elements.map((element) => (
            <Button
              key={element.id}
              variant="bare"
              size="auto"
              onClick={() => setSelectedId(element.id)}
              className={`truncate justify-start rounded-md px-2 py-1 text-left text-label ${
                element.id === selectedId
                  ? 'bg-primary/10 text-primary'
                  : 'text-foreground hover:bg-muted'
              }`}
            >
              {TYPE_LABEL[element.type]} · {element.text || '（空）'}
            </Button>
          ))}
        </div>

        <div className="flex min-h-0 flex-col gap-2 overflow-y-auto rounded-md border border-line-container p-3">
          {selected ? (
            <>
              <div className="text-label text-muted-foreground">{TYPE_LABEL[selected.type]}</div>
              <Input
                type="text"
                aria-label="元素文案"
                value={selected.text}
                onChange={(event) =>
                  apply((current) =>
                    updateBoardElement(current, selected.id, { text: event.target.value }),
                  )
                }
                placeholder="文案"
                className="h-8 bg-background px-2 text-body"
              />
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    ['x', 'X'],
                    ['y', 'Y'],
                    ['w', '宽'],
                    ['h', '高'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center gap-1 text-label text-muted-foreground"
                  >
                    {label}
                    <Input
                      type="number"
                      aria-label={`元素${label}`}
                      value={selected[key]}
                      onChange={(event) =>
                        apply((current) =>
                          updateBoardElement(current, selected.id, {
                            [key]: Number(event.target.value),
                          }),
                        )
                      }
                      className="h-8 w-20 bg-background px-2 text-body"
                    />
                  </label>
                ))}
                <label className="flex items-center gap-1 text-label text-muted-foreground">
                  颜色
                  <Input
                    type="color"
                    aria-label="元素颜色"
                    data-testid="board-color"
                    value={
                      selected.color && /^#[0-9a-fA-F]{6}$/.test(selected.color)
                        ? selected.color
                        : '#fde68a'
                    }
                    onChange={(event) =>
                      apply((current) =>
                        updateBoardElement(current, selected.id, { color: event.target.value }),
                      )
                    }
                    className="h-8 w-10 bg-background px-1 py-0"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <NativeSelect
                  aria-label="连线到"
                  data-testid="board-connect-target"
                  value={connectTarget}
                  onChange={(event) => setConnectTarget(event.target.value)}
                  className="h-8 w-auto bg-background"
                >
                  <option value="">连线到…</option>
                  {doc.elements
                    .filter((item) => item.id !== selected.id)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {TYPE_LABEL[item.type]} · {item.text || '（空）'}
                      </option>
                    ))}
                </NativeSelect>
                <Button
                  variant="outline"
                  size="sm"
                  data-testid="board-connect-add"
                  disabled={!connectTarget}
                  onClick={() => {
                    apply((current) => addBoardConnector(current, selected.id, connectTarget))
                    setConnectTarget('')
                  }}
                >
                  添加连线
                </Button>
              </div>
              {(doc.connectors ?? []).length > 0 ? (
                <div className="flex flex-col gap-1" data-testid="board-connector-list">
                  <span className="text-label text-muted-foreground">
                    连线（{doc.connectors?.length ?? 0}）
                  </span>
                  {(doc.connectors ?? []).map((connector) => {
                    const from = doc.elements.find((item) => item.id === connector.from)
                    const to = doc.elements.find((item) => item.id === connector.to)
                    return (
                      <div
                        key={connector.id}
                        className="flex items-center justify-between gap-2 text-label text-foreground"
                      >
                        <span className="truncate">
                          {from?.text || '（空）'} → {to?.text || '（空）'}
                        </span>
                        <Input
                          type="text"
                          aria-label="连线标签"
                          value={connector.label ?? ''}
                          placeholder="标签"
                          onChange={(event) =>
                            apply((current) =>
                              updateBoardConnectorLabel(current, connector.id, event.target.value),
                            )
                          }
                          className="h-7 w-24 bg-background px-2 text-label"
                        />
                        <Tooltip content="删除连线">
                          <span className="inline-flex">
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              aria-label="删除连线"
                              onClick={() =>
                                apply((current) => removeBoardConnector(current, connector.id))
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </span>
                        </Tooltip>
                      </div>
                    )
                  })}
                </div>
              ) : null}
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  data-testid="board-front"
                  onClick={() => apply((current) => bringBoardElementToFront(current, selected.id))}
                >
                  置顶
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  data-testid="board-back"
                  onClick={() => apply((current) => sendBoardElementToBack(current, selected.id))}
                >
                  置底
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  data-testid="board-duplicate"
                  onClick={() => apply((current) => duplicateBoardElement(current, selected.id))}
                >
                  复制元素
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  data-testid="board-remove"
                  onClick={() => {
                    apply((current) => removeBoardElement(current, selected.id))
                    setSelectedId(null)
                  }}
                >
                  <Trash2 className="mr-1 h-3.5 w-3.5" />
                  删除元素
                </Button>
              </div>
            </>
          ) : (
            <p className="text-label text-muted-foreground">
              在画布上点选元素拖拽移动（右下角缩放），也可从左侧列表选中编辑属性。
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
