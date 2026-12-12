// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { useContext, useEffect, useId, useRef } from 'react'
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'
import { SafeAreaInsetsContext } from 'react-native-safe-area-context'
import { rnRadius } from '@ihui/design-tokens'
import { useTheme } from '../context/ThemeContext'
import { paletteFor } from '../theme/launch-palette'

/**
 * 品牌启动屏(2026-12-12 四版:品牌卡)。
 *
 * 三版极简被用户判"更没有任何设计",二版堆装饰又被判"一点都不好看"。四版换的是
 * **构图**而不是继续加减元素:把飘带、字标、英文副题收进同一张黑色品牌卡,
 * 卡片偏左放,右侧留一条竖排元信息,底部一条细进度线 —— 整屏是一张有主次的版式,
 * 不再是一枚 logo 挂在空白中央。
 *
 * 关键取舍:
 *   - 飘带 112dp(用户明确说之前 160dp 太大),卡 248×320dp,卡片本身成为主视觉;
 *   - 字标放进卡片,white on black,自然落在屏幕 52% 左右,不再"文字太偏下";
 *   - 亮档整页仍是纸白,只有卡片是近黑 —— 满足"亮色 logo 后面要带黑色背景",
 *     又不把整屏压成暗色;
 *   - 背景只留一条 135° 的淡紫→纸白→冰蓝线性渐变,不做水印、轨道、角标、五段刻度。
 *
 * 原生开屏图仍是屏幕正中的飘带;JS 首帧卡片只做 0.97→1 落定,不做横跳。
 */

const CARD_WIDTH = 248
const CARD_WIDTH_COMPACT = 216
const CARD_ASPECT = 1.29
/** 卡片相对屏幕几何中心上移 34dp:整组落在视觉中心,字标不吊在下方 */
const STAGE_LIFT = 34
const CARD_RADIUS = rnRadius['2xl']
const BAR_WIDTH = 18

/**
 * 入场动画"已播"标记(模块级):
 * 字体门 → 认证门 → 导航器就绪三段共用一个启动屏,每次都重播入场会让卡片连弹三次。
 */
let introPlayed = false

/** 品牌飘带:与 app 图标/原生开屏同源(scripts/regen-app-icons.py 产出的透明底图形) */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const SPLASH_MARK = require('../../assets/splash-icon.png')

/**
 * 本组件读 SafeAreaInsetsContext(而不是 useSafeAreaInsets):后者在没有 Provider 的
 * 字体门里会直接抛错,context 缺失只会得到 null。
 */
type LaunchScreenProps = {
  /**
   * 覆盖层已经铺满整屏(含状态栏带)时置 true。
   * 此时画布自己盖住了状态栏,不再需要为 SafeAreaView 已消费的 inset 做中心补偿。
   */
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
  const maxCardWidth = compact ? CARD_WIDTH_COMPACT : CARD_WIDTH
  const cardWidth = Math.min(maxCardWidth, Math.max(196, viewportWidth - 124))
  const cardHeight = Math.round(cardWidth * CARD_ASPECT)
  const logoSize = Math.round(cardWidth * 0.45)
  const haloSize = Math.round(cardWidth * 1.45)
  const trackWidth = Math.max(120, viewportWidth - 64)
  const cardPadTop = Math.round(cardHeight * 0.15)

  const uid = useId().replace(/:/g, '')
  const washId = `launch-wash-${uid}`
  const haloId = `launch-halo-${uid}`
  const cardGlowId = `launch-card-${uid}`

  const animateIntro = useRef(!introPlayed).current
  const cardScale = useRef(new Animated.Value(animateIntro ? 0.97 : 1)).current
  const markScale = useRef(new Animated.Value(animateIntro ? 1.01 : 1)).current
  const copyOpacity = useRef(new Animated.Value(animateIntro ? 0.35 : 1)).current
  const copyShift = useRef(new Animated.Value(animateIntro ? 8 : 0)).current
  const breath = useRef(new Animated.Value(0)).current
  const sweep = useRef(new Animated.Value(0)).current

  useEffect(() => {
    introPlayed = true
    const useNativeDriver = Platform.OS !== 'web'
    const loops: { stop: () => void }[] = []

    // 卡片背后的呼吸光晕:极慢两拍,只做亮度和 1→1.04 的缩放,不位移以免抢主体。
    const breathLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, {
          toValue: 1,
          duration: 3600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver,
        }),
        Animated.timing(breath, {
          toValue: 0,
          duration: 3600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver,
        }),
      ]),
    )
    breathLoop.start()
    loops.push(breathLoop)

    // 细进度线:滑块从左侧外滑到右侧外,循环重置发生在不可见区,不会看到回跳。
    const sweepLoop = Animated.loop(
      Animated.timing(sweep, {
        toValue: 1,
        duration: 1700,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver,
      }),
    )
    sweepLoop.start()
    loops.push(sweepLoop)

    if (animateIntro) {
      Animated.parallel([
        Animated.spring(cardScale, {
          toValue: 1,
          damping: 16,
          stiffness: 150,
          mass: 0.9,
          useNativeDriver,
        }),
        Animated.spring(markScale, {
          toValue: 1,
          damping: 16,
          stiffness: 150,
          mass: 0.9,
          useNativeDriver,
        }),
        Animated.timing(copyOpacity, {
          toValue: 1,
          duration: 460,
          delay: 90,
          easing: Easing.out(Easing.cubic),
          useNativeDriver,
        }),
        Animated.timing(copyShift, {
          toValue: 0,
          duration: 460,
          delay: 90,
          easing: Easing.out(Easing.cubic),
          useNativeDriver,
        }),
      ]).start()
    }

    return () => {
      for (const loop of loops) loop.stop()
    }
  }, [animateIntro, breath, cardScale, copyOpacity, copyShift, markScale, sweep])

  const haloOpacity = breath.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] })
  const haloScale = breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] })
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
      {/* 背景只留一条 135° 线性渐变:左上淡紫 → 中间画布色 → 右下冰蓝。
          线性渐变不会像径向渐变那样在 8bit 屏上出现一圈圈色阶。 */}
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id={washId} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0" stopColor={palette.violet} stopOpacity={palette.violetOpacity} />
            <Stop offset="0.52" stopColor={palette.canvas} stopOpacity={1} />
            <Stop offset="1" stopColor={palette.ice} stopOpacity={palette.iceOpacity} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${washId})`} />
      </Svg>

      <View
        style={[
          styles.stage,
          {
            marginTop: -(cardHeight / 2) - topInset / 2 - STAGE_LIFT,
          },
        ]}
      >
        <View style={styles.row}>
          <View style={{ width: cardWidth, height: cardHeight }}>
            {/* 卡片背后的呼吸光晕:亮档淡紫、暗档淡纸紫,让黑卡从纸面浮起来 */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.halo,
                {
                  width: haloSize,
                  height: haloSize,
                  left: (cardWidth - haloSize) / 2,
                  top: (cardHeight - haloSize) / 2,
                },
                { opacity: haloOpacity, transform: [{ scale: haloScale }] },
              ]}
            >
              <Svg width="100%" height="100%">
                <Defs>
                  <RadialGradient id={haloId} cx="50%" cy="50%" r="50%">
                    <Stop offset="0" stopColor={palette.halo} stopOpacity={palette.haloOpacity} />
                    <Stop
                      offset="0.58"
                      stopColor={palette.halo}
                      stopOpacity={palette.haloOpacity * 0.36}
                    />
                    <Stop offset="1" stopColor={palette.halo} stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Rect width="100%" height="100%" fill={`url(#${haloId})`} />
              </Svg>
            </Animated.View>

            {/* 品牌卡:飘带 + 字标 + 英文副题收在同一个黑色物体里,不是"logo 贴纸 + 屏外文字" */}
            <Animated.View
              style={[
                styles.card,
                {
                  width: cardWidth,
                  height: cardHeight,
                  borderRadius: CARD_RADIUS,
                  backgroundColor: palette.markPlate,
                  borderColor: palette.markPlateBorder,
                  shadowColor: palette.markPlate,
                  transform: [{ scale: cardScale }],
                },
              ]}
            >
              <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
                <Defs>
                  <RadialGradient id={cardGlowId} cx="50%" cy="26%" r="76%">
                    <Stop offset="0" stopColor={palette.violet} stopOpacity={0.2} />
                    <Stop offset="0.62" stopColor={palette.violet} stopOpacity={0.06} />
                    <Stop offset="1" stopColor={palette.violet} stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Rect width="100%" height="100%" fill={`url(#${cardGlowId})`} />
              </Svg>

              <View style={{ alignItems: 'center', paddingTop: cardPadTop }}>
                <Animated.Image
                  source={SPLASH_MARK}
                  resizeMode="contain"
                  style={{
                    width: logoSize,
                    height: logoSize,
                    transform: [{ scale: markScale }],
                  }}
                />
                <Animated.View
                  style={[
                    styles.copy,
                    { opacity: copyOpacity, transform: [{ translateY: copyShift }] },
                  ]}
                >
                  <Text
                    style={[
                      styles.wordmark,
                      compact && styles.wordmarkCompact,
                      { color: palette.cardText },
                    ]}
                  >
                    智汇 AI
                  </Text>
                  <View style={[styles.rule, { backgroundColor: palette.markPlateBorder }]} />
                  <Text style={[styles.tagline, { color: palette.cardMuted }]}>
                    IHUI INF · AI SUPER APP
                  </Text>
                </Animated.View>
              </View>
            </Animated.View>
          </View>

          {/* 右侧竖排元信息:与卡片同高,用一条细竖线起版,补足卡右的空白 */}
          <View
            style={[
              styles.meta,
              {
                height: cardHeight,
                marginLeft: 14,
                borderLeftColor: palette.rule,
              },
            ]}
          >
            <Text style={[styles.metaText, { color: palette.caption }]}>EST.{'\n'}2026</Text>
            <Text style={[styles.metaText, { color: palette.caption }]}>CHANG{'\n'}CHUN</Text>
          </View>
        </View>

        {/* 进度线跟卡片左缘对齐,是版式的基线,不是居中的装饰 */}
        <View style={[styles.track, { backgroundColor: palette.track }]}>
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
      </View>

      <Text
        style={[styles.footer, { color: palette.caption, bottom: Math.max(bottomInset, 0) + 24 }]}
      >
        © 2026 IHUI AI
      </Text>
    </View>
  )
}

/* 所有色值来自 ../theme/launch-palette 的 paletteFor,这里只留几何与字阶。 */
const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  stage: {
    position: 'absolute',
    top: '50%',
    left: 32,
    right: 32,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  halo: {
    position: 'absolute',
  },
  card: {
    borderWidth: 1,
    overflow: 'hidden',
    // Android 只有 elevation 会真画阴影;iOS 走下面三件套。卡片是实底,不会被切方框。
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.26,
    shadowRadius: 30,
    elevation: 16,
  },
  copy: {
    alignItems: 'center',
  },
  wordmark: {
    marginTop: 30,
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: 2,
    // letterSpacing 会在末字后也留一份,视觉重心偏左;补同样宽度把字标推回正中
    paddingLeft: 2,
    textAlign: 'center',
  },
  wordmarkCompact: {
    marginTop: 22,
    fontSize: 26,
  },
  rule: {
    width: 28,
    height: 1,
    marginTop: 14,
  },
  tagline: {
    marginTop: 10,
    fontSize: 8,
    letterSpacing: 2,
    textAlign: 'center',
  },
  meta: {
    borderLeftWidth: 1,
    paddingLeft: 12,
    paddingVertical: 4,
    justifyContent: 'space-between',
  },
  metaText: {
    fontSize: 8,
    letterSpacing: 1.2,
    lineHeight: 12,
  },
  track: {
    marginTop: 24,
    alignSelf: 'stretch',
    height: 2,
    // 取档位表最小档 rnRadius.xs(2px)。2px 高的条上半径 1 与 2 渲染结果相同(RN 会把
    // 超出边长的半径钳到一半),所以换成档位值不改变观感;写裸数字 1 则会被门 77 判成
    // 绕开档位表(B1:档位表无 1px)。单一源见 radius.js。
    borderRadius: rnRadius.xs,
    overflow: 'hidden',
  },
  bar: {
    height: '100%',
    // 圆角由 track 的 overflow:'hidden' 裁出,bar 自己的半径在裁剪下不可见;
    // 留着只是一处绕开档位表的裸数字(门 77 B1),删除后渲染结果不变。
  },
  footer: {
    position: 'absolute',
    left: 32,
    fontSize: 10,
    letterSpacing: 1.4,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
