// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Trae 会话回灌判据锁(2026-10-24 立)。
 * 判据 import 自生产脚本 `__test__`(§22c),本文件不重写规则;不连库,不 spawn 真流程。
 */
import { describe, it, expect } from 'vitest'
import { __test__ } from '../scripts/relay-trae-session-sync.js'

const { decideSync, parseIso, parseArgs, buildTraeAutoImportInput, expiryBackfillOf } = __test__

const base = {
  poolToken: 'pool-jwt',
  poolTokenExpiresAt: new Date('2026-11-07T02:27:01.600Z'),
  poolRefreshExpiresAt: new Date('2027-04-21T04:33:38.000Z'),
  clientToken: 'client-jwt',
  clientRefreshToken: 'client-rt',
  clientExpiresAt: new Date('2026-11-08T00:00:00.000Z'),
  clientRefreshExpiresAt: new Date('2027-04-22T00:00:00.000Z'),
}

describe('decideSync · 客户端为主回灌判据', () => {
  it('同票 ⇒ 不写(same-token)', () => {
    const d = decideSync({
      ...base,
      clientToken: 'pool-jwt',
      clientExpiresAt: base.poolTokenExpiresAt,
    })
    expect(d.apply).toBe(false)
    expect(d.reason).toBe('same-token')
  })

  it('池内票更新 ⇒ 不写(pool-newer,旧票不许覆盖兜底续期结果)', () => {
    const d = decideSync({ ...base, clientExpiresAt: new Date('2026-11-06T00:00:00.000Z') })
    expect(d.apply).toBe(false)
    expect(d.reason).toBe('pool-newer')
    expect(d.next.token).toBe('pool-jwt')
  })

  it('客户端票更新 ⇒ 写(client-newer),refreshToken 取客户端', () => {
    const d = decideSync(base)
    expect(d.apply).toBe(true)
    expect(d.reason).toBe('client-newer')
    expect(d.next.token).toBe('client-jwt')
    expect(d.next.refreshToken).toBe('client-rt')
    expect(d.next.tokenExpiresAt).toEqual(base.clientExpiresAt)
    expect(d.next.refreshExpiresAt).toEqual(base.clientRefreshExpiresAt)
  })

  it('到期时刻相同但 token 不同 ⇒ 写(client-rotated,客户端轮换)', () => {
    const d = decideSync({ ...base, clientExpiresAt: base.poolTokenExpiresAt })
    expect(d.apply).toBe(true)
    expect(d.reason).toBe('client-rotated')
    expect(d.next.token).toBe('client-jwt')
  })

  it('缺到期时刻 ⇒ 写(apply);refreshExpiresAt 缺失保留池内值', () => {
    const d = decideSync({ ...base, clientExpiresAt: null, clientRefreshExpiresAt: null })
    expect(d.apply).toBe(true)
    expect(d.reason).toBe('apply')
    expect(d.next.tokenExpiresAt).toEqual(base.poolTokenExpiresAt)
    expect(d.next.refreshExpiresAt).toEqual(base.poolRefreshExpiresAt)
  })

  it('客户端没给 refreshToken(web 号)⇒ next.refreshToken 为 null,池内该列不动', () => {
    const d = decideSync({ ...base, clientRefreshToken: null })
    expect(d.apply).toBe(true)
    expect(d.next.refreshToken).toBeNull()
  })
})

describe('expiryBackfillOf · 同票只补缺失/延长到期时间', () => {
  const poolExp = new Date('2026-12-30T17:35:12.497Z')
  const clientExp = new Date('2027-01-09T14:14:49.747Z')
  it('同票且客户端到期更晚 ⇒ 回填 tokenExpiresAt', () => {
    expect(
      expiryBackfillOf({
        ticketIdentical: true,
        poolTokenExpiresAt: poolExp,
        poolRefreshExpiresAt: null,
        clientExpiresAt: clientExp,
        clientRefreshExpiresAt: null,
      }),
    ).toEqual({ tokenExpiresAt: clientExp })
  })
  it('同票且池内到期更晚 ⇒ 不改短', () => {
    expect(
      expiryBackfillOf({
        ticketIdentical: true,
        poolTokenExpiresAt: clientExp,
        poolRefreshExpiresAt: null,
        clientExpiresAt: poolExp,
        clientRefreshExpiresAt: null,
      }),
    ).toEqual({})
  })
  it('不同票或非同一凭据 ⇒ 不回填', () => {
    expect(
      expiryBackfillOf({
        ticketIdentical: false,
        poolTokenExpiresAt: poolExp,
        poolRefreshExpiresAt: null,
        clientExpiresAt: clientExp,
        clientRefreshExpiresAt: null,
      }),
    ).toEqual({})
  })
})

describe('CLI 参数面(未判定不猜)', () => {
  it('缺 --stdin ⇒ 报错;未知参数 ⇒ 报错', () => {
    expect(parseArgs([]).error).toContain('--stdin')
    expect(parseArgs(['--stdin']).error).toBeNull()
    expect(parseArgs(['--stdin', '--bogus']).error).toContain('未知参数')
    expect(parseArgs(['--stdin', '--dry-run', '--json']).error).toBeNull()
  })

  it('parseIso:空/坏值 ⇒ null,合法 ISO ⇒ Date', () => {
    expect(parseIso(null)).toBeNull()
    expect(parseIso('')).toBeNull()
    expect(parseIso('not-a-date')).toBeNull()
    expect(parseIso('2026-11-07T02:27:01.600Z')?.getTime()).toBe(
      Date.parse('2026-11-07T02:27:01.600Z'),
    )
  })
})

describe('buildTraeAutoImportInput · missing 自动入池构造(2026-10-30 立)', () => {
  it('缺 uid 或 token ⇒ null(构不成条目时报缺失,不造无名空票号)', () => {
    expect(buildTraeAutoImportInput({ uid: '', token: 't' } as never)).toBeNull()
    expect(buildTraeAutoImportInput({ uid: 'u', token: '' } as never)).toBeNull()
    expect(buildTraeAutoImportInput({ uid: 'u' } as never)).toBeNull()
    expect(buildTraeAutoImportInput(null as never)).toBeNull()
  })

  it('refreshExpiresAt 按导入侧键名 refreshTokenExpiresAt 回填(service 只认这个键)', () => {
    const input = buildTraeAutoImportInput({
      uid: 'u1',
      token: 'jwt-1',
      refreshToken: 'rt-1',
      expiresAt: '2026-11-08T00:00:00Z',
      refreshExpiresAt: '2027-04-22T00:00:00Z',
    })
    expect(input).not.toBeNull()
    expect(input!['refreshTokenExpiresAt']).toBe('2027-04-22T00:00:00Z')
    expect(input!['refreshExpiresAt']).toBeUndefined()
    expect(input!.uid).toBe('u1')
    expect(input!.token).toBe('jwt-1')
    expect(input!.refreshToken).toBe('rt-1')
    expect(input!.expiresAt).toBe('2026-11-08T00:00:00Z')
  })

  it('设备材料四键随条目带走(缺它换票被 10101 拒);缺位不带键', () => {
    const full = buildTraeAutoImportInput({
      uid: 'u1',
      token: 'jwt-1',
      deviceId: 'dev-1',
      machineId: 'mid-1',
      deviceKeyPem: '-----BEGIN KEY-----',
      devicePubPem: '-----BEGIN PUB-----',
    })
    expect(full!.deviceId).toBe('dev-1')
    expect(full!.machineId).toBe('mid-1')
    expect(full!.deviceKeyPem).toBe('-----BEGIN KEY-----')
    expect(full!.devicePubPem).toBe('-----BEGIN PUB-----')
    const bare = buildTraeAutoImportInput({ uid: 'u1', token: 'jwt-1' })
    expect(Object.keys(bare!).sort()).toEqual(['token', 'uid'])
  })

  it('形状锁:name/profile/sessionTemplate 刻意不进条目(统一名单源;模板由下一轮 skip 分支补种)', () => {
    const input = buildTraeAutoImportInput({
      uid: 'u1',
      token: 'jwt-1',
      profile: { host: 'x' },
      sessionTemplate: { edition: 'y' },
    } as never)
    expect(input!['name']).toBeUndefined()
    expect(input!['profile']).toBeUndefined()
    expect(input!['sessionTemplate']).toBeUndefined()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
