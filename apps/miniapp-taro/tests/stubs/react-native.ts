// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * node 环境下的 react-native 最小桩。
 *
 * 背景：小程序页薄壳后会 import `@ihui/rn-app/features/**` 的共享屏，共享屏按 RN
 * 原语写（View/Text/FlatList…）。主树 pnpm 链接面缺 `react-native/index.js`，
 * vitest 解析即失败。这里用 vitest alias 把裸 `react-native` 指到本桩：
 * 只把原语映射成 DOM 标签，不改变任何被测判序（与既有 @tarojs/components 桩同型）。
 */

import { createElement, type ReactNode } from 'react'

type AnyProps = Record<string, unknown> & { children?: ReactNode }

const make = (tag: string) => {
  const Comp = (props: AnyProps) => createElement(tag, props)
  Comp.displayName = `RNStub_${tag}`
  return Comp
}

export const View = make('div')
export const Text = make('span')
export const Image = (props: AnyProps) => {
  // RN 的 Image 用 source={{ uri }};DOM 的 img 只认 src,共享组件(AppImage 等)测试
  // 要能读到真实图片地址,必须在这里做与 RN 测试替身同型的映射。
  const { source, ...rest } = props
  const first =
    source && typeof source === 'object'
      ? Array.isArray(source)
        ? (source[0] as Record<string, unknown> | undefined)
        : (source as Record<string, unknown>)
      : undefined
  const src = typeof first?.uri === 'string' ? first.uri : undefined
  return createElement('img', { ...rest, ...(src ? { src } : {}) })
}
export const TouchableOpacity = make('button')
export const Pressable = make('button')
export const ScrollView = make('div')
export const TextInput = make('input')
export const Modal = make('div')

export const RefreshControl = (_props?: unknown) => null

export function FlatList(props: {
  data?: unknown[]
  renderItem?: (arg: { item: unknown; index: number }) => ReactNode
  ListFooterComponent?: ReactNode | (() => ReactNode)
  ListHeaderComponent?: ReactNode | (() => ReactNode)
  ItemSeparatorComponent?: ReactNode | (() => ReactNode)
}) {
  const node = (value: ReactNode | (() => ReactNode) | undefined) =>
    typeof value === 'function' ? (value as () => ReactNode)() : (value ?? null)
  return createElement(
    'div',
    null,
    node(props.ListHeaderComponent),
    ...(props.data ?? []).flatMap((item, index) => {
      const rendered = props.renderItem?.({ item, index })
      const separator =
        index < (props.data ?? []).length - 1 ? node(props.ItemSeparatorComponent) : null
      return separator === null ? [rendered] : [rendered, separator]
    }),
    node(props.ListFooterComponent),
  )
}

export const StyleSheet = {
  create: (styles: unknown) => styles,
  flatten: (styles: unknown) => styles,
  hairlineWidth: 1,
  absoluteFillObject: {},
}

export const Platform = { OS: 'ios', select: (v: Record<string, unknown>) => v.ios ?? v.default }

export const Dimensions = {
  get: (_dim?: unknown) => ({ width: 375, height: 812, scale: 2, fontScale: 2 }),
}

export function useWindowDimensions() {
  return { width: 375, height: 812, scale: 2, fontScale: 2 }
}

class AnimatedValue {
  _value: number

  constructor(value: number) {
    this._value = value
  }

  setValue(value: number) {
    this._value = value
  }

  interpolate(_config?: unknown) {
    return this
  }

  addListener(_listener?: unknown) {
    return '0'
  }

  removeListener(_id?: unknown) {}

  stopAnimation(callback?: (value: number) => void) {
    callback?.(this._value)
  }

  resetAnimation(callback?: (value: number) => void) {
    callback?.(this._value)
  }
}

type StubAnimation = {
  start: (callback?: (result: { finished: boolean }) => void) => void
  stop: () => void
  reset: () => void
}

const finishedAnimation = (): StubAnimation => ({
  start: (callback?: (result: { finished: boolean }) => void) => callback?.({ finished: true }),
  stop: () => {},
  reset: () => {},
})

const valueAnimation = (value: unknown, toValue?: unknown): StubAnimation => ({
  start: (callback?: (result: { finished: boolean }) => void) => {
    if (value instanceof AnimatedValue && typeof toValue === 'number') value.setValue(toValue)
    callback?.({ finished: true })
  },
  stop: () => {},
  reset: () => {},
})

export const Easing = {
  quad: (t: number) => t * t,
  ease: (t: number) => t,
  out: (fn: (t: number) => number) => fn,
  in: (fn: (t: number) => number) => fn,
  inOut: (fn: (t: number) => number) => fn,
}

export const Animated = {
  Value: AnimatedValue,
  View,
  Text,
  ScrollView,
  Image,
  createAnimatedComponent: (component: unknown) => component,
  timing: (value: unknown, config?: { toValue?: unknown }) =>
    valueAnimation(value, config?.toValue),
  spring: (value: unknown, config?: { toValue?: unknown }) =>
    valueAnimation(value, config?.toValue),
  delay: (_ms?: number) => finishedAnimation(),
  parallel: (animations?: Array<StubAnimation | undefined>) => ({
    start: (callback?: (result: { finished: boolean }) => void) => {
      for (const animation of animations ?? []) animation?.start?.()
      callback?.({ finished: true })
    },
    stop: () => {},
  }),
  sequence: (animations?: Array<StubAnimation | undefined>) => ({
    start: (callback?: (result: { finished: boolean }) => void) => {
      for (const animation of animations ?? []) animation?.start?.()
      callback?.({ finished: true })
    },
    stop: () => {},
  }),
  loop: (animation?: StubAnimation) => ({
    start: (callback?: (result: { finished: boolean }) => void) => {
      animation?.start?.()
      callback?.({ finished: true })
    },
    stop: () => {},
  }),
  add: (_a?: unknown, _b?: unknown) => new AnimatedValue(0),
  multiply: (_a?: unknown, _b?: unknown) => new AnimatedValue(0),
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
