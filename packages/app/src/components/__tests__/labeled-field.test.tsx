// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LabeledField } from '../LabeledField'
import { getTokens } from '../../theme/tokens'

afterEach(cleanup)

const LIGHT: 'light' = 'light'
const DARK: 'dark' = 'dark'

describe('LabeledField 共享带标签字段', () => {
  it('渲染标签与输入框,输入回调走 onChangeText', () => {
    const onChangeText = vi.fn()
    render(
      <LabeledField
        label="名称"
        colorScheme={LIGHT}
        value=""
        onChangeText={onChangeText}
        placeholder="请输入名称"
      />,
    )
    expect(screen.getByText('名称')).toBeTruthy()
    const input = screen.getByPlaceholderText('请输入名称')
    fireEvent.change(input, { target: { value: '供应商 A' } })
    expect(onChangeText).toHaveBeenCalledWith('供应商 A')
  })

  it('暗色主题输入框底色取统一 inputBg,多行字段带最小高度', () => {
    render(
      <LabeledField
        label="描述"
        colorScheme={DARK}
        value=""
        onChangeText={() => {}}
        placeholder="请输入描述"
        multiline
      />,
    )
    const input = screen.getByPlaceholderText('请输入描述')
    const hex = getTokens('dark').surface.inputBg.replace('#', '')
    const bg =
      'rgb(' +
      parseInt(hex.slice(0, 2), 16) +
      ', ' +
      parseInt(hex.slice(2, 4), 16) +
      ', ' +
      parseInt(hex.slice(4, 6), 16) +
      ')'
    expect(String(input.style.backgroundColor).toLowerCase()).toBe(bg)
    expect(String(input.style.minHeight)).toContain('96')
  })
})
