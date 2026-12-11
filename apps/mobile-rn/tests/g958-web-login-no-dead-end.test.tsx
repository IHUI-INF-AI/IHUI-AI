// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// G-958 起:H5(web 平台)登录页不得把用户指向一条死路;
// 2026-12-11 产品定案(李总「哪有 App 有这种功能的」)后:整个 App 端(含 iOS/Android/H5)
// 不再提供「网页授权登录 / 打开网页登录」入口,「前往网页端」引导同批摘除。
//
// 历史缺陷(HEAD 967c222c24077ce1959e054f2c85fb657e35f637,src/screens/LoginScreen.tsx):
// - 同文件 ssoLogin 在 Platform.OS === 'web' 直接返回
//   「网页预览暂不支持一键授权登录…」并经 useLoginForm.setError 落到错误态;
// - 同文件 handleThirdPartyLogin 的 web 分支却弹窗引导「前往网页端」,
//   其 onPress 调 form.ssoLoginAction() —— 点下去必然撞上第一条的拒绝。
//
// 本文件判据(能区分"引导存在但点下去被拒"与"引导不再出现/文案如实"):
// ① 任何平台点第三方登录后,appAlert 文案不得再指向网页授权出路;
// ② 执行弹窗内所有非 cancel 按钮后,不得触发 SSO 链路(lib/sso 零调用);
// ③ H5 文案必须给出真实可行的出路(验证码/账号密码);
// ④ 共享登录屏在 web 与原生端都拿不到 onSsoLogin(网页授权按钮整体不渲染)。
//
// 取材纪律:@ihui/shared/hooks 的 useLoginForm 走真实源(vitest 别名面里该 barrel
// 是手写替身且不含 useLoginForm,见 tests/__mocks__/ihui-shared-hooks.ts 自述),
// 否则"点引导→被拒"这条链测的就是替身。SharedLoginScreen 用捕 props 的替身是
// 正确接缝——本票判的是端内 LoginScreen 的引导决策,不判共享 UI 渲染。
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, render } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { Platform } from 'react-native'
import type * as I18nModule from '../src/i18n'

const { sharedPropsCaptured, appAlertCalls, ssoLib } = vi.hoisted(() => ({
  sharedPropsCaptured: [] as Array<Record<string, unknown>>,
  appAlertCalls: [] as Array<{
    title: string
    message?: string
    buttons?: Array<{ text: string; style?: string; onPress?: () => void }>
  }>,
  ssoLib: {
    openSsoLogin: vi.fn(async () => null as unknown),
    extractSsoCode: vi.fn(() => null as unknown),
    exchangeSsoCode: vi.fn(async () => null as unknown),
  },
}))

vi.mock('../src/components/BottomPops', () => ({
  appAlert: (title: string, message?: string, buttons?: unknown) => {
    appAlertCalls.push({ title, message, buttons: buttons as never })
  },
}))

vi.mock('../src/lib/sso', () => ssoLib)

vi.mock('@ihui/rn-app', async () => {
  const tokens = await import('../../../packages/app/src/theme/tokens')
  // 端内 LoginScreen 的 2FA 描边走共享层唯一实现(守门 212),替身漏这条出口 ⇒ 挂载即
  // `No "useWrapFocus" export is defined on the mock`(实测本套件 9 例因此红)。补真实现,不做假货。
  const wrapFocus = await import('../../../packages/app/src/hooks/use-wrap-focus')
  const moreLink = await import('../../../packages/app/src/components/MoreLink')
  const scaled = await import('../../../packages/app/src/hooks/scaled-text')
  const Fake = (props: Record<string, unknown>) => {
    sharedPropsCaptured.push(props)
    return createElement('div', { 'data-testid': 'shared-login-screen' })
  }
  return {
    LoginScreen: Fake,
    // 端内 LoginScreen 的 2FA 面板还从 @ihui/rn-app 取 TextField(共享输入框单源);
    // 局部 mock 是"部分导出",缺这条会在弹层挂载时抛 No "TextField" export
    // (替身 Modal 走 FallbackView ⇒ 不可见弹层也会进协调)。本套件不判输入框外观,
    // 只需一个能收 props 的占位。
    TextField: (props: Record<string, unknown>) =>
      createElement('input', { placeholder: props.placeholder as string | undefined }),
    getTokens: tokens.getTokens,
    tokens: tokens.tokens,
    useWrapFocus: wrapFocus.useWrapFocus,
    useFontMultiplier: moreLink.useFontMultiplier,
    scaleText: scaled.scaleText,
  }
})

// useLoginForm 必须走真实实现(替身 barrel 根本没有这个导出)
vi.mock('@ihui/shared/hooks', async () => {
  const real = await import('../../../packages/shared/src/hooks/use-login-form')
  return { useLoginForm: real.useLoginForm }
})

vi.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: vi.fn(), dispatch: vi.fn() }),
  CommonActions: { navigate: (opts: unknown) => opts },
}))

vi.mock('react-native-webview', () => ({
  WebView: () => createElement('div', null),
}))

// 2026-10-30 收口(替身缺口,非判据缺口):本工厂此前把 t 写成 `(key) => key`,而第 5 条用例的
// 注释明写"本套件 i18n mock 对该键回真字典值 ⇒ 上屏即真值,内容判据直接量上屏文案"。替身回的是
// 键名,那条 `toMatch(/验证码|账号密码|账密/)` 便结构上不可能通过(取到的恒是 'login.webPreviewHint',
// 现读:单跑 1 failed | 8 passed,与机器负载无关)。正解不是放宽断言,而是让替身真的去取词:
// 词典取真实出口的 `messages`,解析函数取真实出口 `translate`(与本端 Provider 同一个符号),
// 本文件不另写第二份查词实现(§22c 单一真相源)。locale 仍钉 'zh-CN'(本票只判 H5 文案内容,
// 不判端上的异步 hydrate,故仍不走真 Provider)。
vi.mock('../src/i18n', async () => {
  const actual = await vi.importActual<typeof I18nModule>('../src/i18n')
  const { translate } = await import('@ihui/i18n/loader')
  const zhCN = actual.messages['zh-CN']
  return {
    ...actual,
    useI18n: () => ({
      locale: 'zh-CN' as const,
      t: (key: string, params?: Record<string, string | number>) =>
        translate(zhCN, key, { fallback: zhCN, params }),
    }),
  }
})

vi.mock('../src/context/ThemeContext', () => ({
  useTheme: () => ({ resolvedTheme: 'light' }),
}))

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ returnUrl: null, setReturnUrl: vi.fn() }),
}))

vi.mock('../src/lib/auto-login-policy', () => ({
  shouldAttemptAutoLogin: () => false,
}))

vi.mock('../src/stores/auth-store', () => ({
  rnAuthStore: { getState: () => ({ setAuth: vi.fn(async () => {}) }) },
}))

vi.mock('../src/lib/wechat', () => ({
  isWechatAvailable: () => false,
  isWechatInstalled: vi.fn(async () => false),
  sendWechatAuth: vi.fn(async () => 'wx-code'),
}))

vi.mock('../src/lib/carrier-one-click', () => {
  class CarrierOneClickError extends Error {}
  return {
    CARRIER_ERROR: { NOT_CONFIGURED: 'not_configured' },
    CarrierOneClickError,
    carrierLogin: vi.fn(async () => ({})),
    getCarrierChannel: () => 'none',
    getCarrierWebUrl: () => null,
    getRecentPhone: () => null,
    isCarrierAvailable: () => false,
    resolveCarrierWebResult: vi.fn(),
  }
})

vi.mock('../src/lib/oauth-redirect', () => ({
  loginByAlipayRedirect: vi.fn(),
  loginByDingtalkRedirect: vi.fn(),
  loginByFeishuRedirect: vi.fn(),
  loginByGithubRedirect: vi.fn(),
  loginByWecomRedirect: vi.fn(),
}))

vi.mock('../src/lib/apple', () => ({
  isAppleLoginAvailable: () => false,
  loginWithAppleNative: vi.fn(),
  loginWithAppleRedirect: vi.fn(),
}))

vi.mock('../src/lib/google', () => ({
  exchangeGoogleCodeForJwt: vi.fn(),
  isGoogleLoginAvailable: () => false,
  loginWithGoogleNative: vi.fn(),
  loginWithGoogleRedirect: vi.fn(),
}))

import { LoginScreen } from '../src/screens/LoginScreen'

function latestSharedProps(): Record<string, unknown> {
  const p = sharedPropsCaptured.at(-1)
  if (!p) throw new Error('SharedLoginScreen 未被渲染(取材面失败)')
  return p
}

/** 执行弹窗里所有非 cancel 按钮(H5 上这些按钮就是"引导"的落点) */
function pressNonCancelButtons(): void {
  const call = appAlertCalls.at(-1)
  for (const b of call?.buttons ?? []) {
    if (b.style === 'cancel') continue
    act(() => {
      b.onPress?.()
    })
  }
}

/**
 * 协议闸(2026-10-28 起 `handleThirdPartyLogin` 先过 `checkAgreement`)。
 * 未勾选协议时不再是"弹第三方引导文案",而是改弹「确认同意服务条款」的二次确认弹窗 ⇒
 * 引导文案一次都不出现,`appAlertCalls` 为空。本套件判的是**同意之后**的引导内容,
 * 所以先经子组件回调把 agreed 置真;协议闸本身(未同意不得发起 OAuth)由 LoginScreen
 * 的协议用例与后端发起期落同意记录覆盖,不在本票射程内。
 */
function acceptAgreement(): void {
  act(() => {
    ;(latestSharedProps().onAgreedChange as (v: boolean) => void)(true)
  })
}

describe('G-958 web(H5)登录引导不得指向被自己拒绝的死路', () => {
  beforeEach(() => {
    sharedPropsCaptured.length = 0
    appAlertCalls.length = 0
    ssoLib.openSsoLogin.mockClear()
    ssoLib.extractSsoCode.mockClear()
    ssoLib.exchangeSsoCode.mockClear()
  })

  it('web 点 GitHub 登录:弹窗文案不再引导网页授权', () => {
    render(<LoginScreen />)
    acceptAgreement()
    act(() => {
      ;(latestSharedProps().onThirdPartyLogin as (p: string) => void)('github')
    })
    expect(appAlertCalls).toHaveLength(1)
    const message = appAlertCalls.at(-1)?.message ?? ''
    // 死路指引的三个既往形态:按钮名、"跳转网页端"、"网页授权登录"
    expect(message).not.toMatch(/网页授权|跳转网页端|前往网页端/)
  })

  it('web 点 GitHub 登录:执行全部弹窗按钮后不触发 SSO、不出现自我拒绝错误', async () => {
    render(<LoginScreen />)
    acceptAgreement()
    act(() => {
      ;(latestSharedProps().onThirdPartyLogin as (p: string) => void)('github')
    })
    pressNonCancelButtons()
    await act(async () => {
      await Promise.resolve()
    })
    expect(ssoLib.openSsoLogin).not.toHaveBeenCalled()
    expect(ssoLib.exchangeSsoCode).not.toHaveBeenCalled()
    const error = String(latestSharedProps().error ?? '')
    expect(error).not.toMatch(/暂不支持一键授权登录/)
  })

  it('web 点微信登录:同样不得指向被拒绝的网页授权出路', () => {
    render(<LoginScreen />)
    acceptAgreement()
    act(() => {
      ;(latestSharedProps().onThirdPartyLogin as (p: string) => void)('wechat')
    })
    expect(appAlertCalls).toHaveLength(1)
    const message = appAlertCalls.at(-1)?.message ?? ''
    expect(message).not.toMatch(/网页授权|跳转网页端|前往网页端/)
    pressNonCancelButtons()
    expect(ssoLib.openSsoLogin).not.toHaveBeenCalled()
    const error = String(latestSharedProps().error ?? '')
    expect(error).not.toMatch(/暂不支持一键授权登录/)
  })

  it('web 不渲染"打开网页登录"SSO 按钮(该按钮点下去必被 ssoLogin 拒绝)', () => {
    render(<LoginScreen />)
    expect(latestSharedProps().onSsoLogin).toBeUndefined()
  })

  it('web 第三方引导文案必须给出 H5 上真实可行的出路', () => {
    render(<LoginScreen />)
    acceptAgreement()
    act(() => {
      ;(latestSharedProps().onThirdPartyLogin as (p: string) => void)('feishu')
    })
    expect(appAlertCalls).toHaveLength(1)
    const message = appAlertCalls.at(-1)?.message ?? ''
    // 文案已 token 化(2026-10-24 对齐):本套件 i18n mock 对该键回真字典值(见顶部 mock 注),
    // 上屏即真值 ⇒ 内容判据直接量上屏文案;词包真值另由下方 zhPack 断言钉住(同词族)。
    expect(message).toMatch(/验证码|账号密码|账密/)
    const zhPack = JSON.parse(
      readFileSync(
        join(
          __dirname,
          '..',
          '..',
          '..',
          'packages',
          'i18n',
          'messages',
          'mobile-rn',
          'zh-CN.json',
        ),
        'utf8',
      ),
    ) as { login?: { webPreviewHint?: string } }
    expect(zhPack.login?.webPreviewHint ?? '').toMatch(/验证码|账号密码|账密/)
  })
})

// ===== 2026-12-11 产品定案:App 端(含 iOS/Android)不再提供网页授权登录入口 =====
//
// 上面五条跑的全部是 Platform.OS === 'web'。本组用可写 OS 切到原生端,钉住同一决定:
// iOS/Android 也不得再透出 onSsoLogin,微信不可用时的提示也不得再引导「前往网页端」。
// 若日后有人把浏览器授权入口加回 App,这一组会当场变红,迫使同批改写(而不是只改上面五条)。
//
// 取材纪律:与 tests/device-fingerprint-shape.test.ts 同法 —— 共享替身的 Platform 只保留了够用的
// API 面,OS 又被 `as const` 收成 'web' 字面量类型;原生支要的是可写 OS,故照同一套 cast 取句柄,
// 用完务必还原(否则后续用例取的就不是 web 面了)。

/** 共享替身的 Platform.OS 被 `as const` 收成 'web' 字面量类型;原生支要的是可写 OS。 */
type MutablePlatform = { OS: string }
const mutablePlatform = Platform as unknown as MutablePlatform

describe('App 端(iOS/Android)不提供网页授权登录入口', () => {
  beforeEach(() => {
    sharedPropsCaptured.length = 0
    appAlertCalls.length = 0
    ssoLib.openSsoLogin.mockClear()
    ssoLib.extractSsoCode.mockClear()
    ssoLib.exchangeSsoCode.mockClear()
  })

  afterEach(() => {
    // 还原成替身默认值:本 describe 若把 OS 留在 'ios',同一进程里后续用例取的就不是 web 面了
    mutablePlatform.OS = 'web'
  })

  for (const os of ['ios', 'android'] as const) {
    it(`${os}:不得透出 onSsoLogin(共享登录屏不渲染网页授权按钮)`, () => {
      mutablePlatform.OS = os
      render(<LoginScreen />)
      expect(latestSharedProps().onSsoLogin).toBeUndefined()
    })
  }

  it('原生端微信不可用:提示不引导「前往网页端」,也没有可点的网页授权出口', () => {
    mutablePlatform.OS = 'android'
    render(<LoginScreen />)
    acceptAgreement()
    act(() => {
      ;(latestSharedProps().onThirdPartyLogin as (p: string) => void)('wechat')
    })
    const call = appAlertCalls.at(-1)
    expect(appAlertCalls).toHaveLength(1)
    const message = String(call?.message ?? '')
    expect(message).not.toMatch(/网页授权|网页端|打开网页登录/)
    // 文案必须给出 App 内真实可行的出路(验证码/账号密码)
    expect(message).toMatch(/验证码|账号密码|账密/)
    // 只留「知道了」这类 cancel 按钮 —— 不存在任何跳去浏览器授权的非 cancel 按钮
    expect(call?.buttons?.filter((b) => b.style !== 'cancel') ?? []).toHaveLength(0)
    pressNonCancelButtons()
    expect(ssoLib.openSsoLogin).not.toHaveBeenCalled()
  })

  it('原生端第三方登录不再被 web 那句如实提示挡住(收窄严格限于 web)', async () => {
    mutablePlatform.OS = 'android'
    render(<LoginScreen />)
    acceptAgreement()
    act(() => {
      ;(latestSharedProps().onThirdPartyLogin as (p: string) => void)('github')
    })
    await act(async () => {
      await Promise.resolve()
    })
    // 原生分支应当走 OAuth 跳转(lib/oauth-redirect.ts),不得掉进 web 专属的 WEB_PREVIEW_LOGIN_HINT
    // —— 逐条扫全部弹窗而不仅扫最后一条:只看末条会在「原生端压根没弹窗」时同样判绿(§0.3 空判)。
    const messages = appAlertCalls.map((c) => c.message ?? '').join('\n')
    expect(messages).not.toMatch(/网页预览暂不支持微信及第三方登录/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
