// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 原生玻璃能力探测(2026-12-05,RN 真折射路线)。
 *
 * 真折射不能在 JS 里用渐变伪造:必须由系统材质(iOS 26 UIGlassEffect)或
 * Android 13+ 的 RenderEffect + AGSL RuntimeShader 读取玻璃背后的像素。
 * 这里只做“本机能不能跑”的单一判断,具体渲染分别交给:
 * - iOS 26+:`expo-glass-effect` 的 GlassView(系统 UIGlassEffect);
 * - Android 13+:`expo-android-glass-view` 的 AndroidGlassView(AGSL 折射);
 * - 其余:TabBar / NavChrome 里已有的 expo-blur + GlassBarLighting 兜底。
 *
 * 必须用 try/catch:Expo Go 或未重打的旧 dev build 没有对应 native module 时,
 * requireNativeModule 会抛错;不能因此把整个底栏打崩,只能安静回落到旧玻璃。
 */
import { Platform } from 'react-native'
import type * as ExpoGlassEffectModule from 'expo-glass-effect'
import type * as ExpoAndroidGlassViewModule from 'expo-android-glass-view'

// 这两个包必须在运行时 require(见下方 load* 注释);静态 import 会让旧二进制在模块加载阶段崩。
/* eslint-disable @typescript-eslint/no-require-imports -- 原生模块必须运行时探测,不能静态 import */

/** iOS 玻璃包的模块类型;同样运行时加载,旧二进制没有 ExpoGlassEffect 时不能静态 import。 */
export type IosGlassModule = typeof ExpoGlassEffectModule

/** Android 玻璃包的模块类型;运行时才 require,避免 Expo Go 在模块顶层找不到 native view 就崩。 */
export type AndroidGlassModule = typeof ExpoAndroidGlassViewModule

/** 底部标签栏内容层的取样源名称;TabBar 与各屏 BlurTargetView 必须用同一枚。 */
export const TAB_BAR_GLASS_BACKDROP_SOURCE = 'ihui-tab-bar-backdrop'

let iosNativeGlass: boolean | undefined
let androidNativeGlass: boolean | undefined
let androidPlatformBackdrop: boolean | undefined
let iosGlassModule: IosGlassModule | null | undefined
let androidGlassModule: AndroidGlassModule | null | undefined

/**
 * 延迟加载 iOS 玻璃包。
 *
 * expo-glass-effect 的 *.ios.js 在模块顶层 requireNativeViewManager;旧 dev build
 * 或没有 ExpoGlassEffect 的 Expo Go 一旦静态 import 就会在 TabBar 加载阶段抛错。
 */
export function loadIosGlassModule(): IosGlassModule | null {
  if (iosGlassModule !== undefined) return iosGlassModule
  try {
    iosGlassModule = require('expo-glass-effect') as IosGlassModule
  } catch {
    iosGlassModule = null
  }
  return iosGlassModule
}

/**
 * 延迟加载 Android 玻璃包。
 *
 * 这个包的 *.android.js 在模块顶层就 requireNativeView;Expo Go / 未重打的旧包
 * 没有 ExpoAndroidGlassView 时,一旦静态 import 就会在 TabBar 加载阶段抛错。
 * 用 require + try 把它推迟到“真的判断 Android 13+ 能不能用”之后,
 * 失败就当没有原生玻璃,继续走 expo-blur 兜底。
 */
export function loadAndroidGlassModule(): AndroidGlassModule | null {
  if (androidGlassModule !== undefined) return androidGlassModule
  try {
    androidGlassModule = require('expo-android-glass-view') as AndroidGlassModule
  } catch {
    androidGlassModule = null
  }
  return androidGlassModule
}

/** iOS 系统玻璃双判:系统版本可用 + 当前二进制带 UIGlassEffect API。 */
export function iosGlassAvailableFromFlags(liquid: boolean, api: boolean): boolean {
  return liquid && api
}

/** iOS 26+ 且当前二进制里带 ExpoGlassEffect(Expo Go 也带)。 */
export function hasIosNativeGlass(): boolean {
  if (Platform.OS !== 'ios') return false
  if (iosNativeGlass !== undefined) return iosNativeGlass
  try {
    const mod = loadIosGlassModule()
    iosNativeGlass =
      !!mod &&
      iosGlassAvailableFromFlags(mod.isLiquidGlassAvailable(), mod.isGlassEffectAPIAvailable())
  } catch {
    // 旧 dev build / 未重打的二进制没有 ExpoGlassEffect:回落到现有玻璃。
    iosNativeGlass = false
  }
  return iosNativeGlass
}

/** Android 原生包的 backdrop 信息;只取判定需要的两枚字段,方便纯函数测试。 */
export interface AndroidBackdropInfo {
  supported?: boolean
  sdkIntFull?: number
}

/** Android 13(API 33)+ 才启用 AGSL 真玻璃。 */
export function androidGlassAvailableFromInfo(
  info: AndroidBackdropInfo | null | undefined,
): boolean {
  // 2026-12-14 真机定谳(Redmi 2411DRN31C / Android 16 / API 36):模块走的
  // RenderNode#setBackdropRenderEffect 是平台隐藏接口,logcat 原文
  // `hiddenapi: ...setBackdropRenderEffect... denied`,GlassLab 因此恒落 mode=FLAT
  // —— API 33~36 上「模块存在」不等于「取得到背后像素」,之前这里只看 33 下限,
  // 顶底栏与弹层全部被这层灰平面顶掉。
  // 只有平台真的给了公共 backdrop(SDK 37.2+ supported=true)才算可用;
  // 其余一律交调用方的 expo-blur 真模糊分支,宁可磨砂也不要假的平涂。
  return !!info && platformBackdropFromInfo(info)
}

/** Android 17 QPR(SDK 37.2)+ 平台自带 backdrop;以 supported 为准,不猜大版本号。 */
export function platformBackdropFromInfo(info: AndroidBackdropInfo | null | undefined): boolean {
  return !!info?.supported
}

/** 把原生包的 sdkIntFull(major*100000+minor)还原成 API 号;旧包给裸 API 号时原样返回。 */
export function androidApiLevel(sdkIntFull: number): number {
  if (!Number.isFinite(sdkIntFull) || sdkIntFull <= 0) return 0
  return sdkIntFull >= 100000 ? Math.floor(sdkIntFull / 100000) : sdkIntFull
}

/**
 * Android 13(API 33)+ 且当前二进制里带 ExpoAndroidGlassView。
 *
 * 低于 API 33 时 AndroidGlassView 只能给 blur/tint,没有折射;这时继续走
 * expo-blur + GlassBarLighting,避免“看起来换了但没真效果”。
 */
export function hasAndroidNativeGlass(): boolean {
  if (Platform.OS !== 'android') return false
  if (androidNativeGlass !== undefined) return androidNativeGlass
  try {
    const info = loadAndroidGlassModule()?.getBackdropInfo()
    // sdkIntFull 是 major*100000+minor(API 33 ⇒ 3_300_000),不是裸 API 号;
    // 直接和 33 比会把 Android 4.4 也误判成“支持折射”。
    androidNativeGlass = androidGlassAvailableFromInfo(info)
  } catch {
    // Expo Go 或不含 native module 的旧包。
    androidNativeGlass = false
  }
  return androidNativeGlass
}

/**
 * Android 17 QPR(SDK 37.2)以上平台自带 backdrop API。
 *
 * 这一档不需要页面把内容包进 `GlassBackdropSource`:系统直接读玻璃背后的
 * RenderNode,所以顶栏这类“没有独立取样源”的玻璃也能真折射。低于这一档
 * 仍必须有 `backdropSource`,否则原生模块只能退回 0.88 磨砂实底。
 *
 * 判 `supported` 而不是 `sdkInt >= 37`:37.0 / 37.1 还没有这套 API,
 * 用大版本号猜会把它们误判成“能透背景”。
 */
export function hasAndroidPlatformBackdrop(): boolean {
  if (Platform.OS !== 'android') return false
  if (androidPlatformBackdrop !== undefined) return androidPlatformBackdrop
  try {
    androidPlatformBackdrop = platformBackdropFromInfo(loadAndroidGlassModule()?.getBackdropInfo())
  } catch {
    androidPlatformBackdrop = false
  }
  return androidPlatformBackdrop
}

export type NativeGlassTarget = 'ios' | 'android' | null

/** 当前平台应使用哪一种原生玻璃;null = 走现有兜底。 */
export function nativeGlassTarget(): NativeGlassTarget {
  if (hasIosNativeGlass()) return 'ios'
  if (hasAndroidNativeGlass()) return 'android'
  return null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
