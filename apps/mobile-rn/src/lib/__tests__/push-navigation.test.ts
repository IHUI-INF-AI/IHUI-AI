// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  readPushData,
  resolvePushNavigationTarget,
} from '../push-navigation.js'

describe('push-navigation', () => {
  it('从 Expo 通知响应 content.data 读取业务坐标', () => {
    const response = {
      notification: {
        request: {
          content: { data: { kind: 'ai_task', conversationId: 'conv-1' } },
        },
      },
    }
    expect(readPushData(response as never)).toEqual({
      kind: 'ai_task',
      conversationId: 'conv-1',
    })
    expect(readPushData(null)).toBeNull()
  })

  it('AI 任务/提问/派发/子任务进对应会话', () => {
    expect(resolvePushNavigationTarget({ kind: 'ai_task', conversationId: 'conv-1' })).toEqual({
      screen: 'Chat',
      params: { conversationId: 'conv-1' },
    })
    expect(resolvePushNavigationTarget({ kind: 'ai_question', conversationId: 'conv-2' })).toEqual({
      screen: 'Chat',
      params: { conversationId: 'conv-2' },
    })
    expect(resolvePushNavigationTarget({ kind: 'subagent_task', conversationId: 'conv-3' })).toEqual({
      screen: 'Chat',
      params: { conversationId: 'conv-3' },
    })
  })

  it('审批事件优先跳待决事项，而不是普通会话', () => {
    expect(
      resolvePushNavigationTarget({
        kind: 'task_dispatch',
        event: 'approval',
        conversationId: 'conv-1',
      }),
    ).toEqual({ screen: 'PendingDecisions' })
    expect(
      resolvePushNavigationTarget({
        kind: 'ai_task',
        event: 'approval',
        conversationId: 'conv-1',
      }),
    ).toEqual({ screen: 'PendingDecisions' })
  })

  it('安全告警/系统/自动化/无会话任务进通知中心', () => {
    expect(resolvePushNavigationTarget({ kind: 'security_alert' })).toEqual({
      screen: 'NotificationList',
    })
    expect(resolvePushNavigationTarget({ kind: 'automation' })).toEqual({
      screen: 'NotificationList',
    })
    expect(resolvePushNavigationTarget({ kind: 'ai_task', taskId: 'task-1' })).toEqual({
      screen: 'NotificationList',
    })
    expect(resolvePushNavigationTarget({ kind: 'unknown' })).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
