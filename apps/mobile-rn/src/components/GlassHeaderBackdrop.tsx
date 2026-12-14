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
    if (blurTarget?.current) {
      setTargetReady(true)
      return
    }
    // 2026-12-14 修:页头比正文的 BlurTargetView 先挂载,effect 跑的第一帧 ref 还是 null。
    // 此前只在这一次检查里判 `current`,一旦错过就永远停在静态介质分支 ——
    // 真机上表现为「顶栏是一块不透明的浅灰板,内容滚到后面也不糊」。
    // 改成盯 24 帧(约 0.4s),ref 一落位立刻升级成真模糊。
    let raf = 0
    let tries = 0
    const tick = () => {
      if (blurTarget?.current) {
        setTargetReady(true)
        return
      }
      if (++tries > 24) return
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [blurTarget])

  // Android 悬浮顶栏:拿到本屏 BlurTargetView 的 ref 时，用和底栏同一套
  // expo-blur(dimezis)真模糊 —— 正文滚到页头背后会被糊成色块，不再是
  // "半透明白卡上叠一行可读的字"。
  // 2026-12-14 关键重排:这一段必须排在 `if (!target)` 之前。
  // nativeGlassTarget() 在 Android 13~16 上恒为 null(hidden API 拒绝 AGSL),
  // 原顺序下真实设备永远走不到这里 —— 顶栏恒落"静态不透明介质",
  // 这就是李总反复说的「不透、没折射、啥破玩意」的根因。
  // 系统不给 RenderEffect 也要给 expo-blur:磨砂是真的,灰板是假的。
  // 2026-12-14 真机(暗档)实测:#C4C4C4 浅灰顶栏压在黑页底上,与底栏的深玻璃分裂。
  // 根因是 expo-blur 在 Android 的这条分支:BlurView 拿不到有效模糊时按 intensity
  // 退化成**白雾叠加**(intensity 越高越白),暗档越糊越亮 —— 这与「玻璃」正好相反。
  // 因此暗档不再走 BlurView,改用静态深玻璃(深面 tint + 受光层):
  // 顶栏与页底同暗、正文白字对比度回到 WCAG 可读;亮档仍保留真模糊。
  // 2026-12-14 第七轮(根因落地):暗档也走真模糊,靠 `tint="dark"` 解决发白。
  // 前两轮的结论都是错的:
  // - 第五轮「暗档 intensity 46 + 黑 scrim」仍发白 —— 因为 tint 还是 'default',
  //   expo-blur 在 Android 的 dimezis 实现里 'default' 恒叠一层白;
  // - 第六轮退回静态介质 —— 真机(29777781)滚动时正文白字**原样穿过顶栏**,
  //   既没糊也没折射,是最脏的一档。
  // 正确组合 = 真模糊 + `tint="dark"`(叠黑不叠白) + 低黑 scrim 兜底。
  // 这样正文以模糊色块透上来(透),暗档亮度由 tint 自己压住(不发白)。
  const androidBlur = Platform.OS === 'android' && targetReady
  if (androidBlur) {
    return (
      <View style={[styles.fill, { borderRadius, overflow: 'hidden' }]}>
        {/* 底衬:即使某台机器上 dimezis 模糊没生效,正文也只剩淡影,不会读出字。
            2026-12-14 真机(v231)实测:0.35 的底衬 + 0.38 的叠加层把后面的内容
            压成了"看得清轮廓的灰块",读起来还是塑料。降到 0.18/0.24,
            让 BlurView 的糊层成为主角,玻璃才真的"透"。 */}
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(glassTint, 0.08) }]}
        />
        <BlurView
          intensity={scheme === 'dark' ? 74 : 92}
          // 2026-12-14 第七轮:暗档改 `tint="dark"`。
          // expo-blur 在 Android 的 dimezis 实现里,'default' / 'light' 都会往糊层里
          // 掺白(暗档实拍直接变 #A8A8A8 浅灰板),只有 'dark' 叠的是黑 ——
          // 同一份高斯模糊,暗档走 'dark' 才能既糊住正文又不抬高亮度。
          tint={scheme === 'dark' ? 'dark' : 'default'}
          blurMethod="dimezisBlurView"
          blurTarget={blurTarget as RefObject<View | null>}
          style={StyleSheet.absoluteFill}
        />
        {/* 与底栏同一枚冷调 tint：模糊层只负责糊，颜色由这层定，顶底才同色。
            暗档这里只兜一点底(0.12 黑):tint="dark" 已经把亮度压住了,
            scrim 再重就会把模糊色块也吃掉,玻璃又“不透”。 */}
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor:
                scheme === 'dark'
                  ? 'rgba(0,0,0,0.12)'
                  : withAlpha(glassTint, 0.06),
            },
          ]}
        />
        {/* 2026-12-14 真折射层已撤:Skia 原生模块在当前 APK 原生栈里不可用,
            顶层 require 会整包崩(TurboModuleRegistry.getEnforcing RNSkiaModule)。
            真折射方案留在 Git 历史,等原生构建窗口稳定后再接。
            这里回到 expo-blur 真模糊 + 高斯柔化的受光层 —— 边是光影不是描边。 */}
        <GlassBarLighting radius={borderRadius} />
      </View>
    )
  }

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
            // 2026-12-14 第四轮:此前暗档介质取 `surface.dark` 34%,
            // 在 #242424 页底上叠出来是 #0C0C0C —— 比页底还暗一大截,
            // 上层受光再亮也被这层深底吃掉,顶栏读成一块均匀深灰板。
            // 与底栏(白 12%)改成完全同源:玻璃是「从页底浮起来的一层亮介质」,
            // 不是「压在页面上的一块暗片」。亮档同口径取白。
            {
              backgroundColor: scheme === 'dark'
                ? withAlpha('#FFFFFF', 0.12)
                : withAlpha(glassTint, 0.24),
            },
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
