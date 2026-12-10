// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@ihui/api-client', () => ({ listMemoryEntries: vi.fn(), deleteMemoryEntry: vi.fn() }))

import { deleteMemoryEntry, listMemoryEntries } from '@ihui/api-client'
import { MasterMemoryPanel } from '../MasterMemoryPanel'

const mockLoad = listMemoryEntries as unknown as { mockResolvedValue: (value: unknown) => void }
const mockDelete = deleteMemoryEntry as unknown as { mockResolvedValue: (value: unknown) => void }

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('MasterMemoryPanel', () => {
  it('按作用域分组展示条目，计数与文本可见', async () => {
    mockLoad.mockResolvedValue({
      success: true,
      data: {
        entries: [
          { id: '1', scope: 'working', text: '用户在推进 O72' },
          { id: '2', scope: 'working', text: '第二条工作记忆' },
          { id: '3', scope: 'semantic', text: '用户是李春川' },
        ],
      },
    })
    render(<MasterMemoryPanel />)
    expect(await screen.findByText('工作记忆')).toBeTruthy()
    expect(screen.getByText('用户在推进 O72')).toBeTruthy()
    expect(screen.getByText('用户是李春川')).toBeTruthy()
    expect(screen.getByText('2 条')).toBeTruthy()
  })

  it('无记忆时展示空态说明', async () => {
    mockLoad.mockResolvedValue({ success: true, data: { entries: [] } })
    render(<MasterMemoryPanel />)
    expect(await screen.findByText(/还没有记住任何内容/)).toBeTruthy()
  })

  it('读取失败时展示错误', async () => {
    mockLoad.mockResolvedValue({ success: false, error: '网络异常' })
    render(<MasterMemoryPanel />)
    expect(await screen.findByText(/读取失败：网络异常/)).toBeTruthy()
  })

  // ── 单条忘记（2026-12-11）：删除不可恢复，任何一步退化成「点了就删」都算红 ──

  it('点「忘记」只开确认框，不直接发删除', async () => {
    mockLoad.mockResolvedValue({
      success: true,
      data: { entries: [{ id: 'mem-1', scope: 'user', text: '用户称呼为李总' }] },
    })
    render(<MasterMemoryPanel />)
    fireEvent.click(
      await screen.findByLabelText('忘记这条记忆：用户称呼为李总', undefined, { timeout: 5000 }),
    )

    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByText('忘记这条记忆？')).toBeTruthy()
    expect(deleteMemoryEntry).not.toHaveBeenCalled()
  })

  it('确认后按 id + scope 调 DELETE，并把这一条从列表摘掉', async () => {
    mockLoad.mockResolvedValue({
      success: true,
      data: {
        entries: [
          { id: 'mem-1', scope: 'user', text: '用户称呼为李总' },
          { id: 'mem-2', scope: 'user', text: '回复永久使用中文' },
        ],
      },
    })
    mockDelete.mockResolvedValue({ success: true, data: { id: 'mem-1', deleted: true } })
    render(<MasterMemoryPanel />)
    fireEvent.click(
      await screen.findByLabelText('忘记这条记忆：用户称呼为李总', undefined, { timeout: 5000 }),
    )
    fireEvent.click(screen.getByText('确认忘记'))

    await waitFor(() => {
      expect(deleteMemoryEntry).toHaveBeenCalledWith('mem-1', { scope: 'user' })
    })
    await waitFor(() => {
      expect(screen.queryByText('用户称呼为李总')).toBeNull()
    })
    expect(screen.queryByRole('dialog')).toBeNull()
    // 另一条不受影响
    expect(screen.getByText('回复永久使用中文')).toBeTruthy()
  })

  it('取消不发删除请求，条目留在原地', async () => {
    mockLoad.mockResolvedValue({
      success: true,
      data: { entries: [{ id: 'mem-1', scope: 'user', text: '用户称呼为李总' }] },
    })
    render(<MasterMemoryPanel />)
    fireEvent.click(
      await screen.findByLabelText('忘记这条记忆：用户称呼为李总', undefined, { timeout: 5000 }),
    )
    fireEvent.click(screen.getByText('算了'))

    expect(deleteMemoryEntry).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('用户称呼为李总')).toBeTruthy()
  })

  it('删除失败时在框里报错，条目不被摘掉', async () => {
    mockLoad.mockResolvedValue({
      success: true,
      data: { entries: [{ id: 'mem-1', scope: 'user', text: '用户称呼为李总' }] },
    })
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
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
