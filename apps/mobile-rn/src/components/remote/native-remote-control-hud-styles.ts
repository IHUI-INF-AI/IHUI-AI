// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { StyleSheet } from 'react-native'
import { rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { tokens } from '../../theme/active-tokens'

// color-literal-exempt: 远控全屏 HUD 固定深色浮层主文字色，不随应用明暗主题切换
export const HUD_TEXT = '#FAFAFA'
export const HUD_MUTED = 'rgba(255, 255, 255, 0.68)'
export const HUD_LINE = 'rgba(255, 255, 255, 0.22)'
// color-literal-exempt: 远控全屏 HUD 固定深色浮层底色，不随应用明暗主题切换
export const HUD_BG = '#0B0D12'
// color-literal-exempt: 远控 HUD 退出远控危险操作底色（李总真机验收暗红），独立于应用主题
export const HUD_DANGER = '#B91C1C'
// color-literal-exempt: 远控 HUD 退出二次确认危险操作底色，独立于应用主题
export const HUD_DANGER_CONFIRM = '#DC2626'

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
    height: 34,
    paddingHorizontal: rnSpacing['md-loose'],
    borderRadius: rnRadiusFor.control,
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['xs-loose'],
    borderWidth: 1,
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
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: rnRadiusFor.control,
    backgroundColor: HUD_BG,
    borderWidth: 1,
    borderColor: HUD_LINE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyboardBtn: {
    position: 'absolute',
    top: '50%',
    marginTop: -18, // spacing-role-exempt: 右侧键盘按钮以 50% 垂直居中回退 36dp 图标按钮半边高度，属定位补偿非间距档位
  },
  keyboardBtnActive: {
    backgroundColor: HUD_TEXT,
    borderColor: HUD_TEXT,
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
    borderWidth: 1,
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
    borderWidth: 1,
    borderColor: HUD_LINE,
  },
  keyboardInput: {
    flex: 1,
    height: 36,
    paddingHorizontal: rnSpacing['sm-loose'],
    color: HUD_TEXT,
    fontSize: rnType.body.size,
  },
  /* button-exempt: 远控 HUD 键盘坞专用按键（固定 32 高描边，搭配远程键盘操作） */
  keyBtn: {
    height: 32,
    paddingHorizontal: rnSpacing['sm-loose'],
    borderRadius: rnRadiusFor.control,
    borderWidth: 1,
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
    borderLeftWidth: 1,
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
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: rnRadiusFor.control,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: HUD_LINE,
  },
  tabs: {
    flexDirection: 'row',
    gap: rnSpacing.xs,
    marginTop: rnSpacing['sm-loose'],
  },
  tab: {
    flex: 1,
    height: 30,
    borderRadius: rnRadiusFor.chip,
    borderWidth: 1,
    borderColor: HUD_LINE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rnSpacing.xs,
  },
  tabActive: {
    backgroundColor: HUD_TEXT,
    borderColor: HUD_TEXT,
  },
  tabText: {
    color: HUD_LINE,
    fontSize: rnType.label.size,
    fontWeight: '600',
  },
  tabTextActive: {
    color: HUD_BG,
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
    borderWidth: 1,
    borderColor: HUD_LINE,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: rnSpacing.xs,
    gap: 1, // spacing-role-exempt: HUD 瓦片 40dp 高内双行标签+提示极紧排版，1dp 为李总真机验收版式，档表最小 2dp
  },
  tileWide: {
    width: '48.5%',
  },
  tileActive: {
    backgroundColor: HUD_TEXT,
    borderColor: HUD_TEXT,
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
    borderWidth: 1,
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
    borderWidth: 1,
    borderColor: HUD_LINE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillActive: {
    backgroundColor: HUD_TEXT,
    borderColor: HUD_TEXT,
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
    borderWidth: 1,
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
    borderWidth: 1,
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
    height: 44,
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
