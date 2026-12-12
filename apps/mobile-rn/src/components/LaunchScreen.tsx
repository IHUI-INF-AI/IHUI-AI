// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useContext } from 'react'
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { SafeAreaInsetsContext } from 'react-native-safe-area-context'
import { rnRadius } from '@ihui/design-tokens'
import { useTheme } from '../context/ThemeContext'
import { paletteFor } from '../theme/launch-palette'
import { LaunchMark } from './LaunchMark'

/**
 * 品牌启动屏(2026-12-12 八版:黑脊 · 定稿)。
 *
 * 六版"黑白分栏海报"被否:"一点都没有大师设计感,难看的要死"。
 * 复盘问题不在配色,在**版式靠小字撑场面**:
 *   报头、N°01、EST.2026、CHANGCHUN、AI SUPER APP、© 六组小字把画面切碎,
 *   右栏又只是一个装 logo 的容器,像模板,不像作品。
 *
 * 八版只留一个结构动作:**一条黑脊**。
 *   - 全屏纸白,右侧 30% 是一条从字标顶线一直落到屏底的黑脊;
 *     它不是卡片、不圆角、不悬浮,是版面的承重墙,亮档 logo 天然落在黑底上;
 *   - 左栏只放三件事:宋体「智汇」、细体「AI」、一句主张;
 *     没有报头、没有编号、没有城市、没有重复的 IHUI;
 *   - 黑脊里只放飘带、IHUI、AI SUPER APP、2026,纵向居中,上下留足;
 *   - 品牌紫只做三处:AI 后的一个 7dp 方点、黑脊与纸面的 1px 缝、左栏底部一小段标尺。
 *
 * 字阶是这版的主角:宋体 108px 的「智汇」与 64px 细体「AI」形成**重与轻、
 * 中与西、密与疏**的对照;主张从 14px 提到 27px 并断成两行,成为左栏中段的
 * 第二块字,不再是一行可有可无的注脚;底部只留一条 56dp 标尺,不做进度动画。
 * 暗档整页墨黑,黑脊与页底同色,只留 1px 紫缝与右侧字组;结构不变。
 *
 * 飘带不再用 Image:1024px 位图在冷启动 JS 繁忙时要解码数秒,prefetch/
 * resizeMethod/fadeDuration 都压不住;改用 LaunchMark 的 SVG 路径,首帧即在。
 */

const HEADLINE_SIZE = 108
const HEADLINE_SIZE_COMPACT = 76
const AI_SIZE = 64
const AI_SIZE_COMPACT = 46
const MARK_SIZE = 92
const MARK_SIZE_COMPACT = 72
const SPINE_RATIO = 0.3
const TAGLINE_SIZE = 27
const TAGLINE_SIZE_COMPACT = 22
const TRACK_HEIGHT = 1
const BAR_WIDTH = 56

type LaunchScreenProps = {
  fullBleed?: boolean
}

export function LaunchScreen({ fullBleed = false }: LaunchScreenProps = {}): React.JSX.Element {
  const { resolvedTheme } = useTheme()
  const dark = resolvedTheme === 'dark'
  const palette = paletteFor(dark)
  const insets = useContext(SafeAreaInsetsContext)
  const topInset = fullBleed ? 0 : (insets?.top ?? 0)
  const bottomInset = insets?.bottom ?? 0
  const { width: viewportWidth, height: viewportHeight } = useWindowDimensions()
  const compact = viewportHeight < 560

  const spineWidth = Math.max(96, Math.round(viewportWidth * SPINE_RATIO))
  const leftWidth = viewportWidth - spineWidth
  // 「智汇」两字约占 2.08 字身,留 64dp 给左内边距与呼吸
  const headlineSize = Math.min(
    compact ? HEADLINE_SIZE_COMPACT : HEADLINE_SIZE,
    Math.floor(Math.max(44, leftWidth - 64) / 2.08),
  )
  const aiSize = Math.min(compact ? AI_SIZE_COMPACT : AI_SIZE, Math.round(headlineSize * 0.6))
  const markSize = Math.min(compact ? MARK_SIZE_COMPACT : MARK_SIZE, spineWidth - 28)
  const taglineSize = compact ? TAGLINE_SIZE_COMPACT : TAGLINE_SIZE
  const taglineLine = Math.round(taglineSize * 1.52)
  const trackWidth = Math.max(72, leftWidth - 56)

  return (
    <View
      style={[styles.root, { backgroundColor: palette.canvas }]}
      accessible
      accessibilityLabel="智汇 AI 正在启动"
    >
      <View style={[styles.body, { paddingTop: Math.max(topInset, 24) + (compact ? 6 : 10) }]}>
        <View style={styles.left}>
          <View style={[styles.wordmark, { marginTop: compact ? 8 : 34 }]}>
            <Text
              style={[
                styles.cn,
                {
                  fontSize: headlineSize,
                  lineHeight: Math.round(headlineSize * 1.02),
                  color: palette.wordmark,
                },
              ]}
            >
              智汇
            </Text>
            <View style={styles.aiRow}>
              <Text
                style={[
                  styles.ai,
                  {
                    fontSize: aiSize,
                    lineHeight: Math.round(aiSize * 1.12),
                    color: palette.wordmark,
                  },
                ]}
              >
                AI
              </Text>
              <View style={[styles.dot, { backgroundColor: palette.seam }]} />
            </View>
          </View>

          <View style={styles.leftMiddle}>
            <View style={[styles.middleRule, { backgroundColor: palette.seam }]} />
            <Text
              style={[
                styles.tagline,
                {
                  fontSize: taglineSize,
                  lineHeight: taglineLine,
                  color: palette.tagline,
                },
              ]}
            >
              {'一个入口，\n调度所有智能体'}
            </Text>
          </View>

          <View style={styles.leftBottom}>
            <View style={[styles.track, { width: trackWidth, backgroundColor: palette.track }]}>
              <View style={[styles.bar, { width: BAR_WIDTH, backgroundColor: palette.bar }]} />
            </View>
            <Text style={[styles.footer, { color: palette.caption }]}>© 2026 IHUI AI</Text>
          </View>
        </View>

        <View
          style={[
            styles.spine,
            {
              width: spineWidth,
              backgroundColor: palette.field,
              borderLeftColor: palette.seam,
              paddingBottom: Math.max(bottomInset, 0) + 26,
            },
          ]}
        >
          <View style={styles.spineMark}>
            <LaunchMark size={markSize} />
            <View style={[styles.spineRule, { backgroundColor: palette.fieldMuted }]} />
            <Text style={[styles.spineName, { color: palette.fieldText }]}>IHUI</Text>
            <Text style={[styles.spineSub, { color: palette.fieldMuted }]}>AI SUPER APP</Text>
          </View>
          <Text style={[styles.spineYear, { color: palette.fieldText }]}>2026</Text>
        </View>
      </View>
    </View>
  )
}

/* 色值全部来自 ../theme/launch-palette,这里只留几何与字阶 */
const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  body: {
    flex: 1,
    flexDirection: 'row',
  },
  left: {
    flex: 1,
    paddingLeft: 32,
    paddingRight: 24,
    paddingBottom: 20,
  },
  wordmark: {
    alignSelf: 'flex-start',
  },
  cn: {
    fontFamily: Platform.select({ ios: 'Songti SC', android: 'serif', default: 'serif' }),
    fontWeight: '700',
    letterSpacing: 1,
  },
  aiRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginTop: 4,
  },
  ai: {
    fontWeight: '300',
    letterSpacing: 10,
  },
  dot: {
    width: 7,
    height: 7,
    marginLeft: 14,
    marginBottom: 14,
  },
  tagline: {
    fontWeight: '500',
    letterSpacing: 0.4,
  },
  leftMiddle: {
    flex: 1,
    justifyContent: 'center',
  },
  middleRule: {
    width: 32,
    height: 2,
    marginBottom: 20,
    borderRadius: rnRadius.xs,
  },
  leftBottom: {},
  track: {
    height: TRACK_HEIGHT,
    borderRadius: rnRadius.xs,
    overflow: 'hidden',
  },
  bar: {
    height: '100%',
  },
  footer: {
    marginTop: 12,
    fontSize: 8,
    letterSpacing: 1.2,
  },
  spine: {
    alignSelf: 'stretch',
    borderLeftWidth: 1,
    paddingTop: 36,
    alignItems: 'center',
  },
  spineMark: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ translateY: 36 }],
  },
  spineRule: {
    width: 20,
    height: 1,
    marginTop: 18,
    opacity: 0.6,
  },
  spineName: {
    marginTop: 12,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 3.2,
  },
  spineSub: {
    marginTop: 5,
    fontSize: 6,
    letterSpacing: 1.6,
  },
  spineYear: {
    fontSize: 16,
    fontWeight: '300',
    letterSpacing: 2.4,
  },
})
