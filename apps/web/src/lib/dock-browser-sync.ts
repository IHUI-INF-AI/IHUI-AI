// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 停靠浏览器账号同步的纯逻辑层(不碰 Tauri、不碰网络、不碰 localStorage)。
 *
 * 云端存一份整包快照 { bookmarks, history, preferences, tombstones }；
 * 本机只记录“相对上次同步基线的未上传改动”(pending outbox) + 基线快照。
 * 同步时先拉云端快照,把本机 pending 叠加上去,再用 baseUpdatedAt 乐观锁写回；
 * 删除用 tombstone(墓碑时间戳)保留 30 天,避免另一台设备把已删条目又合并回来。
 */

import type { DockColorScheme } from './tauri-bridge'

export interface SyncBookmark {
  id: string
  url: string
  title: string
  createdAt: number
  updatedAt: number
}

export interface SyncHistoryEntry {
  url: string
  title: string
  visitedAt: number
}

export interface DockSyncPreferences {
  homePage: string
  searchEngine: string
  blockAds: boolean
  autofillEnabled: boolean
  passwordSaveEnabled: boolean
  preferredColorScheme: DockColorScheme
}

export interface DockBrowserSyncState {
  version: 1
  updatedAt: number
  bookmarks: SyncBookmark[]
  history: SyncHistoryEntry[]
  preferences: DockSyncPreferences
  preferencesUpdatedAt: number
  bookmarkTombstones: Record<string, number>
  historyTombstones: Record<string, number>
  historyClearedAt: number
}

export interface LocalBrowserBookmark {
  id: string
  url: string
  title: string
  createdAt: number
}

export interface LocalBrowserHistoryEntry {
  url: string
  title: string
  visitedAt: number
}

export interface LocalBrowserSnapshot {
  bookmarks: LocalBrowserBookmark[]
  history: LocalBrowserHistoryEntry[]
  settings: DockSyncPreferences
}

export interface DockSyncPending {
  bookmarkUpserts: Record<string, SyncBookmark>
  bookmarkDeletes: Record<string, number>
  historyAdditions: Record<string, SyncHistoryEntry>
  historyDeletes: Record<string, number>
  historyClearedAt: number
  preferences: DockSyncPreferences | null
  preferencesChangedAt: number
}

export interface DockSyncMeta {
  accountId: string | null
  baseline: DockBrowserSyncState | null
  lastRemoteUpdatedAt: number | null
  knownLocal: LocalBrowserSnapshot | null
  pending: DockSyncPending
  autoSync: boolean
}

export const DOCK_SYNC_META_KEY = 'ihui:dock-browser-sync:v1'
export const DOCK_SYNC_TOMBSTONE_TTL_MS = 30 * 24 * 60 * 60 * 1000
export const DOCK_SYNC_MAX_BOOKMARKS = 2000
export const DOCK_SYNC_MAX_HISTORY = 500
const MAX_TOMBSTONES_PER_KIND = 3000

export function emptyPending(): DockSyncPending {
  return {
    bookmarkUpserts: {},
    bookmarkDeletes: {},
    historyAdditions: {},
    historyDeletes: {},
    historyClearedAt: 0,
    preferences: null,
    preferencesChangedAt: 0,
  }
}

export function emptyMeta(): DockSyncMeta {
  return {
    accountId: null,
    baseline: null,
    lastRemoteUpdatedAt: null,
    knownLocal: null,
    pending: emptyPending(),
    autoSync: true,
  }
}

export function normalizeDockColorScheme(value: unknown): DockColorScheme {
  return value === 'light' || value === 'dark' ? value : 'system'
}

function normalizeSyncPreferences(raw: unknown): DockSyncPreferences | null {
  if (typeof raw !== 'object' || raw === null) return null
  const prefs = raw as Record<string, unknown>
  if (
    typeof prefs.homePage !== 'string' ||
    typeof prefs.searchEngine !== 'string' ||
    typeof prefs.blockAds !== 'boolean' ||
    typeof prefs.autofillEnabled !== 'boolean' ||
    typeof prefs.passwordSaveEnabled !== 'boolean'
  ) {
    return null
  }
  return {
    homePage: prefs.homePage,
    searchEngine: prefs.searchEngine,
    blockAds: prefs.blockAds,
    autofillEnabled: prefs.autofillEnabled,
    passwordSaveEnabled: prefs.passwordSaveEnabled,
    preferredColorScheme: normalizeDockColorScheme(prefs.preferredColorScheme),
  }
}

export function samePreferences(a: DockSyncPreferences, b: DockSyncPreferences): boolean {
  return (
    a.homePage === b.homePage &&
    a.searchEngine === b.searchEngine &&
    a.blockAds === b.blockAds &&
    a.autofillEnabled === b.autofillEnabled &&
    a.passwordSaveEnabled === b.passwordSaveEnabled &&
    a.preferredColorScheme === b.preferredColorScheme
  )
}

function localBookmarkToSync(b: LocalBrowserBookmark, now: number): SyncBookmark {
  return {
    id: b.id,
    url: b.url,
    title: b.title,
    createdAt: b.createdAt || now,
    updatedAt: now,
  }
}

function isHttpUrl(url: unknown): url is string {
  return typeof url === 'string' && /^https?:\/\//i.test(url)
}

export function parseRemoteSyncState(raw: string | null): DockBrowserSyncState | null {
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return null
    const value = parsed as Record<string, unknown>
    if (value.version !== 1 || typeof value.updatedAt !== 'number') return null
    if (!Array.isArray(value.bookmarks) || !Array.isArray(value.history)) return null
    const prefs = normalizeSyncPreferences(value.preferences)
    if (!prefs) {
      return null
    }
    const bookmarks: SyncBookmark[] = []
    for (const item of value.bookmarks) {
      const b = item as Record<string, unknown>
      if (
        typeof b?.id !== 'string' ||
        !isHttpUrl(b.url) ||
        typeof b.title !== 'string' ||
        typeof b.createdAt !== 'number' ||
        typeof b.updatedAt !== 'number'
      ) {
        continue
      }
      bookmarks.push({
        id: b.id,
        url: b.url,
        title: b.title,
        createdAt: b.createdAt,
        updatedAt: b.updatedAt,
      })
    }
    const history: SyncHistoryEntry[] = []
    for (const item of value.history) {
      const h = item as Record<string, unknown>
      if (!isHttpUrl(h?.url) || typeof h.title !== 'string' || typeof h.visitedAt !== 'number') {
        continue
      }
      history.push({ url: h.url, title: h.title, visitedAt: h.visitedAt })
    }
    return {
      version: 1,
      updatedAt: value.updatedAt,
      bookmarks,
      history,
      preferences: prefs,
      preferencesUpdatedAt:
        typeof value.preferencesUpdatedAt === 'number' ? value.preferencesUpdatedAt : 0,
      bookmarkTombstones:
        value.bookmarkTombstones && typeof value.bookmarkTombstones === 'object'
          ? (value.bookmarkTombstones as Record<string, number>)
          : {},
      historyTombstones:
        value.historyTombstones && typeof value.historyTombstones === 'object'
          ? (value.historyTombstones as Record<string, number>)
          : {},
      historyClearedAt: typeof value.historyClearedAt === 'number' ? value.historyClearedAt : 0,
    }
  } catch {
    return null
  }
}

export function parseSyncMeta(raw: string | null): DockSyncMeta {
  const base = emptyMeta()
  if (!raw) return base
  try {
    const parsed = JSON.parse(raw) as Partial<DockSyncMeta> | null
    if (!parsed || typeof parsed !== 'object') return base
    const pendingRaw =
      parsed.pending && typeof parsed.pending === 'object'
        ? (parsed.pending as Partial<DockSyncPending>)
        : {}
    const pending: DockSyncPending = { ...emptyPending(), ...pendingRaw }
    if (pendingRaw.preferences) {
      pending.preferences = normalizeSyncPreferences(pendingRaw.preferences)
    }
    let baseline: DockBrowserSyncState | null = null
    if (parsed.baseline && typeof parsed.baseline === 'object') {
      try {
        baseline = parseRemoteSyncState(JSON.stringify(parsed.baseline))
      } catch {
        baseline = null
      }
    }
    return {
      accountId: typeof parsed.accountId === 'string' ? parsed.accountId : null,
      baseline,
      lastRemoteUpdatedAt:
        typeof parsed.lastRemoteUpdatedAt === 'number' ? parsed.lastRemoteUpdatedAt : null,
      knownLocal: parsed.knownLocal && typeof parsed.knownLocal === 'object' ? parsed.knownLocal : null,
      pending,
      autoSync: parsed.autoSync !== false,
    }
  } catch {
    return base
  }
}

/** 把本机当前数据与上次观测值做差,累加进 pending outbox(只在面板加载完成之后调用)。 */
export function captureLocalDiff(
  prev: LocalBrowserSnapshot,
  next: LocalBrowserSnapshot,
  pendingInput: DockSyncPending,
  now: number,
): DockSyncPending {
  const pending: DockSyncPending = {
    bookmarkUpserts: { ...pendingInput.bookmarkUpserts },
    bookmarkDeletes: { ...pendingInput.bookmarkDeletes },
    historyAdditions: { ...pendingInput.historyAdditions },
    historyDeletes: { ...pendingInput.historyDeletes },
    historyClearedAt: pendingInput.historyClearedAt,
    preferences: pendingInput.preferences,
    preferencesChangedAt: pendingInput.preferencesChangedAt,
  }
  const prevBookmarks = new Map(prev.bookmarks.map((b) => [b.id, b]))
  const nextBookmarks = new Map(next.bookmarks.map((b) => [b.id, b]))
  for (const bookmark of next.bookmarks) {
    const old = prevBookmarks.get(bookmark.id)
    if (
      !old ||
      old.url !== bookmark.url ||
      old.title !== bookmark.title ||
      old.createdAt !== bookmark.createdAt
    ) {
      pending.bookmarkUpserts[bookmark.id] = localBookmarkToSync(bookmark, now)
      delete pending.bookmarkDeletes[bookmark.id]
    }
  }
  for (const old of prev.bookmarks) {
    if (!nextBookmarks.has(old.id)) {
      delete pending.bookmarkUpserts[old.id]
      pending.bookmarkDeletes[old.id] = now
    }
  }
  const prevHistory = new Map(prev.history.map((h) => [h.url, h]))
  const nextHistory = new Map(next.history.map((h) => [h.url, h]))
  if (next.history.length === 0 && prev.history.length > 0) {
    pending.historyClearedAt = now
    pending.historyAdditions = {}
    pending.historyDeletes = {}
  } else {
    for (const entry of next.history) {
      const old = prevHistory.get(entry.url)
      if (!old || old.visitedAt !== entry.visitedAt || old.title !== entry.title) {
        pending.historyAdditions[entry.url] = { ...entry }
        delete pending.historyDeletes[entry.url]
      }
    }
    for (const old of prev.history) {
      if (!nextHistory.has(old.url)) {
        delete pending.historyAdditions[old.url]
        pending.historyDeletes[old.url] = now
      }
    }
  }
  if (!samePreferences(prev.settings, next.settings)) {
    pending.preferences = { ...next.settings }
    pending.preferencesChangedAt = now
  }
  return pending
}

function pruneTombstones(map: Record<string, number>, now: number): Record<string, number> {
  const cutoff = now - DOCK_SYNC_TOMBSTONE_TTL_MS
  const entries = Object.entries(map)
    .filter(([key, ts]) => key.length > 0 && key.length <= 4096 && ts > cutoff)
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_TOMBSTONES_PER_KIND)
  return Object.fromEntries(entries)
}

function deleteTombstone(map: Record<string, number>, key: string): void {
  if (key in map) delete map[key]
}

/**
 * 合并本机改动与云端快照,产出新的云端整包状态。
 * base 为 null 表示首次同步(尚未建立基线):书签/历史取并集,偏好优先云端。
 */
export function mergeBrowserSync(
  local: { data: { bookmarks: LocalBrowserBookmark[]; history: LocalBrowserHistoryEntry[] }; settings: DockSyncPreferences; pending: DockSyncPending },
  base: DockBrowserSyncState | null,
  remote: DockBrowserSyncState | null,
  now: number,
): DockBrowserSyncState {
  const bookmarks = new Map<string, SyncBookmark>()
  const bookmarkTombstones: Record<string, number> = {
    ...(remote?.bookmarkTombstones ?? {}),
  }
  if (remote) {
    for (const bookmark of remote.bookmarks) bookmarks.set(bookmark.id, { ...bookmark })
  }
  const pending = local.pending
  // 云端整包被清空时也按首次同步处理:以本机现有数据为底重新上传,不能反过来把本机清空。
  const firstSync = !base || !remote
  if (firstSync) {
    for (const item of local.data.bookmarks) {
      const syncItem = localBookmarkToSync(item, item.createdAt || now)
      const tombstone = bookmarkTombstones[syncItem.id] ?? 0
      if (tombstone >= syncItem.updatedAt) continue
      const existing = bookmarks.get(syncItem.id)
      if (existing && existing.updatedAt > syncItem.updatedAt) continue
      deleteTombstone(bookmarkTombstones, syncItem.id)
      bookmarks.set(syncItem.id, syncItem)
    }
  } else {
    for (const [id, deletedAt] of Object.entries(pending.bookmarkDeletes)) {
      bookmarks.delete(id)
      bookmarkTombstones[id] = Math.max(bookmarkTombstones[id] ?? 0, deletedAt)
    }
    for (const [id, upsert] of Object.entries(pending.bookmarkUpserts)) {
      if (!isHttpUrl(upsert.url)) continue
      const tombstone = bookmarkTombstones[id] ?? 0
      if (tombstone > upsert.updatedAt) continue
      deleteTombstone(bookmarkTombstones, id)
      bookmarks.set(id, { ...upsert })
    }
  }

  const historyClearedAt = Math.max(
    remote?.historyClearedAt ?? 0,
    pending.historyClearedAt,
  )
  const historyTombstones: Record<string, number> = { ...(remote?.historyTombstones ?? {}) }
  const history = new Map<string, SyncHistoryEntry>()
  for (const entry of remote?.history ?? []) {
    if (entry.visitedAt > historyClearedAt) history.set(entry.url, { ...entry })
  }
  if (firstSync) {
    for (const entry of local.data.history) {
      if (!isHttpUrl(entry.url) || entry.visitedAt <= historyClearedAt) continue
      const tombstone = historyTombstones[entry.url] ?? 0
      if (tombstone >= entry.visitedAt) continue
      deleteTombstone(historyTombstones, entry.url)
      const existing = history.get(entry.url)
      if (!existing || entry.visitedAt >= existing.visitedAt) history.set(entry.url, { ...entry })
    }
  } else {
    for (const [url, deletedAt] of Object.entries(pending.historyDeletes)) {
      history.delete(url)
      historyTombstones[url] = Math.max(historyTombstones[url] ?? 0, deletedAt)
    }
    for (const [url, entry] of Object.entries(pending.historyAdditions)) {
      if (!isHttpUrl(url) || entry.visitedAt <= historyClearedAt) continue
      const tombstone = historyTombstones[url] ?? 0
      if (tombstone > entry.visitedAt) continue
      deleteTombstone(historyTombstones, url)
      history.set(url, { ...entry })
    }
  }

  let preferences: DockSyncPreferences
  let preferencesUpdatedAt: number
  if (base && pending.preferences && pending.preferencesChangedAt >= (remote?.preferencesUpdatedAt ?? 0)) {
    preferences = { ...pending.preferences }
    preferencesUpdatedAt = pending.preferencesChangedAt
  } else if (remote) {
    preferences = { ...remote.preferences }
    preferencesUpdatedAt = remote.preferencesUpdatedAt
  } else {
    preferences = { ...local.settings }
    preferencesUpdatedAt = now
  }

  const sortedBookmarks = [...bookmarks.values()]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, DOCK_SYNC_MAX_BOOKMARKS)
  const sortedHistory = [...history.values()]
    .sort((a, b) => b.visitedAt - a.visitedAt)
    .slice(0, DOCK_SYNC_MAX_HISTORY)
  const prunedBookmarks: Record<string, number> = pruneTombstones(bookmarkTombstones, now)
  const prunedHistory: Record<string, number> = pruneTombstones(historyTombstones, now)
  // 墓碑只保留仍被删掉的条目:已重新上架的键不能继续压制其它设备。
  for (const item of sortedBookmarks) deleteTombstone(prunedBookmarks, item.id)
  for (const entry of sortedHistory) deleteTombstone(prunedHistory, entry.url)

  return {
    version: 1,
    updatedAt: now,
    bookmarks: sortedBookmarks,
    history: sortedHistory,
    preferences,
    preferencesUpdatedAt,
    bookmarkTombstones: prunedBookmarks,
    historyTombstones: prunedHistory,
    historyClearedAt,
  }
}

/** 合并完成后,把云端状态映射成本机存储结构(时间戳取整,符合 Rust i64)。 */
export function syncStateToLocal(state: DockBrowserSyncState): {
  bookmarks: LocalBrowserBookmark[]
  history: LocalBrowserHistoryEntry[]
} {
  return {
    bookmarks: state.bookmarks.map((b) => ({
      id: b.id,
      url: b.url,
      title: b.title,
      createdAt: Math.trunc(b.createdAt),
    })),
    history: state.history.map((h) => ({
      url: h.url,
      title: h.title,
      visitedAt: Math.trunc(h.visitedAt),
    })),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
