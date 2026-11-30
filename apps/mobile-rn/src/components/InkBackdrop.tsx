// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * InkBackdrop — 「水墨山河」皮肤在 RN 端的装饰层(2026-12-01 立)。
 *
 * 与 web 的 InkScenery 同一套纹样语言(远山 / 粉墙灰瓦 / 盘龙印 / 山河版图),
 * 但按手机视口重排:龙纹在窄屏收掉、版图缩到底部留白处、绝不压住正文与操作区。
 *
 * 约束:
 *   - 纯矢量(react-native-svg),零图片资源,离线可用,不增包体;
 *   - pointerEvents="none" + 低不透明度,只作底纹;
 *   - 版图路径与 web 共用 design-tokens 的 INK_MAP_PATH(不允许两端各画一份)。
 */

import * as React from 'react'
import { StyleSheet, View, type ViewStyle } from 'react-native'
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg'
import { INK_MAP_PATH, INK_MAP_VIEWBOX, INK_MOTIF } from '@ihui/design-tokens'

type InkBackdropProps = {
  /** 只在水墨皮肤生效时挂载 */
  active: boolean
  /** 深色档换叠色(浅色底用墨、深色底用月白) */
  dark?: boolean
  style?: ViewStyle
}

export function InkBackdrop({ active, dark = false, style }: InkBackdropProps) {
  if (!active) return null
  const ink = dark ? '#DCD6C8' : INK_MOTIF.ink
  const tile = dark ? '#6B7578' : INK_MOTIF.tile
  const mint = dark ? '#4B5A55' : INK_MOTIF.mist
  const scale = 0.22
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.wrap, style]} opacity={dark ? 0.5 : 0.85}>
      <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id="ink-far-rn" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={mint} stopOpacity={0.28} />
            <Stop offset="100%" stopColor={mint} stopOpacity={0} />
          </LinearGradient>
          <LinearGradient id="ink-near-rn" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={ink} stopOpacity={0.14} />
            <Stop offset="100%" stopColor={ink} stopOpacity={0} />
          </LinearGradient>
        </Defs>

        {/* 远山两叠 */}
        <Path
          d="M0,0 H390 V104 C352,120 322,84 278,96 C236,108 210,132 168,120 C126,108 96,80 56,94 C34,102 14,88 0,80 Z"
          fill="url(#ink-far-rn)"
        />
        <Path
          d="M0,0 H390 V52 C356,66 330,40 292,50 C254,60 232,76 196,66 C158,56 136,32 98,42 C62,52 34,34 0,28 Z"
          fill="url(#ink-near-rn)"
        />

        {/* 粉墙灰瓦:底部一条矮墙 + 瓦当檐口 */}
        <G>
          <Path d="M0,844 V770 H390 V844 Z" fill={dark ? '#1B2023' : INK_MOTIF.wall} opacity={0.14} />
          <Path d="M0,770 H390" stroke={tile} strokeOpacity={0.26} strokeWidth={2} fill="none" />
          {Array.from({ length: 20 }, (_, i) => (
            <Path
              key={i}
              d={`M${4 + i * 19},770 a7,7 0 0 1 14,0`}
              stroke={tile}
              strokeOpacity={0.22}
              strokeWidth={1.5}
              fill="none"
            />
          ))}
        </G>

        {/* 盘龙印(右上留白处) */}
        <G transform="translate(316 150) rotate(-6)" stroke={ink} fill="none" strokeLinecap="round">
          <Path d="M0,0 m-56,0 a56,56 0 1 0 112,0 a56,56 0 1 0 -112,0" strokeOpacity={0.18} strokeWidth={1.5} />
          <Path
            d="M-28,-18 C-15,-38 16,-40 29,-23 C42,-6 35,18 16,26 C-2,34 -27,25 -33,7 C-39,-10 -27,-26 -12,-26"
            strokeOpacity={0.4}
            strokeWidth={4}
          />
          <Path
            d="M-12,-26 C-21,-29 -29,-26 -32,-20 C-35,-15 -31,-10 -25,-9 L-22,-15 L-18,-13 L-19,-8 C-13,-10 -10,-18 -12,-26 Z"
            strokeOpacity={0.4}
            strokeWidth={2}
          />
          <Path d="M-23,-26 C-26,-32 -22,-36 -17,-37 M-19,-25 C-20,-31 -16,-34 -12,-33" strokeOpacity={0.3} strokeWidth={1.5} />
        </G>

        {/* 山河版图(左下,浅到只当纸纹) */}
        <G transform="translate(10 640)" opacity={0.5}>
          <Path d={INK_MAP_PATH} fill={ink} fillOpacity={0.08} stroke={ink} strokeOpacity={0.14} strokeWidth={4} transform={`scale(${scale})`} />
          <Path
            d={`M${(INK_MAP_VIEWBOX.width + 20) * scale},${220 * scale} h${28} v${44} h${-28} Z`}
            stroke={tile}
            strokeOpacity={0.2}
            strokeWidth={1}
            strokeDasharray="4 4"
            fill="none"
          />
        </G>
      </Svg>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden' },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
