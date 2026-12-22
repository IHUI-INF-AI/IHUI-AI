// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 程序发布平台注册表一致性回归:共享 TS 表是唯一真相源,桌面端 Rust 的登录主机白名
// 单与开机自动保活标签必须逐一跟齐,避免新增平台只改了界面而桌面端拒绝打开/不保活。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const SHARED = fileURLToPath(
  new URL('../../../packages/shared/src/constants/store-platforms.ts', import.meta.url),
)
const RUST = fileURLToPath(new URL('../src-tauri/src/store_browser.rs', import.meta.url))

function readSharedPlatforms() {
  const source = readFileSync(SHARED, 'utf8')
  const rows = [
    ...source.matchAll(
      /\{\s*providerCode:\s*'([^']+)',\s*label:\s*'[^']+',\s*loginUrl:\s*'([^']+)'/g,
    ),
  ]
  return rows.map((m) => ({
    code: m[1],
    loginUrl: m[2],
    host: new URL(m[2]).hostname,
  }))
}

function section(source, declaration) {
  const start = source.indexOf(declaration)
  assert.notEqual(start, -1, `${declaration} 必须存在`)
  const end = source.indexOf('];', start)
  assert.notEqual(end, -1, `${declaration} 必须以 ]; 结束`)
  return source.slice(start, end)
}

test('共享程序发布平台表覆盖全部现有发布渠道', () => {
  const platforms = readSharedPlatforms()
  const codes = platforms.map((p) => p.code)
  assert.equal(new Set(codes).size, codes.length, '平台码不得重复')
  for (const code of [
    'huawei-agc',
    'xiaomi-store',
    'oppo-store',
    'vivo-store',
    'honor-store',
    'yyb-store',
    'google-play',
    'wechat-mp',
    'alipay-open',
    'douyin-open',
    'baidu-miniapp',
    'kuaishou-open',
    'app-store-connect',
    'chrome-web-store',
  ]) {
    assert.equal(codes.includes(code), true, `缺少程序发布平台 ${code}`)
  }
})

test('桌面端登录主机白名单与共享表逐项一致', () => {
  const platforms = readSharedPlatforms()
  const rust = readFileSync(RUST, 'utf8')
  const hosts = new Map(
    [
      ...section(rust, 'const STORE_PLATFORM_LOGIN_HOSTS').matchAll(/\("([^"]+)",\s*"([^"]+)"\)/g),
    ].map((m) => [m[1], m[2]]),
  )
  for (const platform of platforms) {
    assert.equal(
      hosts.get(platform.code),
      platform.host,
      `${platform.code} 的登录主机必须是 ${platform.host}`,
    )
  }
  assert.deepEqual(
    [...hosts.keys()].sort(),
    platforms.map((p) => p.code).sort(),
    '白名单不得残留共享表里已删除的平台',
  )
})

test('桌面端开机保活标签与共享表逐项一致', () => {
  const platforms = readSharedPlatforms()
  const rust = readFileSync(RUST, 'utf8')
  const autoOpen = [
    ...section(rust, 'const STORE_AUTO_OPEN').matchAll(/provider_code:\s*"([^"]+)"/g),
  ].map((m) => m[1])
  assert.deepEqual(
    [...autoOpen].sort(),
    platforms.map((p) => p.code).sort(),
    '每个程序发布平台都必须纳入桌面端自动打开与保活',
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
