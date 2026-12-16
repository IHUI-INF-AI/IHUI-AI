// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 桌面端更新就绪弹窗与“不自动重启”回归锁（2026-12-16）。
// 口径：自动检查/下载/暂存后，后端自动把主窗口带到前台显示“立即重启”胶囊；
// 安装必须由用户点击“立即重启”，任何自动 restart 都不允许回潮。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8')
const rs = read('../../apps/desktop/src-tauri/src/update_v2.rs')
const hook = read('../../apps/web/src/hooks/use-update-ready.ts')

test('更新就绪后自动把主窗口带到前台展示更新胶囊', () => {
  assert.match(rs, /fn present_ready_window\(app: &AppHandle, version: &str\)/)
  assert.match(rs, /window\.show\(\)/)
  assert.match(rs, /window\.unminimize\(\)/)
  assert.match(rs, /window\.set_focus\(\)/)
  const calls = rs.match(/present_ready_window\(app, &target\);/g) ?? []
  assert.ok(calls.length >= 2, `升级与回退两条 ready 路径都要唤起窗口，实际 ${calls.length} 处`)
  // 网页侧兜底：旧壳在 tray/最小化时也尽力把主窗口带到前台；每版本只唤起一次
  assert.match(hook, /bringMainWindowToFront/)
  assert.match(hook, /presentedVersion/)
  assert.match(hook, /presentReadyWindow/)
})

test('重启交棒必须用真实退出码 42，并不丢老版本兼容', () => {
  assert.match(rs, /std::process::exit\(RESTART_EXIT_CODE\)/)
  assert.ok(
    !/app\.exit\(RESTART_EXIT_CODE\)/.test(rs),
    'app.exit(code) 在 Windows 会退成 0，Launcher 不切版本；必须用 std::process::exit(42)',
  )
  const launcher = read('../../apps/desktop/launcher/src/main.rs')
  assert.match(launcher, /legacy_restart_handoff/)
  assert.match(launcher, /restart: handoff exit=42/)
})

test('就绪后不自动重启：安装必须由用户点“立即重启”', () => {
  assert.match(rs, /就绪后绝不自动重启/)
  assert.match(rs, /就绪后绝不自动重启：安装必须由用户点“立即重启”完成/)
  // 前端只能在用户触发 restart 后才调用 updateV2Restart；effect 里不得自动触发 restart()
  const effectBody = hook.slice(hook.indexOf('React.useEffect'), hook.indexOf('const restart ='))
  assert.ok(!/updateV2Restart\s*\(/.test(effectBody), 'effect 内不得直接调用 updateV2Restart')
  assert.ok(!/\brestart\(\)/.test(effectBody), 'effect 内不得自动调用 restart()')
  assert.match(hook, /updateV2Restart\(\)/)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
