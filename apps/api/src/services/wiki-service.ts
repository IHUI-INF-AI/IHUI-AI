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

/** 知识库主页模板页面节点（支持子页）。 */
export interface WikiHomeTemplatePage {
  title: string
  content: string
  children?: WikiHomeTemplatePage[]
}

export const WIKI_HOME_TEMPLATE_KEYS = ['blank', 'team', 'project'] as const
export type WikiHomeTemplateKey = (typeof WIKI_HOME_TEMPLATE_KEYS)[number]

export interface WikiHomeTemplate {
  key: Exclude<WikiHomeTemplateKey, 'blank'>
  label: string
  pages: WikiHomeTemplatePage[]
}

/** 新建知识库可选的主页模板（blank 不生成页面）。 */
export const WIKI_HOME_TEMPLATES: Record<
  Exclude<WikiHomeTemplateKey, 'blank'>,
  WikiHomeTemplate
> = {
  team: {
    key: 'team',
    label: '团队协作',
    pages: [
      {
        title: '团队主页',
        content: '# 团队主页\n\n欢迎使用团队知识库，这里沉淀团队的公告、会议纪要与工作手册。',
        children: [
          { title: '团队公告', content: '在这里发布团队公告。' },
          { title: '会议纪要', content: '记录每次会议的时间、参与人与结论。' },
          { title: '成员手册', content: '新人入职指引与团队协作规范。' },
        ],
      },
    ],
  },
  project: {
    key: 'project',
    label: '项目文档',
    pages: [
      {
        title: '项目主页',
        content: '# 项目主页\n\n项目背景、目标与里程碑总览。',
        children: [
          { title: '需求文档', content: '需求清单与验收标准。' },
          { title: '设计文档', content: '架构与接口设计说明。' },
          { title: '发布记录', content: '版本发布记录与变更日志。' },
        ],
      },
    ],
  },
}

/** 知识库页面级权限：inherit 随知识库可见性，private 仅创建者，public 所有登录用户可见。 */
export const WIKI_PAGE_VISIBILITIES = ['inherit', 'private', 'public'] as const
export type WikiPageVisibility = (typeof WIKI_PAGE_VISIBILITIES)[number]

/** 判定某登录用户能否读取某页面（页面权限优先于空间可见性，仅对非创建者生效）。 */
export function canReadWikiPage(
  page: { visibility?: string | null },
  space: { ownerId: string | null; visibility: string },
  userId: string,
): boolean {
  if (space.ownerId === userId) return true
  if (page.visibility === 'private') return false
  if (page.visibility === 'public') return true
  return space.visibility === 'public'
}

/** 待复制页面的最小字段集合（数据层行或测试夹具均可）。 */
export interface WikiCopySourcePage {
  id: string
  parentId: string | null
  title: string
  content: string
  sortOrder: number
}

export interface WikiCopyNode {
  sourceId: string
  title: string
  content: string
  children: WikiCopyNode[]
}

/** 复制副本的标题：追加「副本」后缀并收敛到 255 字上限（对齐飞书 MakeCopy 的「副本」命名）。 */
export function copyWikiPageTitle(title: string): string {
  const base = title.trim() || '未命名页面'
  return `${base} 副本`.slice(0, 255)
}

/**
 * 构造「复制页面（含子页）」的克隆树：根节点标题追加「副本」，子页保持原标题；
 * 同级按 sortOrder 再标题排序，成环/孤儿不会进入复制结果。源页不存在返回 null。
 */
export function buildWikiCopyTree(
  pages: readonly WikiCopySourcePage[],
  rootId: string,
): WikiCopyNode | null {
  const byId = new Map(pages.map((page) => [page.id, page]))
  const root = byId.get(rootId)
  if (!root) return null
  const childrenOf = new Map<string, WikiCopySourcePage[]>()
  for (const page of pages) {
    if (!page.parentId) continue
    const list = childrenOf.get(page.parentId) ?? []
    list.push(page)
    childrenOf.set(page.parentId, list)
  }
  const visited = new Set<string>([rootId])
  const build = (page: WikiCopySourcePage, isRoot: boolean): WikiCopyNode => {
    const children = (childrenOf.get(page.id) ?? [])
      .filter((child) => !visited.has(child.id))
      .sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title, 'zh-CN'))
    for (const child of children) visited.add(child.id)
    return {
      sourceId: page.id,
      title: isRoot ? copyWikiPageTitle(page.title) : page.title,
      content: page.content,
      children: children.map((child) => build(child, false)),
    }
  }
  return build(root, true)
}

export interface WikiSpaceOverview {
  pageCount: number
  rootCount: number
  maxDepth: number
  totalChars: number
}

/** 知识库数据概览：页面总数、根页面数、最大层级（父子链，带成环保护）与正文总字数。 */
export function summarizeWikiSpace(
  pages: ReadonlyArray<{ id: string; parentId: string | null; content?: string | null }>,
): WikiSpaceOverview {
  const parentOf = new Map<string, string | null>()
  for (const page of pages) parentOf.set(page.id, page.parentId ?? null)
  const ids = new Set(parentOf.keys())
  let rootCount = 0
  let maxDepth = 0
  let totalChars = 0
  for (const page of pages) {
    totalChars += (page.content ?? '').length
    const parentId = page.parentId ?? null
    if (!parentId || !ids.has(parentId)) rootCount += 1
    let depth = 1
    let cursor = parentId
    const seen = new Set<string>([page.id])
    while (cursor && ids.has(cursor) && !seen.has(cursor)) {
      seen.add(cursor)
      depth += 1
      cursor = parentOf.get(cursor) ?? null
    }
    if (depth > maxDepth) maxDepth = depth
  }
  return { pageCount: pages.length, rootCount, maxDepth, totalChars }
}
