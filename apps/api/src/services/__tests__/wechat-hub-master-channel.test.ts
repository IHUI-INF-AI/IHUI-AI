// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管微信通道回归（2026-12-20 立）。
 * 锁死五条底线：
 *  1. 没开启接管、没绑定、群聊、非文本 ⇒ 一律放回原自动回复（返回 false）；
 *  2. 绑定键与 im-gateway / im_bridge / master_notify 同一份约定；
 *  3. 接管中普通文本写入 im:inbound:<userId>:wechat_hub 队列（chatId = accountId:chatId）；
 *  4. 微信「确认/拒绝 <编号>」只认本人 pending 审批，且必须带上 definitionName；
 *  5. /master on/off 自己回执、不把命令再塞给总管对话。
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { WechatSendInput, WechatSendResult } from '@ihui/types'

const hoisted = vi.hoisted(() => ({
  select: vi.fn(),
  updateSet: vi.fn(),
  approveApproval: vi.fn(),
  rejectApproval: vi.fn(),
  broadcast: vi.fn(),
  enqueue: vi.fn(),
  readPrefs: vi.fn(),
  writePrefs: vi.fn(),
}))

vi.mock('../wechat-hub/master-reporting.js', () => ({
  isHhMm: (value: unknown) => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value),
  MASTER_REPORT_CATEGORIES: [
    'dailyNews',
    'approval',
    'publish',
    'keepalive',
    'scheduled',
    'automation',
    'execution',
    'siteNotice',
  ],
  readMasterReportingPrefs: hoisted.readPrefs,
  writeMasterReportingPrefs: hoisted.writePrefs,
}))

vi.mock('../../db/index.js', () => ({
  db: {
    update: () => ({
      set: (values: unknown) => {
        hoisted.updateSet(values)
        return { where: async () => undefined }
      },
    }),
  },
  dbRead: { select: hoisted.select },
}))

vi.mock('../im-inbound-queue.js', () => ({ enqueueImInbound: hoisted.enqueue }))

vi.mock('../agent-registry-approval-service.js', () => ({
  approveApproval: hoisted.approveApproval,
  rejectApproval: hoisted.rejectApproval,
}))

vi.mock('../agent-registry-invalidation.js', () => ({
  broadcastAgentRegistryChange: hoisted.broadcast,
  snapshotVersionFromUpdatedAt: () => 123,
}))

import {
  handleWechatHubMasterInbound,
  parseWechatApprovalCommand,
  parseWechatHubChatId,
  readWechatMasterSettings,
  wechatHubChatId,
  wechatHubMasterBindingKey,
} from '../wechat-hub/master-channel'
import type { WechatInboundEvent } from '../wechat-hub/types'

const USER_ID = '11111111-1111-4111-8111-111111111111'
const ACCOUNT_ID = '22222222-2222-4222-8222-222222222222'
const APPROVAL_ID = 'abcdef12-3456-4789-8abc-def012345678'

function chain(result: unknown) {
  const node = {
    from: () => node,
    where: () => node,
    orderBy: () => node,
    limit: () => node,
    then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  }
  return node
}

function event(overrides: Partial<WechatInboundEvent> = {}): WechatInboundEvent {
  return {
    platformMessageId: 'pmsg-1',
    platformChatId: 'wxid_boss',
    conversationKind: 'private',
    senderId: 'wxid_boss',
    senderName: '李总',
    kind: 'text',
    content: '查一下今天的运行状态',
    sentAt: new Date('2026-12-20T02:00:00.000Z'),
    ...overrides,
  } as WechatInboundEvent
}

class FakeRedis {
  store = new Map<string, string>()
  async get(key: string): Promise<string | null> {
    return this.store.get(key) ?? null
  }
  async set(key: string, value: string): Promise<'OK'> {
    this.store.set(key, value)
    return 'OK'
  }
  async del(key: string): Promise<number> {
    return this.store.delete(key) ? 1 : 0
  }
}

const send = vi.fn(async (_userId: string, _input: WechatSendInput): Promise<WechatSendResult> => ({
  ok: true,
  status: 'delivered',
  platformMessageId: 'out-1',
  reason: null,
  attempts: 1,
  rejectedBy: null,
}))

function accountRow(master: Record<string, unknown> | undefined) {
  return {
    userId: USER_ID,
    metadata: master ? { master } : {},
  }
}

const defaultPrefs = () => ({
  categories: {
    dailyNews: true,
    approval: true,
    publish: true,
    keepalive: true,
    scheduled: true,
    automation: true,
    execution: true,
    siteNotice: true,
  },
  quietHoursEnabled: false,
  quietStart: '22:00',
  quietEnd: '08:00',
  personalWechatTime: '21:00',
})

beforeEach(() => {
  hoisted.select.mockReset()
  hoisted.updateSet.mockReset()
  hoisted.approveApproval.mockReset()
  hoisted.rejectApproval.mockReset()
  hoisted.broadcast.mockReset()
  hoisted.enqueue.mockReset()
  hoisted.enqueue.mockResolvedValue({ queued: true })
  hoisted.select.mockReturnValue(chain([accountRow({ enabled: true, notifyChatId: 'wxid_boss' })]))
  send.mockClear()
  hoisted.readPrefs.mockReset()
  hoisted.writePrefs.mockReset()
  hoisted.readPrefs.mockResolvedValue(defaultPrefs())
  hoisted.writePrefs.mockImplementation(
    async (_userId: string, patch: Record<string, unknown>) => ({
      ...defaultPrefs(),
      ...patch,
      categories: { ...defaultPrefs().categories, ...((patch.categories as object) ?? {}) },
    }),
  )
})

describe('总管微信通道纯函数', () => {
  it('绑定键与 im_bridge / master_notify 同源', () => {
    expect(wechatHubMasterBindingKey(USER_ID, ACCOUNT_ID, 'wxid_boss')).toBe(
      `im:master:bind:${USER_ID}:wechat_hub:${ACCOUNT_ID}:wxid_boss`,
    )
  })

  it('出站 chatId 按第一个冒号切回 accountId 与会话', () => {
    const chatId = wechatHubChatId(ACCOUNT_ID, 'room:123')
    expect(chatId).toBe(`${ACCOUNT_ID}:room:123`)
    expect(parseWechatHubChatId(chatId)).toEqual({ accountId: ACCOUNT_ID, target: 'room:123' })
    expect(parseWechatHubChatId('没有冒号')).toBeNull()
  })

  it('审批快捷回复识别确认/拒绝，不接受日常聊天误伤', () => {
    expect(parseWechatApprovalCommand('确认 abcdef12')).toEqual({
      decision: 'approve',
      code: 'abcdef12',
    })
    expect(parseWechatApprovalCommand('拒绝 ABCDEF12')).toEqual({
      decision: 'reject',
      code: 'abcdef12',
    })
    expect(parseWechatApprovalCommand('批准 1234')).toEqual({
      decision: 'approve',
      code: '1234',
    })
    expect(parseWechatApprovalCommand('确认一下明天开会')).toBeNull()
    expect(parseWechatApprovalCommand('确认 ab')).toBeNull()
  })

  it('metadata.master 缺省按未开启、未静音处理', () => {
    expect(readWechatMasterSettings(undefined)).toEqual({ enabled: false, mutedChats: [] })
    expect(readWechatMasterSettings({ master: { enabled: true } }).enabled).toBe(true)
    expect(
      readWechatMasterSettings({
        master: { enabled: true, notifyChatId: 'chat-1', mutedChats: ['chat-2', 'chat-2'] },
      }),
    ).toEqual({ enabled: true, notifyChatId: 'chat-1', mutedChats: ['chat-2'] })
  })
})

describe('handleWechatHubMasterInbound', () => {
  it('未开启接管且未绑定：放回原自动回复', async () => {
    hoisted.select.mockReturnValue(chain([accountRow({ enabled: false })]))
    const redis = new FakeRedis()
    const handled = await handleWechatHubMasterInbound(ACCOUNT_ID, event(), { redis, send })
    expect(handled).toBe(false)
    expect(send).not.toHaveBeenCalled()
    expect(hoisted.enqueue).not.toHaveBeenCalled()
  })

  it('群聊或非文本不接总管', async () => {
    const redis = new FakeRedis()
    expect(
      await handleWechatHubMasterInbound(ACCOUNT_ID, event({ conversationKind: 'group' }), {
        redis,
        send,
      }),
    ).toBe(false)
    expect(
      await handleWechatHubMasterInbound(ACCOUNT_ID, event({ kind: 'image' }), { redis, send }),
    ).toBe(false)
    expect(hoisted.enqueue).not.toHaveBeenCalled()
  })

  it('接管中：补绑定键、记收件会话、写入 wechat_hub 入站队列', async () => {
    const redis = new FakeRedis()
    const handled = await handleWechatHubMasterInbound(ACCOUNT_ID, event(), { redis, send })
    expect(handled).toBe(true)
    const key = wechatHubMasterBindingKey(USER_ID, ACCOUNT_ID, 'wxid_boss')
    expect(await redis.get(key)).toBe('1')
    expect(hoisted.enqueue).toHaveBeenCalledTimes(1)
    const [r, uid, platform, inbound] = hoisted.enqueue.mock.calls[0]!
    expect(r).toBe(redis)
    expect(uid).toBe(USER_ID)
    expect(platform).toBe('wechat_hub')
    expect(inbound.chatId).toBe(`${ACCOUNT_ID}:wxid_boss`)
    expect(inbound.text).toBe('查一下今天的运行状态')
    expect(inbound.isGroup).toBe(false)
    // 已在绑定会话里：只补绑定键并入队，不重复改写收件会话，也不被其他会话覆盖
    expect(hoisted.updateSet).not.toHaveBeenCalled()
    expect(hoisted.enqueue).toHaveBeenCalledTimes(1)
  })

  it('账号开关已关：即使 Redis 里还留着旧绑定键也不接手', async () => {
    const redis = new FakeRedis()
    hoisted.select.mockReturnValue(chain([accountRow({ enabled: false })]))
    await redis.set(wechatHubMasterBindingKey(USER_ID, ACCOUNT_ID, 'wxid_boss'), '1')
    const handled = await handleWechatHubMasterInbound(ACCOUNT_ID, event(), { redis, send })
    expect(handled).toBe(false)
    expect(hoisted.enqueue).not.toHaveBeenCalled()
  })

  it('账号开关关闭时在微信里发 /master：顺带打开账号开关并绑定成功', async () => {
    const redis = new FakeRedis()
    hoisted.select.mockReturnValue(chain([accountRow({ enabled: false })]))
    const handled = await handleWechatHubMasterInbound(ACCOUNT_ID, event({ content: '/master' }), {
      redis,
      send,
    })
    expect(handled).toBe(true)
    expect(await redis.get(wechatHubMasterBindingKey(USER_ID, ACCOUNT_ID, 'wxid_boss'))).toBe('1')
    const written = hoisted.updateSet.mock.calls[0]![0] as { metadata: Record<string, unknown> }
    expect(written.metadata.master).toMatchObject({ enabled: true, notifyChatId: 'wxid_boss' })
    expect(hoisted.enqueue).not.toHaveBeenCalled()
  })

  it('入队失败：明确回执「队列不可用」而不是静默吞消息', async () => {
    const redis = new FakeRedis()
    hoisted.enqueue.mockResolvedValue({ queued: false, reason: 'Redis 未就绪' })
    const handled = await handleWechatHubMasterInbound(ACCOUNT_ID, event(), { redis, send })
    expect(handled).toBe(true)
    expect(send).toHaveBeenCalledTimes(1)
    const text = send.mock.calls[0]![1].text ?? ''
    expect(text).toContain('队列不可用')
  })

  it('/master off：删绑定、静音本会话、清掉本会话的收件指针并回执', async () => {
    const redis = new FakeRedis()
    hoisted.select.mockReturnValue(
      chain([accountRow({ enabled: true, notifyChatId: 'wxid_boss', mutedChats: [] })]),
    )
    await redis.set(wechatHubMasterBindingKey(USER_ID, ACCOUNT_ID, 'wxid_boss'), '1')
    const handled = await handleWechatHubMasterInbound(
      ACCOUNT_ID,
      event({ content: '/master off' }),
      { redis, send },
    )
    expect(handled).toBe(true)
    expect(await redis.get(wechatHubMasterBindingKey(USER_ID, ACCOUNT_ID, 'wxid_boss'))).toBeNull()
    expect(hoisted.enqueue).not.toHaveBeenCalled()
    expect(send.mock.calls[0]![1].text).toContain('已退出 AI 总管')
    const written = hoisted.updateSet.mock.calls[0]![0] as { metadata: Record<string, unknown> }
    expect(written.metadata.master).toMatchObject({ enabled: true, mutedChats: ['wxid_boss'] })
    expect('notifyChatId' in (written.metadata.master as Record<string, unknown>)).toBe(false)
  })

  it('/master：写绑定、取消静音、记收件会话并回执，不把命令塞给总管', async () => {
    const redis = new FakeRedis()
    hoisted.select.mockReturnValue(
      chain([accountRow({ enabled: true, mutedChats: ['wxid_boss', 'other'] })]),
    )
    const handled = await handleWechatHubMasterInbound(ACCOUNT_ID, event({ content: '/master' }), {
      redis,
      send,
    })
    expect(handled).toBe(true)
    expect(await redis.get(wechatHubMasterBindingKey(USER_ID, ACCOUNT_ID, 'wxid_boss'))).toBe('1')
    expect(hoisted.enqueue).not.toHaveBeenCalled()
    expect(send.mock.calls[0]![1].text).toContain('已接入 AI 总管')
    const written = hoisted.updateSet.mock.calls[0]![0] as { metadata: Record<string, unknown> }
    expect(written.metadata.master).toMatchObject({
      enabled: true,
      notifyChatId: 'wxid_boss',
      mutedChats: ['other'],
    })
    expect(written.metadata.allowedTargets).toEqual(['wxid_boss'])
  })

  it('静音会话且未绑定：普通文本放回原自动回复', async () => {
    const redis = new FakeRedis()
    hoisted.select.mockReturnValue(
      chain([accountRow({ enabled: true, mutedChats: ['wxid_boss'] })]),
    )
    const handled = await handleWechatHubMasterInbound(ACCOUNT_ID, event(), { redis, send })
    expect(handled).toBe(false)
    expect(hoisted.enqueue).not.toHaveBeenCalled()
  })

  it('接管中回复「确认 <编号>」：按本人 pending 审批调用 approveApproval 并回执', async () => {
    hoisted.select
      .mockReturnValueOnce(chain([accountRow({ enabled: true, notifyChatId: 'wxid_boss' })]))
      .mockReturnValueOnce(
        chain([
          {
            id: APPROVAL_ID,
            action: 'delete',
            status: 'pending',
            definitionId: 'def-1',
            definitionName: '周报助手',
            expiresAt: new Date(Date.now() + 60_000),
          },
        ]),
      )
      .mockReturnValueOnce(chain([{ roleId: 2 }]))
    hoisted.approveApproval.mockResolvedValue({
      approval: { id: APPROVAL_ID },
      definition: { id: 'def-1', updatedAt: new Date('2026-12-20T02:00:00.000Z') },
      auditId: 'audit-1',
    })
    const redis = new FakeRedis()
    const handled = await handleWechatHubMasterInbound(
      ACCOUNT_ID,
      event({ content: '确认 abcdef12' }),
      { redis, send },
    )
    expect(handled).toBe(true)
    expect(hoisted.approveApproval).toHaveBeenCalledWith(
      { userId: USER_ID, roleId: 2 },
      APPROVAL_ID,
      '周报助手',
      '微信确认',
    )
    expect(hoisted.broadcast).toHaveBeenCalledTimes(1)
    expect(hoisted.enqueue).not.toHaveBeenCalled()
    expect(send.mock.calls[0]![1].text).toContain('已批准')
    expect(send.mock.calls[0]![1].text).toContain('周报助手')
  })

  it('接管中回复「拒绝 <编号>」：调用 rejectApproval 并回执', async () => {
    hoisted.select
      .mockReturnValueOnce(chain([accountRow({ enabled: true, notifyChatId: 'wxid_boss' })]))
      .mockReturnValueOnce(
        chain([
          {
            id: APPROVAL_ID,
            action: 'purge',
            status: 'pending',
            definitionId: 'def-1',
            definitionName: '周报助手',
            expiresAt: new Date(Date.now() + 60_000),
          },
        ]),
      )
      .mockReturnValueOnce(chain([{ roleId: 1 }]))
    hoisted.rejectApproval.mockResolvedValue({ id: APPROVAL_ID })
    const redis = new FakeRedis()
    const handled = await handleWechatHubMasterInbound(
      ACCOUNT_ID,
      event({ content: '拒绝 abcdef12' }),
      { redis, send },
    )
    expect(handled).toBe(true)
    expect(hoisted.rejectApproval).toHaveBeenCalledWith(
      { userId: USER_ID, roleId: 1 },
      APPROVAL_ID,
      '微信驳回',
    )
    expect(send.mock.calls[0]![1].text).toContain('已驳回')
    expect(hoisted.enqueue).not.toHaveBeenCalled()
  })

  it('审批号找不到或已过期：给明确回执，不调用审批服务', async () => {
    hoisted.select.mockReturnValueOnce(chain([accountRow({ enabled: true, notifyChatId: 'wxid_boss' })])).mockReturnValueOnce(
      chain([
        {
          id: APPROVAL_ID,
          action: 'delete',
          status: 'pending',
          definitionId: 'def-1',
          definitionName: '周报助手',
          expiresAt: new Date(Date.now() - 60_000),
        },
      ]),
    )
    const redis = new FakeRedis()
    await handleWechatHubMasterInbound(ACCOUNT_ID, event({ content: '确认 deadbeef' }), {
      redis,
      send,
    })
    expect(send.mock.calls[0]![1].text).toContain('没找到')

    hoisted.select.mockReturnValueOnce(chain([accountRow({ enabled: true, notifyChatId: 'wxid_boss' })])).mockReturnValueOnce(
      chain([
        {
          id: APPROVAL_ID,
          action: 'delete',
          status: 'pending',
          definitionId: 'def-1',
          definitionName: '周报助手',
          expiresAt: new Date(Date.now() - 60_000),
        },
      ]),
    )
    await handleWechatHubMasterInbound(ACCOUNT_ID, event({ content: '确认 abcdef12' }), {
      redis,
      send,
    })
    expect(send.mock.calls[1]![1]!.text).toContain('已过期')
    expect(hoisted.approveApproval).not.toHaveBeenCalled()
    expect(hoisted.enqueue).not.toHaveBeenCalled()
  })

  it('接管中发「/汇报」：回执 8 类开关与免打扰摘要，不塞给总管', async () => {
    const redis = new FakeRedis()
    const handled = await handleWechatHubMasterInbound(ACCOUNT_ID, event({ content: '/汇报' }), {
      redis,
      send,
    })
    expect(handled).toBe(true)
    expect(hoisted.enqueue).not.toHaveBeenCalled()
    expect(hoisted.readPrefs).toHaveBeenCalledWith(USER_ID, { fresh: true })
    const reply = send.mock.calls[0]!?.[1]?.text ?? ''
    expect(reply).toContain('【总管汇报设置】')
    expect(reply).toContain('每日 AI 资讯：开启')
    expect(reply).toContain('免打扰：关闭')
  })

  it('「/汇报 关 资讯」：按中文别名关闭每日资讯并回执，不写自然语言对话', async () => {
    const redis = new FakeRedis()
    const handled = await handleWechatHubMasterInbound(
      ACCOUNT_ID,
      event({ content: '/汇报 关 资讯' }),
      { redis, send },
    )
    expect(handled).toBe(true)
    expect(hoisted.writePrefs).toHaveBeenCalledWith(USER_ID, {
      categories: { dailyNews: false },
    })
    expect(send.mock.calls[0]!?.[1]?.text).toContain('已关闭「每日 AI 资讯」')
    expect(hoisted.enqueue).not.toHaveBeenCalled()
  })

  it('「/汇报 开 每日 AI 资讯」：面板完整分类名（含空格）也能识别', async () => {
    const redis = new FakeRedis()
    const handled = await handleWechatHubMasterInbound(
      ACCOUNT_ID,
      event({ content: '/汇报 开 每日 AI 资讯' }),
      { redis, send },
    )
    expect(handled).toBe(true)
    expect(hoisted.writePrefs).toHaveBeenCalledWith(USER_ID, {
      categories: { dailyNews: true },
    })
    expect(send.mock.calls[0]!?.[1]?.text).toContain('已开启「每日 AI 资讯」')
  })

  it('「/汇报 免打扰 22:30-7:00」：补零并开启免打扰', async () => {
    const redis = new FakeRedis()
    const handled = await handleWechatHubMasterInbound(
      ACCOUNT_ID,
      event({ content: '/汇报 免打扰 22:30-7:00' }),
      { redis, send },
    )
    expect(handled).toBe(true)
    expect(hoisted.writePrefs).toHaveBeenCalledWith(USER_ID, {
      quietHoursEnabled: true,
      quietStart: '22:30',
      quietEnd: '07:00',
    })
    expect(send.mock.calls[0]!?.[1]?.text).toContain('22:30–07:00')
  })

  it('「/汇报 免打扰 关」：关闭免打扰', async () => {
    const redis = new FakeRedis()
    const handled = await handleWechatHubMasterInbound(
      ACCOUNT_ID,
      event({ content: '/汇报 免打扰 关' }),
      { redis, send },
    )
    expect(handled).toBe(true)
    expect(hoisted.writePrefs).toHaveBeenCalledWith(USER_ID, { quietHoursEnabled: false })
    expect(send.mock.calls[0]!?.[1]?.text).toContain('免打扰已关闭')
  })

  it('「/汇报 时间 23:15」：修改个人微信日报时间并回执', async () => {
    const redis = new FakeRedis()
    hoisted.writePrefs.mockResolvedValueOnce({ ...defaultPrefs(), personalWechatTime: '23:15' })
    const handled = await handleWechatHubMasterInbound(
      ACCOUNT_ID,
      event({ content: '/汇报 时间 23:15' }),
      { redis, send },
    )
    expect(handled).toBe(true)
    expect(hoisted.writePrefs).toHaveBeenCalledWith(USER_ID, { personalWechatTime: '23:15' })
    expect(send.mock.calls[0]!?.[1]?.text).toContain('23:15')
    expect(hoisted.enqueue).not.toHaveBeenCalled()
  })

  it('「/帮助」：返回微信指令清单，不进入总管对话', async () => {
    const redis = new FakeRedis()
    const handled = await handleWechatHubMasterInbound(
      ACCOUNT_ID,
      event({ content: '/帮助' }),
      { redis, send },
    )
    expect(handled).toBe(true)
    const reply = send.mock.calls[0]!?.[1]?.text ?? ''
    expect(reply).toContain('确认 <编号>')
    expect(reply).toContain('/汇报 时间')
    expect(hoisted.enqueue).not.toHaveBeenCalled()
  })

  it('未绑定时普通文本不自动抢绑，也不进总管', async () => {
    const redis = new FakeRedis()
    hoisted.select.mockReturnValue(chain([accountRow({ enabled: true })]))
    const handled = await handleWechatHubMasterInbound(ACCOUNT_ID, event(), { redis, send })
    expect(handled).toBe(false)
    expect(hoisted.updateSet).not.toHaveBeenCalled()
    expect(hoisted.enqueue).not.toHaveBeenCalled()
    expect(send).not.toHaveBeenCalled()
  })

  it('已绑定其他会话时普通文本不接管，不改写收件会话', async () => {
    const redis = new FakeRedis()
    hoisted.select.mockReturnValue(
      chain([accountRow({ enabled: true, notifyChatId: 'wxid_boss' })]),
    )
    const handled = await handleWechatHubMasterInbound(
      ACCOUNT_ID,
      event({ platformChatId: 'wxid_other', senderId: 'wxid_other', content: '帮我把文件删了' }),
      { redis, send },
    )
    expect(handled).toBe(false)
    expect(hoisted.updateSet).not.toHaveBeenCalled()
    expect(hoisted.enqueue).not.toHaveBeenCalled()
    expect(send).not.toHaveBeenCalled()
  })

  it('已绑定其他会话时别的私聊发 /master 或 /master off 一律拒绝', async () => {
    const redis = new FakeRedis()
    hoisted.select.mockReturnValue(
      chain([accountRow({ enabled: true, notifyChatId: 'wxid_boss' })]),
    )
    const onHandled = await handleWechatHubMasterInbound(
      ACCOUNT_ID,
      event({ platformChatId: 'wxid_other', senderId: 'wxid_other', content: '/master' }),
      { redis, send },
    )
    expect(onHandled).toBe(true)
    expect(send.mock.calls[0]!?.[1]?.text).toContain('已绑定到另一个微信会话')
    expect(await redis.get(wechatHubMasterBindingKey(USER_ID, ACCOUNT_ID, 'wxid_other'))).toBeNull()
    expect(hoisted.updateSet).not.toHaveBeenCalled()

    const offHandled = await handleWechatHubMasterInbound(
      ACCOUNT_ID,
      event({ platformChatId: 'wxid_other', senderId: 'wxid_other', content: '/master off' }),
      { redis, send },
    )
    expect(offHandled).toBe(true)
    expect(send.mock.calls[1]?.[1]?.text).toContain('不是这个微信总管绑定的收件会话')
    expect(hoisted.updateSet).not.toHaveBeenCalled()
  })
})
