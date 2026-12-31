// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 思维笔记模型（.imind，2026-12-29 新增，对齐飞书思维笔记 / 大纲笔记）。
 *
 * 纯函数、无 React 依赖：Web 与 RN 共用；文件为 JSON（version=1），树形大纲节点。
 */

export interface MindNoteNode {
  id: string
  text: string
  /** 折叠子节点（大纲视图隐藏 children）。 */
  collapsed?: boolean
  children: MindNoteNode[]
}

export interface MindNoteDoc {
  version: 1
  title: string
  root: MindNoteNode
}

export const MINDNOTE_MAX_NODES = 2000
const MINDNOTE_MAX_TEXT = 500
const MINDNOTE_MAX_DEPTH = 32

function makeId(prefix: string): string {
  const cryptoApi = globalThis.crypto as Crypto | undefined
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return `${prefix}_${cryptoApi.randomUUID().slice(0, 8)}`
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`
}

export function createMindNoteNode(text = ''): MindNoteNode {
  return { id: makeId('mn'), text: text.slice(0, MINDNOTE_MAX_TEXT), children: [] }
}

export function createMindNoteDoc(title = '未命名思维笔记'): MindNoteDoc {
  const safeTitle = title.trim().slice(0, 128) || '未命名思维笔记'
  return {
    version: 1,
    title: safeTitle,
    root: { id: makeId('mn'), text: safeTitle, children: [] },
  }
}

function sanitizeNode(
  raw: unknown,
  depth: number,
  counter: { count: number },
): MindNoteNode | null {
  if (!raw || typeof raw !== 'object' || counter.count >= MINDNOTE_MAX_NODES) return null
  if (depth > MINDNOTE_MAX_DEPTH) return null
  const src = raw as Record<string, unknown>
  const id = typeof src.id === 'string' && src.id ? src.id : makeId('mn')
  const text = typeof src.text === 'string' ? src.text.slice(0, MINDNOTE_MAX_TEXT) : ''
  counter.count += 1
  const children: MindNoteNode[] = []
  if (Array.isArray(src.children)) {
    for (const child of src.children) {
      const parsed = sanitizeNode(child, depth + 1, counter)
      if (parsed) children.push(parsed)
    }
  }
  const node: MindNoteNode = { id, text, children }
  if (src.collapsed === true) node.collapsed = true
  return node
}

/** 重命名思维笔记标题（trim + 最长 128 字，空名回落「未命名思维笔记」）。 */
export function renameMindNoteDoc(doc: MindNoteDoc, title: string): MindNoteDoc {
  const safe = title.trim().slice(0, 128) || '未命名思维笔记'
  if (safe === doc.title) return doc
  return { ...doc, title: safe }
}

export function serializeMindNote(doc: MindNoteDoc): string {
  const counter = { count: 0 }
  const root = sanitizeNode(doc.root, 0, counter) ?? {
    id: makeId('mn'),
    text: '未命名思维笔记',
    children: [],
  }
  const title = doc.title.trim().slice(0, 128) || root.text || '未命名思维笔记'
  return JSON.stringify({ version: 1, title, root }, null, 2)
}

export function parseMindNote(text: string): MindNoteDoc {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('思维笔记文件不是有效的 JSON 文档')
  }
  if (!raw || typeof raw !== 'object') throw new Error('思维笔记文件内容为空')
  const rootRaw = raw as Record<string, unknown>
  if (rootRaw.version !== 1) throw new Error('思维笔记文件版本不受支持')
  const counter = { count: 0 }
  const root = sanitizeNode(rootRaw.root, 0, counter)
  if (!root) throw new Error('思维笔记缺少根节点')
  const title =
    typeof rootRaw.title === 'string' && rootRaw.title.trim()
      ? rootRaw.title.trim().slice(0, 128)
      : root.text || '未命名思维笔记'
  return { version: 1, title, root }
}

export function findMindNoteNode(root: MindNoteNode, nodeId: string): MindNoteNode | null {
  if (root.id === nodeId) return root
  for (const child of root.children) {
    const hit = findMindNoteNode(child, nodeId)
    if (hit) return hit
  }
  return null
}

export function countMindNoteNodes(root: MindNoteNode): number {
  let total = 1
  for (const child of root.children) total += countMindNoteNodes(child)
  return total
}

/** 在指定父节点下添加子节点（追加到末尾）；达到节点上限或父节点不存在时返回原文档。 */
export function addMindNoteChild(doc: MindNoteDoc, parentId: string, text = ''): MindNoteDoc {
  if (countMindNoteNodes(doc.root) >= MINDNOTE_MAX_NODES) return doc
  let changed = false
  const walk = (node: MindNoteNode): MindNoteNode => {
    if (node.id === parentId) {
      changed = true
      return { ...node, collapsed: false, children: [...node.children, createMindNoteNode(text)] }
    }
    let childChanged = false
    const children = node.children.map((child) => {
      const next = walk(child)
      if (next !== child) childChanged = true
      return next
    })
    return childChanged ? { ...node, children } : node
  }
  const root = walk(doc.root)
  return changed ? { ...doc, root } : doc
}

/** 在指定节点之后添加同级节点；根节点或节点不存在、达到上限时返回原文档。 */
export function addMindNoteSibling(doc: MindNoteDoc, nodeId: string, text = ''): MindNoteDoc {
  if (doc.root.id === nodeId) return doc
  if (countMindNoteNodes(doc.root) >= MINDNOTE_MAX_NODES) return doc
  let changed = false
  const walk = (node: MindNoteNode): MindNoteNode => {
    const index = node.children.findIndex((child) => child.id === nodeId)
    if (index >= 0) {
      changed = true
      const children = [...node.children]
      children.splice(index + 1, 0, createMindNoteNode(text))
      return { ...node, children }
    }
    let childChanged = false
    const children = node.children.map((child) => {
      const next = walk(child)
      if (next !== child) childChanged = true
      return next
    })
    return childChanged ? { ...node, children } : node
  }
  const root = walk(doc.root)
  return changed ? { ...doc, root } : doc
}

/** 修改节点文案；节点不存在或文案未变时返回原文档。 */
export function updateMindNoteText(doc: MindNoteDoc, nodeId: string, text: string): MindNoteDoc {
  const safe = text.slice(0, MINDNOTE_MAX_TEXT)
  let changed = false
  const walk = (node: MindNoteNode): MindNoteNode => {
    if (node.id === nodeId) {
      if (node.text === safe) return node
      changed = true
      return { ...node, text: safe }
    }
    let childChanged = false
    const children = node.children.map((child) => {
      const next = walk(child)
      if (next !== child) childChanged = true
      return next
    })
    return childChanged ? { ...node, children } : node
  }
  const root = walk(doc.root)
  if (!changed) return doc
  const title = nodeId === doc.root.id ? safe || doc.title : doc.title
  return { ...doc, title, root }
}

/** 删除非根节点（连同其子树）；根节点不可删除。 */
export function removeMindNoteNode(doc: MindNoteDoc, nodeId: string): MindNoteDoc {
  if (doc.root.id === nodeId) return doc
  let changed = false
  const walk = (node: MindNoteNode): MindNoteNode => {
    const children = node.children.filter((child) => {
      if (child.id === nodeId) {
        changed = true
        return false
      }
      return true
    })
    if (children.length !== node.children.length) return { ...node, children }
    let childChanged = false
    const mapped = children.map((child) => {
      const next = walk(child)
      if (next !== child) childChanged = true
      return next
    })
    return childChanged ? { ...node, children: mapped } : node
  }
  const root = walk(doc.root)
  return changed ? { ...doc, root } : doc
}

export function toggleMindNoteCollapsed(doc: MindNoteDoc, nodeId: string): MindNoteDoc {
  if (!findMindNoteNode(doc.root, nodeId)) return doc
  const walk = (node: MindNoteNode): MindNoteNode => {
    if (node.id === nodeId) {
      const next: MindNoteNode = { ...node }
      if (node.collapsed) delete next.collapsed
      else next.collapsed = true
      return next
    }
    return { ...node, children: node.children.map(walk) }
  }
  return { ...doc, root: walk(doc.root) }
}

/** 缩进：把节点挂到前一个兄弟节点下；没有前一个兄弟时不变。 */
export function indentMindNoteNode(doc: MindNoteDoc, nodeId: string): MindNoteDoc {
  let changed = false
  const walk = (node: MindNoteNode): MindNoteNode => {
    const index = node.children.findIndex((child) => child.id === nodeId)
    if (index > 0) {
      changed = true
      const target = node.children[index] as MindNoteNode
      const prev = node.children[index - 1] as MindNoteNode
      const children = node.children
        .filter((_, position) => position !== index)
        .map((child) =>
          child.id === prev.id
            ? { ...child, collapsed: false, children: [...child.children, target] }
            : child,
        )
      return { ...node, children }
    }
    if (index === 0) return node
    let childChanged = false
    const children = node.children.map((child) => {
      const next = walk(child)
      if (next !== child) childChanged = true
      return next
    })
    return childChanged ? { ...node, children } : node
  }
  const root = walk(doc.root)
  return changed ? { ...doc, root } : doc
}

/** 反缩进：把节点挂到父节点之后成为同辈；父节点是根时不变。 */
export function outdentMindNoteNode(doc: MindNoteDoc, nodeId: string): MindNoteDoc {
  let changed = false
  const walk = (node: MindNoteNode): MindNoteNode => {
    let updated = false
    const children: MindNoteNode[] = []
    for (const child of node.children) {
      const hitIndex = child.children.findIndex((grand) => grand.id === nodeId)
      if (hitIndex < 0) {
        const nextChild = walk(child)
        if (nextChild !== child) updated = true
        children.push(nextChild)
        continue
      }
      const target = child.children[hitIndex] as MindNoteNode
      const rest = child.children.filter((_, i) => i !== hitIndex)
      children.push({ ...child, children: rest })
      children.push(target)
      updated = true
      changed = true
    }
    return updated ? { ...node, children } : node
  }
  const root = walk(doc.root)
  return changed ? { ...doc, root } : doc
}

export interface MindNoteOutlineItem {
  node: MindNoteNode
  depth: number
  hasChildren: boolean
}

/** 展平为可见大纲（折叠节点的子节点不展开）。 */
export function flattenMindNoteOutline(doc: MindNoteDoc): MindNoteOutlineItem[] {
  const items: MindNoteOutlineItem[] = []
  const visit = (node: MindNoteNode, depth: number): void => {
    items.push({ node, depth, hasChildren: node.children.length > 0 })
    if (node.collapsed) return
    for (const child of node.children) visit(child, depth + 1)
  }
  visit(doc.root, 0)
  return items
}

/**
 * 导出为 Markdown 大纲：根节点作一级标题，其后每个节点一行无序列表（按层级缩进两格）。
 * 折叠状态不影响导出，导出始终包含完整子树。
 */
export function mindNoteToMarkdown(doc: MindNoteDoc): string {
  const title = doc.root.text.trim() || doc.title.trim() || '未命名思维笔记'
  const lines: string[] = [`# ${title}`]
  const walk = (node: MindNoteNode, depth: number): void => {
    if (depth > 0) lines.push(`${'  '.repeat(depth - 1)}- ${node.text.trim()}`)
    for (const child of node.children) walk(child, depth + 1)
  }
  walk(doc.root, 0)
  return `${lines.join('\n')}\n`
}
