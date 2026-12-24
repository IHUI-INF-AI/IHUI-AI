// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { createContext, useContext } from 'react'

/**
 * 品牌启动屏是否已完全退场。
 *
 * 冷启动时 AppContent(含首屏)会提前挂载在品牌启动屏下面预热认证、导航和数据;
 * 如果余额入场滚动只认「首次拿到数据」这一件事,动画会在启动屏遮挡期间跑完,用户根本看不到。
 * App.tsx 在 launchVisible 归 false(淡出结束)时把值翻成 true;脱离 App 渲染(测试等)默认 true。
 */
export const LaunchRevealContext = createContext(true)

export function useLaunchRevealed(): boolean {
  return useContext(LaunchRevealContext)
}
