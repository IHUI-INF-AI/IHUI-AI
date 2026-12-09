// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { rnType, FONT_WEIGHTS, rnRadius, rnSpacing } from '@ihui/design-tokens'
import { GLASS_MODAL_SCRIM, GLASS_SHEET_SURFACE } from '../theme/glass-bar-surface'
import { GlassSheen } from './GlassSheen'

/**
 * PurchaseNoticePopUp 购买通知 / 赚取佣金弹窗组件 (mobile-rn 端)
 *
 * 对齐历史项目 PurchaseNoticePopUp/index.vue(CommissionPopup):
 * - 底部通知弹窗(底部 sheet + 拖拽把手 + 半透明遮罩),点击遮罩关闭
 * - 标题"赚取佣金" + 描述 + 主按钮"前往开启会员"(warning 橙,对齐原版 #ff6600)
 * - onPrimary 回调:跳转逻辑预留(原版 navigateToCommission 为 navigateTo/switchTab/navigateTo 降级,
 *   由调用方在 onPrimary 中接入路由跳转)
 * - 可选 bullets 要点列表(success 绿 ✓)
 * - 浅色优雅风,系统字体,配色走 主题 token 入口(brand/success/warning/danger)
 */
import { tokens } from '../theme/active-tokens'
import { Modal, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native'
import { useI18n } from '../i18n'
import { Tappable } from '@ihui/ui-native'

export interface PurchaseNoticePopUpProps {
  visible: boolean
  title?: string
  subtitle?: string
  bullets?: ReadonlyArray<string>
  primaryLabel?: string
  onClose: () => void
  onPrimary: () => void
}

const TITLE_FONT_SIZE = rnType.subtitle.size
const SUBTITLE_FONT_SIZE = rnType.bodySm.size
const BULLET_MARK_FONT_SIZE = rnType.title.size
const BULLET_TEXT_FONT_SIZE = rnType.bodySm.size
const PRIMARY_FONT_SIZE = rnType.strong.size
const PRIMARY_HEIGHT = 44
const CONTENT_PADDING = 20
const BULLET_GAP = 8
const CHECK_MARK = '\u2713'
const BULLET_LIST_MARGIN_TOP = 16
const PRIMARY_BUTTON_MARGIN_TOP = 20
const SUBTITLE_MARGIN_TOP = 4

export function PurchaseNoticePopUp({
  visible,
  title: titleProp,
  subtitle: subtitleProp,
  bullets,
  primaryLabel: primaryLabelProp,
  onClose,
  onPrimary,
}: PurchaseNoticePopUpProps) {
  const { t } = useI18n()
  const title = titleProp ?? t('purchaseNotice.title')
  const subtitle = subtitleProp ?? t('purchaseNotice.subtitle')
  const primaryLabel = primaryLabelProp ?? t('purchaseNotice.cta')
  const hasBullets = bullets !== undefined && bullets.length > 0

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.root}>
        <Tappable
          style={styles.overlay}
          onPress={onClose}
          accessibilityLabel={t('purchaseNotice.closeA11y')}
        />
        {/* 底部弹层(对齐 Uniapp popup-content bottom: 0 + 上滑动画) */}
        <View style={styles.sheet}>
          {/* 2026-12-09 液态玻璃统一:受光层(受光边/柔光/色散/底暗边)铺在玻璃底上 */}
          <GlassSheen variant="sheet" />
          <View style={styles.handle} />
          <View style={styles.content}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
            {hasBullets ? (
              <View style={styles.bulletList}>
                {bullets.map((line, index) => (
                  <View key={`bullet-${index.toString()}`} style={styles.bulletRow}>
                    <Text style={styles.bulletMark} allowFontScaling={false}>
                      {CHECK_MARK}
                    </Text>
                    <Text style={styles.bulletText}>{line}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            {/* 守门 131 那一型:函数形态 style 落在 Pressable 上会被 cssInterop 展开成空对象,
                整份内联样式静默消失。按钮盒含底色/圆角(有绘制),整盒下移到子 View 数组形态;
                外边距是纯布局档,以静态对象留在外层槽位,宽度由 primaryButtonFace 显式还给盒子。 */}
            <Pressable
              style={styles.primaryButtonSlot}
              onPress={onPrimary}
              accessibilityRole="button"
              accessibilityLabel={primaryLabel}
            >
              {({ pressed }) => (
                <View
                  style={[
                    styles.primaryButtonFace,
                    styles.primaryButton,
                    pressed ? styles.primaryButtonPressed : null,
                  ]}
                >
                  <Text style={styles.primaryLabel}>{primaryLabel}</Text>
                </View>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: GLASS_MODAL_SCRIM,
  } as ViewStyle,
  sheet: {
    // 2026-12-09 统一玻璃弹层
    ...GLASS_SHEET_SURFACE,
    paddingBottom: rnSpacing['2xl'],
  } as ViewStyle,
  handle: {
    width: 36,
    height: 4,
    borderRadius: rnRadius.xs,
    backgroundColor: tokens.border.medium,
    alignSelf: 'center',
    marginTop: rnSpacing.sm,
    marginBottom: rnSpacing.xs,
  } as ViewStyle,
  content: {
    paddingHorizontal: CONTENT_PADDING,
    paddingTop: rnSpacing.md,
  } as ViewStyle,
  title: {
    fontSize: TITLE_FONT_SIZE,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.text.primary,
    textAlign: 'center',
  } as ViewStyle,
  subtitle: {
    fontSize: SUBTITLE_FONT_SIZE,
    color: tokens.text.secondary,
    textAlign: 'center',
    marginTop: SUBTITLE_MARGIN_TOP,
  } as ViewStyle,
  bulletList: {
    marginTop: BULLET_LIST_MARGIN_TOP,
    gap: BULLET_GAP,
  } as ViewStyle,
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'center',
  } as ViewStyle,
  bulletMark: {
    width: 18,
    fontSize: BULLET_MARK_FONT_SIZE,
    lineHeight: BULLET_MARK_FONT_SIZE + 2,
    color: tokens.success.deepText,
    textAlign: 'center',
    fontWeight: FONT_WEIGHTS.bold,
  } as ViewStyle,
  bulletText: {
    flex: 1,
    fontSize: BULLET_TEXT_FONT_SIZE,
    color: tokens.text.secondary,
    lineHeight: BULLET_TEXT_FONT_SIZE + 6,
  } as ViewStyle,
  // 守门 131 转换新增:外层槽位只承接外边距(数值逐字沿用原 primaryButton 内同一声明)。
  primaryButtonSlot: {
    marginTop: PRIMARY_BUTTON_MARGIN_TOP,
    marginHorizontal: CONTENT_PADDING,
  } as ViewStyle,
  // 守门 131 转换新增:盒子的宽度改由该档显式给出(改前那一维由内容列的父级 stretch 撑出),
  // 未引入任何新数字档。
  primaryButtonFace: {
    width: '100%',
  } as ViewStyle,
  primaryButton: {
    height: PRIMARY_HEIGHT,
    borderRadius: rnRadius.md,
    backgroundColor: tokens.brand.cta,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  primaryButtonPressed: {
    opacity: 0.85,
  } as ViewStyle,
  primaryLabel: {
    color: tokens.brand.ctaForeground,
    fontSize: PRIMARY_FONT_SIZE,
    fontWeight: FONT_WEIGHTS.semibold,
    textAlign: 'center',
  } as ViewStyle,
})

export default PurchaseNoticePopUp
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
