// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { rnSpacingFor, rnSpacing } from '@ihui/design-tokens'
import { HEADER_HEIGHT_PX, HEADER_INSET_PX, HeaderSurface, BarHaloMask } from '@ihui/rn-app'
import { currentRnTheme, tokens } from '../theme/active-tokens'

/**
 * 悬浮顶栏本体高度(px)= 共享 `<PageHeader>` 壳高。
 *
 * 供「内容自身已消费 `rnSpacingFor.pagePadTop`」的共享屏宿主使用:滚动容器只让出
 * 顶栏壳高度,顶部呼吸统一由内容首块那份 pagePadTop 承担,不会叠成两倍。
 */
export const NAV_CHROME_BAR_HEIGHT = HEADER_HEIGHT_PX

/**
 * 悬浮顶栏为内容让出的完整高度(px)= 顶栏壳高 + 页面顶部呼吸 `rnSpacingFor.pagePadTop`。
 *
 * 2026-12-19 李总「顶部标题栏到底部第一个容器的间距必须所有页都统一」:
 * 主 Tab 悬浮顶栏页的标题栏下沿到首块容器距离统一为 `rnSpacingFor.pagePadTop`(12dp)。
 * 屏幕把内容铺到 y=0、顶栏改成绝对悬浮兄弟层时,滚动内容用这个常量做 `paddingTop`,
 * 首屏不会钻到顶栏下面;滚动后内容仍会从顶栏背后经过,顶栏才有可悬浮的层次。
 * 若宿主渲染的共享屏首块已经自带 pagePadTop,宿主只用 `NAV_CHROME_BAR_HEIGHT` 让出壳高。
 */
export const NAV_CHROME_OVERLAY_HEIGHT = HEADER_HEIGHT_PX + rnSpacingFor.pagePadTop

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
 * 2026-12-18 晚李总「那怎么不透明呢 还有顶部标题栏上下左右也得是啊」→「现成的左侧
 * 侧边栏上下都有渐变遮罩啊」:overlay 档正文从顶栏背后穿过时,补一枚共享 `BarHaloMask`
 * (anchor='top')围住顶栏四周 —— 页底色实底托住顶栏整块(含左右留白),壳底往下 24px
 * 走现成 `EdgeFadeMask`(与左侧侧边栏同一份 bottom-fade-spec)渐隐到透明。
 */
interface NavChromeProps {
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
   * `NAV_CHROME_OVERLAY_HEIGHT`(首块不自带上边距)或 `NAV_CHROME_BAR_HEIGHT`
   * (首块已消费 pagePadTop)的顶部让位。
   */
  overlay?: boolean
}

export function NavChrome({
  children,
  colorScheme,
  overlay = false,
}: NavChromeProps) {
  return (
    <>
      {overlay ? (
        <BarHaloMask
          anchor="top"
          color={tokens.surface.bg}
          barPx={HEADER_HEIGHT_PX}
          sideInset={HEADER_INSET_PX}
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
    // 与共享 `<PageHeader>` 同顶线:状态栏下直接起顶栏壳,不再留顶隙。
    // 悬浮档的 `NAV_CHROME_OVERLAY_HEIGHT` = 壳高 56 + pagePadTop(12),正文首块距顶栏下沿统一 12dp。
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
    top: rnSpacing.none,
    left: HEADER_INSET_PX,
    right: HEADER_INSET_PX,
    marginHorizontal: 0,
    zIndex: 20,
  },
  /**
   * 顶栏四周透明柔光遮罩:与悬浮顶栏同宽(左右各 HEADER_INSET_PX 留白),
   * 层级压在悬浮顶栏(20)之下、正文之上;不再通栏铺满吞掉圆角外的透明留白。
   */
  halo: {
    zIndex: 19,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠