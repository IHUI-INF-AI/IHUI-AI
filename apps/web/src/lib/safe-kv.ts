// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 安全 localStorage 四件套的唯一实现(2026-12-15 立)
//
// 立因:`lib/chat-draft-storage.ts` 与 `lib/chat-persist-crypto.ts` 各写了一份
// `safeRead` / `safeWrite` / `safeRemove` / `resolveBrowserKv`,函数体归一化后逐字相同
// (只有注释里"输入路径/渲染路径"一词不同),接口形状也各自声明成 DraftKvStore / VaultKvStore。
// 配额写满、Safari 隐私模式、SSR 无 window 这几种异常必须按同一套口径吞掉 ——
// 散成两份迟早一处忘了 try,异常直接冒泡进渲染或输入路径。
//
// 只放"存取不抛"这一件事;加解密、域隔离、键名规范都在各自的 store 层,不进这里。

/** localStorage 的最小面(只要求这三件事,便于测试注入内存桩)。 */
export interface SafeKvStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

/** 读:任何异常都当"没有值",不抛。 */
export function safeRead(kv: SafeKvStore, key: string): string | null {
  try {
    return kv.getItem(key)
  } catch {
    return null
  }
}

/** 写:配额满/隐私模式写不进去就这一轮不落盘,不得冒泡到调用路径。 */
export function safeWrite(kv: SafeKvStore, key: string, value: string): void {
  try {
    kv.setItem(key, value)
  } catch {
    // 同上:写失败是常态之一,不是错误
  }
}

/** 删:同上。 */
export function safeRemove(kv: SafeKvStore, key: string): void {
  try {
    kv.removeItem(key)
  } catch {
    // 同上
  }
}

/**
 * 取浏览器 localStorage(SSR 与"访问被拒绝"都返回 null)。
 * 注意:`window.localStorage` 在 Safari 隐私模式下**取属性本身**就可能抛,所以要包 try。
 */
export function resolveLocalStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage ?? null
  } catch {
    return null
  }
}

export function resolveBrowserKv(): SafeKvStore | null {
  return resolveLocalStorage()
}

/** 从 localStorage 读 JSON；无窗口、无值、解析失败均回退 fallback，不抛。 */
export function readBrowserJson<T>(key: string, fallback: T): T {
  const kv = resolveBrowserKv()
  if (!kv) return fallback
  const raw = safeRead(kv, key)
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

/** 向 localStorage 写 JSON；无窗口、配额满、序列化失败均吞掉，不抛。 */
export function writeBrowserJson(key: string, value: unknown): void {
  const kv = resolveBrowserKv()
  if (!kv) return
  try {
    safeWrite(kv, key, JSON.stringify(value))
  } catch {
    // 序列化异常与存储失败同一口径:这一轮不落盘
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
