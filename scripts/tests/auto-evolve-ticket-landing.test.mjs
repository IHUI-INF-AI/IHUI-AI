// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// O98 回归:judgeLandingByTicket 自动落账判据(正常 / 票键缺失 / 起点不是祖先)。
// 纯函数级用例,不联网、不连库、不跑真 git;依赖全部以桩注入。
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { judgeLandingByTicket } from '../auto-evolve.mjs'

const BEFORE = 'a'.repeat(40)
const FOUND = 'b'.repeat(40)

/** 与 scripts/auto-evolve.mjs S13 同款注入面:lookupTicket / committedPathsOf / ancestorCheck。 */
function deps({ found = FOUND, committed = ['scripts/x.mjs'], ancestor = true } = {}) {
  return {
    lookupTicket: () => found,
    committedPathsOf: () => new Set(committed),
    ancestorCheck: () => ancestor,
  }
}

test('正常:票键命中、起点是祖先、声明集全在 ⇒ 记已落地', () => {
  const r = judgeLandingByTicket({
    ticketKey: 'c16c8864bf9d1f22',
    beforeSha: BEFORE,
    declaredPaths: ['scripts/x.mjs'],
    ...deps(),
  })
  assert.equal(r.ok, true)
  assert.equal(r.landedSha, FOUND)
})

test('票键缺失:无票键 / 查不到提交 ⇒ 不记(不猜)', () => {
  const noKey = judgeLandingByTicket({
    ticketKey: '',
    beforeSha: BEFORE,
    declaredPaths: ['scripts/x.mjs'],
    ...deps(),
  })
  assert.equal(noKey.ok, false)
  assert.match(noKey.why, /无票键/)

  const notFound = judgeLandingByTicket({
    ticketKey: 'c16c8864bf9d1f22',
    beforeSha: BEFORE,
    declaredPaths: ['scripts/x.mjs'],
    ...deps({ found: null }),
  })
  assert.equal(notFound.ok, false)
  assert.match(notFound.why, /没有票键/)
})

test('起点不是祖先 ⇒ 未判定(不记已落地)', () => {
  const r = judgeLandingByTicket({
    ticketKey: 'c16c8864bf9d1f22',
    beforeSha: BEFORE,
    declaredPaths: ['scripts/x.mjs'],
    ...deps({ ancestor: false }),
  })
  assert.equal(r.ok, false)
  assert.match(r.why, /祖先/)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
