// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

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

import { MasterIdentityHeader } from '../MasterIdentityHeader'
import { isTopOverlay, pushOverlay } from '@/lib/overlay-stack'
import { __resetOverlayStack } from '@ihui/ui-react'

afterEach(() => {
  cleanup()
  __resetOverlayStack()
})

function renderHeader(overrides: Partial<Parameters<typeof MasterIdentityHeader>[0]> = {}) {
  const onRename = vi.fn().mockResolvedValue(undefined)
  const onReset = vi.fn().mockResolvedValue(undefined)
  render(<MasterIdentityHeader name="总管" onRename={onRename} onReset={onReset} {...overrides} />)
  return { onRename, onReset }
}

describe('MasterIdentityHeader', () => {
  it('显示默认名与职责说明', () => {
    renderHeader()
    expect(screen.getByRole('heading', { name: '总管' })).toBeTruthy()
    expect(screen.getByText('跟进你的所有任务')).toBeTruthy()
  })

  it('改名保存后回调真实名字，失败不伪装成功', async () => {
    const { onRename } = renderHeader()
    fireEvent.click(screen.getByRole('button', { name: '重命名' }))
    const input = screen.getByLabelText('总智能体名字')
    fireEvent.change(input, { target: { value: '小度' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))

    await waitFor(() => expect(onRename).toHaveBeenCalledWith('小度'))
    expect(screen.queryByLabelText('总智能体名字')).toBeNull()
  })

  it('中文输入法组字时按回车只确认候选，不提前提交改名', () => {
    const { onRename } = renderHeader()
    fireEvent.click(screen.getByRole('button', { name: '重命名' }))
    const input = screen.getByLabelText('总智能体名字')
    fireEvent.change(input, { target: { value: '小度' } })
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })

    expect(onRename).not.toHaveBeenCalled()
    expect(screen.getByLabelText('总智能体名字')).toBeTruthy()
  })

  it('回调失败时保留编辑态并显示错误', async () => {
    const onRename = vi.fn().mockRejectedValue(new Error('名字只能包含中英文'))
    renderHeader({ onRename })
    fireEvent.click(screen.getByRole('button', { name: '重命名' }))
    fireEvent.change(screen.getByLabelText('总智能体名字'), { target: { value: '小度' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))

    await screen.findByText('名字只能包含中英文')
    expect(screen.getByLabelText('总智能体名字')).toBeTruthy()
  })

  it('点改名弹层外面会自动收起，把输入框收走并把焦点还给重命名按钮', () => {
    renderHeader()
    const renameButton = screen.getByRole('button', { name: '重命名' })
    fireEvent.click(renameButton)
    const input = screen.getByLabelText('总智能体名字')
    expect(document.activeElement).toBe(input)
    expect(renameButton.getAttribute('aria-controls')).toBe('master-identity-rename-dialog')

    fireEvent.pointerDown(document.body)
    expect(screen.queryByLabelText('总智能体名字')).toBeNull()
    expect(renameButton.getAttribute('aria-expanded')).toBe('false')
    expect(renameButton.getAttribute('aria-controls')).toBeNull()
    expect(document.activeElement).toBe(renameButton)
  })

  it('按 Esc 收起改名弹层，并把焦点还给重命名按钮', () => {
    renderHeader()
    const renameButton = screen.getByRole('button', { name: '重命名' })
    fireEvent.click(renameButton)
    const input = screen.getByLabelText('总智能体名字')
    fireEvent.keyDown(input, { key: 'Escape' })

    expect(screen.queryByLabelText('总智能体名字')).toBeNull()
    expect(document.activeElement).toBe(renameButton)
  })

  it('按 Esc 只收起改名弹层，不连带触发底层 AI 面板的 Esc 关闭', () => {
    pushOverlay('ai-side-panel-close')
    const panelEsc = vi.fn()
    const onPanelKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isTopOverlay('ai-side-panel-close')) panelEsc()
    }
    document.addEventListener('keydown', onPanelKeyDown)
    try {
      renderHeader()
      fireEvent.click(screen.getByRole('button', { name: '重命名' }))
      const cancelButton = screen.getByRole('button', { name: '取消' })
      cancelButton.focus()
      fireEvent.keyDown(cancelButton, { key: 'Escape' })

      expect(screen.queryByLabelText('总智能体名字')).toBeNull()
      expect(panelEsc).not.toHaveBeenCalled()
      expect(isTopOverlay('ai-side-panel-close')).toBe(true)
    } finally {
      document.removeEventListener('keydown', onPanelKeyDown)
    }
  })

  it('焦点在弹层里的取消按钮上按 Esc 也能收起并返还焦点', () => {
    renderHeader()
    const renameButton = screen.getByRole('button', { name: '重命名' })
    fireEvent.click(renameButton)
    const cancelButton = screen.getByRole('button', { name: '取消' })
    cancelButton.focus()
    fireEvent.keyDown(cancelButton, { key: 'Escape' })

    expect(screen.queryByLabelText('总智能体名字')).toBeNull()
    expect(document.activeElement).toBe(renameButton)
  })

  it('保存成功后弹层关闭，焦点回到重命名按钮', async () => {
    const { onRename } = renderHeader()
    const renameButton = screen.getByRole('button', { name: '重命名' })
    fireEvent.click(renameButton)
    fireEvent.change(screen.getByLabelText('总智能体名字'), { target: { value: '小度' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))

    await waitFor(() => expect(onRename).toHaveBeenCalledWith('小度'))
    expect(screen.queryByLabelText('总智能体名字')).toBeNull()
    expect(document.activeElement).toBe(renameButton)
  })

  it('Tab 焦点在改名弹层内循环：取消按 Tab 回到输入框，输入框 Shift+Tab 回到取消', () => {
    renderHeader()
    fireEvent.click(screen.getByRole('button', { name: '重命名' }))
    const input = screen.getByLabelText('总智能体名字')
    const cancelButton = screen.getByRole('button', { name: '取消' })

    cancelButton.focus()
    fireEvent.keyDown(cancelButton, { key: 'Tab' })
    expect(document.activeElement).toBe(input)

    fireEvent.keyDown(input, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(cancelButton)
  })

  it('保存中按 Esc 不打断提交，也不把 Esc 漏给底层 AI 面板', async () => {
    let resolveRename!: () => void
    const onRename = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveRename = resolve
        }),
    )
    pushOverlay('ai-side-panel-close')
    const panelEsc = vi.fn()
    const onPanelKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isTopOverlay('ai-side-panel-close')) panelEsc()
    }
    document.addEventListener('keydown', onPanelKeyDown)
    try {
      renderHeader({ onRename })
      fireEvent.click(screen.getByRole('button', { name: '重命名' }))
      const input = screen.getByLabelText('总智能体名字')
      fireEvent.change(input, { target: { value: '小度' } })
      fireEvent.click(screen.getByRole('button', { name: '保存' }))
      expect(onRename).toHaveBeenCalledTimes(1)

      fireEvent.keyDown(input, { key: 'Escape' })
      expect(panelEsc).not.toHaveBeenCalled()
      expect(screen.getByLabelText('总智能体名字')).toBeTruthy()
      expect(isTopOverlay('master-identity-rename')).toBe(true)

      resolveRename()
      await waitFor(() => expect(screen.queryByLabelText('总智能体名字')).toBeNull())
    } finally {
      document.removeEventListener('keydown', onPanelKeyDown)
    }
  })

  it('保存请求未回来时再按回车不会重复提交改名', async () => {
    let resolveRename!: () => void
    const onRename = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveRename = resolve
        }),
    )
    renderHeader({ onRename })
    fireEvent.click(screen.getByRole('button', { name: '重命名' }))
    const input = screen.getByLabelText('总智能体名字')
    fireEvent.change(input, { target: { value: '小度' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(onRename).toHaveBeenCalledTimes(1)
    resolveRename()
    await waitFor(() => expect(screen.queryByLabelText('总智能体名字')).toBeNull())
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
