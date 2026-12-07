// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 派单状态在 RN 端的展示层(2026-12-07 立)。
 *
 * 语义(文案/色调/终态判据)一律取 `@ihui/shared/subagents` 的 dispatch-status 单源;
 * 本文件只做「tone → RN 类名」与「i18n 词条」两件端内翻译,供 SubagentsScreen 与
 * SubagentDispatchDetailScreen 共用,不再各写第二张状态表。
 *
 * 八态走 element-pack 的共享词包(多语言);五个扩展态(paused/queued/interrupted/
 * preempted/quota_exceeded)走 subagents.* 端内词条,缺失时回退中文单源文案。
 */
import {
  ELEMENT_PACK_NAMESPACE,
  backgroundTaskView,
  isBackgroundTaskState,
} from '@ihui/shared/chat/element-pack'
import { dispatchStatusLabel, dispatchStatusTone } from '@ihui/shared/subagents'

/** 状态徽章样式:tone → RN 类(暗色由调用方用 dark: 变体处理) */
export function statusBadgeClass(status: string): string {
  const neutral = 'bg-gray-200 text-gray-500 dark:bg-neutral-700 dark:text-neutral-400'
  switch (dispatchStatusTone(status)) {
    case 'info':
      return 'bg-orange-100 text-orange-600 dark:bg-orange-900 dark:text-orange-300'
    case 'warning':
      return 'bg-amber-100 text-amber-600 dark:bg-amber-900 dark:text-amber-300'
    case 'success':
      return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300'
    case 'danger':
      return 'bg-red-100 text-red-600 dark:bg-red-900 dark:text-red-300'
    case 'neutral':
      return neutral
  }
  return neutral
}

/**
 * 非八态的端内兜底文案 i18n 键(不并入 element-pack 真相源:这些态在八态之外,
 * 八态词包判据层刻意不认识它们)。
 */
const OFF_SOURCE_LABELS: Readonly<Record<string, string>> = {
  paused: 'subagents.pausedLabel',
  queued: 'subagents.queuedLabel',
  interrupted: 'subagents.interruptedLabel',
  preempted: 'subagents.preemptedLabel',
  quota_exceeded: 'subagents.quotaExceededLabel',
}

/** 状态文案:八态 → element-pack 共享词包;扩展态 → subagents.* 词条;词条缺失回退中文单源 */
export function statusLabel(status: string, t: (key: string) => string): string {
  if (isBackgroundTaskState(status)) {
    return t(`${ELEMENT_PACK_NAMESPACE}.backgroundTask.${backgroundTaskView(status).titleKey}`)
  }
  const key = OFF_SOURCE_LABELS[status]
  if (key) {
    const translated = t(key)
    // i18n 实现缺键时回显 key 本身:回退中文单源,不让用户看到裸 key
    if (translated && translated !== key) return translated
  }
  return dispatchStatusLabel(status)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
