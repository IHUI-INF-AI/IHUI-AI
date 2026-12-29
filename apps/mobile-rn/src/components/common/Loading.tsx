// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Loading 通用加载态 (mobile-rn 端) —— 2026-12-10 收口为「加载态唯一出口」
 *
 * 为什么改:本端此前有三份加载实现 —— 本件(3 处引用)、`@ihui/ui-native` 的
 * Loading 原子指示器(3 处)、以及 61 个文件里 168 处裸 `ActivityIndicator`。
 * 结果是同一个"正在加载"在三个屏三种尺寸、三种留白。
 *
 * 现分层,只保留两条腿,不再有第三份:
 * - 行内小转圈(size/color 由调用方定)→ 直接用 `Loading` from '@ihui/ui-native'
 *   (本件内部也改走它,不再自己 `import { ActivityIndicator } from 'react-native'`)。
 * - 区块级加载(要留白 / 要文字 / 要全屏遮罩 / 首屏骨架)→ 用本件:
 *     variant='spinner'(默认) 居中转圈 + 文案,可选 fullscreen 遮罩;
 *     variant='skeleton'      转共享层 ScreenSkeleton(骨架屏),首屏用它更不闪。
 *
 * 新屏一律从这里出,不要再裸写 ActivityIndicator(守门 check-rn-ui-single-source.mjs)。
 */
import { rnSpacing } from '@ihui/design-tokens'
import { currentRnTheme, tokens } from '../../theme/active-tokens'
import { StyleSheet, Text, View } from 'react-native'
import {
  LOADING_INLINE_PADDING_X_PX,
  LOADING_INLINE_PADDING_Y_PX,
  LOADING_LABEL_FONT_PX,
  LOADING_LABEL_GAP_PX,
  loadingSpinnerBoxStyle,
} from '@ihui/shared/ui/loading-spec'
import { Loading as Spinner } from '@ihui/ui-native'
import { ScreenSkeleton } from '@ihui/rn-app'
import { useI18n } from '../../i18n'

interface LoadingProps {
  text?: string
  fullscreen?: boolean
  /** 填满父容器剩余空间并在其中居中(列表主体/整屏加载态) */
  fill?: boolean
  /**
   * spinner(默认)= 居中转圈; skeleton = 骨架屏(首屏列表/卡片用它,不闪白)。
   * 骨架变体忽略 text 与 fullscreen。
   */
  variant?: 'spinner' | 'skeleton'
  /** 骨架形态,仅 variant='skeleton' 生效 */
  skeleton?: 'list' | 'card' | 'grid'
  /** 骨架块数量,仅 variant='skeleton' 生效 */
  skeletonCount?: number
}

export default function Loading({
  text: textProp,
  fullscreen = false,
  fill = false,
  variant = 'spinner',
  skeleton = 'list',
  skeletonCount = 4,
}: LoadingProps): React.JSX.Element {
  const { t } = useI18n()

  if (variant === 'skeleton') {
    return (
      <View style={styles.skeletonRoot}>
        {/* colorScheme 必须显式给:ScreenSkeleton 默认 light,暗档下骨架卡会取亮档的
            surface.card(#FFFFFF)与 text.secondary,在深色页底上是一块块白斑(实测真机刺眼)。 */}
        <ScreenSkeleton variant={skeleton} count={skeletonCount} colorScheme={currentRnTheme()} />
      </View>
    )
  }

  const text = textProp === undefined ? t('common.loading') : textProp
  return (
    <View style={[styles.root, fill && styles.fill, fullscreen && styles.fullscreen]}>
      {/* 原生指示器的字形尺寸由平台控件决定(数值档在 Android 不生效),这里只对齐它占的盒子 */}
      <View style={styles.spinnerBox}>
        <Spinner size="lg" color={tokens.brand.DEFAULT} />
      </View>
      {text ? <Text style={styles.text}>{text}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: LOADING_INLINE_PADDING_Y_PX,
    paddingHorizontal: LOADING_INLINE_PADDING_X_PX, // 两端同档,唯一源在 @ihui/shared/ui/loading-spec
    gap: LOADING_LABEL_GAP_PX,
  },
  skeletonRoot: { paddingVertical: LOADING_INLINE_PADDING_Y_PX },
  spinnerBox: loadingSpinnerBoxStyle((px: number) => px),
  fill: { flex: 1 },
  fullscreen: {
    position: 'absolute',
    top: rnSpacing.none,
    left: rnSpacing.none,
    right: rnSpacing.none,
    bottom: rnSpacing.none,
    backgroundColor: tokens.overlay.loading,
    zIndex: 999,
  },
  text: {
    fontSize: LOADING_LABEL_FONT_PX,
    color: tokens.text.secondary,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
