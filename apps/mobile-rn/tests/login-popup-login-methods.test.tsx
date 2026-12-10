// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 门 285 B 组:LoginPopUp 的 onOneClickLogin / onPasswordLogin / onWebAuthLogin
// 由「仅小程序声明」收口为两端真实现。分别断言三个回调都被真实交互触发并收到入参。
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'

const carrierLogin = vi.fn()
vi.mock('../src/lib/carrier-one-click', () => ({
  carrierLogin: () => carrierLogin(),
  getRecentPhone: () => '',
  CarrierOneClickError: class extends Error {},
}))
vi.mock('../src/i18n', () => ({
  t: (key: string) => key,
  useI18n: () => ({ t: (key: string) => key }),
}))
// TextField 是共享输入框(单源),这里只替成受控 DOM input —— 判据在登录回调,不在它身上
vi.mock('@ihui/rn-app', () => {
  const Input = ({
    placeholder,
    value,
    onChangeText,
  }: {
    placeholder?: string
    value?: string
    onChangeText?: (t: string) => void
  }) =>
    createElement('input', {
      placeholder,
      value,
      onChange: (e: { target: { value: string } }) => onChangeText?.(e.target.value),
    })
  return { TextField: Input, PasswordField: Input }
})
vi.mock('@ihui/ui-native', () => ({
  Tappable: ({ children, onPress }: { children: ReactNode; onPress?: () => void }) => (
    <div onClick={onPress}>{typeof children === 'function' ? (children as unknown as (s: { pressed: boolean }) => ReactNode)({ pressed: false }) : children}</div>
  ),
  // 2026-12-10 补:LogInPopUp 的按钮内加载态已从裸 ActivityIndicator 收到
  // @ihui/ui-native 的 Loading(端内唯一行内加载出口)。这份 mock 是"部分导出",
  // 真实模块有而 mock 里没有的键会让组件渲染直接抛 No "Loading" export。
  // 判定不看 props:本组用例断言的是登录回调,不是转圈外形。
  Loading: () => <div data-testid="ui-loading" />,
}))

import LoginPopUp from '../src/components/LoginPopUp'

describe('LoginPopUp 三种登录方式真消费', () => {
  beforeEach(() => {
    carrierLogin.mockReset()
  })

  it('网页授权入口回调被点击触发', () => {
    const onWebAuthLogin = vi.fn()
    render(<LoginPopUp visible onClose={() => {}} onWebAuthLogin={onWebAuthLogin} />)
    fireEvent.click(screen.getByText('login.webAuthLogin'))
    expect(onWebAuthLogin).toHaveBeenCalledTimes(1)
  })

  it('密码登录:展开两个字段后提交,回调收到账号与密码', async () => {
    const onPasswordLogin = vi.fn().mockResolvedValue(undefined)
    render(<LoginPopUp visible onClose={() => {}} onPasswordLogin={onPasswordLogin} />)
    fireEvent.click(screen.getByText('login.passwordLogin'))
    const inputs = screen.getAllByPlaceholderText(/login\.(account|password)Placeholder/)
    fireEvent.change(inputs[0]!, { target: { value: '13800000000' } })
    fireEvent.change(inputs[1]!, { target: { value: 'secret' } })
    fireEvent.click(screen.getByText('login.login'))
    await waitFor(() => expect(onPasswordLogin).toHaveBeenCalledWith('13800000000', 'secret'))
  })

  it('一键登录:运营商取号结果按 loginCode/phoneCode 回传', async () => {
    carrierLogin.mockResolvedValue({ phone: '13800000000', accessToken: 'carrier-token' })
    const onOneClickLogin = vi.fn().mockResolvedValue(undefined)
    render(<LoginPopUp visible onClose={() => {}} onOneClickLogin={onOneClickLogin} />)
    fireEvent.click(screen.getByText('login.wechatOneClick'))
    await waitFor(() =>
      expect(onOneClickLogin).toHaveBeenCalledWith({
        loginCode: 'carrier-token',
        phoneCode: '13800000000',
      }),
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
