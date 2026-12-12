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
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from 'react-native-svg'
import { SafeAreaInsetsContext } from 'react-native-safe-area-context'
import { rnRadius, rnSpacing } from '@ihui/design-tokens'
import { useTheme } from '../context/ThemeContext'
import { paletteFor } from '../theme/launch-palette'

/** 不定量加载条几何:五段刻度 + 一段扫光,扫光位移按总宽算,不写魔法数 */
const SEGMENT_COUNT = 5
const SEGMENT_WIDTH = 16
const SEGMENT_GAP = 6
const TRACK_WIDTH = SEGMENT_COUNT * SEGMENT_WIDTH + (SEGMENT_COUNT - 1) * SEGMENT_GAP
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
 * 这里只控制入场那一段(飘带落定 + 字标/页脚上浮),呼吸光晕与扫光条仍持续运行;
 * JS 重载(真实冷启动)时模块重算,下一轮启动照常完整播放。
 */
let introPlayed = false

/** 品牌飘带:与 app 图标/原生开屏同源(scripts/regen-app-icons.py 产出的透明底图形) */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const SPLASH_MARK = require('../../assets/splash-icon.png')

/**
 * 品牌启动屏(2026-12-11 整体重构,替代历史三处各自为政的"转圈 + 小字"启动态)。
 *
 * 为什么做成一个组件:
 *   冷启动到可交互之间有三段等待 —— 字体门(App)、认证门(ThemedNavigation)、
 *   导航器自就绪(RootNavigator)。历史实现三处各画一套(空 View + ActivityIndicator、
 *   转圈 + "加载中"、纯色底),用户看到的是同一块屏反复换形。现在三处共用本组件:
 *   同一张画布、同一个入场动画,模块级 introPlayed 保证只播一次,不会每过一道门重弹一遍。
 *
 * 视觉(2026-12-12 二版,回应"只有一枚 logo、没有设计感"):
 *   - 画布取"纸白 / 墨黑"两档,与原生开屏(plugins/withSplash.cjs、app.json splash.dark)
 *     逐值同色,JS 首帧接上原生图不闪色;
 *   - 背景用偏轴极光(淡紫 76%/16% + 冰蓝 8%/88%)+ 边缘晕影,再压一行超大字 IHUI 水印,
 *     静止画面也有前后层次,不是一块纯色;
 *   - 顶栏 IHUI INF / EST. 2026、四角裁切标记、底部 IHUI AI / CHANGCHUN · CN,
 *     把整屏收成一张有边距的版式开屏,而不是居中堆一枚图标;
 *   - 中心舞台:两道极慢反向轨道 + 两个 accent 节点,160dp 飘带仍落在屏幕正中,
 *     与原生开屏图同尺寸同位置,交班不位移;
 *   - 字标块:IHUI INTELLIGENCE eyebrow + 42px 智汇 AI + IHUI INF · AI SUPER APP +
 *     功能词行(对话 · 创作 · 智能体 · 办公),信息从品牌落到"能做什么";
 *   - 底部五段刻度 + 一段扫光块表达"还在启动",不假装百分比;另有呼吸光晕做活体感。
 *
 * 兼容:
 *   - 动效全部走 RN 内置 Animated,不新增运行时依赖;Web 端 useNativeDriver 自动关掉
 *     (RN Web 没有原生动画模块,开着只会打警告);
 *   - 纯展示组件,不取 i18n / 不取 safe-area(字体门阶段这两个 Provider 还没挂),
 *     屏幕阅读器读一条 "智汇 AI 正在启动"。
 */

/**
 * 本组件读 SafeAreaInsetsContext(而不是 useSafeAreaInsets):后者在没有 Provider 的
 * 字体门里会直接抛错,context 缺失只会得到 null。测试替身须与真实包同 API 面导出该 context
 * (共享替身 tests/__mocks__/react-native-safe-area-context.ts 已收录)。
 */
type LaunchScreenProps = {
  /**
   * 覆盖层已经铺满整屏(含状态栏带)时置 true。
   * 此时画布自己盖住了状态栏,不再需要为 SafeAreaView 已消费的 inset 做中心补偿;
   * 否则飘带会比原生开屏图高半条状态栏。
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
   * 让飘带在三种启动态、以及原生图交班的那一刻都落在同一个屏幕中心。
   * 字体门没有 SafeAreaProvider,context 为 null,天然不偏移;全屏覆盖层(fullBleed)
   * 同理不需要补偿。
   */
  const insets = useContext(SafeAreaInsetsContext)
  const topInset = fullBleed ? 0 : (insets?.top ?? 0)
  /**
   * 横屏/小屏收一档:主视觉与字标整体缩小,底部版权行让位(否则 360dp 高的横屏里
   * 字标会压到加载条上)。竖屏手机与平板走完整档。
   */
  const { height: viewportHeight } = useWindowDimensions()
  const compact = viewportHeight < 560
  const markSize = compact ? 112 : MARK_SIZE
  const haloSize = compact ? 280 : HALO_SIZE
  /** 亮档墨台:比飘带四周各留 26/34dp,给糖果色飘带一个黑底舞台 */
  const plateSize = markSize + (compact ? 52 : 68)
  /**
   * 轨道直径:比飘带大一档,让中心有"被托住"的层次,而不是一枚 logo 孤零零挂在纸上。
   * 亮档轨道取墨 16%,暗档取纸 15%,只做结构不抢主体。
   */
  const orbitSize = compact ? 236 : 336
  const orbitInner = Math.round(orbitSize * 0.72)
  const copyGap = markSize / 2 + (compact ? rnSpacing['5xl'] : 92)
  const uid = useId().replace(/:/g, '')
  const violetId = `launch-violet-${uid}`
  const iceId = `launch-ice-${uid}`
  const vignetteId = `launch-vignette-${uid}`
  const haloId = `launch-halo-${uid}`
  const plateGlowId = `launch-plate-${uid}`

  // 入场只在本次 JS 生命周期的第一段启动里播;后两段直接落在终态,避免重复弹跳。
  const animateIntro = useRef(!introPlayed).current
  // 飘带**不做淡入**:冷启动时原生开屏图刚撤下,立刻把同尺寸同位置的飘带接上,
  // 淡入会读成"logo 闪了一下再回来"。只给 1.02→1 的落定,像被轻轻放稳。
  const markScale = useRef(new Animated.Value(animateIntro ? 1.02 : 1)).current
  /**
   * 字标/副题不再从 0 淡入(2026-12-12 模拟器终验补):原生开屏可能比 JS 启动更晚撤,
   * 入场动画在原生图背后就播完了;若从 0 起,原生图一撤只剩飘带、字标还在半透明路上
   * (录屏 v_028-v_030 三帧实测)。这里给 0.35 的可见起点 + 360ms 落定,任何时刻被
   * 原生图交班都不会出现"只有飘带没有字标"的空档。
   */
  const copyOpacity = useRef(new Animated.Value(animateIntro ? 0.35 : 1)).current
  const copyShift = useRef(new Animated.Value(animateIntro ? 6 : 0)).current
  const footerOpacity = useRef(new Animated.Value(animateIntro ? 0.5 : 1)).current
  const breath = useRef(new Animated.Value(0)).current
  const sweep = useRef(new Animated.Value(0)).current
  const spin = useRef(new Animated.Value(0)).current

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

    // 轨道:一圈 52s,比呼吸还慢,肉眼看不出"在转",只觉得画面没死。
    const spinLoop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 52000,
        easing: Easing.linear,
        useNativeDriver,
      }),
    )
    spinLoop.start()
    loops.push(spinLoop)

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
          duration: 360,
          delay: 0,
          easing: Easing.out(Easing.ease),
          useNativeDriver,
        }),
        Animated.timing(copyShift, {
          toValue: 0,
          duration: 360,
          delay: 0,
          easing: Easing.out(Easing.ease),
          useNativeDriver,
        }),
        Animated.timing(footerOpacity, {
          toValue: 1,
          duration: 280,
          delay: 80,
          easing: Easing.out(Easing.ease),
          useNativeDriver,
        }),
      ]).start()
    }

    return () => {
      loops.forEach((loop) => loop.stop())
    }
  }, [animateIntro, breath, copyOpacity, copyShift, footerOpacity, markScale, spin, sweep])

  const haloOpacity = breath.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] })
  const haloScale = breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] })
  const barShift = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [-BAR_WIDTH, TRACK_WIDTH],
  })
  const spinForward = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] })
  const spinBackward = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-360deg'] })
  /**
   * 顶栏自己的安全边:fullBleed 覆盖层不在 SafeAreaView 里,insets 可能取不到;
   * 取不到时按 24dp 状态栏兜底,顶栏文字才不会和系统时间/电量叠在一起(首版实拍叠字)。
   */
  const chromeTop = Math.max(insets?.top ?? 0, 24)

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
            <RadialGradient id={violetId} cx="76%" cy="16%" r="72%">
              <Stop offset="0" stopColor={palette.violet} stopOpacity={palette.violetOpacity} />
              <Stop
                offset="0.55"
                stopColor={palette.violet}
                stopOpacity={palette.violetOpacity * 0.32}
              />
              <Stop offset="1" stopColor={palette.violet} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id={iceId} cx="8%" cy="88%" r="68%">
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

      {/* 版面骨架(2026-12-12 亮档重做):超大字水印 + 顶栏 + 四角裁切标记。
          这三层都不动飘带的中心位置,只给纸面建立坐标系,解决"只有一个 logo"的空。 */}
      {compact ? null : (
        <Text
          pointerEvents="none"
          style={[
            styles.ghost,
            { top: chromeTop + 34, color: palette.ghost, opacity: palette.ghostOpacity },
          ]}
        >
          IHUI
        </Text>
      )}
      <View pointerEvents="none" style={[styles.metaRow, { top: chromeTop + 22 }]}>
        <View style={styles.metaLead}>
          <View style={[styles.metaDot, { backgroundColor: palette.accent }]} />
          <Text style={[styles.meta, { color: palette.tagline }]}>IHUI INF</Text>
        </View>
        <Text style={[styles.meta, { color: palette.tagline }]}>EST. 2026</Text>
      </View>
      <View
        pointerEvents="none"
        style={[styles.corner, styles.cornerTL, { top: chromeTop + 10, borderColor: palette.rule }]}
      />
      <View
        pointerEvents="none"
        style={[styles.corner, styles.cornerTR, { top: chromeTop + 10, borderColor: palette.rule }]}
      />
      <View
        pointerEvents="none"
        style={[styles.corner, styles.cornerBL, { bottom: 22, borderColor: palette.rule }]}
      />
      <View
        pointerEvents="none"
        style={[styles.corner, styles.cornerBR, { bottom: 22, borderColor: palette.rule }]}
      />

      {/* 主视觉:飘带中心严格落在屏幕正中(与原生开屏图同一位置/同一宽度),
          原生图撤下时不做位移也不做淡入,只轻轻落定;字标在下方单独起浮。
          body 上的 translates 是 SafeAreaView 的 inset 补偿,见 topInset 注释。 */}
      <View
        pointerEvents="none"
        style={[styles.body, topInset > 0 ? { transform: [{ translateY: -topInset / 2 }] } : null]}
      >
        <View style={styles.stage}>
          <View style={[styles.orbitStage, { width: orbitSize, height: orbitSize }]}>
            {/* 外圈:慢速顺时针;内圈反向且更虚,两圈叠出"系统在运行"的纵深 */}
            <Animated.View
              style={[StyleSheet.absoluteFill, { transform: [{ rotate: spinForward }] }]}
            >
              <Svg width={orbitSize} height={orbitSize}>
                <Circle
                  cx={orbitSize / 2}
                  cy={orbitSize / 2}
                  r={orbitSize / 2 - 2}
                  stroke={palette.orbit}
                  strokeWidth={1}
                  strokeDasharray="2 7"
                  fill="none"
                />
                <Circle
                  cx={orbitSize * 0.82}
                  cy={orbitSize * 0.5}
                  r={2.6}
                  fill={palette.accent}
                  opacity={0.8}
                />
              </Svg>
            </Animated.View>
            <Animated.View
              style={[
                styles.orbitInner,
                {
                  width: orbitInner,
                  height: orbitInner,
                  top: (orbitSize - orbitInner) / 2,
                  left: (orbitSize - orbitInner) / 2,
                  transform: [{ rotate: spinBackward }],
                },
              ]}
            >
              <Svg width={orbitInner} height={orbitInner}>
                <Circle
                  cx={orbitInner / 2}
                  cy={orbitInner / 2}
                  r={orbitInner / 2 - 1}
                  stroke={palette.orbit}
                  strokeWidth={1}
                  strokeDasharray="1 10"
                  fill="none"
                  opacity={0.7}
                />
                <Circle
                  cx={orbitInner * 0.5}
                  cy={orbitInner * 0.1}
                  r={1.8}
                  fill={palette.accent}
                  opacity={0.55}
                />
              </Svg>
            </Animated.View>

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

              {/* 亮档墨台:用户定稿"亮色 logo 后面必须带黑色背景"。用 16dp 圆角的墨色方台,
                  四边留 34dp,飘带仍落在正中;细白描边 + 硬投影把台面从浅紫纸面上托起来。
                  暗档已自带黑底,markPlateOpacity=0 不渲染。 */}
              {palette.markPlateOpacity > 0 ? (
                <View
                  pointerEvents="none"
                  style={[
                    styles.markPlate,
                    {
                      width: plateSize,
                      height: plateSize,
                      top: (markSize - plateSize) / 2,
                      left: (markSize - plateSize) / 2,
                      borderRadius: rnRadius['2xl'],
                      backgroundColor: palette.markPlate,
                      borderColor: palette.markPlateBorder,
                      shadowColor: palette.markPlate,
                      opacity: palette.markPlateOpacity,
                    },
                  ]}
                >
                  {/* 墨台内部留一团极淡的品牌紫,避免纯黑方板在大屏上发死 */}
                  <Svg width="100%" height="100%">
                    <Defs>
                      <RadialGradient id={plateGlowId} cx="50%" cy="34%" r="72%">
                        <Stop offset="0" stopColor={palette.violet} stopOpacity={0.24} />
                        <Stop offset="0.62" stopColor={palette.violet} stopOpacity={0.08} />
                        <Stop offset="1" stopColor={palette.violet} stopOpacity={0} />
                      </RadialGradient>
                    </Defs>
                    <Rect width="100%" height="100%" fill={`url(#${plateGlowId})`} />
                  </Svg>
                </View>
              ) : null}

              <Animated.Image
                source={SPLASH_MARK}
                resizeMode="contain"
                style={{ width: markSize, height: markSize, transform: [{ scale: markScale }] }}
              />
            </View>
          </View>
        </View>

        <Animated.View
          style={[
            styles.copy,
            { marginTop: copyGap, opacity: copyOpacity, transform: [{ translateY: copyShift }] },
          ]}
        >
          <View style={styles.eyebrowRow}>
            <View style={[styles.eyebrowDot, { backgroundColor: palette.accent }]} />
            <Text style={[styles.eyebrow, { color: palette.tagline }]}>IHUI INTELLIGENCE</Text>
          </View>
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
          <Text style={[styles.features, { color: palette.caption }]}>
            对话 · 创作 · 智能体 · 办公
          </Text>
        </Animated.View>
      </View>

      <Animated.View
        style={[styles.footer, compact && styles.footerCompact, { opacity: footerOpacity }]}
      >
        <View style={[styles.progressRow, { width: TRACK_WIDTH }]}>
          {Array.from({ length: SEGMENT_COUNT }).map((_, index) => (
            <View key={index} style={[styles.segment, { backgroundColor: palette.track }]} />
          ))}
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
      {compact ? null : (
        <View pointerEvents="none" style={styles.bottomMeta}>
          <Text style={[styles.meta, { color: palette.caption }]}>IHUI AI</Text>
          <Text style={[styles.meta, { color: palette.caption }]}>CHANGCHUN · CN</Text>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  /* 画布底色由 palette 内联给出(亮档是原生开屏同色纸白,暗档是同色墨黑),
     不在 StyleSheet 里写死第二份 —— 见 ../theme/launch-palette 的 paletteFor。 */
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
  orbitStage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbitInner: {
    position: 'absolute',
  },
  ghost: {
    position: 'absolute',
    left: -20,
    fontSize: 132,
    fontWeight: '800',
    letterSpacing: 6,
  },
  metaRow: {
    position: 'absolute',
    left: 28,
    right: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaLead: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginRight: 8,
  },
  meta: {
    fontSize: 8.5,
    fontWeight: '600',
    letterSpacing: 2.2,
  },
  corner: {
    position: 'absolute',
    width: 12,
    height: 12,
  },
  cornerTL: {
    left: 18,
    borderTopWidth: 1,
    borderLeftWidth: 1,
  },
  cornerTR: {
    right: 18,
    borderTopWidth: 1,
    borderRightWidth: 1,
  },
  cornerBL: {
    left: 18,
    borderBottomWidth: 1,
    borderLeftWidth: 1,
  },
  cornerBR: {
    right: 18,
    borderBottomWidth: 1,
    borderRightWidth: 1,
  },
  markWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
  },
  markPlate: {
    position: 'absolute',
    borderWidth: 1,
    overflow: 'hidden',
    // Android 只有 elevation 会真画阴影;iOS 走下面三件套。台面是实底,不会被切方框。
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.24,
    shadowRadius: 28,
    elevation: 14,
  },
  copy: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  wordmark: {
    fontSize: 42,
    fontWeight: '700',
    letterSpacing: 4,
    // letterSpacing 会在末字后也留一份,视觉重心偏左;补同样宽度把字标推回正中
    paddingLeft: 4,
    textAlign: 'center',
  },
  wordmarkCompact: {
    fontSize: 28,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  eyebrowDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginRight: 8,
  },
  eyebrow: {
    fontSize: 8.5,
    fontWeight: '600',
    letterSpacing: 2.8,
    paddingLeft: 2.8,
  },
  rule: {
    width: 28,
    height: 1,
    marginTop: 14,
    marginBottom: 12,
  },
  tagline: {
    fontSize: 9.5,
    fontWeight: '500',
    letterSpacing: 3.4,
    paddingLeft: 3.4,
    textAlign: 'center',
  },
  features: {
    marginTop: 14,
    fontSize: 8.5,
    fontWeight: '400',
    letterSpacing: 1.8,
    paddingLeft: 1.8,
    textAlign: 'center',
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 86,
    alignItems: 'center',
  },
  footerCompact: {
    bottom: 18,
  },
  progressRow: {
    height: 2,
    flexDirection: 'row',
    columnGap: SEGMENT_GAP,
    overflow: 'hidden',
  },
  segment: {
    width: SEGMENT_WIDTH,
    height: 2,
    borderRadius: 1,
  },
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: BAR_WIDTH,
    height: 2,
    borderRadius: 1,
  },
  caption: {
    marginTop: 18,
    fontSize: 9,
    letterSpacing: 1.2,
  },
  bottomMeta: {
    position: 'absolute',
    left: 28,
    right: 28,
    bottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
