// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 门 285 B 组:LoginPopUp 的 onOneClickLogin / onPasswordLogin / onWebAuthLogin
// 由「仅小程序声明」收口为两端真实现。分别断言三个回调都被真实交互触发并收到入参。
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { createElement, Fragment, type ReactNode } from 'react'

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
  return {
    TextField: Input,
    PasswordField: Input,
    InputShellProvider: ({ children }: { children?: ReactNode }) =>
      createElement(Fragment, null, children),
    useWrapFocus: () => ({
      focused: false,
      onFocus: () => {},
      onBlur: () => {},
      focusBorder: {},
      spread: {},
    }),
    ErrorToast: ({ message }: { message?: string }) => createElement('div', null, message ?? null),
    FieldError: ({ message }: { message?: string }) => createElement('div', null, message ?? null),
  }
})
vi.mock('@ihui/ui-native', () => ({
  // 2026-12-15:徽标单源(badgeBox/badgeTextStyle + 三档几何)同属 ui-native 公共出口。
  // 整包 mock 后缺一枚,徽标一渲染就抛「No "badgeBox" export」。
  badgeBox: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 2, borderRadius: 6 },
  badgeTextStyle: { fontSize: 12, fontWeight: '600' },
  BADGE_PADDING_X: 10,
  BADGE_PADDING_Y: 2,
  BADGE_RADIUS: 6,
  Checkbox: () => null,
  Radio: () => null,
  // 2026-12-17:关闭按钮统一走共享 CloseButton,整包 mock 后需补符号。
  CloseButton: () => null,
  // 2026-12-14:buttonAppearance/buttonForeground 是按钮单一档新增的纯函数出口。
  // 整包 mock 后必须给符号,否则 StyleSheet 里一展开就抛
  // 「No "buttonAppearance" export is defined on the "@ihui/ui-native" mock」。
  buttonAppearance: () => ({
    minHeight: 36,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  }),
  buttonForeground: () => '#000',
  // 2026-12-14:玻璃弹层三件套(弹层遮罩浓度唯一源 modalScrim + Provider/Surface)。
  // 同属 ui-native 公共出口,整包 mock 后缺一枚就在挂载期抛。
  ModalHost: ({ children }: { children?: unknown }) => children,
  ModalPanel: ({ children }: { children?: unknown }) => children,
  modalScrim: () => 'rgba(0,0,0,0.3)',
  // 2026-12-14:按钮基座与同窗弹层宿主同属 ui-native 公共出口。
  // Button 替身保留 children(套件靠文字找按钮)与 onPress(点击要能触发业务),
  // 渲染成带 onClick 的元素;写成 () => null 会把按钮文字一起吞掉。
  Button: (props: { children?: unknown; onPress?: () => void; disabled?: boolean }) =>
    createElement(
      'div',
      { onClick: props.disabled ? undefined : props.onPress },
      props.children as never,
    ),
  SameWindowModalHost: () => null,
  // R18 外链单源:openExternal 是纯函数(真实现可留),setOpenExternalFailureHandler
  // 由 AppConfirmHost 挂载期调用 —— 整包 mock 后必须给符号,否则提示栈一挂就崩。
  openExternal: async () => true,
  setOpenExternalFailureHandler: () => {},
  setOpenAppSettingsFailureHandler: () => {},

  // AppModal:端内 components/common/AppModal.tsx 是 ui-native 的纯 re-export,
  // 整包 mock 后必须在这里补一个能挂载 children 的替身,否则弹层一开就崩
  AppModal: (props: { visible?: boolean; children?: unknown }) =>
    props.visible === false ? null : props.children,
  // 共享 Sheet 底座(BottomPops 2026-12-23 起委托 ui-native Sheet):整包 mock 后需给符号并透传内容
  Sheet: (props: { open?: boolean; children?: unknown }) =>
    props.open === false ? null : props.children,
  // 新出口替身(R8 Refreshable / R9 AppImage / R10 KeyboardAware / R11 log):
  // 真实组件依赖原生模块,测试里只需符号存在且 children 能透传
  Refreshable: () => null,
  AppImage: () => null,
  KeyboardAware: (p: { children?: unknown }) => p.children,
  log: { debug() {}, info() {}, warn() {}, error() {} },
  setLogLevel() {},
  Tappable: ({ children, onPress }: { children: ReactNode; onPress?: () => void }) => (
    <div onClick={onPress}>
      {typeof children === 'function'
        ? (children as unknown as (s: { pressed: boolean }) => ReactNode)({ pressed: false })
        : children}
    </div>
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

  it('访问令牌登录:传回调才出现入口,展开输入后提交,回调收到规范化后的令牌', async () => {
    const onTokenLogin = vi.fn().mockResolvedValue(undefined)
    render(<LoginPopUp visible onClose={() => {}} onTokenLogin={onTokenLogin} />)
    fireEvent.click(screen.getByText('login.useAccessToken'))
    const input = screen.getByPlaceholderText('login.accessTokenPlaceholder')
    fireEvent.change(input, { target: { value: '  Bearer eyJ.test.token  ' } })
    fireEvent.click(screen.getByText('login.loginByToken'))
    await waitFor(() => expect(onTokenLogin).toHaveBeenCalledWith('eyJ.test.token'))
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
