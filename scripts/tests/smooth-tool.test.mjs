// 回归锁：Smooth 一键配置器（scripts/smooth-tool.mjs）的纯函数判据与 manifest 单一真相源。
// 立因：Smooth v0.7.2 以源码原件收录到 tools/smooth/，一键启用/停用必须可被脚本与 AI 稳定调用。
import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import {
  compareVersions,
  detectArch,
  downloadUrls,
  ensureAsset,
  fetchLatestRelease,
  fileMatches,
  loadManifest,
  parseArgs,
  parseLatestRelease,
  parseRegQueryValue,
  parseTasklistCsv,
  parseWindowsBuild,
  pickTarget,
  platformSupport,
  releaseRepo,
} from '../smooth-tool.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

test('manifest 与 tools/smooth 源码版本一致且发布件摘要齐备', () => {
  const m = loadManifest()
  const cargo = fs.readFileSync(path.join(ROOT, 'tools', 'smooth', 'Cargo.toml'), 'utf8')
  const vm = /^\s*version\s*=\s*"([^"]+)"/m.exec(cargo)
  assert.ok(vm, 'tools/smooth/Cargo.toml 应声明 workspace.package.version')
  assert.equal(m.version, vm[1], 'manifest.version 必须等于源码 Cargo.toml 的 version')
  assert.equal(m.tag, `v${m.version}`)
  assert.equal(m.license, 'GPL-3.0-only')
  assert.ok(
    fs.existsSync(path.join(ROOT, 'tools', 'smooth', 'LICENSE')),
    '必须保留上游 GPL-3.0 LICENSE',
  )
  assert.ok(fs.existsSync(path.join(ROOT, 'tools', 'smooth', 'VENDOR.md')), '必须记录来源与许可')
  for (const arch of ['x64', 'arm64']) {
    const a = m.releaseAssets[arch]
    assert.ok(a, `缺少 ${arch} 发布件`)
    assert.match(a.sha256, /^[0-9a-f]{64}$/)
    assert.ok(a.size > 1_000_000)
    assert.ok(a.url.startsWith(m.upstream))
  }
  const sums = fs.readFileSync(path.join(ROOT, 'tools', 'smooth', 'VENDOR.md'), 'utf8')
  assert.ok(sums.includes('GPL-3.0'), 'VENDOR.md 必须写明 GPL-3.0 合规义务')
})

test('Windows 版本号解析与平台支持判据', () => {
  assert.equal(parseWindowsBuild('10.0.26300'), 26300)
  assert.equal(parseWindowsBuild('10.0.22631.1'), 22631)
  assert.equal(parseWindowsBuild('not-a-version'), 0)
  assert.equal(detectArch('x64'), 'x64')
  assert.equal(detectArch('arm64'), 'arm64')
  assert.equal(detectArch('ia32'), '')
  assert.equal(
    platformSupport({ platform: 'linux', release: '6.8.0', arch: 'x64' }).supported,
    false,
  )
  assert.equal(
    platformSupport({ platform: 'win32', release: '10.0.19045', arch: 'x64' }).supported,
    false,
    'Windows 10 不受支持',
  )
  const ok = platformSupport({ platform: 'win32', release: '10.0.26300', arch: 'x64' })
  assert.equal(ok.supported, true)
  assert.equal(ok.arch, 'x64')
  assert.equal(
    platformSupport({ platform: 'win32', release: '10.0.26300', arch: 'arm64' }).supported,
    true,
  )
  assert.equal(
    platformSupport({ platform: 'win32', release: '10.0.26300', arch: 'ia32' }).supported,
    false,
  )
})

test('reg query 与 tasklist 输出解析（与系统语言无关）', () => {
  const reg = [
    '',
    'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Smooth',
    '    DisplayVersion    REG_SZ    0.7.2',
    '',
  ].join('\r\n')
  assert.equal(parseRegQueryValue(reg, 'DisplayVersion'), '0.7.2')
  assert.equal(parseRegQueryValue(reg, 'Missing'), '')
  const csv = [
    '"smooth.exe","8988","Console","1","12,345 K"',
    '"smooth.exe","68432","Console","1","2,000 K"',
    '',
  ].join('\r\n')
  assert.deepEqual(parseTasklistCsv(csv), [
    { image: 'smooth.exe', pid: 8988 },
    { image: 'smooth.exe', pid: 68432 },
  ])
  assert.deepEqual(parseTasklistCsv('信息: 没有运行的任务匹配指定标准。'), [])
  assert.deepEqual(
    parseTasklistCsv('INFO: No tasks are running which match the specified criteria.'),
    [],
  )
})

test('下载地址链：镜像优先、官方兜底，可用环境变量覆盖', () => {
  const manifest = loadManifest()
  const asset = manifest.releaseAssets.x64
  const urls = downloadUrls(asset, {})
  assert.ok(urls.length >= 2)
  assert.equal(urls[urls.length - 1], asset.url, '最后一条必须是官方地址')
  assert.ok(urls[0].endsWith(asset.url), '镜像地址形如 <mirror>/<官方地址>')
  assert.ok(urls[0].startsWith('https://'))
  const custom = downloadUrls(asset, {
    SMOOTH_DOWNLOAD_MIRRORS: 'https://m1.example/,https://m2.example',
  })
  assert.deepEqual(custom, [
    `https://m1.example/${asset.url}`,
    `https://m2.example/${asset.url}`,
    asset.url,
  ])
  assert.deepEqual(
    downloadUrls(asset, { SMOOTH_DOWNLOAD_MIRRORS: '' }),
    [asset.url],
    '空串=只用官方',
  )
})

test('fileMatches 按大小 + SHA-256 双重校验，拒绝坏文件', () => {
  const asset = loadManifest().releaseAssets.x64
  const tmp = path.join(os.tmpdir(), `smooth-tool-test-${process.pid}.bin`)
  const good = Buffer.from('smooth')
  fs.writeFileSync(tmp, good)
  try {
    const sha = crypto.createHash('sha256').update(good).digest('hex')
    assert.equal(fileMatches(tmp, { size: good.length, sha256: sha }), true)
    assert.equal(fileMatches(tmp, { size: good.length, sha256: '0'.repeat(64) }), false)
    assert.equal(fileMatches(tmp, { size: good.length + 1, sha256: sha }), false)
    assert.equal(fileMatches(`${tmp}.missing`, asset), false)
  } finally {
    fs.rmSync(tmp, { force: true })
  }
})

test('命令行参数解析', () => {
  assert.deepEqual(parseArgs([]), {
    cmd: 'status',
    json: false,
    source: false,
    binary: '',
    help: false,
  })
  assert.deepEqual(parseArgs(['enable', '--json', '--source']), {
    cmd: 'enable',
    json: true,
    source: true,
    binary: '',
    help: false,
  })
  assert.equal(parseArgs(['enable', '--binary', 'C:\\x\\smooth.exe']).binary, 'C:\\x\\smooth.exe')
  assert.equal(parseArgs(['--json', 'disable']).cmd, 'disable')
  assert.equal(parseArgs(['--help']).help, true)
})

test('版本比较：按点分段数值比较，v 前缀等价', () => {
  assert.equal(compareVersions('0.8.0', '0.7.2'), 1)
  assert.equal(compareVersions('0.7.2', '0.7.2'), 0)
  assert.equal(compareVersions('v0.7.2', '0.7.2'), 0)
  assert.equal(compareVersions('0.10.0', '0.9.9'), 1)
  assert.equal(compareVersions('0.7.10', '0.7.9'), 1)
  assert.equal(compareVersions('0.7', '0.7.0'), 0)
  assert.equal(compareVersions('1.0.0', '0.99.99'), 1)
  assert.equal(compareVersions('0.6.0', '0.7.2'), -1)
})

test('上游最新 release 解析：取资产 digest 的 SHA-256，缺摘要的资产不用', () => {
  const sha = 'a'.repeat(64)
  const rel = parseLatestRelease({
    tag_name: 'v0.8.0',
    assets: [
      {
        name: 'smooth.exe',
        size: 4200000,
        digest: `sha256:${sha}`,
        browser_download_url:
          'https://github.com/fursonek/smooth/releases/download/v0.8.0/smooth.exe',
      },
      {
        name: 'smooth-arm64.exe',
        size: 3800000,
        digest: 'sha256:bad',
        browser_download_url: 'https://x/arm.exe',
      },
      {
        name: 'SHA256SUMS.txt',
        size: 160,
        digest: 'sha256:zz',
        browser_download_url: 'https://x/sums',
      },
    ],
  })
  assert.ok(rel)
  assert.equal(rel.version, '0.8.0')
  assert.equal(rel.tag, 'v0.8.0')
  assert.deepEqual(Object.keys(rel.assets), ['x64'], '摘要不合格的 arm64 资产应被丢弃')
  assert.equal(rel.assets.x64.sha256, sha)
  assert.equal(rel.assets.x64.size, 4200000)
  assert.equal(parseLatestRelease({ tag_name: '0.9.0', assets: [] }), null, '没有可用资产 → null')
  assert.equal(parseLatestRelease({}), null)
})

test('fetchLatestRelease：网络失败/超时一律 null（调用方回落内置版本）', async () => {
  const manifest = loadManifest()
  assert.equal(releaseRepo(manifest), 'fursonek/smooth')
  const sha = 'b'.repeat(64)
  const okFetch = async () => ({
    ok: true,
    json: async () => ({
      tag_name: 'v0.9.0',
      assets: [
        {
          name: 'smooth.exe',
          size: 123,
          digest: `sha256:${sha}`,
          browser_download_url: 'https://e/smooth.exe',
        },
      ],
    }),
  })
  const ok = await fetchLatestRelease(manifest, { fetchImpl: okFetch })
  assert.equal(ok.version, '0.9.0')
  assert.equal(ok.assets.x64.sha256, sha)
  const boom = async () => {
    throw new Error('offline')
  }
  assert.equal(await fetchLatestRelease(manifest, { fetchImpl: boom }), null)
  const notOk = async () => ({ ok: false, json: async () => ({}) })
  assert.equal(await fetchLatestRelease(manifest, { fetchImpl: notOk }), null)
})

test('pickTarget：上游有更新版才换目标，否则用仓库内置版本', () => {
  const manifest = loadManifest()
  const newer = {
    version: '0.8.0',
    assets: {
      x64: { file: 'smooth.exe', size: 1, sha256: 'c'.repeat(64), url: 'https://e/smooth.exe' },
    },
  }
  const p1 = pickTarget(manifest, 'x64', newer)
  assert.equal(p1.target.version, '0.8.0')
  assert.equal(p1.target.asset.url, 'https://e/smooth.exe')
  assert.equal(p1.latestVersion, '0.8.0')
  assert.ok(p1.note.includes('v0.8.0'))
  // 同版本 / 更旧 / 没有本架构资产 / 查不到（离线）→ 一律回落仓库内置版本
  for (const latest of [
    { version: manifest.version, assets: newer.assets },
    { version: '0.7.0', assets: newer.assets },
    { version: '0.9.0', assets: {} },
    null,
  ]) {
    const p = pickTarget(manifest, 'x64', latest)
    assert.equal(p.target.version, manifest.version)
    assert.equal(p.target.asset.sha256, manifest.releaseAssets.x64.sha256)
    assert.equal(p.note, '')
  }
})

test('ensureAsset 按 target 下载新版发布件：缓存文件名带版本、SHA-256 不符拒收', () => {
  const manifest = loadManifest()
  const version = `99.0.0-test${process.pid}`
  const src = path.join(os.tmpdir(), `smooth-tool-src-${process.pid}.exe`)
  const good = Buffer.from('smooth-newer-release-test-binary')
  fs.writeFileSync(src, good)
  const sha = crypto.createHash('sha256').update(good).digest('hex')
  const env = { ...process.env, SMOOTH_DOWNLOAD_MIRRORS: '' }
  const cacheFile = path.join(ROOT, '.cache', 'smooth', `smooth-${version}-x64.exe`)
  try {
    const target = {
      version,
      asset: { file: 'smooth.exe', size: good.length, sha256: sha, url: pathToFileURL(src).href },
    }
    const got = ensureAsset(manifest, 'x64', env, () => {}, target)
    assert.equal(got.source, 'download')
    assert.equal(got.verified, true)
    assert.equal(got.binary, cacheFile)
    assert.equal(fileMatches(cacheFile, target.asset), true)
    // 摘要不符的目标资产：拒收并抛错，不会把坏文件落成缓存
    const badFile = path.join(os.tmpdir(), `smooth-tool-src-bad-${process.pid}.exe`)
    fs.writeFileSync(badFile, good)
    const bad = {
      version: `${version}-bad`,
      asset: {
        file: 'smooth.exe',
        size: good.length,
        sha256: '0'.repeat(64),
        url: pathToFileURL(badFile).href,
      },
    }
    assert.throws(() => ensureAsset(manifest, 'x64', env, () => {}, bad), /下载失败或校验不通过/)
    fs.rmSync(badFile, { force: true })
  } finally {
    fs.rmSync(src, { force: true })
    fs.rmSync(cacheFile, { force: true })
  }
})
