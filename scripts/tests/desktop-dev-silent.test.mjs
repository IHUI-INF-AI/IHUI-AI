// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 桌面开发端默认后台静默(2026-12-31 立)
//
// 李总要求:调试/测试时桌面开发端不得闪出来抢焦点,必须从代码层面把任何可能亮窗的路径堵死。
// 这里直接核验源字符串:脚本默认注入静默环境变量(只有显式 --visible 放开),
// Rust 侧把该变量纳入所有启动隐藏判定与统一亮窗出口。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8')

test('dev 启动脚本默认后台静默,只有显式 --visible 才放开', () => {
  const script = read('scripts/desktop-dev-saas.mjs')
  assert.match(
    script,
    /const visibleWindow\s*=\s*[\s\S]{0,120}--visible[\s\S]{0,120}IHUI_DEV_DESKTOP_VISIBLE/,
    '必须同时有 --visible 与 IHUI_DEV_DESKTOP_VISIBLE=1 两个显式入口',
  )
  assert.match(
    script,
    /childEnv\.IHUI_DESKTOP_SILENT_LAUNCH = '1'/,
    '默认必须给桌面壳注入 IHUI_DESKTOP_SILENT_LAUNCH=1',
  )
  assert.match(
    script,
    /childEnv\.IHUI_DESKTOP_SILENT_LAUNCH = '0'/,
    '显式可见时必须置 0 放开显示,否则调试构建默认静默会让窗口永远出不来',
  )
  assert.match(script, /windowOverride\.visible = false/, '静默时配置层也必须不可见')
  assert.match(script, /windowOverride\.skipTaskbar = true/, '静默时不得在任务栏出现按钮')

  const build = read('scripts/desktop-build.mjs')
  assert.match(
    build,
    /if \(opts\.dev\) \{[\s\S]{0,420}toolchain\.env\.IHUI_DESKTOP_SILENT_LAUNCH = '1'/,
    'desktop-build 的 dev 档也必须默认注入静默变量(覆盖 dev/dev:local/dev:cdp 入口)',
  )
  assert.match(
    build,
    /IHUI_DEV_DESKTOP_VISIBLE === '1'[\s\S]{0,160}toolchain\.env\.IHUI_DESKTOP_SILENT_LAUNCH = '0'/,
    '显式可见时必须置 0 放开显示',
  )
})

test('dev 脚本残留清理目录与构建目录同源，且带硬超时清进程树能力', () => {
  const script = read('scripts/desktop-dev-saas.mjs')
  assert.match(
    script,
    /desktopCargoTargetDir\(process\.env, process\.platform\)/,
    '清理判据必须复用 build-dir 的产物目录单源，不得写死仓库内 target',
  )
  assert.match(
    script,
    /selectDesktopVictims\(r\.stdout \|\| '', DESKTOP_TARGET_DIRS\)/,
    '必须把同源目录列表交给 selectDesktopVictims',
  )
  assert.match(script, /IHUI_DESKTOP_DEV_TIMEOUT_MS/, '自动化验证需要硬超时开关')
  assert.match(
    script,
    /killProcessTree\(/,
    '超时/信号退出必须调用进程树清理器，而不是只杀父进程',
  )
  assert.match(script, /spawnOrphanWatchdog\(process\.pid, child\.pid\)/, '父脚本被硬杀也要由看门狗兜底清孤')
  assert.match(
    script,
    /spawnOrphanWatchdog\(process\.ppid, child\.pid\)/,
    '启动它的终端/agent shell 被硬杀时也必须清掉开发端进程树',
  )
  assert.match(
    script,
    /spawn\(npmExec, args, \{/,
    '不能再使用阻塞且无超时的 spawnSync 常驻等待 tauri dev',
  )
  const runner = read('scripts/lib/desktop-verify-runner.mjs')
  assert.match(runner, /'\/PID', String\(id\), '\/T', '\/F'/, 'Windows 必须 taskkill /T 清整棵进程树')
  assert.match(
    runner,
    /export function taskkillPath\([\s\S]{0,260}System32['"`,]?[\s\S]{0,120}taskkill\.exe/,
    '清理路径必须走 System32\\taskkill.exe 绝对路径,受限 PATH 下裸 taskkill=ENOENT 会让清理静默失效',
  )
  assert.doesNotMatch(
    runner,
    /spawnSync\('taskkill'/,
    '不得再以裸名 taskkill 做超时/看门狗清理',
  )
  assert.match(
    script,
    /SYSTEM_ROOT \+ '\\\\System32\\\\taskkill\.exe'[\s\S]{0,200}C:\\\\Windows\\\\System32\\\\taskkill\.exe/,
    'desktop-dev-saas 必须解析 taskkill 绝对路径(不依赖受限 PATH)',
  )
  assert.match(
    script,
    /spawnSync\(TASKKILL_BIN, \['\/PID', pid, '\/F'\]/,
    'desktop-dev-saas 的旧实例清理也必须走 taskkill 绝对路径',
  )
  assert.match(runner, /code: 124/, '超时必须以 124 退出并让调用方收尾')
  assert.match(runner, /export function spawnOrphanWatchdog/, '孤儿看门狗必须是共享单源实现')
  assert.match(
    runner,
    /spawnOrphanWatchdog\(process\.ppid, child\.pid\)/,
    '验证脚本的父会话被硬杀后,看门狗必须补刀清子树并让脚本自然退出',
  )
  assert.match(
    runner,
    /setTimeout\(\(\) => \{[\s\S]{0,320}killProcessTree\(child\.pid\)[\s\S]{0,140}finish\(\{ code: 124/,
    '超时路径必须先杀进程树并结算,不得先调用可能阻塞的同步日志',
  )
})

test('Rust 静默判据是单一入口且优先级最高', () => {
  const prefs = read('apps/desktop/src-tauri/src/desktop_prefs.rs')
  assert.match(prefs, /pub fn silent_launch_requested_from\(raw: Option<&str>, debug_build: bool\) -> bool/)
  assert.match(prefs, /_ => debug_build/, '未设/非法环境变量时调试构建默认静默')
  assert.match(prefs, /cfg!\(debug_assertions\)/, '调试档位必须用编译期 debug_assertions 判定')
  assert.match(prefs, /pub fn silent_launch_requested\(\) -> bool/)
  assert.match(prefs, /pub fn should_start_hidden_for_launch\(/)
  assert.match(
    prefs,
    /silent_launch \|\| should_start_hidden\(launch_minimized, argv_has_minimized\)/,
    '静默请求必须压过用户偏好与 --minimized 参数',
  )
  assert.match(prefs, /静默启动请求压过所有偏好与参数字档/, '必须保留静默强制隐藏的单测锚点')
  assert.match(prefs, /静默启动环境变量判据_调试档默认静默且显式零可放开/)
})

test('Rust 所有启动隐藏判定都接入静默闸门', () => {
  const lib = read('apps/desktop/src-tauri/src/lib.rs')
  assert.match(lib, /let hidden = should_start_hidden_for_launch\(/)
  assert.match(lib, /let cold_hidden = should_start_hidden_for_launch\(/)
  assert.match(lib, /let start_hidden = should_start_hidden_for_launch\(/)
  assert.match(
    lib,
    /let cold_sync_open =[\s\S]{0,260}should_start_hidden_for_launch\(/,
    '冷启动外链同步打开分支必须受静默闸门约束',
  )
  assert.match(
    lib,
    /auto_refresh::start\(app\.handle\(\)\.clone\(\), !start_hidden && !home_wallpaper_on\)/,
    '探活自动亮窗必须由 start_hidden 关闭',
  )
})

test('Rust 窗口创建前最终强制隐藏，--config visible:true 也绕不过', () => {
  const lib = read('apps/desktop/src-tauri/src/lib.rs')
  assert.match(
    lib,
    /silent_launch_requested\(\)[\s\S]{0,600}context\.config_mut\(\)\.app\.windows[\s\S]{0,900}win\.visible = false;[\s\S]{0,200}win\.focus = false;[\s\S]{0,200}win\.skip_taskbar = true;/,
    '必须在 generate_context 之后、窗口创建之前遍历配置强制隐藏',
  )
  assert.match(
    lib,
    /win\.visible = !silent_launch_requested\(\);/,
    '冷启动外链分支不得再无条件写 win.visible = true',
  )
})

test('Rust 统一亮窗出口与托盘/快捷键/附属窗均拒绝在静默模式显示', () => {
  const lib = read('apps/desktop/src-tauri/src/lib.rs')
  assert.match(lib, /fn reveal_main_window\([\s\S]{0,240}silent_launch_requested\(\)/)
  assert.match(lib, /fn tray_reveal_main_window\([\s\S]{0,240}silent_launch_requested\(\)/)
  assert.match(lib, /fn reveal_window_to_front\([\s\S]{0,300}silent_launch_requested\(\)/)
  assert.match(lib, /fn force_windows_foreground\([\s\S]{0,200}silent_launch_requested\(\)/)
  assert.match(lib, /async fn open_admin_window\([\s\S]{0,240}silent_launch_requested\(\)/)
  assert.match(lib, /fn toggle_master_float\([\s\S]{0,240}silent_launch_requested\(\)/)
  assert.match(lib, /tray_menu_event silent_launch=1/)
  assert.match(lib, /tray_icon_event silent_launch=1/)
  assert.match(lib, /不创建托盘图标/)
  for (const combo of ['Ctrl+Shift+I', 'Ctrl+Shift+N', 'Ctrl+Shift+S', 'Ctrl+Shift+U']) {
    const escaped = combo.replace(/[+]/g, '\\+')
    assert.match(
      lib,
      new RegExp(`on_shortcut\\("${escaped}"[\\s\\S]{0,260}silent_launch_requested\\(\\)`),
      `${combo} 全局快捷键处理器必须在静默模式早退`,
    )
  }
})

test('debug 构建强制使用 dev 应用标识，绝不与生产客户端共用单实例锁', () => {
  const identity = read('apps/desktop/src-tauri/src/app_identity.rs')
  const lib = read('apps/desktop/src-tauri/src/lib.rs')
  assert.match(
    identity,
    /pub\(crate\) const PROD_IDENTIFIER: &str = "com\.ihui\.desktop"/,
    '生产标识必须是唯一常量',
  )
  assert.match(
    identity,
    /pub\(crate\) const DEV_IDENTIFIER: &str = "com\.ihui\.desktop\.dev"/,
    'dev 标识必须与 tauri.dev.json 同值',
  )
  assert.match(
    identity,
    /pub\(crate\) fn effective_identifier\([\s\S]{0,120}debug_build: bool[\s\S]{0,500}trimmed == PROD_IDENTIFIER[\s\S]{0,160}DEV_IDENTIFIER/,
    'debug 构建带生产标识时必须强制落到 dev 标识',
  )
  assert.match(
    identity,
    /pub\(crate\) fn debug_identity_is_safe[\s\S]{0,180}identifier != PROD_IDENTIFIER/,
    'debug 兜底硬闸必须拒绝生产标识',
  )
  assert.match(
    lib,
    /startup_trace\("after-generate-context"\)[\s\S]{0,900}effective_identifier\(&configured_identifier, cfg!\(debug_assertions\)\)[\s\S]{0,260}context\.config_mut\(\)\.identifier = effective_identifier/,
    '必须在 generate_context 之后、任何标识消费者之前改写运行期 identifier',
  )
  assert.match(
    lib,
    /crate::app_identity::set\(&app_identifier\);[\s\S]{0,360}debug_identity_is_safe\(&app_identifier, cfg!\(debug_assertions\)\)[\s\S]{0,180}debug-identifier-refused/,
    '运行期标识注入后必须有 debug 拒绝生产标识的硬闸',
  )
  const beforeIdentity = lib.slice(
    lib.indexOf('startup_trace("after-generate-context")'),
    lib.indexOf('let app_identifier = context.config().identifier.clone();'),
  )
  assert.ok(
    beforeIdentity.includes('effective_identifier(&configured_identifier'),
    '标识隔离必须早于 app_identifier 读取与 startup_guard::preflight',
  )
})

test('debug 实例的数据目录与投递通道必须随运行期标识隔离，绝不碰生产客户端目录', () => {
  const identity = read('apps/desktop/src-tauri/src/app_identity.rs')
  assert.match(
    identity,
    /pub\(crate\) fn local_app_data_dir\(\) -> Option<std::path::PathBuf>[\s\S]{0,260}PathBuf::from\(local\)\.join\(get\(\)\)/,
    '本地应用数据根目录必须由运行期标识单一函数解析',
  )
  const checks = [
    ['apps/desktop/src-tauri/src/lib.rs', 'startup_trace 日志目录'],
    ['apps/desktop/src-tauri/src/default_browser.rs', '外链投递收件箱'],
    ['apps/desktop/src-tauri/src/store_browser.rs', '本地凭据目录回落'],
  ]
  for (const [rel, what] of checks) {
    const src = read(rel)
    assert.ok(
      src.includes('app_identity::local_app_data_dir()'),
      `${what} 必须复用 local_app_data_dir，不得写死生产标识路径`,
    )
    assert.doesNotMatch(
      src,
      /\.join\("com\.ihui\.desktop"\)/,
      `${what} 不得再写死 com.ihui.desktop 目录（会让 debug 实例读写生产客户端数据）`,
    )
  }
  const embedded = read('apps/desktop/src-tauri/src/embedded_browser.rs')
  assert.ok(
    embedded.includes('app_identity::get()') || embedded.includes('app_identity::local_app_data_dir()'),
    'WebView 调试口文件必须走运行期标识，不能写死生产目录',
  )
  assert.doesNotMatch(
    embedded,
    /\.join\("com\.ihui\.desktop"\)/,
    'WebView 调试口文件不得再写死 com.ihui.desktop 目录',
  )
  const recovery = read('apps/desktop/src-tauri/src/auth_recovery_store.rs')
  assert.match(recovery, /fn recovery_filename\(identifier: &str\)/, '恢复凭据文件名必须按标识隔离')
  assert.match(
    recovery,
    /identifier == crate::app_identity::PROD_IDENTIFIER[\s\S]{0,120}auth-recovery\.dat/,
    '生产恢复凭据文件名必须保持兼容',
  )
  assert.match(
    recovery,
    /join\(recovery_filename\(crate::app_identity::get\(\)\)\)/,
    '恢复凭据路径必须走运行期标识，debug 不得读写生产凭据',
  )
  const tauriApp = read('apps/desktop/src-tauri/vendor/tauri-2.11.5/src/app.rs')
  assert.match(
    tauriApp,
    /fn boot_trace\(stage: &str, identifier: &str\)/,
    'vendored Tauri 启动追踪也必须接收运行期标识，不能写死生产目录',
  )
  assert.match(
    tauriApp,
    /\.join\(identifier\)\s*\.join\("logs"\)[\s\S]{0,120}startup-timing\.log/,
    'vendored Tauri 启动追踪目录必须跟随 identifier',
  )
  assert.doesNotMatch(
    tauriApp,
    /\.join\("com\.ihui\.desktop"\)/,
    'vendored Tauri 不得再写死 com.ihui.desktop 日志目录',
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
