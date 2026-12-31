// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { mkScratch, rmScratch } from '../lib/scratch-dir.mjs'
import { __test__ as B } from '../bake-desktop-latest.mjs'

const latest = {
  version: '0.1.77',
  notes: 'fixture',
  pub_date: '2026-10-20T00:00:00.000Z',
  platforms: {
    'windows-x86_64': {
      signature: 'sig-win',
      url: 'https://github.com/IHUI-INF-AI/IHUI-AI/releases/download/desktop-v0.1.77/AI_0.1.77_x64-setup.exe',
    },
    'linux-x86_64': {
      signature: 'sig-linux',
      url: 'https://github.com/IHUI-INF-AI/IHUI-AI/releases/download/desktop-v0.1.77/AI_0.1.77_amd64.AppImage',
    },
    'darwin-x86_64': {
      signature: 'sig-mac',
      url: 'https://github.com/IHUI-INF-AI/IHUI-AI/releases/download/desktop-v0.1.77/AI_universal.app.tar.gz',
    },
    'darwin-aarch64': {
      signature: 'sig-mac',
      url: 'https://github.com/IHUI-INF-AI/IHUI-AI/releases/download/desktop-v0.1.77/AI_universal.app.tar.gz',
    },
  },
}
const GITEE = 'https://gitee.com/JLSLSSZWHYXGS_0/IHUI-AI/releases/download/desktop-v0.1.77/AI_0.1.77_x64-setup.exe'

test('bakeDesktopLatest:保留 GitHub 权威直链与签名，旧 Gitee 参数也不会改写', () => {
  const r = B.bakeDesktopLatest({ latest, githubSize: 100, giteeSize: 100, giteeUrl: GITEE })
  assert.equal(r.verdict, 'preserved')
  assert.equal(r.blocked, false)
  for (const [k, v] of Object.entries(latest.platforms)) {
    assert.equal(r.data.platforms[k].url, v.url, k)
    assert.equal(r.data.platforms[k].signature, v.signature, k)
  }
  assert.ok(!JSON.stringify(r.data).includes('gitee.com'))
  assert.ok(r.reason.includes('GitHub'))
})

test('bakeDesktopLatest:缺 windows 平台 ⇒ blocked', () => {
  const r = B.bakeDesktopLatest({ latest: { ...latest, platforms: {} } })
  assert.equal(r.blocked, true)
  assert.equal(r.verdict, 'undetermined')
})

test('bakeDesktopPlatforms:全部平台原样保留 GitHub 直链，changed=0', () => {
  const r = B.bakeDesktopPlatforms({ latest })
  assert.equal(r.changed, 0)
  assert.equal(r.blocked, false)
  for (const [k, v] of Object.entries(latest.platforms)) {
    assert.equal(r.data.platforms[k].url, v.url, k)
    assert.equal(r.decisions[k].verdict, 'preserved')
  }
  assert.equal(B.bakeDesktopPlatforms({ latest: { ...latest, platforms: {} } }).blocked, true)
})

test('extractGeneratedObject 能从带水印尾行的 TS 里取回纯 JSON;坏输入返回 null', () => {
  const ts = `${B.serializeGenerated(latest)}{'\\u2060\\u200b'}`
  assert.deepEqual(B.extractGeneratedObject(ts), latest)
  assert.equal(B.extractGeneratedObject('no marker'), null)
  assert.equal(B.extractGeneratedObject('export const DESKTOP_LATEST = { bad'), null)
})

test('assetNameOf:从直链取资产名并解码;非法 URL 返回空串', () => {
  assert.equal(B.assetNameOf('https://github.com/o/r/releases/download/t/AI_x64-setup.exe'), 'AI_x64-setup.exe')
  assert.equal(B.assetNameOf('https://github.com/o/r/AI%20x64.exe'), 'AI x64.exe')
  assert.equal(B.assetNameOf('not-a-url'), '')
})

test('checkAgainstExisting:同对象通过;版本/URL 漂移逐项点名', () => {
  const baked = B.bakeDesktopLatest({ latest, githubSize: 100 }).data
  assert.equal(B.checkAgainstExisting({ existing: baked, expected: baked }).ok, true)
  const drift = { ...baked, version: '0.1.78' }
  const r = B.checkAgainstExisting({ existing: drift, expected: baked })
  assert.equal(r.ok, false)
  assert.ok(r.reason.includes('version'))

  const urlDrift = JSON.parse(JSON.stringify(baked))
  urlDrift.platforms['linux-x86_64'].url = 'https://github.com/IHUI-INF-AI/IHUI-AI/releases/download/x/y'
  const ru = B.checkAgainstExisting({ existing: urlDrift, expected: baked })
  assert.equal(ru.ok, false)
  assert.ok(ru.reason.includes('linux-x86_64'))
})

test('CLI --check:一致 exit 0,版本漂移 exit 1(只读,不写盘)', () => {
  const dir = mkScratch('bake-latest-')
  try {
    const fixture = join(dir, 'latest.json')
    const out = join(dir, 'desktop-latest.generated.ts')
    writeFileSync(fixture, JSON.stringify(latest, null, 2), 'utf8')
    const baked = B.bakeDesktopLatest({ latest, githubSize: 100 }).data
    writeFileSync(out, B.serializeGenerated(baked), 'utf8')
    const script = join(process.cwd(), 'scripts', 'bake-desktop-latest.mjs')
    const run = (...extra) =>
      spawnSync(process.execPath, [script, '--latest-json', fixture, '--out', out, ...extra], {
        stdio: ['ignore', 'pipe', 'pipe'],
        encoding: 'utf8',
        windowsHide: true,
        timeout: 120000,
      })
    const ok = run('--github-size', '100', '--check')
    assert.equal(ok.status, 0, String(ok.stderr).slice(0, 300))
    assert.ok(String(ok.stdout).includes('--check'))
    const driftData = { ...baked, version: '0.1.78' }
    writeFileSync(out, B.serializeGenerated(driftData), 'utf8')
    const drift = run('--github-size', '100', '--check')
    assert.equal(drift.status, 1, String(drift.stderr).slice(0, 300))
    assert.equal(readFileSync(out, 'utf8'), B.serializeGenerated(driftData), '--check 不得写盘')
  } finally {
    rmScratch(dir)
  }
})
