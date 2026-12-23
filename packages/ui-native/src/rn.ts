// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 本包对 react-native 的唯一入口。
 *
 * 为什么需要它：RN 0.86 把类型拆到了 Libraries 各模块，`ViewProps` 的原定义在
 * `Libraries/Components/View/ViewPropTypes.d.ts`，`types/index.d.ts` 只是 re-export。
 * NativeWind 4.2.7 的 `react-native-css-interop/types.d.ts` 仍按旧的
 * `declare module "react-native"` 写增强 —— module augmentation 只能增强被解析到的
 * 那一个模块文件，打不到 re-export 出来的符号，于是 className 在 web 的 tsc 程序里
 * 于全包 83 处全部缺失（TS2769）。
 *
 * 已实测无效的四条路（禁止再试，避免重复踩坑）：
 *   ① /// <reference types="nativewind/types" />            TS 的 types 指令只认包名
 *   ② /// <reference types="react-native-css-interop/types" /> pnpm 的 .pnpm 层兄弟依赖不可见
 *   ③ declare module 'react-native' + 手写 className          增强不到 re-export 符号
 *   ④ declare module 'react-native/Libraries/.../ViewPropTypes'
 *      + tsconfig files 显式加载                               pnpm symlink 下解析不到该 deep 模块名
 *
 * 本文件只在**类型层**补 className，运行期导出的就是原组件本身，不改变任何行为；
 * NativeWind 的 babel 插件照旧按 JSX 上的 className 产出规则，与类型无关。
 *
 * 关键：props 一律取 `React.ComponentProps<typeof 原组件>` 而**不是**硬编码 ViewProps。
 * 因为 miniapp-taro 的 tsconfig 把 `react-native` 替换成了 Taro 的替身类型，那套
 * ViewProps 带自己的 cssInterop 等成员；写死 ViewProps 会在 miniapp 侧丢属性（实测 41 个
 * TS2322）。取 ComponentProps 让两端各用自己环境的完整 props，再叠加 className。
 *
 * 保留两种身份：这些组件既当值用，也当类型用（如 `useRef<View>(null)`），
 * 且 Tappable 依赖 `React.ComponentRef<typeof Pressable>`，故一律用
 * ForwardRefExoticComponent 而非 ComponentType，ref 类型不丢。
 */
// 2026-12-03:改命名空间导入。各端单测的 react-native mock 常量只给最小集合,
// 具名导入会在模块求值期被 Vitest 判 "No export is defined" 直接炸;命名空间按属性取,
// 缺谁只得到 undefined,不影响未使用该组件的用例。生产包导出面不变。
import * as RN from 'react-native'

/**
 * 2026-12-03:单测的 react-native mock 是裁剪面,缺谁就直接 throw。
 * 这里按名取并兜住 get 抛错,只对缺失项给最小替身;真机上永远命中真导出。
 * 组件替身渲染 children/null,动画替身只是可调用的空壳,不改变生产行为。
 */
function optionalExport(name: string): unknown {
  try {
    return (RN as unknown as Record<string, unknown>)[name]
  } catch {
    return undefined
  }
}

const FallbackView = (props: { children?: React.ReactNode }) => props.children ?? null
const FallbackModal = FallbackView
const FallbackAnimated = Object.assign(FallbackView, {
  View: FallbackView,
  Text: FallbackView,
  Image: FallbackView,
  ScrollView: FallbackView,
  createAnimatedComponent: (component: unknown) => component,
  Value: class {
    constructor(public _value: unknown) {}
    setValue() {}
    addListener() {}
    removeListener() {}
    interpolate() {
      return this
    }
  },
  // 2026-12-23:Sheet 的位移合成用 Animated.add/multiply;局部 react-native 替身只给
  // View/Text/timing 时(缺这两枚)会挂载即崩 ⇒ 兜底对象补齐这两枚并转发首参。
  add: (a: unknown) => a,
  multiply: (a: unknown) => a,
  timing: () => ({
    start: (cb?: (r: { finished: boolean }) => void) => cb?.({ finished: true }),
    stop() {},
  }),
  spring: () => ({
    start: (cb?: (r: { finished: boolean }) => void) => cb?.({ finished: true }),
    stop() {},
  }),
  parallel: () => ({ start: () => {}, stop() {} }),
  sequence: () => ({ start: () => {}, stop() {} }),
})

const ActivityIndicator = (optionalExport('ActivityIndicator') ??
  FallbackView) as typeof RN.ActivityIndicator
// 局部 react-native 替身若只实现了 Animated.View/Text/timing(缺 add/multiply)⇒ 回落整份兜底对象
const _AnimatedRaw = optionalExport('Animated') as
  | (typeof RN.Animated & { add?: unknown; multiply?: unknown })
  | undefined
const _Animated = (
  _AnimatedRaw &&
  typeof _AnimatedRaw.add === 'function' &&
  typeof _AnimatedRaw.multiply === 'function'
    ? _AnimatedRaw
    : FallbackAnimated
) as typeof RN.Animated
const _Image = (optionalExport('Image') ?? FallbackView) as typeof RN.Image
const Modal = (optionalExport('Modal') ?? FallbackModal) as typeof RN.Modal
const PanResponder = ((optionalExport('PanResponder') as { create?: unknown } | undefined)
  ?.create
  ? optionalExport('PanResponder')
  : { create: () => ({ panHandlers: {} }) }) as typeof RN.PanResponder
const _Pressable = (optionalExport('Pressable') ?? FallbackView) as typeof RN.Pressable
const _Text = (optionalExport('Text') ?? FallbackView) as typeof RN.Text
const _TextInput = (optionalExport('TextInput') ?? FallbackView) as typeof RN.TextInput
const useColorScheme = (optionalExport('useColorScheme') ??
  (() => 'light')) as typeof RN.useColorScheme
const RefreshControl = (optionalExport('RefreshControl') ??
  FallbackView) as typeof RN.RefreshControl
/** R10 档:键盘避让。web/小程序替身下退化成普通容器(不接管键盘) */
const KeyboardAvoidingView = (optionalExport('KeyboardAvoidingView') ??
  FallbackView) as typeof RN.KeyboardAvoidingView
/** Platform 只在判断"哪个端"时用;web 替身里恒为 'web',select 取 web 档 */
const Platform = (optionalExport('Platform') ?? {
  OS: 'web',
  select: (obj: Record<string, unknown>) => obj.web ?? obj.default,
}) as typeof RN.Platform
const useWindowDimensions = (optionalExport('useWindowDimensions') ??
  (() => ({ width: 375, height: 667, scale: 1, fontScale: 1 }))) as typeof RN.useWindowDimensions
/** R18 档:外链打开。web/小程序替身下只保留"调用即成功"的空实现(不真开窗) */
const Linking = (optionalExport('Linking') ?? {
  openURL: async () => undefined,
  canOpenURL: async () => true,
  createURL: (path: string) => path,
  addEventListener: () => ({ remove() {} }),
  removeEventListener: () => {},
  getInitialURL: async () => null,
}) as typeof RN.Linking
/** R19 档:系统分享面板。web/小程序替身下当作"用户取消",不抛也不弹 */
const Share = (optionalExport('Share') ?? {
  share: async () => ({ action: 'dismissedAction' }),
  sharedAction: 'sharedAction',
  dismissedAction: 'dismissedAction',
}) as typeof RN.Share
const _View = (optionalExport('View') ?? FallbackView) as typeof RN.View
/** R20 档:滚动容器。web/小程序替身下退化成普通容器(内容不可滚但结构完整) */
const _ScrollView = (optionalExport('ScrollView') ?? FallbackView) as typeof RN.ScrollView

type WithClass<T> = T & { className?: string }

export const View = _View as unknown as React.ForwardRefExoticComponent<
  WithClass<React.ComponentProps<typeof _View>> &
    React.RefAttributes<React.ComponentRef<typeof _View>>
>
export type View = React.ComponentRef<typeof _View>

export const Text = _Text as unknown as React.ForwardRefExoticComponent<
  WithClass<React.ComponentProps<typeof _Text>> &
    React.RefAttributes<React.ComponentRef<typeof _Text>>
>
export type Text = React.ComponentRef<typeof _Text>

export const ScrollView = _ScrollView as unknown as React.ForwardRefExoticComponent<
  WithClass<React.ComponentProps<typeof _ScrollView>> &
    React.RefAttributes<React.ComponentRef<typeof _ScrollView>>
>
export type ScrollView = React.ComponentRef<typeof _ScrollView>

/** Pressable 的 ref 实际就是底层 View 实例（RN 与 miniapp 两套类型都如此），
 *  若取 `ComponentRef<typeof _Pressable>` 会解析成 `View & null` 的交叉，ref 传参即报 TS2322。 */
export const Pressable = _Pressable as unknown as React.ForwardRefExoticComponent<
  WithClass<React.ComponentProps<typeof _Pressable>> &
    React.RefAttributes<React.ComponentRef<typeof _View>>
>
export type Pressable = React.ComponentRef<typeof _View>

export const TextInput = _TextInput as unknown as React.ForwardRefExoticComponent<
  WithClass<React.ComponentProps<typeof _TextInput>> &
    React.RefAttributes<React.ComponentRef<typeof _TextInput>>
>
export type TextInput = React.ComponentRef<typeof _TextInput>

export const Image = _Image as unknown as React.ForwardRefExoticComponent<
  WithClass<React.ComponentProps<typeof _Image>> &
    React.RefAttributes<React.ComponentRef<typeof _Image>>
>

/** Animated 的整体类型断言：运行期就是原对象，只把 View/Text 的 props 放宽出 className。 */
export const Animated = _Animated as typeof _Animated & {
  View: React.ComponentType<React.ComponentProps<typeof _Animated.View> & { className?: string }>
  Text: React.ComponentType<React.ComponentProps<typeof _Animated.Text> & { className?: string }>
}

export {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Modal,
  PanResponder,
  Platform,
  RefreshControl,
  Share,
  useColorScheme,
  useWindowDimensions,
}

export type {
  PressableProps,
  StyleProp,
  TextInputProps,
  TextProps,
  TextStyle,
  ViewProps,
  ViewStyle,
} from 'react-native'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
