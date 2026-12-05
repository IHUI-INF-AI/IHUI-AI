// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useId } from 'react'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { TAB_BAR_GAP_TOP_PX, TAB_BAR_MARGIN_H_PX } from '@ihui/shared/ui/tab-bar-spec'
import { NAVBAR_ROW_HEIGHT_PX } from '@ihui/shared/ui/navbar-spec'
import { rnRadius } from '@ihui/design-tokens'
import {
  GLASS_BAR_CLIP,
  GLASS_BAR_NATIVE_OVERRIDE,
  GLASS_BAR_SURFACE,
} from '../theme/glass-bar-surface'
import { tokens } from '../theme/active-tokens'
import { loadAndroidGlassModule, nativeGlassTarget } from '../theme/native-glass'
import { GlassBarLighting } from './GlassBarLighting'
import { NativeGlassSurface } from './NativeGlassSurface'
import { NavGlassAmbient } from './NavGlassAmbient'

/**
 * 悬浮顶栏为内容让出的高度(px)。
 *
 * 主 Tab 的顶栏没有副标题,行高固定 44;再加顶隙 6。屏幕把内容铺到 y=0、
 * 顶栏改成绝对悬浮兄弟层时,滚动内容用这个常量做 `paddingTop`,首屏不会
 * 钻到顶栏下面;滚动后内容仍会从顶栏背后经过,玻璃才有可折射的像素。
 */
export const NAV_CHROME_OVERLAY_HEIGHT = NAVBAR_ROW_HEIGHT_PX + TAB_BAR_GAP_TOP_PX

/**
 * 顶栏承载件 —— 全端唯一实现。
 *
 * 2026-11-24 用户定稿:顶栏与底部菜单栏共用同一套玻璃 token(背景、描边、圆角、阴影、模糊),
 * 改 `theme/glass-bar-surface.ts` 一处,顶部与底部同时生效。整条顶栏是一枚悬浮玻璃条,
 * 左右留边与底部胶囊同一垂直线,顶部留 6px 呼吸。
 *
 * 2026-11-27 四向投影修复:承载拆成「投影面 → 圆角裁剪」两层。投影面 `wrap` 不再
 * `overflow: hidden`,只投背景/描边/阴影;内层 `clip` 才裁行内内容。`wrap` 同时显式
 * 抬起 `position:relative + zIndex`,把下投影画在后续不透明正文层之上 —— 此前下投影
 * 被 `CommunityMainScreen` 的 `surface.bg` 正文盖住,四向只剩上缘一小截,正是用户实拍。
 *
 * 状态栏 inset 带仍由 App.tsx 根 View 按路由取色;凡渲染 NavBar 的路由都应取
 * `tokens.surface.bg`(与页面壳同档),由 `tests/nav-chrome-route-parity.test.ts` 现读锁住。
 *
 * 小程序差异(2026-11-27 实拍):微信自定义导航栏页里,`rgba(255,255,255,0.6)` 的透明玻璃
 * 在模拟器/端内合成到独立图层时按黑底混色,顶栏会整条发黑;页面根容器本身是 #F5F5F5。
 * 小程序端改用同档不透明 surface.bg 作底,保留圆角/描边/阴影,视觉与 web/RN 玻璃面同色,
 * 不再依赖端内可能缺失的 backdrop 合成。
 */
export interface NavChromeProps {
  children: ReactNode
  /**
   * Android 13–16 的背景取样源名称。
   *
   * 必须是本屏 `BlurTargetView` 的同名兄弟层(不能把顶栏包在取样源里面,否则
   * `SourceBackdrop.source` 会判定“玻璃在自己的源里”并返回 null)。iOS 忽略。
   */
  backdropSource?: string
  /**
   * 绝对悬浮在屏幕顶部(Tab 主屏布局反转用)。
   *
   * 只负责定位,不改变玻璃外观;屏幕要自己给滚动内容补
   * `NAV_CHROME_OVERLAY_HEIGHT` 的顶部让位。
   */
  overlay?: boolean
}

export function NavChrome({ children, backdropSource, overlay = false }: NavChromeProps) {
  const target = nativeGlassTarget()
  // 2026-12-05 二级页边界:没有页面级取样源时,在玻璃自身位置铺一层品牌环境光,
  // 再用同尺寸的 GlassBackdropSource 供 Android 13–16 采样。这样 69 个二级页
  // 不需要逐屏改滚动布局,也能拿到同一枚系统材质;主 Tab 有真实正文取样源时不加,
  // 避免把已有内容折射盖掉。
  const ambientSource = `ihui-nav-ambient-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const localAmbient = !backdropSource
  const nativeGlass = target === 'ios' || target === 'android'
  const GlassBackdropSource =
    target === 'android' && localAmbient ? loadAndroidGlassModule()?.GlassBackdropSource : null

  if (nativeGlass) {
    return (
      <View style={[styles.wrap, styles.nativeWrap, overlay && styles.overlay]}>
        {localAmbient ? (
          GlassBackdropSource ? (
            <GlassBackdropSource name={ambientSource} style={styles.ambient} pointerEvents="none">
              <NavGlassAmbient />
            </GlassBackdropSource>
          ) : (
            <View pointerEvents="none" style={styles.ambient}>
              <NavGlassAmbient />
            </View>
          )
        ) : null}
        <NativeGlassSurface
          style={styles.nativeClip}
          cornerRadius={rnRadius.xl}
          variant="clear"
          blurRadius={8}
          backdropSource={
            backdropSource ?? (localAmbient && target === 'android' ? ambientSource : undefined)
          }
        >
          {children}
        </NativeGlassSurface>
      </View>
    )
  }

  return (
    <View style={[styles.wrap, overlay && styles.overlay]}>
      <View style={styles.clip}>
        <GlassBarLighting />
        {children}
      </View>
    </View>
  )
}

// 小程序宿主的判据用全局 wx,而不是 Platform.OS:Taro RN 兼容层把 OS 报成 ios/android,
// 按 OS 判断会漏掉真机/模拟器上的小程序宿主。RN 端全局没有 wx,分支自然为 false。
const MINIAPP_HOST = typeof (globalThis as { wx?: unknown }).wx !== 'undefined'

const styles = StyleSheet.create({
  wrap: {
    ...GLASS_BAR_SURFACE,
    ...(MINIAPP_HOST ? { backgroundColor: tokens.surface.bg } : null),
    marginHorizontal: TAB_BAR_MARGIN_H_PX,
    marginTop: TAB_BAR_GAP_TOP_PX,
    // 下投影必须越过后续屏体:正文是后挂的不透明兄弟层,仅靠 DOM 顺序会被它整片盖住。
    // zIndex 在 Web/iOS 生效;Android 同时有 surface 的 elevation=10 抬层。
    position: 'relative',
    zIndex: 2,
  },
  clip: {
    ...GLASS_BAR_CLIP,
  },
  /** 真玻璃外框:只留投影,透明底/去描边交给系统材质。 */
  nativeWrap: {
    ...GLASS_BAR_NATIVE_OVERRIDE,
  },
  /** 顶栏自身的环境取样层:与玻璃同尺寸,不是全屏 RenderNode。 */
  ambient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: rnRadius.xl,
    overflow: 'hidden',
  },
  /** 悬浮顶栏:内容铺到 y=0,顶栏作为绝对兄弟层压在内容之上。 */
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
  },
  /** 真玻璃内容层:圆角由系统材质自己画,不用 overflow 裁掉边缘折射。 */
  nativeClip: {
    borderRadius: rnRadius.xl,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
