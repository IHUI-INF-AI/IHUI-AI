import { describe, expect, it } from 'vitest'

import { normalizeAccessToken } from '../access-token'

/**
 * 登录页「用访问令牌登录」的入参规范化。
 *
 * 2026-12-16 立因：令牌最常从文档/命令行复制，用户手上多半带着 `Bearer ` 前缀或
 * 尾随换行；这些杂质若不去掉，后端会把整串当非法令牌回 401，人看到的是「令牌无效」，
 * 实际令牌是好的。这里只钉住「去空白 + 去 Bearer 前缀」，其余字符必须原样保留。
 */

const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhZG1pbiJ9.c2lnbmF0dXJl'

describe('normalizeAccessToken', () => {
  it('原样保留干净令牌', () => {
    expect(normalizeAccessToken(JWT)).toBe(JWT)
  })

  it('去掉 Bearer 前缀（大小写不敏感、前缀后可多空格）', () => {
    expect(normalizeAccessToken(`Bearer ${JWT}`)).toBe(JWT)
    expect(normalizeAccessToken(`bearer ${JWT}`)).toBe(JWT)
    expect(normalizeAccessToken(`  BEARER   ${JWT}  `)).toBe(JWT)
  })

  it('去掉前后空白与换行（从终端复制常带）', () => {
    expect(normalizeAccessToken(`\n  ${JWT}\r\n`)).toBe(JWT)
  })

  it('令牌中间的字符一个不动（base64url 的 . 与 - 必须原样）', () => {
    const withDots = 'a.b-c_d.e'
    expect(normalizeAccessToken(withDots)).toBe(withDots)
  })

  it('空串与纯空白归一成空串（交给调用方报「请先粘贴」）', () => {
    expect(normalizeAccessToken('')).toBe('')
    expect(normalizeAccessToken('   \n ')).toBe('')
  })
})