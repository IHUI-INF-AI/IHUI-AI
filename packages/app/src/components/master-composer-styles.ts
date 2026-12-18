// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 AI 输入卡样式表（从 MasterComposer.tsx 拆出，单文件守门阈值 < 800 行）。
 * 跨端唯一一份：RN 原生与 Web(react-native-web) 共用同一组样式。
 */
import { StyleSheet } from 'react-native'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { MASTER_COMPOSER_SPEC } from '@ihui/shared/ui/master-composer-spec'

const SPEC = MASTER_COMPOSER_SPEC

export const MASTER_COMPOSER_DEFAULT_INPUT_HEIGHT = Math.ceil(
  SPEC.input.lineHeight * SPEC.input.defaultLines,
)
export const MASTER_COMPOSER_SHELL_STATIC_HEIGHT =
  MASTER_COMPOSER_DEFAULT_INPUT_HEIGHT +
  SPEC.input.wrapperPadTop +
  SPEC.toolbar.control +
  SPEC.toolbar.padTop +
  SPEC.toolbar.padBottom +
  SPEC.shell.borderWidth * 2

export const masterComposerStyles = StyleSheet.create({
  root: {
    width: '100%',
  },
  shell: {
    flexDirection: 'column',
    alignItems: 'stretch',
    minHeight: MASTER_COMPOSER_SHELL_STATIC_HEIGHT,
    borderRadius: SPEC.shell.radius,
    borderWidth: SPEC.shell.borderWidth,
    // 描边与聚焦反馈只由外层 shell 承担，壳内 TextField 经 InputShellProvider 自动清零边框避免双圈。
    position: 'relative',
  },
  shellVoice: {
    minHeight: 0,
    justifyContent: 'center',
  },
  expandHandleHit: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: SPEC.handle.hitHeight,
    alignItems: 'center',
    justifyContent: 'flex-start',
    zIndex: 2,
  },
  expandHandle: {
    width: SPEC.handle.width,
    height: SPEC.handle.height,
    marginTop: -SPEC.handle.height / 2,
    borderRadius: SPEC.handle.radius,
    borderWidth: SPEC.handle.borderWidth,
  },
  textRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    position: 'relative',
    paddingHorizontal: SPEC.input.wrapperPadX,
    paddingTop: SPEC.input.wrapperPadTop,
  },
  textRowVoice: {
    paddingBottom: rnSpacing['xs-loose'],
  },
  voiceTouchArea: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 'auto',
  },
  inputColumn: {
    flexGrow: 1,
    flexShrink: 1,
    position: 'relative',
  },
  clearInTextRow: {
    position: 'absolute',
    right: SPEC.input.clearRight,
    top: SPEC.input.clearTop,
  },
  counterInTextRow: {
    position: 'absolute',
    right: SPEC.input.counterRight,
    bottom: rnSpacing['2xs'],
    paddingHorizontal: rnSpacing.xs,
    borderRadius: rnRadiusFor.control,
    fontSize: rnType.badge.size,
    lineHeight: rnType.badge.lineHeight,
    fontVariant: ['tabular-nums'],
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPEC.toolbar.gap,
    height: SPEC.toolbar.control + SPEC.toolbar.padTop + SPEC.toolbar.padBottom,
    paddingHorizontal: SPEC.toolbar.padX,
    paddingTop: SPEC.toolbar.padTop,
    paddingBottom: SPEC.toolbar.padBottom,
  },
  toolbarRowVoiceHidden: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0,
  },
  toolbarSpacer: {
    flex: 1,
  },
  modelSlot: {
    flexShrink: 1,
    minWidth: 0,
  },
  sendInShell: {
    width: SPEC.toolbar.control,
    height: SPEC.toolbar.control,
    paddingHorizontal: 0,
  },
  sendCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPEC.toolbar.clusterGap,
  },
  micLabelContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
  },
  micLabelText: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
  },
  micHoldHidden: {
    opacity: 0,
  },
  voiceAreaInShell: {
    flex: 1,
    minHeight: MASTER_COMPOSER_DEFAULT_INPUT_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    gap: rnSpacing['2xs'],
  },
  voiceRecordingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rnSpacing.md,
  },
  voiceRecordingMeta: {
    flexShrink: 1,
    gap: rnSpacing['2xs'],
  },
  voiceRecordingText: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
  },
  voiceRecordingTimer: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
    fontVariant: ['tabular-nums'],
  },
  transcribingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['xs-loose'],
  },
  voiceAreaText: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
  },
  disclaimer: {
    // 2026-12-18 页面治理:原为 marginTop: 1 的裸数字光学微调,改走最小间距档(2dp),
    // 与其余区块同一套间距令牌;1dp 与 2dp 的视觉差在声明行上不可辨。
    marginTop: rnSpacing['2xs'],
    textAlign: 'center',
    fontSize: rnType.badge.size,
    lineHeight: rnType.badge.lineHeight,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
