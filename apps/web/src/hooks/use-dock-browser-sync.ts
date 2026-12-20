// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 停靠浏览器账号同步控制器:登录后自动拉取云端快照、三方合并、回写本机并推送。
 * 网络/接口细节全在这里,纯合并算法在 lib/dock-browser-sync.ts。
 */

import * as React from 'react'

import { apiOrThrow, type ApiFailure } from '@/lib/api'
import {
  DOCK_SYNC_META_KEY,
  captureLocalDiff,
  emptyMeta,
  emptyPending,
  mergeBrowserSync,
  parseRemoteSyncState,
  parseSyncMeta,
  samePreferences,
  syncStateToLocal,
  type DockSyncMeta,
  type DockSyncPreferences,
  type LocalBrowserSnapshot,
} from '@/lib/dock-browser-sync'
import {
  isTauri,
  replaceDockedBrowserData,
  setBrowserSettings,
  type BrowserSettings,
  type DockBrowserData,
} from '@/lib/tauri-bridge'
import { useAuthStore } from '@/stores/auth'

const AUTO_SYNC_DEBOUNCE_MS = 1200
const AUTO_PULL_INTERVAL_MS = 60_000

export type DockSyncRunState = 'signed_out' | 'idle' | 'syncing' | 'synced' | 'error'
export type DockSyncErrorCode =
  | 'not_desktop'
  | 'unauthorized'
  | 'network'
  | 'conflict'
  | 'apply_failed'
  | 'unknown'

export interface DockBrowserSyncController {
  state: DockSyncRunState
  errorCode: DockSyncErrorCode | null
  lastSyncedAt: number | null
  enabled: boolean
  setEnabled: (enabled: boolean) => void
  syncNow: () => Promise<void>
}

export function pickDockSyncPreferences(settings: BrowserSettings): DockSyncPreferences {
  return {
    homePage: settings.homePage,
    searchEngine: settings.searchEngine,
    blockAds: settings.blockAds,
    autofillEnabled: settings.autofillEnabled,
    passwordSaveEnabled: settings.passwordSaveEnabled,
    preferredColorScheme: settings.preferredColorScheme,
  }
}

function snapshotFrom(data: DockBrowserData, settings: BrowserSettings): LocalBrowserSnapshot {
  return {
    bookmarks: data.bookmarks.map((b) => ({
      id: b.id,
      url: b.url,
      title: b.title,
      createdAt: b.createdAt,
    })),
    history: data.history.map((h) => ({ url: h.url, title: h.title, visitedAt: h.visitedAt })),
    settings: pickDockSyncPreferences(settings),
  }
}

function snapshotSignature(snapshot: LocalBrowserSnapshot): string {
  return JSON.stringify(snapshot)
}

function readStoredMeta(): DockSyncMeta {
  if (typeof window === 'undefined') return emptyMeta()
  try {
    return parseSyncMeta(window.localStorage.getItem(DOCK_SYNC_META_KEY))
  } catch {
    return emptyMeta()
  }
}

function writeStoredMeta(meta: DockSyncMeta): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(DOCK_SYNC_META_KEY, JSON.stringify(meta))
  } catch {
    // 本地元数据写不进(隐私模式/配额满)时仍允许本次同步,只是下次需要重新建基线。
  }
}

class DockSyncApplyError extends Error {
  constructor() {
    super('apply failed')
    this.name = 'DockSyncApplyError'
  }
}

export interface UseDockBrowserSyncOptions {
  library: DockBrowserData
  libraryLoaded: boolean
  settings: BrowserSettings | null
  settingsLoaded: boolean
  onApplied: (data: DockBrowserData, preferences: DockSyncPreferences) => void
}

export function useDockBrowserSync(options: UseDockBrowserSyncOptions): DockBrowserSyncController {
  const { library, libraryLoaded, settings, settingsLoaded, onApplied } = options
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const userId = useAuthStore((s) => s.user?.id ?? null)

  const [metaReady, setMetaReady] = React.useState(false)
  const [enabled, setEnabledState] = React.useState(true)
  const [state, setState] = React.useState<DockSyncRunState>('idle')
  const [errorCode, setErrorCode] = React.useState<DockSyncErrorCode | null>(null)
  const [lastSyncedAt, setLastSyncedAt] = React.useState<number | null>(null)

  const metaRef = React.useRef<DockSyncMeta>(emptyMeta())
  const libraryRef = React.useRef(library)
  const settingsRef = React.useRef(settings)
  const onAppliedRef = React.useRef(onApplied)
  const syncingRef = React.useRef<Promise<void> | null>(null)
  const lastAppliedSigRef = React.useRef('')
  libraryRef.current = library
  settingsRef.current = settings
  onAppliedRef.current = onApplied

  React.useEffect(() => {
    const stored = readStoredMeta()
    metaRef.current = stored
    setEnabledState(stored.autoSync)
    setLastSyncedAt(stored.lastRemoteUpdatedAt)
    setMetaReady(true)
  }, [])

  // 切换账号时清空上一位账号的基线/待上传改动,避免把 A 的书签合并进 B 的云端。
  React.useEffect(() => {
    if (!metaReady || !userId) return
    const meta = metaRef.current
    if (meta.accountId && meta.accountId !== userId) {
      const autoSync = meta.autoSync
      metaRef.current = { ...emptyMeta(), accountId: userId, autoSync }
      lastAppliedSigRef.current = ''
      setLastSyncedAt(null)
      writeStoredMeta(metaRef.current)
    } else if (meta.accountId !== userId) {
      meta.accountId = userId
      writeStoredMeta(meta)
    }
  }, [metaReady, userId])

  React.useEffect(() => {
    if (!metaReady || !libraryLoaded || !settingsLoaded || !settings) return
    const meta = metaRef.current
    if (!meta.knownLocal) {
      meta.knownLocal = snapshotFrom(library, settings)
      writeStoredMeta(meta)
    }
  }, [metaReady, libraryLoaded, settingsLoaded, library, settings])

  React.useEffect(() => {
    if (!isAuthenticated) {
      setState('signed_out')
      setErrorCode(null)
    } else {
      setState((prev) => (prev === 'signed_out' ? 'idle' : prev))
    }
  }, [isAuthenticated])

  const runSync = React.useCallback(async (): Promise<void> => {
    if (!isAuthenticated || !userId) {
      setState('signed_out')
      return
    }
    if (!isTauri()) {
      setState('error')
      setErrorCode('not_desktop')
      return
    }
    if (!libraryLoaded || !settingsLoaded || !settingsRef.current) return
    if (syncingRef.current) return syncingRef.current

    const task = (async () => {
      setState('syncing')
      setErrorCode(null)
      const meta = metaRef.current
      if (meta.accountId && meta.accountId !== userId) {
        metaRef.current = { ...emptyMeta(), accountId: userId, autoSync: meta.autoSync }
      }
      const activeMeta = metaRef.current
      activeMeta.accountId = userId
      const startSettings = settingsRef.current!
      const startSnapshot = snapshotFrom(libraryRef.current, startSettings)
      const startSig = snapshotSignature(startSnapshot)
      if (activeMeta.knownLocal) {
        activeMeta.pending = captureLocalDiff(
          activeMeta.knownLocal,
          startSnapshot,
          activeMeta.pending,
          Date.now(),
        )
      }
      activeMeta.knownLocal = startSnapshot
      writeStoredMeta(activeMeta)

      try {
        for (let attempt = 0; attempt < 3; attempt += 1) {
          const remoteRes = await apiOrThrow<{ state: string | null; updatedAt: number | null }>(
            '/api/settings/browser-sync',
          )
          const remote = parseRemoteSyncState(remoteRes.state)
          const merged = mergeBrowserSync(
            {
              data: { bookmarks: startSnapshot.bookmarks, history: startSnapshot.history },
              settings: startSnapshot.settings,
              pending: activeMeta.pending,
            },
            activeMeta.baseline,
            remote,
            Date.now(),
          )
          let putRes: { success: boolean; updatedAt: number }
          try {
            putRes = await apiOrThrow<{ success: boolean; updatedAt: number }>(
              '/api/settings/browser-sync',
              {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  state: JSON.stringify(merged),
                  baseUpdatedAt: remoteRes.updatedAt,
                }),
              },
            )
          } catch (err) {
            if ((err as ApiFailure).status === 409 && attempt < 2) continue
            throw err
          }

          activeMeta.baseline = merged
          activeMeta.lastRemoteUpdatedAt = putRes.updatedAt ?? Date.now()
          const latestSettings = settingsRef.current!
          const latestSnapshot = snapshotFrom(libraryRef.current, latestSettings)
          if (snapshotSignature(latestSnapshot) !== startSig) {
            // 同步途中用户又改了本机数据:先记下这批新改动,不覆盖本地,下一轮上推。
            activeMeta.pending = captureLocalDiff(
              startSnapshot,
              latestSnapshot,
              emptyPending(),
              Date.now(),
            )
            activeMeta.knownLocal = latestSnapshot
            writeStoredMeta(activeMeta)
            setLastSyncedAt(activeMeta.lastRemoteUpdatedAt)
            setState('idle')
            setTimeout(() => void runSync(), AUTO_SYNC_DEBOUNCE_MS)
            return
          }

          const localMapped = syncStateToLocal(merged)
          const replaced = await replaceDockedBrowserData(
            localMapped.bookmarks,
            localMapped.history,
          )
          if (replaced.error || !replaced.data) throw new DockSyncApplyError()
          let appliedSettings = latestSettings
          if (!samePreferences(pickDockSyncPreferences(latestSettings), merged.preferences)) {
            const setRes = await setBrowserSettings({ ...merged.preferences })
            if (setRes.error) throw new DockSyncApplyError()
            if (setRes.settings) appliedSettings = setRes.settings
          }
          const appliedSnapshot = snapshotFrom(replaced.data, appliedSettings)
          lastAppliedSigRef.current = snapshotSignature(appliedSnapshot)
          activeMeta.baseline = merged
          activeMeta.pending = emptyPending()
          activeMeta.knownLocal = appliedSnapshot
          writeStoredMeta(activeMeta)
          onAppliedRef.current(replaced.data, pickDockSyncPreferences(appliedSettings))
          setLastSyncedAt(activeMeta.lastRemoteUpdatedAt)
          setState('synced')
          return
        }
      } catch (err) {
        if (err instanceof DockSyncApplyError) {
          setErrorCode('apply_failed')
        } else if ((err as ApiFailure).status === 401 || (err as ApiFailure).status === 403) {
          setErrorCode('unauthorized')
        } else if ((err as ApiFailure).status === 409) {
          setErrorCode('conflict')
        } else if (err instanceof Error) {
          setErrorCode('network')
        } else {
          setErrorCode('unknown')
        }
        setState('error')
      }
    })()
    syncingRef.current = task
    try {
      await task
    } finally {
      syncingRef.current = null
    }
  }, [isAuthenticated, userId, libraryLoaded, settingsLoaded])

  const localSig = React.useMemo(() => {
    if (!libraryLoaded || !settingsLoaded || !settings) return ''
    return snapshotSignature(snapshotFrom(library, settings))
  }, [libraryLoaded, settingsLoaded, library, settings])

  React.useEffect(() => {
    if (
      !metaReady ||
      !enabled ||
      !isAuthenticated ||
      !userId ||
      !libraryLoaded ||
      !settingsLoaded ||
      !localSig ||
      !isTauri()
    ) {
      return
    }
    if (localSig === lastAppliedSigRef.current) return
    const timer = setTimeout(() => {
      void runSync()
    }, AUTO_SYNC_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [metaReady, enabled, isAuthenticated, userId, libraryLoaded, settingsLoaded, localSig, runSync])

  React.useEffect(() => {
    if (
      !metaReady ||
      !enabled ||
      !isAuthenticated ||
      !userId ||
      !libraryLoaded ||
      !settingsLoaded ||
      !isTauri()
    ) {
      return
    }
    // 仅靠本机改动触发还不够:另一台设备改了云端,这里每分钟静默拉一次合并。
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      void runSync()
    }, AUTO_PULL_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [
    metaReady,
    enabled,
    isAuthenticated,
    userId,
    libraryLoaded,
    settingsLoaded,
    runSync,
  ])

  const setEnabled = React.useCallback((next: boolean) => {
    setEnabledState(next)
    const meta = metaRef.current
    meta.autoSync = next
    writeStoredMeta(meta)
  }, [])

  const syncNow = React.useCallback(async () => {
    await runSync()
  }, [runSync])

  return { state, errorCode, lastSyncedAt, enabled, setEnabled, syncNow }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
