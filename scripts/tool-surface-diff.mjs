#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 双栈工具面盘点（FC-A06）：把 ai-service 与 cli 的工具清单拉到一起，
 * 输出「共有 / 仅服务端 / 仅 CLI / 同名但参数结构不同」四张表。
 *
 * 口径：只比 name、properties 键集合、required 集合，不比描述文本；
 * 两端 schema 形状本来就不同（Python 用 JSON Schema，CLI 用 parameters + required 平铺），
 * 逐字节比会把所有工具都报成不同，反而看不见真差异。
 */

import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const argValue = (name) => {
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : undefined
}
const PYTHON =
  argValue('--python') ||
  (process.platform === 'win32'
    ? join(REPO, 'apps', 'ai-service', '.venv', 'Scripts', 'python.exe')
    : 'python3')
const CLI_DIR = join(REPO, 'apps', 'cli')
const TSX = join(CLI_DIR, 'node_modules', 'tsx', 'dist', 'cli.mjs')
const OUT_DIR = argValue('--out') || join(REPO, 'benchmarks', 'tool-use', 'reports')
const MARKER = '===TOOL_SURFACE_JSON==='

if (!existsSync(PYTHON)) {
  console.error(`[tool-surface-diff] python not found: ${PYTHON}`)
  process.exit(2)
}
if (!existsSync(TSX)) {
  console.error(`[tool-surface-diff] tsx not found: ${TSX}`)
  process.exit(2)
}

const PY_CODE = `
import json, sys
sys.path.insert(0, '.')
from app.services.mcp_server import mcp_server
payload = []
for tool in mcp_server.list_tools():
    schema = tool.input_schema or {}
    payload.append({
        'name': tool.name,
        'description': tool.description or '',
        'properties': sorted((schema.get('properties') or {}).keys()),
        'required': sorted(schema.get('required') or []),
    })
sys.stderr.write('${MARKER}' + json.dumps(payload, ensure_ascii=False))
`

function runOrExit(label, command, args, options) {
  const result = spawnSync(command, args, { encoding: 'utf8', ...options })
  if (result.error) {
    console.error(`[tool-surface-diff] ${label} failed: ${result.error.message}`)
    process.exit(2)
  }
  if (result.status !== 0) {
    console.error(`[tool-surface-diff] ${label} exit ${result.status}`)
    console.error((result.stderr || '').slice(-2000))
    process.exit(2)
  }
  return result
}

const pyResult = runOrExit('python export', PYTHON, ['-u', '-c', PY_CODE], {
  cwd: join(REPO, 'apps', 'ai-service'),
})
const markerIndex = (pyResult.stderr || '').lastIndexOf(MARKER)
if (markerIndex < 0) {
  console.error('[tool-surface-diff] python export marker missing')
  process.exit(2)
}
const pythonTools = JSON.parse(pyResult.stderr.slice(markerIndex + MARKER.length))

const cliResult = runOrExit(
  'cli export',
  process.execPath,
  [TSX, 'scripts/export-tool-surface.ts'],
  {
    cwd: CLI_DIR,
  },
)
const cliTools = JSON.parse(cliResult.stdout)

const byName = (tools) => new Map(tools.map((tool) => [tool.name, tool]))
const pythonByName = byName(pythonTools)
const cliByName = byName(cliTools)

const pythonOnly = [...pythonByName.keys()].filter((name) => !cliByName.has(name)).sort()
const cliOnly = [...cliByName.keys()].filter((name) => !pythonByName.has(name)).sort()
const both = [...pythonByName.keys()].filter((name) => cliByName.has(name)).sort()

const sameList = (left, right) =>
  left.length === right.length && left.every((value, index) => value === right[index])

/**
 * 刻意不对齐的参数（执行模型差异，不是缺口）。
 *
 * 判据只管"模型照服务端 schema 写了参数、CLI 会丢掉"这一种真缺口；
 * 但有些参数在 CLI 侧**根本没有可对应的机制**，硬补只会造出一个假参数。
 * 每条都必须写理由，且只对指定工具生效（不做全局通配）。
 */
const INTENTIONAL_GAPS = new Map([
  ['run_command:env', 'CLI 的子进程环境走 blockedEnvVars 黑名单策略，没有"逐次注入 env"的通道'],
  ['run_command:sandbox_backend', '服务端可在 docker/ssh/本地三种后端间切换，CLI 只有本地沙箱一种'],
  ['run_command:docker_image', '随上一行：CLI 无 docker 后端'],
  ['run_command:ssh_host', '随上一行：CLI 无远程 ssh 后端'],
  ['run_command:ssh_user', '随上一行：CLI 无远程 ssh 后端'],
  ['write_file:force', 'CLI 更严：覆盖已有文件必须先被确认，刻意不提供 force 跳过确认'],
  ['ask_user_question:timeout_s', 'inquirer 的 prompt 无法中途干净取消，超时会把残留输入框留在 TUI 里'],
])

const schemaMismatch = []
const aliasOnly = []
const intentional = []
for (const name of both) {
  const left = pythonByName.get(name)
  const right = cliByName.get(name)
  const rightProperties = [...right.properties].sort()
  const rightRequired = [...right.required].sort()
  // 对齐目标是"模型按服务端 schema 生成的调用，CLI 能原样接受"，所以判据是不对称的：
  // 服务端缺 CLI 有 ⇒ 只是向后兼容别名，不算缺口（旧调用仍可用）；
  // 服务端有 CLI 没有 ⇒ 真缺口（模型照服务端写的参数会被 CLI 丢掉）；
  // required 只在"服务端必填而 CLI 不"时才算冲突（服务端可选、CLI 必填同样会拦旧调用）。
  const missingInCli = left.properties.filter((prop) => !rightProperties.includes(prop))
  const extraInCli = rightProperties.filter((prop) => !left.properties.includes(prop))
  // 只有"CLI 必填而服务端可选"会拦掉合法调用（服务端必填、CLI 宽松不影响接收）。
  const requiredConflict = rightRequired.filter((prop) => !left.required.includes(prop))
  const waived = []
  const stillMissing = missingInCli.filter((prop) => {
    const reason = INTENTIONAL_GAPS.get(`${name}:${prop}`)
    if (!reason) return true
    waived.push({ prop, reason })
    return false
  })
  if (waived.length > 0) intentional.push({ name, waived })
  if (stillMissing.length > 0 || requiredConflict.length > 0) {
    schemaMismatch.push({
      name,
      pythonProperties: left.properties,
      cliProperties: rightProperties,
      pythonRequired: left.required,
      cliRequired: rightRequired,
      missingInCli: stillMissing,
      requiredConflict,
    })
  } else if (
    !sameList(left.properties, rightProperties) ||
    !sameList(left.required, rightRequired)
  ) {
    aliasOnly.push({ name, extraInCli, cliRequired: rightRequired })
  }
}

const report = {
  generatedAt: new Date().toISOString(),
  python: { count: pythonTools.length },
  cli: { count: cliTools.length },
  counts: {
    both: both.length,
    pythonOnly: pythonOnly.length,
    cliOnly: cliOnly.length,
    schemaMismatch: schemaMismatch.length,
    aliasOnly: aliasOnly.length,
    intentionalGaps: intentional.reduce((sum, item) => sum + item.waived.length, 0),
  },
  pythonOnly,
  cliOnly,
  schemaMismatch,
  aliasOnly,
  intentional,
}

const date = report.generatedAt.slice(0, 10).replaceAll('-', '')
const reportDir = OUT_DIR
mkdirSync(reportDir, { recursive: true })
const jsonPath = join(reportDir, `tool-surface-diff-${date}.json`)
const mdPath = join(reportDir, `tool-surface-diff-${date}.md`)
writeFileSync(jsonPath, JSON.stringify(report, null, 2) + '\n', 'utf8')

const lines = [
  `# 双栈工具面盘点（${date}）`,
  '',
  '| 项 | 数量 |',
  '|---|---:|',
  `| ai-service 工具 | ${report.python.count} |`,
  `| cli 工具 | ${report.cli.count} |`,
  `| 共有 | ${report.counts.both} |`,
  `| 仅 ai-service | ${report.counts.pythonOnly} |`,
  `| 仅 cli | ${report.counts.cliOnly} |`,
  `| 同名但参数结构不同 | ${report.counts.schemaMismatch} |`,
  `| 仅多兼容别名（不计缺口） | ${report.counts.aliasOnly} |`,
  `| 刻意不对齐（执行模型差异） | ${report.counts.intentionalGaps} |`,
  '',
  '## 仅 ai-service',
  '',
  ...(pythonOnly.length ? pythonOnly.map((name) => `- ${name}`) : ['- 无']),
  '',
  '## 仅 cli',
  '',
  ...(cliOnly.length ? cliOnly.map((name) => `- ${name}`) : ['- 无']),
  '',
  '## 同名但参数结构不同（缺参或必填冲突）',
  '',
  ...(schemaMismatch.length
    ? schemaMismatch.map(
        (item) =>
          `- ${item.name}：python=[${item.pythonProperties.join(', ')}] / cli=[${item.cliProperties.join(', ')}]` +
          (item.missingInCli?.length ? `；CLI 缺 ${item.missingInCli.join('/')}` : '') +
          (item.requiredConflict?.length ? `；必填冲突 ${item.requiredConflict.join('/')}` : ''),
      )
    : ['- 无']),
  '',
  '## 仅多兼容别名（CLI 额外接旧名，不影响按服务端 schema 的调用）',
  '',
  ...(aliasOnly.length
    ? aliasOnly.map((item) => `- ${item.name}：CLI 多 [${item.extraInCli.join(', ')}]`)
    : ['- 无']),
  '',
  '## 刻意不对齐（执行模型差异，不是缺口）',
  '',
  ...(intentional.length
    ? intentional.flatMap((item) =>
        item.waived.map((entry) => `- ${item.name}.${entry.prop}：${entry.reason}`),
      )
    : ['- 无']),
  '',
]
writeFileSync(mdPath, lines.join('\n'), 'utf8')

console.log(`[tool-surface-diff] python=${report.python.count} cli=${report.cli.count}`)
console.log(
  `[tool-surface-diff] both=${report.counts.both} pythonOnly=${report.counts.pythonOnly} cliOnly=${report.counts.cliOnly} schemaMismatch=${report.counts.schemaMismatch}`,
)
console.log(`[tool-surface-diff] ${jsonPath}`)

if (process.argv.includes('--fail-on-mismatch') && schemaMismatch.length > 0) {
  process.exit(1)
}
process.exit(0)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
