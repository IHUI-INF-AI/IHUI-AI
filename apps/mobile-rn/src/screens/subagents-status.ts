// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 派单状态在 RN 端的展示层(2026-12-07 立)。
 *
 * 语义(文案/色调/终态判据)一律取 `@ihui/shared/subagents` 的 dispatch-status 单源;
 * 本文件只做「tone → StatusPill 共享色调」与「i18n 词条」两件端内翻译,供
 * SubagentsScreen 与 SubagentDispatchDetailScreen 共用,不再各写第二张状态表或几何类。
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
import type { StatusPillTone } from '@ihui/shared/ui/status-pill-spec'

/** 状态徽章色调:tone → StatusPill 共享色调(视觉几何与配色由 StatusPill 唯一承载) */
export function statusPillTone(status: string): StatusPillTone {
  switch (dispatchStatusTone(status)) {
    case 'info':
      return 'info'
    case 'warning':
      return 'warning'
    case 'success':
      return 'success'
    case 'danger':
      return 'danger'
    case 'neutral':
      return 'muted'
  }
  return 'muted'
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
