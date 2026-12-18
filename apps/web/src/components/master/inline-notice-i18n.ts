/** 总管统一提示条关闭按钮的读屏文案（紧凑五语言表，按 html lang 解析）。 */
const LABELS: Record<string, string> = {
  "zh-CN": "关闭提示",
  "zh-TW": "關閉提示",
  "en": "Dismiss notice",
  "ja": "通知を閉じる",
  "ko": "알림 닫기",
}

export function inlineNoticeDismissLabel(): string {
  const raw =
    (typeof document !== 'undefined' ? document.documentElement.lang || '' : '') || 'zh-CN'
  const lower = raw.toLowerCase()
  if (raw === 'zh-TW' || raw === 'zh-HK' || lower.startsWith('zh-hant')) return LABELS['zh-TW']!
  if (lower.startsWith('zh')) return LABELS['zh-CN']!
  if (lower.startsWith('ja')) return LABELS['ja']!
  if (lower.startsWith('ko')) return LABELS['ko']!
  if (lower.startsWith('en')) return LABELS['en']!
  return LABELS['zh-CN']!
}
