// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ContextLimitAxis from '@/components/chat/context-limit-axis'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

afterEach(() => cleanup())

describe('ContextLimitAxis 上下文档位选择条', () => {
  it('按模型容量渲染档位,默认显示自动容量', () => {
    render(<ContextLimitAxis capacity={128_000} />)
    expect(screen.getByTestId('context-limit-current').textContent).toBe('contextLimitAuto 128K')
    expect(screen.getByTestId('context-limit-8000')).toBeTruthy()
    expect(screen.getByTestId('context-limit-128000')).toBeTruthy()
    expect(screen.queryByTestId('context-limit-200000')).toBeNull()
  })

  it('点选档位回调 token,再点当前档位回到自动', () => {
    const onChange = vi.fn()
    render(<ContextLimitAxis capacity={128_000} onChange={onChange} />)
    fireEvent.click(screen.getByTestId('context-limit-64000'))
    expect(onChange).toHaveBeenCalledWith(64_000)

    onChange.mockClear()
    cleanup()
    render(<ContextLimitAxis capacity={128_000} value={64_000} onChange={onChange} />)
    expect(screen.getByTestId('context-limit-current').textContent).toBe('64K')
    expect(screen.getByTestId('context-limit-knob').style.left).toBe('75%')
    fireEvent.click(screen.getByTestId('context-limit-64000'))
    expect(onChange).toHaveBeenCalledWith(undefined)
  })

  it('支持键盘左右与首尾档切换', () => {
    const onChange = vi.fn()
    render(<ContextLimitAxis capacity={128_000} value={64_000} onChange={onChange} />)
    const track = screen.getByTestId('context-limit-track')
    fireEvent.keyDown(track, { key: 'ArrowLeft' })
    expect(onChange).toHaveBeenCalledWith(32_000)
    onChange.mockClear()
    fireEvent.keyDown(track, { key: 'Home' })
    expect(onChange).toHaveBeenCalledWith(8_000)
    onChange.mockClear()
    fireEvent.keyDown(track, { key: 'End' })
    expect(onChange).toHaveBeenCalledWith(128_000)
  })

  it('旧档位超过当前模型容量时回落自动并提示', () => {
    render(<ContextLimitAxis capacity={128_000} value={512_000} />)
    expect(screen.getByTestId('context-limit-current').textContent).toBe('contextLimitAuto 128K')
    expect(screen.getByTestId('context-limit-outside')).toBeTruthy()
  })
})
