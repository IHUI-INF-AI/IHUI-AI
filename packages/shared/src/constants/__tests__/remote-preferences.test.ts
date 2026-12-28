import { describe, expect, it } from 'vitest'
import {
  mergeRemoteUiPreferences,
  parseRemoteUiPreferences,
  serializeRemoteUiPreferences,
} from '../remote-preferences'

describe('remote-preferences UI 偏好白名单', () => {
  it('只解析白名单内的画质与触控模式，坏 JSON/未知值安全回落', () => {
    expect(parseRemoteUiPreferences(null)).toEqual({})
    expect(parseRemoteUiPreferences('not-json')).toEqual({})
    expect(
      parseRemoteUiPreferences('{"quality":"uhd","touchMode":"trackpad","token":"secret"}'),
    ).toEqual({
      quality: 'uhd',
      touchMode: 'trackpad',
    })
    expect(parseRemoteUiPreferences('{"quality":"huge","touchMode":"bad"}')).toEqual({})
  })

  it('合并与序列化只保留允许字段，不写入敏感信息', () => {
    const merged = mergeRemoteUiPreferences({ quality: 'smooth' }, { touchMode: 'vpointer' })
    expect(merged).toEqual({ quality: 'smooth', touchMode: 'vpointer' })
    expect(JSON.parse(serializeRemoteUiPreferences(merged))).toEqual({
      quality: 'smooth',
      touchMode: 'vpointer',
    })
    const clean = serializeRemoteUiPreferences({
      quality: 'hd',
      touchMode: 'direct',
      token: 'secret',
    } as never)
    expect(clean).toBe('{"quality":"hd","touchMode":"direct"}')
  })
})
