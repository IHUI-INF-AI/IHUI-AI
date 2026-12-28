// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '../../errors/AppError'

const hoisted = vi.hoisted(() => {
  const store = new Map<string, { key: string; value: string | null; updatedAt: Date }>()
  const composite = (userId: string, group: string, key: string) => `${userId}|${group}|${key}`
  return {
    store,
    composite,
    find: vi.fn(),
    upsert: vi.fn(),
    remove: vi.fn(),
    readPrefs: vi.fn(),
  }
})

vi.mock('../../db/user-preferences-queries.js', () => ({
  USER_PREFERENCE_GROUPS: { personalWechat: 'personal_wechat', masterReporting: 'master_reporting' },
  findUserPreferences: hoisted.find,
  upsertUserPreference: hoisted.upsert,
  deleteUserPreference: hoisted.remove,
}))

vi.mock('../wechat-hub/master-reporting.js', () => ({
  readMasterReportingPrefs: hoisted.readPrefs,
}))

vi.mock('../../db/index.js', () => ({
  dbRead: {
    select: () => ({
      from: () => ({
        where: async () => [],
      }),
    }),
  },
}))

import {
  assertReportDateAllowed,
  buildPersonalWechatToken,
  createPersonalWechatBinding,
  evaluateWechatKeepalive,
  getPersonalWechatStatus,
  isHelperSeenRecently,
  isHelperVersionOutdated,
  normalizeDateLabel,
  parsePersonalWechatToken,
  personalWechatReportSchema,
  PERSONAL_WECHAT_HELPER_LATEST_VERSION,
  recordPersonalWechatHelperTelemetry,
  renderHelperInstallScript,
  revokePersonalWechatBinding,
  sanitizePersonalWechatReportPayload,
  storePersonalWechatReport,
  tokenMatchesHash,
} from '../wechat-hub/personal-secretary'

const USER = '11111111-1111-4111-8111-111111111111'

function rowsFor(userId: string, group: string) {
  return [...hoisted.store.entries()]
    .filter(([key]) => key.startsWith(`${userId}|${group}|`))
    .map(([key, row]) => ({
      key: key.slice(`${userId}|${group}|`.length),
      value: row.value,
      updatedAt: row.updatedAt,
    }))
    .sort((a, b) => a.key.localeCompare(b.key))
}

function samplePayload(dateLabel = '2026-12-21') {
  return {
    ok: true as const,
    date: dateLabel,
    generatedAt: 1797840000,
    self: 'wxid_secret_self',
    transfers: {
      inbound: [
        {
          transferId: 't1',
          direction: 'inbound',
          counterparty: '媳妇',
          amount: '2000.00',
          memo: '家用',
          time: 1797750000,
          status: 'accepted',
          acceptedAt: 1797750100,
        },
      ],
      outbound: [],
      inboundTotals: {
        count: 1,
        total: '2000.00',
        acceptedCount: 1,
        acceptedTotal: '2000.00',
        pendingCount: 0,
        pendingTotal: '0.00',
        expiredCount: 0,
      },
      outboundTotals: { count: 0, total: '0.00' },
    },
    groups: {
      totalGroups: 3,
      coveredGroups: 2,
      activeGroups: 1,
      totalMessages: 9,
      items: [
        {
          id: '123@chatroom',
          name: '项目群',
          total: 9,
          senders: 2,
          candidates: [
            {
              kind: 'text',
              sender: '同事',
              text: '@张总 明天十点开会确认合同',
              url: '',
              time: 1797750000,
              rawId: 'drop-me',
            },
          ],
        },
      ],
    },
    stats: { scannedChats: 378 },
  }
}

beforeEach(() => {
  hoisted.store.clear()
  hoisted.find.mockImplementation(async (userId: string, group: string) => {
    const list = rowsFor(userId, group)
    return { list, total: list.length }
  })
  hoisted.upsert.mockImplementation(
    async (userId: string, group: string, key: string, value: string | null) => {
      hoisted.store.set(hoisted.composite(userId, group, key), {
        key,
        value,
        updatedAt: new Date(),
      })
      return undefined
    },
  )
  hoisted.remove.mockImplementation(async (userId: string, group: string, key: string) => {
    return hoisted.store.delete(hoisted.composite(userId, group, key))
  })
  hoisted.readPrefs.mockResolvedValue({
    categories: {
      dailyNews: true,
      approval: true,
      publish: true,
      keepalive: true,
      scheduled: true,
      automation: true,
      execution: true,
      siteNotice: true,
      wechatTransfer: true,
      wechatGroupDigest: true,
    },
    quietHoursEnabled: false,
    quietStart: '22:00',
    quietEnd: '08:00',
    personalWechatTime: '20:30',
  })
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-21T12:00:00Z')) // 东八区 20:00
})

afterEach(() => {
  vi.useRealTimers()
})

describe('绑定码与日期校验', () => {
  it('生成可解析的绑定码，哈希校验正确且不返回秘密', () => {
    const built = buildPersonalWechatToken(USER)
    expect(built.token.startsWith('ihui_pw_')).toBe(true)
    expect(built.tokenPreview.startsWith('ihui_pw_…')).toBe(true)
    expect(built.tokenPreview).not.toContain(built.token.split('.')[1])
    expect(parsePersonalWechatToken(built.token)).toEqual({ userId: USER, token: built.token })
    expect(tokenMatchesHash(built.token, built.tokenHash)).toBe(true)
    expect(tokenMatchesHash(`${built.token}x`, built.tokenHash)).toBe(false)
    expect(parsePersonalWechatToken('bad-token')).toBeNull()
    expect(parsePersonalWechatToken(`ihui_pw_${USER}.short`)).toBeNull()
  })

  it('日期只接受合法 YYYY-MM-DD，上传限制今天及最近 7 天', () => {
    expect(normalizeDateLabel('2026-12-21')).toBe('2026-12-21')
    expect(normalizeDateLabel('2026-02-30')).toBeNull()
    expect(normalizeDateLabel('2026/12/21')).toBeNull()
    expect(() => assertReportDateAllowed('2026-12-21')).not.toThrow()
    expect(() => assertReportDateAllowed('2026-12-14')).not.toThrow()
    expect(() => assertReportDateAllowed('2026-12-22')).toThrowError(AppError)
    expect(() => assertReportDateAllowed('2026-12-13')).toThrowError(AppError)
  })
})

describe('摘要脱敏', () => {
  it('丢弃 self、群 id、转账 id 与额外字段，只保留摘要所需内容', () => {
    const parsed = personalWechatReportSchema.parse(samplePayload())
    const data = sanitizePersonalWechatReportPayload(parsed, '张总')
    expect(JSON.stringify(data)).not.toContain('wxid_secret_self')
    expect(JSON.stringify(data)).not.toContain('123@chatroom')
    expect(JSON.stringify(data)).not.toContain('rawId')
    expect(JSON.stringify(data)).not.toContain('transferId')
    expect(data.ownerName).toBe('张总')
    expect((data.transfers.inbound as Array<Record<string, unknown>>)[0]).toMatchObject({
      counterparty: '媳妇',
      amount: '2000.00',
      memo: '家用',
      status: 'accepted',
    })
    expect((data.groups.items as Array<Record<string, unknown>>)[0]).toMatchObject({
      name: '项目群',
      total: 9,
    })
  })
})

describe('绑定、上传、状态与撤销全链路', () => {
  it('创建绑定后可上传摘要，平台只存哈希与脱敏摘要', async () => {
    const bound = await createPersonalWechatBinding(USER, '张总')
    expect(bound.bound).toBe(true)
    expect(bound.ownerName).toBe('张总')
    expect(bound.token).toContain('ihui_pw_')
    expect(bound.pushTime).toBe('20:30')
    const bindingRow = hoisted.store.get(`${USER}|personal_wechat|binding`)
    expect(bindingRow).toBeTruthy()
    expect(bindingRow?.value).not.toContain(bound.token)
    expect(bindingRow?.value).toContain('tokenHash')

    const uploaded = await storePersonalWechatReport(bound.token, samplePayload())
    expect(uploaded).toMatchObject({ ok: true, date: '2026-12-21' })
    expect(uploaded.nextPushHint).toContain('20:30')
    const reportRow = hoisted.store.get(`${USER}|personal_wechat|report:2026-12-21`)
    expect(reportRow?.value).toContain('张总')
    expect(reportRow?.value).not.toContain('wxid_secret_self')
    expect(reportRow?.value).not.toContain('123@chatroom')

    const status = await getPersonalWechatStatus(USER)
    expect(status.bound).toBe(true)
    expect(status.lastUploadDate).toBe('2026-12-21')
    expect(status.reportDates).toEqual(['2026-12-21'])
    expect(status.reportCount).toBe(1)
  })

  it('无效绑定码拒绝上传；轮换后旧码失效、新码可用', async () => {
    const first = await createPersonalWechatBinding(USER)
    await expect(storePersonalWechatReport(`${first.token}x`, samplePayload())).rejects.toMatchObject({
      statusCode: 401,
    })
    const second = await createPersonalWechatBinding(USER)
    await expect(storePersonalWechatReport(first.token, samplePayload())).rejects.toMatchObject({
      statusCode: 401,
    })
    await expect(storePersonalWechatReport(second.token, samplePayload())).resolves.toMatchObject({
      ok: true,
    })
  })

  it('撤销绑定会删除绑定码和全部已上传摘要', async () => {
    const bound = await createPersonalWechatBinding(USER, '张总')
    await storePersonalWechatReport(bound.token, samplePayload())
    const revoked = await revokePersonalWechatBinding(USER)
    expect(revoked.bound).toBe(false)
    expect(revoked.reportCount).toBe(0)
    expect(revoked.tokenPreview).toBeNull()
    expect(rowsFor(USER, 'personal_wechat')).toHaveLength(0)
    await expect(storePersonalWechatReport(bound.token, samplePayload())).rejects.toMatchObject({
      statusCode: 401,
    })
  })

  it('只保留最近 14 天摘要', async () => {
    const bound = await createPersonalWechatBinding(USER)
    for (let day = 1; day <= 14; day += 1) {
      const label = `2026-12-${String(day).padStart(2, '0')}`
      hoisted.store.set(`${USER}|personal_wechat|report:${label}`, {
        key: `report:${label}`,
        value: '{}',
        updatedAt: new Date(),
      })
    }
    await storePersonalWechatReport(bound.token, samplePayload())
    const remaining = rowsFor(USER, 'personal_wechat').filter((row) =>
      row.key.startsWith('report:'),
    )
    expect(remaining).toHaveLength(14)
    expect(remaining.map((row) => row.key)).toContain('report:2026-12-21')
    expect(remaining.map((row) => row.key)).not.toContain('report:2026-12-01')
  })

  it('自动续约判定：推送不可用或上下文令牌超过 6 小时才让小助手发心跳', () => {
    const now = 1_800_000_000_000
    const enabled = {
      master: { enabled: true, notifyChatId: 'o9cq@im.wechat' },
      contacts: { 'o9cq@im.wechat': { updatedAt: now - 60_000 } },
      pushHealth: { ready: true },
    }
    expect(evaluateWechatKeepalive(enabled, now)).toEqual({
      needed: false,
      reason: null,
      chatId: 'o9cq@im.wechat',
    })
    expect(evaluateWechatKeepalive({ ...enabled, pushHealth: { ready: false } }, now)).toEqual({
      needed: true,
      reason: 'push-unavailable',
      chatId: 'o9cq@im.wechat',
    })
    expect(
      evaluateWechatKeepalive(
        { ...enabled, contacts: { 'o9cq@im.wechat': { updatedAt: now - 7 * 3600_000 } } },
        now,
      ),
    ).toEqual({ needed: true, reason: 'context-token-stale', chatId: 'o9cq@im.wechat' })
    expect(evaluateWechatKeepalive({ ...enabled, contacts: {} }, now)).toEqual({
      needed: true,
      reason: 'context-token-stale',
      chatId: 'o9cq@im.wechat',
    })
    expect(
      evaluateWechatKeepalive({ ...enabled, master: { enabled: false, notifyChatId: 'o9cq@im.wechat' } }, now),
    ).toEqual({ needed: false, reason: null, chatId: null })
  })

  it('下发安装脚本带 UTF-8 BOM 且内嵌 API 地址（Windows PowerShell 5.1 可解析）', () => {
    const script = renderHelperInstallScript('https://www.aizhs.top/')
    expect(script).toBeTruthy()
    expect(script!.charCodeAt(0)).toBe(0xfeff)
    expect(script).toContain("$DefaultApiBase = 'https://www.aizhs.top'")
    expect(script).not.toContain('__IHUI_API_BASE__')
  })

  it('小助手心跳上报在线状态、版本、续约结果与最近报错', async () => {
    const bound = await createPersonalWechatBinding(USER, '张总')
    const info = await recordPersonalWechatHelperTelemetry(bound.token, {
      helperVersion: '1.2.0',
      host: 'BOSS-PC',
      lastKeepaliveAt: '2026-12-21T04:00:00+08:00',
      lastKeepaliveOk: true,
      lastError: '临时导出失败',
      lastErrorAt: '2026-12-21T04:01:00+08:00',
    })
    expect(info.latestVersion).toBe(PERSONAL_WECHAT_HELPER_LATEST_VERSION)
    expect(info.helperOutdated).toBe(false)

    const status = await getPersonalWechatStatus(USER)
    expect(status.helperOnline).toBe(true)
    expect(status.helperVersion).toBe('1.2.0')
    expect(status.helperHost).toBe('BOSS-PC')
    expect(status.helperLastKeepaliveOk).toBe(true)
    expect(status.helperLastKeepaliveAt).toBe('2026-12-21T04:00:00+08:00')
    expect(status.helperLastError).toBe('临时导出失败')

    // 上报空报错表示已恢复，平台清除最近报错
    await recordPersonalWechatHelperTelemetry(bound.token, { lastError: null })
    const recovered = await getPersonalWechatStatus(USER)
    expect(recovered.helperLastError).toBeNull()
    expect(recovered.helperLastErrorAt).toBeNull()
  })

  it('上传摘要成功后也清除历史报错，避免连接器页挂着旧失败提示', async () => {
    const bound = await createPersonalWechatBinding(USER, '张总')
    await recordPersonalWechatHelperTelemetry(bound.token, {
      helperVersion: '1.2.0',
      host: 'BOSS-PC',
      lastError: '平台返回 502',
      lastErrorAt: '2026-12-21T04:01:00+08:00',
    })
    expect((await getPersonalWechatStatus(USER)).helperLastError).toBe('平台返回 502')

    await storePersonalWechatReport(bound.token, samplePayload())
    const status = await getPersonalWechatStatus(USER)
    expect(status.lastUploadDate).toBe('2026-12-21')
    expect(status.helperLastError).toBeNull()
    expect(status.helperLastErrorAt).toBeNull()
  })

  it('小助手版本比较与在线窗口判定', () => {
    expect(isHelperVersionOutdated('1.1.0', '1.2.0')).toBe(true)
    expect(isHelperVersionOutdated('1.2.0', '1.2.0')).toBe(false)
    expect(isHelperVersionOutdated('1.3.0', '1.2.0')).toBe(false)
    expect(isHelperVersionOutdated(null, '1.2.0')).toBe(true)
    const now = Date.parse('2026-12-21T04:00:00Z')
    expect(isHelperSeenRecently('2026-12-21T03:59:00Z', now)).toBe(true)
    expect(isHelperSeenRecently('2026-12-21T03:50:00Z', now)).toBe(false)
    expect(isHelperSeenRecently(null, now)).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
