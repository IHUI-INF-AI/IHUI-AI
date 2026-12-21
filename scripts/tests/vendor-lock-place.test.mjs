// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * vendor-lock-place 测试（2026-12-17 立）。
 *
 * 锁的是"第三方件下载完之后那一跳"：
 *  ① 路径清洗：`..` / 绝对路径 / 盘符条目一律不落盘（解压穿越）；
 *  ② zip（store+deflate）与 tar.gz 能真解出文件，且单顶层目录会拍平到 target；
 *  ③ target 是文件名时按同名文件在解压树里找出来搬到 target；
 *  ④ 全流程：--apply 落位、再跑全 in-place（幂等）、--verify 缺件时退出 1、干跑不写盘；
 *  ⑤ sha256 与锁不一致 ⇒ sha-mismatch、退出 1、不落盘（抓带病包）；
 *  ⑥ .msi 不静默装（skip-manual）、system 归系统（skip-system）。
 * 夹具一律走 scripts/lib/scratch-dir.mjs，不碰真实 DevEnv。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import zlib from 'node:zlib'
import crypto from 'node:crypto'
import { mkScratch, rmScratch } from '../lib/scratch-dir.mjs'
import { __test__ as P } from '../ops/vendor-lock-place.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SCRIPT = join(ROOT, 'scripts', 'ops', 'vendor-lock-place.mjs')
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex')

/** 拼一个最小 zip（store 或 deflate），字段与 readZipEntries 对齐 */
function makeZip(entries) {
  const locals = []
  const centrals = []
  let offset = 0
  for (const e of entries) {
    const nameBuf = Buffer.from(e.name, 'utf8')
    const data = Buffer.from(e.content)
    const method = e.deflate ? 8 : 0
    const comp = e.deflate ? zlib.deflateRawSync(data) : data
    const lh = Buffer.alloc(30)
    lh.writeUInt32LE(0x04034b50, 0)
    lh.writeUInt16LE(20, 4)
    lh.writeUInt16LE(method, 8)
    lh.writeUInt32LE(comp.length, 18)
    lh.writeUInt32LE(data.length, 22)
    lh.writeUInt16LE(nameBuf.length, 26)
    const local = Buffer.concat([lh, nameBuf, comp])
    const ch = Buffer.alloc(46)
    ch.writeUInt32LE(0x02014b50, 0)
    ch.writeUInt16LE(20, 4)
    ch.writeUInt16LE(20, 6)
    ch.writeUInt16LE(method, 10)
    ch.writeUInt32LE(comp.length, 20)
    ch.writeUInt32LE(data.length, 24)
    ch.writeUInt16LE(nameBuf.length, 28)
    ch.writeUInt32LE(offset, 42)
    centrals.push(Buffer.concat([ch, nameBuf]))
    locals.push(local)
    offset += local.length
  }
  const cd = Buffer.concat(centrals)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(entries.length, 8)
  eocd.writeUInt16LE(entries.length, 10)
  eocd.writeUInt32LE(cd.length, 12)
  eocd.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, cd, eocd])
}

/** 拼一个最小 ustar tar.gz */
function makeTarGz(files) {
  const chunks = []
  for (const f of files) {
    const data = Buffer.from(f.content)
    const h = Buffer.alloc(512)
    h.write(f.name, 0, 'utf8')
    h.write('0000644\0', 100)
    h.write('0000000\0', 108)
    h.write('0000000\0', 116)
    h.write(data.length.toString(8).padStart(11, '0') + '\0', 124)
    h.write('00000000000\0', 136)
    h.write('00000000000\0', 148)
    h.write(f.type || '0', 156)
    h.write('ustar\0', 257)
    h.write('00', 263)
    const pad = Buffer.alloc((512 - (data.length % 512)) % 512)
    chunks.push(h, data, pad)
  }
  chunks.push(Buffer.alloc(1024))
  return zlib.gzipSync(Buffer.concat(chunks))
}

/** 在 scratch 里铺一个最小 repo + DevEnv，返回路径与 vendor 写入器 */
function makeStage(dir) {
  const repo = join(dir, 'repo')
  mkdirSync(join(repo, 'scripts', 'ops'), { recursive: true })
  mkdirSync(join(repo, 'scripts', 'lib'), { recursive: true })
  mkdirSync(join(repo, 'deploy', 'machine'), { recursive: true })
  copyFileSync(SCRIPT, join(repo, 'scripts', 'ops', 'vendor-lock-place.mjs'))
  copyFileSync(join(ROOT, 'scripts', 'lib', 'script-utils.mjs'), join(repo, 'scripts', 'lib', 'script-utils.mjs'))
  const devenv = join(dir, 'DevEnv')
  mkdirSync(join(devenv, 'tools', 'vendor'), { recursive: true })
  return {
    script: join(repo, 'scripts', 'ops', 'vendor-lock-place.mjs'),
    lock: join(repo, 'deploy', 'machine', 'vendor.lock.json'),
    devenv,
    addVendor(v, fileName, content) {
      const d = join(devenv, 'tools', 'vendor', v.name)
      mkdirSync(d, { recursive: true })
      writeFileSync(join(d, fileName), content)
      return { ...v, sha256: v.sha256 === undefined ? sha(Buffer.from(content)) : v.sha256 }
    },
    run(args, extraEnv = {}) {
      const r = spawnSync(process.execPath, [join(repo, 'scripts', 'ops', 'vendor-lock-place.mjs'), ...args], {
        encoding: 'utf8',
        env: { ...process.env, IHUI_DEVENV_ROOT: devenv, ...extraEnv },
        timeout: 60_000,
      })
      return { code: r.status, out: r.stdout || '', err: r.stderr || '' }
    },
  }
}

test('safeSegments：穿越/绝对/盘符条目一律拒绝', () => {
  assert.equal(P.safeSegments('../evil.txt'), null)
  assert.equal(P.safeSegments('a/../../b'), null)
  assert.equal(P.safeSegments('/etc/passwd'), null)
  assert.equal(P.safeSegments('C:\\Windows\\x.dll'), null)
  assert.deepEqual(P.safeSegments('./a/b.txt'), ['a', 'b.txt'])
  assert.deepEqual(P.safeSegments('a\\b\\c.txt'), ['a', 'b', 'c.txt'])
})

test('zip（store+deflate）与 tar.gz 真解文件，穿越条目跳过', () => {
  const dir = mkScratch('vendor-place-extract')
  try {
    const zipOut = join(dir, 'zipout')
    mkdirSync(zipOut)
    const zip = makeZip([
      { name: 'top/hello.txt', content: 'hello', deflate: true },
      { name: 'top/raw.txt', content: 'raw', deflate: false },
      { name: '../escape.txt', content: 'bad' },
    ])
    P.extractZipTo(zip, zipOut)
    assert.equal(readFileSync(join(zipOut, 'top', 'hello.txt'), 'utf8'), 'hello')
    assert.equal(readFileSync(join(zipOut, 'top', 'raw.txt'), 'utf8'), 'raw')
    assert.equal(existsSync(join(dir, 'escape.txt')), false)

    const tarOut = join(dir, 'tarout')
    mkdirSync(tarOut)
    P.extractTarGzTo(makeTarGz([{ name: 'thing-1/a.txt', content: 'AAA' }]), tarOut)
    assert.equal(readFileSync(join(tarOut, 'thing-1', 'a.txt'), 'utf8'), 'AAA')
  } finally {
    rmScratch(dir)
  }
})

test('全流程：--apply 落位（目录拍平 / 目标文件 / tar.gz / msi / system），再跑幂等，--verify 可判', () => {
  const dir = mkScratch('vendor-place-e2e')
  try {
    const s = makeStage(dir)
    const dirZip = makeZip([
      { name: 'app-1.0/bin/tool.exe', content: 'TOOL' },
      { name: 'app-1.0/data.txt', content: 'DATA', deflate: true },
    ])
    const fileZip = makeZip([{ name: 'app-1.0/bin/other.exe', content: 'OTHER' }])
    const tarGz = makeTarGz([{ name: 'thing-1/a.txt', content: 'AAA' }])
    const vendors = [
      s.addVendor({ name: 'demo-dir', version: '1.0', url: 'https://example.invalid/a.zip', target: 'monitor/demo/app-1.0' }, 'demo.zip', dirZip),
      s.addVendor({ name: 'demo-file', version: '1.0', url: 'https://example.invalid/b.zip', target: 'monitor/bin/other.exe' }, 'demo.zip', fileZip),
      s.addVendor({ name: 'demo-tar', version: '1.0', url: 'https://example.invalid/c.tar.gz', target: 'runtimes/thing' }, 'thing.tar.gz', tarGz),
      s.addVendor({ name: 'demo-msi', version: '1.0', url: 'https://example.invalid/d.msi', target: 'runtimes/msi' }, 'x.msi', Buffer.from('MSI')),
      s.addVendor({ name: 'demo-sys', version: '1.0', url: 'https://example.invalid/e.zip', target: 'system' }, 'e.zip', Buffer.from('SYS')),
    ]
    writeFileSync(s.lock, JSON.stringify({ version: 1, vendors }))

    // 干跑不写盘
    let r = s.run(['--json'])
    assert.equal(r.code, 0, r.err)
    assert.equal(JSON.parse(r.out).rows.find((x) => x.name === 'demo-dir').status, 'would-place')
    assert.equal(existsSync(join(s.devenv, 'monitor', 'demo', 'app-1.0')), false)

    // verify 在落位前应判缺件退出 1
    assert.equal(s.run(['--verify', '--json']).code, 1)

    // 首次 apply
    r = s.run(['--apply', '--json'])
    assert.equal(r.code, 0, r.err + r.out)
    const j = JSON.parse(r.out)
    const st = Object.fromEntries(j.rows.map((x) => [x.name, x.status]))
    assert.equal(st['demo-dir'], 'placed')
    assert.equal(st['demo-file'], 'placed')
    assert.equal(st['demo-tar'], 'placed')
    assert.equal(st['demo-msi'], 'skip-manual')
    assert.equal(st['demo-sys'], 'skip-system')

    assert.equal(readFileSync(join(s.devenv, 'monitor', 'demo', 'app-1.0', 'bin', 'tool.exe'), 'utf8'), 'TOOL')
    assert.equal(readFileSync(join(s.devenv, 'monitor', 'demo', 'app-1.0', 'data.txt'), 'utf8'), 'DATA')
    assert.equal(readFileSync(join(s.devenv, 'monitor', 'bin', 'other.exe'), 'utf8'), 'OTHER')
    assert.equal(readFileSync(join(s.devenv, 'runtimes', 'thing', 'a.txt'), 'utf8'), 'AAA')

    // 再跑：全部 in-place（幂等）
    r = s.run(['--apply', '--json'])
    assert.equal(r.code, 0, r.err)
    const j2 = JSON.parse(r.out)
    assert.equal(j2.rows.find((x) => x.name === 'demo-dir').status, 'in-place')
    assert.equal(j2.rows.find((x) => x.name === 'demo-file').status, 'in-place')
    assert.equal(j2.rows.find((x) => x.name === 'demo-tar').status, 'in-place')

    // verify 落位后：非 system 的都已到位（msi 缺 target 仍算 missing → 退出 1；这里删掉 msi 条目再验）
    writeFileSync(s.lock, JSON.stringify({ version: 1, vendors: vendors.filter((v) => v.name !== 'demo-msi') }))
    assert.equal(s.run(['--verify']).code, 0)
  } finally {
    rmScratch(dir)
  }
})

test('sha256 与锁不一致 ⇒ sha-mismatch、退出 1、不落盘', () => {
  const dir = mkScratch('vendor-place-sha')
  try {
    const s = makeStage(dir)
    const zip = makeZip([{ name: 'top/x.txt', content: 'X' }])
    const v = s.addVendor(
      { name: 'bad-sha', version: '1.0', url: 'https://example.invalid/a.zip', target: 'monitor/bad', sha256: '0'.repeat(64) },
      'a.zip',
      zip,
    )
    writeFileSync(s.lock, JSON.stringify({ version: 1, vendors: [v] }))
    const r = s.run(['--apply', '--json'])
    assert.equal(r.code, 1)
    assert.equal(JSON.parse(r.out).rows[0].status, 'sha-mismatch')
    assert.equal(existsSync(join(s.devenv, 'monitor', 'bad')), false)
  } finally {
    rmScratch(dir)
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
