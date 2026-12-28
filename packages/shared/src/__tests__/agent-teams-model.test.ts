// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  classifyInboxEntry,
  countOwnUnread,
  inboxEntryText,
  isDispatchFailed,
  isOwnUnread,
  makeIdempotencyKey,
  sortInboxTimeline,
  type AgentTeamInboxEntry,
} from '../agent-teams/model'

const VIEWER = { memberKind: 'human' as const, memberId: 'u-1' }

function entry(patch: Partial<AgentTeamInboxEntry> = {}): AgentTeamInboxEntry {
  return {
    id: 'e-1',
    teamId: 't-1',
    fromMemberKind: 'human',
    fromMemberId: 'u-1',
    toMemberKind: 'agent',
    toMemberId: 'a-1',
    kind: 'message',
    payload: { text: 'hi' },
    readAt: null,
    createdAt: '2026-12-08T07:00:00.000Z',
    ...patch,
  }
}

describe('agent-teams 共享模型', () => {
  it('未读只算「投给本人且未读」——投给智能体的那条不算人的未读', () => {
    const toAgent = entry({ toMemberKind: 'agent', toMemberId: 'a-1' })
    const toMe = entry({ toMemberKind: 'human', toMemberId: 'u-1' })
    const toOther = entry({ toMemberKind: 'human', toMemberId: 'u-2' })
    const alreadyRead = entry({ toMemberKind: 'human', toMemberId: 'u-1', readAt: '2026-12-08T08:00:00.000Z' })

    expect(isOwnUnread(toAgent, VIEWER)).toBe(false)
    expect(isOwnUnread(toMe, VIEWER)).toBe(true)
    expect(isOwnUnread(toOther, VIEWER)).toBe(false)
    expect(isOwnUnread(alreadyRead, VIEWER)).toBe(false)
    expect(countOwnUnread([toAgent, toMe, toOther, alreadyRead], VIEWER)).toBe(1)
  })

  it('派单失败判据接受布尔真值与字符串真值,其他一律不算', () => {
    expect(isDispatchFailed({ dispatchFailed: true })).toBe(true)
    expect(isDispatchFailed({ dispatchFailed: 'true' })).toBe(true)
    expect(isDispatchFailed({ dispatchFailed: false })).toBe(false)
    expect(isDispatchFailed({ dispatchFailed: 'yes' })).toBe(false)
    expect(isDispatchFailed(null)).toBe(false)
    expect(isDispatchFailed(undefined)).toBe(false)
  })

  it('正文优先取 payload.text,handoff 退回产物路径', () => {
    expect(inboxEntryText(entry({ payload: { text: '正文' } }))).toBe('正文')
    expect(inboxEntryText(entry({ payload: {} }))).toBe('')
    expect(inboxEntryText(entry({ kind: 'handoff', payload: { artifactPath: '/tmp/a.png' } }))).toBe('/tmp/a.png')
  })

  it('分类:system 恒为 system;自己发的是 out;别人发的是 in;失败标记照传', () => {
    const system = classifyInboxEntry(entry({ kind: 'system', payload: { dispatchFailed: true, text: '失败' } }), VIEWER)
    expect(system.direction).toBe('system')
    expect(system.failed).toBe(true)

    const out = classifyInboxEntry(entry({ fromMemberId: 'u-1' }), VIEWER)
    expect(out.direction).toBe('out')

    const inbound = classifyInboxEntry(entry({ fromMemberKind: 'agent', fromMemberId: 'a-1', toMemberId: 'u-1' }), VIEWER)
    expect(inbound.direction).toBe('in')
  })

  it('时间线按 createdAt 升序;同刻按 id 稳定,两端看到同一顺序', () => {
    const b = entry({ id: 'e-b', createdAt: '2026-12-08T07:00:00.000Z' })
    const a = entry({ id: 'e-a', createdAt: '2026-12-08T07:00:00.000Z' })
    const later = entry({ id: 'e-c', createdAt: '2026-12-08T08:00:00.000Z' })
    expect(sortInboxTimeline([later, b, a]).map((x) => x.id)).toEqual(['e-a', 'e-b', 'e-c'])
  })

  it('幂等键每次不同且带传入前缀', () => {
    const k1 = makeIdempotencyKey('dispatch')
    const k2 = makeIdempotencyKey('dispatch')
    expect(k1.startsWith('dispatch-')).toBe(true)
    expect(k1).not.toBe(k2)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
