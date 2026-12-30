// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { getSidebarLayoutPreference, updateSidebarLayoutPreference } from '@ihui/api-client'
import {
  applySidebarLayoutPatch,
  diffSidebarLayout,
  hasSidebarLayoutPatch,
  mergeSidebarLayoutPatch,
  parseSidebarLayoutPreference,
  sidebarLayoutKey,
  sidebarLayoutPreferenceNeedsNormalization,
  type SidebarLayoutPatch,
  type SidebarLayoutSnapshot,
} from './sidebar-layout-sync'

/** 从任意响应体里安全取 layout 字段（兼容旧接口/单测只返回 exists 的响应）。 */
function extractLayout(res: unknown): unknown {
  if (!res || typeof res !== 'object' || !('data' in res)) return undefined
  const data = (res as { data?: unknown }).data
  if (!data || typeof data !== 'object' || !('layout' in data)) return undefined
  return (data as { layout?: unknown }).layout
}

/**
 * 侧栏布局偏好跨设备同步(2026-12-30 立,2026-12-31 升级分字段合并)。
 *
 * - localStorage/cookie 仍是首帧即时来源；登录后从服务端读一次，有远端值即覆盖本机。
 * - 远端从未设置过时，把本机当前布局种到账号，避免首次设置要等下一次改动才上云。
 * - 本机后续变更 500ms 防抖后只上传真正变化的字段（PATCH 合并），两台设备同时改
 *   宽度和折叠态不再整包互相覆盖；响应带回服务端合并结果，未在本地修改的字段会跟随。
 * - 同一时刻只允许一个上传在途；失败按 2s→4s→8s→16s→上限 30s 指数退避自动重试。
 * - 拖拽中组件卸载时由 Sidebar 调 flushLocalLayout 把最后一帧宽度直接入队，不丢云端。
 */
export function useSidebarLayoutSync({
  userId,
  width,
  collapsed,
  minWidth,
  maxWidth,
  onApplyRemote,
}: {
  userId: string | null
  width: number
  collapsed: boolean
  minWidth: number
  maxWidth: number
  onApplyRemote: (layout: SidebarLayoutSnapshot) => void
}): {
  adoptExternalLayout: (patch: { width?: number; collapsed?: boolean }) => void
  markLocalEdited: () => void
  flushLocalLayout: (layout?: SidebarLayoutSnapshot) => void
} {
  const widthRef = React.useRef(width)
  widthRef.current = width
  const collapsedRef = React.useRef(collapsed)
  collapsedRef.current = collapsed
  const userIdRef = React.useRef(userId)
  userIdRef.current = userId
  const aliveRef = React.useRef(true)
  const onApplyRemoteRef = React.useRef(onApplyRemote)
  onApplyRemoteRef.current = onApplyRemote

  const readyRef = React.useRef(false)
  /** 最近一次确认已与服务端一致(或由远端/跨标签采纳)的完整布局；null=未知。 */
  const syncedRef = React.useRef<SidebarLayoutSnapshot | null>(null)
  /** 本机尚未确认落云的字段及最新值；只带变化字段。 */
  const dirtyRef = React.useRef<SidebarLayoutPatch | null>(null)
  const localSnapshotRef = React.useRef<SidebarLayoutSnapshot>({ width, collapsed })
  localSnapshotRef.current = { width, collapsed }
  const prevSnapshotRef = React.useRef<SidebarLayoutSnapshot>({ width, collapsed })
  /** 用户动作主动声明本地编辑（拖拽/按键/折叠），用于区分挂载恢复和真实本地修改。 */
  const pendingEditRef = React.useRef(false)
  const localChangedBeforeSyncRef = React.useRef(false)

  const uploadInFlightRef = React.useRef(false)
  const inFlightGenerationRef = React.useRef<number | null>(null)
  const uploadGenerationRef = React.useRef(0)
  const debounceTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const retryTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const retryAttemptRef = React.useRef(0)
  const initialFetchFailedRef = React.useRef(false)
  const pullSeqRef = React.useRef(0)

  const clearDebounceTimer = React.useCallback((): void => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
    }
  }, [])
  const clearRetryTimer = React.useCallback((): void => {
    if (retryTimerRef.current !== null) {
      clearTimeout(retryTimerRef.current)
      retryTimerRef.current = null
    }
  }, [])

  const applyRemoteState = React.useCallback((layout: SidebarLayoutSnapshot): void => {
    widthRef.current = layout.width
    collapsedRef.current = layout.collapsed
    localSnapshotRef.current = layout
    prevSnapshotRef.current = layout
    pendingEditRef.current = false
    onApplyRemoteRef.current(layout)
  }, [])

  function scheduleRetry(): void {
    if (!aliveRef.current || !userIdRef.current || retryTimerRef.current !== null) return
    const attempt = (retryAttemptRef.current += 1)
    const delay = Math.min(30000, 2000 * 2 ** Math.min(attempt - 1, 4))
    retryTimerRef.current = setTimeout(() => {
      retryTimerRef.current = null
      if (!aliveRef.current || !userIdRef.current) return
      drainUpload()
    }, delay)
  }

  function scheduleDebouncedUpload(): void {
    clearDebounceTimer()
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null
      drainUpload()
    }, 500)
  }

  function handleUploadFailure(generation: number): void {
    if (generation !== uploadGenerationRef.current) return
    scheduleRetry()
  }

  function drainUpload(): void {
    if (uploadInFlightRef.current || !userIdRef.current) return
    const latest: SidebarLayoutSnapshot = {
      width: widthRef.current,
      collapsed: collapsedRef.current,
    }
    const synced = syncedRef.current
    let patch: SidebarLayoutPatch
    if (!synced) {
      // 还没建立服务端基线（首次种云/首拉失败后本地改动）：提交完整布局建立基线。
      if (!dirtyRef.current) return
      patch = { width: latest.width, collapsed: latest.collapsed }
    } else {
      const dirty = dirtyRef.current
      if (!dirty) return
      const changed: SidebarLayoutPatch = {}
      if (dirty.width !== undefined && dirty.width !== synced.width) changed.width = dirty.width
      if (dirty.collapsed !== undefined && dirty.collapsed !== synced.collapsed) {
        changed.collapsed = dirty.collapsed
      }
      if (!hasSidebarLayoutPatch(changed)) {
        dirtyRef.current = null
        return
      }
      patch = changed
    }
    clearDebounceTimer()
    clearRetryTimer()
    const generation = uploadGenerationRef.current
    const sentLocal = latest
    uploadInFlightRef.current = true
    inFlightGenerationRef.current = generation
    void updateSidebarLayoutPreference(patch)
      .then((res) => {
        if (generation !== uploadGenerationRef.current) return
        if (!res?.success) {
          handleUploadFailure(generation)
          return
        }
        retryAttemptRef.current = 0
        clearRetryTimer()
        const rawLayout = extractLayout(res)
        const serverRaw = parseSidebarLayoutPreference(rawLayout, minWidth, maxWidth)
        const base = syncedRef.current ?? sentLocal
        syncedRef.current = serverRaw ?? applySidebarLayoutPatch(base, patch)

        // 只清掉「已发送且本地值仍等于发送值」的脏字段；在途期间又改过的字段保留并随后续传。
        let nextDirty: SidebarLayoutPatch | null = dirtyRef.current ? { ...dirtyRef.current } : null
        const removeDirtyField = (field: keyof SidebarLayoutSnapshot): void => {
          if (!nextDirty) return
          delete nextDirty[field]
          if (!hasSidebarLayoutPatch(nextDirty)) nextDirty = null
        }
        if (patch.width !== undefined) {
          if (widthRef.current === patch.width) removeDirtyField('width')
          else nextDirty = mergeSidebarLayoutPatch(nextDirty, { width: widthRef.current })
        } else if (widthRef.current !== sentLocal.width) {
          nextDirty = mergeSidebarLayoutPatch(nextDirty, { width: widthRef.current })
        }
        if (patch.collapsed !== undefined) {
          if (collapsedRef.current === patch.collapsed) removeDirtyField('collapsed')
          else nextDirty = mergeSidebarLayoutPatch(nextDirty, { collapsed: collapsedRef.current })
        } else if (collapsedRef.current !== sentLocal.collapsed) {
          nextDirty = mergeSidebarLayoutPatch(nextDirty, { collapsed: collapsedRef.current })
        }
        dirtyRef.current = nextDirty

        // 服务端响应带回另一台设备对「本次未提交字段」的合并结果：本地没改过该字段就跟随，
        // 本地有未上传改动时以本地为准，后续 PATCH 会覆盖自己那一边。
        if (serverRaw && aliveRef.current) {
          const localNow: SidebarLayoutSnapshot = {
            width: widthRef.current,
            collapsed: collapsedRef.current,
          }
          const widthBusy = nextDirty?.width !== undefined
          const collapsedBusy = nextDirty?.collapsed !== undefined
          const adoptWidth =
            patch.width === undefined &&
            !widthBusy &&
            localNow.width === sentLocal.width &&
            serverRaw.width !== localNow.width
          const adoptCollapsed =
            patch.collapsed === undefined &&
            !collapsedBusy &&
            localNow.collapsed === sentLocal.collapsed &&
            serverRaw.collapsed !== localNow.collapsed
          if (adoptWidth || adoptCollapsed) {
            applyRemoteState(
              applySidebarLayoutPatch(localNow, {
                ...(adoptWidth ? { width: serverRaw.width } : {}),
                ...(adoptCollapsed ? { collapsed: serverRaw.collapsed } : {}),
              }),
            )
          }
        }
      })
      .catch(() => {
        handleUploadFailure(generation)
      })
      .finally(() => {
        // 只有「当前在途请求」自己收尾才清标记；切号/重置后旧请求晚到不能干扰新账号上传。
        if (inFlightGenerationRef.current !== generation) return
        inFlightGenerationRef.current = null
        uploadInFlightRef.current = false
        if (!userIdRef.current) return
        if (dirtyRef.current && retryTimerRef.current === null) drainUpload()
      })
  }

  const adoptExternalLayout = React.useCallback(
    (patch: { width?: number; collapsed?: boolean }): void => {
      const current = localSnapshotRef.current
      const next: SidebarLayoutSnapshot = {
        width: patch.width ?? current.width,
        collapsed: patch.collapsed ?? current.collapsed,
      }
      widthRef.current = next.width
      collapsedRef.current = next.collapsed
      localSnapshotRef.current = next
      prevSnapshotRef.current = next
      pendingEditRef.current = false
      if (!userIdRef.current) return
      const patchFields: SidebarLayoutPatch = {}
      if (patch.width !== undefined) patchFields.width = patch.width
      if (patch.collapsed !== undefined) patchFields.collapsed = patch.collapsed
      if (!hasSidebarLayoutPatch(patchFields)) return
      if (!readyRef.current) {
        // 初次拉取仍在途：外部布局比在途旧响应更新，等响应回来后按本地优先把变化字段传上去。
        localChangedBeforeSyncRef.current = true
        dirtyRef.current = mergeSidebarLayoutPatch(dirtyRef.current, patchFields)
        return
      }
      if (uploadInFlightRef.current) {
        // 旧请求可能晚到覆盖服务端：作废它的响应，并把外部新值排进下一轮上传。
        uploadGenerationRef.current += 1
        clearRetryTimer()
        dirtyRef.current = mergeSidebarLayoutPatch(dirtyRef.current, patchFields)
        return
      }
      // 另一标签刚写入 localStorage 的值：当作已同步基线，不再重复上传。
      const base = syncedRef.current ?? next
      syncedRef.current = applySidebarLayoutPatch(base, patchFields)
      const nextDirty = dirtyRef.current ? { ...dirtyRef.current } : null
      if (nextDirty) {
        if (patch.width !== undefined && nextDirty.width === patch.width) delete nextDirty.width
        if (patch.collapsed !== undefined && nextDirty.collapsed === patch.collapsed) {
          delete nextDirty.collapsed
        }
        dirtyRef.current = hasSidebarLayoutPatch(nextDirty) ? nextDirty : null
      }
    },
    [clearRetryTimer],
  )

  const markLocalEdited = React.useCallback((): void => {
    localChangedBeforeSyncRef.current = true
    pendingEditRef.current = true
  }, [])

  const flushLocalLayout = React.useCallback(
    (layout?: SidebarLayoutSnapshot): void => {
      const next: SidebarLayoutSnapshot = layout ?? {
        width: widthRef.current,
        collapsed: collapsedRef.current,
      }
      widthRef.current = next.width
      collapsedRef.current = next.collapsed
      localSnapshotRef.current = next
      prevSnapshotRef.current = next
      localChangedBeforeSyncRef.current = true
      const base = syncedRef.current
      const changed = base
        ? diffSidebarLayout(base, next)
        : ({ width: next.width, collapsed: next.collapsed } satisfies SidebarLayoutPatch)
      if (!hasSidebarLayoutPatch(changed)) return
      dirtyRef.current = mergeSidebarLayoutPatch(dirtyRef.current, changed)
      // 卸载补发不要求 readyRef 为真：组件卸载时各 effect 清理顺序不保证，
      // 只要已登录，有服务端基线就按字段 PATCH、没有基线就完整上行。
      if (!userIdRef.current) return
      if (uploadInFlightRef.current) return
      drainUpload()
    },
    // drainUpload 只读写 ref 与模块级 API，首渲染闭包即可安全复用。
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  // 登录后首次拉取/换号重置：远端有值且本地未编辑 → 应用远端；远端为空 → 种云本机布局。
  React.useEffect(() => {
    if (!userId) {
      pullSeqRef.current += 1
      uploadGenerationRef.current += 1
      uploadInFlightRef.current = false
      inFlightGenerationRef.current = null
      readyRef.current = false
      syncedRef.current = null
      dirtyRef.current = null
      pendingEditRef.current = false
      localChangedBeforeSyncRef.current = false
      initialFetchFailedRef.current = false
      clearDebounceTimer()
      clearRetryTimer()
      retryAttemptRef.current = 0
      return
    }
    let cancelled = false
    let fetchedOk = false
    let shouldSeedRemote = false
    let normalizedRemote = false
    let localEditedDuringFetch = false

    uploadGenerationRef.current += 1
    uploadInFlightRef.current = false
    inFlightGenerationRef.current = null
    pullSeqRef.current += 1
    clearDebounceTimer()
    clearRetryTimer()
    retryAttemptRef.current = 0
    readyRef.current = false
    syncedRef.current = null
    dirtyRef.current = null
    pendingEditRef.current = false
    localChangedBeforeSyncRef.current = false
    initialFetchFailedRef.current = false
    const boot = { width: widthRef.current, collapsed: collapsedRef.current }
    prevSnapshotRef.current = boot
    localSnapshotRef.current = boot

    void getSidebarLayoutPreference()
      .then((res) => {
        if (cancelled) return
        if (!res?.success) {
          initialFetchFailedRef.current = true
          return
        }
        fetchedOk = true
        initialFetchFailedRef.current = false
        const rawLayout = extractLayout(res)
        const remote = parseSidebarLayoutPreference(rawLayout, minWidth, maxWidth)
        if (remote) {
          if (localChangedBeforeSyncRef.current) {
            localEditedDuringFetch = true
            // 远端基线保留用于字段级合并；本地改过的字段在 finally 里按 PATCH 上行。
            syncedRef.current = remote
            return
          }
          applyRemoteState(remote)
          if (sidebarLayoutPreferenceNeedsNormalization(rawLayout, remote)) {
            const rawWidth = (rawLayout as { width?: unknown }).width
            syncedRef.current = {
              width: typeof rawWidth === 'number' ? rawWidth : remote.width,
              collapsed: remote.collapsed,
            }
            dirtyRef.current = mergeSidebarLayoutPatch(dirtyRef.current, {
              width: remote.width,
            })
            normalizedRemote = true
          } else {
            syncedRef.current = remote
          }
        } else {
          shouldSeedRemote = true
        }
      })
      .catch(() => {
        if (!cancelled) initialFetchFailedRef.current = true
      })
      .finally(() => {
        if (cancelled) return
        readyRef.current = true
        const current: SidebarLayoutSnapshot = {
          width: widthRef.current,
          collapsed: collapsedRef.current,
        }
        if (normalizedRemote) {
          drainUpload()
          return
        }
        if (localChangedBeforeSyncRef.current || localEditedDuringFetch) {
          if (fetchedOk && syncedRef.current) {
            // 远端有基线：只传本地真正改过的字段（effect/外部采纳已写入 dirtyRef）。
            if (dirtyRef.current) drainUpload()
            return
          }
          // 首拉失败或远端为空而本地已编辑：用完整本机布局建立/修复服务端记录。
          dirtyRef.current = mergeSidebarLayoutPatch(dirtyRef.current, current)
          drainUpload()
          return
        }
        if (shouldSeedRemote) {
          dirtyRef.current = mergeSidebarLayoutPatch(dirtyRef.current, current)
          drainUpload()
          return
        }
        if (!fetchedOk) {
          // 初次拉取失败且本机没改过：先按本机值占住基线阻止误上传，
          // 等页面重新可见/联网时拉取确认云端从未设置再补种。
          syncedRef.current = current
          dirtyRef.current = null
        }
      })
    return () => {
      cancelled = true
      readyRef.current = false
    }
  }, [userId, minWidth, maxWidth, clearDebounceTimer, clearRetryTimer])

  // 本机宽度/折叠态变化：只把真正变化的字段标脏（字段级 PATCH 的数据来源）。
  React.useEffect(() => {
    const next: SidebarLayoutSnapshot = { width, collapsed }
    const prev = prevSnapshotRef.current
    localSnapshotRef.current = next
    prevSnapshotRef.current = next
    if (!userId) {
      pendingEditRef.current = false
      dirtyRef.current = null
      return
    }
    const changed = diffSidebarLayout(prev, next)
    const isLocalEdit = pendingEditRef.current || readyRef.current
    pendingEditRef.current = false
    if (!isLocalEdit || !hasSidebarLayoutPatch(changed)) return
    localChangedBeforeSyncRef.current = true
    dirtyRef.current = mergeSidebarLayoutPatch(dirtyRef.current, changed)
    if (!readyRef.current) return
    if (uploadInFlightRef.current) return
    scheduleDebouncedUpload()
    // scheduleDebouncedUpload/drainUpload 只操作 ref 与稳定 API，不随普通渲染改变语义。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, width, collapsed])

  // 卸载清理：防抖等待中的改动立即补发；visible 拉取响应作废；不退订已经发出的请求。
  React.useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
      clearDebounceTimer()
      clearRetryTimer()
      pullSeqRef.current += 1
      if (userIdRef.current && dirtyRef.current && !uploadInFlightRef.current) {
        drainUpload()
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅卸载时执行，始终读最新 ref
  }, [])

  // 跨设备实时性：页面重新可见时拉取一次；本机有未同步字段时先上传，本地优先。
  React.useEffect(() => {
    if (!userId || typeof document === 'undefined') return
    const retryPendingOrPull = (allowPull: boolean): void => {
      if (!readyRef.current || uploadInFlightRef.current) return
      const current: SidebarLayoutSnapshot = {
        width: widthRef.current,
        collapsed: collapsedRef.current,
      }
      const baseline = syncedRef.current
      const hasPending =
        dirtyRef.current !== null ||
        !baseline ||
        sidebarLayoutKey(current) !== sidebarLayoutKey(baseline)
      if (hasPending) {
        if (baseline) {
          const diff = diffSidebarLayout(baseline, current)
          if (hasSidebarLayoutPatch(diff)) {
            dirtyRef.current = mergeSidebarLayoutPatch(dirtyRef.current, diff)
          }
        } else if (!dirtyRef.current) {
          dirtyRef.current = { width: current.width, collapsed: current.collapsed }
        }
        drainUpload()
        return
      }
      if (!allowPull || !baseline) return
      const pullSeq = ++pullSeqRef.current
      const baselineKey = sidebarLayoutKey(current)
      void getSidebarLayoutPreference()
        .then((res) => {
          if (pullSeq !== pullSeqRef.current) return
          if (!res?.success) return
          const failedInitialFetch = initialFetchFailedRef.current
          initialFetchFailedRef.current = false
          const rawLayout = extractLayout(res)
          const remote = parseSidebarLayoutPreference(rawLayout, minWidth, maxWidth)
          const now: SidebarLayoutSnapshot = {
            width: widthRef.current,
            collapsed: collapsedRef.current,
          }
          const nowKey = sidebarLayoutKey(now)
          // 拉取期间本地布局被改过、又上传成功、或接受了其他更新 ⇒ 这份响应已经过期。
          if (
            nowKey !== baselineKey ||
            !syncedRef.current ||
            sidebarLayoutKey(syncedRef.current) !== baselineKey
          ) {
            return
          }
          if (!remote) {
            if (!failedInitialFetch) return
            syncedRef.current = null
            dirtyRef.current = { width: now.width, collapsed: now.collapsed }
            drainUpload()
            return
          }
          if (sidebarLayoutPreferenceNeedsNormalization(rawLayout, remote)) {
            applyRemoteState(remote)
            const rawWidth = (rawLayout as { width?: unknown }).width
            syncedRef.current = {
              width: typeof rawWidth === 'number' ? rawWidth : remote.width,
              collapsed: remote.collapsed,
            }
            dirtyRef.current = mergeSidebarLayoutPatch(dirtyRef.current, {
              width: remote.width,
            })
            drainUpload()
            return
          }
          const key = sidebarLayoutKey(remote)
          if (key === sidebarLayoutKey(syncedRef.current)) return
          applyRemoteState(remote)
          syncedRef.current = remote
        })
        .catch(() => {})
    }
    const onVisible = (): void => {
      if (document.visibilityState !== 'visible') return
      retryPendingOrPull(true)
    }
    const onOnline = (): void => {
      retryPendingOrPull(document.visibilityState === 'visible')
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
    }
  }, [userId, minWidth, maxWidth])

  return { adoptExternalLayout, markLocalEdited, flushLocalLayout }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌​​‌​‍‍​‌​‌​‍⁠
