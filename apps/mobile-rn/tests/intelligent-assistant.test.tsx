// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import { type ReactNode } from 'react'
import { I18nProvider } from '../src/i18n'

vi.mock('react-native', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  const { createElement: h } = await import('react')
  const mk = (name: string) =>
    function MockComp(props: {
      children?: ReactNode
      style?: unknown
      onPress?: () => void
      [k: string]: unknown
    }) {
      const { style, onPress, ...rest } = props
      const mergedStyle = Array.isArray(style)
        ? Object.assign({}, ...(style.filter(Boolean) as Record<string, unknown>[]))
        : style
      return h(name, { ...rest, onClick: onPress, style: mergedStyle }, props.children)
    }
  return {
    ...actual,
    // 主题单例(src/theme/active-tokens.ts)在模块求值时调 Appearance.getColorScheme(),
    // 缺这个导出会让整个测试文件加载失败 ⇒ 该文件的断言一条都不会跑。
    Appearance: { getColorScheme: () => 'light', addChangeListener: () => ({ remove() {} }) },
    DevSettings: { reload: () => {} },
    Platform: { OS: 'ios', Version: 17, select: (o: { ios?: unknown }) => o.ios },
    View: mk('div'),
    Text: mk('span'),
    TouchableOpacity: mk('button'),
    Image: mk('img'),
    StyleSheet: { create: (s: Record<string, unknown>) => s },
  }
})

import IntelligentAssistant from '../src/components/IntelligentAssistant'

const wrapper = ({ children }: { children: ReactNode }) => <I18nProvider>{children}</I18nProvider>

describe('IntelligentAssistant (mobile-rn)', () => {
  it('renders without crashing with default props', () => {
    const { container } = render(<IntelligentAssistant />, { wrapper })
    expect(container).toBeTruthy()
  })

  it('displays an em dash before token quantity loads, and 0 when explicitly zero', () => {
    const { getByText } = render(<IntelligentAssistant />, { wrapper })
    expect(getByText('剩余智汇值')).toBeTruthy()
    // 2026-12-16:未加载 ≠ 余额为零,缺省值用占位符,避免用户误以为积分被清零
    expect(getByText('—')).toBeTruthy()
    expect(() => getByText('0')).toThrow()
  })

  it('displays explicit tokenQuantity=0 as 0', () => {
    const { getByText } = render(<IntelligentAssistant tokenQuantity={0} />, { wrapper })
    expect(getByText('0')).toBeTruthy()
  })

  it('formats token quantity as account integer without 万 suffix', () => {
    const { getByText } = render(<IntelligentAssistant tokenQuantity={15000} />, { wrapper })
    expect(getByText('15000')).toBeTruthy()
  })

  it('shows recharge button when onRecharge is provided', () => {
    const { getByText } = render(<IntelligentAssistant onRecharge={() => {}} />, { wrapper })
    expect(() => getByText('充值')).not.toThrow()
  })

  it('hides recharge button when onRecharge is not provided', () => {
    const { queryByText } = render(<IntelligentAssistant />, { wrapper })
    expect(queryByText('充值')).toBeNull()
  })

  it('renders welcome text', () => {
    const { getByText } = render(<IntelligentAssistant />, { wrapper })
    expect(getByText('Hi, 我是您的AI助手小方')).toBeTruthy()
    expect(getByText('用AI.找AI.学AI到AI智汇社区就够了')).toBeTruthy()
  })

  it('renders floating decoration image when robotImage provided', () => {
    const { container } = render(
      <IntelligentAssistant robotImage="https://example.com/xiaofang.png" />,
      { wrapper },
    )
    const images = container.querySelectorAll('img')
    expect(images.length).toBe(1)
  })

  it('does not render decoration when robotImage is omitted', () => {
    const { container } = render(<IntelligentAssistant />, { wrapper })
    const images = container.querySelectorAll('img')
    expect(images.length).toBe(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
