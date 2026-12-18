// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest'

// mock api-client,避免 work-panel 拉真实后端
// 注意:proxy 模式 back/forward 同步调用 buildEmbedProxyUrl,工厂必须提供(纯函数,内联实现)
vi.mock('@ihui/api-client', () => ({
  probeEmbed: vi.fn().mockResolvedValue({ success: true, data: { canEmbed: true } }),
  takeScreenshot: vi.fn().mockResolvedValue({ success: true, data: { screenshot: '' } }),
  buildEmbedProxyUrl: (targetUrl: string) =>
    `/api/embed-proxy/raw?url=${encodeURIComponent(targetUrl)}`,
}))

import { probeEmbed } from '@ihui/api-client'
import { useWorkPanelStore, WORK_PANEL_DEFAULT_WIDTH } from '../work-panel'

/** 清空 localStorage + 重置 store */
function resetStore() {
  localStorage.clear()
  useWorkPanelStore.setState({
    open: false,
    width: WORK_PANEL_DEFAULT_WIDTH,
    isResizing: false,
    addressInput: '',
    tabs: [],
    activeTabId: null,
    favorites: [],
    recentUrls: [],
  })
}

describe('useWorkPanelStore - 基础状态', () => {
  beforeEach(() => resetStore())

  it('初始状态全部为空', () => {
    const s = useWorkPanelStore.getState()
    expect(s.open).toBe(false)
    expect(s.tabs).toEqual([])
    expect(s.activeTabId).toBeNull()
    expect(s.favorites).toEqual([])
    expect(s.recentUrls).toEqual([])
    expect(s.addressInput).toBe('')
  })

  it('openPanel(无 url) 仅展开,不创建 tab', () => {
    useWorkPanelStore.getState().openPanel()
    const s = useWorkPanelStore.getState()
    expect(s.open).toBe(true)
    expect(s.tabs).toEqual([])
    expect(s.activeTabId).toBeNull()
  })
})

describe('useWorkPanelStore - newTab / navigate / setActiveTab', () => {
  beforeEach(() => resetStore())

  it('navigate 无 active tab 时创建 tab', () => {
    useWorkPanelStore.getState().navigate('https://example.com', 'user')
    const s = useWorkPanelStore.getState()
    expect(s.tabs).toHaveLength(1)
    expect(s.tabs[0]?.url).toBe('https://example.com')
    expect(s.activeTabId).toBe(s.tabs[0]?.id)
    expect(s.open).toBe(true)
  })

  it('navigate 自动补全 https://', () => {
    useWorkPanelStore.getState().navigate('example.com', 'user')
    expect(useWorkPanelStore.getState().tabs[0]?.url).toBe('https://example.com')
  })

  it('navigate 搜索词转 bing 搜索', () => {
    useWorkPanelStore.getState().navigate('hello world', 'user')
    expect(useWorkPanelStore.getState().tabs[0]?.url).toBe(
      'https://www.bing.com/search?q=hello%20world',
    )
  })

  it('navigate 本机地址按 http 处理，不当搜索词', () => {
    useWorkPanelStore.getState().navigate('localhost:8801/login', 'user')
    expect(useWorkPanelStore.getState().tabs[0]?.url).toBe(
      'http://localhost:8801/login',
    )
  })

  it('newTab 创建空 tab 并激活', () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    useWorkPanelStore.getState().newTab('https://b.com')
    const s = useWorkPanelStore.getState()
    expect(s.tabs).toHaveLength(2)
    expect(s.activeTabId).toBe(s.tabs[1]?.id)
    expect(s.tabs[1]?.url).toBe('https://b.com')
  })

  it('newTab 超出 MAX_TABS=5 自动关闭最旧', () => {
    for (let i = 0; i < 6; i++) {
      useWorkPanelStore.getState().newTab(`https://t${i}.com`)
    }
    const s = useWorkPanelStore.getState()
    expect(s.tabs).toHaveLength(5)
    // 最早 t0 已关闭
    expect(s.tabs[0]?.url).toBe('https://t1.com')
    // 最新 t5 在末尾
    expect(s.tabs[4]?.url).toBe('https://t5.com')
  })

  it('setActiveTab 切换并同步地址栏', () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    const firstId = useWorkPanelStore.getState().tabs[0]!.id
    useWorkPanelStore.getState().newTab('https://b.com')
    useWorkPanelStore.getState().setActiveTab(firstId)
    const s = useWorkPanelStore.getState()
    expect(s.activeTabId).toBe(firstId)
    expect(s.addressInput).toBe('https://a.com')
  })

  it('setActiveTab 未知 id 不变更', () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    const before = useWorkPanelStore.getState().activeTabId
    useWorkPanelStore.getState().setActiveTab('nonexistent')
    expect(useWorkPanelStore.getState().activeTabId).toBe(before)
  })
})

describe('useWorkPanelStore - closeTab 边界(P4-2 核心)', () => {
  beforeEach(() => resetStore())

  it('关闭非 active tab:不动 active', () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    useWorkPanelStore.getState().newTab('https://b.com')
    const firstId = useWorkPanelStore.getState().tabs[0]!.id
    const secondId = useWorkPanelStore.getState().tabs[1]!.id
    useWorkPanelStore.getState().closeTab(firstId)
    const s = useWorkPanelStore.getState()
    expect(s.tabs).toHaveLength(1)
    expect(s.tabs[0]?.id).toBe(secondId)
    expect(s.activeTabId).toBe(secondId)
  })

  it('关闭 active tab:切到右侧相邻', () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    useWorkPanelStore.getState().newTab('https://b.com')
    useWorkPanelStore.getState().newTab('https://c.com')
    // active = c
    const aId = useWorkPanelStore.getState().tabs[0]!.id
    const bId = useWorkPanelStore.getState().tabs[1]!.id
    const cId = useWorkPanelStore.getState().tabs[2]!.id
    useWorkPanelStore.getState().closeTab(aId) // 关 a(非 active)
    expect(useWorkPanelStore.getState().activeTabId).toBe(cId)
    useWorkPanelStore.getState().closeTab(cId) // 关 active c
    const s = useWorkPanelStore.getState()
    expect(s.tabs).toHaveLength(1)
    expect(s.tabs[0]?.id).toBe(bId)
    expect(s.activeTabId).toBe(bId)
  })

  it('关闭最后一个 active tab:active 变 null,addressInput 清空', () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    const aId = useWorkPanelStore.getState().tabs[0]!.id
    useWorkPanelStore.getState().closeTab(aId)
    const s = useWorkPanelStore.getState()
    expect(s.tabs).toEqual([])
    expect(s.activeTabId).toBeNull()
    expect(s.addressInput).toBe('')
  })

  it('关闭 active 中间 tab:切到右邻(原 idx 仍有效)', () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    useWorkPanelStore.getState().newTab('https://b.com')
    useWorkPanelStore.getState().newTab('https://c.com')
    const aId = useWorkPanelStore.getState().tabs[0]!.id
    const bId = useWorkPanelStore.getState().tabs[1]!.id
    const cId = useWorkPanelStore.getState().tabs[2]!.id
    // 切到 b 再关
    useWorkPanelStore.getState().setActiveTab(bId)
    useWorkPanelStore.getState().closeTab(bId)
    const s = useWorkPanelStore.getState()
    expect(s.tabs).toHaveLength(2)
    expect(s.tabs.map((t) => t.id)).toEqual([aId, cId])
    // 切到原 idx=1 (c)
    expect(s.activeTabId).toBe(cId)
    expect(s.addressInput).toBe('https://c.com')
  })

  it('关闭 active 末尾 tab:切到左邻', () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    useWorkPanelStore.getState().newTab('https://b.com')
    const aId = useWorkPanelStore.getState().tabs[0]!.id
    const bId = useWorkPanelStore.getState().tabs[1]!.id
    useWorkPanelStore.getState().closeTab(bId) // 关 active
    const s = useWorkPanelStore.getState()
    expect(s.tabs).toHaveLength(1)
    expect(s.activeTabId).toBe(aId)
    expect(s.addressInput).toBe('https://a.com')
  })

  it('关闭不存在的 tab id:no-op', () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    const before = useWorkPanelStore.getState()
    useWorkPanelStore.getState().closeTab('nonexistent')
    const after = useWorkPanelStore.getState()
    expect(after.tabs).toEqual(before.tabs)
    expect(after.activeTabId).toBe(before.activeTabId)
  })
})

describe('useWorkPanelStore - reorderTabs(P4++ 核心)', () => {
  beforeEach(() => resetStore())

  it('基本重排:把第一个移到第三个位置', () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    useWorkPanelStore.getState().newTab('https://b.com')
    useWorkPanelStore.getState().newTab('https://c.com')
    const [a, b, c] = useWorkPanelStore.getState().tabs
    useWorkPanelStore.getState().reorderTabs(a!.id, c!.id)
    expect(useWorkPanelStore.getState().tabs.map((t) => t.id)).toEqual([b!.id, c!.id, a!.id])
  })

  it('同 id no-op', () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    useWorkPanelStore.getState().newTab('https://b.com')
    const [a, b] = useWorkPanelStore.getState().tabs
    useWorkPanelStore.getState().reorderTabs(a!.id, a!.id)
    expect(useWorkPanelStore.getState().tabs.map((t) => t.id)).toEqual([a!.id, b!.id])
  })

  it('fromId 不存在 no-op', () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    const a = useWorkPanelStore.getState().tabs[0]!
    useWorkPanelStore.getState().reorderTabs('nonexistent', a.id)
    expect(useWorkPanelStore.getState().tabs.map((t) => t.id)).toEqual([a.id])
  })

  it('toId 不存在 no-op', () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    const a = useWorkPanelStore.getState().tabs[0]!
    useWorkPanelStore.getState().reorderTabs(a.id, 'nonexistent')
    expect(useWorkPanelStore.getState().tabs.map((t) => t.id)).toEqual([a.id])
  })

  it('重排不改变 activeTabId(用户拖完仍看着当前页)', () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    useWorkPanelStore.getState().newTab('https://b.com')
    useWorkPanelStore.getState().newTab('https://c.com')
    const [a, b, c] = useWorkPanelStore.getState().tabs
    useWorkPanelStore.getState().setActiveTab(b!.id) // 当前在 b
    useWorkPanelStore.getState().reorderTabs(a!.id, c!.id)
    expect(useWorkPanelStore.getState().activeTabId).toBe(b!.id)
  })

  it('向后拖(右移):a→c 位置后,b 升到 idx 0', () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    useWorkPanelStore.getState().newTab('https://b.com')
    useWorkPanelStore.getState().newTab('https://c.com')
    const [a, , c] = useWorkPanelStore.getState().tabs
    useWorkPanelStore.getState().reorderTabs(a!.id, c!.id)
    expect(useWorkPanelStore.getState().tabs.map((t) => t.url)).toEqual([
      'https://b.com',
      'https://c.com',
      'https://a.com',
    ])
  })

  it('向前拖(左移):c→a 位置后', () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    useWorkPanelStore.getState().newTab('https://b.com')
    useWorkPanelStore.getState().newTab('https://c.com')
    const [a, , c] = useWorkPanelStore.getState().tabs
    useWorkPanelStore.getState().reorderTabs(c!.id, a!.id)
    expect(useWorkPanelStore.getState().tabs.map((t) => t.url)).toEqual([
      'https://c.com',
      'https://a.com',
      'https://b.com',
    ])
  })
})

describe('useWorkPanelStore - reorderTabs position(P4-5)', () => {
  beforeEach(() => resetStore())

  it("position='before':a 移到 c 之前 → [b, a, c]", () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    useWorkPanelStore.getState().newTab('https://b.com')
    useWorkPanelStore.getState().newTab('https://c.com')
    const [a, , c] = useWorkPanelStore.getState().tabs
    useWorkPanelStore.getState().reorderTabs(a!.id, c!.id, 'before')
    expect(useWorkPanelStore.getState().tabs.map((t) => t.url)).toEqual([
      'https://b.com',
      'https://a.com',
      'https://c.com',
    ])
  })

  it("position='before':c 移到 a 之前 → [c, a, b]", () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    useWorkPanelStore.getState().newTab('https://b.com')
    useWorkPanelStore.getState().newTab('https://c.com')
    const [a, , c] = useWorkPanelStore.getState().tabs
    useWorkPanelStore.getState().reorderTabs(c!.id, a!.id, 'before')
    expect(useWorkPanelStore.getState().tabs.map((t) => t.url)).toEqual([
      'https://c.com',
      'https://a.com',
      'https://b.com',
    ])
  })

  it("position='before':相邻原位 no-op(a 在 b 前 → a 移到 b 之前不变化)", () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    useWorkPanelStore.getState().newTab('https://b.com')
    const [a, b] = useWorkPanelStore.getState().tabs
    useWorkPanelStore.getState().reorderTabs(a!.id, b!.id, 'before')
    expect(useWorkPanelStore.getState().tabs.map((t) => t.id)).toEqual([a!.id, b!.id])
  })

  it("position='after':相邻原位 no-op(b 在 a 后 → b 移到 a 之后不变化)", () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    useWorkPanelStore.getState().newTab('https://b.com')
    const [a, b] = useWorkPanelStore.getState().tabs
    useWorkPanelStore.getState().reorderTabs(b!.id, a!.id, 'after')
    expect(useWorkPanelStore.getState().tabs.map((t) => t.id)).toEqual([a!.id, b!.id])
  })

  it("position='before' 不改变 activeTabId", () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    useWorkPanelStore.getState().newTab('https://b.com')
    useWorkPanelStore.getState().newTab('https://c.com')
    const [a, b, c] = useWorkPanelStore.getState().tabs
    useWorkPanelStore.getState().setActiveTab(b!.id)
    useWorkPanelStore.getState().reorderTabs(a!.id, c!.id, 'before')
    expect(useWorkPanelStore.getState().activeTabId).toBe(b!.id)
  })
})

describe('useWorkPanelStore - 持久化(P4-1 验证)', () => {
  beforeEach(() => {
    localStorage.clear()
    useWorkPanelStore.setState({
      tabs: [],
      activeTabId: null,
      favorites: [],
      recentUrls: [],
      width: WORK_PANEL_DEFAULT_WIDTH,
    })
  })

  /**
   * 经 store 自己的 persist storage 读回落盘内容,而不是去localStorage 掏字面量。
   *
   * 2026-10-06(D48 同批收口):桌面端这条persist 已改走加密装载层,盘上不再是明文 JSON
   * (见 ../../../lib/chat-persist-crypto.ts 的 createWorkPanelPersistStorage),
   *故"盘上是明文 JSON"不再是本 store 的不变量 —— 只有**"经这层读回来的状态对"**才是。
   * 本文件是 jsdom(浏览器路径),读回来的仍是明文;桌面端读回来的是解开的信封,
   * 但两条路径下 `getItem` 的契约都是 `{state, version}` —— 断言因此与存储形态解耦。
   * 浏览器路径"盘上就是明文"这一条由 lib/__tests__/work-panel-persist-encryption.test.ts
   * 的「要求1」组单独锁住,两处互补不重叠。
   */
  async function readPersisted(): Promise<{
    state: {
      tabs: { url: string; state: Record<string, unknown> }[]
      [k: string]: unknown
    }
  } | null> {
    const storage = useWorkPanelStore.persist.getOptions().storage
    if (!storage) throw new Error('persist storage 缺失(接线被改坏了)')
    return (await storage.getItem('ihui-work-panel')) as never
  }

  it('reorderTabs 写回持久层(读回来顺序保持)', async () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    useWorkPanelStore.getState().newTab('https://b.com')
    useWorkPanelStore.getState().newTab('https://c.com')
    const [a, , c] = useWorkPanelStore.getState().tabs
    useWorkPanelStore.getState().reorderTabs(a!.id, c!.id)
    // 给 zustand persist 异步写入一点时间
    await new Promise((r) => setTimeout(r, 10))
    const persisted = await readPersisted()
    expect(persisted).not.toBeNull()
    expect(persisted!.state.tabs.map((t) => t.url)).toEqual([
      'https://b.com',
      'https://c.com',
      'https://a.com',
    ])
  })

  it('持久化时清除 screenshot 大字段', async () => {
    useWorkPanelStore.getState().newTab('https://a.com')
    // 手动塞 screenshot 进 state(模拟 takeScreenshot 完成后)
    useWorkPanelStore.setState((s) => ({
      tabs: s.tabs.map((t) => ({
        ...t,
        state: {
          ...t.state,
          screenshot: 'data:image/png;base64,HUGE_PAYLOAD',
          status: 'screenshot',
        },
      })),
    }))
    await new Promise((r) => setTimeout(r, 10))
    const persisted = await readPersisted()
    expect(persisted).not.toBeNull()
    const tab = persisted!.state.tabs[0]!
    expect(tab.state.screenshot).toBeUndefined()
    expect(tab.state.status).toBe('idle') // 重置回 idle
  })
})

describe('useWorkPanelStore - favorites / history', () => {
  beforeEach(() => resetStore())

  it('addFavorite 重复 url 不会重复添加', () => {
    useWorkPanelStore.getState().addFavorite('https://a.com', 'A')
    useWorkPanelStore.getState().addFavorite('https://a.com', 'A again')
    expect(useWorkPanelStore.getState().favorites).toHaveLength(1)
  })

  it('addFavorite 超过 MAX_FAVORITES=100 截断', () => {
    for (let i = 0; i < 105; i++) {
      useWorkPanelStore.getState().addFavorite(`https://f${i}.com`, `F${i}`)
    }
    expect(useWorkPanelStore.getState().favorites).toHaveLength(100)
  })

  it('removeFavorite 移除指定 url', () => {
    useWorkPanelStore.getState().addFavorite('https://a.com', 'A')
    useWorkPanelStore.getState().addFavorite('https://b.com', 'B')
    useWorkPanelStore.getState().removeFavorite('https://a.com')
    const favs = useWorkPanelStore.getState().favorites
    expect(favs).toHaveLength(1)
    expect(favs[0]?.url).toBe('https://b.com')
  })

  it('navigate 写入 recentUrls,重复 url 移到最前且不重复', () => {
    useWorkPanelStore.getState().navigate('https://a.com', 'user')
    useWorkPanelStore.getState().navigate('https://b.com', 'user')
    useWorkPanelStore.getState().navigate('https://a.com', 'user')
    const recent = useWorkPanelStore.getState().recentUrls
    expect(recent).toHaveLength(2)
    expect(recent[0]?.url).toBe('https://a.com')
    expect(recent[1]?.url).toBe('https://b.com')
  })

  it('recentUrls 超过 MAX_RECENT_URLS=30 截断', () => {
    for (let i = 0; i < 35; i++) {
      useWorkPanelStore.getState().navigate(`https://r${i}.com`, 'user')
    }
    expect(useWorkPanelStore.getState().recentUrls).toHaveLength(30)
  })

  it('clearHistory 清空 recentUrls', () => {
    useWorkPanelStore.getState().navigate('https://a.com', 'user')
    useWorkPanelStore.getState().navigate('https://b.com', 'user')
    useWorkPanelStore.getState().clearHistory()
    expect(useWorkPanelStore.getState().recentUrls).toEqual([])
  })
})

describe('useWorkPanelStore - back / forward / reload / stop', () => {
  beforeEach(() => resetStore())

  it('navigate 多次后 back 回退 historyIndex', () => {
    useWorkPanelStore.getState().navigate('https://a.com', 'user')
    useWorkPanelStore.getState().navigate('https://b.com', 'user')
    useWorkPanelStore.getState().navigate('https://c.com', 'user')
    useWorkPanelStore.getState().back()
    expect(useWorkPanelStore.getState().tabs[0]?.url).toBe('https://b.com')
    useWorkPanelStore.getState().back()
    expect(useWorkPanelStore.getState().tabs[0]?.url).toBe('https://a.com')
  })

  it('back 在 historyIndex=0 时 no-op', () => {
    useWorkPanelStore.getState().navigate('https://a.com', 'user')
    const before = useWorkPanelStore.getState().tabs[0]?.url
    useWorkPanelStore.getState().back()
    expect(useWorkPanelStore.getState().tabs[0]?.url).toBe(before)
  })

  it('forward 推进 historyIndex', () => {
    useWorkPanelStore.getState().navigate('https://a.com', 'user')
    useWorkPanelStore.getState().navigate('https://b.com', 'user')
    useWorkPanelStore.getState().back()
    useWorkPanelStore.getState().forward()
    expect(useWorkPanelStore.getState().tabs[0]?.url).toBe('https://b.com')
  })

  it('navigate 截断前进栈', () => {
    useWorkPanelStore.getState().navigate('https://a.com', 'user')
    useWorkPanelStore.getState().navigate('https://b.com', 'user')
    useWorkPanelStore.getState().back()
    useWorkPanelStore.getState().navigate('https://c.com', 'user')
    useWorkPanelStore.getState().forward() // 应 no-op(前进栈已截断)
    expect(useWorkPanelStore.getState().tabs[0]?.url).toBe('https://c.com')
  })

  it('stop 把 active tab 设为 idle', () => {
    useWorkPanelStore.getState().navigate('https://a.com', 'user')
    useWorkPanelStore.getState().stop()
    expect(useWorkPanelStore.getState().tabs[0]?.state.status).toBe('idle')
  })
})

describe('useWorkPanelStore - 代理导航历史语义(2026-09-02 fix)', () => {
  beforeEach(() => {
    resetStore()
    // 清掉 mock 调用记录(navigate 的 probeEmbed),proxy back 断言"不触发重探测"用
    vi.mocked(probeEmbed).mockClear()
  })

  /** 直接播种一条已加载 tab(绕过 loadUrl,避免 navigate 的 iframe 路径干扰) */
  function seed(history: string[], historyIndex: number, mode: 'proxy' | 'iframe' = 'proxy') {
    const url = history[historyIndex] ?? history[history.length - 1] ?? ''
    useWorkPanelStore.setState({
      open: true,
      addressInput: url,
      activeTabId: 'tab-seed',
      tabs: [
        {
          id: 'tab-seed',
          type: 'browser' as const,
          title: url,
          url,
          history,
          historyIndex,
          state: {
            status: 'loaded' as const,
            url,
            mode,
            ...(mode === 'proxy'
              ? { proxyUrl: `/api/embed-proxy/raw?url=${encodeURIComponent(url)}` }
              : {}),
          },
          closable: true,
          createdAt: 1,
          updatedAt: 1,
        },
      ],
    })
  }

  const tab = () => useWorkPanelStore.getState().tabs[0]!

  it('loaded 广播(302 落点)修正当前条目为真实 URL,不压栈', () => {
    seed(['https://a.com/', 'https://iana.org/domains/example'], 1)
    useWorkPanelStore
      .getState()
      .onEmbedNavigation('http://www.iana.org/help/example-domains', '落点标题', 'loaded')
    expect(tab().url).toBe('http://www.iana.org/help/example-domains')
    expect(tab().history).toEqual(['https://a.com/', 'http://www.iana.org/help/example-domains'])
    expect(tab().historyIndex).toBe(1) // 长度不变,只替换
    expect(tab().title).toBe('落点标题')
    expect(tab().state.status).toBe('loaded')
    expect(useWorkPanelStore.getState().addressInput).toBe(
      'http://www.iana.org/help/example-domains',
    )
  })

  it('loaded 广播同 URL(初次加载/无重定向)只同步 title,历史不变', () => {
    seed(['https://a.com/', 'https://b.com'], 1)
    useWorkPanelStore.getState().onEmbedNavigation('https://b.com', 'B 站标题', 'loaded')
    expect(tab().history).toEqual(['https://a.com/', 'https://b.com'])
    expect(tab().historyIndex).toBe(1)
    expect(tab().url).toBe('https://b.com')
    expect(tab().title).toBe('B 站标题')
  })

  it('nav 广播(链接点击)截断前进栈压入新条目,状态 loading', () => {
    seed(['https://a.com', 'https://b.com', 'https://c.com'], 1) // 有前进栈
    useWorkPanelStore.getState().onEmbedNavigation('https://d.com', undefined, 'nav')
    expect(tab().history).toEqual(['https://a.com', 'https://b.com', 'https://d.com'])
    expect(tab().historyIndex).toBe(2)
    expect(tab().url).toBe('https://d.com')
    expect(tab().state.status).toBe('loading') // 落点 loaded 会再清回 loaded
  })

  it('点击后重定向回上一页 → loaded 合并当前条目,不产生 [.., A, A]', () => {
    seed(['https://a.com', 'https://b.com'], 1)
    useWorkPanelStore.getState().onEmbedNavigation('https://c.com', undefined, 'nav')
    expect(tab().history).toEqual(['https://a.com', 'https://b.com', 'https://c.com'])
    useWorkPanelStore.getState().onEmbedNavigation('https://b.com', undefined, 'loaded')
    expect(tab().history).toEqual(['https://a.com', 'https://b.com'])
    expect(tab().historyIndex).toBe(1)
    expect(tab().url).toBe('https://b.com')
  })

  it('proxy 模式 back 保持代理通道(换 proxyUrl),不回落 iframe + 重探测', () => {
    seed(['https://a.com', 'https://b.com'], 1, 'proxy')
    useWorkPanelStore.getState().back()
    const t = tab()
    expect(t.url).toBe('https://a.com')
    expect(t.historyIndex).toBe(0)
    expect(t.state.mode).toBe('proxy')
    expect(t.state.proxyUrl).toBe('/api/embed-proxy/raw?url=https%3A%2F%2Fa.com')
    expect(t.state.status).toBe('loading')
    expect(useWorkPanelStore.getState().addressInput).toBe('https://a.com')
    expect(probeEmbed).not.toHaveBeenCalled() // 未走 loadUrl 重探测
  })

  it('proxy 模式 forward 保持代理通道', () => {
    seed(['https://a.com', 'https://b.com'], 0, 'proxy')
    useWorkPanelStore.getState().forward()
    const t = tab()
    expect(t.url).toBe('https://b.com')
    expect(t.historyIndex).toBe(1)
    expect(t.state.mode).toBe('proxy')
    expect(t.state.proxyUrl).toBe('/api/embed-proxy/raw?url=https%3A%2F%2Fb.com')
    expect(probeEmbed).not.toHaveBeenCalled()
  })

  it('proxy back 在 historyIndex=0 时 no-op', () => {
    seed(['https://a.com'], 0, 'proxy')
    useWorkPanelStore.getState().back()
    expect(tab().historyIndex).toBe(0)
    expect(tab().url).toBe('https://a.com')
  })

  it('navigate 重复提交当前 URL 不压重复条目(截断前进栈)', () => {
    useWorkPanelStore.getState().navigate('https://a.com', 'user')
    useWorkPanelStore.getState().navigate('https://b.com', 'user')
    useWorkPanelStore.getState().back() // idx 回 0
    useWorkPanelStore.getState().navigate('https://a.com', 'user') // 与当前相同
    expect(useWorkPanelStore.getState().tabs[0]?.history).toEqual(['https://a.com'])
    expect(useWorkPanelStore.getState().tabs[0]?.historyIndex).toBe(0)
    expect(useWorkPanelStore.getState().tabs[0]?.url).toBe('https://a.com')
  })

  it('proxy 模式 reload 保持代理通道(带 cache-buster,不回落 iframe 重探测)', () => {
    seed(['https://a.com', 'https://b.com'], 1, 'proxy')
    useWorkPanelStore.getState().reload()
    const t = tab()
    expect(t.state.mode).toBe('proxy')
    expect(t.state.status).toBe('loading')
    expect(t.state.proxyUrl).toContain('/api/embed-proxy/raw?url=https%3A%2F%2Fb.com')
    expect(t.state.proxyUrl).toMatch(/&_ihui_reload=\d+$/)
    expect(t.url).toBe('https://b.com') // 不动 tab.url / 历史
    expect(t.historyIndex).toBe(1)
    expect(probeEmbed).not.toHaveBeenCalled()
  })
})

describe('useWorkPanelStore - 工作面内停靠画中画', () => {
  beforeEach(() => resetStore())

  it('openPipSession 打开 pip tab 并绑定 Browser Hub session', () => {
    useWorkPanelStore.getState().openPipSession('sess-1', 'https://example.com', '示例')
    const s = useWorkPanelStore.getState()
    expect(s.open).toBe(true)
    expect(s.tabs).toHaveLength(1)
    expect(s.tabs[0]?.state.mode).toBe('pip')
    expect(s.tabs[0]?.state.sessionId).toBe('sess-1')
    expect(s.tabs[0]?.url).toBe('https://example.com')
    expect(s.activeTabId).toBe(s.tabs[0]?.id)
  })

  it('同一 session 重复停靠只聚焦原 tab,不复制 MJPEG 连接', () => {
    useWorkPanelStore.getState().openPipSession('sess-1', 'https://example.com', '示例')
    const firstId = useWorkPanelStore.getState().tabs[0]?.id
    useWorkPanelStore.getState().openPipSession('sess-1', 'https://example.com', '示例')
    const s = useWorkPanelStore.getState()
    expect(s.tabs).toHaveLength(1)
    expect(s.activeTabId).toBe(firstId)
  })

  it('多会话逐个停靠后每个会话一个 pip tab,最后聚焦最早那个', () => {
    const ids = ['sess-a', 'sess-b', 'sess-c']
    ids.forEach((id, i) => {
      useWorkPanelStore.getState().openPipSession(id, `https://e${i}.example`, `会话 ${i}`)
    })
    useWorkPanelStore.getState().openPipSession(ids[0]!, 'https://e0.example', '会话 0')
    const s = useWorkPanelStore.getState()
    expect(s.tabs).toHaveLength(3)
    expect(s.tabs.map((tab) => tab.state.sessionId)).toEqual(ids)
    expect(s.activeTabId).toBe(s.tabs[0]?.id)
  })
})

describe('useWorkPanelStore - 多会话同屏墙', () => {
  beforeEach(() => resetStore())

  it('openPipWall 只建一个 tab,里面绑定多个会话', () => {
    useWorkPanelStore.getState().openPipWall(
      [
        { sessionId: 'sess-a', url: 'https://a.example', title: 'A' },
        { sessionId: 'sess-b', url: 'https://b.example', title: 'B' },
        { sessionId: 'sess-c', url: 'https://c.example', title: 'C' },
      ],
      '多会话同屏',
    )
    const s = useWorkPanelStore.getState()
    expect(s.open).toBe(true)
    expect(s.tabs).toHaveLength(1)
    expect(s.tabs[0]?.state.mode).toBe('pip-wall')
    expect(s.tabs[0]?.title).toBe('多会话同屏')
    expect(s.tabs[0]?.state.pipSessions?.map((x) => x.sessionId)).toEqual([
      'sess-a',
      'sess-b',
      'sess-c',
    ])
    expect(s.activeTabId).toBe(s.tabs[0]?.id)
  })

  it('重复 openPipWall 复用同一墙 tab,只替换会话列表', () => {
    useWorkPanelStore.getState().openPipWall([
      { sessionId: 'sess-a', url: 'https://a.example' },
      { sessionId: 'sess-b', url: 'https://b.example' },
    ])
    const firstId = useWorkPanelStore.getState().tabs[0]?.id
    useWorkPanelStore.getState().openPipWall([{ sessionId: 'sess-c', url: 'https://c.example' }])
    const s = useWorkPanelStore.getState()
    expect(s.tabs).toHaveLength(1)
    expect(s.activeTabId).toBe(firstId)
    expect(s.tabs[0]?.state.pipSessions?.map((x) => x.sessionId)).toEqual(['sess-c'])
  })

  it('openPipWall 去重并只保留最近 6 路', () => {
    const sessions = Array.from({ length: 8 }, (_, i) => ({
      sessionId: `sess-${i}`,
      url: `https://e${i}.example`,
    }))
    useWorkPanelStore.getState().openPipWall([...sessions, sessions[0]!])
    const wall = useWorkPanelStore.getState().tabs[0]?.state.pipSessions ?? []
    expect(wall).toHaveLength(6)
    expect(wall.map((x) => x.sessionId)).toEqual([
      'sess-2',
      'sess-3',
      'sess-4',
      'sess-5',
      'sess-6',
      'sess-7',
    ])
  })
})

describe('useWorkPanelStore - 窗口尺寸', () => {
  beforeEach(() => resetStore())

  it('setWidth 在 [MIN, MAX] 范围内', () => {
    useWorkPanelStore.getState().setWidth(100)
    expect(useWorkPanelStore.getState().width).toBe(320) // 强制到 MIN
    useWorkPanelStore.getState().setWidth(99999)
    expect(useWorkPanelStore.getState().width).toBe(900) // 强制到 MAX
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
