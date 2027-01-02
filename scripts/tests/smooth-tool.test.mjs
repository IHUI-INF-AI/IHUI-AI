// 回归锁：Smooth 一键配置器（scripts/smooth-tool.mjs）的纯函数判据与 manifest 单一真相源。
// 立因：Smooth v0.7.2 以源码原件收录到 tools/smooth/，一键启用/停用必须可被脚本与 AI 稳定调用。
import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  detectArch,
  downloadUrls,
  fileMatches,
  loadManifest,
  parseArgs,
  parseRegQueryValue,
  parseTasklistCsv,
  parseWindowsBuild,
  platformSupport,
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
