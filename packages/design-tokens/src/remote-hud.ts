/**
 * 远控原生全屏 HUD 固定深色浮层配色唯一真相源。
 *
 * HUD 覆盖在实时视频画面上，不随应用明暗主题/皮肤切换，不能直接取当前主题的 tokens.*；
 * 八档固定色值统一收在这里，RN 端只取别名，不再在组件样式里写色值字面量。
 */
export const REMOTE_HUD_COLORS = {
  text: '#FAFAFA',
  muted: 'rgba(255, 255, 255, 0.68)',
  line: 'rgba(255, 255, 255, 0.22)',
  bg: '#0B0D12',
  danger: '#B91C1C',
  dangerConfirm: '#DC2626',
  success: '#22C55E',
  warning: '#F59E0B',
} as const

export type RemoteHudColors = typeof REMOTE_HUD_COLORS
