// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 采集用户当前所在工作区页面的上下文，供 AI 助手在对话中直接读取。

export interface WorkspaceContextSnapshot {
  id: string
  title: string
  path: string
  activeTab: string
  filters: Array<{ key: string; value: string }>
  selection: string
  excerpt: string
  capturedAt: string
}

export interface CaptureWorkspaceContextInput {
  doc?: Document | null
  pathname?: string
  search?: string
  title?: string
  selection?: string
  now?: number
}

const MAX_TITLE = 80
const MAX_SELECTION = 500
const MAX_EXCERPT = 900
const MAX_FILTERS = 8

function cleanText(value: string | null | undefined, limit: number): string {
  const normalized = (value ?? '').replace(/\s+/g, ' ').trim()
  if (!normalized) return ''
  return normalized.length > limit ? `${normalized.slice(0, limit)}…` : normalized
}

function readTitle(doc: Document | null, root: Element | null, fallback?: string): string {
  const preferred = doc?.querySelector('[data-workspace-page-title]')?.textContent ?? ''
  const heading = root?.querySelector('h1')?.textContent ?? ''
  return cleanText(fallback || preferred || heading || doc?.title, MAX_TITLE) || '当前页面'
}

function readActiveTab(root: Element | null): string {
  if (!root) return ''
  const selected = root.querySelector(
    '[role="tab"][aria-selected="true"], [data-state="active"][role="tab"], [aria-current="page"]',
  )
  return cleanText(selected?.textContent, MAX_TITLE)
}

function readFilters(search: string): Array<{ key: string; value: string }> {
  if (!search) return []
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`)
  const filters: Array<{ key: string; value: string }> = []
  params.forEach((value, key) => {
    if (!value || filters.length >= MAX_FILTERS) return
    filters.push({ key: cleanText(key, 40), value: cleanText(value, 120) })
  })
  return filters
}

/**
 * 只采集用户可见页面主体里的文本；侧栏、顶栏、AI 面板不在 main 内，不会被带进来。
 * 在 SSR 或无页面上下文时返回 null，调用方据此不展示上下文入口。
 */
export function captureWorkspaceContext(
  input: CaptureWorkspaceContextInput = {},
): WorkspaceContextSnapshot | null {
  const doc = input.doc ?? (typeof document !== 'undefined' ? document : null)
  const browserLocation = typeof window !== 'undefined' ? window.location : null
  const pathname = input.pathname ?? browserLocation?.pathname ?? ''
  if (!doc && !pathname) return null

  const search = input.search ?? browserLocation?.search ?? ''
  const path = `${pathname || '/'}${search || ''}`.replace(/#.*$/, '')
  const mainRoot =
    doc?.querySelector('main#main') ??
    doc?.querySelector('main') ??
    doc?.querySelector('[data-workspace-frame]') ??
    doc?.body ??
    null
  const rawExcerpt = (mainRoot as HTMLElement | null)?.innerText ?? mainRoot?.textContent ?? ''
  const rawSelection =
    input.selection ??
    (typeof doc?.getSelection === 'function' ? doc.getSelection()?.toString() : '')
  const now = input.now ?? Date.now()

  return {
    id: `workspace-${now}`,
    title: readTitle(doc, mainRoot, input.title),
    path,
    activeTab: readActiveTab(mainRoot),
    filters: readFilters(search),
    selection: cleanText(rawSelection, MAX_SELECTION),
    excerpt: cleanText(rawExcerpt, MAX_EXCERPT),
    capturedAt: new Date(now).toISOString(),
  }
}

/** 拼进用户消息正文的工作区上下文块，与引用回复一样作为附加上下文发送。 */
export function formatWorkspaceContextBlock(snapshot: WorkspaceContextSnapshot): string {
  const lines: string[] = [
    '【当前工作区页面】',
    `页面标题：${snapshot.title}`,
    `页面路径：${snapshot.path}`,
  ]
  if (snapshot.activeTab) lines.push(`当前页签：${snapshot.activeTab}`)
  if (snapshot.filters.length > 0) {
    lines.push(`页面筛选条件：${snapshot.filters.map((f) => `${f.key}=${f.value}`).join('；')}`)
  }
  if (snapshot.selection) {
    lines.push('用户选中的页面文字：', snapshot.selection)
  }
  if (snapshot.excerpt) {
    lines.push('页面可见内容摘要：', snapshot.excerpt)
  }
  return lines.join('\n')
}

/** 输入框上方 chip 的短标题：优先页面标题，没有标题就退回路径。 */
export function formatWorkspaceContextChip(snapshot: WorkspaceContextSnapshot): string {
  return snapshot.title || snapshot.path || '当前页面'
}
