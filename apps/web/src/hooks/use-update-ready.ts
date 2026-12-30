// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import {
  bringMainWindowToFront,
  isTauri,
  updateV2Check,
  updateV2DeferAutoRestart,
  updateV2Ready,
  updateV2Restart,
  updateV2Rollback,
  updateV2Stage,
  updateV2TakeRollbackNotice,
  type UpdateV2Event,
  type UpdateV2RollbackNotice,
  type UpdateV2Status,
} from '@/lib/tauri-bridge'

const CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000
// 下载阶段偶发断流（error decoding response body）时不能让用户等下一个 4 小时周期或手动重试：
// 失败后自动退避重试，直到下载校验就绪。与后端 stage 锁配合，重复调用不会并发写盘。
const STAGE_RETRY_BASE_MS = 15 * 1000
const STAGE_RETRY_MAX_MS = 5 * 60 * 1000
// 就绪后无需用户点“立即重启”：留出短暂提示时间，自动保存草稿并交棒 Launcher 切版本。
// 用户若在胶囊上点“一会再说”，则取消这一轮自动重启（可再点侧栏重启胶囊手动交棒）。
const AUTO_RESTART_DELAY_MS = 5 * 1000

const EMPTY: UpdateV2Status = {
  supported: false,
  current: '',
  kind: 'none',
  available: null,
  ready: false,
  mandatory: false,
  requiresBootstrap: false,
  notes: null,
  reason: 'not-tauri',
}

/**
 * 常驻更新胶囊的唯一状态源。
 *
 * 关键取舍：
 * - 检查/暂存都在后台自动进行；下载阶段只把后端已 emit 的百分比接到一条细进度条上，
 *   不弹窗、不抢焦点；只有 ready 才出“立即重启”胶囊。
 * - 每次挂载先读本地 ready（WebView 重载不丢），再联网校准。
 * - 可用更新自动 stage；就绪后默认自动保存草稿并交棒 Launcher 重启，无需用户点击。
 * - ready 后把主窗口带到前台提示；每个版本只唤起一次；自动重启前给用户点“一会再说”的机会。
 * - 重启前广播 desktop-before-close 给工作区保存草稿，再交棒给 Launcher。
 */
export function useUpdateReady() {
  const [status, setStatus] = React.useState<UpdateV2Status>(EMPTY)
  const [restarting, setRestarting] = React.useState(false)
  const [rollbackNotice, setRollbackNotice] = React.useState<UpdateV2RollbackNotice | null>(null)
  // 下载进度（0-100）：仅在后台下载阶段由 update-v2 download 事件驱动。
  // 下载完成后（verify/stage/ready）置回 null —— 进度条只在“正在下载”时出现，
  // 一旦就绪就只剩“立即重启”胶囊，绝不两块 UI 同时挂。
  const [downloadPercent, setDownloadPercent] = React.useState<number | null>(null)
  // 包体/已下载/速率：与 percent 同一批 download 事件到达，供桌面卡显示
  // “4.2 / 96.1 MB · 1.1 MB/秒 · 剩余约 00:18”。三者清空时机与 percent 一致。
  const [downloadBytes, setDownloadBytes] = React.useState(0)
  const [downloadTotalBytes, setDownloadTotalBytes] = React.useState(0)
  const [downloadBytesPerSecond, setDownloadBytesPerSecond] = React.useState(0)
  const mounted = React.useRef(true)
  const lastReadyProbe = React.useRef(0)
  const presentedVersion = React.useRef<string | null>(null)
  const autoRestartAttempted = React.useRef<string | null>(null)
  const autoRestartDeferred = React.useRef<string | null>(null)
  const readyKey =
    status.supported && status.ready && status.available
      ? `${status.kind}:${status.available}`
      : null

  const presentReadyWindow = React.useCallback((local: UpdateV2Status) => {
    if (!local.ready || !local.available) return
    if (presentedVersion.current === local.available) return
    presentedVersion.current = local.available
    void bringMainWindowToFront()
  }, [])

  const refreshLocal = React.useCallback(async () => {
    try {
      const local = await updateV2Ready()
      if (mounted.current) setStatus(local)
      if (local.ready && local.available) presentReadyWindow(local)
      return local
    } catch (err) {
      console.warn('[update-v2] ready probe failed:', err)
      return null
    }
  }, [presentReadyWindow])

  const checkAndStage = React.useCallback(async (): Promise<boolean> => {
    const local = await refreshLocal()
    if (local?.ready) {
      // 本地 ready 也要低频联网复核：服务端可能已撤版/给出更强回退目标。
      // 30 分钟内只读本地，避免每次窗口聚焦都打 feed。
      const now = Date.now()
      if (now - lastReadyProbe.current < 30 * 60 * 1000) return true
      lastReadyProbe.current = now
    } else {
      lastReadyProbe.current = 0
    }
    try {
      const checked = await updateV2Check()
      if (!mounted.current) return true
      setStatus(checked)
      if (!checked.supported || checked.ready || !checked.available) return true
      if (checked.requiresBootstrap) return true
      // 新版本或服务端建议回退：后台暂存，不弹任何进度。
      if (checked.kind === 'update' || checked.kind === 'rollback') {
        await updateV2Stage()
        // stage 完成即写 state.pending/update-ready.json；补一次本地探针，
        // 防止 ready 事件在监听器挂载前就发完（首启自动暂存正是这条路径）。
        await refreshLocal()
      }
      return true
    } catch (err) {
      console.warn('[update-v2] check failed:', err)
      return false
    }
  }, [refreshLocal])

  React.useEffect(() => {
    if (!isTauri()) return
    mounted.current = true
    let disposed = false
    let unlisten: (() => void) | undefined
    let retryTimer: number | null = null
    let retryAttempt = 0
    let inFlight = false

    const runCheck = async () => {
      if (disposed || inFlight) return
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer)
        retryTimer = null
      }
      inFlight = true
      try {
        const settled = await checkAndStage()
        if (disposed) return
        if (settled) {
          retryAttempt = 0
          return
        }
        const delay = Math.min(
          STAGE_RETRY_BASE_MS * 2 ** Math.min(retryAttempt, 5),
          STAGE_RETRY_MAX_MS,
        )
        retryAttempt += 1
        retryTimer = window.setTimeout(() => {
          retryTimer = null
          void runCheck()
        }, delay)
      } finally {
        inFlight = false
      }
    }

    const boot = async () => {
      try {
        const notice = await updateV2TakeRollbackNotice()
        if (notice && !disposed) setRollbackNotice(notice)
      } catch (err) {
        console.warn('[update-v2] rollback notice failed:', err)
      }
      // 先挂事件监听，再触发首启检查/自动暂存：下载百分比与 ready 都发生在
      // updateV2Stage() 内，若监听器晚于它挂载，首启这一轮 UI 永远收不到。
      const { listen } = await import('@tauri-apps/api/event')
      if (disposed) return
      unlisten = await listen<UpdateV2Event>('update-v2', (event) => {
        const payload = event.payload
        if (payload.phase === 'ready') {
          if (mounted.current) {
            setDownloadPercent(null)
            setDownloadBytes(0)
            setDownloadTotalBytes(0)
            setDownloadBytesPerSecond(0)
          }
          void refreshLocal()
          return
        }
        if (payload.phase === 'download') {
          // 后台下载进行中：更新细进度条与包体/速率读数，不弹窗、不抢焦点。
          if (mounted.current) {
            setDownloadPercent(payload.percent ?? null)
            setDownloadBytes(payload.downloadBytes ?? 0)
            setDownloadTotalBytes(payload.totalBytes ?? 0)
            setDownloadBytesPerSecond(payload.bytesPerSecond ?? 0)
          }
          return
        }
        if (payload.phase === 'verify' || payload.phase === 'stage') {
          // 下载已结束，进入校验/暂存：进度条退场（这几个阶段很快，不值得单独展示）。
          if (mounted.current) {
            setDownloadPercent(null)
            setDownloadBytes(0)
            setDownloadTotalBytes(0)
            setDownloadBytesPerSecond(0)
          }
          return
        }
        if (payload.phase === 'error') {
          // 这里只留诊断日志：失败不打扰用户，也不在界面上制造“更新失败”红条。
          if (mounted.current) {
            setDownloadPercent(null)
            setDownloadBytes(0)
            setDownloadTotalBytes(0)
            setDownloadBytesPerSecond(0)
          }
          const noisy = payload.code === 'rollout' || payload.code === 'up-to-date'
          if (!noisy) {
            console.warn(`[update-v2] ${payload.code ?? 'error'}: ${payload.message ?? ''}`)
          }
        }
      })
      await runCheck()
    }
    void boot()

    const timer = window.setInterval(() => void runCheck(), CHECK_INTERVAL_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void runCheck()
    }
    const onManualCheck = () => void runCheck()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('desktop-check-update', onManualCheck)

    return () => {
      disposed = true
      mounted.current = false
      window.clearInterval(timer)
      if (retryTimer !== null) window.clearTimeout(retryTimer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('desktop-check-update', onManualCheck)
      unlisten?.()
    }
  }, [checkAndStage, refreshLocal])

  const restart = React.useCallback(async () => {
    if (restarting) return
    setRestarting(true)
    try {
      // 让工作区/编辑器先把草稿落盘；没有监听者的页面也会在 250ms 后继续。
      window.dispatchEvent(new CustomEvent('desktop-before-close'))
      await new Promise((resolve) => window.setTimeout(resolve, 250))
      await updateV2Restart()
    } catch (err) {
      console.warn('[update-v2] restart failed:', err)
      if (mounted.current) setRestarting(false)
    }
  }, [restarting])

  const deferAutoRestart = React.useCallback(() => {
    if (readyKey) autoRestartDeferred.current = readyKey
    try {
      void updateV2DeferAutoRestart().catch((err) => {
        console.warn('[update-v2] defer auto restart failed:', err)
      })
    } catch (err) {
      console.warn('[update-v2] defer auto restart failed:', err)
    }
  }, [readyKey])

  React.useEffect(() => {
    if (!readyKey) return
    // 壳侧返回持久化推迟标记（含页面刷新/重启后）：不再自动重启，只保留手动入口。
    if (status.autoRestartDeferred) return
    if (autoRestartAttempted.current === readyKey) return
    if (autoRestartDeferred.current === readyKey) return
    const timer = window.setTimeout(() => {
      if (autoRestartDeferred.current === readyKey) return
      autoRestartAttempted.current = readyKey
      void restart()
    }, AUTO_RESTART_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [readyKey, restart, status.autoRestartDeferred])

  const prepareRollback = React.useCallback(async () => {
    try {
      const next = await updateV2Rollback()
      if (mounted.current) setStatus(next)
      return next
    } catch (err) {
      console.warn('[update-v2] rollback failed:', err)
      return null
    }
  }, [])

  const dismissRollbackNotice = React.useCallback(() => {
    setRollbackNotice(null)
  }, [])

  return {
    status,
    restarting,
    restart,
    deferAutoRestart,
    prepareRollback,
    rollbackNotice,
    dismissRollbackNotice,
    downloadPercent,
    downloadBytes,
    downloadTotalBytes,
    downloadBytesPerSecond,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
