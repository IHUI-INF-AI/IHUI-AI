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

export const useTagsViewStore = create<TagsViewState>((set, get) => ({
  tags: [],
  activePath: null,
  dirtyPaths: new Set<string>(),
  pinnedPaths: new Set<string>(),
  recentClosed: [],
  addTag: (tag) =>
    set((s) => {
      const index = s.tags.findIndex((t) => t.path === tag.path)
      if (index === -1) return { tags: [...s.tags, tag], activePath: tag.path }
      const existing = s.tags[index]!
      // 同路径只换查询参数(如 /assets?tab=...、/chat?conversationId=...)时,
      // 旧实现直接 return 只改 activePath,标签 href 永远停在第一次的 query,
      // 点回该标签会跳回旧状态。这里同步刷新 query,其余字段与顺序不动。
      if (sameQuery(existing.query, tag.query)) return { activePath: tag.path }
      const tags = s.tags.slice()
      tags[index] = { ...existing, query: tag.query }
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
