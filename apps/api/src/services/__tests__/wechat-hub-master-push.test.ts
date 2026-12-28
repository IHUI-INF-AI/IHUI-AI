// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 微信总管 · 站内通知推送回归（2026-12-20 立）。
 * 锁死：通知文案拼接、单条/批量都只发已开启且未静音的总管会话、批量只查一次库。
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'

const hoisted = vi.hoisted(() => ({
  select: vi.fn(),
  send: vi.fn(),
  reportEnabled: vi.fn(),
}))

vi.mock('../../db/index.js', () => ({
  dbRead: { select: hoisted.select },
}))

vi.mock('../wechat-hub/manager.js', () => ({
  wechatHubManager: { send: hoisted.send },
}))

vi.mock('../wechat-hub/master-reporting.js', () => ({
  isMasterReportEnabled: hoisted.reportEnabled,
}))

import {
  clipWechatMasterText,
  mergeWechatMasterNotifications,
  notifyWechatApprovalPending,
  pushWechatMasterNotification,
  pushWechatMasterNotifications,
  wechatMasterNotificationText,
} from '../wechat-hub/master-push'

const USER_1 = '11111111-1111-4111-8111-111111111111'
const USER_2 = '22222222-2222-4222-8222-222222222222'

function chain(result: unknown) {
  const node = {
    from: () => node,
    where: () => node,
    limit: () => node,
    then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  }
  return node
}

function accountRow(
  id: string,
  userId: string,
  master?: { enabled?: boolean; notifyChatId?: string; mutedChats?: string[] },
) {
  return { id, userId, metadata: master ? { master } : {} }
}

beforeEach(() => {
  hoisted.select.mockReset()
  hoisted.send.mockReset()
  hoisted.reportEnabled.mockReset()
  hoisted.reportEnabled.mockResolvedValue(true)
  hoisted.send.mockResolvedValue({
    ok: true,
    status: 'delivered',
    platformMessageId: 'out-1',
    reason: null,
    attempts: 1,
    rejectedBy: null,
  })
})

describe('wechatMasterNotificationText', () => {
  it('拼标题和正文，跳过空白项', () => {
    expect(wechatMasterNotificationText({ title: '任务完成', content: '已生成报告' })).toBe(
      '任务完成\n已生成报告',
    )
    expect(wechatMasterNotificationText({ title: '系统通知', content: '   ' })).toBe('系统通知')
    expect(wechatMasterNotificationText({ title: '', content: '正文' })).toBe('正文')
  })

  it('超长文本截断后明确提示去站内看全文，且不超过 4000 字上限', () => {
    const clipped = clipWechatMasterText('长'.repeat(5000))
    expect(clipped.length).toBeLessThanOrEqual(4000)
    expect(clipped).toContain('完整内容请到站内查看')
    expect(clipWechatMasterText('短消息')).toBe('短消息')
  })

  it('同一用户多条通知合并成一条带编号的汇总消息', () => {
    expect(mergeWechatMasterNotifications(['预算告警\n已用 90%', '任务完成'])).toBe(
      '【合并通知】共 2 条\n\n1. 预算告警\n已用 90%\n\n2. 任务完成',
    )
    expect(mergeWechatMasterNotifications(['单条'])).toBe('单条')
    expect(mergeWechatMasterNotifications([])).toBe('')
  })
})

describe('pushWechatMasterNotification（单条）', () => {
  it('只推到已开启且收件会话未静音的账号', async () => {
    hoisted.select.mockReturnValue(
      chain([
        accountRow('acc-1', USER_1, {
          enabled: true,
          notifyChatId: 'wxid_boss',
          mutedChats: [],
        }),
        accountRow('acc-2', USER_1, {
          enabled: false,
          notifyChatId: 'wxid_boss',
          mutedChats: [],
        }),
        accountRow('acc-3', USER_1, {
          enabled: true,
          notifyChatId: 'wxid_boss',
          mutedChats: ['wxid_boss'],
        }),
      ]),
    )

    const result = await pushWechatMasterNotification({
      userId: USER_1,
      title: '审批提醒',
      content: '请确认',
    })

    expect(result).toEqual({ attempted: 1, sent: 1 })
    expect(hoisted.send).toHaveBeenCalledTimes(1)
    expect(hoisted.send).toHaveBeenCalledWith(USER_1, {
      accountId: 'acc-1',
      target: 'wxid_boss',
      kind: 'text',
      text: '审批提醒\n请确认',
    })
  })

  it('该类汇报关闭时直接静音，不查账号也不发送', async () => {
    hoisted.reportEnabled.mockResolvedValueOnce(false)

    const result = await pushWechatMasterNotification({
      userId: USER_1,
      title: '每日 AI 资讯',
      content: '摘要',
    })

    expect(result).toEqual({ attempted: 0, sent: 0, suppressed: true })
    expect(hoisted.reportEnabled).toHaveBeenCalledWith(USER_1, 'siteNotice')
    expect(hoisted.select).not.toHaveBeenCalled()
    expect(hoisted.send).not.toHaveBeenCalled()
  })
})

describe('notifyWechatApprovalPending', () => {
  it('走审批提醒分类（免打扰时段仍可送达）', async () => {
    hoisted.select.mockReturnValue(chain([]))
    await notifyWechatApprovalPending(USER_1, {
      approvalId: 'abcdef12-3456-7890-abcd-ef1234567890',
      action: 'purge',
      definitionName: '测试智能体',
    })
    expect(hoisted.reportEnabled).toHaveBeenCalledWith(USER_1, 'approval')
  })
})

describe('pushWechatMasterNotifications（批量）', () => {
  it('一次查库并按用户匹配，未开启/静音/无收件会话都跳过', async () => {
    hoisted.select.mockReturnValue(
      chain([
        accountRow('acc-1', USER_1, {
          enabled: true,
          notifyChatId: 'wxid_boss',
          mutedChats: [],
        }),
        accountRow('acc-2', USER_2, {
          enabled: true,
          notifyChatId: 'wxid_other',
          mutedChats: ['wxid_other'],
        }),
        accountRow('acc-3', 'user-3', {
          enabled: true,
          notifyChatId: 'wxid_three',
          mutedChats: [],
        }),
        accountRow('acc-4', USER_2, { enabled: true }),
      ]),
    )

    const result = await pushWechatMasterNotifications([
      { userId: USER_1, title: '预算告警', content: '已用 90%' },
      { userId: USER_2, title: '登录异常', content: '异地登录' },
    ])

    expect(result).toEqual({ attempted: 1, sent: 1 })
    expect(hoisted.select).toHaveBeenCalledTimes(1)
    expect(hoisted.send).toHaveBeenCalledTimes(1)
    expect(hoisted.send).toHaveBeenCalledWith(USER_1, {
      accountId: 'acc-1',
      target: 'wxid_boss',
      kind: 'text',
      text: '预算告警\n已用 90%',
    })
  })

  it('同一用户的多条通知只发一条合并汇总，减少刷屏与额度消耗', async () => {
    hoisted.select.mockReturnValue(
      chain([
        accountRow('acc-1', USER_1, {
          enabled: true,
          notifyChatId: 'wxid_boss',
          mutedChats: [],
        }),
      ]),
    )

    const result = await pushWechatMasterNotifications([
      { userId: USER_1, title: '预算告警', content: '已用 90%' },
      { userId: USER_1, title: '任务完成', content: '日报已生成' },
      { userId: USER_1, title: '登录异常', content: '异地登录' },
    ])

    expect(result).toEqual({ attempted: 1, sent: 1 })
    expect(hoisted.send).toHaveBeenCalledTimes(1)
    const sentText = hoisted.send.mock.calls[0]?.[1]?.text ?? ''
    expect(sentText).toContain('【合并通知】共 3 条')
    expect(sentText).toContain('预算告警')
    expect(sentText).toContain('任务完成')
    expect(sentText).toContain('登录异常')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
