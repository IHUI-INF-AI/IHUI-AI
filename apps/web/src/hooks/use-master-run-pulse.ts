// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管运行三态（2026-12-09 立）。
 *
 * 侧栏状态条、驾驶舱右栏共用这一份：模块内只跑一轮轮询，
 * 多个订阅者拿同一组数字，不各自发请求、不各算各的。
 * 取不到就是 null（渲染成「未同步」），**不得**当 0 用。
 */

import * as React from 'react'
import { POLL_RETRY_MS as RETRY_MS } from '@/lib/poll-backoff'

import { ACTIVE_RUN_STATUSES } from '@ihui/shared'
import { fetchApi } from '@ihui/api-client'
import { isPollingLoggedIn, onPollingAuthChange } from '@/lib/auth-poll-guard'

const POLL_MS = 30_000
const FAILED_WINDOW_MS = 24 * 60 * 60 * 1000
// 失败退避（2026-12-12 实测补）：首屏 load 若正好撞在登录态恢复之前（401），
// 原实现要干等 30 秒才再试一次，用户看到的就是「未同步」一直挂着 ——
// 而点一下刷新按钮立刻就好。失败后 3s / 8s / 20s 各补一次，成功即清零。
const ACTIVE: ReadonlySet<string> = new Set(ACTIVE_RUN_STATUSES)

export interface MasterPulseRun {
  id: string
  definitionName: string
  /** 定义的中文显示名；老 run 的 definitionName 可能是机器名，界面优先用它。 */
  definitionDisplayName: string | null
  status: string
  createdAt: string
  /** 真正开跑的时刻（2026-12-13 补）：在跑条要按它算「已跑多久」，
   *  拿 createdAt 会把排队/创建到开跑的空档也算进去。 */
  startedAt: string | null
  /** 失败原因（2026-12-15 补）：动态栏里失败的那一条要能当场说清为什么，
   *  不必让用户先点进详情。后端 /runs 本来就返回这个字段，此前只是没带过来。 */
  errorMessage?: string | null
}

export interface MasterRunPulse {
  /** 正在跑的运行数。 */
  active: number | null
  /** 最近 24 小时失败的运行数。 */
  failed: number | null
  /** 最近运行（最多 20 条），列表页与驾驶舱共用，不各自再拉一次。 */
  items: MasterPulseRun[]
  /** true = 最近一次读取失败或尚未取到；此时 active/failed 均为 null。 */
  unavailable: boolean
  /** false = 第一次读取还没回来（显示「同步中」而不是「未同步」）。 */
  settled?: boolean
  /** true = 当前是游客：故意不轮询（不是读取失败），界面应引导登录而不是报「未同步」。 */
  guest?: boolean
}

const EMPTY: MasterRunPulse = {
  active: null,
  failed: null,
  items: [],
  unavailable: true,
  settled: false,
}

/** 游客快照：不轮询、不报错，界面据此显示「未登录 / 登录后查看」。 */
function guestSnapshot(): MasterRunPulse {
  return { ...EMPTY, settled: true, guest: true }
}

let snapshot: MasterRunPulse = EMPTY
const listeners = new Set<(value: MasterRunPulse) => void>()
let timer: number | undefined
let retryTimer: number | undefined
let failures = 0
let subscribers = 0
let inFlight = false

async function load(): Promise<void> {
  // 2026-12-14 游客守卫：未登录不轮询，避免公开页每条拍出一次 401 占掉首屏并发槽位。
  if (!isPollingLoggedIn()) {
    snapshot = guestSnapshot()
    listeners.forEach((listener) => listener(snapshot))
    return
  }
  if (inFlight) return
  inFlight = true
  try {
    const body = await fetchApi<{
      items?: Array<{
        id?: string
        definitionName?: string
        definitionDisplayName?: string | null
        status?: string
        createdAt?: string
        startedAt?: string | null
        errorMessage?: string | null
      }>
      // 2026-12-13 实测补：limit=100 时这条聚合查询要 8 秒以上，正好撞上 6 秒超时，
      // 页面永远显示「未同步」。右栏最多只展示 20 条，请求多少就取多少，不拉整本账。
    }>('/api/agent-registry/runs?limit=20&excludeHidden=1', {
      credentials: 'include',
      // 首次聚合查询有冷启动开销：limit=20 仍可能 3-5 秒，10 秒才判失败；
      // 6 秒会把正常但偏慢的一次直接判死。
      timeoutMs: 10_000,
    })
    if (!body.success || !Array.isArray(body.data?.items)) {
      throw new Error('runs unavailable')
    }
    const raw = body.data.items
    const items: MasterPulseRun[] = raw.map((item, index) => ({
      id: String(item.id ?? `run-${index}`),
      definitionName: String(item.definitionName ?? '未命名运行'),
      definitionDisplayName: item.definitionDisplayName ? String(item.definitionDisplayName) : null,
      status: String(item.status ?? 'unknown'),
      createdAt: String(item.createdAt ?? ''),
      startedAt: item.startedAt ? String(item.startedAt) : null,
      errorMessage: item.errorMessage ? String(item.errorMessage) : null,
    }))
    const now = Date.now()
    snapshot = {
      active: items.filter((item) => ACTIVE.has(item.status)).length,
      failed: items.filter((item) => {
        if (item.status !== 'failed') return false
        const at = item.createdAt ? new Date(item.createdAt).getTime() : now
        return Number.isNaN(at) || at >= now - FAILED_WINDOW_MS
      }).length,
      items: items.slice(0, 20),
      unavailable: false,
      settled: true,
    }
    failures = 0
    clearRetry()
  } catch {
    snapshot = { ...EMPTY, settled: true }
    failures += 1
    scheduleRetry()
  } finally {
    inFlight = false
    listeners.forEach((listener) => listener(snapshot))
  }
}

function start(): void {
  if (timer !== undefined) return
  if (!isPollingLoggedIn()) {
    // 首次订阅/登出后：主动落游客快照，别停在 EMPTY（否则界面一直显示「同步中」）。
    snapshot = guestSnapshot()
    listeners.forEach((listener) => listener(snapshot))
    return
  }
  if (snapshot.guest) {
    snapshot = EMPTY
    listeners.forEach((listener) => listener(snapshot))
  }
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
  void load()
  timer = window.setInterval(() => void load(), POLL_MS)
}

function stop(): void {
  clearRetry()
  if (timer === undefined) return
  window.clearInterval(timer)
  timer = undefined
}

function clearRetry(): void {
  if (retryTimer === undefined) return
  window.clearTimeout(retryTimer)
  retryTimer = undefined
}

/**
 * 失败后补一次短退避重试。
 *
 * 只在有订阅者、页面可见时排期；同一时刻只排一枚（`retryTimer` 守卫），
 * 成功一次就清零。轮询本体仍是 30 秒，这条只是把「首屏撞上 401」那一下救回来。
 */
function scheduleRetry(): void {
  if (retryTimer !== undefined || subscribers === 0) return
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
  const delay = RETRY_MS[Math.min(failures - 1, RETRY_MS.length - 1)]
  retryTimer = window.setTimeout(() => {
    retryTimer = undefined
    void load()
  }, delay)
}

/**
 * 总管的运行三态；unavailable=true 时不要渲染成 0。
 *
 * 2026-12-10 修 React #418：原实现 `useState(snapshot)` 以模块级可变变量作初值，
 * 服务端恒为 EMPTY（null）、客户端首帧可能已 load 出 0，提示条文本「— / 0」
 * 对不上导致整树重建。useSyncExternalStore 的 getServerSnapshot 固定返回 EMPTY
 * （与服务端逐字一致），水合后再切到真实快照，属正常更新而非水合失配。
 */
function subscribe(onChange: () => void): () => void {
  subscribers += 1
  listeners.add(onChange)
  if (subscribers === 1) start()

  // 登录态翻转时开/停轮询：游客阶段不发请求，登录后立即补一拍。
  const unsubAuth = onPollingAuthChange((loggedIn) => {
    if (loggedIn) {
      stop()
      start()
    } else {
      stop()
      snapshot = guestSnapshot()
      listeners.forEach((listener) => listener(snapshot))
    }
  })

  const onFocus = () => void load()
  const onVisibility = () => {
    if (document.visibilityState === 'visible') {
      start()
      void load()
    } else {
      stop()
    }
  }
  window.addEventListener('focus', onFocus)
  document.addEventListener('visibilitychange', onVisibility)

  return () => {
    subscribers -= 1
    listeners.delete(onChange)
    unsubAuth()
    window.removeEventListener('focus', onFocus)
    document.removeEventListener('visibilitychange', onVisibility)
    if (subscribers === 0) stop()
  }
}

const getSnapshot = (): MasterRunPulse => snapshot
// 同一引用,useSyncExternalStore 要求服务端快照稳定,否则每次比对都被判为变化。
const getServerSnapshot = (): MasterRunPulse => EMPTY

export function useMasterRunPulse(): MasterRunPulse {
  return React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

/**
 * 让外部动作立刻拉一次（2026-12-11 补）。
 *
 * 场景：在定时任务里点「立刻试跑」，派活类会真写一条运行账本；
 * 等 30 秒轮询才看见等于「跑完没反应」。这里给一个显式出口，
 * 与 focus/可见性刷新走同一份 `load()`，不新开请求路径、不各自算一份。
 */
export function refreshMasterRunPulse(): void {
  void load()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
