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
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg'
import { SafeAreaInsetsContext } from 'react-native-safe-area-context'
import { rnRadius, rnSpacing } from '@ihui/design-tokens'
import { useTheme } from '../context/ThemeContext'

/**
 * 品牌启动屏(2026-12-11 整体重构,替代历史三处各自为政的"转圈 + 小字"启动态)。
 *
 * 为什么做成一个组件:
 *   冷启动到可交互之间有三段等待 —— 字体门(App)、认证门(ThemedNavigation)、
 *   导航器自就绪(RootNavigator)。历史实现三处各画一套(空 View + ActivityIndicator、
 *   转圈 + "加载中"、纯色底),用户看到的是同一块屏反复换形。现在三处共用本组件:
 *   同一张画布、同一个入场动画,模块级 introPlayed 保证只播一次,不会每过一道门重弹一遍。
 *
 * 视觉:
 *   - 画布取"纸白 / 墨黑"两档,与原生开屏(plugins/withSplash.cjs、app.json splash.dark)
 *     逐值同色,JS 首帧接上原生图不闪色;
 *   - 极光层用 SVG 径向渐变(淡紫 + 冰蓝)+ 边缘晕影,暗档不发死;
 *   - 主视觉只留品牌飘带(assets/splash-icon.png 透明底图形),黑方板不上屏 ——
 *     飘带本身是品牌最可识别的部分,在纸白与墨黑上都站得住;
 *   - 入场:飘带与原生开屏同尺寸同位置接上(只做 1.02→1 的落定,不淡入、不移位),
 *     字标与副题随后上浮,底部加载条最后淡入;另有一层呼吸光晕,
 *     以及不定量扫光条(没有真实进度,不假装百分比)。
 *
 * 兼容:
 *   - 动效全部走 RN 内置 Animated,不新增运行时依赖;Web 端 useNativeDriver 自动关掉
 *     (RN Web 没有原生动画模块,开着只会打警告);
 *   - 纯展示组件,不取 i18n / 不取 safe-area(字体门阶段这两个 Provider 还没挂),
 *     屏幕阅读器读一条 "智汇 AI 正在启动"。
 */

/**
 * 亮档画布:与原生开屏图/窗口底色逐值相同(app.json splash.backgroundColor、
 * withSplash.cjs SPLASH_COLOR、regen-app-icons.py 的 SPLASH_BG.light)。
 * 刻意不取 tokens.surface.bg:启动屏是**品牌面**不是页面面 —— 水墨皮肤会把页面底
 * 重映射成宣纸色,若这里跟着走,原生开屏(#F5F5F5)撤下接 JS 就会闪一条色差。
 */
const LIGHT_CANVAS = '#F5F5F5'
/** 暗档画布:与 plugins/withSplash.cjs 的 SPLASH_COLOR_DARK、app.json splash.dark 同值 */
const DARK_CANVAS = '#0A0A0C'
/** 不定量加载条几何:轨道与滑块宽度,扫光位移按这两个值算,不写魔法数 */
const TRACK_WIDTH = 108
const BAR_WIDTH = 36
/**
 * 主视觉尺寸:与原生开屏图里飘带的可见宽度逐值一致(160dp)。
 * scripts/regen-app-icons.py 的 SPLASH_LOGO_DP = 160,源图 1024 里飘带占满整宽,
 * 所以这里给 160 方的 contain,飘带落地宽度就是 160dp —— 原生图撤下时不会忽大忽小。
 */
const MARK_SIZE = 160
/** 光晕尺寸:360 方,相对 160 的飘带四周各外扩 100(居中靠 top/left = -(360-160)/2) */
const HALO_SIZE = 360

/**
 * 入场动画"已播"标记(模块级):
 * 字体门 → 认证门 → 导航器就绪三段共用一个启动屏,每次都重新播入场会让飘带连弹三次。
 * 这里只控制入场那 0.8s,呼吸光晕与扫光条仍持续运行;JS 重载(真实冷启动)时模块重算,
 * 下一轮启动照常完整播放。
 */
let introPlayed = false

/** 品牌飘带:与 app 图标/原生开屏同源(scripts/regen-app-icons.py 产出的透明底图形) */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const SPLASH_MARK = require('../../assets/splash-icon.png')

type LaunchPalette = {
  canvas: string
  wordmark: string
  tagline: string
  rule: string
  track: string
  bar: string
  caption: string
  violet: string
  violetOpacity: number
  ice: string
  iceOpacity: number
  vignette: string
  vignetteOpacity: number
  halo: string
  haloOpacity: number
}

function paletteFor(dark: boolean): LaunchPalette {
  if (dark) {
    return {
      canvas: DARK_CANVAS,
      wordmark: '#F7F4FF',
      tagline: 'rgba(247,244,255,0.46)',
      rule: 'rgba(247,244,255,0.16)',
      track: 'rgba(247,244,255,0.10)',
      bar: '#C9B8F2',
      caption: 'rgba(247,244,255,0.28)',
      violet: '#8F7BE0',
      violetOpacity: 0.3,
      ice: '#5EA6C8',
      iceOpacity: 0.22,
      vignette: '#000000',
      vignetteOpacity: 0.55,
      halo: '#C9B8F2',
      haloOpacity: 0.24,
    }
  }
  return {
    canvas: LIGHT_CANVAS,
    wordmark: '#0B0B0F',
    tagline: 'rgba(11,11,15,0.44)',
    rule: 'rgba(11,11,15,0.12)',
    track: 'rgba(11,11,15,0.08)',
    bar: '#8E7BD0',
    caption: 'rgba(11,11,15,0.3)',
    violet: '#C6B4F2',
    violetOpacity: 0.46,
    ice: '#A9DCEF',
    iceOpacity: 0.4,
    vignette: '#FFFFFF',
    vignetteOpacity: 0.55,
    halo: '#7E68C8',
    haloOpacity: 0.12,
  }
}

/**
 * 本组件读 SafeAreaInsetsContext(而不是 useSafeAreaInsets):后者在没有 Provider 的
 * 字体门里会直接抛错,context 缺失只会得到 null。测试替身须与真实包同 API 面导出该 context
 * (共享替身 tests/__mocks__/react-native-safe-area-context.ts 已收录)。
 */
export function LaunchScreen(): React.JSX.Element {
  const { resolvedTheme } = useTheme()
  const dark = resolvedTheme === 'dark'
  const palette = paletteFor(dark)
  /**
   * 认证门 / 导航门画在 App 的 <SafeAreaView edges=['top']> 里,可用高度比整屏少一条
   * 状态栏;而原生开屏图是**整屏居中**的。这里用父级已消费的 inset 反向补偿一半,
   * 让飘带在三种启动态、以及原生图交班的那一刻都落在同一个屏幕中心。
   * 字体门没有 SafeAreaProvider,context 为 null,天然不偏移。
   */
  const insets = useContext(SafeAreaInsetsContext)
  const topInset = insets?.top ?? 0
  /**
   * 横屏/小屏收一档:主视觉与字标整体缩小,底部版权行让位(否则 360dp 高的横屏里
   * 字标会压到加载条上)。竖屏手机与平板走完整档。
   */
  const { height: viewportHeight } = useWindowDimensions()
  const compact = viewportHeight < 560
  const markSize = compact ? 112 : MARK_SIZE
  const haloSize = compact ? 280 : HALO_SIZE
  const copyGap = markSize / 2 + (compact ? rnSpacing.sm : rnSpacing.xl)
  const uid = useId().replace(/:/g, '')
  const violetId = `launch-violet-${uid}`
  const iceId = `launch-ice-${uid}`
  const vignetteId = `launch-vignette-${uid}`
  const haloId = `launch-halo-${uid}`

  // 入场只在本次 JS 生命周期的第一段启动里播;后两段直接落在终态,避免重复弹跳。
  const animateIntro = useRef(!introPlayed).current
  // 飘带**不做淡入**:冷启动时原生开屏图刚撤下,立刻把同尺寸同位置的飘带接上,
  // 淡入会读成"logo 闪了一下再回来"。只给 1.02→1 的落定,像被轻轻放稳。
  const markScale = useRef(new Animated.Value(animateIntro ? 1.02 : 1)).current
  const copyOpacity = useRef(new Animated.Value(animateIntro ? 0 : 1)).current
  const copyShift = useRef(new Animated.Value(animateIntro ? 10 : 0)).current
  const footerOpacity = useRef(new Animated.Value(animateIntro ? 0 : 1)).current
  const breath = useRef(new Animated.Value(0)).current
  const sweep = useRef(new Animated.Value(0)).current

  useEffect(() => {
    introPlayed = true
    // Web 端没有原生动画模块,useNativeDriver 开着只会打警告并退回 JS 驱动。
    const useNativeDriver = Platform.OS !== 'web'
    const loops: { stop: () => void }[] = []

    // 呼吸光晕:极慢的两拍循环,让静止画面有"在活着"的感觉,不做位移以免抢主体。
    const breathLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, {
          toValue: 1,
          duration: 3200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver,
        }),
        Animated.timing(breath, {
          toValue: 0,
          duration: 3200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver,
        }),
      ]),
    )
    breathLoop.start()
    loops.push(breathLoop)

    // 扫光条:没有真实进度可报,只表达"还在启动"。每轮从轨道左侧外滑到右侧外,
    // 循环重置发生在两端的不可见区,不会看到回跳。
    const sweepLoop = Animated.loop(
      Animated.timing(sweep, {
        toValue: 1,
        duration: 1600,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver,
      }),
    )
    sweepLoop.start()
    loops.push(sweepLoop)

    if (animateIntro) {
      Animated.parallel([
        Animated.spring(markScale, {
          toValue: 1,
          damping: 15,
          stiffness: 140,
          mass: 0.9,
          useNativeDriver,
        }),
        Animated.timing(copyOpacity, {
          toValue: 1,
          duration: 640,
          delay: 120,
          easing: Easing.out(Easing.ease),
          useNativeDriver,
        }),
        Animated.timing(copyShift, {
          toValue: 0,
          duration: 640,
          delay: 120,
          easing: Easing.out(Easing.ease),
          useNativeDriver,
        }),
        Animated.timing(footerOpacity, {
          toValue: 1,
          duration: 520,
          delay: 380,
          easing: Easing.out(Easing.ease),
          useNativeDriver,
        }),
      ]).start()
    }

    return () => {
      loops.forEach((loop) => loop.stop())
    }
  }, [animateIntro, breath, copyOpacity, copyShift, footerOpacity, markScale, sweep])

  const haloOpacity = breath.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] })
  const haloScale = breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] })
  const barShift = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [-BAR_WIDTH, TRACK_WIDTH],
  })

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="智汇 AI 正在启动"
      style={[styles.root, { backgroundColor: palette.canvas }]}
    >
      {/* 极光层:两团低饱和径向光 + 一圈边缘晕影,只画光不接点击 */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id={violetId} cx="50%" cy="30%" r="64%">
              <Stop offset="0" stopColor={palette.violet} stopOpacity={palette.violetOpacity} />
              <Stop
                offset="0.55"
                stopColor={palette.violet}
                stopOpacity={palette.violetOpacity * 0.32}
              />
              <Stop offset="1" stopColor={palette.violet} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id={iceId} cx="16%" cy="84%" r="58%">
              <Stop offset="0" stopColor={palette.ice} stopOpacity={palette.iceOpacity} />
              <Stop offset="0.6" stopColor={palette.ice} stopOpacity={palette.iceOpacity * 0.28} />
              <Stop offset="1" stopColor={palette.ice} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id={vignetteId} cx="50%" cy="46%" r="74%">
              <Stop offset="0.52" stopColor={palette.vignette} stopOpacity={0} />
              <Stop offset="1" stopColor={palette.vignette} stopOpacity={palette.vignetteOpacity} />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${violetId})`} />
          <Rect width="100%" height="100%" fill={`url(#${iceId})`} />
          <Rect width="100%" height="100%" fill={`url(#${vignetteId})`} />
        </Svg>
      </View>

      {/* 主视觉:飘带中心严格落在屏幕正中(与原生开屏图同一位置/同一宽度),
          原生图撤下时不做位移也不做淡入,只轻轻落定;字标在下方单独起浮。
          body 上的 translates 是 SafeAreaView 的 inset 补偿,见 topInset 注释。 */}
      <View
        pointerEvents="none"
        style={[styles.body, topInset > 0 ? { transform: [{ translateY: -topInset / 2 }] } : null]}
      >
        <View style={styles.stage}>
          <View style={[styles.markWrap, { width: markSize, height: markSize }]}>
            {/* 飘带背后的呼吸光晕:暗档是淡紫晕,亮档是极淡的墨紫,给纸面一点厚度 */}
            <Animated.View
              style={[
                styles.halo,
                {
                  width: haloSize,
                  height: haloSize,
                  top: -(haloSize - markSize) / 2,
                  left: -(haloSize - markSize) / 2,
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
                      stopOpacity={palette.haloOpacity * 0.4}
                    />
                    <Stop offset="1" stopColor={palette.halo} stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Rect width="100%" height="100%" fill={`url(#${haloId})`} />
              </Svg>
            </Animated.View>

            <Animated.Image
              source={SPLASH_MARK}
              resizeMode="contain"
              style={{ width: markSize, height: markSize, transform: [{ scale: markScale }] }}
            />
          </View>
        </View>

        <Animated.View
          style={[
            styles.copy,
            { marginTop: copyGap, opacity: copyOpacity, transform: [{ translateY: copyShift }] },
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
          <View style={[styles.rule, { backgroundColor: palette.rule }]} />
          <Text style={[styles.tagline, { color: palette.tagline }]}>IHUI INF · AI SUPER APP</Text>
        </Animated.View>
      </View>

      <Animated.View
        style={[styles.footer, compact && styles.footerCompact, { opacity: footerOpacity }]}
      >
        <View style={[styles.track, { backgroundColor: palette.track }]}>
          <Animated.View
            style={[
              styles.bar,
              { backgroundColor: palette.bar, transform: [{ translateX: barShift }] },
            ]}
          />
        </View>
        {compact ? null : (
          <Text style={[styles.caption, { color: palette.caption }]}>© 2026 IHUI AI</Text>
        )}
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  /* 画布底色由 palette 内联给出(亮档跟 surface.bg,暗档是原生开屏同色墨黑),
     不在 StyleSheet 里写死第二份 —— 见 paletteFor。 */
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  body: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  stage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
  },
  copy: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  wordmark: {
    fontSize: 24,
    fontWeight: '600',
    letterSpacing: 6,
    // letterSpacing 会在末字后也留一份,视觉重心偏左;补同样宽度把字标推回正中
    paddingLeft: 6,
    textAlign: 'center',
  },
  wordmarkCompact: {
    fontSize: 20,
  },
  rule: {
    width: 28,
    height: 1,
    marginTop: rnSpacing.md,
    marginBottom: rnSpacing.md,
  },
  tagline: {
    fontSize: 9,
    fontWeight: '500',
    letterSpacing: 3.2,
    paddingLeft: 3.2,
    textAlign: 'center',
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 54,
    alignItems: 'center',
  },
  footerCompact: {
    bottom: 18,
  },
  track: {
    width: TRACK_WIDTH,
    height: 2,
    borderRadius: rnRadius.xs,
    overflow: 'hidden',
  },
  bar: {
    width: BAR_WIDTH,
    height: 2,
    borderRadius: rnRadius.xs,
  },
  caption: {
    marginTop: rnSpacing.lg,
    fontSize: 9.5,
    letterSpacing: 1.2,
  },
})
