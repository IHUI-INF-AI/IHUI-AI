// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ReactNode, RefObject } from 'react'
import { StyleSheet, View } from 'react-native'
import { TAB_BAR_GAP_TOP_PX } from '@ihui/shared/ui/tab-bar-spec'
import { GLASS_HEADER_HEIGHT_PX, GLASS_HEADER_INSET_PX, GlassHeaderSurface } from '@ihui/rn-app'
import { currentRnTheme } from '../theme/active-tokens'

/**
 * 悬浮顶栏为内容让出的高度(px)。
 *
 * 主 Tab 的顶栏没有副标题,行高固定 44;再加顶隙 6。屏幕把内容铺到 y=0、
 * 顶栏改成绝对悬浮兄弟层时,滚动内容用这个常量做 `paddingTop`,首屏不会
 * 钻到顶栏下面;滚动后内容仍会从顶栏背后经过,玻璃才有可折射的像素。
 *
 * 2026-12-06:玻璃壳高度与共享 `<GlassHeader>` 统一为 56,行内容 44 在壳内
 * 垂直居中;本常量随壳高改为 56 + 6。
 */
export const NAV_CHROME_OVERLAY_HEIGHT = GLASS_HEADER_HEIGHT_PX + TAB_BAR_GAP_TOP_PX

/**
 * 顶栏承载件 —— 全端唯一实现。
 *
 * 2026-12-06 统一:玻璃面不再由本文件自绘,交给共享 `GlassHeaderSurface`;
 * 共享 `<GlassHeader>` 与原生 `<NavChrome>` 因此使用同一枚玻璃壳、同一套
 * 圆角/描边/取样源。这里只保留原生顶栏的停靠留边、悬浮定位与旧二进制兜底。
 */
export interface NavChromeProps {
  children: ReactNode
  /**
   * 本屏明暗。缺省时取 App 内生效主题(`currentRnTheme()`),而不是系统值。
   * 2026-12-10 真机实拍:系统亮色 + App 内暗色时,玻璃壳按系统色渲染成亮玻璃,
   * 压在全黑的智能体页上像贴了一张浅色卡;用户手动切主题后应跟随 App 主题。
   */
  colorScheme?: 'light' | 'dark'
  /**
   * Android 13–16 的背景取样源名称。
   *
   * 必须是本屏 `BlurTargetView` 的同名兄弟层(不能把顶栏包在取样源里面,否则
   * `SourceBackdrop.source` 会判定“玻璃在自己的源里”并返回 null)。iOS 忽略。
   */
  backdropSource?: string
  /**
   * Android 真模糊取样目标。
   *
   * 只有内容会滚到页头背后的悬浮顶栏(首页/智能体/社区)才传:复用本屏
   * `BlurTargetView` 的 ref,顶栏才能用 expo-blur 糊掉底下正文;不传则保持
   * 静态冷蓝玻璃面(二级页正文不会压到页头,不需要多一层 GPU 模糊)。
   */
  blurTarget?: RefObject<unknown>
  /**
   * 绝对悬浮在屏幕顶部(Tab 主屏布局反转用)。
   *
   * 只负责定位,不改变玻璃外观;屏幕要自己给滚动内容补
   * `NAV_CHROME_OVERLAY_HEIGHT` 的顶部让位。
   */
  overlay?: boolean
}

export function NavChrome({
  children,
  colorScheme,
  backdropSource,
  blurTarget,
  overlay = false,
}: NavChromeProps) {
  return (
    <View style={[styles.wrap, overlay && styles.overlay]}>
      <GlassHeaderSurface
        colorScheme={colorScheme ?? currentRnTheme()}
        backdropSource={backdropSource}
        blurTarget={blurTarget}
        style={styles.surface}
      >
        {children}
      </GlassHeaderSurface>
      {/* 2026-12-13 摘除向下投影(原 <GlassBarShadow insetX={...} />)。
          浅色页底上 18dp 的 #17344F 渐变最暗压到 RGB 223(v21 实拍 x=540 y=270),
          视觉上就是"玻璃胶囊下面还压着一块更大的板" —— 用户两轮实报的正是这条。
          胶囊自身有 1px 描边 + 原生模糊,层次已足够;暗色下黑色投影本来就看不见,
          留着只是让每个屏都多一条读不出来的灰带。 */}
    </View>
  )
}

const styles = StyleSheet.create({
  surface: {
    minHeight: GLASS_HEADER_HEIGHT_PX,
    justifyContent: 'center',
  },
  wrap: {
    marginHorizontal: GLASS_HEADER_INSET_PX,
    // 与共享 `<GlassHeader>` 同顶线:状态栏下直接起玻璃壳,不再留 6dp 顶隙。
    // 悬浮档的 `NAV_CHROME_OVERLAY_HEIGHT` 仍保留 56 + 6,多出的 6 作正文让位。
    marginTop: 0,
    // 下投影必须越过后续屏体:正文是后挂的不透明兄弟层,仅靠 DOM 顺序会被它整片盖住。
    // zIndex 在 Web/iOS 生效;Android 同时有 surface 的 elevation=10 抬层。
    position: 'relative',
    zIndex: 2,
  },
  /** 悬浮顶栏:内容铺到 y=0,顶栏作为绝对兄弟层压在内容之上。 */
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
