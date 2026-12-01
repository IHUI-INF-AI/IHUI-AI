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
import { FONT_WEIGHTS, UPDATE_PROMPT, rnSpacing, rnType } from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'

export const UPDATE_CARD_STYLES = StyleSheet.create({
  /** 卡片本体：位置和辉光由各组件叠加，皮肤只此一份。 */
  cardSurface: {
    gap: UPDATE_PROMPT.mobile.gap,
    padding: UPDATE_PROMPT.mobile.padding,
    borderRadius: UPDATE_PROMPT.card.radius,
    backgroundColor: tokens.surface.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.stroke.field,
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
    backgroundColor: tokens.brandAccent.light,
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
    borderRadius: UPDATE_PROMPT.close.radius,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.surface.muted,
  },
  /** 次级动作：36 高描边按钮，和主按钮同一行右对齐；透明底保证文字对比度。 */
  laterBtn: {
    flexShrink: 0,
    height: UPDATE_PROMPT.later.height,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: UPDATE_PROMPT.later.paddingX,
    borderRadius: UPDATE_PROMPT.later.radius,
    borderWidth: 1,
    borderColor: tokens.border.medium,
    backgroundColor: 'transparent',
  },
  laterText: {
    color: tokens.text.medium,
    fontSize: UPDATE_PROMPT.later.fontSize,
    fontWeight: FONT_WEIGHTS.medium,
  },
  track: {
    height: UPDATE_PROMPT.progress.height,
    borderRadius: UPDATE_PROMPT.progress.radius,
    backgroundColor: tokens.surface.muted,
    overflow: 'hidden',
  },
  trackBar: {
    height: '100%',
    borderRadius: UPDATE_PROMPT.progress.radius,
    backgroundColor: tokens.brandAccent.deep,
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
    backgroundColor: tokens.surface.muted,
  },
  notesText: {
    color: tokens.text.secondary,
    fontSize: rnType.caption.size,
    lineHeight: rnType.bodySm.lineHeight,
  },
  actionBtn: {
    flexShrink: 0,
    minWidth: 76,
    height: UPDATE_PROMPT.action.height,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: UPDATE_PROMPT.action.paddingX,
    borderRadius: UPDATE_PROMPT.action.radius,
    backgroundColor: tokens.brand.cta,
  },
  actionText: {
    color: tokens.brand.ctaForeground,
    fontSize: rnType.bodySm.size,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  ghostBtn: {
    flexShrink: 0,
    height: UPDATE_PROMPT.action.height,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: UPDATE_PROMPT.action.paddingX,
    borderRadius: UPDATE_PROMPT.action.radius,
    backgroundColor: tokens.surface.muted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.border.medium,
  },
  ghostText: {
    color: tokens.text.secondary,
    fontSize: rnType.bodySm.size,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  btnPressed: { opacity: 0.85 },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
