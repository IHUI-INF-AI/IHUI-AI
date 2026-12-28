// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { DockPermissionRequest } from '@/lib/tauri-bridge'
import { DockPermissionPrompt, DockSourceModal } from '../dock-browser-overlays'

const t = (key: string, values?: Record<string, string | number>) => {
  if (key === 'permissionRequestTitle') return `允许此站点使用${values?.permission}？`
  if (key === 'permissionRequestDesc') {
    return `${values?.origin} 请求使用${values?.permission}`
  }
  if (key === 'pageSourceCopied') return '源码已复制'
  return key
}

afterEach(cleanup)

describe('DockPermissionPrompt', () => {
  it('以 alertdialog 暴露标题与说明，焦点进入拒绝按钮并在弹层内闭环', () => {
    const onDecide = vi.fn()
    render(
      <DockPermissionPrompt
        request={
          { id: 'p1', origin: 'https://example.com', kind: 'camera' } as DockPermissionRequest
        }
        permissionLabel="摄像头"
        t={t}
        onDecide={onDecide}
      />,
    )
    const dialog = screen.getByRole('alertdialog', { name: '允许此站点使用摄像头？' })
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    const descId = dialog.getAttribute('aria-describedby')
    expect(descId).toBeTruthy()
    expect(document.getElementById(descId!)?.textContent).toContain('https://example.com')
    const deny = screen.getByRole('button', { name: 'permissionDeny' }) as HTMLButtonElement
    const allowAlways = screen.getByRole('button', { name: 'permissionAllowAlways' })
    expect(document.activeElement).toBe(deny)

    allowAlways.focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(deny)

    fireEvent.click(deny)
    expect(onDecide).toHaveBeenCalledWith('deny')
  })
})

describe('DockSourceModal', () => {
  const renderSource = (onCopy: () => boolean | void | Promise<boolean | void>) => {
    const onClose = vi.fn()
    render(
      <DockSourceModal
        source="<main>hello</main>"
        url="https://example.com"
        t={t}
        onCopy={onCopy}
        onClose={onClose}
      />,
    )
    return { onClose }
  }

  it('复制成功后按钮与读屏状态同步反馈，源码区可聚焦滚动', async () => {
    const onCopy = vi.fn(() => true)
    const { onClose } = renderSource(onCopy)
    expect(screen.getByRole('dialog', { name: 'pageSourceTitle' })).toBeTruthy()
    const source = screen.getByTestId('dock-source-text')
    expect(source.tabIndex).toBe(0)
    expect(source.getAttribute('aria-label')).toBe('pageSourceTitle')

    const copyButton = screen.getByRole('button', { name: 'pageSourceCopy' })
    fireEvent.click(copyButton)
    expect(onCopy).toHaveBeenCalledTimes(1)
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '源码已复制' })).toBeTruthy()
    })
    expect(screen.getByRole('status').textContent).toBe('源码已复制')

    fireEvent.click(screen.getByRole('button', { name: 'pageSourceClose' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('复制失败不伪装成功', async () => {
    renderSource(() => false)
    fireEvent.click(screen.getByRole('button', { name: 'pageSourceCopy' }))
    await Promise.resolve()
    expect(screen.queryByRole('button', { name: '源码已复制' })).toBeNull()
    expect(screen.getByRole('status').textContent).toBe('')
  })
})
