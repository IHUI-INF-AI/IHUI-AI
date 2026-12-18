// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 会话 family 隔离回归锁(2026-12-08,李总"登录态绝不允许再自己掉"定案)。
 *
 * 病灶:users.family_id 是用户级唯一,App / Web / App 内 WebView / 多设备所有会话
 * 共享同一条 refresh 链。任一端轮转后,另一端的旧 refresh token 迟到重放会被判
 * reuse 并整族吊销 ⇒ 全部端同时 401 ⇒ App 401 出口打开登录页,远控被中途踢掉。
 *
 * 判据(代码面,4 份 buildTokenPair 实现同口径):
 *  ① 登录型入口签发时**必须**新建 family —— 带 options 的三份写
 *    `options?.reuseFamilyId || createFamilyId()`,passkey(只有登录腿)写
 *    `const familyId = createFamilyId()`;
 *  ② 不得再出现 `user.familyId ?? createFamilyId()` / `user.familyId ?? user.id`
 *    这类"沿用用户级 family"的旧写法(注意:publicUser 等**展示字段**的
 *    `user.familyId ?? ''` 不在此列,不是 token family 来源);
 *  ③ 续期腿**必须**显式传 `reuseFamilyId` 沿用原链(轮转不换链);
 *  ④ 重放宽限必须维持在 120s 档(30s 覆盖不住跨上下文刷新时刻错位)。
 *
 * 为什么用源码级断言而不是跑 buildTokenPair:该函数依赖 db/config/redis 全套运行时,
 * 单测要 mock 十几个模块才跑得起来;本票要锁的是"family 来源"这一条**结构性纪律**,
 * 源码面判据更直接,也拦得住"改回 user.familyId"的回潮(本仓既有同类先例:
 * apps/web/src/lib/__tests__/refresh-lock.test.ts 的源码级断言)。
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const readSrc = (relative: string): string =>
  readFileSync(join(here, '..', 'src', relative), 'utf8')

describe('登录型 buildTokenPair 每次签发独立 family(4 份实现同口径)', () => {
  const withOptions: string[] = ['routes/auth-extended.ts', 'routes/auth.ts', 'routes/auth-sso.ts']

  for (const file of withOptions) {
    it(`${file} 走 options?.reuseFamilyId || createFamilyId()`, () => {
      expect(readSrc(file)).toContain('options?.reuseFamilyId || createFamilyId()')
    })
  }

  it('routes/auth-passkey.ts(只有登录腿)走 const familyId = createFamilyId()', () => {
    const src = readSrc('routes/auth-passkey.ts')
    expect(src).toContain('const familyId = createFamilyId()')
    expect(src).not.toContain('options?.reuseFamilyId')
  })

  const allFiles = [...withOptions, 'routes/auth-passkey.ts', 'routes/oauth-tokens.ts']

  for (const file of allFiles) {
    it(`${file} 不再沿用用户级 family 签发 token`, () => {
      const src = readSrc(file)
      expect(src).not.toContain('user.familyId ?? createFamilyId()')
      expect(src).not.toContain('user.familyId ?? user.id')
    })
  }
})

describe('续期腿显式沿用原 family(链不换)', () => {
  const refreshCallSites: string[] = [
    'routes/auth-extended.ts',
    'routes/auth.ts',
    'routes/auth-sso.ts',
    'routes/oauth-tokens.ts',
  ]

  for (const file of refreshCallSites) {
    it(`${file} 的续期调用带 reuseFamilyId: payload.familyId`, () => {
      expect(readSrc(file)).toContain('reuseFamilyId: payload.familyId')
    })
  }
})

describe('重放宽限维持 120s 档', () => {
  it('refresh-replay-policy.ts 的 REFRESH_REUSE_LEEWAY_MS = 120_000', () => {
    const body = readSrc('services/refresh-replay-policy.ts')
    expect(body).toContain('const REFRESH_REUSE_LEEWAY_MS = 120_000')
    expect(body).not.toContain('const REFRESH_REUSE_LEEWAY_MS = 30_000')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
