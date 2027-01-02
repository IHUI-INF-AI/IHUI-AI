// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


/**
 * publish-mobile-apk-from-release.mjs 的判据测试(2026-12-30 立)。
 * 判据直接 import 源文件 `__test__`,零复算(§22c):
 *  ① release 缺 APK / 缺版本自证资产 ⇒ 未判定,不猜;
 *  ② android-version.json 的 version/buildNumber/size/sha256 任一不合形态 ⇒ 未判定;
 *  ③ 资产齐备 ⇒ 带出下载地址/大小/版本号资产地址。
 */
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { __test__ as relay, main } from '../publish-mobile-apk-from-release.mjs'

test('release 文档缺 APK / 缺版本自证 ⇒ 未判定', () => {
  assert.equal(relay.pickApkReleaseAssets(null).state, 'undetermined')
  assert.match(relay.pickApkReleaseAssets({ tag_name: 'android-nightly', assets: [] }).reason, /apk-asset-missing/)
  assert.match(
    relay.pickApkReleaseAssets({
      tag_name: 'android-nightly',
      assets: [{ name: 'ihui-ai-latest.apk', browser_download_url: 'https://x/a.apk', size: 100 }],
    }).reason,
    /version-asset-missing/,
  )
})

test('资产齐备 ⇒ ok，并带出下载地址/大小', () => {
  const r = relay.pickApkReleaseAssets({
    tag_name: 'android-nightly',
    assets: [
      { name: 'ihui-ai-latest.apk', browser_download_url: 'https://x/a.apk', size: 75000000 },
      { name: 'android-version.json', browser_download_url: 'https://x/v.json', size: 300 },
    ],
  })
  assert.equal(r.state, 'ok')
  assert.equal(r.url, 'https://x/a.apk')
  assert.equal(r.size, 75000000)
  assert.equal(r.versionUrl, 'https://x/v.json')
})

test('android-version.json 的 version/buildNumber/size/sha256 任一不合形态 ⇒ 未判定', () => {
  const good = { version: '1.45.5', buildNumber: '104505000', size: 75000000, sha256: 'a'.repeat(64) }
  assert.equal(relay.judgeApkVersionDoc(JSON.stringify(good)).state, 'ok')
  assert.equal(relay.judgeApkVersionDoc({ ...good, version: '1.45' }).state, 'undetermined')
  assert.equal(relay.judgeApkVersionDoc({ ...good, buildNumber: '' }).state, 'undetermined')
  assert.equal(relay.judgeApkVersionDoc({ ...good, size: 0 }).state, 'undetermined')
  assert.equal(relay.judgeApkVersionDoc({ ...good, sha256: 'xyz' }).state, 'undetermined')
})

/** 造一个站点腿下载目录:当前版 1.49.2 + 历史 1.48.0 + 指向当前版的 302 指针。 */
function makeSiteDir() {
  const root = mkdtempSync(join(tmpdir(), 'apk-relay-gc-'))
  const dir = join(root, 'deploy', 'server-root', 'downloads', 'mobile')
  mkdirSync(dir, { recursive: true })
  const cur = 'ihui-ai-1.49.2-104902000.apk'
  const old = 'ihui-ai-1.48.0-104800000.apk'
  writeFileSync(join(dir, cur), 'cur')
  writeFileSync(join(dir, old), 'old')
  writeFileSync(
    join(dir, 'ihui-ai-latest.apk.redirect.json'),
    JSON.stringify({ url: `https://fast.aizhs.top:8443/downloads/mobile/${cur}` }),
  )
  return { root, dir, cur, old }
}

test('G1 中继每轮开跑先回收历史安装包:同版本 noop 早退也照清(不靠发新版才删)', async () => {
  const { root, dir, cur, old } = makeSiteDir()
  try {
    const lines = []
    const releaseDoc = {
      tag_name: 'android-nightly',
      assets: [
        { name: 'ihui-ai-latest.apk', browser_download_url: 'https://x/a.apk', size: 100 },
        { name: 'android-version.json', browser_download_url: 'https://x/v.json', size: 10 },
      ],
    }
    const versionDoc = { version: '1.49.2', buildNumber: '104902000', size: 100, sha256: 'a'.repeat(64) }
    const rc = await main([], {
      repoRoot: root,
      out: (m) => lines.push(m),
      err: (m) => lines.push(m),
      env: {},
      egressSource: { source: 'none' },
      githubToken: () => '',
      fetchJsonOutcome: async (url) => ({
        ok: true,
        doc: String(url).includes('/releases/tags/') ? releaseDoc : versionDoc,
      }),
      fetchImpl: async () => {
        throw new Error('noop 分支不该发任何网络请求')
      },
      readPublishedPointer: () => ({ version: '1.49.2', versionCode: '104902000' }),
    })
    assert.equal(rc, 0)
    assert.equal(existsSync(join(dir, old)), false, '历史包必须在 noop 轮就被清掉')
    assert.equal(existsSync(join(dir, cur)), true, '302 指向的当前版必须保住')
    assert.ok(lines.some((l) => /顺手回收历史安装包/.test(l)), '要打出回收结论行')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('G2 --dry-run 只演练不删;回收异常不阻断中继', async () => {
  const { root, dir, old } = makeSiteDir()
  try {
    const pr = await relay.sweepMobileDownloads({ repoRoot: root, dryRun: true })
    assert.equal(pr.ok, true)
    assert.equal(existsSync(join(dir, old)), true, 'dry-run 不许删文件')
    const boom = await relay.sweepMobileDownloads({
      repoRoot: root,
      prune: async () => {
        throw new Error('boom')
      },
    })
    assert.equal(boom.ok, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('G3 release 资产版本低于站点腿已发布版本 ⇒ 不降级发布、不告警退出 0(2027-01-02 安卓官网包每小时误报根因)', async () => {
  const { root } = makeSiteDir()
  try {
    const lines = []
    const releaseDoc = {
      tag_name: 'android-nightly',
      assets: [
        { name: 'ihui-ai-latest.apk', browser_download_url: 'https://x/a.apk', size: 100 },
        { name: 'android-version.json', browser_download_url: 'https://x/v.json', size: 10 },
      ],
    }
    const versionDoc = { version: '1.51.2', buildNumber: '105102000', size: 100, sha256: 'a'.repeat(64) }
    const rc = await main([], {
      repoRoot: root,
      out: (m) => lines.push(m),
      err: (m) => lines.push(m),
      env: {},
      egressSource: { source: 'none' },
      githubToken: () => '',
      sweepMobileDownloads: async () => ({ ok: true }),
      sweepDesktopUpdateAssets: async () => ({ ok: true }),
      fetchJsonOutcome: async (url) => ({
        ok: true,
        doc: String(url).includes('/releases/tags/') ? releaseDoc : versionDoc,
      }),
      fetchImpl: async () => {
        throw new Error('不降级分支不该下载/发布任何东西')
      },
      readPublishedPointer: () => ({ version: '1.51.5', versionCode: '105105000' }),
    })
    assert.equal(rc, 0, '旧 release 资产不得进入发布链被拒绝后 exit 1')
    assert.ok(lines.some((l) => /不降级/.test(l)), '必须明确打出不降级跳过结论')
    assert.ok(!lines.some((l) => /发现待发布版本/.test(l)), '不降级时不应进入待发布流程')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
