// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工作区滚动位置记忆（当前浏览器标签页会话内）。
 * - 主滚动容器（MainShell 的 main）与页面内部滚动区（WorkspaceScrollArea）共用一套存储；
 * - 键按“容器类型 + 路由 + 可选分区”隔离，避免不同页面、不同分区互相串位；
 * - 写入当前标签页的 sessionStorage：刷新页面可恢复，关闭标签页自动清空，不写 localStorage。
 */
const STORAGE_KEY = 'ihui:workspace-scroll:v1'
const MAX_REMEMBERED_ENTRIES = 200
const scrollPositions = new Map<string, number>()
let hydrated = false

function getSessionStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null
  } catch {
    return null
  }
}

function hydrate(): void {
  if (hydrated) return
  hydrated = true
  const storage = getSessionStorage()
  if (!storage) return
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return
    for (const [key, value] of Object.entries(parsed)) {
      if (key && typeof value === 'number' && Number.isFinite(value) && value > 0) {
        scrollPositions.set(key, value)
      }
    }
  } catch {
    // 损坏的缓存直接忽略，不影响页面滚动
  }
}

function persist(): void {
  const storage = getSessionStorage()
  if (!storage) return
  try {
    while (scrollPositions.size > MAX_REMEMBERED_ENTRIES) {
      const oldestKey = scrollPositions.keys().next().value
      if (typeof oldestKey !== 'string') break
      scrollPositions.delete(oldestKey)
    }
    if (scrollPositions.size === 0) {
      storage.removeItem(STORAGE_KEY)
      return
    }
    storage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(scrollPositions)))
  } catch {
    // 存储配额满或被禁用时静默降级为内存记忆
  }
}

export function recallWorkspaceScroll(key: string): number {
  hydrate()
  const value = scrollPositions.get(key)
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
}

export function rememberWorkspaceScroll(key: string, top: number): void {
  if (!key) return
  hydrate()
  if (!Number.isFinite(top) || top <= 0) {
    scrollPositions.delete(key)
    persist()
    return
  }
  scrollPositions.set(key, top)
  persist()
}

export function clearWorkspaceScrollMemory(): void {
  scrollPositions.clear()
  hydrated = true
  const storage = getSessionStorage()
  if (!storage) return
  try {
    storage.removeItem(STORAGE_KEY)
  } catch {
    // 忽略存储不可用
  }
}
