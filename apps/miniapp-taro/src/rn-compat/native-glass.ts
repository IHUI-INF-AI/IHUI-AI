// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * native-glass.ts(小程序 / H5 端内替身,2026-12-06)。
 *
 * RN 侧真相源 `apps/mobile-rn/src/theme/native-glass.ts` 在函数体内运行时
 * `require('expo-glass-effect')` / `require('expo-android-glass-view')`。webpack 静态
 * 解析仍会跟进这两个包,而它们的构建产物是**未编译 JSX**
 * (2026-12-06 实测:`expo-android-glass-view/build/AndroidGlassSlider.js` →
 * ModuleParseError: Unexpected token 24:12),小程序 / H5 构建当场中止。
 *
 * 小程序与 H5 本来就没有这两套原生玻璃(iOS UIGlassEffect / Android AGSL),判断结果
 * 恒为"不可用",全部回落到 expo-blur + 半透明底。替身与真相源**同签名**,由
 * `config/index.ts` 的 rnShellReplacements 在 mini / h5 两段同时登记;
 * 只改构建面的解析落点,RN 端行为零变化。
 */

/* eslint-disable @typescript-eslint/no-explicit-any -- FIXME(any): 原生模块替身须容纳 RN 侧对原生导出的任意调用形态,待原生包提供类型声明后收窄 */
export type IosGlassModule = any
export type AndroidGlassModule = any

/** 底部标签栏内容层的取样源名称;与 RN 真相源同值。 */
export const TAB_BAR_GLASS_BACKDROP_SOURCE = 'ihui-tab-bar-backdrop'

/** 小程序 / H5 无 ExpoGlassEffect。 */
export function loadIosGlassModule(): IosGlassModule | null {
  return null
}

/** 小程序 / H5 无 ExpoAndroidGlassView。 */
export function loadAndroidGlassModule(): AndroidGlassModule | null {
  return null
}

/** 纯判据,照搬真相源语义:系统版本与 API 能力双真才算可用。 */
export function iosGlassAvailableFromFlags(liquid: boolean, api: boolean): boolean {
  return liquid && api
}

export function hasIosNativeGlass(): boolean {
  return false
}

export interface AndroidBackdropInfo {
  supported?: boolean
  sdkIntFull?: number
}

/** Android 13(API 33)+ 才启用 AGSL 真玻璃。 */
export function androidGlassAvailableFromInfo(
  info: AndroidBackdropInfo | null | undefined,
): boolean {
  return !!info && androidApiLevel(info.sdkIntFull ?? 0) >= 33
}

export function platformBackdropFromInfo(info: AndroidBackdropInfo | null | undefined): boolean {
  return !!info?.supported
}

/** 把 sdkIntFull(major*100000+minor)还原成 API 号;旧包给裸 API 号时原样返回。 */
export function androidApiLevel(sdkIntFull: number): number {
  if (!Number.isFinite(sdkIntFull) || sdkIntFull <= 0) return 0
  return sdkIntFull >= 100000 ? Math.floor(sdkIntFull / 100000) : sdkIntFull
}

export function hasAndroidNativeGlass(): boolean {
  return false
}

export function hasAndroidPlatformBackdrop(): boolean {
  return false
}

export type NativeGlassTarget = 'ios' | 'android' | null

/** 小程序 / H5 永远走现有兜底玻璃。 */
export function nativeGlassTarget(): NativeGlassTarget {
  return null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
