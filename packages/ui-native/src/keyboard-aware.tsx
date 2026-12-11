// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 键盘避让的唯一出口(2026-12-11 立,R10 档)。
 *
 * 为什么需要它:三根面里 <KeyboardAvoidingView> 21 处,其中 19 处写的是逐字相同的
 * `behavior={Platform.OS === 'ios' ? 'padding' : undefined}`(另 1 处 height、1 处带
 * keyboardVerticalOffset 魔数 80)。同一件事 21 份拷贝的直接后果是:哪天要把安卓也接进来
 * (例如某台设备 windowSoftInputMode 不是 adjustResize),得改 21 个文件,漏一个就是
 * "这张屏键盘遮输入框、那张屏不遮"。
 *
 * 本组件只做一件事:把 behavior 收成一处默认值 —— iOS padding、安卓交给系统
 * adjustResize(不额外避让,这是 RN 官方推荐形态,也是本仓 19/21 的既有行为)。
 * 需要特殊档位的调用方仍可显式传 behavior / keyboardVerticalOffset 覆盖。
 *
 * 用法与 <KeyboardAvoidingView> 完全一致,只换组件名、不写 behavior:
 *   <KeyboardAware style={styles.root}>…</KeyboardAware>
 */
import type { ComponentProps, ComponentType } from 'react'
import { KeyboardAvoidingView, Platform } from './rn'

/** Taro 兼容层的 RNCompatProps 类型面不含这两键(运行时是真实 RN 属性,只是兼容层没声明);
 *  本组件自持声明并下发,避免跨端调用方全员 TS2322(2026-12-11 补)。 */
type CompatKAVProps = {
  behavior?: 'padding' | 'height' | 'position' | undefined
  keyboardVerticalOffset?: number
}

export type KeyboardAwareProps = ComponentProps<typeof KeyboardAvoidingView> & CompatKAVProps

const KAV = KeyboardAvoidingView as unknown as ComponentType<CompatKAVProps & Record<string, unknown>>

/** iOS 用 padding 顶起内容;安卓交给 windowSoftInputMode=adjustResize,不叠加避让 */
const DEFAULT_BEHAVIOR: KeyboardAwareProps['behavior'] = Platform.OS === 'ios' ? 'padding' : undefined

export function KeyboardAware({ behavior, ...rest }: KeyboardAwareProps) {
  /* keyboard-exempt: R10 唯一出口本体,behavior 由这里统一决定(调用方不得再各写一套) */
  return <KAV behavior={behavior ?? DEFAULT_BEHAVIOR} {...rest} />
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
