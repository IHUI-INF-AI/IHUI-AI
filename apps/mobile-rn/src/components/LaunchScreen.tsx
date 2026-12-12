// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 品牌启动屏(2026-12-13:克劳德式极简,原 logo 字标回归)。
 *
 * 前十二版一直在黑玻璃、铭牌、分栏、折页里堆结构,李总始终觉得「没有设计感」。
 * 这一版做减法到只剩三件事:
 *
 *   - 一枚不大的品牌飘带 + 飘带里的「IHUI INF」字标,矢量直绘首帧可见
 *   - 一行「智汇 AI」:中文用宋体,AI 用极细无衬线,字距拉开
 *   - 一句小字主张 + 底部一条 96dp 发丝线
 *
 * 背景只有一层从纸白到微暖的竖向渐变,没有光斑、轨道、网格、卡片。
 * 留白就是主体;任何结构都不再抢字标。
 */

import { useContext } from 'react'
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { SafeAreaInsetsContext } from 'react-native-safe-area-context'
import { Defs, LinearGradient, Rect, Stop, Svg } from 'react-native-svg'
import { useTheme } from '../context/ThemeContext'
import { paletteFor } from '../theme/launch-palette'
import { LaunchMark } from './LaunchMark'

import { rnSpacing } from '@ihui/design-tokens'
type LaunchScreenProps = {
  fullBleed?: boolean
}

export function LaunchScreen({ fullBleed = false }: LaunchScreenProps = {}): React.JSX.Element {
  const { resolvedTheme } = useTheme()
  const dark = resolvedTheme === 'dark'
  const palette = paletteFor(dark)
  const insets = useContext(SafeAreaInsetsContext)
  const { width: viewportWidth, height: viewportHeight } = useWindowDimensions()
  const compact = viewportHeight < 560

  const markSize = Math.min(124, Math.max(96, Math.round(viewportWidth * 0.28)))
  const wordmarkSize = Math.min(52, Math.max(40, Math.round(viewportWidth * 0.125)))
  const taglineSize = Math.min(14, Math.max(11, Math.round(viewportWidth * 0.032)))
  const sparkSize = Math.max(4, Math.round(wordmarkSize * 0.09))
  const blockLift = Math.round(viewportHeight * (compact ? 0.03 : 0.055))
  const ruleBottom = Math.max(insets?.bottom ?? 0, fullBleed ? 12 : 20) + (compact ? 34 : 64)
  const footerBottom = Math.max(insets?.bottom ?? 0, fullBleed ? 12 : 20) + 18

  return (
    <View
      style={[styles.root, { backgroundColor: palette.canvas }]}
      accessible
      accessibilityLabel="智汇 AI 正在启动"
    >
      <Svg
        width={viewportWidth}
        height={viewportHeight}
        viewBox={`0 0 ${viewportWidth} ${viewportHeight}`}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      >
        <Defs>
          <LinearGradient id="ihuiPaper" x1="0.5" y1="0" x2="0.5" y2="1">
            <Stop offset="0" stopColor={palette.paperTop} />
            <Stop offset="1" stopColor={palette.paperBottom} />
          </LinearGradient>
        </Defs>
        <Rect width={viewportWidth} height={viewportHeight} fill="url(#ihuiPaper)" />
      </Svg>

      <View style={[styles.center, { paddingBottom: blockLift }]}>
        <LaunchMark size={markSize} />

        <View style={[styles.wordmarkRow, { marginTop: Math.round(viewportHeight * 0.012) }]}>
          <Text
            allowFontScaling={false}
            style={[
              styles.cnWordmark,
              {
                fontSize: wordmarkSize,
                lineHeight: Math.round(wordmarkSize * 1.12),
                color: palette.wordmark,
              },
            ]}
          >
            智汇
          </Text>
          <View style={[styles.aiWrap, { marginLeft: Math.round(wordmarkSize * 0.14) }]}>
            <Text
              allowFontScaling={false}
              style={[
                styles.aiWordmark,
                {
                  fontSize: wordmarkSize,
                  lineHeight: Math.round(wordmarkSize * 1.12),
                  color: palette.wordmark,
                },
              ]}
            >
              AI
            </Text>
            <View
              style={[
                styles.spark,
                {
                  width: sparkSize,
                  height: sparkSize,
                  top: Math.round(wordmarkSize * 0.08),
                  right: -Math.round(wordmarkSize * 0.14),
                  backgroundColor: palette.accent,
                },
              ]}
            />
          </View>
        </View>

        <Text
          allowFontScaling={false}
          style={[
            styles.tagline,
            {
              fontSize: taglineSize,
              lineHeight: Math.round(taglineSize * 1.6),
              marginTop: Math.round(taglineSize * 1.15),
              color: palette.tagline,
            },
          ]}
        >
          一个入口，调度所有智能体
        </Text>
      </View>

      <View style={[styles.ruleWrap, { bottom: ruleBottom }]}>
        <View style={[styles.rule, { backgroundColor: palette.rule }]} />
      </View>

      <View style={[styles.footer, { bottom: footerBottom }]}>
        <Text
          allowFontScaling={false}
          style={[styles.footerBrand, { color: palette.mark }]}
        >
          IHUI AI
        </Text>
        <Text
          allowFontScaling={false}
          style={[styles.footerMeta, { color: palette.tagline }]}
        >
          智能体操作系统
        </Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  center: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  cnWordmark: {
    fontFamily: Platform.select({
      ios: 'Songti SC',
      android: 'serif',
      default: 'serif',
    }),
    fontWeight: '400',
    letterSpacing: 1.2,
    marginRight: -1.2,
    textAlign: 'center',
  },
  aiWrap: {
    position: 'relative',
    flexDirection: 'row',
  },
  aiWordmark: {
    fontFamily: Platform.select({
      ios: 'Times New Roman',
      android: 'serif',
      default: 'serif',
    }),
    fontWeight: '400',
    letterSpacing: 1.2,
    marginRight: -rnSpacing['2xs'],
  },
  spark: {
    position: 'absolute',
    transform: [{ rotate: '45deg' }],
  },
  tagline: {
    fontFamily: Platform.select({
      ios: 'PingFang SC',
      android: 'sans-serif',
      default: 'sans-serif',
    }),
    fontWeight: '400',
    letterSpacing: 0.6,
    textAlign: 'center',
    paddingHorizontal: rnSpacing['2xl'],
  },
  ruleWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  rule: {
    width: 96,
    height: StyleSheet.hairlineWidth,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  footerBrand: {
    fontFamily: Platform.select({
      ios: 'Songti SC',
      android: 'serif',
      default: 'serif',
    }),
    fontWeight: '400',
    fontSize: 12,
    letterSpacing: 1.8,
  },
  footerMeta: {
    fontFamily: Platform.select({
      ios: 'Songti SC',
      android: 'serif',
      default: 'serif',
    }),
    fontWeight: '400',
    fontSize: 10,
    letterSpacing: 1.4,
    marginTop: 4,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
