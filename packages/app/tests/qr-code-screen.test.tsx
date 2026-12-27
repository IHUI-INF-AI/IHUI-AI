// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 二维码共享屏回归锁:
 *  ① 邀请码必须带「邀请码」标签，任何端不得再裸奔一窜字母数字;
 *  ② 平台注入 onCopyCode 时必须有可点击的复制按钮，点击回调到平台;
 *  ③ 平台传入自定义标签时按自定义标签展示。
 */
import { createElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'

vi.mock('react-native', () => {
  const el = (tag: string) => (p: Record<string, unknown>) => {
    const { style: _style, children, onPress, ...rest } = p
    const dom: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(rest)) {
      if (k.startsWith('accessibility') || k === 'testID') {
        dom[k === 'testID' ? 'data-testid' : k] = v as never
      }
    }
    if (typeof onPress === 'function') dom.onClick = onPress
    return createElement(tag, dom, children as never)
  }
  return {
    useColorScheme: () => 'light',
    View: el('div'),
    Text: el('span'),
    Pressable: el('button'),
    ScrollView: el('div'),
    FlatList: () => null,
    StyleSheet: { create: <T,>(s: T) => s, flatten: (s: unknown) => s },
  }
})

vi.mock('../src/components/BackChevron', () => ({
  BackChevron: ({ onPress }: { onPress?: () => void }) =>
    createElement('button', { onClick: onPress, 'data-back': '' }, 'back'),
}))

vi.mock('../src/components/ScreenStates', () => ({
  EmptyState: ({ title }: { title?: string }) =>
    createElement('div', { 'data-test': 'empty' }, title),
  ErrorState: ({ message }: { message?: string }) =>
    createElement('div', { 'data-test': 'error' }, message),
  ScreenSkeleton: () => createElement('div', { 'data-test': 'skeleton' }),
}))

import { QrCodeScreen } from '../src/features/qr-code/QrCodeScreen'

const t = ((key: string) => key) as never

afterEach(cleanup)

describe('QrCodeScreen 邀请码可理解与可复制', () => {
  it('缺省也渲染「邀请码」标签、裸码与复制按钮，点击复制回调到平台', () => {
    const onCopyCode = vi.fn()
    const { container } = render(
      createElement(QrCodeScreen, {
        t,
        info: {
          content: 'IHUI-QR',
          url: '/sso/register?inviteCode=30763d9f',
          inviteCode: '30763d9f',
        },
        loading: false,
        error: '',
        onShare: vi.fn(),
        onCopyCode,
        onBack: vi.fn(),
      }),
    )
    expect(container.textContent).toContain('qrCode.inviteCode')
    expect(container.textContent).toContain('30763d9f')
    expect(container.textContent).toContain('qrCode.copyCode')
    const copyBtn = [...container.querySelectorAll('button')].find(
      (b) => b.textContent === 'qrCode.copyCode',
    )
    expect(copyBtn).toBeTruthy()
    fireEvent.click(copyBtn as HTMLButtonElement)
    expect(onCopyCode).toHaveBeenCalledTimes(1)
  })

  it('平台传入自定义标签时按自定义标签展示', () => {
    const { container } = render(
      createElement(QrCodeScreen, {
        t,
        info: { content: 'IHUI-QR', url: '/sso/register?inviteCode=AB12CD', inviteCode: 'AB12CD' },
        loading: false,
        error: '',
        onShare: vi.fn(),
        onBack: vi.fn(),
        codeLabel: '我的邀请码',
      }),
    )
    expect(container.textContent).toContain('我的邀请码')
    expect(container.textContent).toContain('AB12CD')
    expect(container.textContent).not.toContain('qrCode.inviteCode')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
