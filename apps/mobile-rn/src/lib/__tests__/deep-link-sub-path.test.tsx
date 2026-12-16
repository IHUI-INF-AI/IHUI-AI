// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * useDeepLinkSubPath 的渲染级回归锁（2026-12-16 真机复验发现热链竞态后补）。
 *
 * 真机实测：登录态下热发 `ihui://self-media/koubo`，App.tsx 收到 url 事件后 ~300ms 才
 * navigationRef.reset 到 SelfMedia，屏挂载时事件已发完，屏内订阅收不到 ⇒ 停在「技能」页签。
 * 这里的用例钉住四条：
 *   ① 冷启动 initial URL 能被认领一次（`self-media/koubo` → 'koubo'）；
 *   ② 屏已挂载时的 url 事件能立刻生效，窗口期过后自动失效；
 *   ③ 屏挂载前刚发生的热链（recordRuntimeDeepLinkUrl）在窗口期内可被随后挂载的屏补读；
 *   ④ 别的父段的深链不串台，过期热链不再被认领；
 *   ⑤ 热链补读只认领一次：认领后同一窗口期内再挂载不会被旧子段拽走。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'

type UrlHandler = (event: { url: string }) => void
const handlers: UrlHandler[] = []
let initialUrl: string | null = null

vi.mock('../../platform/linking', () => ({
  Linking: {
    getInitialURL: async () => initialUrl,
    addEventListener: (_type: 'url', handler: UrlHandler) => {
      handlers.push(handler)
      return {
        remove: () => {
          const i = handlers.indexOf(handler)
          if (i >= 0) handlers.splice(i, 1)
        },
      }
    },
  },
}))

import {
  __resetDeepLinkInitialClaim,
  __resetRuntimeDeepLinkHit,
  armInitialDeepLink,
  recordRuntimeDeepLinkUrl,
  useDeepLinkSubPath,
} from '../deep-link-path'

function fireUrl(url: string) {
  act(() => {
    for (const h of [...handlers]) h({ url })
  })
}

describe('useDeepLinkSubPath：深链子段的新鲜度与竞态', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    handlers.length = 0
    initialUrl = null
    __resetDeepLinkInitialClaim()
    __resetRuntimeDeepLinkHit()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('冷启动 initial URL 能被认领一次（koubo）', async () => {
    initialUrl = 'ihui://self-media/koubo'
    armInitialDeepLink(initialUrl)
    const { result, unmount } = renderHook(() => useDeepLinkSubPath('self-media'))
    await act(async () => {})
    expect(result.current).toBe('koubo')
    unmount()

    // 同一个冷启动参数只认领一次：再次挂载不再拿到旧结果
    const second = renderHook(() => useDeepLinkSubPath('self-media'))
    await act(async () => {})
    expect(second.result.current).toBeNull()
  })

  it('带同一深链的 VIEW intent 重建根组件后可重新认领（修「未适配: 3」那一型）', async () => {
    initialUrl = 'ihui://admin/theme/edit/3'
    armInitialDeepLink(initialUrl)
    const first = renderHook(() => useDeepLinkSubPath('admin'))
    await act(async () => {})
    expect(first.result.current).toBe('theme/edit/3')
    first.unmount()

    // 同一 JS 运行时里第二次被 VIEW intent 激活：App 重跑 getInitialURL 并重新登记
    armInitialDeepLink(initialUrl)
    const recreated = renderHook(() => useDeepLinkSubPath('admin'))
    await act(async () => {})
    expect(recreated.result.current).toBe('theme/edit/3')
    recreated.unmount()

    // 没重新登记时，后续正常从菜单进屏不被旧启动参数拽走
    const later = renderHook(() => useDeepLinkSubPath('admin'))
    await act(async () => {})
    expect(later.result.current).toBeNull()
  })

  it('屏已挂载时收到 url 事件：立刻生效，超过窗口期仍留在本屏实例（不把已认领页面清掉）', async () => {
    const { result } = renderHook(() => useDeepLinkSubPath('self-media', 8000))
    await act(async () => {})
    expect(result.current).toBeNull()

    fireUrl('ihui://self-media/koubo')
    expect(result.current).toBe('koubo')

    // 真机回归（未适配: 3）：8s 计时器把已认领子段清回 null，admin 主题编辑页 8 秒后掉页。
    await act(async () => {
      vi.advanceTimersByTime(8001)
    })
    expect(result.current).toBe('koubo')
  })

  it('运行期热链认领后超过窗口期仍保持（admin 主题编辑页不再 8 秒后掉成未适配）', async () => {
    recordRuntimeDeepLinkUrl('ihui://admin/theme/edit/3')
    const { result } = renderHook(() => useDeepLinkSubPath('admin'))
    await act(async () => {})
    expect(result.current).toBe('theme/edit/3')

    await act(async () => {
      vi.advanceTimersByTime(9000)
    })
    expect(result.current).toBe('theme/edit/3')
  })

  it('热链竞态：屏挂载前记下的热链，挂载后窗口期内能补读（真机 koubo 那一型）', async () => {
    // 模拟 App.tsx 先收到 url 事件并记下，300ms 后目标屏才挂载
    recordRuntimeDeepLinkUrl('ihui://self-media/koubo')
    const { result } = renderHook(() => useDeepLinkSubPath('self-media'))
    await act(async () => {})
    expect(result.current).toBe('koubo')
  })

  it('热链补读只认领一次：认领后同一窗口期内再挂载不被旧子段拽走', async () => {
    recordRuntimeDeepLinkUrl('ihui://self-media/koubo')
    const first = renderHook(() => useDeepLinkSubPath('self-media'))
    await act(async () => {})
    expect(first.result.current).toBe('koubo')
    first.unmount()

    // 窗口期（8s）内再从菜单进同一屏：应是默认页签，不被旧热链拽回
    const again = renderHook(() => useDeepLinkSubPath('self-media'))
    await act(async () => {})
    expect(again.result.current).toBeNull()
  })

  it('旧屏收到热链清掉记录后，reset 前重记的同一热链仍被新挂载目标屏认领', async () => {
    // 真机回归：栈里被盖住的旧 AdminConsole 也会收到 url 事件并把 runtimeDeepLinkHit 清掉；
    // App.tsx 在 commit/reset 前重记一笔，reset 新建的目标屏才能拿到 theme/edit/3。
    const stale = renderHook(() => useDeepLinkSubPath('admin'))
    await act(async () => {})
    recordRuntimeDeepLinkUrl('ihui://admin/theme/edit/3')
    fireUrl('ihui://admin/theme/edit/3')
    stale.unmount()

    recordRuntimeDeepLinkUrl('ihui://admin/theme/edit/3')
    const fresh = renderHook(() => useDeepLinkSubPath('admin'))
    await act(async () => {})
    expect(fresh.result.current).toBe('theme/edit/3')
  })

  it('过期热链不再认领；别的父段不串台', async () => {
    recordRuntimeDeepLinkUrl('ihui://admin/live')
    const other = renderHook(() => useDeepLinkSubPath('self-media'))
    await act(async () => {})
    expect(other.result.current).toBeNull()

    await act(async () => {
      vi.advanceTimersByTime(9000)
    })
    const stale = renderHook(() => useDeepLinkSubPath('admin'))
    await act(async () => {})
    expect(stale.result.current).toBeNull()
  })
})
