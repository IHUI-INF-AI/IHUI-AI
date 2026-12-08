// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 系统通知点击的统一落点（2026-11-29 立）。
 *
 * 服务端推送 data 的稳定坐标：
 *   kind: ai_task | ai_question | task_dispatch | subagent_task | security_alert | system | ai_error
 *   conversationId / messageId / taskId / questionId
 *
 * 这里不按 title 猜，也不把 taskId 当会话 id；会话类统一进 Chat，审批类进 PendingDecisions，
 * 其余进通知中心。冷启动时 navigationRef 尚未 ready，先把目标挂起，等 NavigationContainer
 * onReady 后补跳，避免"点了通知却停在首页"。
 */

import type { NotificationResponse } from 'expo-notifications'
import { navigationRef } from '../navigation/navigation-ref'

type PushData = Record<string, unknown>

let pendingNavigation: (() => void) | null = null

function str(v: unknown): string | undefined {
  return typeof v === 'string' && v.length > 0 ? v : undefined
}

/** 从通知响应里取业务 data；兼容 Expo 将 data 放在 content.data 的形态。 */
export function readPushData(response: NotificationResponse | null | undefined): PushData | null {
  const data = response?.notification?.request?.content?.data
  return data && typeof data === 'object' && !Array.isArray(data) ? (data as PushData) : null
}

/** 纯函数：由 data 决定跳哪一页。返回 null 表示没有可识别的落点。 */
export function resolvePushNavigationTarget(data: PushData | null): {
  screen: 'Chat' | 'PendingDecisions' | 'NotificationList'
  params?: { conversationId: string }
} | null {
  if (!data) return null
  const kind = str(data.kind)
  const event = str(data.event)
  const conversationId = str(data.conversationId)
  // 审批必须先于"会话类"判断：task_dispatch 既可能是派发，也可能是审批票。
  if (
    (kind === 'task_dispatch' && event === 'approval') ||
    (kind === 'ai_task' && event === 'approval') ||
    kind === 'task_approval' ||
    kind === 'hr_leave_approval'
  ) {
    return { screen: 'PendingDecisions' }
  }
  if (
    conversationId &&
    (kind === 'ai_task' ||
      kind === 'ai_question' ||
      kind === 'task_dispatch' ||
      kind === 'ai_error' ||
      kind === 'subagent_task')
  ) {
    return { screen: 'Chat', params: { conversationId } }
  }
  if (
    kind === 'security_alert' ||
    kind === 'system' ||
    kind === 'automation' ||
    kind === 'ai_task' ||
    kind === 'subagent_task' ||
    str(data.notificationId)
  ) {
    return { screen: 'NotificationList' }
  }
  if (conversationId) return { screen: 'Chat', params: { conversationId } }
  return null
}

function navigate(target: {
  screen: 'Chat' | 'PendingDecisions' | 'NotificationList'
  params?: { conversationId: string }
}): void {
  if (target.screen === 'Chat') {
    if (target.params) navigationRef.navigate('Chat', target.params)
    return
  }
  if (target.screen === 'PendingDecisions') {
    navigationRef.navigate('PendingDecisions')
    return
  }
  navigationRef.navigate('NotificationList')
}

/** 处理一次已解析的业务 data；原生 FCM 点击与 Expo response 共用同一落点逻辑。 */
export function handlePushData(data: PushData | null | undefined): void {
  const target = resolvePushNavigationTarget(data ?? null)
  if (!target) {
    // 有 data 但坐标不认识（老版本服务端/新增事件先上线）时兜底到通知中心，
    // 绝不能"点了通知什么都不发生"；完全空 data 才不动作。
    if (data && Object.keys(data).length > 0 && navigationRef.isReady()) {
      navigationRef.navigate('NotificationList')
    }
    return
  }
  const go = () => navigate(target)
  if (navigationRef.isReady()) {
    go()
    pendingNavigation = null
    return
  }
  pendingNavigation = go
}

/** 处理一次系统通知点击；导航未就绪时只保留最后一次目标。 */
export function handlePushNotificationResponse(
  response: NotificationResponse | null | undefined,
): void {
  handlePushData(readPushData(response))
}

/** NavigationContainer onReady 后补跳冷启动点击。 */
export function flushPendingPushNavigation(): void {
  if (!pendingNavigation || !navigationRef.isReady()) return
  const go = pendingNavigation
  pendingNavigation = null
  go()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
