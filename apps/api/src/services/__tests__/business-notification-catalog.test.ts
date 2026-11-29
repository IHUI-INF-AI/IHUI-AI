// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  BUSINESS_NOTIFICATION_KINDS,
  EVENT_CATALOG,
  buildAiQuestionNotification,
  buildDeviceTaskNotification,
  buildDispatchTaskNotification,
  buildSubagentTaskNotification,
  clipText,
} from '../business-notification-catalog.js'

const taskBase = {
  taskId: 'task-1',
  attempt: 2,
  conversationId: 'conv-1',
  messageId: 'msg-1',
  deviceName: 'iPhone 15',
  taskPayload: { prompt: '把本周销售报表导出为 Excel' },
}

describe('business-notification-catalog', () => {
  it('事件目录的 kind+event 唯一，且覆盖所有业务类型', () => {
    const keys = EVENT_CATALOG.map((item) => `${item.kind}:${item.event}`)
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys).toEqual(
      expect.arrayContaining([
        'ai_task:completed',
        'ai_task:failed',
        'ai_task:approval',
        'ai_question:asked',
        'task_dispatch:assigned',
        'task_dispatch:completed',
        'task_dispatch:failed',
        'task_dispatch:approval',
        'subagent_task:completed',
        'subagent_task:failed',
      ]),
    )
  })

  it('设备任务完成通知带会话/消息深链，并按 attempt 隔离幂等键', () => {
    const notification = buildDeviceTaskNotification('completed', taskBase)
    expect(notification.title).toBe('AI 任务已完成')
    expect(notification.content).toContain('把本周销售报表导出为 Excel')
    expect(notification.content).toContain('iPhone 15')
    expect(notification.data).toMatchObject({
      kind: BUSINESS_NOTIFICATION_KINDS.AI_TASK,
      event: 'completed',
      taskId: 'task-1',
      conversationId: 'conv-1',
      messageId: 'msg-1',
      clickUrl: 'https://www.aizhs.top/chat?conversationId=conv-1&messageId=msg-1',
    })
    expect(notification.idempotencyKey).toBe('device-task:task-1:2:completed')
    expect(
      buildDeviceTaskNotification('completed', { ...taskBase, attempt: 3 }).idempotencyKey,
    ).toBe('device-task:task-1:3:completed')
  })

  it('审批与失败/取消分别有独立文案和事件值', () => {
    const approval = buildDeviceTaskNotification('approval', taskBase)
    expect(approval.title).toBe('AI 任务等待你审批')
    expect(approval.data.event).toBe('approval')
    expect(approval.idempotencyKey).toBe('device-task:task-1:2:approval')

    const failed = buildDeviceTaskNotification('failed', { ...taskBase, error: '磁盘空间不足' })
    expect(failed.title).toBe('AI 任务执行失败')
    expect(failed.content).toContain('磁盘空间不足')

    const cancelled = buildDeviceTaskNotification('failed', { ...taskBase, cancelled: true })
    expect(cancelled.title).toBe('AI 任务已取消')
    expect(cancelled.data.cancelled).toBe(true)
  })

  it('AI 提问通知保留 conversationId / questionId 坐标', () => {
    const notification = buildAiQuestionNotification({
      conversationId: 'conv-1',
      questionId: 'q-1',
      prompt: '请选择要使用的报表模板',
    })
    expect(notification.data).toMatchObject({
      kind: BUSINESS_NOTIFICATION_KINDS.AI_QUESTION,
      conversationId: 'conv-1',
      questionId: 'q-1',
      clickUrl: 'https://www.aizhs.top/chat?conversationId=conv-1',
    })
    expect(notification.idempotencyKey).toBe('ai-question:conv-1:q-1')
  })

  it('派发任务与子任务终态各自生成稳定幂等键', () => {
    const assigned = buildDispatchTaskNotification('assigned', {
      taskId: 'task-2',
      conversationId: 'conv-2',
      title: '整理客户回访记录',
    })
    expect(assigned.title).toBe('新任务待处理')
    expect(assigned.data.kind).toBe(BUSINESS_NOTIFICATION_KINDS.TASK_DISPATCH)
    expect(assigned.idempotencyKey).toBe('dispatch-task:task-2:assigned')

    const failed = buildSubagentTaskNotification('failed', {
      taskId: 'sub-1',
      name: '同类产品价格核对',
      error: '目标网页无法访问',
    })
    expect(failed.title).toBe('子任务执行失败')
    expect(failed.data.kind).toBe(BUSINESS_NOTIFICATION_KINDS.SUBAGENT_TASK)
    expect(failed.idempotencyKey).toBe('subagent-task:sub-1:failed')

    const cancelled = buildDispatchTaskNotification('failed', {
      taskId: 'task-3',
      title: '发送月度账单',
      cancelled: true,
    })
    expect(cancelled.title).toBe('任务已取消')
    expect(cancelled.content).toContain('已取消')
    expect(cancelled.data.event).toBe('failed')
  })

  it('clipText 压平换行并截断超长文本', () => {
    expect(clipText('第一行\n第二行', 20)).toBe('第一行 第二行')
    expect(clipText('x'.repeat(130))).toHaveLength(121)
    expect(clipText(undefined)).toBe('')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
