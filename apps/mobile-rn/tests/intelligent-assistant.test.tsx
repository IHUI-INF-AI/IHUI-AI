// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { act, render } from '@testing-library/react'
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
      // RN 的 Image 用 source={{ uri }};DOM 的 img 只认 src,不映射会让 url 断言落空
      const imgExtra: Record<string, unknown> = {}
      if (name === 'img' && rest.source && typeof rest.source === 'object') {
        const uri = (rest.source as { uri?: unknown }).uri
        if (typeof uri === 'string') imgExtra.src = uri
        delete rest.source
      }
      return h(name, { ...rest, ...imgExtra, onClick: onPress, style: mergedStyle }, props.children)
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
import { LaunchRevealContext } from '../src/context/LaunchRevealContext'

const wrapper = ({ children }: { children: ReactNode }) => <I18nProvider>{children}</I18nProvider>

describe('IntelligentAssistant (mobile-rn)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.clearAllTimers()
    vi.useRealTimers()
  })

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

  it('formats token quantity >= 10000 as "万" after the entry count-up', () => {
    const { getByText, queryByText, rerender } = render(
      <IntelligentAssistant tokenQuantity={15000} />,
      { wrapper },
    )
    // 2026-12-24 方案 A:入场先 0.0万 滚动，约 0.8 秒后落位到实际余额
    expect(getByText('0.0万')).toBeTruthy()
    expect(queryByText('1.5万')).toBeNull()
    act(() => {
      vi.advanceTimersByTime(900)
    })
    expect(getByText('1.5万')).toBeTruthy()
    // 刷新为同形数字时逐位滚动，不瞬间跳字
    rerender(<IntelligentAssistant tokenQuantity={22600} />)
    expect(queryByText('2.3万')).toBeNull()
    act(() => {
      vi.advanceTimersByTime(700)
    })
    expect(getByText('2.3万')).toBeTruthy()
  })

  it('counts up on first load, then rolls digits on balance refresh', () => {
    const { container, getByText, queryByText, rerender } = render(
      <IntelligentAssistant tokenQuantity={501000} />,
      { wrapper },
    )
    expect(container.textContent).toContain('0.0万')
    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(queryByText('50.1万')).toBeNull()
    act(() => {
      vi.advanceTimersByTime(500)
    })
    expect(getByText('50.1万')).toBeTruthy()

    rerender(<IntelligentAssistant tokenQuantity={586000} />)
    // 滚动进行中：旧值已收起，目标值尚未落位
    expect(queryByText('50.1万')).toBeNull()
    expect(queryByText('58.6万')).toBeNull()
    act(() => {
      vi.advanceTimersByTime(700)
    })
    expect(getByText('58.6万')).toBeTruthy()
  })

  it('holds the entry count-up until the launch screen has fully faded out', () => {
    const screen = (revealed: boolean) => (
      <LaunchRevealContext.Provider value={revealed}>
        <IntelligentAssistant tokenQuantity={501000} />
      </LaunchRevealContext.Provider>
    )
    const { getByText, queryByText, rerender } = render(screen(false), { wrapper })
    // 启动屏仍在遮挡：即使数据早已返回、等待超过入场时长，也停在起跑线不偷跑
    act(() => {
      vi.advanceTimersByTime(1200)
    })
    expect(getByText('0.0万')).toBeTruthy()
    expect(queryByText('50.1万')).toBeNull()
    // 启动屏淡出完成：从 0 开始完整播 0.8 秒入场滚动
    rerender(screen(true))
    expect(getByText('0.0万')).toBeTruthy()
    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(queryByText('50.1万')).toBeNull()
    act(() => {
      vi.advanceTimersByTime(500)
    })
    expect(getByText('50.1万')).toBeTruthy()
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
    expect(getByText('小方 · AI 助手')).toBeTruthy()
    expect(getByText('Hi，我是小方')).toBeTruthy()
    expect(getByText('找 AI · 学 AI · 用 AI')).toBeTruthy()
    expect(getByText('都在智汇社区')).toBeTruthy()
  })

  it('renders official waving xiaofang mascot by default', () => {
    const { container } = render(<IntelligentAssistant />, { wrapper })
    const images = container.querySelectorAll('img')
    expect(images.length).toBe(1)
    expect(container.innerHTML).toContain('xiaofang-assets/xiaofang-wave-still.webp')
  })

  it('uses robotImage override when provided', () => {
    const { container } = render(
      <IntelligentAssistant robotImage="https://example.com/xiaofang.png" />,
      { wrapper },
    )
    const images = container.querySelectorAll('img')
    expect(images.length).toBe(1)
    expect(container.innerHTML).toContain('example.com/xiaofang.png')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
