#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 机器自治清单审计器 —— 「进仓库」立项 P0 第一步（2026-12-16 立）
//
// 干什么：读 deploy/win/autonomy-manifest.json（旧机导出的服务/任务/外置件注册清单），
//   把里面每一条引用到的本机路径按「盘符无关」规则映射回仓库/devenv 根，逐个核对文件在不在。
//   输出分类结果（在仓库里 / 在 devenv 里 / 系统自带 / 缺件），给「哪些脚本只活在旧机盘上、
//   需要重新入库或重写」一份可复核的机器可读欠账清单。
//
// 用法：
//   node scripts/ops/audit-machine-manifest.mjs [--json] [--manifest <path>] [--devenv <dir>]
//   --json     只输出 JSON（给后续 install-machine.ps1 / admin 巡检当输入）
//   --devenv   devenv 根（默认 IHUI_DEVENV_ROOT 环境变量；没设则按仓库根所在盘派生 <盘>:\DevEnv）
//
// 退出码：0 = 审计完成（不管有没有缺件）；2 = 清单读不到/格式坏（没判 ≠ 判过）

import { readFileSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { resolve, join, dirname, basename } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(here, '..', '..')

function argOf(flag, fallback = '') {
  const i = process.argv.indexOf(flag)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback
}
const manifestPath = resolve(argOf('--manifest', join(repoRoot, 'deploy', 'win', 'autonomy-manifest.json')))
const repoParent = dirname(repoRoot)
// 跨平台同源推导（与 install-machine.ps1 / vendor-lock-fetch.mjs 一致）：仓库父目录本身叫 DevEnv 就取它（生产机 C:\DevEnv\ihui-prod），否则取 <父目录>/DevEnv（开发机 C:\IHUI-AI → C:\DevEnv、Linux 演练目录 → <演练目录>/DevEnv）
const defaultDevenvRoot = basename(repoParent).toLowerCase() === 'devenv' ? repoParent : join(repoParent, 'DevEnv')
const devenvRoot = resolve(argOf('--devenv', process.env.IHUI_DEVENV_ROOT || defaultDevenvRoot))
const jsonOnly = process.argv.includes('--json')

let manifest
try {
  manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
} catch (err) {
  console.error(`[audit-machine-manifest] 清单读不到或不是合法 JSON: ${manifestPath}\n  ${err.message}`)
  process.exit(2)
}
if (!Array.isArray(manifest.services) || !Array.isArray(manifest.tasks)) {
  console.error(`[audit-machine-manifest] 清单缺 services/tasks 数组: ${manifestPath}`)
  process.exit(2)
}

// 旧机路径 → 仓库相对 / devenv 相对 / 系统绝对 / 外置
// 相对段按 \ 切分后用平台分隔符 join：Windows 上等价原样，Linux/macOS 的脚本测试/CI 不再把仓库内文件误判成 missing-repo。
const FILE_RE = /[A-Za-z]:[\\/][^"'\s;|<>]+?\.(?:ps1|psm1|mjs|cjs|js|bat|cmd|exe|vbs|py|yml|yaml|conf|cfg|json|sql|txt)\b/g

function collectRefs(text) {
  if (!text) return []
  const hits = []
  const re = new RegExp(FILE_RE.source, 'g')
  let m
  while ((m = re.exec(String(text)))) hits.push(m[0].replace(/\//g, '\\'))
  return hits
}

function classify(rawPath) {
  const p = rawPath.replace(/\//g, '\\')
  const lower = p.toLowerCase()
  // 1) 仓库内（旧布局里两处其实都是仓库根；根目录字面值无尾分隔符也要按仓库根算）
  if (lower === 'd:\\devenv\\ihui-prod' || lower === 'd:\\ihui-ai' || lower === 'c:\\ihui-ai') {
    return { raw: p, kind: 'repo', mapped: repoRoot, exists: existsSync(repoRoot) }
  }
  for (const prefix of ['d:\\devenv\\ihui-prod\\', 'd:\\ihui-ai\\', 'c:\\ihui-ai\\']) {
    if (lower.startsWith(prefix)) {
      const rel = p.slice(prefix.length)
      const abs = join(repoRoot, ...rel.split('\\').filter(Boolean))
      return { raw: p, kind: 'repo', mapped: abs, exists: existsSync(abs) }
    }
  }
  // 2) devenv 运行时/工具/数据
  if (lower.startsWith('d:\\devenv\\')) {
    const rel = p.slice('d:\\devenv\\'.length)
    const abs = join(devenvRoot, ...rel.split('\\').filter(Boolean))
    return { raw: p, kind: 'devenv', mapped: abs, exists: existsSync(abs) }
  }
  if (lower.startsWith('d:\\baidusyncdisk\\')) {
    return { raw: p, kind: 'sync', mapped: p, exists: false }
  }
  // 2.5) 旧机用户目录（旧机账户叫 Administrator，重装后账户叫 admin）→ 当前账户用户目录，按同一语义核对
  if (lower.startsWith('c:\\users\\administrator\\')) {
    const rel = p.slice('c:\\users\\administrator\\'.length)
    const home = process.env.USERPROFILE || homedir()
    const abs = join(home, ...rel.split('\\').filter(Boolean))
    return { raw: p, kind: 'system', mapped: abs, exists: existsSync(abs) }
  }
  // 3) 系统/第三方安装目录：不属于仓库管辖，记一笔只看本机在不在
  return { raw: p, kind: 'system', mapped: p, exists: existsSync(p) }
}

function refsFromService(s) {
  const parts = [s.application, s.appParameters, s.appDirectory].filter(Boolean).join(' ')
  return collectRefs(parts)
}

function refsFromTask(t) {
  const xml = String(t.xml || '')
  const parts = []
  for (const tag of ['Command', 'Arguments', 'WorkingDirectory']) {
    const re = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'g')
    let m
    while ((m = re.exec(xml))) parts.push(m[1])
  }
  // CDATA 也可能是 <Command><![CDATA[...]]></Command>
  return collectRefs(parts.join(' '))
}

function statusOf(refs, hasAnyRef) {
  if (!hasAnyRef) return 'no-ref' // 清单里本来就没写路径（如 Cloudflared/IHUI-PG 的导出缺失）
  const repoRefs = refs.filter((r) => r.kind === 'repo')
  const devenvRefs = refs.filter((r) => r.kind === 'devenv')
  if (repoRefs.length && repoRefs.every((r) => r.exists)) return 'ok-repo'
  if (devenvRefs.length && devenvRefs.every((r) => r.exists) && !repoRefs.length) return 'ok-devenv'
  if (repoRefs.some((r) => !r.exists)) return 'missing-repo'
  if (devenvRefs.some((r) => !r.exists)) return 'missing-devenv'
  if (refs.every((r) => r.kind === 'system')) return refs.every((r) => r.exists) ? 'ok-system' : 'missing-system'
  return 'mixed'
}

const report = { generatedAt: new Date().toISOString(), repoRoot, devenvRoot, manifest: manifestPath, services: [], tasks: [], externals: [], summary: {} }
const bucket = {}

function push(kind, name, refs, hasAnyRef) {
  const item = { kind, name, status: statusOf(refs, hasAnyRef), refs }
  report[kind + 's'].push(item)
  bucket[item.status] = (bucket[item.status] || 0) + 1
}

for (const s of manifest.services) {
  const refs = refsFromService(s).map(classify)
  push('service', s.name, refs, refs.length > 0)
}
for (const t of manifest.tasks) {
  const refs = refsFromTask(t).map(classify)
  push('task', String(t.name || '').replace(/^\\/, ''), refs, refs.length > 0)
}
for (const e of Array.isArray(manifest.external) ? manifest.external : []) {
  const raw = typeof e === 'string' ? e : e?.path || e?.Path || ''
  const refs = raw ? collectRefs(raw).map(classify) : []
  if (!refs.length && raw) refs.push(classify(raw.replace(/\//g, '\\')))
  push('external', raw || JSON.stringify(e), refs, refs.length > 0)
}

report.summary = {
  services: manifest.services.length,
  tasks: manifest.tasks.length,
  external: report.externals.length,
  byStatus: bucket,
  missing: [
    ...report.services.filter((x) => x.status.startsWith('missing')).map((x) => ({ kind: 'service', name: x.name, files: x.refs.filter((r) => !r.exists).map((r) => r.raw) })),
    ...report.tasks.filter((x) => x.status.startsWith('missing')).map((x) => ({ kind: 'task', name: x.name, files: x.refs.filter((r) => !r.exists).map((r) => r.raw) })),
    ...report.externals.filter((x) => x.status.startsWith('missing')).map((x) => ({ kind: 'external', name: x.name, files: x.refs.filter((r) => !r.exists).map((r) => r.raw) })),
  ],
}

if (jsonOnly) {
  console.log(JSON.stringify(report, null, 2))
  process.exit(0)
}

console.log(`[audit-machine-manifest] repo=${repoRoot}`)
console.log(`[audit-machine-manifest] devenv=${devenvRoot}`)
console.log(`[audit-machine-manifest] 服务 ${report.summary.services} / 任务 ${report.summary.tasks} / 外置 ${report.summary.external}`)
console.log('[audit-machine-manifest] 分类统计: ' + JSON.stringify(bucket))
if (report.summary.missing.length) {
  console.log('\n=== 缺件（清单里有、仓库里没有 → 需要重写入库或改指新件） ===')
  for (const m of report.summary.missing) {
    console.log(` [${m.kind}] ${m.name}`)
    for (const f of m.files) console.log(`     - ${f}`)
  }
}
console.log('\n=== 状态不在 ok 的条目 ===')
for (const kind of ['services', 'tasks', 'externals']) {
  for (const item of report[kind]) {
    if (!item.status.startsWith('ok')) console.log(` [${kind.slice(0, -1)}] ${item.status} :: ${item.name}${item.refs.length ? ' :: ' + item.refs.map((r) => r.raw).join(' ; ') : ''}`)
  }
}
process.exit(0)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
