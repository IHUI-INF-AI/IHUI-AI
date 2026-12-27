// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { DockSavedDataPanel } from '../dock-saved-data-panel'

const t = (key: string, values?: Record<string, string | number>): string =>
  ({
    savedDataLoading: '正在读取已保存数据…',
    savedDataRetry: '重试',
    savedDataPasswordsTitle: '已保存的密码',
    savedDataAutofillTitle: '自动填充记录',
    savedDataNoPasswords: '暂无已保存的密码',
    savedDataNoAutofill: '暂无自动填充记录',
    savedDataNoUsername: '未填写用户名',
    savedDataAutofillField: '未命名字段',
    savedDataShowPassword: '查看密码',
    savedDataHidePassword: '隐藏密码',
    savedDataDeletePassword: '删除这条密码',
    savedDataDeleteAutofill: '删除这条自动填充记录',
    savedDataDeleted: '已删除这条记录',
    savedDataActionFailed: `操作失败：${values?.error ?? ''}`,
    savedDataLoadFailed: '读取已保存数据失败',
    savedDataLastUsed: `最近使用：${values?.time ?? ''}`,
    savedDataHint: '提示',
  })[key] ?? key

afterEach(cleanup)

describe('DockSavedDataPanel', () => {
  it('列出已保存密码与自动填充，支持查看密码和逐条删除', async () => {
    const list = vi.fn(async () => ({
      ok: true,
      passwords: [
        {
          id: 7,
          originUrl: 'https://example.com/login',
          username: 'alice',
          lastUsedMs: 1_700_000_000_000,
        },
      ],
      autofill: [{ name: 'email', value: 'alice@example.com', count: 2, lastUsedMs: null }],
    }))
    const reveal = vi.fn(async () => ({ ok: true, password: 'S3cret!' }))
    const deletePassword = vi.fn(async () => null)
    const deleteAutofill = vi.fn(async () => null)

    render(
      <DockSavedDataPanel
        t={t}
        deps={{ list, reveal, deletePassword, deleteAutofill }}
      />,
    )

    expect(await screen.findByText('example.com')).toBeTruthy()
    expect(screen.getByText('alice@example.com')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '查看密码' }))
    await waitFor(() => expect(reveal).toHaveBeenCalledWith(7))
    expect(await screen.findByText('S3cret!')).toBeTruthy()
    expect(screen.getByRole('button', { name: '隐藏密码' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '删除这条密码' }))
    await waitFor(() => expect(deletePassword).toHaveBeenCalledWith(7))
    await waitFor(() => expect(screen.queryByText('example.com')).toBeNull())

    fireEvent.click(screen.getByRole('button', { name: '删除这条自动填充记录' }))
    await waitFor(() => expect(deleteAutofill).toHaveBeenCalledWith('email', 'alice@example.com'))
    await waitFor(() => expect(screen.queryByText('alice@example.com')).toBeNull())
  })

  it('外部批量清理后刷新令牌变化会重新读取资料', async () => {
    const list = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        passwords: [{ id: 1, originUrl: 'https://a.example/login', username: 'alice' }],
        autofill: [],
      })
      .mockResolvedValueOnce({ ok: true, passwords: [], autofill: [] })

    const { rerender } = render(<DockSavedDataPanel t={t} deps={{ list }} refreshToken={0} />)
    expect(await screen.findByText('a.example')).toBeTruthy()

    rerender(<DockSavedDataPanel t={t} deps={{ list }} refreshToken={1} />)
    expect(await screen.findByText('暂无已保存的密码')).toBeTruthy()
    expect(list).toHaveBeenCalledTimes(2)
  })

  it('读取失败时显示错误并支持重试', async () => {
    const list = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, passwords: [], autofill: [], error: '资料库被占用' })
      .mockResolvedValueOnce({ ok: true, passwords: [], autofill: [] })

    render(<DockSavedDataPanel t={t} deps={{ list }} />)

    expect(await screen.findByText(/资料库被占用/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '重试' }))
    expect(await screen.findByText('暂无已保存的密码')).toBeTruthy()
    expect(screen.getByText('暂无自动填充记录')).toBeTruthy()
    expect(list).toHaveBeenCalledTimes(2)
  })
})