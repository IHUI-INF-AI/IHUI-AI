import { describe, expect, it } from 'vitest'
import { parseJsonSafe } from '../../src/utils/json-parse'

describe('parseJsonSafe', () => {
  it('解析合法 JSON 并保留泛型返回', () => {
    expect(parseJsonSafe<{ a: number }>('{"a":1}')).toEqual({ a: 1 })
    expect(parseJsonSafe('null')).toBeNull()
  })

  it('非法 JSON 返回 null 而不抛错', () => {
    expect(parseJsonSafe('{bad')).toBeNull()
    expect(parseJsonSafe('')).toBeNull()
  })
})
