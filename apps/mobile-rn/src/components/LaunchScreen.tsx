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
 *   - 一行「智汇 AI」:中文用宋体,AI 用衬线体,并按汉字墨迹高度做光学放大
 *   - 一句小字主张 + 底部品牌脚注
 *
 * 英文环境自动切到全英文文案(IHUI / AI / One entry. Every agent.),
 * 底部统一为「AI超级应用」,英文为「AI Super App」。
 *
 * 背景只有一层从纸白到微暖的竖向渐变,没有光斑、轨道、网格、卡片。
 * 留白就是主体;任何结构都不再抢字标。
 */

import { useContext } from 'react'
import { NativeModules, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { SafeAreaInsetsContext } from 'react-native-safe-area-context'
import { Defs, LinearGradient, Rect, Stop, Svg } from 'react-native-svg'
import { useTheme } from '../context/ThemeContext'
import { scaleText } from '@ihui/rn-app'
import { useOptionalI18n } from '../i18n'
import { paletteFor } from '../theme/launch-palette'
import { LaunchMark } from './LaunchMark'

import { FONT_WEIGHTS, rnSpacing, rnType, TYPE_TRACKING } from '@ihui/design-tokens'

type LaunchLocale = 'zh' | 'en'

const LAUNCH_COPY: Record<
  LaunchLocale,
  { primary: string; tagline: string; footerMeta: string; a11y: string }
> = {
  zh: {
    primary: '智汇',
    tagline: '一个入口，调度所有智能体',
    footerMeta: 'AI超级应用',
    a11y: '智汇 AI 正在启动',
  },
  en: {
    primary: 'IHUI',
    tagline: 'One entry. Every agent.',
    footerMeta: 'AI Super App',
    a11y: 'IHUI AI is starting',
  },
}

/**
 * 语言环境判定:中文（zh、zh-CN、zh-TW 等）走中文，其余一律走英文。
 *
 * 导出纯函数是为了让测试能覆盖设备语言矩阵，而不是只能靠模拟器碰运气。
 */
export function resolveLaunchLocale(locale: string | null | undefined): LaunchLocale {
  return (locale ?? '').trim().toLowerCase().startsWith('zh') ? 'zh' : 'en'
}

/**
 * 读取设备/App 的当前语言环境。
 *
 * 先取 Android 原生 `I18nManager.localeIdentifier`（它直接读 Activity 的
 * resources.configuration，系统语言和 Android 13+ 的 App 语言都会反映在这里），
 * 再退回 `Intl`。单独用 `Intl` 在部分 Hermes / 应用语言配置组合下会停在旧语言，
 * 启动屏就会与系统语言不一致。
 */
function detectLaunchLocale(): LaunchLocale {
  try {
    const nativeLocale = (NativeModules.I18nManager as { localeIdentifier?: unknown } | undefined)
      ?.localeIdentifier
    if (typeof nativeLocale === 'string' && nativeLocale.trim()) {
      return resolveLaunchLocale(nativeLocale)
    }
    return resolveLaunchLocale(Intl.DateTimeFormat().resolvedOptions().locale)
  } catch {
    return 'zh'
  }
}

type LaunchScreenProps = {
  fullBleed?: boolean
  /**
   * 强制指定启动屏语言,主要给测试和「国外版本」构建入口用。
   * 不传时按系统语言环境自动判断。
   */
  locale?: LaunchLocale
}

export function LaunchScreen({
  fullBleed = false,
  locale,
}: LaunchScreenProps = {}): React.JSX.Element {
  const { resolvedTheme } = useTheme()
  const dark = resolvedTheme === 'dark'
  const palette = paletteFor(dark)
  const insets = useContext(SafeAreaInsetsContext)
  const i18n = useOptionalI18n()
  const { width: viewportWidth, height: viewportHeight } = useWindowDimensions()
  const compact = viewportHeight < 560
  // 语言优先级:显式 prop(测试/特制包)> I18nProvider 当前语言(含用户在本机选的
  // 语言,冷启会从 AsyncStorage 水合)> 系统语言兜底。启动屏挂在 Provider 内时,
  // 用户选英文后即使系统是中文,水合完成也会跟登录页一起切英文。
  const resolvedLocale = locale ?? (i18n ? resolveLaunchLocale(i18n.locale) : detectLaunchLocale())
  const copy = LAUNCH_COPY[resolvedLocale]
  const isZh = copy.primary === LAUNCH_COPY.zh.primary

  const markSize = Math.min(124, Math.max(96, Math.round(viewportWidth * 0.28)))
  const wordmarkSize = Math.min(52, Math.max(40, Math.round(viewportWidth * 0.125)))
  // 汉字墨迹约占 0.88em,拉丁大写衬线只有约 0.66em;中文版里的 AI 要放大到
  // 1.28 倍才和左边「智汇」的视觉高度齐平。英文版 IHUI 和 AI 同为拉丁大写,
  // 保持同一字号即可,不再盲目放大整组。
  const opticalAiSize = Math.round(wordmarkSize * 1.28)
  const primarySize = wordmarkSize
  const aiSize = isZh ? opticalAiSize : wordmarkSize
  const primaryLineHeight = Math.round(primarySize * 1.12)
  const aiLineHeight = Math.round(aiSize * 1.12)
  // 宋体汉字的墨迹基线比同字号拉丁衬线低约 0.22em,只放大不够,AI 还要下移对齐。
  const aiOffsetY = isZh ? Math.round(wordmarkSize * 0.22) : 0
  const taglineSize = Math.min(14, Math.max(11, Math.round(viewportWidth * 0.032)))
  const sparkSize = Math.max(4, Math.round(aiSize * 0.09))
  const blockLift = Math.round(viewportHeight * (compact ? 0.03 : 0.055))
  const ruleBottom = Math.max(insets?.bottom ?? 0, fullBleed ? 12 : 20) + (compact ? 34 : 64)
  const footerBottom = Math.max(insets?.bottom ?? 0, fullBleed ? 12 : 20) + 18

  return (
    <View
      style={[styles.root, { backgroundColor: palette.canvas }]}
      accessible
      accessibilityLabel={copy.a11y}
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
              styles.primaryWordmark,
              {
                fontSize: primarySize,
                lineHeight: primaryLineHeight,
                letterSpacing: isZh ? 1.2 : 2.4,
                color: palette.wordmark,
              },
            ]}
          >
            {copy.primary}
          </Text>
          <View
            style={[
              styles.aiWrap,
              {
                marginLeft: Math.round(wordmarkSize * (isZh ? 0.26 : 0.36)),
                transform: [{ translateY: aiOffsetY }],
              },
            ]}
          >
            <Text
              allowFontScaling={false}
              style={[
                styles.aiWordmark,
                {
                  fontSize: aiSize,
                  lineHeight: aiLineHeight,
                  letterSpacing: isZh ? 1.2 : 2,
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
                  top: Math.round(aiSize * 0.06),
                  right: -Math.round(aiSize * 0.12),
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
          {copy.tagline}
        </Text>
      </View>

      <View style={[styles.ruleWrap, { bottom: ruleBottom }]}>
        <View style={[styles.rule, { backgroundColor: palette.rule }]} />
      </View>

      <View style={[styles.footer, { bottom: footerBottom }]}>
        <Text
          allowFontScaling={false}
          style={[styles.footerBrand, scaleText(styles.footerBrand), { color: palette.mark }]}
        >
          IHUI AI
        </Text>
        <Text
          allowFontScaling={false}
          style={[styles.footerMeta, scaleText(styles.footerMeta), { color: palette.tagline }]}
        >
          {copy.footerMeta}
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
    top: rnSpacing.none,
    left: rnSpacing.none,
    right: rnSpacing.none,
    bottom: rnSpacing.none,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  primaryWordmark: {
    fontFamily: Platform.select({
      ios: 'Songti SC',
      android: 'serif',
      default: 'serif',
    }),
    fontWeight: FONT_WEIGHTS.regular,
    marginRight: -rnSpacing['2xs'],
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
    fontWeight: FONT_WEIGHTS.regular,
    letterSpacing: TYPE_TRACKING.wordmark,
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
    fontWeight: FONT_WEIGHTS.regular,
    letterSpacing: TYPE_TRACKING.tagline,
    textAlign: 'center',
    paddingHorizontal: rnSpacing['2xl'],
  },
  ruleWrap: {
    position: 'absolute',
    left: rnSpacing.none,
    right: rnSpacing.none,
    alignItems: 'center',
  },
  rule: {
    width: rnSpacing['2xs'] * 48,
    height: StyleSheet.hairlineWidth,
  },
  footer: {
    position: 'absolute',
    left: rnSpacing.none,
    right: rnSpacing.none,
    alignItems: 'center',
  },
  footerBrand: {
    fontFamily: Platform.select({
      ios: 'Songti SC',
      android: 'serif',
      default: 'serif',
    }),
    fontWeight: FONT_WEIGHTS.regular,
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    letterSpacing: TYPE_TRACKING.signature,
  },
  footerMeta: {
    fontFamily: Platform.select({
      ios: 'Songti SC',
      android: 'serif',
      default: 'serif',
    }),
    fontWeight: FONT_WEIGHTS.regular,
    fontSize: rnType.badge.size,
    letterSpacing: TYPE_TRACKING.signatureMeta,
    marginTop: rnSpacing.xs,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠