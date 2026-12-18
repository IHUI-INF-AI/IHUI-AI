// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createJSONStorage, type PersistStorage, type StorageValue } from 'zustand/middleware'
import { createLocalStorageTransport } from './storage-adapter'

const noopStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
}

// 客户端读写走端工厂单点(createSyncTransport 包装 window.localStorage),不在装配点重抄一份 adapter。
// 触一次 window.localStorage 保改造前的失败时机:隐私模式下取该属性即抛,由 createJSONStorage
// 的 try/catch 把整块降级成「无持久化」,而不是让后续 setState 抛穿到渲染路径。
export const ssrStorage = createJSONStorage(() => {
  if (typeof window === 'undefined' || !window.localStorage) return noopStorage
  return createLocalStorageTransport()
})

/**
 * 2026-12-17 对标 Chrome（写盘合并）：zustand persist 在**每次 set()** 后都会同步触发
 * storage.setItem —— 拖分隔条时每帧 `setWidth`、拖浮窗时每帧 `setFloatPosition`、
 * 地址栏每敲一个字 `setAddressInput`，都会把整份 partial 状态重新 JSON.stringify 再写盘
 * （桌面端工作区还要过一遍 AES 信封 + 异步队列 + localStorage 同步写），
 * 主线程被这些「内容根本没变或只变一丁点」的写盘白工挤占，交互就发涩。
 *
 * 这里把短时间内的多次写入合并为一次尾随写（默认 120ms）；读取时优先返回尚未落盘的最新快照，
 * getItem 语义等价；`pagehide` / 页面隐藏时立即 flush，关窗/切走不会丢最后一步。
 * 不改变 partialize 的口径，也不改变任何 store 的状态机。
 */
/** 会话结束清盘时取消所有尚未落盘的合并写(避免已登出用户的旧快照被尾随定时器写回)。 */
const coalescedCancellers = new Set<() => void>()

export function cancelCoalescedPersistWrites(): void {
  for (const cancel of Array.from(coalescedCancellers)) {
    try {
      cancel()
    } catch {
      /* 单个 store 取消失败不阻塞其余 store */
    }
  }
}

export interface CoalescedPersistStorageOptions {
  /**
   * true = 前导 + 节流：安静期后的第一次变更立即落盘（保留「切会话/改偏好立刻可恢复」），
   * 随后的高频变更合并为每 delayMs 最多一次尾随写（流式 token / 拖拽 / 连续输入）。
   * false(默认) = 纯尾随合并(现有 ai-panel / work-panel 行为)。
   */
  leading?: boolean
  /**
   * true = 顶层状态值等价时跳过写盘（浅比较 partialize 产出的 state 字段）。
   * 供 chat store 使用：流式期间 recentMessages 冻结在稳定快照、其余持久化字段不变时，
   * 每帧 set() 不再触发 JSON.stringify/localStorage。
   */
  dedupeStates?: boolean
}

function shallowEqualState(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) return false
  const ar = a as Record<string, unknown>
  const br = b as Record<string, unknown>
  const ak = Object.keys(ar)
  const bk = Object.keys(br)
  if (ak.length !== bk.length) return false
  for (const key of ak) {
    if (!Object.prototype.hasOwnProperty.call(br, key)) return false
    if (!Object.is(ar[key], br[key])) return false
  }
  return true
}

export function createCoalescedPersistStorage<S>(
  base: PersistStorage<S>,
  delayMs = 120,
  options: CoalescedPersistStorageOptions = {},
): PersistStorage<S> {
  const leading = options.leading === true
  const dedupeStates = options.dedupeStates === true
  const pending = new Map<string, StorageValue<S>>()
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  const lastWriteAt = new Map<string, number>()
  const lastAccepted = new Map<string, StorageValue<S>>()
  const flush = (name: string) => {
    const t = timers.get(name)
    if (t !== undefined) {
      clearTimeout(t)
      timers.delete(name)
    }
    const value = pending.get(name)
    if (value === undefined) return
    pending.delete(name)
    lastWriteAt.set(name, Date.now())
    try {
      const result = base.setItem(name, value)
      // 桌面端加密信封是异步落盘：吞掉异步拒绝，与原生 persist 的「写盘失败不打断渲染」口径一致
      if (result && typeof (result as Promise<unknown>).catch === 'function') {
        ;(result as Promise<unknown>).catch(() => {})
      }
    } catch {
      /* 与 zustand 原生 persist 一致：写盘失败不打断渲染路径 */
    }
  }
  const flushAll = () => {
    for (const name of Array.from(pending.keys())) flush(name)
  }
  const cancelAll = () => {
    for (const t of timers.values()) clearTimeout(t)
    timers.clear()
    pending.clear()
    lastAccepted.clear()
    lastWriteAt.clear()
  }
  coalescedCancellers.add(cancelAll)
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', flushAll)
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') flushAll()
      })
    }
  }
  return {
    getItem: (name) => {
      const value = pending.get(name)
      if (value !== undefined) return value
      return base.getItem(name)
    },
    setItem: (name, value) => {
      if (dedupeStates) {
        const prev = lastAccepted.get(name)
        if (
          prev !== undefined &&
          prev.version === value.version &&
          shallowEqualState(prev.state, value.state)
        ) {
          return undefined
        }
      }
      lastAccepted.set(name, value)
      pending.set(name, value)
      if (!timers.has(name)) {
        const now = Date.now()
        const elapsed = now - (lastWriteAt.get(name) ?? -Infinity)
        if (leading && elapsed >= delayMs) {
          flush(name)
        } else {
          const wait = leading ? Math.max(0, delayMs - elapsed) : delayMs
          timers.set(name, setTimeout(() => flush(name), wait))
        }
      }
      return undefined
    },
    removeItem: (name) => {
      pending.delete(name)
      lastAccepted.delete(name)
      lastWriteAt.delete(name)
      const t = timers.get(name)
      if (t !== undefined) {
        clearTimeout(t)
        timers.delete(name)
      }
      return base.removeItem(name)
    },
  }
}

export function createPersistConfig<T>(
  name: string,
  partialize?: (state: T) => Partial<T>,
  /** 默认与改造前逐字同值；仅桌面端加密通道需要换掉它（见 lib/chat-persist-crypto.ts） */
  storage: PersistStorage<Partial<T>> = ssrStorage as PersistStorage<Partial<T>>,
  /**
   * rehydrate 完成(或失败)后的回调(2026-11-12 加)。
   *
   * 立因:auth store 的双实例问题实测——盘上快照已经是
   * `{"isAuthenticated":true,"user":{"roleId":1}}`,但内存态停在初始的 false/null,
   * admin/layout 读内存 ⇒ 真管理员被弹 /sso/login。
   * 需要这个钩子在 rehydrate 落定后做一次内存态校正。
   * 其余 store 不传即为 undefined,行为与改造前逐字一致。
   */
  onRehydrateStorage?: () => (state: T | undefined, error: unknown) => void,
  /**
   * 反序列化后的合并钩子(2026-11-15 v4 加)。
   *
   * 立因:外观预设是"多条目用户数据",盘上可能有旧版本/被手改/半写入的坏条目,
   * 需要在进入内存态之前逐条校验 —— 这是 zustand persist 的 merge 唯一能拦住的位置
   * (partialize 只作用于写,不作用于读)。不传即默认浅合并,与改造前一致。
   */
  merge?: (persistedState: unknown, currentState: T) => T,
  /**
   * 跳过自动 rehydrate（2026-11-22 加）。
   *
   * auth store 的异步 hydrate 会晚于 `/auth/refresh` 落定，把刚写入的 token 覆盖成 null。
   * 由 bootstrap 显式 `await persist.rehydrate()` 排在刷新之前，才能保证顺序。
   */
  skipHydration?: boolean,
) {
  return {
    name,
    storage,
    ...(partialize ? { partialize } : {}),
    ...(onRehydrateStorage ? { onRehydrateStorage } : {}),
    ...(merge ? { merge } : {}),
    ...(skipHydration ? { skipHydration: true } : {}),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
