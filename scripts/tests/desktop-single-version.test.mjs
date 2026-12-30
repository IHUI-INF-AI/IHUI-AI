// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


// 桌面端单版本铁律判据注入式回归测试：正确输入必须通过，逐条注入回潮必须咬住。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  DESKTOP_SINGLE_VERSION_FILES,
  validateDesktopSingleVersion,
} from '../lib/desktop-single-version.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const KEY = Object.fromEntries(DESKTOP_SINGLE_VERSION_FILES.map(([key, rel]) => [rel, key]))

function realSources() {
  const files = {}
  for (const [key, rel] of DESKTOP_SINGLE_VERSION_FILES) {
    files[key] = readFileSync(join(ROOT, rel), 'utf8')
  }
  return files
}

function rulesOf(files) {
  return validateDesktopSingleVersion(files).map((issue) => issue.rule)
}

test('当前仓库单版本铁律 DSV1-DSV6 全绿', () => {
  assert.deepEqual(validateDesktopSingleVersion(realSources()), [])
})

test('DSV1: mark_healthy 不再清空 previous 即红', () => {
  const files = realSources()
  files[KEY['apps/desktop/launcher/src/state.rs']] = files[
    KEY['apps/desktop/launcher/src/state.rs']
  ].replace('self.previous = None;', '// self.previous = None;')
  assert.ok(rulesOf(files).includes('DSV1'))
})

test('DSV1: cleanup_versions 重新保留 pending 即红', () => {
  const files = realSources()
  files[KEY['apps/desktop/launcher/src/state.rs']] = files[
    KEY['apps/desktop/launcher/src/state.rs']
  ].replace(
    'keep.push(state.current.clone());',
    'keep.push(state.current.clone());\n    if let Some(v) = &state.pending { keep.push(v.clone()); }',
  )
  assert.ok(rulesOf(files).includes('DSV1'))
})

test('DSV3: 更新链直接写 versions/ 目录即红', () => {
  const files = realSources()
  files[KEY['apps/desktop/src-tauri/src/update_v2.rs']] = files[
    KEY['apps/desktop/src-tauri/src/update_v2.rs']
  ].replace('staged_version_dir(&ctx.root, &target)', 'version_dir(&ctx.root, &target)')
  assert.ok(rulesOf(files).includes('DSV3'))
})

test('DSV3: GC 与重启交接失去互斥锁即红', () => {
  const files = realSources()
  files[KEY['apps/desktop/src-tauri/src/update_v2.rs']] = files[
    KEY['apps/desktop/src-tauri/src/update_v2.rs']
  ].replace(
    'let _guard = SINGLE_VERSION_LOCK',
    'let _guard = (); // SINGLE_VERSION_LOCK',
  )
  assert.ok(rulesOf(files).includes('DSV3'))
})

test('DSV4: 应用启动没有接线 GC 即红', () => {
  const files = realSources()
  files[KEY['apps/desktop/src-tauri/src/lib.rs']] = files[
    KEY['apps/desktop/src-tauri/src/lib.rs']
  ].replace('update_v2::spawn_single_version_gc(app.handle());', '')
  assert.ok(rulesOf(files).includes('DSV4'))
})

test('DSV5: 安装器恢复保留 previous 即红', () => {
  const files = realSources()
  files[KEY['apps/desktop/src-tauri/windows/installer.nsi']] = files[
    KEY['apps/desktop/src-tauri/windows/installer.nsi']
  ].replace('"previous": null', '"previous": "$R0"')
  assert.ok(rulesOf(files).includes('DSV5'))
})

test('DSV5: versions 清理循环漏掉 .. 防护即红', () => {
  const files = realSources()
  files[KEY['apps/desktop/src-tauri/windows/installer.nsi']] = files[
    KEY['apps/desktop/src-tauri/windows/installer.nsi']
  ].replace('${AndIf} $1 != ".."', '')
  assert.ok(rulesOf(files).includes('DSV5'))
})

test('DSV6: e2e 不再断言 versions/ 单目录即红', () => {
  const files = realSources()
  files[KEY['scripts/check-desktop-installer-e2e.mjs']] = files[
    KEY['scripts/check-desktop-installer-e2e.mjs']
  ].replace('versionDirs.length !== 1', 'versionDirs.length < 1')
  assert.ok(rulesOf(files).includes('DSV6'))
})

test('DSV0: 源码缺失不得静默判绿', () => {
  const files = realSources()
  delete files[KEY['apps/desktop/src-tauri/windows/installer.nsi']]
  assert.ok(rulesOf(files).includes('DSV0'))
})
