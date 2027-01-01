// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * IntelligentAssistant 智汇值卡片 —— RN / 微信小程序共用的唯一实现。
 *
 * 2026-12-28 跨端统一:此前 RN 已是暖金 Ivory 助手卡(品牌小方 + 余额面板 + 共享
 * MoneyCtaButton),小程序仍是旧暖灰文字卡。现在两端都只委托本组件,不再各写一份:
 * - 右上角常驻品牌小方形象(与 Web brand/Xiaofang 同一份外挂资产),原生驱动摇摆;
 * - 左上金色胶囊眉标「小方 · AI 助手」+ 大标题「Hi，我是小方」+ 两行副标题;
 * - 下半部分香槟金余额面板 + 共享 MoneyNumberText 余额数字 + 共享 MoneyCtaButton 充值钮;
 * - 几何档走 `intelligent-assistant-spec`,颜色走动态主题 tokens,按钮/数字动画复用单一实现。
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Animated, Easing, StyleSheet, Text, View } from 'react-native'
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'
import { badgeBox, badgeTextStyle, cardSurface, AppImage } from '@ihui/ui-native'
import { Coins, Sparkles } from 'lucide-react-native'
import { useAppColorScheme } from '../theme/color-scheme'
import { getTokens } from '../theme/tokens'
import { MoneyCtaButton } from './MoneyCtaButton'
import { MoneyNumberText } from './MoneyNumberText'

import {
  FONT_WEIGHTS,
  ICON_SIZES,
  rnRadiusFor,
  rnSpacing,
  rnType,
  STROKE_WIDTH,
  solidTintHex,
  withAlpha,
} from '@ihui/design-tokens'
import {
  IA_GREETING_FONT_PX,
  IA_GREETING_TOP_PX,
  IA_HEADING_FONT_WEIGHT,
  IA_MARGIN_PX,
  IA_PADDING_PX,
  IA_ROBOT_DECOR_H_PX,
  IA_ROBOT_DECOR_RIGHT_PX,
  IA_ROBOT_DECOR_TOP_PX,
  IA_ROBOT_DECOR_W_PX,
  IA_SUBTITLE_FONT_PX,
  IA_TEXT_GAP_PX,
  IA_TEXT_INDENT_PX,
  IA_TOKEN_FONT_PX,
  IA_TOKEN_ROW_GAP_PX,
} from '@ihui/shared/ui/intelligent-assistant-spec'

export type IntelligentAssistantTranslate = (
  key: string,
  params?: Record<string, string | number>,
) => string

/** 品牌招手小方静态首帧(与 Web brand/Xiaofang.tsx wave 同一资源路径与版本号);动效由原生驱动摇摆。 */
const XIAOFANG_WAVE_URL =
  'https://www.aizhs.top/images/xiaofang-assets/xiaofang-wave-still.webp?v=20261220a'
/** 招手图多次重试仍失败时的品牌小方兜底,避免卡片右上角只剩灰块。 */
const XIAOFANG_FALLBACK_URL =
  'https://www.aizhs.top/images/xiaofang-assets/xiaofang.webp?v=20261220a'
/** 首帧偶发弱网失败时最多重挂三次,随后才切旧版品牌小方兜底。 */
const MASCOT_MAX_RETRIES = 2

export interface IntelligentAssistantCardProps {
  /** 剩余智汇值(两端统一命名) */
  tokenQuantity?: number
  /** 是否已登录;false 时只显示登录引导文案并隐藏充值 */
  isLoggedIn?: boolean
  /** 充值按钮点击 */
  onRecharge?: () => void
  /** 小方形象地址(可选;缺省使用品牌招手小方) */
  robotImage?: string
  /** 启动屏是否已退场(小程序无启动屏时恒为 true) */
  revealed?: boolean
  /** 端内 i18n 取词函数(两端共用同一批 ia / ranking 键) */
  t: IntelligentAssistantTranslate
}

function formatTokenValue(value: number | undefined, t: IntelligentAssistantTranslate): string {
  // 2026-12-16 真机实拍:接口未回/失败时整卡显示「剩余智汇值 0」,用户会误以为余额被清零。
  // 未加载 ≠ 余额为零,必须用占位符区分 —— 真 0 仍显示 0(那是有意义的余额)。
  if (value === undefined) return '—'
  if (!value || value <= 0) return '0'
  if (value >= 10000) return t('ranking.wanSuffix', { v: (value / 10000).toFixed(1) })
  return String(value)
}

/** 入场/换挡滚动时的中间值格式:目标为「万」档时按一位小数滚动,避免 0→5000→1.5万 的跳变。 */
function formatTokenCount(value: number, target: number, t: IntelligentAssistantTranslate): string {
  if (target >= 10000) {
    return t('ranking.wanSuffix', { v: (Math.max(0, value) / 10000).toFixed(1) })
  }
  return String(Math.max(0, Math.round(value)))
}

export function IntelligentAssistantCard({
  tokenQuantity,
  isLoggedIn = true,
  onRecharge,
  robotImage,
  revealed = true,
  t,
}: IntelligentAssistantCardProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const washId = `iaWash${uid}`
  const haloId = `iaHalo${uid}`
  const bob = useRef(new Animated.Value(0)).current
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [mascotTry, setMascotTry] = useState(0)
  const scheme = useAppColorScheme()
  const tk = useMemo(() => getTokens(scheme), [scheme])
  const styles = useMemo(() => makeStyles(tk), [tk])

  // 小方上下浮动 + 左右轻摆:原生驱动不压 JS 线程,循环带一点弹跳的呼吸式节奏。
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, {
          toValue: 1,
          duration: 480,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(bob, {
          toValue: -1,
          duration: 720,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(bob, {
          toValue: 0,
          duration: 480,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [bob])

  useEffect(
    () => () => {
      if (retryTimer.current) clearTimeout(retryTimer.current)
    },
    [],
  )

  const mascotTranslateY = bob.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: [3, 0, -6],
  })
  const mascotRotate = bob.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-3.4deg', '0deg', '3.6deg'],
  })
  const mascotScale = bob.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: [0.98, 1, 1.045],
  })
  const mascotUri =
    robotImage ?? (mascotTry > MASCOT_MAX_RETRIES ? XIAOFANG_FALLBACK_URL : XIAOFANG_WAVE_URL)

  return (
    <View style={styles.container}>
      <View style={styles.welcomeCard}>
        {/* 暖金底纹 + 小方身后的柔光晕(裁在卡片圆角内,不溢出) */}
        <View style={[StyleSheet.absoluteFill, styles.decorClip]} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox="0 0 320 180" preserveAspectRatio="none">
            <Defs>
              <LinearGradient
                id={washId}
                x1="0"
                y1="0"
                x2="320"
                y2="180"
                gradientUnits="userSpaceOnUse"
              >
                <Stop offset="0" stopColor={tk.vip.gold} stopOpacity={0} />
                <Stop offset="0.55" stopColor={tk.vip.gold} stopOpacity={0.04} />
                <Stop offset="1" stopColor={tk.vip.goldEnd} stopOpacity={0.12} />
              </LinearGradient>
              <RadialGradient id={haloId} cx="262" cy="54" r="128" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor={tk.vip.gold} stopOpacity={0.24} />
                <Stop offset="0.52" stopColor={tk.vip.gold} stopOpacity={0.07} />
                <Stop offset="1" stopColor={tk.vip.gold} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect width="320" height="180" fill={`url(#${washId})`} />
            <Rect width="320" height="180" fill={`url(#${haloId})`} />
          </Svg>
        </View>

        {/* 招手小方:品牌蓝色水晶小方招手形象,原生驱动上下浮动 + 左右轻摆 */}
        <View style={styles.mascotWrap}>
          <Animated.View
            style={[
              styles.mascot,
              {
                transform: [
                  { translateY: mascotTranslateY },
                  { rotate: mascotRotate },
                  { scale: mascotScale },
                ],
              },
            ]}
          >
            <AppImage
              key={mascotTry}
              source={{ uri: mascotUri }}
              style={styles.mascotImage}
              resizeMode="contain"
              onError={() => {
                if (mascotTry > MASCOT_MAX_RETRIES) return
                if (retryTimer.current) clearTimeout(retryTimer.current)
                retryTimer.current = setTimeout(
                  () => setMascotTry((attempt) => attempt + 1),
                  550 * (mascotTry + 1),
                )
              }}
            />
          </Animated.View>
        </View>

        <View style={styles.heroRow}>
          <View style={styles.heroCopy}>
            <View style={styles.badge}>
              <Sparkles size={ICON_SIZES.xs} color={tk.vip.goldText} />
              <Text style={styles.badgeText}>{t('ia.badge')}</Text>
            </View>
            <Text style={styles.greeting}>{t('ia.greeting')}</Text>
            <Text style={styles.slogan}>{t('ia.slogan1')}</Text>
            <Text style={styles.slogan}>{t('ia.slogan2')}</Text>
          </View>
        </View>

        {/* 香槟金余额面板:金色标签 + 大号余额数字 + 共享黑金充值钮,三者同一套金黑语言 */}
        <View style={styles.balancePanel}>
          <View style={styles.balanceCopy}>
            {isLoggedIn ? (
              <>
                <View style={styles.balanceLabelRow}>
                  <Coins size={ICON_SIZES.xs} color={tk.vip.goldText} />
                  <Text style={styles.balanceLabel}>{t('ia.remainingPoints')}</Text>
                </View>
                <MoneyNumberText
                  value={tokenQuantity}
                  format={(v) => formatTokenValue(v, t)}
                  formatCount={(v, target) => formatTokenCount(v, target, t)}
                  textStyle={styles.balanceCount}
                  lineHeight={rnType.displayXl.lineHeight}
                  baseColor={tk.text.primary}
                  tone="money"
                  revealed={revealed}
                />
              </>
            ) : (
              <Text style={styles.loginHint}>{t('ia.loginRequired')}</Text>
            )}
          </View>
          {isLoggedIn && onRecharge ? (
            <MoneyCtaButton
              tone="obsidian"
              size="sm"
              fullWidth={false}
              title={t('ia.recharge')}
              icon={Coins}
              onPress={onRecharge}
              accessibilityLabel={t('ia.recharge')}
              style={styles.rechargeAction}
            />
          ) : null}
        </View>
      </View>
    </View>
  )
}

function makeStyles(tk: ReturnType<typeof getTokens>) {
  const cardBase = tk.surface.card
  return StyleSheet.create({
    container: {
      position: 'relative',
      marginTop: IA_MARGIN_PX,
      marginBottom: IA_MARGIN_PX,
    },
    // card-border-exempt: 暖金助手卡品牌金描边用于身份识别，非静息卡片默认描边
    welcomeCard: {
      ...cardSurface(tk),
      borderRadius: rnRadiusFor.panel,
      padding: IA_PADDING_PX,
      borderWidth: STROKE_WIDTH.base,
      borderColor: withAlpha(tk.vip.goldEnd, 0.36), // stroke-exempt: 暖金助手卡品牌装饰描边
      overflow: 'visible',
    },
    decorClip: {
      borderRadius: rnRadiusFor.panel,
      overflow: 'hidden',
    },
    mascotWrap: {
      position: 'absolute',
      top: IA_ROBOT_DECOR_TOP_PX,
      right: IA_ROBOT_DECOR_RIGHT_PX,
      width: IA_ROBOT_DECOR_W_PX + rnSpacing.md * 2,
      height: IA_ROBOT_DECOR_H_PX,
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 2,
    },
    mascot: {
      width: '100%',
      height: '100%',
      alignItems: 'center',
      justifyContent: 'center',
    },
    mascotImage: {
      width: '100%',
      height: '100%',
    },
    heroRow: {
      flexDirection: 'row',
      minHeight: IA_ROBOT_DECOR_H_PX - rnSpacing.sm,
    },
    heroCopy: {
      flex: 1,
      justifyContent: 'center',
      paddingLeft: IA_TEXT_INDENT_PX,
      paddingRight: IA_ROBOT_DECOR_W_PX,
      paddingTop: IA_GREETING_TOP_PX,
    },
    badge: {
      ...badgeBox,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      backgroundColor: solidTintHex(tk.vip.gold, 0.16, cardBase),
      borderWidth: STROKE_WIDTH.base,
      borderColor: withAlpha(tk.vip.goldEnd, 0.42), // stroke-exempt: 暖金助手卡品牌装饰描边
    },
    badgeText: {
      ...badgeTextStyle,
      color: tk.vip.goldText,
    },
    greeting: {
      marginTop: rnSpacing['xs-loose'],
      fontSize: IA_GREETING_FONT_PX,
      lineHeight: rnType.headingSm.lineHeight,
      fontWeight: IA_HEADING_FONT_WEIGHT,
      color: tk.text.primary,
    },
    slogan: {
      marginTop: IA_TEXT_GAP_PX,
      fontSize: IA_SUBTITLE_FONT_PX,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    balancePanel: {
      marginTop: IA_TOKEN_ROW_GAP_PX,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
      paddingLeft: IA_TEXT_INDENT_PX,
      paddingRight: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadiusFor.panel,
      backgroundColor: solidTintHex(tk.vip.gold, 0.1, cardBase),
      borderWidth: STROKE_WIDTH.base,
      borderColor: withAlpha(tk.vip.goldEnd, 0.32), // stroke-exempt: 暖金助手卡品牌装饰描边
    },
    balanceCopy: {
      flex: 1,
      minWidth: rnSpacing.none,
    },
    balanceLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    balanceLabel: {
      fontSize: IA_TOKEN_FONT_PX,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: IA_HEADING_FONT_WEIGHT,
      color: tk.vip.goldText,
    },
    balanceCount: {
      fontSize: rnType.displayXl.size,
      lineHeight: rnType.displayXl.lineHeight,
      fontWeight: IA_HEADING_FONT_WEIGHT,
      color: tk.text.primary,
      fontVariant: ['tabular-nums'],
    },
    loginHint: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: IA_HEADING_FONT_WEIGHT,
      color: tk.text.primary,
    },
    rechargeAction: {
      flexShrink: 0,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
