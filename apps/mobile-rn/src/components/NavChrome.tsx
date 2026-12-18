// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { TAB_BAR_GAP_TOP_PX } from '@ihui/shared/ui/tab-bar-spec'
import { HEADER_HEIGHT_PX, HEADER_INSET_PX, HeaderSurface, BarHaloMask } from '@ihui/rn-app'
import type { BarHaloBlurTargetRef } from '@ihui/rn-app'
import { currentRnTheme, tokens } from '../theme/active-tokens'

/**
 * 悬浮顶栏为内容让出的高度(px)。
 *
 * 主 Tab 的顶栏没有副标题,行高固定 44;再加顶隙 6。屏幕把内容铺到 y=0、
 * 顶栏改成绝对悬浮兄弟层时,滚动内容用这个常量做 `paddingTop`,首屏不会
 * 钻到顶栏下面;滚动后内容仍会从顶栏背后经过,顶栏才有可悬浮的层次。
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
 * 圆角/描边/悬浮投影。这里只保留原生顶栏的停靠留边、悬浮定位与旧二进制兜底。
 *
 * 2026-12-18 李总「顶部标题栏跟底部菜单栏要做项目统一的悬浮起来的效果」:
 * 顶栏外围保持全透明,悬浮层次由 HeaderSurface 的统一投影给出(与 TabBar 同源)。
 *
 * 2026-12-18 晚李总「那怎么不透明呢 还有顶部标题栏上下左右也得是啊」:
 * overlay 档正文从顶栏背后穿过时,补一枚共享 `BarHaloMask`(anchor='top')围住顶栏四周 ——
 * 页底色只到半透明浓度(封顶 0.68),左右留白与壳底下方仍是看得见正文的柔化过渡。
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
  /**
   * 本屏正文取样目标(2026-12-18 李总「模糊呢?没模糊效果吗」)。
   *
   * 传了才会在顶栏四周做真背景模糊;正文必须包在同一个 `<BarHaloBlurTarget>` 里,
   * 且该容器要在 halo 之外(不能把 halo 自己也采进模糊范围)。
   */
  blurTarget?: BarHaloBlurTargetRef | null
  /** 取样目标就绪代次(变化即重建模糊层完成绑定) */
  blurVersion?: number
}

export function NavChrome({
  children,
  colorScheme,
  overlay = false,
  blurTarget = null,
  blurVersion = 0,
}: NavChromeProps) {
  return (
    <>
      {overlay ? (
        <BarHaloMask
          anchor="top"
          color={tokens.surface.bg}
          barPx={HEADER_HEIGHT_PX}
          blurTarget={blurTarget}
          blurVersion={blurVersion}
          style={styles.halo}
          testID="nav-chrome-halo"
        />
      ) : null}
      <View style={[styles.wrap, overlay && styles.overlay]}>
        <HeaderSurface colorScheme={colorScheme ?? currentRnTheme()} style={styles.surface}>
          {children}
        </HeaderSurface>
      </View>
    </>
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
    // 悬浮层级必须越过后续屏体:正文是后挂的兄弟层,仅靠 DOM 顺序会被它整片盖住。
    // zIndex 在 Web/iOS 生效;Android 同时有 HeaderSurface 的统一 elevation 抬层。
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
  /** 顶栏四周透明柔光遮罩:通栏铺满屏幕宽,层级压在悬浮顶栏(20)之下、正文之上。 */
  halo: {
    left: 0,
    right: 0,
    zIndex: 19,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
