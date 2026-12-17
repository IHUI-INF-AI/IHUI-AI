// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * UpdatePrompt 的 mandatory 强制更新行为取证(2026-11-13,#5 展示面)。
 *
 * lib/__tests__/ota-update.test.ts 钉的是**状态机字段**(mandatory 怎么从 expo-updates
 * 的 isMandatory 落到 store);本套件钉的是**可见承诺** —— 用户在屏幕上到底看到什么:
 *   ① mandatory=false + ready ⇒ 顶部下滑横幅,有关闭 X(可关闭),[重启] 在;
 *   ② mandatory=true + ready ⇒ 升级为非关闭全屏阻塞层:**没有关闭 X**、[重启] 是唯一出口;
 *   ③ mandatory=true 但仍在 downloading ⇒ 不提前卡死,仍走顶部横幅带读条;
 *   ④ 阻塞层的 [重启] 点下去真的调 applyOtaUpdate(不能是个点不动的空壳)。
 *
 * 只 mock 呈现依赖(ota/apk store、i18n、theme、Tappable、BottomPops);react-native /
 * design-tokens / lucide / svg 走 vitest.config 的全局别名替身。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createElement, type ReactNode } from 'react'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'

// 可控的 OTA 状态:每个用例改这一份再重渲染。
const ota = vi.hoisted(() => ({
  state: 'ready' as string,
  dismissed: false,
  downloadProgress: 0,
  mandatory: false,
  applyOtaUpdate: vi.fn(async () => true),
}))

vi.mock('../src/lib/ota-update', () => ({
  useOtaUpdate: () => ({
    state: ota.state,
    dismissed: ota.dismissed,
    downloadProgress: ota.downloadProgress,
    mandatory: ota.mandatory,
  }),
  applyOtaUpdate: ota.applyOtaUpdate,
  checkOtaUpdate: vi.fn(async () => 'ready'),
  dismissOtaPrompt: vi.fn(),
  runningBundle: () => ({ kind: 'embedded', id: null }),
  shouldAutoRecheck: () => false,
}))

// 整包(APK)通道:测试只关心 OTA 强制面,APK 恒为 idle 且不可见。
vi.mock('../src/lib/apk-update', () => ({
  useApkUpdate: () => ({ state: 'idle', dismissed: false }),
  checkApkUpdate: vi.fn(async () => undefined),
  onApkAppForeground: vi.fn(),
  shouldAutoRecheckApk: () => false,
  isApkPromptVisible: () => false,
}))
vi.mock('../src/lib/auto-install', () => ({ tryAutoApplyApk: vi.fn(async () => false) }))
vi.mock('../src/components/ApkUpdatePrompt', () => ({
  ApkUpdatePromptView: () => null,
  isApkPromptVisible: () => false,
}))
vi.mock('../src/components/BottomPops', () => ({ appAlert: vi.fn() }))
vi.mock('../src/i18n', () => ({
  t: (key: string) => key,
  useI18n: () => ({ t: (key: string) => key }),
}))
// 主题替身:组件在模块求值期(StyleSheet.create)读一大片 token 路径(tokens.overlay.loading /
// surface.inputBg / brandAccent.deep …)。用嵌套代理让任意 `tokens.x.y` 都返回字符串,避免
// 逐键手抄漏一就整份套件收集期炸。颜色值与断言无关(断言走 accessibilityLabel),不掩盖任何行为。
function tokenProxy(): unknown {
  const leaf = 'rgba(0,0,0,0)'
  return new Proxy(function () {}, {
    get(_t, prop) {
      if (prop === Symbol.toPrimitive) return () => leaf
      if (prop === 'toString') return () => leaf
      if (prop === 'valueOf') return () => leaf
      return tokenProxy()
    },
    apply: () => leaf,
  })
}
vi.mock('../src/theme/active-tokens', () => ({
  tokens: tokenProxy(),
  // bar-surface.ts 现在读当前主题档(玻璃材质分亮/暗两套),替身少这条就挂载即崩
  currentRnTheme: () => 'light',
}))
// design-tokens 的 rnSpacing/rnRadius/rnType/ELEVATION_STEPS 同在 StyleSheet.create 顶层展开,
// 同样用代理兜任意 `rnSpacing.md` / `ELEVATION_STEPS.lg` 读数。
vi.mock('@ihui/design-tokens', () => ({
  tokens: tokenProxy(),
  rnTokens: tokenProxy(),
  rnLightTokens: tokenProxy(),
  rnDarkTokens: tokenProxy(),
  rnSpacing: tokenProxy(),
  // 2026-12-16:图标实绘尺寸单一档 ICON_SIZES 收口后,UpdatePrompt 在 StyleSheet/JSX 里读它
  ICON_SIZES: tokenProxy(),
  // 2026-12-16:动画时长 token 收口后 UpdatePrompt 读 rnMotion.slow / rnMotion.fast
  rnMotion: tokenProxy(),
  // pagePadX 唯一角色(2026-12-14):页面骨架收口后屏里按 rnSpacingFor.pagePadX 取横向留白
  rnSpacingFor: tokenProxy(),
  rnRadius: tokenProxy(),
  rnRadiusFor: tokenProxy(),
  rnControlHeight: tokenProxy(),
  rnType: tokenProxy(),
  ELEVATION_STEPS: tokenProxy(),
  FONT_WEIGHTS: tokenProxy(),
  STROKE_WIDTH: tokenProxy(),
  TYPE_TRACKING: tokenProxy(),
  UPDATE_PROMPT: tokenProxy(),
  GEOMETRY_PX: tokenProxy(),
  STROKE_WIDTH: tokenProxy(),
  TYPE_TRACKING: tokenProxy(),
  // bar-surface 的 modalSurfaceColor() 用 withAlpha('#0e1726', 0.92) 算弹层介质色;
  // 代理本身可调用(apply 返回 rgba 叶子),补这一条即可,不必把真模块拖进来。
  withAlpha: tokenProxy(),
  getRnTokens: () => tokenProxy(),
}))
// Tappable 薄壳 → 可点击元素(与 edu-attendance-screens 同型)。
// accessibilityLabel 必须映射到 aria-label:共享 RN mock 的 mk() 做了这件事(替身 API 面纪律),
// 这里自建的 Tappable 替身同样要补,否则 getByLabelText 检索不到 [重启]/关闭钮。
vi.mock('@ihui/ui-native', () => ({
  // 2026-12-15:徽标单源(badgeBox/badgeTextStyle + 三档几何)同属 ui-native 公共出口。
  // 整包 mock 后缺一枚,徽标一渲染就抛「No "badgeBox" export」。
  badgeBox: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 2, borderRadius: 6 },
  badgeTextStyle: { fontSize: 12, fontWeight: '600' },
  BADGE_PADDING_X: 10,
  BADGE_PADDING_Y: 2,
  BADGE_RADIUS: 6,
  Checkbox: () => null,
  OptionChip: () => null,
  Radio: () => null,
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
  // 2026-12-14:cardSurface/cardSurfaceRaised 是卡片表面收编后的唯一出口
  // (40 文件卡面改走它)。整包 mock 后缺符号,屏内 StyleSheet 一展开就抛。
  cardSurface: (tk?: { surface?: { card?: string } }) => ({
    backgroundColor: tk?.surface?.card ?? '#ffffff',
    borderRadius: 8,
  }),
  cardSurfaceRaised: (tk?: { surface?: { card?: string } }) => ({
    backgroundColor: tk?.surface?.card ?? '#ffffff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  }),
  // 2026-12-14:玻璃弹层三件套(弹层遮罩浓度唯一源 modalScrim + Provider/Surface)。
  // 同属 ui-native 公共出口,整包 mock 后缺一枚就在挂载期抛。
  ModalHost: ({ children }: { children?: unknown }) => children,
  ModalPanel: ({ children }: { children?: unknown }) => children,
  modalScrim: () => 'rgba(0,0,0,0.3)',
  // 2026-12-14:按钮基座与同窗弹层宿主同属 ui-native 公共出口。
  // Button 替身保留 children(套件靠文字找按钮)与 onPress(点击要能触发业务),
  // 渲染成带 onClick 的元素;写成 () => null 会把按钮文字一起吞掉。
  Button: (props: {
    children?: unknown
    onPress?: () => void
    disabled?: boolean
    accessibilityLabel?: string
  }) =>
    createElement(
      'div',
      {
        onClick: props.disabled ? undefined : props.onPress,
        ...(props.accessibilityLabel ? { 'aria-label': props.accessibilityLabel } : {}),
      },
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
  // 新出口替身(R8 Refreshable / R9 AppImage / R10 KeyboardAware / R11 log):
  // 真实组件依赖原生模块,测试里只需符号存在且 children 能透传
  Refreshable: () => null,
  AppImage: () => null,
  KeyboardAware: (p: { children?: unknown }) => p.children,
  log: { debug() {}, info() {}, warn() {}, error() {} },
  setLogLevel() {},
  Tappable: (props: {
    children?: ReactNode
    onPress?: () => void
    accessibilityLabel?: string
    [k: string]: unknown
  }) => {
    const { children, onPress, accessibilityLabel, ...rest } = props
    const extra: Record<string, unknown> = {}
    if (typeof accessibilityLabel === 'string') extra['aria-label'] = accessibilityLabel
    return createElement(
      'button',
      { ...rest, ...extra, onClick: onPress },
      typeof children === 'function'
        ? (children as unknown as (s: { pressed: boolean }) => ReactNode)({ pressed: false })
        : children,
    )
  },
  // 加载态单源;本套件判的是强制更新阻塞层,不判转圈/读条外观
  Loading: () => null,
  ProgressBar: () => null,
}))
// 登录页隐藏更新浮层是 2026-12-01 新增行为;本套件钉的是已登录态的 mandatory 呈现,
// 故给 auth store 一个恒登录的替身,避免真实 SecureStore hydrate 影响用例。
vi.mock('../src/stores/auth-store', () => ({
  selectIsAuthenticated: (s: { token: string | null }) => s.token !== null,
  useAuthStore: (selector: (s: { token: string }) => unknown) => selector({ token: 'test-token' }),
}))

import { UpdatePrompt } from '../src/components/UpdatePrompt'

function setOta(next: Partial<typeof ota>): void {
  Object.assign(ota, next)
}

describe('UpdatePrompt:mandatory 强制更新呈现', () => {
  beforeEach(() => {
    ota.applyOtaUpdate.mockClear()
    ota.applyOtaUpdate.mockResolvedValue(true)
    setOta({ state: 'ready', dismissed: false, downloadProgress: 0, mandatory: false })
  })
  afterEach(() => cleanup())

  it('① mandatory=false + ready ⇒ 顶部横幅:有关闭 X(可关闭) + [重启] 在', () => {
    render(createElement(UpdatePrompt))
    // 关闭钮在 ⇒ 用户可关掉(历史可关闭行为保持)
    expect(screen.getByLabelText('appUpdate.close')).toBeTruthy()
    // [重启] 出口在
    expect(screen.getByLabelText('appUpdate.restartNow')).toBeTruthy()
    // “一会再说”在：点完缩成左上角菜单右侧的蓝钮，不占卡片高度
    expect(screen.getByLabelText('appUpdate.later')).toBeTruthy()
  })

  it('② mandatory=true + ready ⇒ 全屏阻塞层:无关闭 X、[重启] 是唯一出口', () => {
    setOta({ mandatory: true, state: 'ready' })
    render(createElement(UpdatePrompt))
    // 关闭钮**不在** ⇒ 用户不能绕过强制生效
    expect(screen.queryByLabelText('appUpdate.close')).toBeNull()
    // [重启] 是唯一出口,仍在
    expect(screen.getByLabelText('appUpdate.restartNow')).toBeTruthy()
    // 强制更新不能给“一会再说”绕行口
    expect(screen.queryByLabelText('appUpdate.later')).toBeNull()
    // 全屏阻塞容器带 alert 语义
    expect(screen.getByLabelText('appUpdate.title')).toBeTruthy()
  })

  it('③ mandatory=true 但 downloading ⇒ 不提前卡死,仍走顶部横幅(带读条、可关闭、无 [重启] 钮)', () => {
    setOta({ mandatory: true, state: 'downloading', downloadProgress: 42 })
    render(createElement(UpdatePrompt))
    // 下载途中不升级为阻塞层 ⇒ 关闭钮还在(只是这次会话可暂关,下一轮就绪再阻塞)
    expect(screen.getByLabelText('appUpdate.close')).toBeTruthy()
    // 下载中不显示 [重启] 钮(源码 downloading ? null : 钮),只有读条;避免下载途中点空
    expect(screen.queryByLabelText('appUpdate.restartNow')).toBeNull()
  })

  it('④ 阻塞层点 [重启] ⇒ 真调 applyOtaUpdate(不是空壳)', async () => {
    setOta({ mandatory: true, state: 'ready' })
    render(createElement(UpdatePrompt))
    fireEvent.click(screen.getByLabelText('appUpdate.restartNow'))
    // handleUpdate 先等 600ms 再 applyOtaUpdate
    await vi.waitFor(() => expect(ota.applyOtaUpdate).toHaveBeenCalledTimes(1))
  })

  it('⑤ 空闲态不自动弹任何引导（首次打开不再弹自动安装/无障碍引导，只留设置页单入口）', () => {
    setOta({ state: 'idle', mandatory: false, dismissed: false })
    const { container } = render(createElement(UpdatePrompt))
    // 没有任何更新卡、也没有从前的自动安装引导浮层
    expect(container.innerHTML).toBe('')
    expect(screen.queryByLabelText('开启全自动更新')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
