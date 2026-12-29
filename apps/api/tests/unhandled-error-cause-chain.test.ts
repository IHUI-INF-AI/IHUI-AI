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
import {
  ADMIN_IMMUTABLE_MESSAGE,
  INVALID_PARAM_FORMAT_MESSAGE,
  adminImmutabilityMessage,
  causeChainText,
  invalidInputSyntaxMessage,
} from '../src/utils/error-cause-chain.js'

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

/**
 * 「管理员行不可变」的改判(2026-12-16)。
 *
 * 这类拒绝原本会以 500「服务器错误」到达用户(安全中心点启用两步验证、设置页改昵称
 * 都是这个面孔),用户完全看不出是自己碰了锁定字段。判据:命中就给固定中文文案,
 * 不命中一律 null(不能把别的 P0001 也吞成这句话)。
 */
describe('adminImmutabilityMessage', () => {
  it('沿 cause 链认出 PG P0001 + is immutable', () => {
    const root = Object.assign(new Error('system admin (id=abc) is immutable: ...'), {
      code: 'P0001',
    })
    const wrapper = new Error('Failed query: update "users" set ...', { cause: root })
    expect(adminImmutabilityMessage(wrapper)).toBe(ADMIN_IMMUTABLE_MESSAGE)
  })

  it('直接抛出的 P0001 也认', () => {
    const e = Object.assign(new Error('system admin (id=abc) is immutable and cannot be deleted'), {
      code: 'P0001',
    })
    expect(adminImmutabilityMessage(e)).toBe(ADMIN_IMMUTABLE_MESSAGE)
  })

  it('别的 P0001 不吞:只有 message 命中才给文案', () => {
    const e = Object.assign(new Error('some other plpgsql rejection'), { code: 'P0001' })
    expect(adminImmutabilityMessage(e)).toBeNull()
  })

  it('普通错误与非错误值一律 null', () => {
    expect(adminImmutabilityMessage(new Error('boom'))).toBeNull()
    expect(adminImmutabilityMessage(undefined)).toBeNull()
    expect(adminImmutabilityMessage('P0001 is immutable')).toBeNull()
  })
})

/**
 * 「非法路径参数(非 UUID / 非数字 NaN) → PG 22P02」的改判(2026-12-29)。
 * 全站 API fuzz：835 条带参 GET 打非 UUID 值，上百条把值直接送进 uuid/integer/bigint 列 → 500。
 * 应在错误处理器统一改判 400「参数格式不正确」，而不是服务端故障。
 */
describe('invalidInputSyntaxMessage', () => {
  it('沿 cause 链认出 PG 22P02 + invalid input syntax for type uuid', () => {
    const root = Object.assign(new Error('invalid input syntax for type uuid: "list"'), {
      code: '22P02',
    })
    const wrapper = new Error('Failed query: select ...', { cause: root })
    expect(invalidInputSyntaxMessage(wrapper)).toBe(INVALID_PARAM_FORMAT_MESSAGE)
  })

  it('直接抛出的 22P02 也认', () => {
    const e = Object.assign(new Error('invalid input syntax for type uuid: "1"'), { code: '22P02' })
    expect(invalidInputSyntaxMessage(e)).toBe(INVALID_PARAM_FORMAT_MESSAGE)
  })

  it('integer / bigint 的 22P02 同样改判 400（Number("list")=NaN 场景）', () => {
    const a = Object.assign(new Error('invalid input syntax for type integer: "NaN"'), {
      code: '22P02',
    })
    const b = Object.assign(new Error('invalid input syntax for type bigint: "NaN"'), {
      code: '22P02',
    })
    expect(invalidInputSyntaxMessage(a)).toBe(INVALID_PARAM_FORMAT_MESSAGE)
    expect(invalidInputSyntaxMessage(b)).toBe(INVALID_PARAM_FORMAT_MESSAGE)
  })

  it('非 22P02 / 普通错误不吞', () => {
    const other = Object.assign(new Error('column "x" does not exist'), { code: '42703' })
    expect(invalidInputSyntaxMessage(other)).toBeNull()
    expect(invalidInputSyntaxMessage(new Error('boom'))).toBeNull()
    expect(invalidInputSyntaxMessage(undefined)).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
