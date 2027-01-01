// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useId, useRef, type ReactNode } from 'react'
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'
import { ChevronRight, type LucideIcon } from 'lucide-react-native'
import {
  FONT_WEIGHTS,
  ICON_SIZES,
  rnControlHeight,
  rnCssLight,
  rnMotion,
  rnRadiusFor,
  rnSpacing,
  rnTokens,
  rnType,
  STROKE_WIDTH,
  withAlpha,
} from '@ihui/design-tokens'
import { Button, useReduceMotionEnabled } from '@ihui/ui-native'

export type MoneyCtaTone = 'obsidian' | 'gold'

export interface MoneyCtaButtonProps {
  /** obsidian = 黑金充值主操作;gold = 金色会员/权益主操作 */
  tone: MoneyCtaTone
  title: string
  icon: LucideIcon
  onPress?: () => void
  disabled?: boolean
  loading?: boolean
  /** md = 56dp 资金主操作(默认);sm = 44dp 紧凑同行/余额行小钮 */
  size?: 'md' | 'sm'
  /** 默认 true 铺满父容器;false 时按内容收缩(仅用于余额行右侧小钮) */
  fullWidth?: boolean
  accessibilityLabel?: string
  style?: StyleProp<ViewStyle>
  testID?: string
}

const GOLD = rnTokens.vip.gold
const GOLD_END = rnTokens.vip.goldEnd
const INK = rnTokens.gray['900']
const WHITE_98 = rnCssLight.white98
const RADIUS = rnRadiusFor.panel

const styles = StyleSheet.create({
  shell: {
    minWidth: rnSpacing.none,
    borderRadius: RADIUS,
    shadowOffset: { width: rnSpacing.none, height: rnSpacing['2xs'] * 1.5 },
    // 豁免类别：品牌黑金按钮立体效果光,不是层级投影
    shadowRadius: 8,
    shadowOpacity: 0.2,
    elevation: 3,
  },
  shellGold: {
    backgroundColor: GOLD,
    shadowColor: GOLD_END,
  },
  shellObsidian: {
    backgroundColor: INK,
    shadowColor: GOLD_END,
  },
  shellCompact: {
    shadowOffset: { width: rnSpacing.none, height: rnSpacing['2xs'] },
    // 豁免类别：品牌紧凑按钮效果光,不是层级投影
    shadowRadius: 6,
    shadowOpacity: 0.2,
    elevation: 2,
  },
  clip: {
    width: '100%',
    height: rnControlHeight.touch + rnSpacing.md,
    borderRadius: RADIUS,
    overflow: 'hidden',
  },
  clipCompact: {
    height: rnControlHeight.touch,
  },
  clipCompactAuto: {
    width: 'auto',
  },
  button: {
    width: '100%',
    height: '100%',
    // 基座自带 px-4(16dp):不清零的话内容区被两侧各挤掉 16dp,
    // 绝对定位的 Svg 背景(width:100%)也跟着只铺到 90% 宽 —— 真机右侧一道硬边。
    // 置 0 后 stripOverriddenButtonClasses 会把 px-4 摘掉,背景铺满整条按钮。
    paddingHorizontal: 0,
  },
  frame: {
    position: 'absolute',
    top: rnSpacing.none,
    right: rnSpacing.none,
    bottom: rnSpacing.none,
    left: rnSpacing.none,
    borderRadius: RADIUS,
    borderWidth: STROKE_WIDTH.base,
    borderColor: rnCssLight.white35, // stroke-exempt: 黑金品牌按钮装饰描边
  },
  frameGold: {},
  frameObsidian: {
    borderColor: withAlpha(GOLD, 0.68), // stroke-exempt: 黑金品牌按钮装饰描边
  },
  // 基座自带 items-center / justify-center,行内布局交给这层满宽 row 承担,
  // 不跟 className 抢 justifyContent(NativeWind 会把 className 排在 style 之后)。
  // 左右呼吸放在 row 上,不靠 Button 的 padding(基座 px-* 会被 className 规则吃掉)。
  row: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
    paddingHorizontal: rnSpacing.md,
  },
  rowCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rnSpacing['xs-loose'],
    paddingHorizontal: rnSpacing['sm-loose'],
  },
  rowCompactFill: {
    width: '100%',
  },
  backdrop: {
    position: 'absolute',
    top: rnSpacing.none,
    right: rnSpacing.none,
    bottom: rnSpacing.none,
    left: rnSpacing.none,
  },
  shine: {
    position: 'absolute',
    top: rnSpacing.none,
    right: rnSpacing.none,
    bottom: rnSpacing.none,
    left: rnSpacing.none,
  },
  iconTile: {
    width: rnControlHeight.compact + rnSpacing.xs,
    height: rnControlHeight.compact + rnSpacing.xs,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: rnRadiusFor.card,
    overflow: 'hidden',
  },
  iconTileCompact: {
    width: rnControlHeight.mini,
    height: rnControlHeight.mini,
  },
  iconTileGold: {
    backgroundColor: INK,
    borderWidth: STROKE_WIDTH.base,
    borderColor: withAlpha(GOLD, 0.36), // stroke-exempt: 黑金品牌按钮装饰描边
  },
  iconTileObsidian: {
    backgroundColor: GOLD,
    borderWidth: STROKE_WIDTH.base,
    borderColor: rnCssLight.white35, // stroke-exempt: 黑金品牌按钮装饰描边
  },
  title: {
    flex: 1,
    minWidth: rnSpacing.none,
    fontSize: rnType.titleLg.size,
    lineHeight: rnType.titleLg.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  titleCompact: {
    flexShrink: 1,
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  titleGold: {
    color: INK,
  },
  titleObsidian: {
    color: rnTokens.surface.light,
  },
  arrowTile: {
    width: rnControlHeight.compact - rnSpacing.xs,
    height: rnControlHeight.compact - rnSpacing.xs,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: rnRadiusFor.chip,
    borderWidth: STROKE_WIDTH.base,
    borderColor: rnCssLight.lineContainerStrong,
  },
  arrowTileGold: {
    backgroundColor: rnCssLight.black10,
    borderColor: rnCssLight.lineContainerStrong,
  },
  arrowTileObsidian: {
    backgroundColor: rnCssLight.white12,
    borderColor: withAlpha(GOLD, 0.44), // stroke-exempt: 黑金品牌按钮装饰描边
  },
})

/**
 * 资金/会员主操作按钮（2026-12-18 李总定调）：
 * 「涉及钱的按钮要第一眼就能看到、有设计感、让人想点开看看」。
 *
 * 统一走共享 Button 基座（按压/禁用/无障碍/占位不改），外观收口为黑金充值 +
 * 金色会员两档高辨识度样式，个人中心与钱包共用同一份，不再各页手拼。
 */
export function MoneyCtaButton({
  tone,
  title,
  icon: Icon,
  onPress,
  disabled,
  loading,
  size = 'md',
  fullWidth = true,
  accessibilityLabel,
  style,
  testID,
}: MoneyCtaButtonProps): ReactNode {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const bgId = `mcbBg${uid}`
  const glowId = `mcbGlow${uid}`
  const shineId = `mcbShine${uid}`
  const tileId = `mcbTile${uid}`
  const tileGlossId = `mcbTileGloss${uid}`
  const tileShadeId = `mcbTileShade${uid}`
  const glassId = `mcbGlass${uid}`
  const shadeId = `mcbShade${uid}`
  const gold = tone === 'gold'
  const compact = size === 'sm'
  // 矢量底板的绘制高度随档位走:56dp 主钮 / 44dp 紧凑钮,避免细高光与描边被拉伸。
  const artH = compact ? rnControlHeight.touch : rnControlHeight.touch + rnSpacing.md
  const reduceMotion = useReduceMotionEnabled()
  const breathe = useRef(new Animated.Value(0)).current
  const pressScale = useRef(new Animated.Value(1)).current

  const animatePress = (toValue: number) => {
    Animated.timing(pressScale, {
      toValue,
      duration: rnMotion.instant,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start()
  }

  // 斜向缎光做「呼吸」而不是整条平移:整条平移会在窄条上被裁成硬边方块,
  // 呼吸只改透明度,任何宽度下都是连续的柔光(减弱动态效果则停在静态)。
  useEffect(() => {
    if (reduceMotion) {
      breathe.setValue(0.4)
      return
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, {
          toValue: 1,
          duration: rnMotion.breathe * 2,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(breathe, {
          toValue: 0,
          duration: rnMotion.breathe * 2,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [breathe, reduceMotion])

  const sheenOpacity = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.34, 1] })

  return (
    <Animated.View
      style={[
        styles.shell,
        gold ? styles.shellGold : styles.shellObsidian,
        compact ? styles.shellCompact : null,
        { transform: [{ scale: pressScale }] },
        style,
      ]}
      testID={testID}
    >
      <View
        style={[
          styles.clip,
          compact ? styles.clipCompact : null,
          compact && !fullWidth ? styles.clipCompactAuto : null,
        ]}
      >
        <Button
          variant="ghost"
          size="auto"
          style={styles.button}
          onPress={onPress}
          onPressIn={() => animatePress(0.97)}
          onPressOut={() => animatePress(1)}
          disabled={disabled}
          loading={loading}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? title}
        >
          <Svg
            pointerEvents="none"
            style={styles.backdrop}
            width="100%"
            height="100%"
            viewBox={`0 0 320 ${artH}`}
            preserveAspectRatio="none"
          >
            <Defs>
              {gold ? (
                <>
                  <LinearGradient
                    id={bgId}
                    x1="0"
                    y1="0"
                    x2="320"
                    y2={artH}
                    gradientUnits="userSpaceOnUse"
                  >
                    <Stop offset="0" stopColor={GOLD} />
                    <Stop offset="0.5" stopColor={GOLD} />
                    <Stop offset="1" stopColor={GOLD_END} />
                  </LinearGradient>
                  <RadialGradient id={glowId} cx="40" cy="2" r="180" gradientUnits="userSpaceOnUse">
                    <Stop offset="0" stopColor={WHITE_98} stopOpacity={0.4} />
                    <Stop offset="0.55" stopColor={WHITE_98} stopOpacity={0.08} />
                    <Stop offset="1" stopColor={WHITE_98} stopOpacity={0} />
                  </RadialGradient>
                </>
              ) : (
                <>
                  <LinearGradient
                    id={bgId}
                    x1="0"
                    y1="0"
                    x2="320"
                    y2={artH}
                    gradientUnits="userSpaceOnUse"
                  >
                    <Stop offset="0" stopColor={rnTokens.gray['800']} />
                    <Stop offset="0.42" stopColor={INK} />
                    <Stop offset="1" stopColor={rnTokens.gray.black} />
                  </LinearGradient>
                  {/* 右下角一点收拢的暖金反光:用琥珀金(GOLD_END)压暗调和,不再和深灰混成橄榄绿 */}
                  <RadialGradient
                    id={glowId}
                    cx="318"
                    cy={artH}
                    r={compact ? 130 : 176}
                    gradientUnits="userSpaceOnUse"
                  >
                    <Stop offset="0" stopColor={GOLD_END} stopOpacity={0.3} />
                    <Stop offset="0.45" stopColor={GOLD_END} stopOpacity={0.09} />
                    <Stop offset="1" stopColor={GOLD_END} stopOpacity={0} />
                  </RadialGradient>
                  {/* 左上冷调玻璃高光:与暖金合成黑曜石的立体倒角 */}
                  <RadialGradient
                    id={glassId}
                    cx="34"
                    cy="0"
                    r={compact ? 120 : 180}
                    gradientUnits="userSpaceOnUse"
                  >
                    <Stop offset="0" stopColor={WHITE_98} stopOpacity={0.17} />
                    <Stop offset="0.6" stopColor={WHITE_98} stopOpacity={0.04} />
                    <Stop offset="1" stopColor={WHITE_98} stopOpacity={0} />
                  </RadialGradient>
                </>
              )}
              {/* 顶部不再叠第二道高光线:描边已由 frame 装饰层负责,里面再画一条会像双线 */}
              {/* 底部内收暗影:让按钮有厚度,不靠外发光堆体积 */}
              <LinearGradient
                id={shadeId}
                x1="0"
                y1="0"
                x2="0"
                y2={artH}
                gradientUnits="userSpaceOnUse"
              >
                <Stop offset="0" stopColor={rnTokens.gray.black} stopOpacity={0} />
                <Stop offset="0.58" stopColor={rnTokens.gray.black} stopOpacity={0} />
                <Stop offset="1" stopColor={rnTokens.gray.black} stopOpacity={gold ? 0.18 : 0.32} />
              </LinearGradient>
            </Defs>
            <Rect width="320" height={artH} fill={`url(#${bgId})`} />
            <Rect width="320" height={artH} fill={`url(#${glowId})`} />
            {gold ? null : <Rect width="320" height={artH} fill={`url(#${glassId})`} />}
            <Rect width="320" height={artH} fill={`url(#${shadeId})`} />
            {/* 外圈细描边由 frame 装饰层绘制(随 borderRadius 圆角一致) */}
          </Svg>
          <Animated.View pointerEvents="none" style={[styles.shine, { opacity: sheenOpacity }]}>
            <Svg width="100%" height="100%" viewBox={`0 0 320 ${artH}`} preserveAspectRatio="none">
              <Defs>
                <LinearGradient
                  id={shineId}
                  x1="60"
                  y1={artH}
                  x2="196"
                  y2="0"
                  gradientUnits="userSpaceOnUse"
                >
                  <Stop offset="0" stopColor={gold ? WHITE_98 : GOLD} stopOpacity={0} />
                  <Stop
                    offset="0.5"
                    stopColor={gold ? WHITE_98 : GOLD}
                    stopOpacity={gold ? 0.12 : 0.07}
                  />
                  <Stop offset="1" stopColor={gold ? WHITE_98 : GOLD} stopOpacity={0} />
                </LinearGradient>
              </Defs>
              <Rect width="320" height={artH} fill={`url(#${shineId})`} />
            </Svg>
          </Animated.View>
          <View
            style={[
              compact ? styles.rowCompact : styles.row,
              compact && fullWidth ? styles.rowCompactFill : null,
            ]}
          >
            <View
              style={[
                styles.iconTile,
                compact ? styles.iconTileCompact : null,
                gold ? styles.iconTileGold : styles.iconTileObsidian,
              ]}
            >
              <Svg
                pointerEvents="none"
                style={styles.backdrop}
                width="100%"
                height="100%"
                viewBox="0 0 40 40"
                preserveAspectRatio="none"
              >
                <Defs>
                  {gold ? (
                    <LinearGradient
                      id={tileId}
                      x1="0"
                      y1="0"
                      x2="40"
                      y2="40"
                      gradientUnits="userSpaceOnUse"
                    >
                      <Stop offset="0" stopColor={INK} />
                      <Stop offset="1" stopColor={rnTokens.gray['800']} />
                    </LinearGradient>
                  ) : (
                    <>
                      <LinearGradient
                        id={tileId}
                        x1="0"
                        y1="0"
                        x2="40"
                        y2="40"
                        gradientUnits="userSpaceOnUse"
                      >
                        <Stop offset="0" stopColor={GOLD} />
                        <Stop offset="0.58" stopColor={GOLD} />
                        <Stop offset="1" stopColor={GOLD_END} />
                      </LinearGradient>
                      {/* 金属倒角:左上集中一点高光 + 底部内收一圈暗金,不再平铺一层白雾 */}
                      <RadialGradient
                        id={tileGlossId}
                        cx="9"
                        cy="4"
                        r="30"
                        gradientUnits="userSpaceOnUse"
                      >
                        <Stop offset="0" stopColor={WHITE_98} stopOpacity={0.62} />
                        <Stop offset="0.52" stopColor={WHITE_98} stopOpacity={0.12} />
                        <Stop offset="1" stopColor={WHITE_98} stopOpacity={0} />
                      </RadialGradient>
                      <LinearGradient
                        id={tileShadeId}
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="40"
                        gradientUnits="userSpaceOnUse"
                      >
                        <Stop offset="0.55" stopColor={INK} stopOpacity={0} />
                        <Stop offset="1" stopColor={INK} stopOpacity={0.22} />
                      </LinearGradient>
                    </>
                  )}
                </Defs>
                <Rect width="40" height="40" fill={`url(#${tileId})`} />
                {gold ? null : (
                  <>
                    <Rect width="40" height="40" fill={`url(#${tileGlossId})`} />
                    <Rect width="40" height="40" fill={`url(#${tileShadeId})`} />
                  </>
                )}
              </Svg>
              <Icon size={ICON_SIZES.md} color={gold ? GOLD : INK} strokeWidth={2.2} />
            </View>
            <Text
              style={[
                compact ? styles.titleCompact : styles.title,
                gold ? styles.titleGold : styles.titleObsidian,
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              {title}
            </Text>
            {compact ? (
              <ChevronRight size={ICON_SIZES.md} color={gold ? INK : GOLD} strokeWidth={2.6} />
            ) : (
              <View
                style={[styles.arrowTile, gold ? styles.arrowTileGold : styles.arrowTileObsidian]}
              >
                <ChevronRight size={ICON_SIZES.md} color={gold ? INK : GOLD} strokeWidth={2.6} />
              </View>
            )}
          </View>
          <View
            pointerEvents="none"
            style={[styles.frame, gold ? styles.frameGold : styles.frameObsidian]}
          />
        </Button>
      </View>
    </Animated.View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
