// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 锁屏隐私口径回归：敏感业务通知不得把真实标题/正文写进系统推送。
 * 站内通知仍保留完整内容，这里只证推送层的替换与标记。
 */
import { describe, expect, it } from 'vitest'
import {
  buildMobilePushMessage,
  isPermanentPushChannelError,
  isSensitiveNotification,
  notificationToMobilePush,
  resolveHuaweiPushCategory,
  SENSITIVE_PUSH_BODY,
} from '../mobile-push-service'

describe('移动推送锁屏隐私', () => {
  it('财务/人事/提现/安全类类型按前缀判定为敏感', () => {
    expect(isSensitiveNotification('hr_leave_approved')).toBe(true)
    expect(isSensitiveNotification('finance_payout')).toBe(true)
    expect(isSensitiveNotification('withdrawal_succeeded')).toBe(true)
    expect(isSensitiveNotification('security_login')).toBe(true)
    expect(isSensitiveNotification('ai_task')).toBe(false)
    expect(isSensitiveNotification(undefined)).toBe(false)
  })

  it('data.sensitive=true 可覆盖普通类型', () => {
    expect(isSensitiveNotification('system', { sensitive: true })).toBe(true)
    expect(isSensitiveNotification('system', { sensitive: false })).toBe(false)
  })

  it('敏感通知的输出标题与正文被通用文案替换，并保留 sensitive 标记', () => {
    const row = {
      id: '00000000-0000-4000-8000-000000000001',
      userId: '00000000-0000-4000-8000-000000000002',
      type: 'finance_payout',
      title: '本月工资 18,600 元已到账',
      content: '银行卡尾号 6688，请查收',
      data: { amount: 18600 },
      createdAt: new Date('2026-11-30T04:00:00Z'),
    }

    const input = notificationToMobilePush(row as never)
    expect(input.sensitive).toBe(true)

    const message = buildMobilePushMessage(input, { channelId: 'msg-default' })
    expect(message.title).toBe('新通知')
    expect(message.body).toBe(SENSITIVE_PUSH_BODY)
    expect(message.title).not.toContain('工资')
    expect(message.body).not.toContain('尾号')
    expect(message.data?.sensitive).toBe(true)
    expect(message.visibility).toBe('private')
  })
})

describe('推送永久无通道判据', () => {
  it('缺通道与 Harmony 鉴权凭据失败都归为永久无通道', () => {
    expect(isPermanentPushChannelError({ provider: 'stub', error: 'push_not_configured' })).toBe(true)
    expect(
      isPermanentPushChannelError({
        provider: 'huawei-harmony',
        error: 'Huawei Harmony access token 获取失败（检查 HarmonyOS 应用 OAuth 凭据）',
      }),
    ).toBe(true)
    expect(
      isPermanentPushChannelError({ provider: 'huawei-harmony', error: 'Huawei Harmony code=80300002: No permission' }),
    ).toBe(false)
    expect(
      isPermanentPushChannelError({ provider: 'huawei-harmony', error: 'The operation was aborted' }),
    ).toBe(false)
  })
})

describe('华为通知自分类', () => {
  it('只给已获批的工作事项与即时聊天业务贴 WORK/IM，其余不标记', () => {
    expect(resolveHuaweiPushCategory('system', { kind: 'task_dispatch' })).toBe('WORK')
    expect(resolveHuaweiPushCategory('system', { kind: 'ai_task' })).toBe('WORK')
    expect(resolveHuaweiPushCategory('system', { kind: 'ai_question' })).toBe('WORK')
    expect(resolveHuaweiPushCategory('system', { kind: 'subagent_task' })).toBe('WORK')
    expect(resolveHuaweiPushCategory('automation', { automationId: 'a1' })).toBe('WORK')
    expect(resolveHuaweiPushCategory('hr_leave_approval', { kind: 'hr_leave_approval' })).toBe(
      'WORK',
    )
    expect(resolveHuaweiPushCategory('system', { kind: 'chat_message' })).toBe('IM')
    expect(resolveHuaweiPushCategory('system', { kind: 'system' })).toBeUndefined()
    expect(resolveHuaweiPushCategory('follow', {})).toBeUndefined()
    expect(resolveHuaweiPushCategory('hr.expense', { action: 'paid' })).toBeUndefined()
    expect(resolveHuaweiPushCategory('edu_fee_reminder', { kind: 'edu_fee_reminder' })).toBeUndefined()
    expect(resolveHuaweiPushCategory(undefined)).toBeUndefined()
  })

  it('任务待审批走到 buildMobilePushMessage 时自动携带 category=WORK', () => {
    const input = notificationToMobilePush({
      id: '00000000-0000-4000-8000-000000000003',
      userId: '00000000-0000-4000-8000-000000000002',
      type: 'system',
      title: '任务等待你审批',
      content: '张老师提交的调课申请等待你确认。',
      data: { kind: 'task_dispatch', event: 'approval', taskId: 't1' },
      createdAt: new Date('2027-01-01T02:00:00Z'),
    } as never)
    const message = buildMobilePushMessage(input, { channelId: 'msg-default' })
    expect(message.category).toBe('WORK')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
