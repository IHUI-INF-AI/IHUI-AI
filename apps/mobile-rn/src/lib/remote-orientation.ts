// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { NativeModules, Platform } from 'react-native'

/**
 * 远控画面屏幕方向锁（2026-12-21 从 WebViewScreen 抽出的单一实现）。
 *
 * 契约：
 *  - 进入远控电脑画面即锁横屏（Activity 级 SENSOR_LANDSCAPE，压过系统竖屏锁）；
 *  - 远控期间不接受竖屏；
 *  - 离开远控后锁回竖屏（常态永久竖屏，不交还系统自动旋转）。
 */
type OrientationBridge = {
  lockLandscape: () => void
  lockPortrait: () => void
  unlock: () => void
}

const orientationBridge: OrientationBridge | undefined =
  Platform.OS === 'android'
    ? (NativeModules.IHUIOrientation as OrientationBridge | undefined)
    : undefined

/** 远控画面强制横屏：Activity 级锁向，压过系统「自动旋转/方向锁定」开关。 */
export function lockRemoteLandscape(): void {
  orientationBridge?.lockLandscape()
}

/**
 * 退出远控后回到竖屏（2026-12-21 李总定规：应用常态永久竖屏，仅远控画面横屏）。
 *
 * 不调用 unlock：MainActivity 的静态基线已是 portrait，这里显式锁回 PORTRAIT，
 * 既保证离开远控立即回竖屏，也防止系统自动旋转开关把应用留在横屏。
 */
export function restorePortraitOrientation(): void {
  if (!orientationBridge) return
  orientationBridge.lockPortrait()
}
