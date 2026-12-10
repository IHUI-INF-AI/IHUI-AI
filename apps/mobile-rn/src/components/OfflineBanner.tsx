// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect, useRef } from 'react'
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { WifiOff, Wifi, HelpCircle, type LucideIcon } from 'lucide-react-native'
import {
  FLOAT_BOX_FONT_SIZE_PX,
  FLOAT_BOX_ICON_SIZE_PX,
  FLOAT_BOX_TEXT_LINE_HEIGHT_PX,
  FLOAT_BOX_TOAST_PADDING_X_PX,
  FLOAT_BOX_TOAST_PADDING_Y_PX,
  FLOAT_BOX_TOAST_ROW_GAP_PX,
} from '@ihui/shared/ui/float-box-spec'
import type { ConnectivityBannerKind, ConnectivityReason } from '@ihui/shared/utils/connectivity'
import { rnRadius } from '@ihui/design-tokens'
import { scaleText } from '@ihui/rn-app'
import { useI18n } from '../i18n'
import { tokens as tk } from '../theme/active-tokens'
import { GLASS_BAR_SURFACE, GLASS_FLOAT_SHADOW } from '../theme/glass-bar-surface'
import { GlassBarLighting } from './GlassBarLighting'
import { useAppFrameWidth } from './Carousel'
import {
  FADE_IN_DURATION_MS,
  FLOAT_BOX_MAX_WIDTH_RATIO,
  FLOAT_BOX_Z_INDEX,
  SLIDE_DISTANCE_PX,
} from './FloatBox'

/**
 * 顶部网络提示(台账 G-1113920 改为分档、fail-visible)。
 *
 * 形态(2026-12-06 用户定):不再作为页面流内的一行 —— 旧形态一出现就把下面的导航容器整体
 * 下推、页面跟着跳位。现改为与 FloatBox 同族的**顶部覆盖层**:absolute 定位 + 从顶部滑下淡入,
 * 不占布局高度;几何/层级/进场时序全部取 FloatBox 同一份常量,端内不留第二套数字。
 * 它是常驻状态提示(不是自动消失的 toast):档位非 none 就一直在场,恢复 none 即移除。
 *
 * 材质(2026-12-06 用户二次定档):**与顶部标签栏同一套液态玻璃** —— 直接 spread
 * `theme/glass-bar-surface` 的 `GLASS_BAR_SURFACE`(顶栏 NavChrome 与底栏 TabBar 共用同一枚面),
 * 端内不再出现第二份玻璃字面量。三档差异改落在**图标语义色**(断网红 / 慢网琥珀 / 未判定中性),
 * 文字统一主文字色:半透明玻璃底上原来的「语义实底 + 白字」不可读。
 *
 * 旧形态是「`isOnline` 为 false 就亮红写网络已断开」—— 把"我们的服务器没答"和"这台设备没网"
 * 渲染成同一句话。现在横幅只按共享层给出的档位说话,四种结论四种可见形态:
 * - `offline`     红色图标 + 「网络已断开」——**只有**判据确认无网才走到这里。
 * - `slow`        琥珀图标 + 「网络较慢」——收到了应答但耗时超阈,慢网 ≠ 断网。
 * - `unconfirmed` 中性图标 + 「暂时无法确认网络状态」——未判定就是未判定,不得冒红称已确认离线
 *                  (典型:目标不可达但设备侧证据/旁证显示有网,或探测机制本身跑不动)。
 * - `none`        不渲染(在线,或冷启动/抖动等下一轮复探,不打扰用户)。
 *
 * 文案一律走 i18n 五语言(AGENTS §30:新增状态词汇必须同批补齐,否则端上一半语言显示键名)。
 */
export interface OfflineBannerProps {
  /** 横幅档位;缺省视为 `none`(不渲染)。 */
  banner?: ConnectivityBannerKind
  /** 结论来历,用于在 `unconfirmed` 档区分"服务器没答"与"探测跑不动"。 */
  reason?: ConnectivityReason
}

export function OfflineBanner({ banner = 'none', reason }: OfflineBannerProps) {
  const { t } = useI18n()
  const screenWidth = useAppFrameWidth()
  const opacity = useRef(new Animated.Value(0)).current
  const translateY = useRef(new Animated.Value(-SLIDE_DISTANCE_PX)).current
  const shown = banner !== 'none'

  // 网络档位是**常驻状态**提示(不是自动消失的 toast):非 none 就一直在场,恢复 none 即退场。
  // 这里只复用 FloatBox 的进场时序(顶部滑下 + 淡入)与覆盖层几何,不复用它的自动计时。
  useEffect(() => {
    if (!shown) {
      opacity.stopAnimation()
      translateY.stopAnimation()
      opacity.setValue(0)
      translateY.setValue(-SLIDE_DISTANCE_PX)
      return
    }
    opacity.setValue(0)
    translateY.setValue(-SLIDE_DISTANCE_PX)
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: FADE_IN_DURATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: FADE_IN_DURATION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start()
    return () => {
      opacity.stopAnimation()
      translateY.stopAnimation()
    }
  }, [shown, opacity, translateY])

  if (!shown) return null

  const anim: BannerAnim = {
    maxWidth: Math.round(screenWidth * FLOAT_BOX_MAX_WIDTH_RATIO),
    opacity,
    translateY,
  }

  if (banner === 'slow') {
    return renderBanner(Wifi, tk.warning.amberText, t('network.slow'), anim)
  }

  if (banner === 'unconfirmed') {
    // 说清是哪一格没判到:是服务器侧没答(probe-target-unreachable),还是探测本身跑不动。
    // 两条键必须各有**字面**发射点:先把键名存进变量再 t(key) 会让取词审计看不见这一格,
    // 端上的表现是"键在语言包里、屏幕上永远取不到"(守门 121 的 i18n 维判的就是这个)。
    const label =
      reason === 'probe-unavailable'
        ? t('network.probeUnavailable')
        : t('network.serverUnreachable')
    return renderBanner(HelpCircle, tk.text.secondary, label, anim)
  }

  return renderBanner(WifiOff, tk.danger.DEFAULT, t('network.offline'), anim)
}

interface BannerAnim {
  maxWidth: number
  opacity: Animated.Value
  translateY: Animated.Value
}

/** 三档共用同一枚玻璃面(与顶部标签栏同款):语义色图标 + 主文字色。 */
function renderBanner(Icon: LucideIcon, tone: string, label: string, anim: BannerAnim) {
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.container,
        GLASS_BAR_SURFACE,
        GLASS_FLOAT_SHADOW,
        {
          maxWidth: anim.maxWidth,
          opacity: anim.opacity,
          transform: [{ translateY: anim.translateY }],
        },
      ]}
      accessibilityRole="alert"
    >
      {/** 玻璃受光层:与 FloatBox / 顶栏 / 底栏同一枚材质;收进裁剪子层,外框不挂 overflow */}
      <View style={styles.clip}>
        <GlassBarLighting radius={rnRadius.lg} />
      </View>
      <Icon size={FLOAT_BOX_ICON_SIZE_PX} color={tone} />
      <Text
        style={[styles.message, scaleText(styles.message), { color: tk.text.primary }]}
        numberOfLines={3}
        allowFontScaling={false}
      >
        {label}
      </Text>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  // 覆盖层:absolute 不参与父级布局,横幅出现/消失都不再挤压下面的导航容器
  container: {
    position: 'absolute',
    // 104dp:顶栏壳高 56 + 状态栏下留白 ≈ 88，再加 16 不会压住页头。
    // 这里直接写字面值而不是只信共享常量：真机实测旧 bundle 仍按 80dp 起跳，
    // 提示条整条压在顶栏下沿(y=160~242，顶栏 68~180)，必须落到页头之下。
    top: 104,
    alignSelf: 'center',
    zIndex: FLOAT_BOX_Z_INDEX,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: FLOAT_BOX_TOAST_PADDING_X_PX,
    paddingVertical: FLOAT_BOX_TOAST_PADDING_Y_PX,
    gap: FLOAT_BOX_TOAST_ROW_GAP_PX,
    borderRadius: rnRadius.lg,
  } as ViewStyle,
  // 圆角裁剪层:只裁内部受光层;投影留在外框,不得把 overflow 写回 container
  clip: {
    ...StyleSheet.absoluteFill,
    borderRadius: rnRadius.lg,
    overflow: 'hidden',
  } as ViewStyle,
  message: {
    flexShrink: 1,
    fontSize: FLOAT_BOX_FONT_SIZE_PX,
    lineHeight: FLOAT_BOX_TEXT_LINE_HEIGHT_PX,
    // 显式透明:安卓 ReactTextView 在玻璃容器里会默认铺一层与父层同色的实底,
    // 屏幕上就是"文字后面一块白方块"(真机截图可见)。显式声明才能让玻璃透上来。
    backgroundColor: 'transparent',
  } as TextStyle,
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
