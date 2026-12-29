// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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
  return {
    useTranslations:
      (ns = '') =>
      (key: string) =>
        lookup(ns, key),
  }
})

import { MasterCapabilityMapCard } from '../MasterCapabilityMapCard'

afterEach(() => cleanup())

describe('MasterCapabilityMapCard（Web 总管能力地图说明卡，2026-12-30）', () => {
  it('默认收起，只露一个展开按钮', () => {
    render(<MasterCapabilityMapCard onPrompt={vi.fn()} />)
    expect(screen.getByTestId('master-capability-map-toggle').textContent).toContain('展开能力地图')
    expect(screen.queryByTestId('master-capability-map-list')).toBeNull()
  })

  it('展开后按 6 大能力各给说明与示例，再点收起', () => {
    render(<MasterCapabilityMapCard onPrompt={vi.fn()} />)
    fireEvent.click(screen.getByTestId('master-capability-map-toggle'))
    const list = screen.getByTestId('master-capability-map-list')
    expect(list.textContent).toContain('交付产物')
    expect(list.textContent).toContain('派活组团')
    expect(list.textContent).toContain('运营盘账')
    expect(list.textContent).toContain('定时任务')
    expect(list.textContent).toContain('记忆偏好')
    expect(list.textContent).toContain('追溯记录')
    expect(screen.getAllByTestId(/^master-capability-example-/)).toHaveLength(6)
    fireEvent.click(screen.getByTestId('master-capability-map-toggle'))
    expect(screen.queryByTestId('master-capability-map-list')).toBeNull()
  })

  it('点示例句把完整示例交给发送回调', () => {
    const onPrompt = vi.fn()
    render(<MasterCapabilityMapCard onPrompt={onPrompt} />)
    fireEvent.click(screen.getByTestId('master-capability-map-toggle'))
    fireEvent.click(screen.getByTestId('master-capability-example-deliver'))
    expect(onPrompt).toHaveBeenCalledWith('把今天的会议内容整理成一份 Word 会议纪要')
  })
})
