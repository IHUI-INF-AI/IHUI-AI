// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Save, Trash2, X } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import {
  addBoardElement,
  bringBoardElementToFront,
  createBoardElement,
  parseBoard,
  removeBoardElement,
  serializeBoard,
  updateBoardElement,
  type BoardDoc,
  type BoardElementType,
} from './board-model'

interface BoardEditPanelProps {
  readonly file: Blob
  readonly name: string
  readonly onClose: () => void
  /** 保存成功后把编辑稿交给查看器刷新预览并写入版本链。 */
  readonly onSaved?: (blob: Blob, name: string) => void
}

const TYPE_LABEL: Record<BoardElementType, string> = {
  note: '便签',
  text: '文本',
  rect: '矩形',
}

/** 画板编辑面板：加载 .iboard → 加便签/文本/矩形、改文案与位置尺寸、置顶、删除 → 保存为新版本。 */
export function BoardEditPanel({ file, name, onClose, onSaved }: BoardEditPanelProps) {
  const [doc, setDoc] = React.useState<BoardDoc | null>(null)
  const [error, setError] = React.useState<'invalid' | 'load' | null>(null)
  const [dirty, setDirty] = React.useState(false)
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const docRef = React.useRef<BoardDoc | null>(null)

  React.useEffect(() => {
    let cancelled = false
    docRef.current = null
    setDoc(null)
    setError(null)
    setDirty(false)
    setSelectedId(null)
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

  const apply = (updater: (current: BoardDoc) => BoardDoc): void => {
    const current = docRef.current
    if (!current) return
    const next = updater(current)
    if (next === current) return
    docRef.current = next
    setDoc(next)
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

  const save = (): void => {
    if (!doc) return
    const blob = new Blob([serializeBoard(doc)], { type: 'application/json' })
    setDirty(false)
    onSaved?.(blob, name)
  }

  if (error) {
    return (
      <div data-testid="board-edit-error" className="p-6 text-body text-muted-foreground">
        画板文件格式无效，无法编辑。
      </div>
    )
  }
  if (!doc) {
    return (
      <div data-testid="board-edit-loading" className="p-6 text-body text-muted-foreground">
        加载中…
      </div>
    )
  }

  const selected = selectedId
    ? (doc.elements.find((element) => element.id === selectedId) ?? null)
    : null

  return (
    <div
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-4"
      data-testid="board-edit-panel"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-body font-medium">{doc.name || name}</span>
        {dirty ? (
          <span className="rounded-md bg-secondary px-2 py-0.5 text-label text-muted-foreground">
            未保存
          </span>
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="mr-1 h-3.5 w-3.5" />
            取消
          </Button>
          <Button size="sm" data-testid="board-save" disabled={!dirty} onClick={save}>
            <Save className="mr-1 h-3.5 w-3.5" />
            保存
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" data-testid="board-add-note" onClick={() => addElement('note')}>
          添加便签
        </Button>
        <Button variant="outline" size="sm" data-testid="board-add-text" onClick={() => addElement('text')}>
          添加文本
        </Button>
        <Button variant="outline" size="sm" data-testid="board-add-rect" onClick={() => addElement('rect')}>
          添加矩形
        </Button>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[200px_1fr] gap-3 overflow-hidden">
        <div className="flex min-h-0 flex-col gap-1 overflow-y-auto rounded-md border border-line-container p-2">
          {doc.elements.length === 0 ? (
            <p className="text-label text-muted-foreground">画板还是空的，先添加一个元素。</p>
          ) : null}
          {doc.elements.map((element) => (
            <button
              key={element.id}
              type="button"
              onClick={() => setSelectedId(element.id)}
              className={`truncate rounded-md px-2 py-1 text-left text-label ${
                element.id === selectedId ? 'bg-primary/10 text-primary' : 'text-foreground hover:bg-muted'
              }`}
            >
              {TYPE_LABEL[element.type]} · {element.text || '（空）'}
            </button>
          ))}
        </div>

        <div className="flex min-h-0 flex-col gap-2 overflow-y-auto rounded-md border border-line-container p-3">
          {selected ? (
            <>
              <div className="text-label text-muted-foreground">
                {TYPE_LABEL[selected.type]}（{selected.id}）
              </div>
              <input
                type="text"
                aria-label="元素文案"
                value={selected.text}
                onChange={(event) =>
                  apply((current) =>
                    updateBoardElement(current, selected.id, { text: event.target.value }),
                  )
                }
                placeholder="文案"
                className="h-8 rounded-md border border-line-container bg-background px-2 text-body"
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
                  <label key={key} className="flex items-center gap-1 text-label text-muted-foreground">
                    {label}
                    <input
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
                      className="h-8 w-20 rounded-md border border-line-container bg-background px-2 text-body"
                    />
                  </label>
                ))}
              </div>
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
            <p className="text-label text-muted-foreground">从左侧选中一个元素编辑属性。</p>
          )}
        </div>
      </div>
    </div>
  )
}