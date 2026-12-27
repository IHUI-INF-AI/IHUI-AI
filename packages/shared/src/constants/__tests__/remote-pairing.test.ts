import { describe, expect, it } from 'vitest'
import {
  REMOTE_PAIR_CODE_TTL_SECONDS,
  isValidRemotePairCode,
  normalizeRemotePairCode,
} from '../remote-pairing'

describe('remote-pairing 协助连接码规则', () => {
  it('归一化去空白并转大写，非字符串回落空串', () => {
    expect(normalizeRemotePairCode('  ab cd-ef12  ')).toBe('ABCD-EF12')
    expect(normalizeRemotePairCode(null)).toBe('')
    expect(normalizeRemotePairCode(12345678)).toBe('')
  })

  it('只接受 6~10 位字母数字，拒绝非法字符与超长', () => {
    expect(isValidRemotePairCode('E82R8EVG')).toBe(true)
    expect(isValidRemotePairCode(' e82 r8evg ')).toBe(true)
    expect(isValidRemotePairCode('abc123')).toBe(true)
    expect(isValidRemotePairCode('ABCDE')).toBe(false)
    expect(isValidRemotePairCode('ABCDEFGHIJK')).toBe(false)
    expect(isValidRemotePairCode('E82R-8EVG')).toBe(false)
    expect(isValidRemotePairCode('')).toBe(false)
    expect(REMOTE_PAIR_CODE_TTL_SECONDS).toBe(300)
  })
})
