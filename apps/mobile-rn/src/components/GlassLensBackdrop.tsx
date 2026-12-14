// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 液态玻璃取样层(真折射版,2026-12-14 立)。
 *
 * 为什么必须另起一层:ExpoBlur 在 Android 上只会把背景做高斯模糊 —— 那是"糊",
 * 不是"折射"。玻璃要读出透镜感,背景像素必须被**位移**,而不是被抹平。
 * 系统级的 `setBackdropRenderEffect`(AGSL)在 Android 13–16 被 hidden API 拒绝
 * (实测 logcat `hiddenapi ... denied`),所以只能在应用侧自己做:
 *
 *   BackdropFilter
 *     ├─ Blur            先把背景糊到玻璃该有的浑浊度
 *     └─ DisplacementMap 再按"透镜位移场"把背景像素掰弯 —— 这一步才是折射
 *
 * 位移场 `lens-map.png` 是一张 256×256 的贴图:中心 R=G=128(零位移),
 * 越靠近圆角矩形边缘位移越强,方向沿法线指向面板内侧。等于把边缘外的背景
 * "吸"进来一点 —— 凸透镜背面看过去就是这个形变。
 *
 * **装载纪律(重要)**:Skia 是原生模块,当前这次原生包里若没编进去,
 * 顶层 `import` 会让整个 App 起不来。所以这里用 try/catch 懒加载,并对外暴露
 * `GLASS_LENS_AVAILABLE`;拿不到就返回 null,调用方回落到 expo-blur 旧通道,
 * 绝不因为一层玻璃把应用打死。
 */
import { useCallback, useState } from 'react'
import { StyleSheet, View } from 'react-native'

/** 折射落点强度(px)。越大边缘弯曲越夸张,过大=像素撕裂,建议 14–26。 */
const LENS_SCALE = 18

type SkiaModule = typeof import('@shopify/react-native-skia')

let Skia: SkiaModule | null = null
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require('@shopify/react-native-skia') as SkiaModule
  // 原生模块缺失时 Canvas 拿不到,这里只判断导出是否成形,真正的原生可用性由渲染兜底
  Skia = mod && typeof mod.Canvas === 'function' ? mod : null
} catch {
  Skia = null
}

/** 当前原生包是否带得动 Skia(没编进去时调用方必须回退) */
export const GLASS_LENS_AVAILABLE = Skia !== null

export function GlassLensBackdrop({
  colorScheme,
}: {
  cornerRadius: number
  colorScheme: 'light' | 'dark'
}) {
  const [size, setSize] = useState({ w: 0, h: 0 })
  const dark = colorScheme === 'dark'

  // useImage 必须在 hook 层无条件调用,所以先取到模块再判空
  const lensMap = Skia ? Skia.useImage(require('../assets/lens-map.png')) : null

  const onLayout = useCallback(
    (e: { nativeEvent: { layout: { width: number; height: number } } }) => {
      const { width, height } = e.nativeEvent.layout
      setSize((prev) => (prev.w === width && prev.h === height ? prev : { w: width, h: height }))
    },
    [],
  )

  if (!Skia) return null

  const { Canvas, BackdropFilter, Blur, DisplacementMap, Fill, ImageShader, rect } = Skia

  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout} pointerEvents="none">
      {size.w > 0 && size.h > 0 && lensMap ? (
        <Canvas style={StyleSheet.absoluteFill}>
          <BackdropFilter
            filter={
              <>
                {/* 浑浊度:暗档略强,亮档略轻 —— 与 expo-blur 那版同一观感基线 */}
                <Blur blur={dark ? 26 : 22} />
                {/* 折射:按透镜位移场把背景像素往面板内侧吸 */}
                <DisplacementMap channelX="r" channelY="g" scale={LENS_SCALE}>
                  <ImageShader image={lensMap} fit="fill" rect={rect(0, 0, size.w, size.h)} />
                </DisplacementMap>
              </>
            }
          >
            {/* 透明填充:只为给 BackdropFilter 一块绘制区域,不改变取样结果 */}
            <Fill color="transparent" />
          </BackdropFilter>
        </Canvas>
      ) : null}
    </View>
  )
}