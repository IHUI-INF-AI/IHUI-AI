// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { EDGE_FADE_HEIGHT_PX } from '@ihui/shared/ui/bottom-fade-spec'
import { TAB_BAR_GAP_TOP_PX } from '@ihui/shared/ui/tab-bar-spec'
import { HEADER_HEIGHT_PX, HEADER_INSET_PX, HeaderSurface } from '@ihui/rn-app'
import { currentRnTheme, tokens } from '../theme/active-tokens'
import BottomFadeMask from './BottomFadeMask'

/**
 * 悬浮顶栏为内容让出的高度(px)。
 *
 * 主 Tab 的顶栏没有副标题,行高固定 44;再加顶隙 6。屏幕把内容铺到 y=0、
 * 顶栏改成绝对悬浮兄弟层时,滚动内容用这个常量做 `paddingTop`,首屏不会
 * 钻到顶栏下面;滚动后内容仍会从顶栏背后经过,顶栏才有可折射的像素。
 *
 * 2026-12-06:顶栏壳高度与共享 `<PageHeader>` 统一为 56,行内容 44 在壳内
 * 垂直居中;本常量随壳高改为 56 + 6。
 */
export const NAV_CHROME_OVERLAY_HEIGHT = HEADER_HEIGHT_PX + TAB_BAR_GAP_TOP_PX

/**
 * 顶栏承载件 —— 全端唯一实现。
 *
 * 2026-12-06 统一:顶栏面不再由本文件自绘,交给共享 `HeaderSurface`;
 * 共享 `<PageHeader>` 与原生 `<NavChrome>` 因此使用同一枚顶栏壳、同一套
 * 圆角/描边/取样源。这里只保留原生顶栏的停靠留边、悬浮定位与旧二进制兜底。
 */
export interface NavChromeProps {
  children: ReactNode
  /**
   * 本屏明暗。缺省时取 App 内生效主题(`currentRnTheme()`),而不是系统值。
   * 2026-12-10 真机实拍:系统亮色 + App 内暗色时,顶栏壳按系统色渲染成亮档壳,
   * 压在全黑的智能体页上像贴了一张浅色卡;用户手动切主题后应跟随 App 主题。
   */
  colorScheme?: 'light' | 'dark'
  /**
   * 绝对悬浮在屏幕顶部(Tab 主屏布局反转用)。
   *
   * 只负责定位,不改变外观;屏幕要自己给滚动内容补
   * `NAV_CHROME_OVERLAY_HEIGHT` 的顶部让位。
   */
  overlay?: boolean
}

export function NavChrome({
  children,
  colorScheme,
  overlay = false,
}: NavChromeProps) {
  return (
    <View style={[styles.wrap, overlay && styles.overlay]}>
      <HeaderSurface
        colorScheme={colorScheme ?? currentRnTheme()}
        style={styles.surface}
      >
        {children}
      </HeaderSurface>
      {/* 2026-12-16 悬浮顶栏底边渐隐(李总「顶部标题栏容器底边下方怎么没有跟底部
          菜单栏顶部一样的模糊遮罩」):悬浮档正文从顶栏壳底边经过,壳底此前是一刀切;
          这里沿壳底边往下贴一层「页面底色 → 同色透明」渐隐,高度/停点与底栏停靠态
          顶部同一份 bottom-fade-spec。只在 overlay 渲染 —— 普通流内顶栏下方正文并
          不穿过它,凭空压一条渐隐只会盖住首行内容。 */}
      {overlay ? (
        <View pointerEvents="none" testID="nav-chrome-fade" style={styles.fade}>
          <BottomFadeMask edge="top" color={tokens.surface.bg} />
        </View>
      ) : null}
      {/* 2026-12-15 无投影、无玻璃:导航壳只画实底与中性描边。
          浅色页底上 18dp 的 #17344F 渐变最暗压到 RGB 223(v21 实拍 x=540 y=270),
          视觉上就是"胶囊下面还压着一块更大的板" —— 用户两轮实报的正是这条。
          胶囊自身有 1px 描边 + 原生模糊,层次已足够;暗色下黑色投影本来就看不见,
          留着只是让每个屏都多一条读不出来的灰带。 */}
    </View>
  )
}

const styles = StyleSheet.create({
  surface: {
    minHeight: HEADER_HEIGHT_PX,
    justifyContent: 'center',
  },
  wrap: {
    marginHorizontal: HEADER_INSET_PX,
    // 与共享 `<PageHeader>` 同顶线:状态栏下直接起顶栏壳,不再留 6dp 顶隙。
    // 悬浮档的 `NAV_CHROME_OVERLAY_HEIGHT` 仍保留 56 + 6,多出的 6 作正文让位。
    marginTop: 0,
    // 下投影必须越过后续屏体:正文是后挂的不透明兄弟层,仅靠 DOM 顺序会被它整片盖住。
    // zIndex 在 Web/iOS 生效;Android 同时有 surface 的 elevation=10 抬层。
    position: 'relative',
    zIndex: 2,
  },
  /**
   * 悬浮顶栏:内容铺到 y=0,顶栏作为绝对兄弟层压在内容之上。
   * 左右直接钉在页面留白上。绝对定位再写 left/right 为 0 并叠外边距时,
   * Android 上外边距落不全,顶栏会比正文左边缘少大约 5dp。
   */
  overlay: {
    position: 'absolute',
    top: 0,
    left: HEADER_INSET_PX,
    right: HEADER_INSET_PX,
    marginHorizontal: 0,
    zIndex: 20,
  },
  /**
   * 悬浮顶栏底边渐隐层:底边贴顶栏壳底(= HEADER_HEIGHT_PX,壳 minHeight 56 且
   * 行高 44 居中其内);左右反向抵消 wrap 的 pagePadX 缩进,与底栏遮罩一样铺满
   * 整屏宽(底栏胶囊同样左右缩进、遮罩通栏)。
   */
  fade: {
    position: 'absolute',
    left: -HEADER_INSET_PX,
    right: -HEADER_INSET_PX,
    top: HEADER_HEIGHT_PX,
    height: EDGE_FADE_HEIGHT_PX,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
