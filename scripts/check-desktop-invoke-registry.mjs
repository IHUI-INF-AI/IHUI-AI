// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * L05/RP-8 桌面通道注册表棘轮(2026-11-26)。
 *
 * 两条判据:
 *  1. `apps/web/src` 里不许再出现 `invoke('<字面量>'` —— 命令名只能来自
 *     `apps/web/src/lib/desktop-commands.ts`;调用点写字符串就是第二真相源。
 *  2. 注册表里的每个值必须在 Rust 侧真实存在(`fn <name>` 能在 `apps/desktop/src-tauri/src`
 *     找到)—— 登记一个不存在的命令,等于给前端发一张永远打不通的号码。
 *
 * 取材纪律(门 118):只用 `git grep` 列行,正文用 face-reader 读 worktree 面。
 * 入口纪律(门 194):末尾 direct-run 守卫。
 */

import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { readWorktreeFile } from './lib/face-reader.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const REGISTRY = 'apps/web/src/lib/desktop-commands.ts'
const NATIVE_MANIFEST = 'apps/desktop/src-tauri/src/native_bridge.rs'
/** L04 暴露面预算:注册表就是 web→Rust 的完整暴露面。
 *  2026-12-06 增 3 个 remote_transport_* + embedded_browser_dock_tabs,预算 20→24。 */
// 2026-12-13:增 embedded_browser_dock_repair(浏览器停靠页修复)与 set_home_wallpaper_mode
// (首页常驻桌面一键设置),预算 24→28;两侧清单已同步收敛。
// 2026-12-15:增 default_browser_status/register/open_settings,预算 28→31。
// 立因:这三条原本只由 Rust 托盘 match 分支直调,web 侧一条都不需要;李总定档"托盘只留
// 偏好里勾选的项"后,「设为默认浏览器」搬到 设置 → 客户端卡,web 才第一次需要读状态/发起注册。
// 它们是同一件事的三条生命周期命令(status/register/open_settings),不是三个新能力面。
// 2026-12-23:增 desktop_hud_voice_update / desktop_hud_voice_close(桌面协作条 HUD 语音状态同步),
// 预算 31→33;两枚是同一件事(语音态/关闭)的窄桥,不扩远程文件/键鼠等高危面。
// 2026-12-24:增 desktop_hud_model_usage_update(对话流 usage 帧→桌面统计看板,仅数值),预算 33→34。
// 2026-12-24:增 desktop_xiaofang_settings_get(实时语音启动前读取本机自定义长期指令,只读),预算 34→35。
// 2026-12-24:增 desktop_hud_action(侧栏桌面操控菜单/设置页:开协作条/设置/急停/恢复/保存速度与快捷键),
// 预算 35→36;复用 HUD 既有动作入口,不新增高危面。
// 2026-12-26:增 net_accel_status / net_accel_enable / net_accel_disable(「网络加速 · 8K」本机托管:
// 查状态/一键开/一键关并还原系统代理),预算 36→39;同属一件事(开关+状态),只动 127.0.0.1 固定端口。
// 2026-12-26:增 read_opened_local_file(桌面「打开方式」读取本地文件,壳侧白名单校验),预算 39→40。
// 2026-12-27:增 net_accel_watch_8k(「网络加速 · 8K」一键看 8K 在线视频),预算 40→41;同属网络加速模块。
// 2026-12-30:增 relay_pool_login_local(预设提示词弹窗按号池账号登录/切换本机客户端),
// 预算 41→42;壳侧强制平台白名单+uid 校验+原生确认窗,不收任意命令/路径。
// 2026-12-30:增 main_window_action / ack_close_ask(桌面主窗原生最大化/还原/最小化/关闭
// 动作与关窗询问已接住应答;绕开 tao 对 visible:false 主窗的隐藏缺陷),预算 42→44。
// 2026-12-31:增 set_caption_buttons_suppressed(模态/全屏遮罩压顶时收起原生窗控三键,
// 遮罩关闭恢复;同一窗控主题桥的窄命令,只带 bool);并入当时注册表现有 45 枚 → 预算 46。
// 2027-01-02:增 smooth_tool_status / smooth_tool_enable / smooth_tool_disable(「Smooth 桌面任务栏」内置桌面工具),
// 并补齐桥清单漏登的 4 条(remote_host_engine_* 与 update_v2_disable_broker_autostart),注册=53。
const BRIDGE_BUDGET = 53

function gitGrepLines(pattern, paths) {
  try {
    return execFileSync('git', ['grep', '-n', '-E', pattern, '--', ...paths], {
      windowsHide: true,
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
      .split(/\r?\n/)
      .filter(Boolean)
  } catch (error) {
    if (error?.status === 1) return []
    throw error
  }
}

function commandExistsInRust(name) {
  try {
    const out = execFileSync(
      'git',
      ['grep', '-l', '-F', `fn ${name}`, '--', 'apps/desktop/src-tauri/src'],
      { cwd: ROOT, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
    )
    return out.trim().length > 0
  } catch (error) {
    if (error?.status === 1) return false
    throw error
  }
}

export function readRegistryValues() {
  const src = readWorktreeFile(ROOT, REGISTRY)
  const block = src.split('export const DESKTOP_COMMANDS')[1] ?? ''
  const values = []
  for (const m of block.matchAll(/\n\s+[A-Za-z0-9_]+:\s*['"]([a-z0-9_]+)['"]/g)) {
    values.push(m[1])
  }
  return values
}

/** L07:壳侧 `BRIDGE_COMMANDS` 是握手清单真源,必须与 web 注册表逐名一致。 */
export function readNativeBridgeCommands() {
  const src = readWorktreeFile(ROOT, NATIVE_MANIFEST)
  const block = (src.split('pub const BRIDGE_COMMANDS')[1] ?? '').split('];')[0]
  return [...block.matchAll(/"([a-z0-9_]+)"/g)].map((m) => m[1])
}

export function main() {
  const literals = gitGrepLines("invoke\\(\\s*['\"][a-z0-9_]+['\"]", ['apps/web/src']).filter(
    (line) => !line.startsWith(`${REGISTRY}:`),
  )
  const values = readRegistryValues()
  const nativeCommands = readNativeBridgeCommands()
  const missingInRust = values.filter((name) => !commandExistsInRust(name))
  const duplicates = values.filter((name, i) => values.indexOf(name) !== i)
  const onlyWeb = values.filter((name) => !nativeCommands.includes(name))
  const onlyNative = nativeCommands.filter((name) => !values.includes(name))
  const manifestDrift = onlyWeb.length + onlyNative.length
  const overBudget = Math.max(0, values.length - BRIDGE_BUDGET)
  const offenders =
    literals.length + missingInRust.length + duplicates.length + manifestDrift + overBudget
  const state = offenders ? 'red' : 'ok'
  console.log(
    `[L05/L07 桌面通道注册表] state=${state} 注册=${values.length} 调用点字面量=${literals.length} 无对应命令=${missingInRust.length} 重名=${duplicates.length} 桥清单=${nativeCommands.length} 清单差异=${manifestDrift} 预算=${values.length}/${BRIDGE_BUDGET}`,
  )
  for (const line of literals) console.log(`  ❌ 调用点写死命令名(应改 DESKTOP_COMMANDS.*): ${line}`)
  for (const name of missingInRust) console.log(`  ❌ 注册表登记了 Rust 侧不存在的命令: ${name}`)
  for (const name of duplicates) console.log(`  ❌ 注册表内重复登记: ${name}`)
  for (const name of onlyWeb) console.log(`  ❌ web 有、壳侧握手清单缺: ${name}`)
  for (const name of onlyNative) console.log(`  ❌ 壳侧握手清单有、web 注册表缺: ${name}`)
  if (overBudget > 0) console.log(`  ❌ 暴露面超预算: ${values.length} > ${BRIDGE_BUDGET}`)
  if (!offenders) console.log('  ✅ 命令名单一来源、壳侧清单一致且未超暴露面预算')
  process.exit(offenders ? 1 : 0)
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
