// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 全局面板 · 跨窗口会话同源（2026-12-11）。
 *
 * 桌面端主窗口的全局面板和托盘悬浮窗 `/master-float` 是两个独立的内存 store 实例，
 * 只靠 localStorage 共享。这里钉住：另一窗口改了 `masterSessionId`，本窗口要立刻跟上；
 * 并且**只跟这一个字段**——整份回灌会把本窗口的 open/masterMode/浮窗位置一起带跑。
 */
import { afterEach, describe, expect, it } from 'vitest'
import { useAiPanelStore } from '@/stores/ai-panel'

const PERSIST_KEY = 'ihui-ai-panel'

function emitOtherWindowWrite(payload: unknown, key = PERSIST_KEY) {
  window.dispatchEvent(
    new StorageEvent('storage', { key, newValue: JSON.stringify(payload), storageArea: null }),
  )
}

afterEach(() => {
  useAiPanelStore.setState({ masterSessionId: null, open: true, masterMode: false })
})

describe('ai-panel · 跨窗口会话同源', () => {
  it('另一窗口切换了会话，本窗口跟着切换', () => {
    useAiPanelStore.setState({ masterSessionId: 'sess-1' })

    emitOtherWindowWrite({ state: { masterSessionId: 'sess-2' }, version: 6 })

    expect(useAiPanelStore.getState().masterSessionId).toBe('sess-2')
  })

  it('另一窗口新建对话（null）也能同步', () => {
    useAiPanelStore.setState({ masterSessionId: 'sess-1' })

    emitOtherWindowWrite({ state: { masterSessionId: null }, version: 6 })

    expect(useAiPanelStore.getState().masterSessionId).toBeNull()
  })

  it('只同步会话 id，不把另一窗口的 open/masterMode 灌回来', () => {
    useAiPanelStore.setState({ masterSessionId: 'sess-1', open: true, masterMode: true })

    emitOtherWindowWrite({
      state: { masterSessionId: 'sess-2', open: false, masterMode: false },
      version: 6,
    })

    const state = useAiPanelStore.getState()
    expect(state.masterSessionId).toBe('sess-2')
    expect(state.open).toBe(true)
    expect(state.masterMode).toBe(true)
  })

  it('别的 localStorage 键不影响会话', () => {
    useAiPanelStore.setState({ masterSessionId: 'sess-1' })

    emitOtherWindowWrite({ state: { masterSessionId: 'sess-2' } }, 'some-other-key')

    expect(useAiPanelStore.getState().masterSessionId).toBe('sess-1')
  })

  it('坏 JSON 不崩，保留本窗口原会话', () => {
    useAiPanelStore.setState({ masterSessionId: 'sess-1' })

    window.dispatchEvent(
      new StorageEvent('storage', { key: PERSIST_KEY, newValue: '{oops', storageArea: null }),
    )

    expect(useAiPanelStore.getState().masterSessionId).toBe('sess-1')
  })

  it('同值写入不做多余 setState', () => {
    useAiPanelStore.setState({ masterSessionId: 'sess-1' })
    const before = useAiPanelStore.getState()

    emitOtherWindowWrite({ state: { masterSessionId: 'sess-1' }, version: 6 })

    expect(useAiPanelStore.getState()).toBe(before)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
