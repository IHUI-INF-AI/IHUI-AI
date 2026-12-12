// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useContext } from 'react'
import { Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { SafeAreaInsetsContext } from 'react-native-safe-area-context'
import { Defs, LinearGradient, Line, Polygon, Rect, Stop, Svg } from 'react-native-svg'
import { useTheme } from '../context/ThemeContext'
import { paletteFor, RIBBON_GRADIENT } from '../theme/launch-palette'
import { LaunchMark } from './LaunchMark'

/**
 * 品牌启动屏(2026-12-12 九版:折页 · 定稿)。
 *
 * 六版黑白分栏、七/八版黑脊都被否:"跟上次有啥区别吗,难看的跟狗屎一样"。
 * 复盘:两版都还是"左边大字 + 右边黑柱"的报纸版式,只是换了几条线和小字;
 * Anthropic frontend-design skill 把这类版式直接列为 AI 默认套路
 * (broadsheet + hairline rules + zero radius + 密栏),换皮不换骨,当然像。
 *
 * 九版换骨:不再分栏,改成一整张**折起来的纸**。
 *   - 亮档是一张冷灰纸,右下角被折起一整块近黑三角;折痕是一条青→薰衣草→粉的
 *     品牌渐变细线,和飘带同一种材料。logo 落在折起的黑面上,天然满足"亮档
 *     logo 必须压黑底",又不再是一根竖黑柱或一张黑卡。
 *   - 暗档纸面变墨黑,折面变石墨灰,折痕仍亮着;结构不变,只是明暗反转。
 *   - 字标改用 app 自有阿里妈妈方圆体(极细几何中宫),「智汇」96dp、「AI」60dp,
 *     细笔画与飘带的细线同族;主张回到系统无衬线 24dp,只做一句,不再堆小字。
 *   - 全屏只有三件事:字标、主张、折面上的飘带。品牌紫只留在飘带渐变里,不另加色。
 *
 * 版式是**对角线**的:字标在左上,主张在中左,飘带在右下折面,视线沿折痕走。
 * 没有报头、编号、城市、页码、进度条、版权行,也没有第二根竖线。
 *
 * 飘带仍是 LaunchMark 的 SVG 路径,首帧即显;背景折面也是 SVG,不依赖图片解码。
 */

const HEADLINE_MAX = 96
const HEADLINE_MIN = 64
const AI_RATIO = 0.62
const MARK_MAX = 128
const MARK_MIN = 72
const TAGLINE_MAX = 25
const TAGLINE_MIN = 18

type LaunchScreenProps = {
  fullBleed?: boolean
}

export function LaunchScreen({ fullBleed = false }: LaunchScreenProps = {}): React.JSX.Element {
  const { resolvedTheme } = useTheme()
  const dark = resolvedTheme === 'dark'
  const palette = paletteFor(dark)
  const insets = useContext(SafeAreaInsetsContext)
  const topInset = fullBleed ? 0 : (insets?.top ?? 0)
  const { width: viewportWidth, height: viewportHeight } = useWindowDimensions()
  const compact = viewportHeight < 560

  const headlineSize = Math.min(
    HEADLINE_MAX,
    Math.max(HEADLINE_MIN, Math.round(viewportWidth * 0.235)),
  )
  const aiSize = Math.max(38, Math.round(headlineSize * AI_RATIO))
  const markSize = Math.min(MARK_MAX, Math.max(MARK_MIN, Math.round(viewportWidth * 0.3)))
  const taglineSize = Math.min(
    TAGLINE_MAX,
    Math.max(TAGLINE_MIN, Math.round(viewportWidth * 0.061)),
  )
  const gutter = Math.round(viewportWidth * 0.075)
  const foldTop = Math.round(viewportHeight * 0.5)
  const foldBottom = Math.round(viewportHeight * 0.9)
  const taglineTop = Math.round(viewportHeight * 0.52)
  const markRight = Math.round(viewportWidth * 0.09)
  const markBottom = Math.round(viewportHeight * 0.19)

  // 折痕法线(朝折面内侧):折面要有一点纸的厚度与投影,不能是一块贴纸
  const edgeSpan = Math.hypot(viewportWidth, foldBottom - foldTop)
  const bevel = 6
  const bevelX = ((foldBottom - foldTop) / edgeSpan) * bevel
  const bevelY = (viewportWidth / edgeSpan) * bevel
  const seamX = (bevelX / bevel) * 1.2
  const seamY = (bevelY / bevel) * 1.2
  const shadowSpan = 3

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
          <LinearGradient id="ihuiFoldFace" x1="0" y1="1" x2="1" y2="0">
            <Stop offset="0" stopColor={palette.field} />
            <Stop offset="1" stopColor={palette.fieldEdge} />
          </LinearGradient>
          <LinearGradient
            id="ihuiFoldShadow"
            gradientUnits="userSpaceOnUse"
            x1={0}
            y1={foldBottom}
            x2={-bevelX * shadowSpan}
            y2={foldBottom - bevelY * shadowSpan}
          >
            <Stop offset="0" stopColor={palette.foldShadow} stopOpacity={dark ? 0.4 : 0.11} />
            <Stop offset="1" stopColor={palette.foldShadow} stopOpacity={0} />
          </LinearGradient>
          <LinearGradient id="ihuiFoldSeam" x1="0" y1="1" x2="1" y2="0">
            <Stop offset="0" stopColor={RIBBON_GRADIENT[0]} />
            <Stop offset="0.5" stopColor={RIBBON_GRADIENT[1]} />
            <Stop offset="1" stopColor={RIBBON_GRADIENT[2]} />
          </LinearGradient>
        </Defs>
        <Rect width={viewportWidth} height={viewportHeight} fill="url(#ihuiPaper)" />
        <Polygon
          points={`0,${foldBottom} ${viewportWidth},${foldTop} ${viewportWidth - bevelX * shadowSpan},${foldTop - bevelY * shadowSpan} ${-bevelX * shadowSpan},${foldBottom - bevelY * shadowSpan}`}
          fill="url(#ihuiFoldShadow)"
        />
        <Polygon
          points={`${viewportWidth},${foldTop} ${viewportWidth},${viewportHeight} 0,${viewportHeight} 0,${foldBottom}`}
          fill="url(#ihuiFoldFace)"
        />
        <Polygon
          points={`0,${foldBottom} ${viewportWidth},${foldTop} ${viewportWidth + bevelX},${foldTop + bevelY} ${bevelX},${foldBottom + bevelY}`}
          fill={palette.foldBack}
          opacity={0.55}
        />
        <Line
          x1={seamX}
          y1={foldBottom + seamY}
          x2={viewportWidth + seamX}
          y2={foldTop + seamY}
          stroke="url(#ihuiFoldSeam)"
          strokeWidth={1.6}
        />
      </Svg>

      <View
        style={[
          styles.content,
          {
            paddingTop: Math.max(topInset, 24) + (compact ? 24 : 46),
            paddingLeft: gutter,
            paddingRight: gutter,
          },
        ]}
      >
        <Text
          style={[
            styles.cn,
            {
              fontSize: headlineSize,
              lineHeight: Math.round(headlineSize * 0.98),
              color: palette.wordmark,
            },
          ]}
        >
          智汇
        </Text>
        <Text
          style={[
            styles.ai,
            {
              fontSize: aiSize,
              lineHeight: Math.round(aiSize * 1.06),
              color: palette.wordmark,
            },
          ]}
        >
          AI
        </Text>

        <Text
          style={[
            styles.tagline,
            {
              top: taglineTop,
              left: gutter,
              right: gutter,
              fontSize: taglineSize,
              lineHeight: Math.round(taglineSize * 1.45),
              color: palette.tagline,
            },
          ]}
        >
          一个入口，调度所有智能体
        </Text>

        <View style={[styles.mark, { right: markRight, bottom: markBottom }]}>
          <LaunchMark size={markSize} />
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
  content: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  cn: {
    fontFamily: Platform.select({
      ios: 'AlimamaFangYuanTiVF-Thin',
      android: 'AlimamaFangYuanTiVF-Thin',
      default: 'AlimamaFangYuanTiVF-Thin',
    }),
    fontWeight: '200',
    letterSpacing: 2,
  },
  ai: {
    fontFamily: Platform.select({
      ios: 'AlimamaFangYuanTiVF-Thin',
      android: 'AlimamaFangYuanTiVF-Thin',
      default: 'AlimamaFangYuanTiVF-Thin',
    }),
    fontWeight: '200',
    letterSpacing: 8,
  },
  tagline: {
    position: 'absolute',
    fontFamily: Platform.select({
      ios: 'Helvetica Neue',
      android: 'sans-serif',
      default: 'sans-serif',
    }),
    fontWeight: '500',
    letterSpacing: 0.4,
  },
  mark: {
    position: 'absolute',
  },
})
