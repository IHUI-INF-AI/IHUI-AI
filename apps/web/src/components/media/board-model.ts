// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 画板模型（.iboard，2026-12-29 新增，对齐飞书文档「画板」）。
 *
 * 纯函数、无 React 依赖：Web 与 RN 共用；文件为 JSON（version=1），元素列表扁平存储。
 */

export type BoardElementType = 'note' | 'text' | 'rect'

export interface BoardElement {
  id: string
  type: BoardElementType
  x: number
  y: number
  w: number
  h: number
  text: string
  /** 填充色（可选，十六进制或语义色名）。 */
  color?: string
}

export interface BoardDoc {
  version: 1
  name: string
  elements: BoardElement[]
}

export const BOARD_MAX_ELEMENTS = 500
export const BOARD_MAX_TEXT = 500
const BOARD_MAX_COORD = 100_000
const BOARD_MAX_SIZE = 10_000

function makeId(prefix: string): string {
  const cryptoApi = globalThis.crypto as Crypto | undefined
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return `${prefix}_${cryptoApi.randomUUID().slice(0, 8)}`
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`
}

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback
  return Math.max(min, Math.min(max, Math.round(n)))
}

function isBoardElementType(value: unknown): value is BoardElementType {
  return value === 'note' || value === 'text' || value === 'rect'
}

export function createBoardDoc(name = '未命名画板'): BoardDoc {
  return {
    version: 1,
    name: name.trim().slice(0, 128) || '未命名画板',
    elements: [],
  }
}

export function createBoardElement(
  type: BoardElementType,
  overrides: Partial<Omit<BoardElement, 'id' | 'type'>> = {},
): BoardElement {
  const base: BoardElement = {
    id: makeId('el'),
    type,
    x: clampNumber(overrides.x, 0, -BOARD_MAX_COORD, BOARD_MAX_COORD),
    y: clampNumber(overrides.y, 0, -BOARD_MAX_COORD, BOARD_MAX_COORD),
    w: clampNumber(overrides.w, type === 'rect' ? 160 : 140, 8, BOARD_MAX_SIZE),
    h: clampNumber(overrides.h, type === 'rect' ? 90 : 56, 8, BOARD_MAX_SIZE),
    text: (overrides.text ?? '').slice(0, BOARD_MAX_TEXT),
  }
  if (typeof overrides.color === 'string' && overrides.color.trim()) {
    base.color = overrides.color.trim().slice(0, 32)
  }
  return base
}

function sanitizeElement(raw: unknown): BoardElement | null {
  if (!raw || typeof raw !== 'object') return null
  const src = raw as Record<string, unknown>
  if (!isBoardElementType(src.type)) return null
  const id = typeof src.id === 'string' && src.id ? src.id : makeId('el')
  const element: BoardElement = {
    id,
    type: src.type,
    x: clampNumber(src.x, 0, -BOARD_MAX_COORD, BOARD_MAX_COORD),
    y: clampNumber(src.y, 0, -BOARD_MAX_COORD, BOARD_MAX_COORD),
    w: clampNumber(src.w, 140, 8, BOARD_MAX_SIZE),
    h: clampNumber(src.h, 56, 8, BOARD_MAX_SIZE),
    text: typeof src.text === 'string' ? src.text.slice(0, BOARD_MAX_TEXT) : '',
  }
  if (typeof src.color === 'string' && src.color.trim()) {
    element.color = src.color.trim().slice(0, 32)
  }
  return element
}

export function serializeBoard(doc: BoardDoc): string {
  const elements: BoardElement[] = []
  const seen = new Set<string>()
  for (const raw of doc.elements) {
    const element = sanitizeElement(raw)
    if (!element) continue
    if (seen.has(element.id)) element.id = makeId('el')
    seen.add(element.id)
    elements.push(element)
    if (elements.length >= BOARD_MAX_ELEMENTS) break
  }
  return JSON.stringify(
    {
      version: 1,
      name: doc.name.trim().slice(0, 128) || '未命名画板',
      elements,
    },
    null,
    2,
  )
}

export function parseBoard(text: string): BoardDoc {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('画板文件不是有效的 JSON 文档')
  }
  if (!raw || typeof raw !== 'object') throw new Error('画板文件内容为空')
  const root = raw as Record<string, unknown>
  if (root.version !== 1) throw new Error('画板文件版本不受支持')
  const name =
    typeof root.name === 'string' && root.name.trim()
      ? root.name.trim().slice(0, 128)
      : '未命名画板'
  const elements: BoardElement[] = []
  if (Array.isArray(root.elements)) {
    for (const item of root.elements) {
      const element = sanitizeElement(item)
      if (!element) continue
      elements.push(element)
      if (elements.length >= BOARD_MAX_ELEMENTS) break
    }
  }
  return { version: 1, name, elements }
}

export function findBoardElement(doc: BoardDoc, elementId: string): BoardElement | null {
  return doc.elements.find((element) => element.id === elementId) ?? null
}

/** 追加一个元素；达到上限时返回原文档。 */
export function addBoardElement(doc: BoardDoc, element: BoardElement): BoardDoc {
  if (doc.elements.length >= BOARD_MAX_ELEMENTS) return doc
  if (doc.elements.some((item) => item.id === element.id)) return doc
  return { ...doc, elements: [...doc.elements, element] }
}

/** 更新元素属性（文案/位置/尺寸/颜色）；元素不存在或没变化时返回原文档。 */
export function updateBoardElement(
  doc: BoardDoc,
  elementId: string,
  patch: Partial<Omit<BoardElement, 'id' | 'type'>>,
): BoardDoc {
  let changed = false
  const elements = doc.elements.map((element) => {
    if (element.id !== elementId) return element
    const next: BoardElement = {
      ...element,
      x: patch.x !== undefined ? clampNumber(patch.x, element.x, -BOARD_MAX_COORD, BOARD_MAX_COORD) : element.x,
      y: patch.y !== undefined ? clampNumber(patch.y, element.y, -BOARD_MAX_COORD, BOARD_MAX_COORD) : element.y,
      w: patch.w !== undefined ? clampNumber(patch.w, element.w, 8, BOARD_MAX_SIZE) : element.w,
      h: patch.h !== undefined ? clampNumber(patch.h, element.h, 8, BOARD_MAX_SIZE) : element.h,
      text: patch.text !== undefined ? patch.text.slice(0, BOARD_MAX_TEXT) : element.text,
    }
    if (patch.color !== undefined) {
      const color = patch.color.trim().slice(0, 32)
      if (color) next.color = color
      else delete next.color
    }
    if (
      next.x === element.x &&
      next.y === element.y &&
      next.w === element.w &&
      next.h === element.h &&
      next.text === element.text &&
      next.color === element.color
    ) {
      return element
    }
    changed = true
    return next
  })
  return changed ? { ...doc, elements } : doc
}

export function removeBoardElement(doc: BoardDoc, elementId: string): BoardDoc {
  const elements = doc.elements.filter((element) => element.id !== elementId)
  if (elements.length === doc.elements.length) return doc
  return { ...doc, elements }
}

/** 把元素移到最上层（数组末尾即最后绘制）。 */
export function bringBoardElementToFront(doc: BoardDoc, elementId: string): BoardDoc {
  const target = doc.elements.find((element) => element.id === elementId)
  if (!target || doc.elements[doc.elements.length - 1]?.id === elementId) return doc
  return {
    ...doc,
    elements: [...doc.elements.filter((element) => element.id !== elementId), target],
  }
}