// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DockQrDialog } from '../dock-qr-dialog'

afterEach(cleanup)

vi.mock('qrcode.react', () => ({
  QRCodeCanvas: React.forwardRef<HTMLCanvasElement, { value: string; title?: string }>(
    function MockQrCanvas({ value, title }, ref) {
      return <canvas ref={ref} data-testid="mock-qr-canvas" data-value={value} aria-label={title} />
    },
  ),
}))

const t = (key: string) => key

describe('DockQrDialog', () => {
  it('renders dialog semantics, url and encoded value, and wires copy/save/close', () => {
    const onCopy = vi.fn(async () => true)
    const onSaveImage = vi.fn(async () => {})
    const onClose = vi.fn()
    const toDataUrl = vi
      .spyOn(HTMLCanvasElement.prototype, 'toDataURL')
      .mockReturnValue('data:image/png;base64,QUJD')

    render(
      <DockQrDialog
        url="https://aizhs.top/share?from=dock"
        title="智汇AI 分享页"
        t={t}
        onCopy={onCopy}
        onSaveImage={onSaveImage}
        onClose={onClose}
      />,
    )

    const dialog = screen.getByRole('dialog', { name: 'qrDialogTitle' })
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(dialog.getAttribute('aria-describedby')).toBe('dock-qr-hint')
    expect(screen.getByTestId('dock-qr-url').textContent).toContain(
      'https://aizhs.top/share?from=dock',
    )
    expect(screen.getByTestId('mock-qr-canvas').getAttribute('data-value')).toBe(
      'https://aizhs.top/share?from=dock',
    )

    fireEvent.click(screen.getByRole('button', { name: 'qrDialogCopyLink' }))
    expect(onCopy).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'qrDialogSaveImage' }))
    expect(toDataUrl).toHaveBeenCalledWith('image/png')
    expect(onSaveImage).toHaveBeenCalledWith('data:image/png;base64,QUJD')

    fireEvent.click(screen.getByRole('button', { name: 'qrDialogClose' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    toDataUrl.mockRestore()
  })
})
