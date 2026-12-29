// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// 唯一搜索框已收口到共享 SearchInput（点击展开面板，输入本体在面板里），面板本体由该组件
// 自己的单测覆盖；本文件只验业务筛选行为，故用总管域共用替身（search-input-stub）退化成受控 input。
vi.mock('@ihui/ui-react/search-input', async () => ({
  SearchInput: (await import('./search-input-stub')).SearchInputStub,
}))

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  const nsCache = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  const withNs = (ns: string) => {
    const cached = nsCache.get(ns)
    if (cached) return cached
    const fn = (key: string, values?: Record<string, unknown>) =>
      lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) =>
        values && k in values ? String(values[k]) : m,
      )
    nsCache.set(ns, fn)
    return fn
  }
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})

vi.mock('@ihui/api-client', () => ({
  getMemoryLayers: vi.fn(),
  updateMemoryLayerItem: vi.fn(),
  deleteMemoryLayerItem: vi.fn(),
  listMemoryEntries: vi.fn(),
  deleteMemoryEntry: vi.fn(),
  purgeInternalMemories: vi.fn(),
}))

const authState = vi.hoisted(() => ({ loggedIn: true }))
vi.mock('@/lib/auth-poll-guard', () => ({
  isPollingLoggedIn: () => authState.loggedIn,
  onPollingAuthChange: () => () => {},
}))
vi.mock('@/lib/login-dialog-trigger', () => ({ openLoginDialogOnce: vi.fn() }))

import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import {
  deleteMemoryEntry,
  deleteMemoryLayerItem,
  getMemoryLayers,
  listMemoryEntries,
  purgeInternalMemories,
  updateMemoryLayerItem,
} from '@ihui/api-client'
import { MasterMemoryPanel } from '../MasterMemoryPanel'

const mockLoad = getMemoryLayers as unknown as { mockResolvedValue: (value: unknown) => void }
const mockDelete = deleteMemoryLayerItem as unknown as {
  mockResolvedValue: (value: unknown) => void
}
const mockUpdate = updateMemoryLayerItem as unknown as {
  mockResolvedValue: (value: unknown) => void
}
const mockLegacy = listMemoryEntries as unknown as { mockResolvedValue: (value: unknown) => void }
const mockLegacyDelete = deleteMemoryEntry as unknown as {
  mockResolvedValue: (value: unknown) => void
}
const mockPurge = purgeInternalMemories as unknown as {
  mockResolvedValue: (value: unknown) => void
}

/** 四层固定形态：semantic 2 条（1 条空话）、user 1 条，其余 0。 */
function payload() {
  return {
    success: true,
    data: {
      total: 3,
      noiseCount: 1,
      layers: [
        {
          key: 'semantic',
          label: '语义记忆',
          hint: '从对话里提炼的长期事实与偏好',
          total: 2,
          items: [
            {
              id: 's1',
              text: '用户是李春川',
              importance: 0.7,
              createdAt: '2026-12-17T08:30:00+08:00',
            },
            { id: 's2', text: '没有足够的对话内容可提炼出值得长期记住的用户信息。', noise: true },
          ],
        },
        {
          key: 'episodic',
          label: '情景记忆',
          hint: '过去会话的片段摘要',
          total: 0,
          items: [],
        },
        {
          key: 'procedural',
          label: '程序记忆',
          hint: '工具用法的成功与失败经验',
          total: 0,
          items: [],
        },
        {
          key: 'user',
          label: '用户画像',
          hint: '关于你的结构化画像条目',
          total: 1,
          items: [{ id: 'u1', text: '用户称呼为李总', memoryType: 'preference' }],
        },
      ],
    },
  }
}

beforeEach(() => {
  authState.loggedIn = true
  // 旧库默认空：只有显式设置的用例才有 Redis 条目
  mockLegacy.mockResolvedValue({ success: true, data: { entries: [] } })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('MasterMemoryPanel（真实记忆层）', () => {
  it('按四层展示，计数是整层总数不是截断条数', async () => {
    mockLoad.mockResolvedValue(payload())
    render(<MasterMemoryPanel />)
    expect(await screen.findByText('语义记忆')).toBeTruthy()
    expect(screen.getByText('情景记忆')).toBeTruthy()
    expect(screen.getByText('程序记忆')).toBeTruthy()
    expect(screen.getByText('用户画像')).toBeTruthy()
    expect(screen.getByText('用户是李春川')).toBeTruthy()
    expect(screen.getByText('共 2 条')).toBeTruthy()
    expect(screen.getByText('共 1 条')).toBeTruthy()
  })

  it('引擎记忆条目带记住时间，缺时间的不编造', async () => {
    mockLoad.mockResolvedValue(payload())
    render(<MasterMemoryPanel />)
    const time = await screen.findByText(/记住于/)
    expect(time.tagName).toBe('TIME')
    expect(time.getAttribute('datetime')).toBe('2026-12-17T08:30:00+08:00')
    // user 层 u1 没给 createdAt：整页只应出现一条时间，不能凭空补一个「刚记住」。
    expect(screen.getAllByText(/记住于/)).toHaveLength(1)
  })

  it('四层全空时展示空态说明', async () => {
    const empty = payload()
    empty.data.total = 0
    empty.data.noiseCount = 0
    empty.data.layers.forEach((layer) => {
      layer.total = 0
      layer.items = []
    })
    mockLoad.mockResolvedValue(empty)
    render(<MasterMemoryPanel />)
    expect(await screen.findByText(/总管还没沉淀记忆/)).toBeTruthy()
  })

  it('读取失败时展示错误', async () => {
    mockLoad.mockResolvedValue({ success: false, error: '网络异常' })
    render(<MasterMemoryPanel />)
    expect(await screen.findByText(/读取失败：网络异常/)).toBeTruthy()
  })

  // ── 单条忘记：删除不可恢复，任何一步退化成「点了就删」都算红 ──

  it('点「忘记」只开确认框，不直接发删除', async () => {
    mockLoad.mockResolvedValue(payload())
    render(<MasterMemoryPanel />)
    fireEvent.click(
      await screen.findByLabelText('忘记这条记忆：用户称呼为李总', undefined, { timeout: 5000 }),
    )
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByText('忘记这条用户画像？')).toBeTruthy()
    expect(deleteMemoryLayerItem).not.toHaveBeenCalled()
  })

  it('忘记确认框打开时焦点圈在框内，按 Esc 只收起确认框并把焦点还给忘记按钮', async () => {
    mockLoad.mockResolvedValue(payload())
    render(<MasterMemoryPanel />)
    const forgetButton = await screen.findByLabelText('忘记这条记忆：用户称呼为李总', undefined, {
      timeout: 5000,
    })
    forgetButton.focus()
    fireEvent.click(forgetButton)
    const dialog = screen.getByRole('dialog')
    expect(dialog.contains(document.activeElement)).toBe(true)

    const cancel = screen.getByText('算了')
    const confirm = screen.getByText('确认忘记')
    confirm.focus()
    fireEvent.keyDown(confirm, { key: 'Tab' })
    expect(document.activeElement).toBe(cancel)

    fireEvent.keyDown(cancel, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(deleteMemoryLayerItem).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(forgetButton)
  })

  it('确认后按 layer + id 调 DELETE，并把这一条从列表摘掉、总数减一', async () => {
    mockLoad.mockResolvedValue(payload())
    mockDelete.mockResolvedValue({ success: true, data: { id: 'u1', layer: 'user' } })
    render(<MasterMemoryPanel />)
    fireEvent.click(
      await screen.findByLabelText('忘记这条记忆：用户称呼为李总', undefined, { timeout: 5000 }),
    )
    fireEvent.click(screen.getByText('确认忘记'))

    await waitFor(() => {
      expect(deleteMemoryLayerItem).toHaveBeenCalledWith('user', 'u1')
    })
    await waitFor(() => {
      expect(screen.queryByText('用户称呼为李总')).toBeNull()
    })
    expect(screen.queryByRole('dialog')).toBeNull()
    // 同类层计数跟着减：user 层从 1 → 0（另有 episodic/procedural 两层本来就是暂无）
    expect(screen.getAllByText('暂无').length).toBeGreaterThanOrEqual(1)
    // 其他层不受影响
    expect(screen.getByText('用户是李春川')).toBeTruthy()
  })

  it('取消不发删除请求，条目留在原地', async () => {
    mockLoad.mockResolvedValue(payload())
    render(<MasterMemoryPanel />)
    fireEvent.click(
      await screen.findByLabelText('忘记这条记忆：用户称呼为李总', undefined, { timeout: 5000 }),
    )
    fireEvent.click(screen.getByText('算了'))
    expect(deleteMemoryLayerItem).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('用户称呼为李总')).toBeTruthy()
  })

  it('删除失败时在框里报错，条目不被摘掉', async () => {
    mockLoad.mockResolvedValue(payload())
    mockDelete.mockResolvedValue({ success: false, error: '记忆条目不存在' })
    render(<MasterMemoryPanel />)
    fireEvent.click(
      await screen.findByLabelText('忘记这条记忆：用户称呼为李总', undefined, { timeout: 5000 }),
    )
    fireEvent.click(screen.getByText('确认忘记'))

    expect(await screen.findByText('记忆条目不存在')).toBeTruthy()
    expect(screen.getByRole('dialog')).toBeTruthy()
    // 列表里 1 处 + 确认框正文里 1 处：条目没被摘掉，框也还开着
    expect(screen.getAllByText('用户称呼为李总')).toHaveLength(2)
  })

  // ── 改写记忆：用户亲手修正 AI 记错的内容，保存后原地生效 ──

  it('点改写展开输入框，保存后按 layer + id 调 PATCH 并就地换文本', async () => {
    mockLoad.mockResolvedValue(payload())
    mockUpdate.mockResolvedValue({
      success: true,
      data: { id: 's1', layer: 'semantic', text: '用户是李春川，常住长春', noise: false },
    })
    render(<MasterMemoryPanel />)
    fireEvent.click(await screen.findByLabelText('改写这条记忆：用户是李春川'))
    const field = screen.getByLabelText('记忆内容')
    fireEvent.change(field, { target: { value: '用户是李春川，常住长春' } })
    fireEvent.click(screen.getByText('保存'))

    await waitFor(() => {
      expect(updateMemoryLayerItem).toHaveBeenCalledWith('semantic', 's1', '用户是李春川，常住长春')
    })
    expect(await screen.findByText('用户是李春川，常住长春')).toBeTruthy()
    expect(screen.queryByText('用户是李春川')).toBeNull()
    expect(screen.queryByLabelText('记忆内容')).toBeNull()
  })

  it('改写失败时保留输入框并在原位报错，不吞掉用户刚写的内容', async () => {
    mockLoad.mockResolvedValue(payload())
    mockUpdate.mockResolvedValue({ success: false, error: '记忆条目不存在' })
    render(<MasterMemoryPanel />)
    fireEvent.click(await screen.findByLabelText('改写这条记忆：用户是李春川'))
    const field = screen.getByLabelText('记忆内容') as HTMLTextAreaElement
    fireEvent.change(field, { target: { value: '用户是李春川，常住长春' } })
    fireEvent.click(screen.getByText('保存'))

    expect(await screen.findByText('记忆条目不存在')).toBeTruthy()
    expect((screen.getByLabelText('记忆内容') as HTMLTextAreaElement).value).toBe(
      '用户是李春川，常住长春',
    )
  })

  it('旧库 Redis 条目没有改写入口，只保留忘记', async () => {
    mockLoad.mockResolvedValue(payload())
    mockLegacy.mockResolvedValue({
      success: true,
      data: { entries: [{ id: 'r1', scope: 'user', text: '用户称呼为李总（旧库）' }] },
    })
    render(<MasterMemoryPanel />)
    expect(await screen.findByText('用户称呼为李总（旧库）')).toBeTruthy()
    expect(screen.queryByLabelText('改写这条记忆：用户称呼为李总（旧库）')).toBeNull()
    expect(screen.getByLabelText('忘记这条记忆：用户称呼为李总（旧库）')).toBeTruthy()
  })

  // ── 空话治理（2026-12-13）：不是记忆的内容不许冒充记忆 ──

  it('空话有独立警示条与标记，只按空话 id 清理', async () => {
    mockLoad.mockResolvedValue(payload())
    mockDelete.mockResolvedValue({ success: true, data: { id: 's2', layer: 'semantic' } })
    render(<MasterMemoryPanel />)

    expect(await screen.findByText(/其中 1 条是/)).toBeTruthy()
    expect(screen.getByText('空话')).toBeTruthy()

    fireEvent.click(screen.getByText('清掉'))
    expect(screen.getByText('清掉 1 条空话？')).toBeTruthy()
    fireEvent.click(screen.getByText('确认清掉'))

    await waitFor(() => {
      expect(deleteMemoryLayerItem).toHaveBeenCalledTimes(1)
      expect(deleteMemoryLayerItem).toHaveBeenCalledWith('semantic', 's2')
    })
  })

  // ── 旧库保留（2026-12-13）：换源不等于丢记忆 ──

  it('旧库 Redis 记忆按作用域成组展示，删除走旧接口并带 scope', async () => {
    mockLoad.mockResolvedValue(payload())
    mockLegacy.mockResolvedValue({
      success: true,
      data: { entries: [{ id: 'r1', scope: 'user', text: '用户称呼为李总（旧库）' }] },
    })
    mockLegacyDelete.mockResolvedValue({ success: true, data: { id: 'r1', deleted: true } })
    render(<MasterMemoryPanel />)

    expect(await screen.findByText('旧版 · 用户画像')).toBeTruthy()
    fireEvent.click(
      await screen.findByLabelText('忘记这条记忆：用户称呼为李总（旧库）', undefined, {
        timeout: 5000,
      }),
    )
    expect(screen.getByText('忘记这条旧版 · 用户画像？')).toBeTruthy()
    fireEvent.click(screen.getByText('确认忘记'))

    await waitFor(() => {
      expect(deleteMemoryEntry).toHaveBeenCalledWith('r1', { scope: 'user' })
    })
    await waitFor(() => {
      expect(screen.queryByText('用户称呼为李总（旧库）')).toBeNull()
    })
    // 引擎侧条目不受影响
    expect(screen.getByText('用户称呼为李总')).toBeTruthy()
  })
})

// ── 搜索与展开（2026-12-13）：记忆原子化后条目近两百，
//    不能再「只露 8 条 + 一句『还有 N 条未展开』」——用户看得到数字、点不开内容 ──

/** 13 条语义记忆：超过 perGroupLimit=8，用来验证展开；其中一条含独有关键词，用来验证搜索。 */
function bigPayload() {
  const items = Array.from({ length: 13 }, (_, index) =>
    index === 12
      ? { id: 's12', text: '用户在长春做全栈开发' }
      : { id: `s${index}`, text: `第 ${index} 条普通记忆` },
  )
  return {
    success: true,
    data: {
      total: 13,
      noiseCount: 0,
      layers: [
        {
          key: 'semantic',
          label: '语义记忆',
          hint: '从对话里提炼的长期事实与偏好',
          total: 13,
          items,
        },
        { key: 'episodic', label: '情景记忆', hint: '过去会话的片段摘要', total: 0, items: [] },
        {
          key: 'procedural',
          label: '程序记忆',
          hint: '工具用法的成功与失败经验',
          total: 0,
          items: [],
        },
        { key: 'user', label: '用户画像', hint: '关于你的结构化画像条目', total: 0, items: [] },
      ],
    },
  }
}

describe('搜索与展开', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockDelete.mockResolvedValue({ success: true, data: { id: 'x', layer: 'semantic' } })
    mockLegacyDelete.mockResolvedValue({ success: true, data: { id: 'r', deleted: true } })
  })

  it('关键词搜索只留下命中的那几条', async () => {
    mockLoad.mockResolvedValue(bigPayload())
    mockLegacy.mockResolvedValue({ success: true, data: { entries: [] } })
    render(<MasterMemoryPanel />)

    await waitFor(() => expect(screen.getByText('第 0 条普通记忆')).toBeTruthy())
    fireEvent.change(screen.getByLabelText('搜索记忆'), { target: { value: '长春' } })

    await waitFor(() => expect(screen.queryByText('第 0 条普通记忆')).toBeNull())
    expect(screen.getByText('用户在长春做全栈开发')).toBeTruthy()
  })

  it('展开剩余：13 条默认只露 8 条，点开后能看到第 13 条', async () => {
    mockLoad.mockResolvedValue(bigPayload())
    mockLegacy.mockResolvedValue({ success: true, data: { entries: [] } })
    render(<MasterMemoryPanel />)

    await waitFor(() => expect(screen.getByText('第 0 条普通记忆')).toBeTruthy())
    expect(screen.queryByText('用户在长春做全栈开发')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /展开剩余 5 条/ }))
    await waitFor(() => expect(screen.getByText('用户在长春做全栈开发')).toBeTruthy())
    expect(screen.queryByText(/展开剩余/)).toBeNull()
  })
})

// ── 记忆来源（2026-12-13）：总管说「我记得…」，用户要能回答「我什么时候说的」。
//    真对话给可点的「来自《标题》」入口；评测脚本写进来的必须显式标出来。

/** 三条语义记忆：一条真对话来源、一条评测来源、一条来源不可考。 */
function sourcePayload() {
  return {
    success: true,
    data: {
      total: 3,
      noiseCount: 0,
      internalSourceCount: 1,
      layers: [
        {
          key: 'semantic',
          label: '语义记忆',
          hint: '从对话里提炼的长期事实与偏好',
          total: 3,
          items: [
            {
              id: 's1',
              text: '用户偏好中文回复',
              source: { kind: 'conversation', conversationId: 'conv-1', title: '语言偏好确认' },
            },
            {
              id: 's2',
              text: '测试用例编出来的薪酬事实',
              source: { kind: 'internal' },
            },
            { id: 's3', text: '来源不可考的旧记忆', source: { kind: 'unknown' } },
          ],
        },
        { key: 'episodic', label: '情景记忆', hint: '过去会话的片段摘要', total: 0, items: [] },
        {
          key: 'procedural',
          label: '程序记忆',
          hint: '工具用法的成功与失败经验',
          total: 0,
          items: [],
        },
        { key: 'user', label: '用户画像', hint: '关于你的结构化画像条目', total: 0, items: [] },
      ],
    },
  }
}

describe('记忆来源与评测清理', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockPurge.mockResolvedValue({ success: true, data: { removed: 1 } })
  })

  it('真对话来源显示「来自《标题》」并可点开原对话', async () => {
    mockLoad.mockResolvedValue(sourcePayload())
    mockLegacy.mockResolvedValue({ success: true, data: { entries: [] } })
    render(<MasterMemoryPanel />)

    const link = await screen.findByLabelText('打开记忆来源对话：语言偏好确认')
    expect(link.getAttribute('href')).toBe('/chat?conversationId=conv-1')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(screen.getByText('来自《语言偏好确认》')).toBeTruthy()
  })

  it('评测来源标「评测自检」，来源不可考的不显示来源行', async () => {
    mockLoad.mockResolvedValue(sourcePayload())
    mockLegacy.mockResolvedValue({ success: true, data: { entries: [] } })
    render(<MasterMemoryPanel />)

    await waitFor(() => expect(screen.getByText('测试用例编出来的薪酬事实')).toBeTruthy())
    expect(screen.getByText('评测自检')).toBeTruthy()
    // 第三条 kind=unknown：不臆造来源
    expect(screen.queryByText('来自那次对话')).toBeNull()
  })

  it('面板提示有多少条是跑分写进来的，并可确认后走清理接口', async () => {
    mockLoad.mockResolvedValue(sourcePayload())
    mockLegacy.mockResolvedValue({ success: true, data: { entries: [] } })
    render(<MasterMemoryPanel />)

    await waitFor(() =>
      expect(
        screen.getByText(/有 1 条是跑分\/自检脚本写进来的，不是你说过的话，会干扰对你的判断/),
      ).toBeTruthy(),
    )
    fireEvent.click(screen.getByText('清掉'))
    expect(screen.getByText('清掉 1 条跑分写进来的记忆？')).toBeTruthy()
    fireEvent.click(screen.getByText('确认清掉'))

    await waitFor(() => expect(purgeInternalMemories).toHaveBeenCalledTimes(1))
  })
})

describe('MasterMemoryPanel 游客态', () => {
  it('游客不拉记忆接口，改为引导登录查看总管记忆', () => {
    authState.loggedIn = false
    vi.mocked(openLoginDialogOnce).mockClear()
    const { container } = render(<MasterMemoryPanel />)

    expect(container.textContent).toContain('登录后查看总管记忆')
    expect(container.textContent).not.toContain('总管还没沉淀记忆')
    expect(screen.queryByRole('button', { name: '刷新记忆' })).toBeNull()
    expect(getMemoryLayers).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: '登录查看记忆' }))
    expect(vi.mocked(openLoginDialogOnce)).toHaveBeenCalledWith('/master')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
