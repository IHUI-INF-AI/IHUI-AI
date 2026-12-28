// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { create } from 'zustand'

export interface TagItem {
  path: string
  /**
   * 标签显示标题(已废弃派生字段)。
   *
   * 历史遗留:早期实现把 deriveTitle(pathname) 计算后的字符串存入 store,
   * 导致语言切换后已存在的标签无法重新翻译。
   *
   * 现已改为派生式:TagsView 在渲染时根据 path + 当前 locale 实时计算标题
   * (见 src/lib/path-labels.ts + TagsView.resolveTitle),完全忽略此字段。
   *
   * 保留为可选字段仅为向后兼容旧调用方;新代码不应再写入此字段。
   * @deprecated 改由 TagsView 渲染时派生,无需存储。
   */
  title?: string
  query?: Record<string, string>
  /**
   * 实际路由地址（仅当标签 key 是别名归并后的规范路径时存在）。
   * 例：/chat?conversationId=xxx 归并到「首页」标签（path='/'），
   * routePath 保留 '/chat'，点标签仍能回到 AI 对话深链而不是丢失会话。
   */
  routePath?: string
}

/** 最近关闭项附带关闭前的固定状态，重开时才能回到 pinned 区而不是变成普通标签 */
export interface RecentClosedTag extends TagItem {
  pinned?: boolean
}

interface TagsViewState {
  tags: TagItem[]
  activePath: string | null
  /**
   * 处于"未保存"状态的标签 path 集合。
   * 由各业务页面通过 useTagDirty(path, dirty) 主动声明,
   * 关闭/重排时自动清理,避免脏状态残留。
   */
  dirtyPaths: ReadonlySet<string>
  /**
   * 处于"固定(pinned)"状态的标签 path 集合(2026-07-31 立,Chrome 风格)。
   * - pinned 标签在渲染时自动挪到最左(pinned 区末尾),视觉上聚集成组
   * - closeAll 跳过 pinned 标签(防误关)
   * - 标签卡显示图钉图标 + 略亮背景色区分
   * - 操作入口:右键单个标签 → 固定/取消固定
   */
  pinnedPaths: ReadonlySet<string>
  /**
   * 最近关闭的标签（Chrome 风格，用于「重新打开最近关闭的页面」）。
   * 最多保留 10 条，按关闭先后排序；同一路径重复关闭只保留最新一条。
   */
  recentClosed: RecentClosedTag[]
  addTag: (tag: TagItem) => void
  removeTag: (path: string) => void
  closeAll: () => void
  /** 重新打开最近关闭的页面并设为当前标签；没有可恢复项时返回 null */
  reopenLastClosed: () => TagItem | null
  reorderTags: (fromIndex: number, toIndex: number) => void
  setDirty: (path: string, dirty: boolean) => void
  isDirty: (path: string) => boolean
  /** 切换标签的固定状态;pin 时自动挪到 pinned 区末尾(2026-07-31 新增) */
  togglePin: (path: string) => void
  isPinned: (path: string) => boolean
}

function sameQuery(
  a: Record<string, string> | undefined,
  b: Record<string, string> | undefined,
): boolean {
  if (a === b) return true
  const ak = a ? Object.keys(a) : []
  const bk = b ? Object.keys(b) : []
  if (ak.length !== bk.length) return false
  return ak.every((k) => a?.[k] === b?.[k])
}

// ── 标签会话持久化（sessionStorage，同一浏览器标签页/应用窗口刷新后不丢标签） ──
// 仅覆盖刷新/整页跳转/多语言重载；不同浏览器标签页各自独立，不跨窗口污染。

export const TAGS_VIEW_STORAGE_KEY = 'ihui.workspace.tags.v1'
const MAX_PERSISTED_TAGS = 120
const MAX_PERSISTED_RECENT = 10

export interface TagsViewStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

interface PersistedTagsViewState {
  tags: TagItem[]
  pinnedPaths: string[]
  recentClosed: RecentClosedTag[]
}

function cleanTagForPersist(tag: TagItem | RecentClosedTag): TagItem | RecentClosedTag {
  const out: TagItem | RecentClosedTag = { path: tag.path }
  if (tag.query && Object.keys(tag.query).length > 0) out.query = { ...tag.query }
  if (tag.routePath) out.routePath = tag.routePath
  if ((tag as RecentClosedTag).pinned === true) (out as RecentClosedTag).pinned = true
  return out
}

export function serializeTagsViewState(
  state: Pick<TagsViewState, 'tags' | 'pinnedPaths' | 'recentClosed'>,
): string {
  return JSON.stringify({
    v: 1,
    tags: state.tags.map(cleanTagForPersist),
    pinnedPaths: Array.from(state.pinnedPaths),
    recentClosed: state.recentClosed.map(cleanTagForPersist),
  })
}

function safeStoredPath(value: unknown): string | null {
  if (typeof value !== 'string') return null
  // 只接受站内绝对路径；拒绝协议相对地址(//evil.example)、反斜杠与空字节，防止持久化数据被篡改后变成外跳。
  if (
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    value.includes('\0')
  ) {
    return null
  }
  return value.slice(0, 2048)
}

function sanitizePersistedTag(raw: unknown, allowPinned: boolean): RecentClosedTag | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const input = raw as Record<string, unknown>
  const path = safeStoredPath(input.path)
  if (!path) return null
  const tag: RecentClosedTag = { path }
  if (input.query && typeof input.query === 'object' && !Array.isArray(input.query)) {
    const query: Record<string, string> = {}
    for (const [key, value] of Object.entries(input.query as Record<string, unknown>)) {
      if (typeof value !== 'string' || !key) continue
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue
      query[key.slice(0, 512)] = value.slice(0, 2048)
      if (Object.keys(query).length >= 64) break
    }
    if (Object.keys(query).length > 0) tag.query = query
  }
  const routePath = safeStoredPath(input.routePath)
  if (routePath) tag.routePath = routePath
  if (allowPinned && input.pinned === true) tag.pinned = true
  return tag
}

/** 解析并严格校验持久化状态；任何异常/脏数据返回 null，绝不影响正常启动。 */
export function parsePersistedTagsViewState(raw: string | null): PersistedTagsViewState | null {
  if (!raw) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
  const input = parsed as Record<string, unknown>
  if (input.v !== 1) return null
  const tags: TagItem[] = []
  const seenPaths = new Set<string>()
  if (Array.isArray(input.tags)) {
    for (const item of input.tags) {
      const tag = sanitizePersistedTag(item, false)
      if (!tag || seenPaths.has(tag.path)) continue
      seenPaths.add(tag.path)
      tags.push(tag)
      if (tags.length >= MAX_PERSISTED_TAGS) break
    }
  }
  const pinnedPaths: string[] = []
  if (Array.isArray(input.pinnedPaths)) {
    for (const value of input.pinnedPaths) {
      if (typeof value === 'string' && seenPaths.has(value) && !pinnedPaths.includes(value)) {
        pinnedPaths.push(value)
      }
    }
  }
  const recentByPath = new Map<string, RecentClosedTag>()
  if (Array.isArray(input.recentClosed)) {
    for (const item of input.recentClosed) {
      const tag = sanitizePersistedTag(item, true)
      if (!tag) continue
      recentByPath.delete(tag.path)
      recentByPath.set(tag.path, tag)
    }
  }
  return {
    tags,
    pinnedPaths,
    recentClosed: Array.from(recentByPath.values()).slice(-MAX_PERSISTED_RECENT),
  }
}

function defaultStorage(): TagsViewStorage | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null
    return window.sessionStorage
  } catch {
    return null
  }
}

let subscribedStorage: TagsViewStorage | null = null
let unsubscribeStorage: (() => void) | null = null

export type TagPathNormalizer = (path: string, query?: Record<string, string>) => string

/** 旧版快照可能把查询串直接拼在 path 里（如 `/chat?conversationId=abc`），归一前先拆出来，避免归并别名时连同参数一起丢掉。 */
function embeddedQueryOfPath(path: string): Record<string, string> | undefined {
  const queryIndex = path.indexOf('?')
  if (queryIndex < 0) return undefined
  const query: Record<string, string> = {}
  new URLSearchParams(path.slice(queryIndex + 1)).forEach((value, key) => {
    if (!key || key === '__proto__' || key === 'constructor' || key === 'prototype') return
    if (Object.keys(query).length >= 64) return
    query[key.slice(0, 512)] = value.slice(0, 2048)
  })
  return Object.keys(query).length > 0 ? query : undefined
}

/**
 * 把旧版本持久化的标签路径归一成当前版本的稳定 key（尾斜杠、入口别名、查询态独立页）。
 * 不归一的话，升级后旧会话里的 `/following` + `tab=followers` 会与新的
 * `/following?tab=followers` 同时存在，刷新后立刻多出一枚同名标签。
 */
function normalizePersistedTag(
  tag: TagItem | RecentClosedTag,
  normalizePath?: TagPathNormalizer,
): { tag: RecentClosedTag; legacyPath: string | null } {
  if (!normalizePath) return { tag, legacyPath: null }
  const embeddedQuery = embeddedQueryOfPath(tag.path)
  const effectiveQuery = tag.query ?? embeddedQuery
  const normalizedPath = normalizePath(tag.path, effectiveQuery) || tag.path
  if (normalizedPath === tag.path) return { tag, legacyPath: null }
  const next: RecentClosedTag = { ...tag, path: normalizedPath }
  if (!next.query && effectiveQuery) next.query = { ...effectiveQuery }
  if (!next.routePath) {
    const cleanBase = tag.path.split('?')[0]!.replace(/\/+$/, '') || '/'
    if (cleanBase !== normalizedPath) next.routePath = cleanBase
  }
  return { tag: next, legacyPath: tag.path }
}

function mergeNormalizedTags(
  tags: readonly TagItem[],
  normalizePath: TagPathNormalizer | undefined,
): { tags: TagItem[]; pathByLegacy: Map<string, string> } {
  if (!normalizePath) return { tags: [...tags], pathByLegacy: new Map() }
  const out: TagItem[] = []
  const indexByPath = new Map<string, number>()
  const pathByLegacy = new Map<string, string>()
  for (const raw of tags) {
    const { tag, legacyPath } = normalizePersistedTag(raw, normalizePath)
    if (legacyPath) pathByLegacy.set(legacyPath, tag.path)
    const existingIndex = indexByPath.get(tag.path)
    if (existingIndex === undefined) {
      indexByPath.set(tag.path, out.length)
      out.push(tag)
    } else {
      // 两条旧标签归一到同一个 key 时只保留一条，避免升级后出现重复页签。
      const existing = out[existingIndex]!
      out[existingIndex] = {
        ...existing,
        ...tag,
        ...(existing.routePath && !tag.routePath ? { routePath: existing.routePath } : {}),
        ...(existing.query && !tag.query ? { query: existing.query } : {}),
      }
    }
  }
  return { tags: out, pathByLegacy }
}

/**
 * 客户端挂载时调用一次：安装持久化订阅，并在 store 尚为空时恢复同一会话的标签。
 * 页面自身路由会随后由 TagsView 的 addTag 补入并激活，不会覆盖已有关闭/固定状态。
 * `normalizePath` 由标签栏传入 canonicalTagPath，用于迁移旧版本持久化的页面 key。
 */
export function hydrateTagsViewStore(
  storageOverride?: TagsViewStorage,
  normalizePath?: TagPathNormalizer,
): void {
  const storage = storageOverride ?? defaultStorage()
  if (!storage) return
  if (subscribedStorage !== storage) {
    unsubscribeStorage?.()
    subscribedStorage = storage
    unsubscribeStorage = useTagsViewStore.subscribe((state, prev) => {
      if (
        state.tags === prev.tags &&
        state.pinnedPaths === prev.pinnedPaths &&
        state.recentClosed === prev.recentClosed
      ) {
        return
      }
      try {
        storage.setItem(TAGS_VIEW_STORAGE_KEY, serializeTagsViewState(state))
      } catch {
        /* 隐私模式/配额满时静默降级为内存态，不影响标签栏使用 */
      }
    })
  }
  const current = useTagsViewStore.getState()
  if (current.tags.length > 0) return
  let raw: string | null = null
  try {
    raw = storage.getItem(TAGS_VIEW_STORAGE_KEY)
  } catch {
    return
  }
  const restored = parsePersistedTagsViewState(raw)
  if (!restored) return
  const { tags, pathByLegacy } = mergeNormalizedTags(restored.tags, normalizePath)
  const tagPaths = new Set(tags.map((tag) => tag.path))
  const pinnedPaths: string[] = []
  for (const pinned of restored.pinnedPaths) {
    const canonical = pathByLegacy.get(pinned) ?? pinned
    if (tagPaths.has(canonical) && !pinnedPaths.includes(canonical)) pinnedPaths.push(canonical)
  }
  const recentByPath = new Map<string, RecentClosedTag>()
  for (const raw of restored.recentClosed) {
    const { tag } = normalizePersistedTag(raw, normalizePath)
    recentByPath.delete(tag.path)
    recentByPath.set(tag.path, tag)
  }
  // 固定区必须始终是最左侧连续分区；旧版本的会话快照可能把固定标签留在普通区中间，
  // 恢复时在不打乱组内相对顺序的前提下重排，后续拖拽/取消固定/整行关闭才有一致边界。
  const pinnedSet = new Set(pinnedPaths)
  const orderedTags =
    pinnedPaths.length > 0
      ? [
          ...tags.filter((tag) => pinnedSet.has(tag.path)),
          ...tags.filter((tag) => !pinnedSet.has(tag.path)),
        ]
      : tags
  useTagsViewStore.setState({
    tags: orderedTags,
    pinnedPaths: pinnedSet,
    recentClosed: Array.from(recentByPath.values()).slice(-MAX_PERSISTED_RECENT),
    activePath: null,
    dirtyPaths: new Set<string>(),
  })
}

export const useTagsViewStore = create<TagsViewState>((set, get) => ({
  tags: [],
  activePath: null,
  dirtyPaths: new Set<string>(),
  pinnedPaths: new Set<string>(),
  recentClosed: [],
  addTag: (tag) =>
    set((s) => {
      const nextRoutePath = tag.routePath
      const makeTag = (): TagItem => {
        const next: TagItem = { path: tag.path }
        if (tag.query !== undefined) next.query = tag.query
        if (nextRoutePath) next.routePath = nextRoutePath
        return next
      }
      const index = s.tags.findIndex((t) => t.path === tag.path)
      if (index === -1) return { tags: [...s.tags, makeTag()], activePath: tag.path }
      const existing = s.tags[index]!
      // 同路径只换查询参数(如 /assets?tab=...、/chat?conversationId=...)或别名入口
      // (如 /chat 归并回「首页」)时,同步刷新 query 与 routePath,其余字段与顺序不动。
      if (sameQuery(existing.query, tag.query) && existing.routePath === nextRoutePath) {
        return { activePath: tag.path }
      }
      const updated: TagItem = { ...existing }
      if (tag.query !== undefined) updated.query = tag.query
      else delete updated.query
      if (nextRoutePath) updated.routePath = nextRoutePath
      else delete updated.routePath
      const tags = s.tags.slice()
      tags[index] = updated
      return { tags, activePath: tag.path }
    }),
  removeTag: (path) =>
    set((s) => {
      const closingIndex = s.tags.findIndex((t) => t.path === path)
      if (closingIndex === -1) return s
      const closing = s.tags[closingIndex]!
      const tags = s.tags.filter((t) => t.path !== path)
      // 关闭当前标签时与浏览器一致:优先激活右侧相邻标签,右侧没有才回退左侧;
      // 旧实现固定跳最右标签,标签一多就会莫名跳到无关页面。
      const activePath =
        s.activePath === path
          ? (tags[closingIndex]?.path ?? tags[closingIndex - 1]?.path ?? null)
          : s.activePath
      // 标签关闭时同步清理脏状态 + pinned 状态,防止残留导致幽灵指示点 / 幽灵 pin
      let dirtyPaths = s.dirtyPaths
      if (s.dirtyPaths.has(path)) {
        const next = new Set(s.dirtyPaths)
        next.delete(path)
        dirtyPaths = next
      }
      let pinnedPaths = s.pinnedPaths
      if (s.pinnedPaths.has(path)) {
        const next = new Set(s.pinnedPaths)
        next.delete(path)
        pinnedPaths = next
      }
      const wasPinned = s.pinnedPaths.has(path)
      const closedEntry: RecentClosedTag = wasPinned ? { ...closing, pinned: true } : closing
      const recentClosed = [...s.recentClosed.filter((t) => t.path !== path), closedEntry].slice(
        -10,
      )
      return { tags, activePath, dirtyPaths, pinnedPaths, recentClosed }
    }),
  closeAll: () =>
    set((s) => {
      // 保留 pinned 标签(Chrome 风格,closeAll 不关 pinned)
      const tags = s.tags.filter((t) => s.pinnedPaths.has(t.path))
      const activePath =
        tags.length > 0
          ? tags.some((t) => t.path === s.activePath)
            ? s.activePath
            : (tags[tags.length - 1]?.path ?? null)
          : null
      const survivorPaths = new Set(tags.map((t) => t.path))
      const dirtyPaths = new Set<string>()
      s.dirtyPaths.forEach((p) => {
        if (survivorPaths.has(p)) dirtyPaths.add(p)
      })
      const closedTags = s.tags.filter((t) => !survivorPaths.has(t.path))
      const recentClosed =
        closedTags.length > 0
          ? [
              ...s.recentClosed.filter((old) => !closedTags.some((c) => c.path === old.path)),
              ...closedTags,
            ].slice(-10)
          : s.recentClosed
      return { tags, activePath, dirtyPaths, recentClosed }
    }),
  reopenLastClosed: () => {
    const s = get()
    const last = s.recentClosed[s.recentClosed.length - 1]
    if (!last) return null
    const { pinned, ...tag } = last
    const exists = s.tags.some((t) => t.path === last.path)
    let tags = s.tags
    let pinnedPaths = s.pinnedPaths
    if (!exists) {
      if (pinned) {
        const pinnedTags = s.tags.filter((t) => s.pinnedPaths.has(t.path))
        const nonPinnedTags = s.tags.filter((t) => !s.pinnedPaths.has(t.path))
        tags = [...pinnedTags, tag, ...nonPinnedTags]
        const nextPinned = new Set(s.pinnedPaths)
        nextPinned.add(tag.path)
        pinnedPaths = nextPinned
      } else {
        tags = [...s.tags, tag]
      }
    }
    set({
      tags,
      activePath: tag.path,
      pinnedPaths,
      recentClosed: s.recentClosed.slice(0, -1),
    })
    return tag
  },
  reorderTags: (fromIndex, toIndex) =>
    set((s) => {
      // 边界守卫:无操作 / 越界直接 return 保持原状
      if (fromIndex === toIndex) return s
      if (fromIndex < 0 || fromIndex >= s.tags.length) return s
      if (toIndex < 0 || toIndex >= s.tags.length) return s
      const moved = s.tags[fromIndex]
      if (!moved) return s
      const movedPinned = s.pinnedPaths.has(moved.path)
      const targetPinned = s.pinnedPaths.has(s.tags[toIndex]!.path)
      // pinned 区必须始终是最左侧连续分区:固定标签只能落在固定区,普通标签不能插进固定区。
      if (movedPinned !== targetPinned) return s
      const next = s.tags.slice()
      next.splice(fromIndex, 1)
      next.splice(toIndex, 0, moved)
      return { tags: next }
    }),
  setDirty: (path, dirty) =>
    set((s) => {
      const has = s.dirtyPaths.has(path)
      if (dirty && has) return s
      if (!dirty && !has) return s
      const next = new Set(s.dirtyPaths)
      if (dirty) next.add(path)
      else next.delete(path)
      return { dirtyPaths: next }
    }),
  isDirty: (path) => get().dirtyPaths.has(path),
  togglePin: (path) =>
    set((s) => {
      const nextPinned = new Set(s.pinnedPaths)
      const wasPinned = nextPinned.has(path)
      const target = s.tags.find((t) => t.path === path)
      if (wasPinned) {
        // unpin:把标签移到非固定区开头,保证 pinned 区仍是「最左连续分区」(Chrome 同款)。
        nextPinned.delete(path)
        if (!target) return { pinnedPaths: nextPinned }
        const pinnedTags = s.tags.filter((t) => t.path !== path && nextPinned.has(t.path))
        const nonPinnedTags = s.tags.filter((t) => t.path !== path && !nextPinned.has(t.path))
        return { pinnedPaths: nextPinned, tags: [...pinnedTags, target, ...nonPinnedTags] }
      }
      // pin:加标记 + 把 tag 挪到 pinned 区末尾(所有已 pinned 之后、非 pinned 之前)
      nextPinned.add(path)
      if (!target) return { pinnedPaths: nextPinned }
      const pinnedTags = s.tags.filter((t) => t.path !== path && nextPinned.has(t.path))
      const nonPinnedTags = s.tags.filter((t) => t.path !== path && !nextPinned.has(t.path))
      return { pinnedPaths: nextPinned, tags: [...pinnedTags, target, ...nonPinnedTags] }
    }),
  isPinned: (path) => get().pinnedPaths.has(path),
}))
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
