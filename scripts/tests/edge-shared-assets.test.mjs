// 回归：443 主源与 8443 备源必须能通过共享盘缓存互读 flight-live / flight / i18n 资产，
// 避免入口转发器竞速、故障切换或进程重启后旧 HTML 引用的哈希脚本 404。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { mkdtempSync, rmSync, readFileSync, utimesSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createSharedEdgeAssetStore } from '../../deploy/win/lib/shared-edge-assets.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

function assetName(kind, raw) {
  if (kind === 'flight') {
    const hash = crypto.createHash('sha1').update(raw).digest('hex').slice(0, 12)
    return `flight-${hash}.js`
  }
  const hash = crypto.createHash('sha256').update(raw).digest('hex').slice(0, kind === 'flight-live' ? 24 : 12)
  return kind === 'flight-live' ? `flight-${hash}.js` : `i18n-${hash}.js`
}

test('共享资产缓存：两个边缘实例通过同一目录互读三类脚本', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-shared-assets-'))
  try {
    const edgeA = createSharedEdgeAssetStore({ dir })
    const edgeB = createSharedEdgeAssetStore({ dir })
    for (const [kind, body] of [
      ['flight-live', 'self.__next_f.push([1,"live-from-443"])\n'],
      ['flight', 'self.__next_f.push([1,"public-flight"])\n'],
      ['i18n', 'self.__IHUI_I18N_ADD__({"ok":"中文文案"});\n'],
    ]) {
      const raw = Buffer.from(body, 'utf8')
      const name = assetName(kind, raw)
      // 未注册前对端读不到
      assert.equal(edgeB.load(kind, name), null)
      assert.equal(edgeA.persist(kind, name, raw), true)
      const got = edgeB.load(kind, name)
      assert.ok(Buffer.isBuffer(got), `${kind} 应能被另一实例读取`)
      assert.deepEqual(got, raw)
      // 重复注册幂等且不报错
      assert.equal(edgeA.persist(kind, name, raw), true)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('共享资产缓存：拒绝非法文件名与磁盘内容篡改', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-shared-assets-'))
  try {
    const store = createSharedEdgeAssetStore({ dir })
    const raw = Buffer.from('self.__next_f.push([1,"good"])\n', 'utf8')
    const name = assetName('flight-live', raw)
    assert.equal(store.persist('flight-live', name, raw), true)

    assert.equal(store.load('flight-live', '../package.json'), null)
    assert.equal(store.load('flight-live', 'flight-000000000000000000000000.js'), null)
    assert.equal(store.load('flight', name), null)
    assert.equal(store.persist('flight-live', name, Buffer.from('tampered', 'utf8')), false)

    // 直接改写盘上文件内容应被哈希校验拦截并清掉坏文件
    writeFileSync(join(dir, 'flight-live', name), 'tampered-bytes')
    assert.equal(store.load('flight-live', name), null)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('共享资产缓存：按有效期与容量上限清理且不误删新文件', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-shared-assets-'))
  try {
    const store = createSharedEdgeAssetStore({ dir, ttlMs: 60 * 60 * 1000, maxBytes: 250 })
    const oldRaw = Buffer.from('old-asset-body-0123456789\n', 'utf8')
    const newRaw = Buffer.from('new-asset-body-0123456789\n', 'utf8')
    const oldName = assetName('i18n', oldRaw)
    const newName = assetName('i18n', newRaw)
    assert.equal(store.persist('i18n', oldName, oldRaw), true)
    assert.equal(store.persist('i18n', newName, newRaw), true)
    const oldTime = new Date(Date.now() - 2 * 60 * 60 * 1000)
    utimesSync(join(dir, 'i18n', oldName), oldTime, oldTime)

    const first = await store.prune()
    assert.equal(first.removed, 1)
    assert.equal(store.load('i18n', oldName), null)
    assert.deepEqual(store.load('i18n', newName), newRaw)

    // 容量超限：再写两份新文件，按最旧 mtime 淘汰直到回到 90% 目标以下
    const aRaw = Buffer.from('a'.repeat(180), 'utf8')
    const bRaw = Buffer.from('b'.repeat(180), 'utf8')
    const aName = assetName('i18n', aRaw)
    const bName = assetName('i18n', bRaw)
    assert.equal(store.persist('i18n', aName, aRaw), true)
    assert.equal(store.persist('i18n', bName, bRaw), true)
    const base = join(dir, 'i18n')
    mkdirSync(base, { recursive: true })
    const oldA = new Date(Date.now() - 30 * 1000)
    utimesSync(join(base, newName), new Date(Date.now() - 90 * 1000), new Date(Date.now() - 90 * 1000))
    utimesSync(join(base, aName), oldA, oldA)
    const second = await store.prune()
    assert.ok(second.removed >= 1)
    assert.ok(second.bytes <= 400)
    assert.deepEqual(store.load('i18n', bName), bRaw)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('边缘脚本接入共享资产缓存：注册落盘与缺失回读均接线', () => {
  const edge = readFileSync(join(ROOT, 'deploy/win/ihui-local-edge.mjs'), 'utf8')
  assert.match(edge, /createSharedEdgeAssetStore/)
  assert.match(edge, /sharedEdgeAssets\.persist\(live \? 'flight-live' : 'flight', name, raw\)/)
  assert.match(edge, /sharedEdgeAssets\.persist\('i18n', name, raw\)/)
  assert.match(edge, /sharedEdgeAssets\.load\(live \? 'flight-live' : 'flight', name\)/)
  assert.match(edge, /sharedEdgeAssets\.load\('i18n', name\)/)
  assert.match(edge, /sharedEdgeAssets\.persist\('flight-live', name, raw\)/)
})

test('共享资产缓存：登录态管理/教务外壳只留内存，不写共享盘也不从共享盘回读', () => {
  const edge = readFileSync(join(ROOT, 'deploy/win/ihui-local-edge.mjs'), 'utf8')
  assert.match(edge, /const allowSharedAsset = !String\(cacheKeySuffix \|\| ''\)\.startsWith\('\\nAUTH:'\)/)
  assert.match(edge, /externalizeFlightHtml\(body, true, bundleKey, opts\.allowSharedAsset === true\)/)
  assert.match(edge, /if \(sharedSafe\) sharedEdgeAssets\.persist\(live \? 'flight-live' : 'flight', name, raw\)/)
  assert.match(edge, /if \(sharedSafe && FLIGHT_LIVE_RE\.test\(name\) && msg\.flightRaw\)/)
  assert.match(edge, /allowSharedAsset: msg\.sharedSafe === true/)
  assert.match(edge, /sharedSafe: !isAuthShellPathname\(String\(task\.route \|\| ''\)\.split\('\?'\)\[0\]\)/)
})

test('共享资产缓存：公开 flight 共享盘精确命中优先于旧构建兜底', () => {
  const edge = readFileSync(join(ROOT, 'deploy/win/ihui-local-edge.mjs'), 'utf8')
  const start = edge.indexOf('async function serveFlightAsset(')
  const end = edge.indexOf('function retargetFlightLinkHeader(', start)
  assert.ok(start > 0 && end > start)
  const body = edge.slice(start, end)
  const sharedPos = body.indexOf("sharedEdgeAssets.load(live ? 'flight-live' : 'flight', name)")
  const legacyPos = body.indexOf('legacyFlightAssetEntry(req)')
  assert.ok(sharedPos > 0, 'serveFlightAsset 必须接入共享盘回读')
  assert.ok(legacyPos > sharedPos, '共享盘精确回读必须早于 legacyFlightAssetEntry 兜底')
})

test('共享资产缓存：容量巡检周期收紧到 10 分钟，避免多次预热后长时间突破 2GB 上限', () => {
  const edge = readFileSync(join(ROOT, 'deploy/win/ihui-local-edge.mjs'), 'utf8')
  assert.match(edge, /IHUI_LOCAL_EDGE_SHARED_ASSET_PRUNE_INTERVAL_MS \|\| 10 \* 60 \* 1000/)
  assert.match(edge, /setInterval\(runSharedAssetPrune, pruneIntervalMs\)/)
})