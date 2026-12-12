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
 * 品牌启动屏(2026-12-12 三版:极简版)。
 *
 * 二版把水印、顶栏、四角标记、双轨道、五段刻度全堆上屏,用户实拍反馈
 * "logo 有点大、文字太偏下、其他的都重新设计,一点都不好看"。三版只保留
 * 真正撑得住的三件东西:
 *   ① 亮档一块近黑墨台 + 品牌飘带(用户明确要求亮色 logo 后面带黑底);
 *   ② 一行字标 + 一行英文副题,紧贴墨台下方,不再吊到屏幕下方;
 *   ③ 一条 68dp 的细进度线 + 底部版权,构成最小闭环。
 *
 * 尺寸:飘带 112dp(二版 160dp 偏大,且原生开屏图实际更小),墨台 164dp;
 * 墨台中心比屏幕几何中心高 20dp,是版式上的视觉中心,不是随手偏移。
 * 原生开屏图仍按屏幕正中交班,JS 首帧只做 0.97→1 的墨台落定,不横跳。
 */

const MARK_SIZE = 112
const MARK_SIZE_COMPACT = 96
const PLATE_SIZE = 164
const PLATE_SIZE_COMPACT = 136
const HALO_SIZE = 288
const HALO_SIZE_COMPACT = 232
/** 细进度线几何:总宽与滑块宽,滑块从轨道左侧外滑到右侧外,不假装百分比 */
const TRACK_WIDTH = 68
const BAR_WIDTH = 18
/** 墨台相对屏幕几何中心上移 34dp:字标紧贴其下,整组落在视觉中心 */
const STAGE_LIFT = 34
const PLATE_RADIUS = rnRadius['2xl']

/**
 * 入场动画"已播"标记(模块级):
 * 字体门 → 认证门 → 导航器就绪三段共用一个启动屏,每次都重播入场会让飘带连弹三次。
 * 只控制入场那一段(墨台落定 + 字标上浮),呼吸光晕与进度扫光仍持续运行。
 */
let introPlayed = false

/** 品牌飘带:与 app 图标/原生开屏同源(scripts/regen-app-icons.py 产出的透明底图形) */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const SPLASH_MARK = require('../../assets/splash-icon.png')

/**
 * 本组件读 SafeAreaInsetsContext(而不是 useSafeAreaInsets):后者在没有 Provider 的
 * 字体门里会直接抛错,context 缺失只会得到 null。测试替身须与真实包同 API 面导出该 context。
 */
type LaunchScreenProps = {
  /**
   * 覆盖层已经铺满整屏(含状态栏带)时置 true。
   * 此时画布自己盖住了状态栏,不再需要为 SafeAreaView 已消费的 inset 做中心补偿;
   * 否则墨台会比原生开屏图高半条状态栏。
   */
  fullBleed?: boolean
}

export function LaunchScreen({ fullBleed = false }: LaunchScreenProps = {}): React.JSX.Element {
  const { resolvedTheme } = useTheme()
  const dark = resolvedTheme === 'dark'
  const palette = paletteFor(dark)
  /**
   * 认证门 / 导航门画在 App 的 <SafeAreaView edges=['top']> 里,可用高度比整屏少一条
   * 状态栏;而原生开屏图是**整屏居中**的。这里用父级已消费的 inset 反向补偿一半,
   * 让墨台在三种启动态、以及原生图交班的那一刻都落在同一个视觉中心。
   * 字体门没有 SafeAreaProvider,context 为 null,天然不偏移;全屏覆盖层(fullBleed)同理。
   */
  const insets = useContext(SafeAreaInsetsContext)
  const topInset = fullBleed ? 0 : (insets?.top ?? 0)
  const bottomInset = insets?.bottom ?? 0
  const { height: viewportHeight } = useWindowDimensions()
  const compact = viewportHeight < 560
  const markSize = compact ? MARK_SIZE_COMPACT : MARK_SIZE
  const plateSize = compact ? PLATE_SIZE_COMPACT : PLATE_SIZE
  const haloSize = compact ? HALO_SIZE_COMPACT : HALO_SIZE
  const copyGap = compact ? 16 : 22

  const uid = useId().replace(/:/g, '')
  const washId = `launch-wash-${uid}`

  const haloId = `launch-halo-${uid}`
  const plateGlowId = `launch-plate-${uid}`

  const animateIntro = useRef(!introPlayed).current
  /**
   * 飘带**不做淡入**:冷启动时原生开屏图刚撤下,立刻把同尺寸同位置的飘带接上,
   * 淡入会读成"logo 闪了一下再回来"。只给 0.97→1 的墨台落定。
   */
  const plateScale = useRef(new Animated.Value(animateIntro ? 0.97 : 1)).current
  const markScale = useRef(new Animated.Value(animateIntro ? 1.01 : 1)).current
  /**
   * 字标/副题不以 0 起步:原生开屏可能比 JS 启动更晚撤,入场动画在原生图背后就播完了;
   * 若从 0 起,原生图一撤只剩飘带、字标还在半透明路上。给 0.35 的可见起点。
   */
  const copyOpacity = useRef(new Animated.Value(animateIntro ? 0.35 : 1)).current
  const copyShift = useRef(new Animated.Value(animateIntro ? 8 : 0)).current
  const breath = useRef(new Animated.Value(0)).current
  const sweep = useRef(new Animated.Value(0)).current

  useEffect(() => {
    introPlayed = true
    // Web 端没有原生动画模块,useNativeDriver 开着只会打警告并退回 JS 驱动。
    const useNativeDriver = Platform.OS !== 'web'
    const loops: { stop: () => void }[] = []

    // 呼吸光晕:极慢两拍,让静止画面有"在活着"的感觉,不做位移以免抢主体。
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
        Animated.spring(plateScale, {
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
  }, [animateIntro, breath, copyOpacity, copyShift, markScale, plateScale, sweep])

  const haloOpacity = breath.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] })
  const haloScale = breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] })
  const sweepX = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [-BAR_WIDTH, TRACK_WIDTH],
  })

  return (
    <View
      style={[styles.root, { backgroundColor: palette.canvas }]}
      accessible
      accessibilityLabel="智汇 AI 正在启动"
    >
      {/* 背景用一条 135° 线性渐变:左上淡紫 → 中间画布色 → 右下冰蓝。
          不用径向渐变,避免 8bit 屏上出现一圈圈色阶;二版的大面积紫雾与超大字水印全部撤掉。 */}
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
            marginTop: -(plateSize / 2) - topInset / 2 - STAGE_LIFT,
          },
        ]}
      >
        <View
          style={{
            width: plateSize,
            height: plateSize,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {/* 墨台背后的呼吸光晕:亮档淡紫、暗档淡纸紫,给黑色台面一点空气 */}
          <Animated.View
            style={[
              styles.halo,
              {
                width: haloSize,
                height: haloSize,
                left: (plateSize - haloSize) / 2,
                top: (plateSize - haloSize) / 2,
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

          {/* 亮档墨台:近黑底 + 16dp 圆角 + 细白边 + 淡紫内晕。暗档整屏已黑,markPlateOpacity=0 不渲染。 */}
          {palette.markPlateOpacity > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.plate,
                {
                  width: plateSize,
                  height: plateSize,
                  borderRadius: PLATE_RADIUS,
                  backgroundColor: palette.markPlate,
                  borderColor: palette.markPlateBorder,
                  shadowColor: palette.markPlate,
                  opacity: palette.markPlateOpacity,
                  transform: [{ scale: plateScale }],
                },
              ]}
            >
              <Svg width="100%" height="100%">
                <Defs>
                  <RadialGradient id={plateGlowId} cx="50%" cy="30%" r="74%">
                    <Stop offset="0" stopColor={palette.violet} stopOpacity={0.2} />
                    <Stop offset="0.6" stopColor={palette.violet} stopOpacity={0.06} />
                    <Stop offset="1" stopColor={palette.violet} stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Rect width="100%" height="100%" fill={`url(#${plateGlowId})`} />
              </Svg>
            </Animated.View>
          ) : null}

          <Animated.Image
            source={SPLASH_MARK}
            resizeMode="contain"
            style={{ width: markSize, height: markSize, transform: [{ scale: markScale }] }}
          />
        </View>

        <Animated.View
          style={[
            styles.copy,
            {
              marginTop: copyGap,
              opacity: copyOpacity,
              transform: [{ translateY: copyShift }],
            },
          ]}
        >
          <Text
            style={[
              styles.wordmark,
              compact && styles.wordmarkCompact,
              { color: palette.wordmark },
            ]}
          >
            智汇 AI
          </Text>
          <Text style={[styles.tagline, { color: palette.tagline }]}>IHUI INF · AI SUPER APP</Text>
          <View style={[styles.track, { width: TRACK_WIDTH, backgroundColor: palette.track }]}>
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
        </Animated.View>
      </View>

      <Text
        style={[styles.footer, { color: palette.caption, bottom: Math.max(bottomInset, 0) + 24 }]}
      >
        © 2026 IHUI AI
      </Text>
    </View>
  )
}

/* 所有色值来自 ../theme/launch-palette 的 paletteFor,这里只留几何与字阶,
   避免启动屏插画色在组件里再开第二个源头。 */
const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    overflow: 'hidden',
  },
  stage: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  halo: {
    position: 'absolute',
  },
  plate: {
    position: 'absolute',
    borderWidth: 1,
    overflow: 'hidden',
    // Android 只有 elevation 会真画阴影;iOS 走下面三件套。台面是实底,不会被切方框。
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.22,
    shadowRadius: 26,
    elevation: 12,
  },
  copy: {
    alignItems: 'center',
  },
  wordmark: {
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: 2,
    // letterSpacing 会在末字后也留一份,视觉重心偏左;补同样宽度把字标推回正中
    paddingLeft: 2,
    textAlign: 'center',
  },
  wordmarkCompact: {
    fontSize: 26,
  },
  tagline: {
    marginTop: 10,
    fontSize: 10,
    letterSpacing: 3,
    textAlign: 'center',
  },
  track: {
    marginTop: 26,
    height: 2,
    borderRadius: 1,
    overflow: 'hidden',
  },
  bar: {
    height: '100%',
    borderRadius: 1,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    fontSize: 10,
    letterSpacing: 1.4,
    textAlign: 'center',
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
