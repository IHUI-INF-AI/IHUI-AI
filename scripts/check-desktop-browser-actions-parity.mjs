#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 桌面端内置浏览器「动作面」三处对账(2026-12-04 立)。
//
// 病灶(2026-12-04 实测):动作白名单散在三门语言里,只有注释要求"逐项一致":
//   · Rust  apps/desktop/src-tauri/src/embedded_browser_agent.rs  AGENT_ACTIONS(执行面)
//   · web   apps/web/src/hooks/use-agent-control.ts               DESKTOP_BROWSER_ACTIONS
//   · py    apps/ai-service/app/services/mcp_server.py            _DESKTOP_BROWSER_ACTIONS
// 再加一份 apps/desktop/src-tauri/src/desktop_agent_bridge.rs 的 DESKTOP_BROWSER_ACTIONS
// (能力上报面)。这第四份当时只列了 15 个基础动作,漏掉交收权三动作 control/handoff/resume,
// 而同文件头注释写着"18 个动作"、自检 desktop_browser_selftest.rs 硬性要求 ≥18 ——
// 注释说 18、常量写 15、自检判红,三层自相矛盾。后果不是显示问题:能力上报到
// /api/agent-control/capability 只有 15,服务端据此认定端侧不认交收权,模型工具面少三项。
//
// 修法分两层:
//   ① bridge 不再自带清单,直接 use crate::embedded_browser_agent::AGENT_ACTIONS
//      (执行面与上报面同一份常量,结构上不可能漂移);
//   ② 跨语言这三份只能靠本门对账 —— 少一项 = 模型看得见调不动,多一项 = 端侧
//      明确 UNSUPPORTED_ACTION。
//
// 判据:
//   A 三处清单各自抽取得出(抽不到 ⇒ exit 2 未判定,绝不冒绿);
//   B 三处集合逐项相等(不判顺序:集合语义才是契约);
//   C bridge 不得再出现自己的 const DESKTOP_BROWSER_ACTIONS(回潮即红)。
//
// 用法:
//   node scripts/check-desktop-browser-actions-parity.mjs             # 对账
//   node scripts/check-desktop-browser-actions-parity.mjs --json      # 机读
//   node scripts/check-desktop-browser-actions-parity.mjs --self-test # 抽取器自检
//
// 应急:HUSKY_SKIP_DESKTOP_BROWSER_ACTIONS_PARITY=1(仅当抽取器本身确有误报时按,
// 不许用来掩盖真实漂移)。

import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * 按「取材面纪律」读文件(仓规 §0.4):
 *   全量档判 HEAD blob,`--staged` 判索引 blob,`--worktree` 仅人工逃生舱。
 * 取不到就抛 —— 由调用方落"未判定",绝不回落到另一个面冒充。
 * @param {string} rel 仓库相对路径
 * @param {'head'|'staged'|'worktree'} face
 */
function readFace(rel, face) {
  if (face === 'worktree') return readFileSync(join(ROOT, rel), 'utf8')
  const spec = face === 'staged' ? `:${rel}` : `HEAD:${rel}`
  return execFileSync('git', ['show', spec], {
    cwd: ROOT,
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 64 * 1024 * 1024,
  })
}

/**
 * 从源码里抽出动作名数组。
 * @param {string} text   文件全文
 * @param {RegExp} begin  起点锚(必须能匹配到数组声明行)
 * @param {(line:string)=>boolean} isEnd 终点判据
 * @param {RegExp} name   动作名(带引号,捕获组 1)
 * @returns {string[]|null} 抽不到返回 null(不折成空数组冒充"零项")
 */
export function extractActions(text, begin, isEnd, name) {
  const lines = text.split(/\r?\n/)
  const start = lines.findIndex((l) => begin.test(l))
  if (start < 0) return null
  const out = []
  for (let i = start; i < lines.length; i += 1) {
    const line = lines[i]
    const re = new RegExp(name.source, name.flags.includes('g') ? name.flags : `${name.flags}g`)
    let m
    while ((m = re.exec(line)) !== null) out.push(m[1])
    if (i > start && isEnd(line)) break
  }
  // 起点行自己也可能是终点(单行数组),上面循环已经处理;空结果按未判定
  return out.length > 0 ? out : null
}

const SOURCES = [
  {
    id: 'rust',
    label: 'Rust 执行面 AGENT_ACTIONS',
    file: 'apps/desktop/src-tauri/src/embedded_browser_agent.rs',
    begin: /pub const AGENT_ACTIONS: &\[&str\] = &\[/,
    isEnd: (l) => /^\];\s*$/.test(l),
    name: /"([a-z_]+)"/,
  },
  {
    id: 'web',
    label: 'web DESKTOP_BROWSER_ACTIONS',
    file: 'apps/web/src/hooks/use-agent-control.ts',
    // 声明形如 `const DESKTOP_BROWSER_ACTIONS: DesktopBrowserActionType[] = [`——
    // 类型注解里带 `[]`,不能写成"非等号字符"排除方括号,否则锚点永远不中。
    begin: /DESKTOP_BROWSER_ACTIONS[^=]*=\s*\[/,
    isEnd: (l) => /^\s*\]\s*;?\s*$/.test(l),
    name: /['"]([a-z_]+)['"]/,
  },
  {
    id: 'py',
    label: 'ai-service _DESKTOP_BROWSER_ACTIONS',
    file: 'apps/ai-service/app/services/mcp_server.py',
    begin: /_DESKTOP_BROWSER_ACTIONS\s*=\s*frozenset\(/,
    isEnd: (l) => /^\s*\)\s*$/.test(l),
    name: /"([a-z_]+)"/,
  },
]

const BRIDGE_FILE = 'apps/desktop/src-tauri/src/desktop_agent_bridge.rs'
const BRIDGE_FORBIDDEN = /^\s*const DESKTOP_BROWSER_ACTIONS\s*:/

function selfTest() {
  const rust = [
    'pub const AGENT_ACTIONS: &[&str] = &[',
    '    "state",',
    '    // 注释行不该被当成动作',
    '    "click",',
    '];',
  ].join('\n')
  const ts = ["const DESKTOP_BROWSER_ACTIONS = [", "  'state',", "  'click',", ']'].join('\n')
  const py = [
    '_DESKTOP_BROWSER_ACTIONS = frozenset(',
    '    {',
    '        "state",',
    '        "click",',
    '    }',
    ')',
  ].join('\n')
  const cases = [
    ['rust', extractActions(rust, SOURCES[0].begin, SOURCES[0].isEnd, SOURCES[0].name), ['state', 'click']],
    ['web', extractActions(ts, SOURCES[1].begin, SOURCES[1].isEnd, SOURCES[1].name), ['state', 'click']],
    ['py', extractActions(py, SOURCES[2].begin, SOURCES[2].isEnd, SOURCES[2].name), ['state', 'click']],
    ['抽不到返回 null', extractActions('nothing here', SOURCES[0].begin, SOURCES[0].isEnd, SOURCES[0].name), null],
  ]
  let bad = 0
  for (const [label, got, want] of cases) {
    const ok = JSON.stringify(got) === JSON.stringify(want)
    if (!ok) bad += 1
    console.log(`${ok ? '✅' : '❌'} ${label} ⇒ ${JSON.stringify(got)}`)
  }
  console.log(`─── 自检 ${cases.length - bad}/${cases.length} ───`)
  process.exit(bad === 0 ? 0 : 1)
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) return selfTest()
  const asJson = argv.includes('--json')
  // 判面:显式旗 > 环境变量 > 缺省 HEAD 面(与仓规 §0.4 一致)。
  const face = argv.includes('--staged')
    ? 'staged'
    : argv.includes('--worktree')
      ? 'worktree'
      : /^head$|^$/i.test(process.env.IHUI_GATE_FACE || '')
        ? 'head'
        : process.env.IHUI_GATE_FACE.toLowerCase()

  if (process.env.HUSKY_SKIP_DESKTOP_BROWSER_ACTIONS_PARITY === '1') {
    console.log('⚠️  HUSKY_SKIP_DESKTOP_BROWSER_ACTIONS_PARITY=1 —— 动作面对账被跳过(仅限抽取器误报)')
    return
  }

  const got = {}
  const undetermined = []
  for (const s of SOURCES) {
    let text
    try {
      text = readFace(s.file, face)
    } catch (e) {
      undetermined.push(`${s.label}:${face} 面读不到(${s.file}: ${String(e.message).split('\n')[0]})`)
      continue
    }
    const actions = extractActions(text, s.begin, s.isEnd, s.name)
    if (!actions) {
      undetermined.push(`${s.label}:抽取不到动作清单(锚点变了?${s.file})`)
      continue
    }
    got[s.id] = { label: s.label, actions, set: new Set(actions) }
  }

  // C:bridge 不得再自带清单
  let bridgeViolation = null
  try {
    const bridge = readFace(BRIDGE_FILE, face)
    const hit = bridge.split(/\r?\n/).findIndex((l) => BRIDGE_FORBIDDEN.test(l))
    if (hit >= 0) bridgeViolation = `${BRIDGE_FILE} 第 ${hit + 1} 行又出现自带的 const DESKTOP_BROWSER_ACTIONS`
  } catch {
    // 文件读不到不单独判 —— rust 那一路已经会因同一 crate 缺文件报未判定
  }

  if (undetermined.length > 0) {
    console.error('❌ 动作面对账:未判定(exit 2)')
    for (const u of undetermined) console.error(`   · ${u}`)
    process.exit(2)
  }

  const ids = SOURCES.map((s) => s.id)
  const base = got[ids[0]]
  const diffs = []
  for (const id of ids.slice(1)) {
    const cur = got[id]
    const missing = [...base.set].filter((a) => !cur.set.has(a))
    const extra = [...cur.set].filter((a) => !base.set.has(a))
    if (missing.length || extra.length) {
      diffs.push({
        against: `${base.label} → ${cur.label}`,
        missing,
        extra,
      })
    }
  }

  const summary = {
    ok: diffs.length === 0 && !bridgeViolation,
    counts: Object.fromEntries(ids.map((id) => [id, got[id].actions.length])),
    actions: got[ids[0]].actions,
    diffs,
    bridgeViolation,
  }

  if (asJson) {
    console.log(JSON.stringify(summary, null, 2))
    process.exit(summary.ok ? 0 : 1)
  }

  console.log(`动作面基数:${got[ids[0]].label} 共 ${got[ids[0]].actions.length} 项`)
  for (const id of ids.slice(1)) {
    console.log(`           ${got[id].label} 共 ${got[id].actions.length} 项`)
  }

  if (bridgeViolation) {
    console.error('')
    console.error(`❌ ${bridgeViolation}`)
    console.error('   上报面必须 import 执行面的 AGENT_ACTIONS,不许自带第二份清单 —— 两份必然漂移。')
  }

  for (const d of diffs) {
    console.error('')
    console.error(`❌ ${d.against}`)
    if (d.missing.length) console.error(`   缺:${d.missing.join(', ')}  ⇒ 模型看得见调不动`)
    if (d.extra.length) console.error(`   多:${d.extra.join(', ')}  ⇒ 端侧会回 UNSUPPORTED_ACTION`)
  }

  if (summary.ok) {
    console.log('✅ 三处动作面逐项一致')
    return
  }
  console.error('')
  console.error('处置:三处清单必须同步改;bridge 侧改为 import AGENT_ACTIONS,不要复制。')
  process.exit(1)
}

main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
