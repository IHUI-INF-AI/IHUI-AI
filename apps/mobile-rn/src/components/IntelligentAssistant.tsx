import { useI18n } from '../i18n'
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// i18n-content-exempt-file: RN端组件UI文案,按AGENTS §19 RN端不强制t(),硬编码中文为历史常态(2026-11-15全量豁免清零) until 2027-05-31
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * IntelligentAssistant 智汇值卡片 (mobile-rn 端)
 *
 * 2026-12-24 李总重新设计:旧版「白底黑字 + 右侧黑金充值钮」文字气质与按钮割裂,且小方缺席。
 * 新版把整张卡收成一张「暖金 Ivory 助手卡」:
 * - 右上角常驻官方小方形象(与 Web `apps/web/src/components/brand/Xiaofang.tsx` 同一份外挂资产),
 *   带暖金柔光晕,轻微探出卡片上沿;
 * - 左上金色胶囊眉标「小方 · AI 助手」+ 大标题「Hi，我是小方」+ 两行副标题;
 * - 下半部分是一整块香槟金余额面板:金色标签「剩余智汇值」+ 大号余额数字,
 *   右侧嵌入共享黑金 `MoneyCtaButton`(同一圆角/描边语言),文字、面板、按钮共用金黑两色;
 * - 卡片本身加一圈细金描边与暖金柔影,不再是纯白素卡。
 *
 * 复用既有资产:小方图沿用 Web 端已上线外挂资产 xiaofang-wave-still.webp(CDN 招手首帧),不新造形象;
 * 充值按钮仍是共享 `MoneyCtaButton` 单一实现;几何档仍走 `intelligent-assistant-spec` 共享表。
 * 类型零 any;圆角守门;无分割线;复用 design-tokens。
 */
import { useEffect, useId, useRef, useState } from 'react'
import { Animated, Easing, StyleSheet, Text, View } from 'react-native'
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'
import { badgeBox, badgeTextStyle, cardSurface, AppImage } from '@ihui/ui-native'
import { MoneyCtaButton, MoneyNumberText } from '@ihui/rn-app'
import { Coins, Sparkles } from 'lucide-react-native'
import { tokens } from '../theme/active-tokens'
import { useLaunchRevealed } from '../context/LaunchRevealContext'

import {
  ICON_SIZES,
  rnRadiusFor,
  rnSpacing,
  rnType,
  STROKE_WIDTH,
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

/** 官方招手小方静态首帧(与 Web brand/Xiaofang.tsx wave 同一资源路径与版本号);动效由原生驱动摇摆。 */
const XIAOFANG_WAVE_URL =
  'https://www.aizhs.top/images/xiaofang-assets/xiaofang-wave-still.webp?v=20261220a'
/** 招手图多次重试仍失败时的官方小方兜底,避免卡片右上角只剩灰块。 */
const XIAOFANG_FALLBACK_URL =
  'https://www.aizhs.top/images/xiaofang-assets/xiaofang.webp?v=20261220a'
/** 首帧偶发弱网失败时最多重挂三次,随后才切旧版官方小方兜底。 */
const MASCOT_MAX_RETRIES = 2

export interface IntelligentAssistantProps {
  /** 剩余智汇值(对齐原 tokenQuantity) */
  tokenQuantity?: number
  /** 是否已登录;false 时只显示登录引导文案并隐藏充值(与小程序端同名 prop 同义,默认 true) */
  isLoggedIn?: boolean
  /** 充值按钮点击(对齐原 topupClick → /pagesA/top-up/index) */
  onRecharge?: () => void
  /** 小方形象地址(可选;缺省使用官方招手小方) */
  robotImage?: string
}

function formatTokenValue(
  value: number | undefined,
  t: (k: string, v?: Record<string, string | number>) => string,
): string {
  // 2026-12-16 真机实拍:接口未回/失败时整卡显示「剩余智汇值 0」,用户会误以为余额被清零。
  // 未加载 ≠ 余额为零,必须用占位符区分 —— 真 0 仍显示 0(那是有意义的余额)。
  if (value === undefined) return '—'
  if (!value || value <= 0) return '0'
  if (value >= 10000) return t('ranking.wanSuffix', { v: (value / 10000).toFixed(1) })
  return String(value)
}

/** 入场/换挡滚动时的中间值格式:目标为「万」档时按一位小数滚动,避免 0→5000→1.5万 的跳变。 */
function formatTokenCount(
  value: number,
  target: number,
  t: (k: string, v?: Record<string, string | number>) => string,
): string {
  if (target >= 10000) {
    return t('ranking.wanSuffix', { v: (Math.max(0, value) / 10000).toFixed(1) })
  }
  return String(Math.max(0, Math.round(value)))
}

export default function IntelligentAssistant({
  tokenQuantity,
  isLoggedIn = true,
  onRecharge,
  robotImage,
}: IntelligentAssistantProps) {
  const { t } = useI18n()
  const launchRevealed = useLaunchRevealed()
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const washId = `iaWash${uid}`
  const haloId = `iaHalo${uid}`
  const bob = useRef(new Animated.Value(0)).current
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [mascotTry, setMascotTry] = useState(0)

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
        <View style={styles.decorClip} pointerEvents="none">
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
                <Stop offset="0" stopColor={tokens.vip.gold} stopOpacity={0} />
                <Stop offset="0.55" stopColor={tokens.vip.gold} stopOpacity={0.04} />
                <Stop offset="1" stopColor={tokens.vip.goldEnd} stopOpacity={0.12} />
              </LinearGradient>
              <RadialGradient id={haloId} cx="262" cy="54" r="128" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor={tokens.vip.gold} stopOpacity={0.24} />
                <Stop offset="0.52" stopColor={tokens.vip.gold} stopOpacity={0.07} />
                <Stop offset="1" stopColor={tokens.vip.gold} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect width="320" height="180" fill={`url(#${washId})`} />
            <Rect width="320" height="180" fill={`url(#${haloId})`} />
          </Svg>
        </View>

        {/* 招手小方:官方蓝色水晶小方招手形象,原生驱动上下浮动 + 左右轻摆 */}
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
              <Sparkles size={ICON_SIZES.xs} color={tokens.vip.goldText} />
              <Text style={styles.badgeText}>{'小方 · AI 助手'}</Text>
            </View>
            <Text style={styles.greeting}>{'Hi，我是小方'}</Text>
            <Text style={styles.slogan}>{'找 AI · 学 AI · 用 AI'}</Text>
            <Text style={styles.slogan}>{'都在智汇社区'}</Text>
          </View>
        </View>

        {/* 香槟金余额面板:金色标签 + 大号余额数字 + 共享黑金充值钮,三者同一套金黑语言 */}
        <View style={styles.balancePanel}>
          <View style={styles.balanceCopy}>
            {isLoggedIn ? (
              <>
                <View style={styles.balanceLabelRow}>
                  <Coins size={ICON_SIZES.xs} color={tokens.vip.goldText} />
                  <Text style={styles.balanceLabel}>{t('ia.remainingPoints')}</Text>
                </View>
                <MoneyNumberText
                  value={tokenQuantity}
                  format={(v) => formatTokenValue(v, t)}
                  formatCount={(v, target) => formatTokenCount(v, target, t)}
                  textStyle={styles.balanceCount}
                  lineHeight={rnType.displayXl.lineHeight}
                  baseColor={tokens.text.primary}
                  tone="money"
                  revealed={launchRevealed}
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

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    marginTop: IA_MARGIN_PX,
    marginBottom: IA_MARGIN_PX,
    borderRadius: rnRadiusFor.panel,
    backgroundColor: tokens.surface.card,
    shadowColor: tokens.vip.goldEnd,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    shadowOpacity: 0.16,
    elevation: 3,
  },
  welcomeCard: {
    ...cardSurface(tokens),
    borderRadius: rnRadiusFor.panel,
    padding: IA_PADDING_PX,
    borderWidth: STROKE_WIDTH.base,
    borderColor: withAlpha(tokens.vip.goldEnd, 0.36),
    overflow: 'visible',
  },
  decorClip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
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
    backgroundColor: withAlpha(tokens.vip.gold, 0.16),
    borderWidth: STROKE_WIDTH.base,
    borderColor: withAlpha(tokens.vip.goldEnd, 0.42),
  },
  badgeText: {
    ...badgeTextStyle,
    color: tokens.vip.goldText,
  },
  greeting: {
    marginTop: rnSpacing['xs-loose'],
    fontSize: IA_GREETING_FONT_PX,
    lineHeight: rnType.headingSm.lineHeight,
    fontWeight: IA_HEADING_FONT_WEIGHT,
    color: tokens.text.primary,
  },
  slogan: {
    marginTop: IA_TEXT_GAP_PX,
    fontSize: IA_SUBTITLE_FONT_PX,
    lineHeight: rnType.label.lineHeight,
    fontWeight: '600',
    color: tokens.text.secondary,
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
    backgroundColor: withAlpha(tokens.vip.gold, 0.1),
    borderWidth: STROKE_WIDTH.base,
    borderColor: withAlpha(tokens.vip.goldEnd, 0.32),
  },
  balanceCopy: {
    flex: 1,
    minWidth: 0,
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
    color: tokens.vip.goldText,
  },
  balanceCount: {
    fontSize: rnType.displayXl.size,
    lineHeight: rnType.displayXl.lineHeight,
    fontWeight: IA_HEADING_FONT_WEIGHT,
    color: tokens.text.primary,
    fontVariant: ['tabular-nums'],
  },
  loginHint: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: IA_HEADING_FONT_WEIGHT,
    color: tokens.text.primary,
  },
  rechargeAction: {
    flexShrink: 0,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
