// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { StyleSheet } from 'react-native'
import {
  REMOTE_HUD_COLORS,
  STROKE_WIDTH,
  rnControlHeight,
  rnRadiusFor,
  rnSpacing,
  rnType,
} from '@ihui/design-tokens'
import { tokens } from '../../theme/active-tokens'

// 远控全屏 HUD 固定深色浮层配色：唯一真相源在 @ihui/design-tokens 的 REMOTE_HUD_COLORS
export const HUD_TEXT = REMOTE_HUD_COLORS.text
export const HUD_MUTED = REMOTE_HUD_COLORS.muted
export const HUD_LINE = REMOTE_HUD_COLORS.line
export const HUD_BG = REMOTE_HUD_COLORS.bg
export const HUD_DANGER = REMOTE_HUD_COLORS.danger
export const HUD_DANGER_CONFIRM = REMOTE_HUD_COLORS.dangerConfirm
export const HUD_SUCCESS = REMOTE_HUD_COLORS.success
export const HUD_WARNING = REMOTE_HUD_COLORS.warning

export const styles = StyleSheet.create({
  loading: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: HUD_BG,
    alignItems: 'center',
    justifyContent: 'center',
    gap: rnSpacing['sm-loose'],
  },
  loadingTitle: {
    color: HUD_TEXT,
    fontSize: rnType.strong.size,
    fontWeight: '600',
  },
  loadingHint: {
    color: HUD_MUTED,
    fontSize: rnType.label.size,
  },
  /* button-exempt: 远控 HUD 全屏浮层专用重试控件（固定 34 高描边，与视频叠层视觉一体） */
  retryBtn: {
    marginTop: rnSpacing['xs-loose'],
    height: rnControlHeight.regular,
    paddingHorizontal: rnSpacing['md-loose'],
    borderRadius: rnRadiusFor.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['xs-loose'],
    borderWidth: STROKE_WIDTH.base,
    borderColor: HUD_LINE,
  },
  retryText: {
    color: HUD_TEXT,
    fontSize: rnType.label.size,
    fontWeight: '600',
  },
  topBar: {
    position: 'absolute',
    left: 0,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: rnSpacing.sm,
  },
  keyboardBtn: {
    position: 'absolute',
    top: '50%',
    // 以图标按钮自身高度(tapBox=36)的半档上移实现 50% 垂直居中，定位补偿走 transform，不写裸间距
    transform: [{ translateY: -(rnControlHeight.regular / 2) }],
  },
  pressed: {
    opacity: 0.72,
  },
  toastWrap: {
    position: 'absolute',
  },
  toast: {
    height: 30,
    paddingHorizontal: rnSpacing['sm-loose'],
    borderRadius: rnRadiusFor.card,
    backgroundColor: HUD_BG,
    borderWidth: STROKE_WIDTH.base,
    borderColor: HUD_LINE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastText: {
    color: HUD_TEXT,
    fontSize: rnType.label.size,
  },
  keyboardDock: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['xs-loose'],
    padding: rnSpacing['xs-loose'],
    borderRadius: rnRadiusFor.panel,
    backgroundColor: HUD_BG,
    borderWidth: STROKE_WIDTH.base,
    borderColor: HUD_LINE,
  },
  keyboardInput: {
    flex: 1,
    height: rnControlHeight.regular,
    paddingHorizontal: rnSpacing['sm-loose'],
    color: HUD_TEXT,
    fontSize: rnType.body.size,
  },
  /* button-exempt: 远控 HUD 键盘坞专用按键（固定 32 高描边，搭配远程键盘操作） */
  keyBtn: {
    height: rnControlHeight.compact,
    paddingHorizontal: rnSpacing['sm-loose'],
    borderRadius: rnRadiusFor.control,
    borderWidth: STROKE_WIDTH.base,
    borderColor: HUD_LINE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyBtnText: {
    color: HUD_TEXT,
    fontSize: rnType.label.size,
    fontWeight: '600',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: tokens.overlay.modal,
  },
  panel: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: 360,
    backgroundColor: HUD_BG,
    borderLeftWidth: STROKE_WIDTH.base,
    borderLeftColor: HUD_LINE,
    paddingHorizontal: rnSpacing.md,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  panelTitleWrap: {
    gap: rnSpacing.xs,
  },
  panelTitle: {
    color: HUD_TEXT,
    fontSize: rnType.titleLg.size,
    fontWeight: '700',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['xs-loose'],
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: rnRadiusFor.full,
  },
  statusText: {
    color: HUD_MUTED,
    fontSize: rnType.label.size,
  },
  tabsTrack: {
    marginTop: rnSpacing['sm-loose'],
  },
  body: {
    flex: 1,
    marginTop: rnSpacing['sm-loose'],
  },
  bodyContent: {
    paddingBottom: rnSpacing['md-loose'],
  },
  sectionTitle: {
    color: HUD_MUTED,
    fontSize: rnType.label.size,
    marginTop: rnSpacing['sm-loose'],
    marginBottom: rnSpacing['xs-loose'],
  },
  grid3: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rnSpacing['xs-loose'],
  },
  grid2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rnSpacing['xs-loose'],
  },
  tile: {
    width: '32%',
    height: 40,
    borderRadius: rnRadiusFor.card,
    borderWidth: STROKE_WIDTH.base,
    borderColor: HUD_LINE,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: rnSpacing.xs,
    // HUD 瓦片 40dp 高内双行标签+提示:走档表最小间距档 2dp,不写裸数字或豁免。
    gap: rnSpacing['2xs'],
  },
  tileWide: {
    width: '48.5%',
  },
  tileActive: {
    backgroundColor: HUD_TEXT,
  },
  tileLabel: {
    color: HUD_TEXT,
    fontSize: rnType.label.size,
    fontWeight: '600',
  },
  tileLabelActive: {
    color: HUD_BG,
  },
  tileHint: {
    color: HUD_MUTED,
    fontSize: rnType.badge.size,
  },
  tileHintActive: {
    color: HUD_BG,
  },
  tileCheck: {
    position: 'absolute',
    top: 4,
    right: 4,
  },
  hintText: {
    color: HUD_MUTED,
    fontSize: rnType.caption.size,
    lineHeight: 16,
    marginTop: rnSpacing['xs-loose'],
  },
  actionRow: {
    height: 40,
    borderRadius: rnRadiusFor.card,
    borderWidth: STROKE_WIDTH.base,
    borderColor: HUD_LINE,
    paddingHorizontal: rnSpacing['sm-loose'],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
    marginBottom: rnSpacing['xs-loose'],
  },
  actionText: {
    flex: 1,
    color: HUD_TEXT,
    fontSize: rnType.label.size,
  },
  actionMeta: {
    color: HUD_MUTED,
    fontSize: rnType.caption.size,
  },
  pill: {
    height: 22,
    paddingHorizontal: rnSpacing.sm,
    borderRadius: rnRadiusFor.chip,
    borderWidth: STROKE_WIDTH.base,
    borderColor: HUD_LINE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillActive: {
    backgroundColor: HUD_TEXT,
  },
  pillText: {
    color: HUD_MUTED,
    fontSize: rnType.caption.size,
  },
  pillTextActive: {
    color: HUD_BG,
    fontWeight: '600',
  },
  metric: {
    width: '32%',
    height: 52,
    borderRadius: rnRadiusFor.card,
    borderWidth: STROKE_WIDTH.base,
    borderColor: HUD_LINE,
    alignItems: 'center',
    justifyContent: 'center',
    gap: rnSpacing['2xs'],
  },
  metricValue: {
    color: HUD_TEXT,
    fontSize: rnType.bodySm.size,
    fontWeight: '700',
  },
  metricLabel: {
    color: HUD_MUTED,
    fontSize: rnType.badge.size,
  },
  infoCard: {
    marginTop: rnSpacing['sm-loose'],
    borderRadius: rnRadiusFor.card,
    borderWidth: STROKE_WIDTH.base,
    borderColor: HUD_LINE,
    paddingHorizontal: rnSpacing['sm-loose'],
  },
  infoRow: {
    height: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  infoLabel: {
    color: HUD_MUTED,
    fontSize: rnType.label.size,
  },
  infoValue: {
    color: HUD_TEXT,
    fontSize: rnType.label.size,
    fontWeight: '600',
  },
  /* button-exempt: 远控 HUD 退出远控主操作（固定 44 高暗红实底，李总真机验收样式） */
  exitBtn: {
    marginTop: rnSpacing.sm,
    height: rnControlHeight.touch,
    borderRadius: rnRadiusFor.control,
    backgroundColor: HUD_DANGER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rnSpacing['xs-loose'],
  },
  exitBtnConfirm: {
    backgroundColor: HUD_DANGER_CONFIRM,
  },
  exitText: {
    color: HUD_TEXT,
    fontSize: rnType.body.size,
    fontWeight: '700',
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
