// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  captureLocalDiff,
  emptyPending,
  mergeBrowserSync,
  parseRemoteSyncState,
  parseSyncMeta,
  type DockBrowserSyncState,
  type DockSyncPreferences,
  type LocalBrowserSnapshot,
} from '@/lib/dock-browser-sync'

const prefs: DockSyncPreferences = {
  homePage: 'https://aizhs.top/',
  searchEngine: 'bing',
  blockAds: true,
  autofillEnabled: true,
  passwordSaveEnabled: false,
  preferredColorScheme: 'system',
}

function snapshot(overrides: Partial<LocalBrowserSnapshot> = {}): LocalBrowserSnapshot {
  return {
    bookmarks: [
      { id: 'b1', url: 'https://aizhs.top/', title: '智汇AI', createdAt: 100 },
      { id: 'b2', url: 'https://example.com/', title: 'Example', createdAt: 200 },
    ],
    history: [
      { url: 'https://aizhs.top/', title: '智汇AI', visitedAt: 500 },
      { url: 'https://example.com/', title: 'Example', visitedAt: 400 },
    ],
    settings: prefs,
    ...overrides,
  }
}

describe('停靠浏览器账号同步合并算法', () => {
  it('captureLocalDiff 记录新增/改名/删除、历史删除与偏好改动', () => {
    const prev = snapshot()
    const next = snapshot({
      bookmarks: [
        { id: 'b1', url: 'https://aizhs.top/', title: '智汇AI 新标题', createdAt: 100 },
        { id: 'b3', url: 'https://new.example/', title: '新书签', createdAt: 900 },
      ],
      history: [{ url: 'https://new.example/', title: '新历史', visitedAt: 1000 }],
      settings: { ...prefs, searchEngine: 'google', preferredColorScheme: 'dark' },
    })
    const pending = captureLocalDiff(prev, next, emptyPending(), 2000)
    expect(Object.keys(pending.bookmarkUpserts).sort()).toEqual(['b1', 'b3'])
    expect(pending.bookmarkUpserts.b1?.title).toBe('智汇AI 新标题')
    expect(pending.bookmarkDeletes.b2).toBe(2000)
    expect(Object.keys(pending.historyAdditions)).toEqual(['https://new.example/'])
    expect(pending.historyDeletes['https://aizhs.top/']).toBe(2000)
    expect(pending.historyDeletes['https://example.com/']).toBe(2000)
    expect(pending.preferences?.searchEngine).toBe('google')
    expect(pending.preferences?.preferredColorScheme).toBe('dark')
    expect(pending.preferencesChangedAt).toBe(2000)
  })

  it('清空本地历史记录为 historyClearedAt 并丢弃旧增删', () => {
    const prev = snapshot()
    const pending = captureLocalDiff(
      prev,
      snapshot({ history: [] }),
      {
        ...emptyPending(),
        historyAdditions: { 'https://old.example/': { url: 'https://old.example/', title: 'Old', visitedAt: 10 } },
      },
      3000,
    )
    expect(pending.historyClearedAt).toBe(3000)
    expect(pending.historyAdditions).toEqual({})
    expect(pending.historyDeletes).toEqual({})
  })

  it('首次同步云端为空时上传全部本机数据', () => {
    const snap = snapshot()
    const merged = mergeBrowserSync(
      { data: snap, settings: prefs, pending: emptyPending() },
      null,
      null,
      4000,
    )
    expect(merged.version).toBe(1)
    expect(merged.bookmarks).toHaveLength(2)
    expect(merged.history).toHaveLength(2)
    expect(merged.preferences).toEqual(prefs)
    expect(merged.updatedAt).toBe(4000)
  })

  it('两台设备首次同步取并集,同 id 条目本机优先、偏好保留云端', () => {
    const remotePrefs = { ...prefs, homePage: 'https://remote.example/' }
    const remoteState: DockBrowserSyncState = {
      version: 1,
      updatedAt: 1000,
      bookmarks: [
        { id: 'r1', url: 'https://remote.example/', title: '远程书签', createdAt: 50, updatedAt: 50 },
      ],
      history: [{ url: 'https://remote.example/', title: '远程历史', visitedAt: 800 }],
      preferences: remotePrefs,
      preferencesUpdatedAt: 1000,
      bookmarkTombstones: {},
      historyTombstones: {},
      historyClearedAt: 0,
    }
    const snap = snapshot()
    const merged = mergeBrowserSync(
      { data: snap, settings: prefs, pending: emptyPending() },
      null,
      remoteState,
      5000,
    )
    expect(merged.bookmarks.map((b) => b.id).sort()).toEqual(['b1', 'b2', 'r1'])
    expect(merged.history.map((h) => h.url)).toContain('https://remote.example/')
    expect(merged.preferences.homePage).toBe('https://remote.example/')
  })

  it('常规同步时把本机删除写成墓碑,不再把云端对应条目带回来', () => {
    const base: DockBrowserSyncState = {
      version: 1,
      updatedAt: 1000,
      bookmarks: [
        { id: 'b1', url: 'https://aizhs.top/', title: '智汇AI', createdAt: 100, updatedAt: 100 },
        { id: 'b2', url: 'https://example.com/', title: 'Example', createdAt: 200, updatedAt: 200 },
      ],
      history: [{ url: 'https://aizhs.top/', title: '智汇AI', visitedAt: 500 }],
      preferences: prefs,
      preferencesUpdatedAt: 1000,
      bookmarkTombstones: {},
      historyTombstones: {},
      historyClearedAt: 0,
    }
    const local = snapshot({ bookmarks: [base.bookmarks[0]!], history: [] })
    const pending = captureLocalDiff(snapshot(), local, emptyPending(), 6000)
    const merged = mergeBrowserSync(
      { data: local, settings: local.settings, pending },
      base,
      base,
      6000,
    )
    expect(merged.bookmarks.map((b) => b.id)).toEqual(['b1'])
    expect(merged.bookmarkTombstones.b2).toBe(6000)
    expect(merged.history).toEqual([])
    expect(merged.historyClearedAt).toBe(6000)
  })

  it('远端墓碑能压住本机未改动的旧条目,远端新增条目会被保留', () => {
    const base: DockBrowserSyncState = {
      version: 1,
      updatedAt: 1000,
      bookmarks: [
        { id: 'b1', url: 'https://aizhs.top/', title: '智汇AI', createdAt: 100, updatedAt: 100 },
      ],
      history: [],
      preferences: prefs,
      preferencesUpdatedAt: 1000,
      bookmarkTombstones: {},
      historyTombstones: {},
      historyClearedAt: 0,
    }
    const remote: DockBrowserSyncState = {
      version: 1,
      updatedAt: 2000,
      bookmarks: [
        { id: 'r1', url: 'https://remote.example/', title: '远程新增', createdAt: 1500, updatedAt: 1500 },
      ],
      history: [],
      preferences: prefs,
      preferencesUpdatedAt: 1000,
      bookmarkTombstones: { b1: 1900 },
      historyTombstones: {},
      historyClearedAt: 0,
    }
    const merged = mergeBrowserSync(
      { data: snapshot({ bookmarks: [] }), settings: prefs, pending: emptyPending() },
      base,
      remote,
      7000,
    )
    expect(merged.bookmarks.map((b) => b.id)).toEqual(['r1'])
    expect(merged.bookmarkTombstones.b1).toBe(1900)
  })

  it('parseRemoteSyncState 过滤坏条目,损坏 JSON 返回 null', () => {
    const parsed = parseRemoteSyncState(
      JSON.stringify({
        version: 1,
        updatedAt: 1,
        bookmarks: [
          { id: 'ok', url: 'https://aizhs.top/', title: 'ok', createdAt: 1, updatedAt: 2 },
          { id: 'bad', url: 'javascript:alert(1)', title: 'bad', createdAt: 1, updatedAt: 2 },
        ],
        history: [],
        preferences: prefs,
      }),
    )
    expect(parsed?.bookmarks.map((b) => b.id)).toEqual(['ok'])
    expect(parsed?.historyClearedAt).toBe(0)
    expect(parseRemoteSyncState('{broken')).toBeNull()
    expect(parseRemoteSyncState(JSON.stringify({ version: 2 }))).toBeNull()
  })

  it('旧云端快照缺少网站外观时按跟随系统兼容，非法值回退默认', () => {
    const legacyPrefs: Record<string, unknown> = { ...prefs }
    delete legacyPrefs.preferredColorScheme
    const legacy = parseRemoteSyncState(
      JSON.stringify({
        version: 1,
        updatedAt: 1,
        bookmarks: [],
        history: [],
        preferences: legacyPrefs,
      }),
    )
    expect(legacy?.preferences.preferredColorScheme).toBe('system')

    const invalid = parseRemoteSyncState(
      JSON.stringify({
        version: 1,
        updatedAt: 1,
        bookmarks: [],
        history: [],
        preferences: { ...prefs, preferredColorScheme: 'sepia' },
      }),
    )
    expect(invalid?.preferences.preferredColorScheme).toBe('system')
  })

  it('parseSyncMeta 兼容旧基线并在待上传偏好中补齐网站外观', () => {
    const legacyPrefs: Record<string, unknown> = { ...prefs }
    delete legacyPrefs.preferredColorScheme
    const meta = parseSyncMeta(
      JSON.stringify({
        accountId: 'u1',
        baseline: {
          version: 1,
          updatedAt: 1,
          bookmarks: [],
          history: [],
          preferences: legacyPrefs,
          preferencesUpdatedAt: 1,
          bookmarkTombstones: {},
          historyTombstones: {},
          historyClearedAt: 0,
        },
        lastRemoteUpdatedAt: 1,
        knownLocal: null,
        pending: {
          bookmarkUpserts: {},
          bookmarkDeletes: {},
          historyAdditions: {},
          historyDeletes: {},
          historyClearedAt: 0,
          preferences: legacyPrefs,
          preferencesChangedAt: 1,
        },
        autoSync: true,
      }),
    )
    expect(meta.baseline?.preferences.preferredColorScheme).toBe('system')
    expect(meta.pending.preferences?.preferredColorScheme).toBe('system')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
