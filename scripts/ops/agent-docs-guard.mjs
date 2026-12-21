#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { makeArgHas } from '../lib/script-utils.mjs'

// agent-docs-guard.mjs — 两份助手指令文件的「分工不漂移」门（2026-12-15 立）
//
// 背景：根目录同时存在 AGENTS.md（全仓工程宪法）与 agent.md（机主行为准则）。
// 二者都被 agents_md.py 读取，刻意分工；本门只做结构校验，防止日后有人把重复正文写回去、
// 或把独有条款删掉导致"看着有、实际没规则"。
//
// 判据：
//   1. 两份文件都存在且非空；
//   2. AGENTS.md 保留中文口径与浏览器铁律正文（§0.12 / §19 的落点）；
//   3. agent.md 保留读取协议，且对上述两处用「判据引用」而不是复写正文；
//   4. agent.md 的独有条款（落盘纪律 land-file、C 盘纪律、小程序口径）仍在；
//   5. agent.md 不得出现放行浏览器的反向表述。
//
// 用法：node scripts/ops/agent-docs-guard.mjs [--repo <路径>] [--json] | --self-test
// 退出码：0 通过；1 违规；2 自检失败。
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { flagLookup } from '../lib/flag-value.mjs'

const argv = process.argv.slice(2)
const has = makeArgHas(argv)
const val = flagLookup(argv)

export function inspectDocs(agentsText, agentText) {
  const bad = []
  const need = (text, token, where) => {
    if (!text.includes(token)) bad.push(`${where} 缺少「${token}」`)
  }
  need(agentsText, '永久中文', 'AGENTS.md')
  need(agentsText, '浏览器铁律', 'AGENTS.md')
  need(agentText, '每次会话开始必须先读取本文件', 'agent.md 读取协议')
  need(agentText, '§0.12', 'agent.md 中文口径引用')
  need(agentText, '§19', 'agent.md 浏览器口径引用')
  need(agentText, 'land-file.mjs', 'agent.md 落盘纪律')
  need(agentText, 'C 盘', 'agent.md C 盘纪律')
  need(agentText, '小程序', 'agent.md 小程序口径')
  if (/允许新开\s*Chrome|可以使用测试窗口|可以自起\s*Chromium/.test(agentText)) {
    bad.push('agent.md 出现放行浏览器的反向表述')
  }
  return bad
}

function selfTest() {
  const agents = '永久中文 必须永久中文回复\n浏览器铁律 §19'
  const agentOk = [
    '每次会话开始必须先读取本文件并严格遵守',
    '判据以 `AGENTS.md` §0.12 为准',
    '浏览器铁律以 `AGENTS.md` §19 为准',
    'node scripts/land-file.mjs <path> -m "说明"',
    'C 盘只写临时区',
    '小程序端只做同步开发',
  ].join('\n')
  const cases = [
    ['两份齐备', agents, agentOk, 0],
    ['缺读取协议', agents, agentOk.replace('每次会话开始必须先读取本文件并严格遵守', ''), 1],
    ['缺中文引用', agents, agentOk.replace('§0.12', '§0'), 1],
    ['放行浏览器', agents, agentOk + '\n允许新开 Chrome 窗口', 1],
    ['AGENTS 缺铁律', '永久中文', agentOk, 1],
  ]
  let pass = 0
  for (const [name, a, b, want] of cases) {
    const got = inspectDocs(a, b).length
    const ok = (got > 0 ? 1 : 0) === want
    if (ok) pass++
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name} → 违规 ${got} 条`)
  }
  console.log(`self-test ${pass}/${cases.length}`)
  return pass === cases.length ? 0 : 1
}

if (has('--self-test')) process.exit(selfTest())

const repo = resolve(val('--repo', process.cwd()))
const read = (p) => (existsSync(p) && statSync(p).size > 300 ? readFileSync(p, 'utf8') : '')
const agentsPath = join(repo, 'AGENTS.md')
const agentPath = join(repo, 'agent.md')
const problems = []
if (!read(agentsPath)) problems.push('AGENTS.md 缺失或过小')
if (!read(agentPath)) problems.push('agent.md 缺失或过小')
if (problems.length === 0) problems.push(...inspectDocs(read(agentsPath), read(agentPath)))

if (has('--json')) {
  console.log(JSON.stringify({ ok: problems.length === 0, problems }))
} else {
  for (const p of problems) console.log(`VIOLATION ${p}`)
  console.log(`agent-docs-guard problems=${problems.length}`)
}
process.exit(problems.length === 0 ? 0 : 1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
