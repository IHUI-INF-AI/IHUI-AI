#!/usr/bin/env node
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
//
// 2026-12-23 立:AI `computer_*` 工具的动作清单在三个执行面各有一份声明:
//   1. Rust 原生桥 `apps/desktop/src-tauri/src/desktop_computer.rs::COMPUTER_ACTIONS`
//   2. Web 页面桥 `apps/web/src/hooks/use-agent-control.ts::COMPUTER_ACTIONS`
//   3. ai-service MCP 工具 `apps/ai-service/app/services/mcp_server.py::name="computer_<动作>"`
// 任意一处增删漏改,都会出现"模型调了但端不认识"(UNSUPPORTED_ACTION)或
// "端能跑但模型没工具"(漏报)的漂移。本守门逐字比较三份清单,并钉住关键接线:
//   - 原生桥上报与分发都走 desktop_computer;
//   - API 对 computer 逐动作择端 + 原生桥优先;
//   - 安全内核保留总开关、AI 输入标记、物理接管检测、本机确认框、WGC 采集。
//
// 用法:node scripts/check-desktop-computer-actions-parity.mjs [--json]

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const FILES = {
  rust: join(ROOT, 'apps/desktop/src-tauri/src/desktop_computer.rs'),
  bridge: join(ROOT, 'apps/desktop/src-tauri/src/desktop_agent_bridge.rs'),
  web: join(ROOT, 'apps/web/src/hooks/use-agent-control.ts'),
  mcp: join(ROOT, 'apps/ai-service/app/services/mcp_server.py'),
  api: join(ROOT, 'apps/api/src/routes/agent-control.ts'),
}

function read(path) {
  try {
    return readFileSync(path, 'utf8')
  } catch (error) {
    throw new Error(`读取失败 ${path}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

function parseBlockStrings(text, marker, endPattern, label) {
  const start = text.indexOf(marker)
  if (start < 0) throw new Error(`${label}: 找不到 ${marker}`)
  const tail = text.slice(start + marker.length)
  const end = tail.search(endPattern)
  if (end < 0) throw new Error(`${label}: ${marker} 后找不到闭合符`)
  const block = tail.slice(0, end)
  return [...block.matchAll(/["']([a-z_]+)["']/g)].map((m) => m[1])
}

function uniq(list) {
  return [...new Set(list)]
}

function diff(expected, actual) {
  const e = new Set(expected)
  const a = new Set(actual)
  return {
    missing: [...e].filter((x) => !a.has(x)),
    extra: [...a].filter((x) => !e.has(x)),
  }
}

const failures = []
const checks = []

function check(name, ok, detail = '') {
  checks.push({ name, ok, detail })
  if (!ok) failures.push(detail ? `${name}: ${detail}` : name)
}

try {
  const rust = read(FILES.rust)
  const bridge = read(FILES.bridge)
  const web = read(FILES.web)
  const mcp = read(FILES.mcp)
  const api = read(FILES.api)

  const rustActions = uniq(
    parseBlockStrings(rust, 'pub const COMPUTER_ACTIONS: &[&str] = &[', /\];/, 'Rust COMPUTER_ACTIONS'),
  )
  const webActions = uniq(
    parseBlockStrings(
      web,
      'const COMPUTER_ACTIONS: ComputerControlActionType[] = [',
      /\]\s*\n/,
      'Web COMPUTER_ACTIONS',
    ),
  )
  const mcpActions = uniq(
    [...mcp.matchAll(/name=\s*["']computer_([a-z_]+)["']/g)].map((m) => m[1]),
  )

  check('Rust 动作数为 10', rustActions.length === 10, `实际 ${rustActions.length}`)
  check('Web 动作数为 10', webActions.length === 10, `实际 ${webActions.length}`)
  check('MCP 动作数为 10', mcpActions.length === 10, `实际 ${mcpActions.length}`)

  const rw = diff(rustActions, webActions)
  check(
    'Rust 与 Web 动作清单逐字一致',
    rw.missing.length === 0 && rw.extra.length === 0,
    `Web 缺 [${rw.missing.join(',')}] 多 [${rw.extra.join(',')}]`,
  )
  const rm = diff(rustActions, mcpActions)
  check(
    'Rust 与 MCP 工具清单逐字一致',
    rm.missing.length === 0 && rm.extra.length === 0,
    `MCP 缺 [${rm.missing.join(',')}] 多 [${rm.extra.join(',')}]`,
  )

  // 原生桥接线:上报与分发都必须经过 desktop_computer,且 computerActions 不得再写死空数组。
  check(
    '原生桥上报 computerActions 来自 desktop_computer::reported_actions',
    /"computerActions"\s*:\s*crate::desktop_computer::reported_actions\(\)/.test(bridge),
  )
  check(
    '原生桥不再写死 "computerActions": []',
    !/"computerActions"\s*:\s*\[\s*\]/.test(bridge),
  )
  check(
    '原生桥分发 category=computer 到 desktop_computer::execute_action',
    /c == "desktop_browser" \|\| c == "computer"/.test(bridge) &&
      /crate::desktop_computer::execute_action/.test(bridge),
  )
  check(
    '原生桥 init 启动急停守护',
    /desktop_computer::spawn_guard\(app\.handle\(\)\.clone\(\)\)/.test(
      read(join(ROOT, 'apps/desktop/src-tauri/src/lib.rs')),
    ),
  )

  // API 择端:computer 逐动作过滤 + 与 desktop_browser 共用原生桥优先。
  check(
    'API computer 逐动作申报过滤',
    /if \(category === 'computer'\)[\s\S]{0,220}computerActions[\s\S]{0,220}includes\(action\)/.test(api),
  )
  check(
    'API computer 与 desktop_browser 共用原生桥优先窗口',
    /category === 'desktop_browser' \|\| category === 'computer'/.test(api),
  )

  // 安全内核关键能力(防止后续重构静默删掉安全门)。
  const security = [
    ['总开关沿用 computer_control_enabled', /computer_control_enabled\(\)/],
    ['动作前检查急停/接管', /fn begin_action\(\)[\s\S]{0,900}USER_TAKEOVER/],
    ['物理接管用 GetLastInputInfo', /GetLastInputInfo\(/],
    ['AI 注入带 dwExtraInfo 标记', /AI_INPUT_MARKER/],
    ['输入走 SendInput', /SendInput\(/],
    ['本机原生确认使用 MessageBoxW', /MessageBoxW\(/],
    ['危险文本/组合键强制确认', /ControlMode::Standard => \{[\s\S]{0,120}if danger \{[\s\S]{0,60}confirm_local\(&summary, true\)\.await/],
    ['截屏复用 remote::capture::ScreenCapture', /use crate::remote::capture::ScreenCapture;/],
    ['支持四档模式', /Guide[\s\S]{0,80}DryRun[\s\S]{0,80}StepConfirm[\s\S]{0,80}Standard/],
  ]
  for (const [name, re] of security) check(name, re.test(rust))

  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ ok: failures.length === 0, checks, failures }, null, 2))
  } else {
    for (const c of checks) {
      console.log(`${c.ok ? '✓' : '✗'} ${c.name}${c.ok || !c.detail ? '' : ` — ${c.detail}`}`)
    }
    console.log(
      failures.length === 0
        ? `\n桌面电脑控制契约守门通过:${checks.length} 项检查,动作清单 ${rustActions.length} 个。`
        : `\n桌面电脑控制契约守门失败:${failures.length} 项\n- ${failures.join('\n- ')}`,
    )
  }
  process.exit(failures.length === 0 ? 0 : 1)
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
