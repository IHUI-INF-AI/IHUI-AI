// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * resolve-mobile-version 单测(2026-10-17 立,2026-12-05 按机主版本号定档重写)。
 *
 * 钉死三条判据:
 *   ① 同一天内多次调用结果幂等(否则同一个构建也可能算出两个号);
 *   ② 显示号只允许两个点、三段、末位个位数 —— nightly **不再拼日期戳**
 *      (历史产物 1.28.6.2026120101 曾原样上手机更新卡);"每次构建严格递增"由
 *      versionCode(UTC YYMMDDHH)承担,显示号跨天同号是预期行为;
 *   ③ 基底为空时不吐出半个版本号 `undefined.20261017`,那是把错误吞进串里。
 * 另锁 release kind 的版本号由 tag/人推进,不被构建时刻污染。
 */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { resolveMobileVersion, parseArgs, mainCore } from '../resolve-mobile-version.mjs'

describe('resolveMobileVersion', () => {
  it('nightly 直接返回 base 三段号(两个点、末位个位数),同日多次幂等', () => {
    const at = new Date('2026-10-17T08:00:00Z')
    assert.equal(resolveMobileVersion({ base: '1.28.5', at }), '1.28.5')
    assert.equal(
      resolveMobileVersion({ base: '1.28.5', at }),
      resolveMobileVersion({ base: '1.28.5', at }),
    )
  })

  it('夜间包不拼日期戳:跨天同号,严格递增由 versionCode 承担', () => {
    const v1 = resolveMobileVersion({ base: '1.28.5', at: new Date('2026-10-17T00:00:00Z') })
    const v2 = resolveMobileVersion({ base: '1.28.5', at: new Date('2026-10-18T00:00:00Z') })
    assert.equal(v1, '1.28.5')
    assert.equal(v2, '1.28.5')
    // 形态锁:两个点、末位个位数(1.28.6.2026120101 这一类四段串禁止再出现)
    assert.match(v1, /^\d+\.\d+\.\d$/)
  })

  it('基底为空时不产出半个版本号', () => {
    const at = new Date('2026-10-17T00:00:00Z')
    assert.equal(resolveMobileVersion({ base: '', at }), '0.0.0')
    assert.equal(resolveMobileVersion({ base: null, at }), '0.0.0')
  })

  it('release kind 不再加日期戳(正式版本号由人推进)', () => {
    assert.equal(
      resolveMobileVersion({
        base: '1.2.3',
        at: new Date('2026-10-17T00:00:00Z'),
        kind: 'release',
      }),
      '1.2.3',
    )
  })

  it('release kind 且给了 tag 时,tag 里的版本号优先于 base', () => {
    // 实测到过的真实形态:APK 的 release tag 是 v0.1.74(仓库级版本),而 base 是 package.json
    // 的 0.0.5 —— 不取 tag 就会"下载页显示 0.1.74、装到手机上 App 内显示 0.0.5"。
    assert.equal(resolveMobileVersion({ base: '0.0.5', tag: 'v0.1.74', kind: 'release' }), '0.1.74')
    assert.equal(
      resolveMobileVersion({ base: '0.0.5', tag: 'mobile-v2.3.4', kind: 'release' }),
      '2.3.4',
    )
  })

  it('tag 里取不到语义版本时回退 base,不产出半个号', () => {
    assert.equal(
      resolveMobileVersion({ base: '0.0.5', tag: 'nightly-38704094092', kind: 'release' }),
      '0.0.5',
    )
  })
})

describe('parseArgs', () => {
  it('未知名参与非法 kind 都要报错(静默回落会把拼错的变量变成假版本)', () => {
    assert.ok(parseArgs(['--nope']).error)
    assert.ok(parseArgs(['--kind', 'weekly']).error)
    assert.equal(parseArgs(['--kind', 'release']).kind, 'release')
  })
})

describe('mainCore', () => {
  it('--emit github 同时给出原生与 bundle 两把钥匙,且是同一个值', () => {
    const r = mainCore({ base: '1.28.5', emit: 'github', at: new Date('2026-10-17T00:00:00Z') })
    assert.equal(r.error, undefined)
    assert.deepEqual(r.lines, [
      'IHUI_MOBILE_VERSION=1.28.5',
      'EXPO_PUBLIC_IHUI_MOBILE_VERSION=1.28.5',
    ])
  })

  it('读不到 app 的 package.json 要报错,不许悄悄回退', () => {
    assert.ok(mainCore({ app: 'does-not-exist' }).error)
  })
})
