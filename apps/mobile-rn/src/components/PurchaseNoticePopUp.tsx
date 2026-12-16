// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { rnType, FONT_WEIGHTS, rnSpacing } from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { useI18n } from '../i18n'
import { Tappable } from '@ihui/ui-native'
import BottomPops, { sheetButton } from './BottomPops'

/**
 * PurchaseNoticePopUp 购买通知 / 赚取佣金弹窗 (mobile-rn 端)
 *
 * 对齐历史项目 PurchaseNoticePopUp/index.vue(CommissionPopup):
 * 底部通知弹窗 + 标题 + 描述 + 主按钮 + 可选要点列表。
 *
 * 2026-12-12 收编:此前是自绘「AppModal fade + 遮罩 + 抓手 + sheet」的第二套底部弹层
 * (抓手 36×4 / 遮罩色 / 上滑动画各写一份,与 BottomPops 并存)。现委托 BottomPops 承载:
 * 抓手、遮罩、300ms 滑入、下拉关闭、键盘避让、高度封顶全部由底座一条出口提供;
 * 主按钮改走 sheetButton 唯一档(原自搓的 primaryButton 第三份按钮档已删)。
 * 视觉差异:标题由居中改为底座统一的左对齐标题栏(带关闭 X),与全端底部弹层同脸。
 */
export interface PurchaseNoticePopUpProps {
  visible: boolean
  title?: string
  subtitle?: string
  bullets?: ReadonlyArray<string>
  primaryLabel?: string
  onClose: () => void
  onPrimary: () => void
}

const SUBTITLE_FONT_SIZE = rnType.bodySm.size
const BULLET_MARK_FONT_SIZE = rnType.title.size
const BULLET_TEXT_FONT_SIZE = rnType.bodySm.size
const BULLET_GAP = rnSpacing.sm
const CHECK_MARK = '\u2713'
const BULLET_LIST_MARGIN_TOP = rnSpacing.lg
const SUBTITLE_MARGIN_TOP = rnSpacing.xs
const ACTION_MARGIN_TOP = rnSpacing.xl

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
    <BottomPops visible={visible} onClose={onClose} title={title}>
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
      {/* 守门 131 那一型:函数形态 style 落在 Pressable 上会被 cssInterop 展开成空对象。
          此处 style 是静态数组(sheetButton 档),按压态只把透明度落到子 View。 */}
      <View style={[sheetButton.row, styles.actionRow]}>
        <Tappable
          style={[sheetButton.base, sheetButton.primary]}
          onPress={onPrimary}
          accessibilityRole="button"
          accessibilityLabel={primaryLabel}
        >
          {({ pressed }) => (
            <View style={pressed ? sheetButton.pressDim : null}>
              <Text style={sheetButton.primaryText}>{primaryLabel}</Text>
            </View>
          )}
        </Tappable>
      </View>
    </BottomPops>
  )
}

const styles = StyleSheet.create({
  subtitle: {
    fontSize: SUBTITLE_FONT_SIZE,
    color: tokens.text.secondary,
    marginTop: SUBTITLE_MARGIN_TOP,
  } as TextStyle,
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
  } as TextStyle,
  bulletText: {
    flex: 1,
    fontSize: BULLET_TEXT_FONT_SIZE,
    color: tokens.text.secondary,
    lineHeight: BULLET_TEXT_FONT_SIZE + 6,
  } as TextStyle,
  actionRow: {
    marginTop: ACTION_MARGIN_TOP,
  } as ViewStyle,
})

export default PurchaseNoticePopUp
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
