// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * publish-mobile-apk-from-release.mjs 的判据测试(2026-12-30 立)。
 * 判据直接 import 源文件 `__test__`,零复算(§22c):
 *  ① release 缺 APK / 缺版本自证资产 ⇒ 未判定,不猜;
 *  ② android-version.json 的 version/buildNumber/size/sha256 任一不合形态 ⇒ 未判定;
 *  ③ 资产齐备 ⇒ 带出下载地址/大小/版本号资产地址。
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { __test__ as relay } from '../publish-mobile-apk-from-release.mjs'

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
