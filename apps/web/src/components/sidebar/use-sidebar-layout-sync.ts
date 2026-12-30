// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { getSidebarLayoutPreference, updateSidebarLayoutPreference } from '@ihui/api-client'
import {
  parseSidebarLayoutPreference,
  sidebarLayoutKey,
  sidebarLayoutPreferenceNeedsNormalization,
  type SidebarLayoutSnapshot,
} from './sidebar-layout-sync'

/**
 * 侧栏布局偏好跨设备同步(2026-12-30 立)。
 *
 * - localStorage/cookie 仍是首帧即时来源；登录后从服务端读一次，有远端值即覆盖本机。
 * - 远端从未设置过时，把本机当前布局种到账号，避免首次设置要等下一次改动才上云。
 * - 本机后续变更 500ms 防抖后整体覆盖上传；未登录不请求、不上行。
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
  const syncedKeyRef = React.useRef<string | null>(null)
  // 2026-12-30 补:拉取远端在飞期间用户已经亲手改了本机布局 → 本地优先,
  // 不让迟到的旧远端值覆盖刚做的调节,并把本地新值上传。
  const localChangedBeforeSyncRef = React.useRef(false)
  const lastSeenKeyRef = React.useRef(sidebarLayoutKey({ width, collapsed }))
  // 上传队列（2026-12-30 修竞态）：同一时刻只允许一个 PUT 在途（含初次种云），期间到来的
  // 新快照排队，上一个完成后再按顺序发最新值 —— 否则两个 PUT 并行时先发的可能后到，旧宽度覆盖新宽度。
  const pendingUploadRef = React.useRef<{ snapshot: SidebarLayoutSnapshot; key: string } | null>(
    null,
  )
  // 最近一次尚未确认落云的本地改动：防抖等待的 500ms 内组件被卸载（如切到轻壳路由/关页）时，
  // 旧实现清掉计时器就把这次改动丢了，云端仍是旧值、下次挂载会被旧值覆盖。卸载时用它补发。
  const dirtyRef = React.useRef<{ snapshot: SidebarLayoutSnapshot; key: string } | null>(null)
  const uploadInFlightRef = React.useRef(false)
  const uploadInFlightKeyRef = React.useRef<string | null>(null)
  // 上传失败后的自动退避重试：旧实现只在用户再次编辑 / 标签重新可见 / 网络恢复时才重试，
  // 页面一直可见且接口 500 或超时时云端会长期落后。这里在页面存活期间按指数退避自动补传。
  const retryTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const retryAttemptRef = React.useRef(0)
  // 初次拉取是否失败过：失败时会把当前本机基线误标成「已同步」，后续可见性拉取若确认云端
  // 从未设置过布局，必须把这份本机布局补种上云，否则它永远没有机会上行。
  const initialFetchFailedRef = React.useRef(false)
  // 可见性/联网触发的远端拉取序号：只认最后一次请求，且响应回来时本机基线必须仍与发起时一致。
  const pullSeqRef = React.useRef(0)
  // 上传代际：采纳外部布局/切换账号后旧请求即使晚到，也不得把已同步基线改回旧值（否则会再补传一次甚至回写旧宽度）。
  const uploadGenerationRef = React.useRef(0)
  // 跨标签 storage 同步来的布局是另一标签已经落盘的值，标记为已同步可避免本标签再发一次幂等 PUT；
  // 用 ref 合并同一 tick 内连续到达的宽度/折叠两条 storage 事件，避免只记到最后一条导致基线错位。
  const localSnapshotRef = React.useRef<SidebarLayoutSnapshot>({ width, collapsed })
  localSnapshotRef.current = { width, collapsed }
  const clearRetryTimer = React.useCallback((): void => {
    if (retryTimerRef.current !== null) {
      clearTimeout(retryTimerRef.current)
      retryTimerRef.current = null
    }
  }, [])
  // 仅按最新本机值重传，不重放已经过期的失败快照；退避 2s → 4s → 8s → 16s → 上限 30s。
  function scheduleUploadRetry(): void {
    if (!aliveRef.current || !userIdRef.current || retryTimerRef.current !== null) return
    const attempt = (retryAttemptRef.current += 1)
    const delay = Math.min(30000, 2000 * 2 ** Math.min(attempt - 1, 4))
    retryTimerRef.current = setTimeout(() => {
      retryTimerRef.current = null
      if (!aliveRef.current || !userIdRef.current) return
      if (uploadInFlightRef.current) {
        scheduleUploadRetry()
        return
      }
      if (pendingUploadRef.current) {
        pumpUploadQueue()
        return
      }
      const latest = { width: widthRef.current, collapsed: collapsedRef.current }
      const latestKey = sidebarLayoutKey(latest)
      if (latestKey === syncedKeyRef.current) {
        retryAttemptRef.current = 0
        return
      }
      pendingUploadRef.current = { snapshot: latest, key: latestKey }
      pumpUploadQueue()
    }, delay)
  }
  const adoptExternalLayout = React.useCallback(
    (patch: { width?: number; collapsed?: boolean }) => {
      const next = {
        width: patch.width ?? localSnapshotRef.current.width,
        collapsed: patch.collapsed ?? localSnapshotRef.current.collapsed,
      }
      localSnapshotRef.current = next
      const key = sidebarLayoutKey(next)
      lastSeenKeyRef.current = key
      dirtyRef.current = null
      uploadGenerationRef.current += 1
      clearRetryTimer()
      retryAttemptRef.current = 0
      // 跨标签采纳的是另一标签刚写进 localStorage 的最新值；但若本标签还有一个旧 PUT 在途，
      // 那个旧请求仍可能晚到并覆盖服务端。等它结束后必须补传一次外部新值，不能直接当已同步。
      // 补传未成功前基线保持 null，否则补传失败时自动重试会把“本地=同值”误判成已同步而放弃。
      if (uploadInFlightRef.current && userIdRef.current) {
        syncedKeyRef.current = null
        pendingUploadRef.current = { snapshot: next, key }
      } else {
        syncedKeyRef.current = key
        pendingUploadRef.current = null
      }
      // 初次拉取还在途时收到另一标签的存储同步：这份值比在途的旧云端响应更新，
      // 必须当成本地最新基线，别让随后返回的旧远端把它盖回去。
      if (!readyRef.current) localChangedBeforeSyncRef.current = true
    },
    [clearRetryTimer],
  )
  // 显式标记「拉取在飞期间用户亲手改了布局」：挂载时 width/collapsed 从 localStorage/cookie 的
  // 恢复不是用户编辑，不能因为 restore 改了两者就丢弃远端更新；只有真实拖拽/按键/折叠才标记本地优先。
  const markLocalEdited = React.useCallback(() => {
    localChangedBeforeSyncRef.current = true
  }, [])
  function pumpUploadQueue(): void {
    if (uploadInFlightRef.current || !userIdRef.current) return
    const target = pendingUploadRef.current
    if (!target) return
    clearRetryTimer()
    pendingUploadRef.current = null
    uploadInFlightRef.current = true
    uploadInFlightKeyRef.current = target.key
    const generation = uploadGenerationRef.current
    const handleFailure = () => {
      if (generation !== uploadGenerationRef.current) return
      // 失败时若已有更新的快照排队，finally 会立刻发新值；否则按退避计划自动重试。
      if (!pendingUploadRef.current) scheduleUploadRetry()
    }
    void updateSidebarLayoutPreference(target.snapshot)
      .then((res) => {
        if (generation !== uploadGenerationRef.current) return
        if (!res?.success) {
          handleFailure()
          return
        }
        retryAttemptRef.current = 0
        clearRetryTimer()
        syncedKeyRef.current = target.key
        if (dirtyRef.current?.key === target.key) dirtyRef.current = null
        // 上传在途期间用户又改回/改成另一个布局：change effect 可能因它暂时等于旧基线而没排队，
        // 这里按最新本机值补排一次，避免旧上传晚到把云端和本机拉开到下次可见/改布局才纠正。
        const latest = { width: widthRef.current, collapsed: collapsedRef.current }
        const latestKey = sidebarLayoutKey(latest)
        // 若已有待传队列或防抖计时（dirtyRef 非空），交给既有队列即可；只有“改回旧基线、effect 已清空 dirty”
        // 这种情况才需在此补排，避免重复 PUT。
        if (latestKey !== target.key && !dirtyRef.current && !pendingUploadRef.current) {
          dirtyRef.current = { snapshot: latest, key: latestKey }
          pendingUploadRef.current = { snapshot: latest, key: latestKey }
        }
      })
      .catch(() => {
        handleFailure()
      })
      .finally(() => {
        uploadInFlightRef.current = false
        uploadInFlightKeyRef.current = null
        if (pendingUploadRef.current) pumpUploadQueue()
      })
  }

  React.useEffect(() => {
    if (!userId) {
      // 退出登录：作废上一账号仍在途的拉取/上传结果，否则迟到的响应会把旧账号的布局
      // 写回当前未登录的本机存储；同时清掉待传队列，避免残留到下一个账号。
      pullSeqRef.current += 1
      uploadGenerationRef.current += 1
      readyRef.current = false
      pendingUploadRef.current = null
      dirtyRef.current = null
      clearRetryTimer()
      retryAttemptRef.current = 0
      localChangedBeforeSyncRef.current = false
      initialFetchFailedRef.current = false
      return
    }
    let cancelled = false
    let appliedKey: string | null = null
    let normalizedRemote: SidebarLayoutSnapshot | null = null
    let shouldSeedRemote = false
    let fetchedOk = false
    // 换号/重新登录:上一位用户的同步基线不能沿用到新账号,在途旧请求的结果也作废。
    uploadGenerationRef.current += 1
    pullSeqRef.current += 1
    clearRetryTimer()
    retryAttemptRef.current = 0
    syncedKeyRef.current = null
    pendingUploadRef.current = null
    dirtyRef.current = null
    localChangedBeforeSyncRef.current = false
    initialFetchFailedRef.current = false
    void getSidebarLayoutPreference()
      .then((res) => {
        if (cancelled) return
        if (!res?.success) {
          // 服务端返回失败与网络抛错同属「没拿到初始布局」：同样要允许后续可见性拉取
          // 确认云端为空时补种本机布局。
          initialFetchFailedRef.current = true
          return
        }
        fetchedOk = true
        initialFetchFailedRef.current = false
        const remote = parseSidebarLayoutPreference(res.data?.layout, minWidth, maxWidth)
        if (remote) {
          if (localChangedBeforeSyncRef.current) {
            // 登录/挂载拉取期间用户已改布局:跳过远端覆盖,按本地新值种上云
            shouldSeedRemote = true
            return
          }
          appliedKey = sidebarLayoutKey(remote)
          lastSeenKeyRef.current = appliedKey
          if (sidebarLayoutPreferenceNeedsNormalization(res.data?.layout, remote)) {
            normalizedRemote = remote
          }
          // 先把镜像 ref 追上即将应用的远端值：归一化回写可能紧随其后完成，
          // 不能让上传成功回调把尚未重渲染的旧本机值误判成“用户刚改的新布局”再补传一次。
          widthRef.current = remote.width
          collapsedRef.current = remote.collapsed
          localSnapshotRef.current = remote
          onApplyRemoteRef.current(remote)
        } else {
          shouldSeedRemote = true
        }
      })
      .catch(() => {
        // 网络失败保持本机偏好，下次挂载/换号重试；记下失败，供后续可见性拉取确认云端为空时补种。
        if (!cancelled) initialFetchFailedRef.current = true
      })
      .finally(() => {
        if (cancelled) return
        readyRef.current = true
        const current = { width: widthRef.current, collapsed: collapsedRef.current }
        if (appliedKey) {
          if (normalizedRemote) {
            // 云端存了越界/小数宽度：前端归一后回写一次，避免云端长期保留非法档位，
            // 每台设备都要重复夹紧；回写前不把基线标成已同步，失败时交给自动重试。
            syncedKeyRef.current = null
            pendingUploadRef.current = { snapshot: normalizedRemote, key: appliedKey }
            pumpUploadQueue()
          } else {
            syncedKeyRef.current = appliedKey
          }
          return
        }
        const key = sidebarLayoutKey(current)
        if (shouldSeedRemote) {
          // 种云成功前不能把 syncedKey 提前记成已同步：上传失败时它必须保持“未同步”，
          // 页面重新可见 / 网络恢复才能识别出本地有未落云的改动并自动补传。
          pendingUploadRef.current = { snapshot: current, key }
          pumpUploadQueue()
          return
        }
        if (!fetchedOk && localChangedBeforeSyncRef.current) {
          // 初次拉取失败但期间用户已改布局：不能把当前值记成已同步（旧逻辑会吞掉这次本地改动，
          // 之后也不补传）。保持未同步基线并立即尝试上行，失败则由 online/可见恢复自动补传。
          syncedKeyRef.current = null
          pendingUploadRef.current = { snapshot: current, key }
          pumpUploadQueue()
          return
        }
        syncedKeyRef.current = key
      })
    return () => {
      cancelled = true
      readyRef.current = false
    }
  }, [userId, minWidth, maxWidth])

  React.useEffect(() => {
    const snapshot = { width, collapsed }
    const key = sidebarLayoutKey(snapshot)
    if (key !== lastSeenKeyRef.current) {
      lastSeenKeyRef.current = key
    }
    if (!userId) {
      dirtyRef.current = null
      return
    }
    if (!readyRef.current) {
      // 初次拉取还没回来时用户已经亲手改了布局：先记下最新快照，卸载时同样不能丢。
      if (localChangedBeforeSyncRef.current) dirtyRef.current = { snapshot, key }
      return
    }
    if (syncedKeyRef.current === key) {
      dirtyRef.current = null
      return
    }
    dirtyRef.current = { snapshot, key }
    const timer = setTimeout(() => {
      if (
        syncedKeyRef.current === key ||
        uploadInFlightKeyRef.current === key ||
        pendingUploadRef.current?.key === key ||
        retryTimerRef.current !== null
      ) {
        return
      }
      pendingUploadRef.current = { snapshot, key }
      pumpUploadQueue()
    }, 500)
    return () => clearTimeout(timer)
  }, [userId, width, collapsed])

  // 防抖等待期间卸载（轻壳路由、关闭组件等）不丢最后一次本地改动：复用上传队列串行泵，
  // 若已有旧 PUT 在途，会等它结束后再发最新快照，避免并发乱序用旧值覆盖新值。
  React.useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
      clearRetryTimer()
      // 侧栏卸载后不再接受在途的可见性拉取：响应回来若继续 onApplyRemote，会把旧远端值写进
      // localStorage/cookie，甚至覆盖新挂载侧栏里用户刚做的布局。
      pullSeqRef.current += 1
      const dirty = dirtyRef.current
      if (!dirty) return
      dirtyRef.current = null
      pendingUploadRef.current = dirty
      if (!uploadInFlightRef.current) pumpUploadQueue()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅卸载时执行，始终读最新 ref
  }, [])

  // 跨设备实时性（2026-12-30 补）：旧实现只在挂载/换号时拉一次远端，另一台设备改了宽度后
  // 本机不刷新永远看不到。页面重新可见时再拉一次；本机有尚未同步成功的本地改动时不覆盖（本地优先）。
  // 2026-12-30 再补：上次上传失败/断网留下的未同步改动，在页面重新可见或网络恢复（online）时
  // 自动补传；旧实现失败后只在“下一次用户再改布局”时才重试，用户不改就一直两头不同步。
  React.useEffect(() => {
    if (!userId || typeof document === 'undefined') return
    const retryPendingOrPull = (allowPull: boolean) => {
      if (!readyRef.current) return
      if (uploadInFlightRef.current || pendingUploadRef.current) return
      const current = { width: widthRef.current, collapsed: collapsedRef.current }
      const localKey = sidebarLayoutKey(current)
      // 有本地改动还没落服务端（上次上传失败或 syncedKey 落后）⇒ 先补传，不回拉覆盖本地
      if (localKey !== syncedKeyRef.current) {
        pendingUploadRef.current = { snapshot: current, key: localKey }
        pumpUploadQueue()
        return
      }
      if (!allowPull) return
      const pullSeq = ++pullSeqRef.current
      const baselineKey = localKey
      void getSidebarLayoutPreference()
        .then((res) => {
          if (pullSeq !== pullSeqRef.current) return
          if (!res?.success) return
          const failedInitialFetch = initialFetchFailedRef.current
          initialFetchFailedRef.current = false
          const remote = parseSidebarLayoutPreference(res.data?.layout, minWidth, maxWidth)
          const now = { width: widthRef.current, collapsed: collapsedRef.current }
          const nowKey = sidebarLayoutKey(now)
          // 拉取期间本地布局被改过、已经上传成功，或接受了其他更新 ⇒ 这份响应已过期，丢弃。
          if (nowKey !== baselineKey || syncedKeyRef.current !== baselineKey) return
          if (!remote) {
            // 云端明确答复「从未设置」：仅当初次拉取失败过才需要补种（正常首拉为空时早已
            // 走过种云流程）。先把基线置空：种云若失败，online/可见恢复才会认得出未同步并重传。
            if (!failedInitialFetch) return
            syncedKeyRef.current = null
            pendingUploadRef.current = { snapshot: now, key: nowKey }
            pumpUploadQueue()
            return
          }
          const key = sidebarLayoutKey(remote)
          if (key === syncedKeyRef.current) return
          lastSeenKeyRef.current = key
          widthRef.current = remote.width
          collapsedRef.current = remote.collapsed
          localSnapshotRef.current = remote
          onApplyRemoteRef.current(remote)
          if (sidebarLayoutPreferenceNeedsNormalization(res.data?.layout, remote)) {
            syncedKeyRef.current = null
            pendingUploadRef.current = { snapshot: remote, key }
            pumpUploadQueue()
          } else {
            syncedKeyRef.current = key
          }
        })
        .catch(() => {})
    }
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      retryPendingOrPull(true)
    }
    const onOnline = () => {
      retryPendingOrPull(document.visibilityState === 'visible')
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
    }
  }, [userId, minWidth, maxWidth])

  return { adoptExternalLayout, markLocalEdited }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
