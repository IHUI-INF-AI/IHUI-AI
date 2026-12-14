import { createElement } from 'react'

/**
 * lucide-react-native 的通用测试替身（单一真相源）。
 *
 * 背景（2026-12-15）：各测试文件此前各自维护「图标白名单」——实现里每新增一个图标
 * （`Circle`、`Inbox`、`TriangleAlert` …）就会让整屏在 render 阶段抛
 * `No "Xxx" export is defined on the "lucide-react-native" mock`，一天内复发两次。
 *
 * 这里用 Proxy 兜住任意图标名 ⇒ 白名单彻底不用维护，实现新增图标零成本。
 * `data-icon` 保留真实名字，既有按图标名取节点的断言照旧可用。
 *
 * 用法（`vi.mock` 工厂被提升，故只能在工厂里动态 import）：
 *   vi.mock('lucide-react-native', async () => {
 *     const { lucideMock } = await import('./helpers/lucide-mock')
 *     return lucideMock()
 *   })
 */
export function lucideMock() {
  const cache = new Map<string, unknown>()
  const stubOf = (name: string) => () => createElement('i', { 'data-icon': name })
  return new Proxy(
    {},
    {
      get(_target, prop) {
        // 被当成 thenable 会让 await 卡死，必须显式返回 undefined
        if (prop === 'then') return undefined
        if (prop === '__esModule') return true
        if (typeof prop !== 'string') return undefined
        if (!cache.has(prop)) cache.set(prop, stubOf(prop))
        return cache.get(prop)
      },
      has() {
        return true
      },
    },
  )
}