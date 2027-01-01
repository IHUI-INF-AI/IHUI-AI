// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 画板模型（.iboard，2026-12-29 新增，对齐飞书文档「画板」）。
 *
 * 纯函数、无 React 依赖：Web 与 RN 共用；文件为 JSON（version=1），元素列表扁平存储。
 */

import { IHUI_STATIC_FONT_STACK } from '../design/static-html-fonts'
import { rnRadius } from '@ihui/design-tokens'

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

/** 画板连线：连接两个元素（按元素 id），可选标签文案。 */
export interface BoardConnector {
  id: string
  from: string
  to: string
  label?: string
}

export interface BoardDoc {
  version: 1
  name: string
  elements: BoardElement[]
  connectors?: BoardConnector[]
}

export const BOARD_MAX_ELEMENTS = 500
export const BOARD_MAX_CONNECTORS = 200
export const BOARD_MAX_TEXT = 500
/** 便签默认配色轮换（RN/Web 共用单一真相源，避免在界面文件里散落十六进制字面量）。 */
export const BOARD_NOTE_COLORS: readonly string[] = ['#fde68a', '#bfdbfe', '#bbf7d0', '#fecaca', '#ddd6fe']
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

function sanitizeBoardConnectors(
  raw: unknown,
  elementIds: ReadonlySet<string>,
): BoardConnector[] {
  if (!Array.isArray(raw)) return []
  const list: BoardConnector[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const src = item as Record<string, unknown>
    const from = typeof src.from === 'string' ? src.from : ''
    const to = typeof src.to === 'string' ? src.to : ''
    if (!from || !to || from === to) continue
    if (!elementIds.has(from) || !elementIds.has(to)) continue
    const key = `${from}->${to}`
    if (seen.has(key)) continue
    seen.add(key)
    const id = typeof src.id === 'string' && src.id ? src.id : makeId('cn')
    const connector: BoardConnector = { id, from, to }
    if (typeof src.label === 'string' && src.label.trim()) {
      connector.label = src.label.trim().slice(0, 60)
    }
    list.push(connector)
    if (list.length >= BOARD_MAX_CONNECTORS) break
  }
  return list
}

/** 重命名画板（trim + 最长 128 字，空名回落「未命名画板」）。 */
export function renameBoardDoc(doc: BoardDoc, name: string): BoardDoc {
  const safe = name.trim().slice(0, 128) || '未命名画板'
  if (safe === doc.name) return doc
  return { ...doc, name: safe }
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
  const connectors = sanitizeBoardConnectors(doc.connectors, new Set(seen))
  return JSON.stringify(
    {
      version: 1,
      name: doc.name.trim().slice(0, 128) || '未命名画板',
      elements,
      ...(connectors.length > 0 ? { connectors } : {}),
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
  const connectors = sanitizeBoardConnectors(
    root.connectors,
    new Set(elements.map((element) => element.id)),
  )
  return {
    version: 1,
    name,
    elements,
    ...(connectors.length > 0 ? { connectors } : {}),
  }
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
  const next: BoardDoc = { ...doc, elements }
  if (doc.connectors && doc.connectors.length > 0) {
    const connectors = doc.connectors.filter(
      (connector) => connector.from !== elementId && connector.to !== elementId,
    )
    if (connectors.length > 0) next.connectors = connectors
    else delete next.connectors
  }
  return next
}

/** 复制元素（新 id、右下偏移 20，追加到末尾，不改连线）；达到上限或元素不存在返回原文档。 */
export function duplicateBoardElement(doc: BoardDoc, elementId: string): BoardDoc {
  if (doc.elements.length >= BOARD_MAX_ELEMENTS) return doc
  const source = doc.elements.find((element) => element.id === elementId)
  if (!source) return doc
  const copy: BoardElement = {
    ...source,
    id: makeId('el'),
    x: clampNumber(source.x + 20, source.x, -BOARD_MAX_COORD, BOARD_MAX_COORD),
    y: clampNumber(source.y + 20, source.y, -BOARD_MAX_COORD, BOARD_MAX_COORD),
  }
  return { ...doc, elements: [...doc.elements, copy] }
}

/** 把元素移到最下层（数组首项即最先绘制）。 */
export function sendBoardElementToBack(doc: BoardDoc, elementId: string): BoardDoc {
  const target = doc.elements.find((element) => element.id === elementId)
  if (!target || doc.elements[0]?.id === elementId) return doc
  return {
    ...doc,
    elements: [target, ...doc.elements.filter((element) => element.id !== elementId)],
  }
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

/** 新增连线（两端元素需存在、不允许自连或重复连线）；达到上限返回原文档。 */
export function addBoardConnector(
  doc: BoardDoc,
  from: string,
  to: string,
  label?: string,
): BoardDoc {
  if (from === to) return doc
  const hasFrom = doc.elements.some((element) => element.id === from)
  const hasTo = doc.elements.some((element) => element.id === to)
  if (!hasFrom || !hasTo) return doc
  const current = doc.connectors ?? []
  if (current.length >= BOARD_MAX_CONNECTORS) return doc
  if (current.some((connector) => connector.from === from && connector.to === to)) return doc
  const connector: BoardConnector = { id: makeId('cn'), from, to }
  if (label && label.trim()) connector.label = label.trim().slice(0, 60)
  return { ...doc, connectors: [...current, connector] }
}

export function removeBoardConnector(doc: BoardDoc, connectorId: string): BoardDoc {
  const current = doc.connectors ?? []
  const connectors = current.filter((connector) => connector.id !== connectorId)
  if (connectors.length === current.length) return doc
  const next: BoardDoc = { ...doc }
  if (connectors.length > 0) next.connectors = connectors
  else delete next.connectors
  return next
}

/** 更新连线标签（空字符串表示清除标签）。 */
export function updateBoardConnectorLabel(
  doc: BoardDoc,
  connectorId: string,
  label: string,
): BoardDoc {
  let changed = false
  const connectors = (doc.connectors ?? []).map((connector) => {
    if (connector.id !== connectorId) return connector
    const safe = label.slice(0, 60)
    const next: BoardConnector = { ...connector }
    if (safe.trim()) next.label = safe
    else delete next.label
    if (next.label === connector.label) return connector
    changed = true
    return next
  })
  return changed ? { ...doc, connectors } : doc
}

/** 连线两端点坐标（取两端元素中心点），元素缺失返回 null。 */
export function boardConnectorEndpoints(
  doc: BoardDoc,
  connector: BoardConnector,
): { x1: number; y1: number; x2: number; y2: number } | null {
  const from = doc.elements.find((element) => element.id === connector.from)
  const to = doc.elements.find((element) => element.id === connector.to)
  if (!from || !to) return null
  return {
    x1: from.x + from.w / 2,
    y1: from.y + from.h / 2,
    x2: to.x + to.w / 2,
    y2: to.y + to.h / 2,
  }
}

function escapeBoardSvgText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function svgCoord(value: number): string {
  return String(Math.round(value * 100) / 100)
}

const BOARD_SVG_PADDING = 24
const BOARD_SVG_LINE_HEIGHT = 18

/**
 * 导出画板为独立 SVG 文档：便签/文本/矩形 + 连线（带箭头）与连线标签，画布按内容自适应并留 24px 边距；
 * 空画板返回 320×160 空白画布。文本按显式换行分行居中绘制（超过 12 行截断）。
 */
export function boardToSvg(doc: BoardDoc): string {
  const elements = doc.elements
  const empty = elements.length === 0
  const minX = empty ? 0 : Math.min(...elements.map((element) => element.x))
  const minY = empty ? 0 : Math.min(...elements.map((element) => element.y))
  const maxX = empty ? 320 : Math.max(...elements.map((element) => element.x + element.w))
  const maxY = empty ? 160 : Math.max(...elements.map((element) => element.y + element.h))
  const pad = empty ? 0 : BOARD_SVG_PADDING
  const viewX = minX - pad
  const viewY = minY - pad
  const width = maxX - minX + pad * 2
  const height = maxY - minY + pad * 2

  const connectorsXml = (doc.connectors ?? [])
    .map((connector) => {
      const points = boardConnectorEndpoints(doc, connector)
      if (!points) return ''
      const label = connector.label
        ? `<text x="${svgCoord((points.x1 + points.x2) / 2)}" y="${svgCoord((points.y1 + points.y2) / 2 - 6)}" text-anchor="middle" font-size="12" fill="#6B7280">${escapeBoardSvgText(connector.label)}</text>`
        : ''
      return `<line x1="${svgCoord(points.x1)}" y1="${svgCoord(points.y1)}" x2="${svgCoord(points.x2)}" y2="${svgCoord(points.y2)}" stroke="#6B7280" stroke-width="2" marker-end="url(#board-arrow)"/>${label}`
    })
    .join('')

  const elementsXml = elements
    .map((element) => {
      const fill = element.color
        ? escapeBoardSvgText(element.color)
        : element.type === 'note'
          ? '#FEF3C7'
          : '#FFFFFF'
      const lines = element.text.replace(/\r\n/g, '\n').split('\n').slice(0, 12)
      while (lines.length > 0 && lines[lines.length - 1]!.trim() === '') lines.pop()
      const textXml =
        lines.length > 0
          ? `<text text-anchor="middle" font-size="14" fill="#111827">${lines
              .map((line, index) => {
                const y =
                  element.y +
                  element.h / 2 -
                  ((lines.length - 1) * BOARD_SVG_LINE_HEIGHT) / 2 +
                  index * BOARD_SVG_LINE_HEIGHT
                return `<tspan x="${svgCoord(element.x + element.w / 2)}" y="${svgCoord(y + 5)}">${escapeBoardSvgText(line)}</tspan>`
              })
              .join('')}</text>`
          : ''
      return `<g><rect x="${svgCoord(element.x)}" y="${svgCoord(element.y)}" width="${svgCoord(element.w)}" height="${svgCoord(element.h)}" rx="${rnRadius.md}" fill="${fill}" stroke="#D1D5DB"/>${textXml}</g>`
    })
    .join('')

  const title = escapeBoardSvgText(doc.name || '未命名画板')
  const fontCss = `<style>@font-face{font-family:'HarmonyOS Sans SC UI';src:url('https://api.aizhs.top/fonts/HarmonyOS_SansSC_Regular.gb2312-l12.woff2') format('woff2');font-weight:400;font-display:swap}@font-face{font-family:'HarmonyOS Sans SC UI';src:url('https://api.aizhs.top/fonts/HarmonyOS_SansSC_Bold.gb2312-l1.woff2') format('woff2');font-weight:600 800;font-display:swap}</style>`
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewX} ${viewY} ${width} ${height}" font-family="${IHUI_STATIC_FONT_STACK}">${fontCss}<title>${title}</title><defs><marker id="board-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#6B7280"/></marker></defs><rect x="${viewX}" y="${viewY}" width="${width}" height="${height}" fill="#FFFFFF"/>${connectorsXml}${elementsXml}</svg>`
}
