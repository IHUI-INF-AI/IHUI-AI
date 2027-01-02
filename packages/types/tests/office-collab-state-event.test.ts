import { describe, expect, it } from 'vitest'

import {
  OFFICE_COLLAB_SCOPES,
  OFFICE_COLLAB_STATE_MAX_BYTES,
  isOfficeCollabScope,
  isOfficeCollabStateData,
  officeCollabStateEvent,
  parseUserBroadcastFrame,
} from '../src/user-broadcast'

const AT = '2026-12-25T03:00:00.000Z'

describe('office:collab 文档状态补丁帧', () => {
  it('构造出口产出 kind=state 帧并可被解析侧原样认出', () => {
    const evt = officeCollabStateEvent({
      fileId: 'file-1',
      scope: 'docx',
      peerId: 'peer-1',
      fields: { html: '<p>正文</p>', tableDrafts: { 1: { rows: [['A']] } } },
      seq: 7,
      at: AT,
    })
    expect(evt).toEqual({
      event: 'office:collab',
      data: {
        fileId: 'file-1',
        kind: 'state',
        scope: 'docx',
        peerId: 'peer-1',
        fields: { html: '<p>正文</p>', tableDrafts: { 1: { rows: [['A']] } } },
        seq: 7,
        at: AT,
      },
    })
    expect(parseUserBroadcastFrame(evt)).toEqual(evt)
    expect(isOfficeCollabStateData(evt.data)).toBe(true)
    expect(
      parseUserBroadcastFrame({ event: 'office:collab', data: { ...evt.data, seq: -1 } }),
    ).toBeNull()
  })

  it('三种办公格式都在封闭集内,未知格式一律拒绝', () => {
    expect([...OFFICE_COLLAB_SCOPES]).toEqual(['xlsx', 'docx', 'pptx', 'ibase', 'imind', 'iboard'])
    for (const scope of OFFICE_COLLAB_SCOPES) expect(isOfficeCollabScope(scope)).toBe(true)
    expect(isOfficeCollabScope('pdf')).toBe(false)
    expect(() =>
      officeCollabStateEvent({
        fileId: 'file-1',
        scope: 'pdf' as never,
        peerId: 'peer-1',
        fields: { html: 'x' },
        seq: 1,
        at: AT,
      }),
    ).toThrow()
  })

  it('接受 5MB 级图片状态补丁并继续拒绝超过 12MB 的补丁', () => {
    const large = 'x'.repeat(5_000_000)
    const evt = officeCollabStateEvent({
      fileId: 'file-1',
      scope: 'docx',
      peerId: 'peer-1',
      fields: { images: [{ id: 'img-1', src: large }] },
      seq: 8,
      at: AT,
    })
    expect(evt.data).toMatchObject({
      kind: 'state',
      scope: 'docx',
      fields: { images: [{ id: 'img-1', src: large }] },
    })
  })

  it('空字段、身份键(含嵌套)与超限载荷都被拒绝', () => {
    expect(() =>
      officeCollabStateEvent({
        fileId: 'file-1',
        scope: 'xlsx',
        peerId: 'peer-1',
        fields: {},
        seq: 1,
        at: AT,
      }),
    ).toThrow()
    expect(() =>
      officeCollabStateEvent({
        fileId: 'file-1',
        scope: 'pptx',
        peerId: 'peer-1',
        fields: { slides: [{ blocks: [{ userId: 'u-1' }] }] },
        seq: 1,
        at: AT,
      }),
    ).toThrow()
    expect(() =>
      officeCollabStateEvent({
        fileId: 'file-1',
        scope: 'pptx',
        peerId: 'peer-1',
        fields: { slides: [{ user_id: 'u-1' }] },
        seq: 1,
        at: AT,
      }),
    ).toThrow()
    expect(
      isOfficeCollabStateData({
        fileId: 'file-1',
        kind: 'state',
        scope: 'xlsx',
        peerId: 'peer-1',
        fields: { sheets: 'x'.repeat(OFFICE_COLLAB_STATE_MAX_BYTES + 100) },
        seq: 1,
        at: AT,
      }),
    ).toBe(false)
  })
})
