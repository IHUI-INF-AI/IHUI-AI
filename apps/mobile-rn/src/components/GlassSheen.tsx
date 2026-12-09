// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * GlassSheen —— 弹窗 / 弹层 / 浮层的玻璃受光层(2026-12-09 李总「提示弹窗全部统一」)。
 *
 * 为什么单独成件:`GLASS_MODAL_SURFACE` 只给底色与投影,没有受光就会读成"白卡";
 * 而 `GlassBarLighting` 必须被**圆角裁掉**才能画满整块面(斜向柔光/色散是整块铺的),
 * 直接把 `overflow:'hidden'` 加在弹窗容器上又会把外投影裁回盒内(顶栏底栏已踩过的坑)。
 * 于是这里做一层**绝对定位的裁剪罩**:不改宿主布局、不碰宿主阴影,只负责把受光层
 * 收进圆角里。
 *
 * 两种形态:
 * - `modal`(居中说明卡):四角同圆角,受光边贴整圈圆角(贴合真实玻璃边缘的 facing light);
 * - `sheet`(底部上滑弹层):只有上沿圆角,受光边退回顶部 1px 横向渐变线,
 *   底角保持直角、不画弧形,免得贴屏底的那条边露出一段假圆弧。
 *
 * 用法(必须是宿主容器的**第一个子节点**,它自己不吃布局):
 *   <View style={styles.sheet}>
 *     <GlassSheen variant="sheet" />
 *     ...内容
 *   </View>
 */
import { StyleSheet, View } from 'react-native'
import { rnRadius } from '@ihui/design-tokens'
import { GlassBarLighting } from './GlassBarLighting'

export type GlassSheenVariant = 'modal' | 'sheet'

export interface GlassSheenProps {
  variant?: GlassSheenVariant
  /** 圆角(px);缺省与 GLASS_MODAL_SURFACE 的 `rnRadius['2xl']` 对齐。 */
  radius?: number
}

export function GlassSheen({ variant = 'modal', radius = rnRadius['2xl'] }: GlassSheenProps = {}) {
  const clip =
    variant === 'sheet'
      ? {
          borderTopLeftRadius: radius,
          borderTopRightRadius: radius,
          borderBottomLeftRadius: 0,
          borderBottomRightRadius: 0,
        }
      : { borderRadius: radius }

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, clip, styles.clip]}>
      {/* sheet 不给 radius:GlassBarLighting 只在顶边画 1px 受光,底角不出现假圆弧 */}
      {variant === 'sheet' ? <GlassBarLighting /> : <GlassBarLighting radius={radius} />}
    </View>
  )
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
