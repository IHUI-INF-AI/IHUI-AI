// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 回归钉（2026-12-25）:桌面端远程页(/www.aizhs.top)经 invokeIpc 调的 web 注册表命令,
// 必须同时出现在 build.rs 的 AppManifest commands 表与 capabilities/default.json 的
// allow-* 清单里。缺任一处,远程页调用都会被 Tauri ACL 拒,前端只能显示「预览失败」。
//
// 立因:2026-12-24 01:43 的提交重排这两张表时,把 2026-12-23 刚登记的
// read_opened_local_file 一起删掉,「双击关联文件 / 打开方式」打开文档全部失败。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../../..', import.meta.url))
const BUILD_RS = join(ROOT, 'apps/desktop/src-tauri/build.rs')
const DEFAULT_CAP = join(ROOT, 'apps/desktop/src-tauri/capabilities/default.json')
const WEB_COMMANDS = join(ROOT, 'apps/web/src/lib/desktop-commands.ts')

/** build.rs 里 `AppManifest::new().commands(&[ ... ])` 那段命令表。 */
function readBuildCommands() {
  const src = readFileSync(BUILD_RS, 'utf8')
  const start = src.indexOf('AppManifest::new().commands(&[')
  assert.notEqual(start, -1, 'build.rs 里找不到 AppManifest::new().commands(&[ 命令表')
  const rest = src.slice(start)
  const end = rest.indexOf('])')
  assert.notEqual(end, -1, 'build.rs 的命令表没有闭合 ])')
  return new Set([...rest.slice(0, end).matchAll(/"([a-z0-9_]+)"/g)].map((m) => m[1]))
}

/** capabilities/default.json 的 allow-<kebab> 权限集合(转成 snake_case 命令名)。 */
function readDefaultAllowCommands() {
  const caps = JSON.parse(readFileSync(DEFAULT_CAP, 'utf8'))
  const perms = (caps.permissions ?? []).filter((p) => typeof p === 'string')
  return new Set(
    perms
      .filter((p) => p.startsWith('allow-'))
      .map((p) => p.slice('allow-'.length).replaceAll('-', '_')),
  )
}

/** web 侧 DESKTOP_COMMANDS 的值(命令名唯一注册表)。 */
function readWebRegistryCommands() {
  const src = readFileSync(WEB_COMMANDS, 'utf8')
  const block = (src.split('export const DESKTOP_COMMANDS = {')[1] ?? '').split('} as const')[0]
  return [...block.matchAll(/:\s*'([a-z0-9_]+)'/g)].map((m) => m[1])
}

test('read_opened_local_file 在 build.rs 命令表与 default.json 远程授权里都登记', () => {
  const build = readBuildCommands()
  const allow = readDefaultAllowCommands()
  assert.equal(
    build.has('read_opened_local_file'),
    true,
    'build.rs 命令表缺 read_opened_local_file:远程页调用会被 Tauri ACL 拒,打开本地文件显示「预览失败」',
  )
  assert.equal(
    allow.has('read_opened_local_file'),
    true,
    'capabilities/default.json 缺 allow-read-opened-local-file:远程页读不到用户打开的文件',
  )
})

test('远控页 remote_host_engine_* 与 remote_transport_* 在 build.rs 与 default.json 都登记', () => {
  const build = readBuildCommands()
  const allow = readDefaultAllowCommands()
  for (const cmd of [
    'remote_host_engine_status',
    'remote_host_engine_ensure',
    'remote_host_engine_stop',
    'remote_transport_connect',
    'remote_transport_disconnect',
    'remote_transport_status',
  ]) {
    assert.equal(build.has(cmd), true, `build.rs 命令表缺 ${cmd}`)
    assert.equal(allow.has(cmd), true, `default.json 缺 allow-${cmd.replaceAll('_', '-')}`)
  }
})

test('default.json 里每个 allow-* 都在 build.rs 命令表有对应命令', () => {
  const build = readBuildCommands()
  const allow = readDefaultAllowCommands()
  const missing = [...allow].filter((cmd) => !build.has(cmd))
  assert.deepEqual(
    missing,
    [],
    `default.json 授权了但 build.rs 没登记的命令(远程页会调用失败): ${missing.join(', ')}`,
  )
})

test('web 注册表里除历史存量外,命令都能在 build.rs 与 default.json 找到', () => {
  // 2026-12-25 现状:以下 7 条在 lib.rs 已注册但从未进 build.rs 命令表与 default.json,
  // 属既有存量(与本钉所防的 read_opened_local_file 漏登记不同批),单列不计入本断言。
  const KNOWN_LEGACY_MISSING = new Set([
    'set_home_wallpaper_mode',
    'default_browser_status',
    'default_browser_register',
    'default_browser_open_settings',
  ])
  const build = readBuildCommands()
  const allow = readDefaultAllowCommands()
  const broken = readWebRegistryCommands().filter(
    (cmd) => !KNOWN_LEGACY_MISSING.has(cmd) && (!build.has(cmd) || !allow.has(cmd)),
  )
  assert.deepEqual(broken, [], `以下 web 注册表命令远程页调不通: ${broken.join(', ')}`)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
