// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 官网下载页快照与 v2 更新源「同号同值」守门(2026-12-31)。
// 立因:2026-12-31 一天连发 1.46.5 / 1.46.6 / 1.46.7 / 1.46.8,官网下载页快照每次都慢半拍,
// 历史上还长期停在 1.40.9(那个包缺 net-accel 运行时,别的电脑装上开 8K 直接报错)。
// 现在 desktop-feed-v2.mjs --ts-out 会自动同号(desktop-download-snapshot-sync.mjs),
// 本测试是最后一道对账:哪怕有人绕过脚本手改 v2 更新源而漏改官网快照,CI 也会当场红。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const CONFIG_DIR = resolve(HERE, '..', '..', 'apps', 'web', 'src', 'config')

function pick(text, re, label) {
  const m = text.match(re)
  if (!m) throw new Error(`读不出 ${label}`)
  return m[1]
}

test('官网下载页快照 desktop-feed.generated.ts 与 v2 更新源同号同值', () => {
  const v2 = readFileSync(resolve(CONFIG_DIR, 'desktop-feed-v2.generated.ts'), 'utf8')
  const snap = readFileSync(resolve(CONFIG_DIR, 'desktop-feed.generated.ts'), 'utf8')
  // 快照可能被 Prettier 排成多行(signature/url 换行),比对字段组合前先把空白压成单空格;
  // 签名/URL/sha256 等值本身不含空白,压缩不影响同值核对。
  const flatSnap = snap.replace(/\s+/g, ' ')

  const version = pick(v2, /"version":\s*"([^"]+)"/, 'v2.version')
  const url = pick(v2, /"url":\s*"([^"]+)"/, 'v2.payload.url')
  const size = pick(v2, /"size":\s*(\d+)/, 'v2.payload.size')
  const sha = pick(v2, /"sha256":\s*"([^"]+)"/, 'v2.payload.sha256')
  const sig = pick(v2, /"signature":\s*"([^"]+)"/, 'v2.payload.signature')

  assert.equal(
    pick(snap, /version: '([^']+)'/, 'snapshot.version'),
    version,
    '快照 version 应等于 v2 版本',
  )
  assert.equal(
    pick(snap, /resolvedFromTag: 'desktop-v([^']+)'/, 'snapshot.resolvedFromTag'),
    version,
    '快照 resolvedFromTag 应等于 desktop-v<v2 版本>',
  )
  assert.equal(snap.split(url).length - 1, 2, 'Windows 资产与更新器条目都应指向 v2 载荷 URL')
  assert.ok(
    flatSnap.includes(`sizeBytes: ${size}, format: 'Windows ZIP'`),
    'Windows 资产 sizeBytes 应与 v2 一致',
  )
  assert.ok(
    flatSnap.includes(`size: ${size}, sha256: '${sha}'`),
    'windows-x86_64 更新器条目 size/sha256 应与 v2 一致',
  )
  assert.equal(snap.split(sha).length - 1, 2, 'sha256 应出现两次(Windows 资产 + 更新器条目)')
  assert.equal(snap.split(sig).length - 1, 2, '签名应出现两次(Windows 资产 + 更新器条目)')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
