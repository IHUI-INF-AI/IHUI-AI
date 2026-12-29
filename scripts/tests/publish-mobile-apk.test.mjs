// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 镜像测试:判据一律 import 源脚本 __test__(§22c),本文件不复制任何判定实现
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { mkScratch, rmScratch } from '../lib/scratch-dir.mjs'
import { prodCheckoutRoot } from '../lib/prod-checkout-root.mjs'
import { __test__ as pub } from '../publish-mobile-apk.mjs'

const APK_CT = 'application/vnd.android.package-archive'

function fakeFetch(routes) {
  const calls = []
  const cancelled = []
  return {
    calls,
    cancelled,
    impl: async (url, init = {}) => {
      calls.push({ url, range: init.headers?.range ?? null, redirect: init.redirect ?? null })
      const r = routes[url]
      if (!r) throw new Error(`夹具未登记该 URL: ${url}`)
      const res = typeof r === 'function' ? r(url) : r
      const body = { cancel: () => { cancelled.push(url); return Promise.resolve() } }
      return { status: res.status, headers: { get: (k) => (res.headers?.[String(k).toLowerCase()] ?? null) }, body }
    },
  }
}

test('T1 站点腿公网地址与落点形态(与线上 cdn-server 的 --root 同形)', () => {
  assert.equal(pub.siteLegUrl('ihui-ai-latest.apk'), 'https://fast.aizhs.top:8443/downloads/mobile/ihui-ai-latest.apk')
  assert.equal(pub.SITE_LEG.RelDir.split(/[\\/]/).join('/'), 'deploy/server-root/downloads/mobile')
})

test('T2 落点选择:只认生产签出,主仓影子目录即使存在也不选(未判定)', () => {
  // 生产根期望值一律向单源取(§0.6):本测不复算候选序,只锁"生产优先 + 主仓影子不得兜底"。
  const prodDir = join(prodCheckoutRoot('R', () => false, {}), pub.SITE_LEG.RelDir)
  const repoDir = join('R', pub.SITE_LEG.RelDir)
  const mk = (has) => (p) => has.includes(p)
  const both = pub.siteLegPlan({ repoRoot: 'R', exists: mk([prodDir, repoDir]), env: {} })
  assert.equal(both.chosen.source, 'prod-checkout', '线上 cdn-server 读的是生产签出,选错边等于把包放到没人发的位置')
  assert.equal(both.chosen.dir, prodDir)
  const onlyRepo = pub.siteLegPlan({ repoRoot: 'R', exists: mk([repoDir]), env: {} })
  assert.equal(onlyRepo.chosen, null, '主仓影子目录不是线上 --root ⇒ 不许静默回落(repo 只作诊断点名)')
  assert.deepEqual(onlyRepo.candidates.map((c) => c.source), ['prod-checkout', 'repo'], '失败时必须点名已试路径')
  const none = pub.siteLegPlan({ repoRoot: 'R', exists: mk([]), env: {} })
  assert.equal(none.chosen, null, '两处都不存在时必须给 null,由调用方判未判定 —— 静默跳过会让对外地址停在旧包')
  assert.equal(none.candidates.length, 2)
})

test('T3 生产根取不到(仓根在 scratch 夹具内 ⇒ 单源抛出)时不炸,但 chosen=null(不回落主仓)', () => {
  // 真实失效形态:devEnvRoot 对"仓根本身在 §26 夹具里"显式抛错 ⇒ prodCheckoutRoot 抛 ⇒ 本器不得炸。
  const prev = process.env.IHUI_DEVENV_ROOT
  delete process.env.IHUI_DEVENV_ROOT
  try {
    const plan = pub.siteLegPlan({
      repoRoot: join('X:', 'ihui-scratch', 'repo'),
      exists: (p) => p === join('X:', 'ihui-scratch', 'repo', pub.SITE_LEG.RelDir),
      env: {},
    })
    assert.equal(plan.candidates.length, 1)
    assert.equal(plan.chosen, null, '取不到生产根 = 未判定,repo 影子目录再在也不许顶上')
  } finally {
    if (prev !== undefined) process.env.IHUI_DEVENV_ROOT = prev
  }
})

test('T3b APK 真实性闸:夹具/占位文件一律拒绝(2026-12-15 事故回归)', () => {
  const dir = mkScratch('apk-reality-')
  try {
    const min = pub.MIN_APK_BYTES
    // 1) 1024 字节假包 —— 11:24 事故现场那个被边缘缓存 7 天的东西
    const tiny = join(dir, 'tiny.apk')
    writeFileSync(tiny, Buffer.alloc(1024, 0x41))
    const r1 = pub.assertRealApk(tiny)
    assert.equal(r1.ok, false, '1024 字节假包必须被拒')
    assert.match(r1.reason, /低于 APK 下限/)
    // 2) 够大但文件头不是 ZIP
    const notZip = join(dir, 'notzip.apk')
    writeFileSync(notZip, Buffer.alloc(min + 1024, 0x41))
    const r2 = pub.assertRealApk(notZip)
    assert.equal(r2.ok, false, '全 0x41 占位文件必须被拒')
    assert.match(r2.reason, /文件头不是 ZIP/)
    // 3) 头对但尾部没有中央目录结束标记(截断包)
    const trunc = join(dir, 'trunc.apk')
    const b3 = Buffer.alloc(min + 1024, 0x41)
    b3.writeUInt32BE(0x504b0304, 0)
    writeFileSync(trunc, b3)
    const r3 = pub.assertRealApk(trunc)
    assert.equal(r3.ok, false, '没有 EOCD 的截断包必须被拒')
    assert.match(r3.reason, /中央目录结束标记/)
    // 4) 三条件齐(只锁头/尾/下限,不解析中央目录)
    const good = join(dir, 'good.apk')
    const b4 = Buffer.alloc(min + 1024, 0x41)
    b4.writeUInt32BE(0x504b0304, 0)
    b4.writeUInt32BE(0x504b0506, b4.length - 22)
    writeFileSync(good, b4)
    assert.deepEqual(pub.assertRealApk(good), { ok: true, reason: '' })
  } finally {
    rmScratch(dir)
  }
})

test('T4 站点腿正常落地:版本名实物 + 指针三键齐,指针指向本次版本', () => {
  const dir = mkScratch('apk-site-')
  try {
    const apk = join(dir, 'app-release.apk')
    writeFileSync(apk, Buffer.alloc(4096, 0x41))
    const size = statSync(apk).size
    const sha = createHash('sha256').update(readFileSync(apk)).digest('hex')
    const out = pub.publishSiteLeg({ apk, dir, version: '0.0.9', versionCode: '26102816', sha256: sha, size })
    assert.equal(out.vKey, 'ihui-ai-0.0.9-26102816.apk')
    assert.equal(statSync(out.target).size, size)
    const ptr = JSON.parse(readFileSync(out.pointerPath, 'utf8'))
    assert.equal(ptr.url, pub.siteLegUrl('ihui-ai-0.0.9-26102816.apk'))
    assert.equal(ptr.versionCode, '26102816')
    assert.equal(ptr.sha256, sha)
    assert.ok(ptr.publishedAt, '指针要带发布时间,否则事后无法判断这条 302 是何时翻的')
  } finally {
    rmScratch(dir)
  }
})

test('T5 顺序锁:大小不符必须抛错且不翻指针(先翻指针=把用户 302 到不存在的文件)', () => {  const dir = mkScratch('apk-site-')
  try {
    const apk = join(dir, 'app-release.apk')
    writeFileSync(apk, Buffer.alloc(100, 0x42))
    assert.throws(() => pub.publishSiteLeg({ apk, dir, version: '0.0.9', versionCode: '1', sha256: 'x', size: 999 }), /回读大小不符/)
    assert.equal(existsSync(join(dir, `${pub.LATEST_KEY}.redirect.json`)), false, '回读不过时指针文件一条都不许留下')
  } finally {
    rmScratch(dir)
  }
})

test('T6 二次发布幂等:指针改写后仍只指最新一枚', () => {
  const dir = mkScratch('apk-site-')
  try {
    const apk = join(dir, 'app-release.apk')
    writeFileSync(apk, Buffer.alloc(200, 0x43))
    const base = { apk, dir, sha256: 'z', size: 200 }
    pub.publishSiteLeg({ ...base, version: '0.0.9', versionCode: '111' })
    pub.publishSiteLeg({ ...base, version: '0.1.0', versionCode: '222' })
    const ptr = JSON.parse(readFileSync(join(dir, `${pub.LATEST_KEY}.redirect.json`), 'utf8'))
    assert.equal(ptr.url, pub.siteLegUrl('ihui-ai-0.1.0-222.apk'))
    assert.equal(readFileSync(join(dir, `${pub.LATEST_KEY}.redirect.json`), 'utf8').split('url').length - 1, 1)
  } finally {
    rmScratch(dir)
  }
})

test('T7 sha256File 与 crypto 现算逐字节等值(防自带一份漂移的哈希)', async () => {
  const dir = mkScratch('apk-site-')
  try {
    const f = join(dir, 'a.bin')
    writeFileSync(f, Buffer.from('ihui-apk-hash-probe'))
    assert.equal(await pub.sha256File(f), createHash('sha256').update('ihui-apk-hash-probe').digest('hex'))
  } finally {
    rmScratch(dir)
  }
})

test('T8 公网自证通过:走 302→Location,且两次响应正文都被 cancel(不把 81MB 拖回本机)', async () => {
  const latest = pub.siteLegUrl(pub.LATEST_KEY)
  const loc = pub.siteLegUrl('ihui-ai-0.0.9-26102816.apk')
  const f = fakeFetch({
    [latest]: { status: 302, headers: { location: loc } },
    [loc]: { status: 206, headers: { 'content-type': APK_CT, 'content-range': 'bytes 0-0/84915649' } },
  })
  const out = await pub.verifySiteLegLive({ latestUrl: latest, expectSize: 84915649, expectVersionCode: '26102816', fetchImpl: f.impl })
  assert.equal(out.location, loc)
  assert.equal(out.size, 84915649)
  assert.deepEqual(f.cancelled.sort(), [latest, loc].sort())
  assert.equal(f.calls[1].range, 'bytes=0-0')
})

test('T9-T14 每一档失败都必须喊出来,不得静默通过', async () => {
  const latest = pub.siteLegUrl(pub.LATEST_KEY)
  const good = pub.siteLegUrl('ihui-ai-0.0.9-26102816.apk')
  const apkBody = { status: 206, headers: { 'content-type': APK_CT, 'content-range': 'bytes 0-0/84915649' } }
  const cases = [
    ['非 302(缺指针时线上会 404)', { [latest]: { status: 404, headers: {} }, [good]: apkBody }, /未按 302 应答/],
    ['302 目标是 http(降级)', { [latest]: { status: 302, headers: { location: 'http://x/a.apk' } } }, /不是 https/],
    ['302 仍指旧包(指针没翻)', { [latest]: { status: 302, headers: { location: pub.siteLegUrl('ihui-ai-0.0.8-1.apk') } } }, /仍指向旧包/],
    ['Location 取不到', { [latest]: { status: 302, headers: { location: good } }, [good]: { status: 404, headers: {} } }, /版本副本公网取不到/],
    ['Content-Type 落到占位图', { [latest]: { status: 302, headers: { location: good } }, [good]: { status: 200, headers: { 'content-type': 'image/png', 'content-length': '156' } } }, /不是 apk/],
    ['公网大小与本地不符', { [latest]: { status: 302, headers: { location: good } }, [good]: { status: 206, headers: { 'content-type': APK_CT, 'content-range': 'bytes 0-0/123' } } }, /公网回读大小不符/],
  ]
  for (const [name, routes, re] of cases) {
    const f = fakeFetch(routes)
    await assert.rejects(() => pub.verifySiteLegLive({ latestUrl: latest, expectSize: 84915649, expectVersionCode: '26102816', fetchImpl: f.impl }), re, `${name} 应当抛错`)
  }
})

test('T15 摘掉 versionCode 对账这一维会放过"指针没翻"(反向锁)', async () => {
  const latest = pub.siteLegUrl(pub.LATEST_KEY)
  const stale = pub.siteLegUrl('ihui-ai-0.0.8-1.apk')
  const f = fakeFetch({
    [latest]: { status: 302, headers: { location: stale } },
    [stale]: { status: 206, headers: { 'content-type': APK_CT, 'content-range': 'bytes 0-0/84915649' } },
  })
  // 不带 expectVersionCode 时它是"没判"而不是"判过":调用方必须显式传,否则等于没自证
  const out = await pub.verifySiteLegLive({ latestUrl: latest, expectSize: 84915649, fetchImpl: f.impl })
  assert.match(out.location, /0\.0\.8/, '不传 versionCode 时本函数不比较新旧 —— 这条断言钉住"对账靠调用方传参"这一契约')
})

test('T16 同名不同内容拒绝覆盖(CDN 按 7 天缓存,覆盖即让用户拿旧字节)', () => {
  const dir = mkScratch('apk-cover-')
  try {
    const apk = join(dir, 'app-release.apk')
    const body = Buffer.alloc(1024 * 1024, 0x41)
    writeFileSync(apk, body)
    const size = body.length
    const sha = createHash('sha256').update(body).digest('hex')
    const base = { apk, dir, version: '1.0.0', versionCode: '7', sha256: sha }
    // 首次落地 + 同尺寸重复发布(幂等)
    pub.publishSiteLeg({ ...base, size })
    const idem = pub.publishSiteLeg({ ...base, size })
    assert.equal(statSync(idem.target).size, size)
    // 模拟落点被换成另一个不同大小的旧文件(事故现场:同名文件内容已变)
    writeFileSync(idem.target, Buffer.alloc(512, 0x42))
    // 同名但尺寸不同 ⇒ 必须拒绝(否则边缘缓存仍是旧字节,用户拿到旧包且无从察觉)
    assert.throws(() => pub.publishSiteLeg({ ...base, size }), /同名不同内容/)
    // 显式 force 才允许覆盖,覆盖后回读必须等于真实尺寸
    const forced = pub.publishSiteLeg({ ...base, size, force: true })
    assert.equal(statSync(forced.target).size, size)
  } finally {
    rmScratch(dir)
  }
})

test('T17 npm 国内镜像腿校验闸:404 / 版本名不符 / 首段字节不符都拒绝,正常包放行', async () => {
  const dir = mkScratch('apk-npm-leg-')
  try {
    const version = '1.43.2'
    const versionCode = 104302000
    const apkName = `ihui-ai-${version}-${versionCode}.apk`
    const apkBytes = 100 * 1024
    const apk = Buffer.alloc(apkBytes)
    for (let i = 0; i < apk.length; i += 1) apk[i] = (i * 31 + 7) & 0xff
    const apkPath = join(dir, apkName)
    writeFileSync(apkPath, apk)

    function buildStoredTgz() {
      const uLen = 131070
      const u = Buffer.alloc(uLen)
      const tarAt = 0
      u.write(`package/${apkName}`, tarAt, 'ascii')
      u.write(apkBytes.toString(8).padStart(11, '0') + '\0', tarAt + 124, 'ascii')
      apk.copy(u, pub.NPM_MIRROR_APK_TAR_OFFSET, 0, Math.min(apkBytes, uLen - pub.NPM_MIRROR_APK_TAR_OFFSET))
      const blocks = [u.subarray(0, 65535), u.subarray(65535, 131070)]
      const parts = [Buffer.alloc(10)]
      for (const payload of blocks) {
        const h = Buffer.alloc(5)
        h[0] = 0
        h.writeUInt16LE(payload.length, 1)
        h.writeUInt16LE(payload.length ^ 0xffff, 3)
        parts.push(h, payload)
      }
      return Buffer.concat(parts)
    }
    const tgz = buildStoredTgz()
    const route = pub.npmMirrorTarballUrl(version)
    const makeFetch = (status, body) => async (url, init = {}) => {
      assert.equal(url, route)
      const range = init.headers?.Range ?? ''
      const m = /bytes=(\d+)-(\d+)/.exec(range)
      const bodyBuf = m ? body.subarray(Number(m[1]), Number(m[2]) + 1) : body
      return {
        status,
        arrayBuffer: async () => bodyBuf.buffer.slice(bodyBuf.byteOffset, bodyBuf.byteOffset + bodyBuf.byteLength),
      }
    }
    const ok = await pub.verifyNpmMirrorLeg({
      version,
      versionCode,
      expectedSize: apkBytes,
      apkPath,
      fetchImpl: makeFetch(206, tgz),
    })
    assert.equal(ok.ok, true, ok.reason)
    const missing = await pub.verifyNpmMirrorLeg({
      version,
      versionCode,
      expectedSize: apkBytes,
      apkPath,
      fetchImpl: makeFetch(404, Buffer.from('<Error/>')),
    })
    assert.equal(missing.ok, false)
    assert.match(missing.reason, /HTTP 404/)
    // 首段字节对不上:用同一尺寸但不同内容的包冒充,必须拒绝
    const wrong = Buffer.from(tgz)
    wrong[10 + 5 + pub.NPM_MIRROR_APK_TAR_OFFSET + 512 + 500] ^= 0xff
    const mismatch = await pub.verifyNpmMirrorLeg({
      version,
      versionCode,
      expectedSize: apkBytes,
      apkPath,
      fetchImpl: makeFetch(206, wrong),
    })
    assert.equal(mismatch.ok, false)
    assert.match(mismatch.reason, /首段 APK 字节/)
    // 包内文件名版本不符(防止 CDN 缓存/路径错挂到旧版)
    const badName = buildStoredTgz()
    badName.write('package/ihui-ai-1.43.1-104301000.apk', 10 + 5, 'ascii')
    const badNameRes = await pub.verifyNpmMirrorLeg({
      version,
      versionCode,
      expectedSize: apkBytes,
      apkPath,
      fetchImpl: makeFetch(206, badName),
    })
    assert.equal(badNameRes.ok, false)
    assert.match(badNameRes.reason, /包内文件名/)
  } finally {
    rmScratch(dir)
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
