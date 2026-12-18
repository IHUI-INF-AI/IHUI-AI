// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 移动端更新卡的共用皮肤（OTA 热更 / APK 整包同用）。
 *
 * 为什么单独一份：两张卡虽然状态机不同，但“图标底座 + 标题行 + 说明/动作行 +
 * 进度 + 说明块”的几何必须一字不差。组件只保留各自的状态分支，
 * 这里统一 12 圆角、10 内边距、8 纵向间距、40 图标、28 关闭钮、4 进度条、36 动作槽。
 */
import { StyleSheet } from 'react-native'
import { STROKE_WIDTH, FONT_WEIGHTS, UPDATE_PROMPT, rnSpacing, rnType } from '@ihui/design-tokens'

import { tokens } from '../theme/active-tokens'

export const UPDATE_CARD_STYLES = StyleSheet.create({
  /** 卡片本体：位置和辉光由各组件叠加，皮肤只此一份。 */
  cardSurface: {
    gap: UPDATE_PROMPT.mobile.gap,
    padding: UPDATE_PROMPT.mobile.padding,
    borderRadius: UPDATE_PROMPT.card.radius,
    backgroundColor: tokens.surface.card,
    borderWidth: STROKE_WIDTH.hairline,
    borderColor: tokens.stroke.default,
  },
  /** 图标在左，右侧是“标题行 + 说明/动作行”。 */
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: UPDATE_PROMPT.mobile.gap,
  },
  headerMain: {
    flex: 1,
    minWidth: rnSpacing.none,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
    marginTop: UPDATE_PROMPT.mobile.titleGap,
  },
  // button-exempt: 更新提示卡动作钮沿用 UPDATE_PROMPT 专有几何(36 高 / 10 圆角 / 14 内距,与 OTA/APK 更新卡同形)
  actionSlot: {
    height: UPDATE_PROMPT.action.height,
    borderRadius: UPDATE_PROMPT.action.radius,
    paddingHorizontal: UPDATE_PROMPT.action.paddingX,
  },
  // button-exempt: 更新提示卡次动作钮沿用 UPDATE_PROMPT 专有几何(36 高 / 10 圆角 / 14 内距)
  laterSlot: {
    height: UPDATE_PROMPT.later.height,
    borderRadius: UPDATE_PROMPT.later.radius,
    paddingHorizontal: UPDATE_PROMPT.later.paddingX,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: UPDATE_PROMPT.action.gap,
  },
  infoCopy: {
    flex: 1,
    minWidth: rnSpacing.none,
    gap: rnSpacing['2xs'],
  },
  iconBadge: {
    width: UPDATE_PROMPT.icon.size,
    height: UPDATE_PROMPT.icon.size,
    borderRadius: UPDATE_PROMPT.icon.radius,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.surface.muted,
  },
  title: {
    flex: 1,
    minWidth: rnSpacing.none,
    color: tokens.text.primary,
    fontSize: rnType.strong.size,
    lineHeight: rnType.strong.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  body: {
    color: tokens.text.secondary,
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
  },
  hint: {
    color: tokens.text.medium,
    fontSize: rnType.caption.size,
    lineHeight: rnType.bodySm.lineHeight,
  },
  closeBtn: {
    width: UPDATE_PROMPT.close.size,
    height: UPDATE_PROMPT.close.size,
  },
  laterText: {
    color: tokens.text.medium,
    fontSize: UPDATE_PROMPT.later.fontSize,
    fontWeight: FONT_WEIGHTS.medium,
  },
  stats: {
    color: tokens.text.medium,
    fontSize: rnType.caption.size,
    lineHeight: rnType.bodySm.lineHeight,
  },
  notesBox: {
    paddingHorizontal: UPDATE_PROMPT.notes.paddingX,
    paddingVertical: UPDATE_PROMPT.notes.paddingY,
    borderRadius: UPDATE_PROMPT.notes.radius,
  },
  notesText: {
    color: tokens.text.secondary,
    fontSize: rnType.caption.size,
    lineHeight: rnType.bodySm.lineHeight,
  },
  actionText: {
    color: tokens.brand.ctaForeground,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  ghostText: {
    color: tokens.text.secondary,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
