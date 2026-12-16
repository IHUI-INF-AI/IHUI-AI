// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * `causeChainText` 的牙口(2026-12-16)。
 *
 * 这枚函数的唯一用途是**让 500 日志里留下根因**:pino 的 stdSerializers.err 遇到
 * drizzle query error 上的循环引用会整条退化成 "unable to serialize",本次
 * `POST /api/auth/2fa/setup` 的生产 500 就是这样丢掉 `P0001 system admin is immutable`
 * 的。所以判据必须钉在三件事上:
 *  1) 链上的 message 与 PG 错误码都要落在同一行里(否则照样定位不了);
 *  2) 自引用/环引用不得让它抛错或死循环(否则日志路径本身成了新的故障点);
 *  3) message/detail 里的凭据串必须打码(它是一条自由文本出口,和 logger 同口径)。
 */
import { describe, expect, it } from 'vitest'
import { causeChainText } from '../src/utils/error-cause-chain.js'

describe('causeChainText', () => {
  it('把 wrapper 与 PG 根因(含 code/detail)拼进同一行', () => {
    const root = Object.assign(
      new Error(
        'system admin (id=30763d9f) is immutable: only password_hash / avatar / two_factor_* can be changed',
      ),
      { code: 'P0001', detail: 'users_block_system_admin_modify' },
    )
    const wrapper = new Error('Failed query: update "users" set "two_factor_secret" = $2', {
      cause: root,
    })

    const text = causeChainText(wrapper)

    expect(text).toContain('Failed query: update "users"')
    expect(text).toContain('is immutable')
    expect(text).toContain('code=P0001')
    expect(text).toContain('detail=users_block_system_admin_modify')
    expect(text).toContain(' <- ')
  })

  it('自引用 cause 不死循环、不抛', () => {
    const e = new Error('self referential')
    ;(e as { cause?: unknown }).cause = e
    expect(() => causeChainText(e)).not.toThrow()
    expect(causeChainText(e)).toContain('self referential')
  })

  it('超过 maxDepth 的链被截断(有界输出)', () => {
    let cur: Error = new Error('depth-0')
    for (let i = 1; i <= 8; i += 1) {
      cur = new Error(`depth-${i}`, { cause: cur })
    }
    const text = causeChainText(cur, 4)
    expect(text).toContain('depth-8')
    expect(text).not.toContain('depth-0')
  })

  it('message 里的凭据串被打码', () => {
    const e = new Error('upstream failed: https://x.example.com/v1?token=eyJhbGciOiJIUzI1NiJ9.abcdef')
    const text = causeChainText(e)
    expect(text).not.toContain('abcdef')
    expect(text).toContain('token=')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
