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
const STORE_UI_FILES = [
  fileURLToPath(
    new URL('../../web/app/(main)/admin/relay/account-pool/store-accounts-tab.tsx', import.meta.url),
  ),
  fileURLToPath(
    new URL(
      '../../web/app/(main)/admin/relay/account-pool/components/store-account-dialogs.tsx',
      import.meta.url,
    ),
  ),
  fileURLToPath(
    new URL('../../web/app/(main)/admin/relay/account-pool/page.tsx', import.meta.url),
  ),
]
const PUBLISH_COOKIE_RULES = fileURLToPath(
  new URL('../../ai-service/app/services/publish/platform_cookie_domains.py', import.meta.url),
)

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

test('程序发布分类必须与内容发布平台分名，禁止再用含混的「发布平台」', () => {
  const shared = readFileSync(SHARED, 'utf8')
  const label = shared.match(/export const STORE_CATEGORY_LABEL\s*=\s*'([^']+)'/)?.[1]
  assert.equal(label, '程序发布', '号池程序发布分类名必须固定为「程序发布」')
  assert.doesNotMatch(label, /发布平台|媒体/, '分类名不得与内容/媒体发布平台混淆')

  for (const file of [...STORE_UI_FILES, RUST]) {
    const source = readFileSync(file, 'utf8')
    const ambiguous = source.match(/(?<!程序)(?<!内容)发布平台/g)
    assert.equal(
      ambiguous,
      null,
      `${file} 出现含混的「发布平台」,应写成「程序发布平台」或「内容发布平台」`,
    )
  }
})

test('程序发布平台码不得与内容发布平台账号码重叠', () => {
  const storeCodes = new Set(readSharedPlatforms().map((p) => p.code))
  const publishSource = readFileSync(PUBLISH_COOKIE_RULES, 'utf8')
  const publishCodes = [
    ...publishSource.matchAll(/^\s{4}"([a-z0-9_-]+)":\s*_rule\(/gm),
  ].map((m) => m[1])
  assert.ok(publishCodes.length > 0, '必须能读到内容发布平台的账号码')
  for (const code of storeCodes) {
    assert.equal(
      publishCodes.includes(code),
      false,
      `程序发布平台码 ${code} 与内容发布平台账号码撞名，必须分池命名`,
    )
  }
})

test('程序发布自动保活必须真正接线到启动入口，并具备隐藏后台窗与本机种子兜底', () => {
  const rust = readFileSync(RUST, 'utf8')
  const lib = readFileSync(
    fileURLToPath(new URL('../src-tauri/src/lib.rs', import.meta.url)),
    'utf8',
  )
  assert.match(
    lib,
    /store_browser::auto_open_store_accounts\(app\.handle\(\)\)/,
    '启动 setup 必须调用程序发布自动保活入口，不能只有函数定义',
  )
  assert.match(
    rust,
    /fn ensure_background_store_windows\(/,
    '必须能从登录态种子补建后台保活窗',
  )
  assert.match(
    rust,
    /WebviewWindowBuilder::new\([\s\S]*?\.visible\(false\)[\s\S]*?\.data_directory\(/,
    '后台保活窗必须隐藏创建并使用独立持久资料目录',
  )
  assert.match(
    rust,
    /fn local_seed_path\(\)[\s\S]*?com\.ihui\.desktop[\s\S]*?store-sessions\.json/,
    '本机未挂同步盘时必须回落到桌面端数据目录保存登录态种子',
  )
  assert.match(
    rust,
    /store_platform_cookies\(app, p\.provider_code, p\.default_uid\)/,
    '种子回写必须能从后台保活窗取到 Cookie',
  )
  assert.match(
    rust,
    /dotted_keys/,
    '种子回写必须保留平台根域的跨子域前导点，避免重启后登录态降级为 host-only',
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
