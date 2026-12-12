// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { useContext, useEffect, useRef } from 'react'
import {
  Animated,
  Easing,
  Image,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'
import { SafeAreaInsetsContext } from 'react-native-safe-area-context'
import { rnRadius } from '@ihui/design-tokens'
import { useTheme } from '../context/ThemeContext'
import { paletteFor } from '../theme/launch-palette'

/**
 * 品牌启动屏(2026-12-12 六版:黑白分栏海报)。
 *
 * 前五版的问题各记一条:
 *   ① 居中单 logo/大字标 + 大留白 → 用户说"没有设计感";
 *   ② 水印/轨道/角标/五段刻度 → "堆装饰,一点都不好看";
 *   ③ 大黑卡承托 logo → "跟狗屎一样";
 *   ④ 纯大字标海报 → 版面重心全挤在上半屏,下半屏是空的。
 *
 * 六版不再"给 logo 加装饰",而是把整张屏做成一张**两栏品牌海报**:
 *
 *   - 上半是报头:左 IHUI / INTELLIGENCE,右 EST. 2026 / CHANGCHUN · CN;
 *   - 下半是 58 : 42 的黑白分栏。左栏纸白、承载 92px「智汇 / AI」与一句
 *     产品主张,底部是同宽的细进度线;右栏整块近黑,飘带、锁屏字、年份
 *     全部落在黑底上 —— 亮档的 logo 不是"贴一块黑卡",而是**黑栏本身**;
 *   - 分栏边缘一条 1px 品牌紫细线,是全屏唯一的高饱和色;
 *   - 暗档右栏比页底亮一阶,仍有边界;纸白栏则整体翻成墨黑。
 *
 * 这样既满足"亮色 logo 后面必须带黑色背景""logo 不能太大""文字不能偏下",
 * 又让黑色成为版式结构而不是装饰卡片;品牌紫只出现一次,不抢主体。
 */

const HEADLINE_SIZE = 92
const HEADLINE_SIZE_COMPACT = 64
const MARK_SIZE = 116
const MARK_SIZE_COMPACT = 88
const RULE_WIDTH = 36
const TRACK_HEIGHT = 2
const BAR_WIDTH = 22

/** 品牌飘带:与 app 图标/原生开屏同源 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const SPLASH_MARK = require('../../assets/splash-icon.png')
// 模块求值阶段就把图丢进 native 图片缓存,别等首帧挂载后才开始解码;
// 冷启动 JS 线程要解 16MB bundle,晚一步黑栏就会空一拍。
// react-native-web 的测试桩没有 resolveAssetSource,取不到就跳过,不影响首帧。
const splashMarkUri = Image.resolveAssetSource?.(SPLASH_MARK)?.uri
if (splashMarkUri) void Image.prefetch(splashMarkUri).catch(() => undefined)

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

  // 左栏可用宽度 = 58% 屏宽 - 左内边距 28 - 右内边距 16;「智汇」两字约占 2.05 字身
  const leftWidth = viewportWidth * 0.58
  const headlineSize = Math.min(
    compact ? HEADLINE_SIZE_COMPACT : HEADLINE_SIZE,
    Math.floor(Math.max(46, leftWidth - 44) / 2.05),
  )
  const markSize = Math.min(
    compact ? MARK_SIZE_COMPACT : MARK_SIZE,
    Math.floor(viewportWidth * 0.42 - 52),
  )

  // 启动屏只在冷启动出现 1.5s,JS 线程还要解 16MB bundle;任何依赖 Animated 的入场
  // 透明度都可能在淡出前还没跑完,实测会出现"只剩报头、正文全透明"的空屏。正文一律
  // 首帧就画实,只让底部进度线做无限扫光,保证用户第一眼看到完整海报。
  const sweep = useRef(new Animated.Value(0)).current

  useEffect(() => {
    const useNativeDriver = Platform.OS !== 'web'
    const sweepLoop = Animated.loop(
      Animated.timing(sweep, {
        toValue: 1,
        duration: 1800,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver,
      }),
    )
    sweepLoop.start()
    return () => sweepLoop.stop()
  }, [sweep])

  const trackWidth = Math.max(88, leftWidth - 44)
  const sweepX = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [-BAR_WIDTH, trackWidth],
  })

  return (
    <View
      style={[styles.root, { backgroundColor: palette.canvas }]}
      accessible
      accessibilityLabel="智汇 AI 正在启动"
    >
      {/* 报头:与下方分栏共用同一套 28px 版心线 */}
      <View style={[styles.masthead, { paddingTop: Math.max(topInset, 24) + (compact ? 10 : 16) }]}>
        <View>
          <Text style={[styles.brand, { color: palette.wordmark }]}>IHUI</Text>
          <Text style={[styles.brandSub, { color: palette.caption }]}>INTELLIGENCE</Text>
        </View>
        <View style={styles.mastheadRight}>
          <Text style={[styles.est, { color: palette.tagline }]}>EST. 2026</Text>
          <Text style={[styles.place, { color: palette.caption }]}>CHANGCHUN · CN</Text>
        </View>
      </View>

      {/* 58 : 42 黑白分栏:右栏整块近黑,亮档 logo 天然落在黑底上 */}
      <View style={styles.field}>
        <View style={[styles.left, { paddingTop: compact ? 26 : 44 }]}>
          <View>
            <Text style={[styles.overline, { color: palette.bar }]}>AI SUPER APP</Text>
            <Text
              style={[
                styles.cn,
                { fontSize: headlineSize, lineHeight: Math.round(headlineSize * 0.98) },
                { color: palette.wordmark },
              ]}
            >
              智汇
            </Text>
            <Text
              style={[
                styles.en,
                { fontSize: headlineSize, lineHeight: Math.round(headlineSize * 0.98) },
                { color: palette.wordmark },
              ]}
            >
              AI
            </Text>
          </View>

          {/* 主张压到左栏底部:上字标、下主张,中间留白,版面不头重脚轻 */}
          <View style={styles.leftBottom}>
            <View style={[styles.rule, { backgroundColor: palette.bar }]} />
            <Text style={[styles.manifesto, { color: palette.tagline }]}>
              一个入口，调度所有智能体
            </Text>
            <Text style={[styles.capabilities, { color: palette.caption }]}>
              对话 · 创作 · 智能体 · 办公
            </Text>
          </View>

          <View style={styles.leftFoot}>
            <View style={[styles.track, { width: trackWidth, backgroundColor: palette.track }]}>
              <Animated.View
                style={[
                  styles.bar,
                  {
                    width: BAR_WIDTH,
                    backgroundColor: palette.bar,
                    transform: [{ translateX: sweepX }],
                  },
                ]}
              />
            </View>
            <View style={styles.footRow}>
              <Text style={[styles.footer, { color: palette.caption }]}>© 2026 IHUI AI</Text>
            </View>
          </View>
        </View>

        <View
          style={[
            styles.right,
            {
              backgroundColor: palette.field,
              borderLeftColor: palette.seam,
              paddingBottom: Math.max(bottomInset, 0) + 28,
            },
          ]}
        >
          <View style={styles.fieldTop}>
            <Text style={[styles.index, { color: palette.fieldMuted }]}>N° 01</Text>
            <View style={[styles.rail, { backgroundColor: palette.seam }]} />
          </View>

          <View style={styles.lockup}>
            <Image
              source={SPLASH_MARK}
              resizeMode="contain"
              resizeMethod="resize"
              fadeDuration={0}
              style={{ width: markSize, height: markSize }}
            />
            <View style={[styles.lockupRule, { backgroundColor: palette.fieldMuted }]} />
            <Text style={[styles.lockupName, { color: palette.fieldText }]}>IHUI</Text>
            <Text style={[styles.lockupSub, { color: palette.fieldMuted }]}>AI SUPER APP</Text>
          </View>

          <View style={styles.fieldBottom}>
            <View style={[styles.rail, { backgroundColor: palette.seam }]} />
            <View style={styles.fieldFoot}>
              <Text style={[styles.fieldYear, { color: palette.fieldText }]}>2026</Text>
              <Text style={[styles.fieldPlace, { color: palette.fieldMuted }]}>CHANGCHUN</Text>
            </View>
          </View>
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
  masthead: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingBottom: 14,
  },
  brand: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 3.6,
  },
  brandSub: {
    marginTop: 4,
    fontSize: 7,
    letterSpacing: 2.6,
  },
  mastheadRight: {
    alignItems: 'flex-end',
  },
  est: {
    fontSize: 8,
    letterSpacing: 1.8,
  },
  place: {
    marginTop: 4,
    fontSize: 7,
    letterSpacing: 1.5,
  },
  field: {
    flex: 1,
    flexDirection: 'row',
    marginTop: 4,
  },
  left: {
    width: '58%',
    paddingLeft: 28,
    paddingRight: 16,
    paddingBottom: 24,
  },
  right: {
    flex: 1,
    borderLeftWidth: 1,
    paddingTop: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  fieldTop: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  fieldBottom: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  rail: {
    flex: 1,
    width: 1,
    marginVertical: 14,
    opacity: 0.55,
  },
  overline: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 2.8,
  },
  cn: {
    marginTop: 16,
    fontWeight: '800',
    letterSpacing: 1,
  },
  en: {
    marginTop: 2,
    fontWeight: '800',
    letterSpacing: 1,
  },
  rule: {
    width: RULE_WIDTH,
    height: 2,
    borderRadius: rnRadius.xs,
  },
  manifesto: {
    marginTop: 14,
    fontSize: 13,
    lineHeight: 21,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  capabilities: {
    marginTop: 10,
    fontSize: 9,
    lineHeight: 17,
    letterSpacing: 1.4,
  },
  leftBottom: {
    marginTop: 'auto',
    paddingBottom: 26,
  },
  leftFoot: {
    marginTop: 0,
  },
  track: {
    height: TRACK_HEIGHT,
    borderRadius: rnRadius.xs,
    overflow: 'hidden',
  },
  bar: {
    height: '100%',
  },
  footRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  footer: {
    fontSize: 8,
    letterSpacing: 1.2,
  },
  index: {
    alignSelf: 'center',
    fontSize: 8,
    letterSpacing: 2,
  },
  lockup: {
    alignItems: 'center',
    transform: [{ translateY: -18 }],
  },
  lockupRule: {
    width: 22,
    height: 1,
    marginTop: 18,
    opacity: 0.7,
  },
  lockupName: {
    marginTop: 12,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 3.4,
  },
  lockupSub: {
    marginTop: 5,
    fontSize: 6,
    letterSpacing: 1.8,
  },
  fieldFoot: {
    alignItems: 'center',
  },
  fieldYear: {
    fontSize: 18,
    fontWeight: '300',
    letterSpacing: 2.4,
  },
  fieldPlace: {
    marginTop: 4,
    fontSize: 6,
    letterSpacing: 2,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
