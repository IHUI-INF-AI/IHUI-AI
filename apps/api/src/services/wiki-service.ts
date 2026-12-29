// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export interface WikiTreeInput {
  id: string
  parentId: string | null
  title: string
  sortOrder: number
}

export interface WikiTreeNode extends WikiTreeInput {
  children: WikiTreeNode[]
}

function sortWikiNodes(list: WikiTreeNode[]): void {
  list.sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title, 'zh-CN'))
  for (const item of list) sortWikiNodes(item.children)
}

/**
 * 把平铺的页面列表组装成树：父节点缺失或成环时降级为根页面，避免出现不可见页面。
 */
export function buildWikiTree(pages: readonly WikiTreeInput[]): WikiTreeNode[] {
  const nodes = new Map<string, WikiTreeNode>()
  for (const page of pages) {
    nodes.set(page.id, { ...page, parentId: page.parentId ?? null, children: [] })
  }
  const roots: WikiTreeNode[] = []
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined
    if (parent && parent.id !== node.id) parent.children.push(node)
    else roots.push(node)
  }
  // 成环节点既不是根也遍历不到：拆环——把环上节点从原父节点摘掉，依次当根，避免递归死循环。
  const reachable = new Set<string>()
  const visit = (start: WikiTreeNode): void => {
    const stack: WikiTreeNode[] = [start]
    while (stack.length > 0) {
      const current = stack.pop() as WikiTreeNode
      if (reachable.has(current.id)) continue
      reachable.add(current.id)
      for (const child of current.children) stack.push(child)
    }
  }
  for (const root of roots) visit(root)
  for (const node of nodes.values()) {
    if (reachable.has(node.id)) continue
    if (node.parentId) {
      const parent = nodes.get(node.parentId)
      if (parent) parent.children = parent.children.filter((item) => item.id !== node.id)
    }
    roots.push(node)
    visit(node)
  }
  sortWikiNodes(roots)
  return roots
}

/** 收集某页面的全部后代 id（不含自身），用于删除时级联软删。 */
export function collectWikiDescendantIds(
  pages: ReadonlyArray<{ id: string; parentId: string | null }>,
  rootId: string,
): string[] {
  const childrenOf = new Map<string, string[]>()
  for (const page of pages) {
    if (!page.parentId) continue
    const list = childrenOf.get(page.parentId) ?? []
    list.push(page.id)
    childrenOf.set(page.parentId, list)
  }
  const result: string[] = []
  const stack = [...(childrenOf.get(rootId) ?? [])]
  const visited = new Set<string>([rootId])
  while (stack.length > 0) {
    const id = stack.pop() as string
    if (visited.has(id)) continue
    visited.add(id)
    result.push(id)
    for (const child of childrenOf.get(id) ?? []) stack.push(child)
  }
  return result
}

/** 判断 nodeId 是否位于 ancestorId 的子树下（含祖先自身为 true？不，不含自身）。 */
export function isWikiDescendant(
  pages: ReadonlyArray<{ id: string; parentId: string | null }>,
  ancestorId: string,
  nodeId: string,
): boolean {
  if (ancestorId === nodeId) return false
  const parentOf = new Map<string, string | null>()
  for (const page of pages) parentOf.set(page.id, page.parentId ?? null)
  let cursor = parentOf.get(nodeId) ?? null
  const seen = new Set<string>()
  while (cursor) {
    if (cursor === ancestorId) return true
    if (seen.has(cursor)) return false
    seen.add(cursor)
    cursor = parentOf.get(cursor) ?? null
  }
  return false
}