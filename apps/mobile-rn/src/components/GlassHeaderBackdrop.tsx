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

  if (!target) return null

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
  const androidBackdrop = backdropSource ?? (blurTarget ? backdropSourceFor(blurTarget) : undefined)
  if (Platform.OS === 'android' && androidBackdrop) {
    return (
      <View style={[styles.fill, { borderRadius, overflow: 'hidden' }]}>
        <NativeGlassSurface
          style={StyleSheet.absoluteFill}
          cornerRadius={borderRadius}
          variant="clear"
          backdropSource={androidBackdrop}
          // 2026-12-10 真机二轮实证(与底栏同一条结论):0.52 档下正文滚到页头背后时
          // 「智能体 / 模型选择」这类正文标题会与页头标题同屏可读,用户看到两层字叠在
          // 一起、分不清哪行是页头。抬到与底栏同口径(暗 0.90 / 亮 0.86):正文只留极淡
          // 色块,页头文字重新成为这一条唯一的可读层,玻璃感仍由 blurRadius+受光层承担。
          tintColor={withAlpha(glassTint, scheme === 'dark' ? 0.9 : 0.86)}
          blurRadius={24}
          refraction={false}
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
        {/* 底衬:即使某台机器上 dimezis 模糊没生效,正文也只剩 10% 影,不会读出字。
            模糊生效时它被糊层盖住,只贡献冷蓝色。 */}
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: solidGlass }]}
        />
        <BlurView
          intensity={scheme === 'dark' ? 68 : 74}
          tint={scheme === 'dark' ? 'dark' : 'light'}
          blurMethod="dimezisBlurView"
          blurTarget={blurTarget as RefObject<View | null>}
          style={StyleSheet.absoluteFill}
        />
        {/* 与底栏同一枚冷蓝 tint：模糊层只负责糊，颜色由这层定，顶底才同色。
            2026-12-10 与原生玻璃路径同口径抬档(暗 0.90 / 亮 0.86):0.55 档在 dimezis
            模糊强度不足的机型上仍会读出背后正文,页头标题被抢读。 */}
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: withAlpha(glassTint, scheme === 'dark' ? 0.9 : 0.86) },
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
