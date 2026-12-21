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
 *  - 离开远控后才恢复竖屏并交还系统方向。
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

/** 远控屏方向锁代数：防止快速进出时上一屏的延时解锁把下一屏的横屏解掉。 */
let immersiveLockGeneration = 0

/** 远控画面强制横屏：Activity 级锁向，压过系统「自动旋转/方向锁定」开关。 */
export function lockRemoteLandscape(): void {
  immersiveLockGeneration += 1
  orientationBridge?.lockLandscape()
}

/**
 * 退出远控后交还方向（2026-12-11 真机定谳）。
 *
 * 只把方向交还系统（unspecified）是不够的：系统「自动旋转」关着时会停在最后一次的
 * 横屏。所以先锁竖屏让用户立刻可用，再把方向交还系统；期间若又进了远控
 * （generation 变了）就不再解锁。
 */
export function restorePortraitOrientation(): void {
  if (!orientationBridge) return
  immersiveLockGeneration += 1
  const generation = immersiveLockGeneration
  orientationBridge.lockPortrait()
  setTimeout(() => {
    if (immersiveLockGeneration !== generation) return
    orientationBridge.unlock()
  }, 800)
}
