// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useState, type RefObject } from 'react'
import { Platform, StyleSheet, View } from 'react-native'
import { nativeGlassTarget } from '../theme/native-glass'
import { NativeGlassSurface } from './NativeGlassSurface'
import { GlassBarLighting } from './GlassBarLighting'
import { BlurView, backdropSourceFor } from '@/platform/blur'
import { withAlpha } from '@ihui/design-tokens'
import { currentRnTheme, tokens } from '../theme/active-tokens'

/**
 * 共享屏页头的 RN 真玻璃背景(2026-12-06)。
 *
 * `packages/app` 的 GlassHeader 只提供插槽,真玻璃在这里落地:
 * - iOS 26+:`GlassView` 系统材质;
 * - Android 13–16:同尺寸 `GlassBackdropSource` + `AndroidGlassView` AGSL 折射;
 * - 没有取样源(二级页没有 GlassScreen):退成**静态玻璃面**(glass.bg + 受光层),
 *   不再用 `NavGlassAmbient` 假取样 —— 那层"环境光渐变"在白底页上会晕出一圈脏黄,
 *   正是李总截图里顶栏左上的那团黄。
 */
export function GlassHeaderBackdrop({
  borderRadius = 0,
  backdropSource,
  blurTarget,
}: {
  borderRadius?: number
  backdropSource?: string
  blurTarget?: RefObject<unknown>
}) {
  const target = nativeGlassTarget()
  // 2026-12-10 真机实拍:此前整块玻璃只有亮色档(冷蓝 #c7e0f5 / 近白 #e8f1fa),
  // 系统亮色 + App 内暗色时,顶栏成了压在黑页上的一张浅色卡。这里与底栏同一口径:
  // 按 App 内生效主题取 surface.dark / surface.light,明暗两档同源。
  const scheme = currentRnTheme()
  const glassTint = scheme === 'dark' ? tokens.surface.dark : tokens.surface.light
  const solidGlass = withAlpha(glassTint, 0.985)
  // expo-blur 的 Android 模糊只在 BlurView 首次挂载时解析 blurTarget;
  // 页头比正文 BlurTargetView 先挂,首帧 ref 还是 null,不补一次重渲染就会
  // 永远停在"无模糊"的透明层(正文透成可读的字)。等 ref 落位后再挂 BlurView。
  const [targetReady, setTargetReady] = useState(false)
  useEffect(() => {
    if (blurTarget?.current) setTargetReady(true)
  }, [blurTarget])

  if (!target) {
    // 2026-12-14 修(李总「返回按钮那行根本没任何变化」):
    // 此前这里直接 `return null` —— Android 13~16 的 hidden API 把 AGSL 折射拒掉后,
    // nativeGlassTarget() 恒为 null,整个玻璃层连同 GlassBarLighting 受光层一起消失,
    // 顶栏只剩页面底色,看起来就是「什么都没画」。
    // 没有原生玻璃时也必须退成一块静态介质:半透明 tint + 受光层,
    // 至少读得出「这里有一块玻璃」,而不是留一片空白。
    return (
      <View style={[styles.fill, { borderRadius, overflow: 'hidden' }]}>
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: withAlpha(glassTint, scheme === 'dark' ? 0.5 : 0.42) },
          ]}
        />
        <GlassBarLighting radius={borderRadius} />
      </View>
    )
  }

  // iOS 的 GlassView 不依赖取样源,直接铺系统材质(自带折射与受光)。
  if (target === 'ios') {
    return (
      <View style={[styles.fill, { borderRadius, overflow: 'hidden' }]}>
        <NativeGlassSurface
          style={StyleSheet.absoluteFill}
          cornerRadius={borderRadius}
          variant="clear"
          blurRadius={8}
          refraction={false}
        />
      </View>
    )
  }

  // Android 13+ 优先走原生 RenderEffect 真取样。这里不再用高不透明底色遮字:
  // 原生层读的是本屏 BlurTargetView 的真实像素，模糊后再叠一层极淡冷蓝,
  // 滚动正文会以模糊色块从玻璃里透出来,而不是被 0.985 近实底盖成一块塑料片。
  // 2026-12-14:模块的 Refbackdrop 在 API 33~36 被系统 hidden API 拒绝(恒落 FLAT),
  // 所以这里只在 nativeGlassTarget 真的给出 'android' 时走原生材质;否则落到下面的
  // expo-blur 真模糊分支 —— 磨砂是看得见的,灰平面是假的。
  const androidBackdrop = backdropSource ?? (blurTarget ? backdropSourceFor(blurTarget) : undefined)
  if (Platform.OS === 'android' && androidBackdrop && target === 'android') {
    return (
      <View style={[styles.fill, { borderRadius, overflow: 'hidden' }]}>
        <NativeGlassSurface
          style={StyleSheet.absoluteFill}
          cornerRadius={borderRadius}
          variant="regular"
          backdropSource={androidBackdrop}
          // 2026-12-11 李总三度报「液态玻璃样式都丢了」:12-10 为压正文透字把 tint 抬到
          // 暗 0.90 / 亮 0.86,实拍就成了压在页面上的一块灰蓝实色卡 —— 模糊在、玻璃没了。
          // 本轮与底栏 12% 白同口径回归:降回暗 0.42 / 亮 0.38,字继续由 RenderEffect
          // 真取样模糊兜住(blurRadius 24),玻璃受光由 GlassBarLighting 承接;
          // 只有「无取样源的二级页静态面」才保留近实底(下方 solidGlass 分支)。
          tintColor={withAlpha(glassTint, scheme === 'dark' ? 0.42 : 0.38)}
          blurRadius={24}
          // 2026-12-14:开回 AGSL 边缘折射(关掉只剩模糊,顶栏读成磨砂白条)
          refraction
        />
        <GlassBarLighting radius={borderRadius} />
      </View>
    )
  }

  // Android 悬浮顶栏:拿到本屏 BlurTargetView 的 ref 时，用和底栏同一套
  // expo-blur(dimezis)真模糊 —— 正文滚到页头背后会被糊成色块，不再是
  // "半透明白卡上叠一行可读的字"。只有首页/智能体/社区这类内容会钻到
  // 页头背后的主屏才传 ref；二级页不传，继续走下面的静态玻璃。
  const androidBlur = Platform.OS === 'android' && targetReady
  if (androidBlur) {
    return (
      <View style={[styles.fill, { borderRadius, overflow: 'hidden' }]}>
        {/* 底衬:即使某台机器上 dimezis 模糊没生效,正文也只剩 35% 影,不会读出字。
            模糊生效时它被糊层盖住,只贡献冷蓝底色。(2026-12-11 与原生取样分支同批
            从 0.985 近实底降到 0.35,玻璃感回归) */}
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(glassTint, 0.35) }]}
        />
        <BlurView
          intensity={scheme === 'dark' ? 68 : 74}
          tint={scheme === 'dark' ? 'dark' : 'light'}
          blurMethod="dimezisBlurView"
          blurTarget={blurTarget as RefObject<View | null>}
          style={StyleSheet.absoluteFill}
        />
        {/* 与底栏同一枚冷蓝 tint：模糊层只负责糊，颜色由这层定，顶底才同色。
            2026-12-11 同批降档(暗 0.42 / 亮 0.38):12-10 为压透字抬到 0.90/0.86,
            实拍成压在页面上的实色卡;字改由 BlurView(intensity 68/74) 兜住。 */}
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: withAlpha(glassTint, scheme === 'dark' ? 0.42 : 0.38) },
          ]}
        />
        <GlassBarLighting radius={borderRadius} />
      </View>
    )
  }

  // Android 二级页:内容不会滚到页头背后，静态玻璃面即可(不额外吃一层 GPU)。
  return (
    <View style={[styles.fill, { borderRadius, overflow: 'hidden' }]}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: solidGlass }]} />
      <GlassBarLighting radius={borderRadius} />
    </View>
  )
}

const styles = StyleSheet.create({
  fill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
