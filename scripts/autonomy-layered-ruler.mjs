#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * autonomy-layered-ruler.mjs — P1 分层尺子（T0/T1/T2/T3 + build）
 *
 * 设计口径：
 *  - 选层是纯函数：同一组路径永远选出同一组层，单测不碰磁盘/网络。
 *  - 每层独立执行：某层抛错/超时只写该层 ok=false，不污染其他层结论。
 *  - 失败回退是纯函数：任何一层红 ⇒ code-ruler-regression + 该票降权 48h。
 *  - 默认只出计划（--plan）；真跑必须显式 --run。
 *
 * 用法：
 *   node scripts/autonomy-layered-ruler.mjs --paths scripts/a.mjs,apps/api/x.ts
 *   node scripts/autonomy-layered-ruler.mjs --paths ... --run --json
 *   node scripts/autonomy-layered-ruler.mjs --self-test
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync, renameSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
// Windows 上 `spawnSync('pnpm.cmd', {shell:false})` 会直接 EINVAL/ENOENT(实测层耗时 2ms、
// 输出空 ⇒ T1/build 全红)。改成用当前 node 跑 pnpm/npx 的 JS 入口,既绕开 .cmd,
// 也不依赖调度任务继承到的 PATH。路径是本机现读事实;缺失时仍回落原命令。
const PNPM_CJS = 'D:\\DevEnv\\tools\\npm-global\\node_modules\\pnpm\\bin\\pnpm.cjs'
const NPX_CLI = 'D:\\DevEnv\\runtimes\\node\\node_modules\\npm\\bin\\npx-cli.js'
function nodeToolCommand(cmd, args) {
  if (process.platform !== 'win32') return { cmd, args }
  const base = String(cmd).replace(/\.cmd$/i, '')
  if (base === 'pnpm' && existsSync(PNPM_CJS)) return { cmd: process.execPath, args: [PNPM_CJS, ...args] }
  if (base === 'npx' && existsSync(NPX_CLI)) return { cmd: process.execPath, args: [NPX_CLI, ...args] }
  return { cmd, args }
}
const LAYER_ORDER = ['T0', 'T1', 'T2', 'T3', 'build']

const norm = (p) => String(p || '').replace(/\\/g, '/').replace(/^\.\//, '')

/**
 * 重型层“存量红”识别(2026-12-13 立):T1 的 `tsc -p` 和 build 都是**整包**命令,
 * 工作树里只要有别席未清的存量错误,任何候选都会被判回归。实测 O71 生成的两个文件
 * 零类型错误,但 apps/web 的 liquid-glass 等存量错误把 T1/build 一起打红,门禁连
 * “候选本身是干净的”都量不出来。这里只做一条窄判据:该层失败输出里**没有出现本次
 * 改动路径** ⇒ 记 baseline-debt,不阻断;出现了改动路径才按真回归拒绝。
 * 不用于 T2:相关单测失败通常只报测试名,不一定复述源路径,放宽会吞真回归。
 */
function outputMentionsAnyPath(output, paths) {
  const text = String(output || '').replace(/\\/g, '/')
  return (paths || []).some((p) => {
    const n = norm(p)
    return n.length > 0 && text.includes(n)
  })
}

/** 真诊断行必须带 `file.ts(line,col): error ...`;只有 `TS2322` 这种裸码不算,
 * 否则单测里的假 runner 会被误当“存量红”放行。 */
function hasFileDiagnostic(output) {
  return /[A-Za-z0-9_./-]+\.(?:ts|tsx|js|mjs|cjs|jsx)\(\d+,\d+\):\s*(?:error|Error)/.test(String(output || ''))
}

/** build 的报错形态常是 `./src/x.ts:12:3` 而不是 `(12,3)`;只要求出现一个文件:行:列引用。 */
function hasFileReference(output) {
  return /[A-Za-z0-9_./-]+\.(?:ts|tsx|js|mjs|cjs|jsx)(?:\(\d+,\d+\)|(?::\d+){1,2})/.test(String(output || ''))
}

/**
 * 尺子子进程的堆上限(2026-12-11 实测):`apps/web` 的 tsc 在默认 ~4G 堆上跑 181s 直接
 * `JavaScript heap out of memory` 崩掉 ⇒ T1 层恒红,任何候选都被误判回归。默认抬到 8G,
 * 可用 IHUI_RULER_HEAP_MB 覆写(机器更小时调低,不要低于 4096)。
 */
const RULER_HEAP_MB = Number(process.env.IHUI_RULER_HEAP_MB || 8192)
function rulerEnv() {
  const opts = String(process.env.NODE_OPTIONS || '').trim()
  const heap = `--max-old-space-size=${RULER_HEAP_MB}`
  return { ...process.env, NODE_OPTIONS: opts.includes('--max-old-space-size') ? opts : `${opts} ${heap}`.trim() }
}
/** 重型层的时间预算:tsc 实测 187s、单测/构建更久,默认 180s 根本不够(超时同样被记成回归)。 */
function layerTimeout(layer, base) {
  if (layer === 'build') return Math.max(base, 2_400_000)
  if (layer === 'T1' || layer === 'T2') return Math.max(base, 900_000)
  return base
}

/** 路径 → 层集合。规则写在数据里，CLI/测试共用同一张表。 */
export const PATH_RULES = [
  { prefix: 'scripts/', layers: ['T0', 'T1'], why: '脚本面：语法/自检 + 类型' },
  { prefix: 'apps/api/', layers: ['T1', 'T2', 'T3'], why: '后端面：类型 + 单测 + 冒烟' },
  { prefix: 'apps/web/', layers: ['T1', 'T2', 'build'], why: '前端面：类型 + 单测 + 构建' },
  { prefix: 'packages/', layers: ['T1', 'T2'], why: '共享包：类型 + 单测' },
  { prefix: '.husky/', layers: ['T0'], why: '钩子面：语法' },
  { prefix: 'scripts/data/', layers: ['T0', 'T1'], why: '数据面：JSON/语法 + 类型' },
]

export function layersForPaths(paths) {
  const set = new Set()
  const hits = []
  for (const raw of paths || []) {
    const p = norm(raw)
    const rule = PATH_RULES.find((r) => p.startsWith(r.prefix))
    if (rule) {
      rule.layers.forEach((l) => set.add(l))
      hits.push({ path: p, layers: rule.layers, why: rule.why })
    } else {
      set.add('T0')
      set.add('T1')
      hits.push({ path: p, layers: ['T0', 'T1'], why: '未命中专用映射：回退到 T0+T1' })
    }
  }
  const layers = LAYER_ORDER.filter((l) => set.has(l))
  return { layers, hits, empty: (paths || []).length === 0 }
}

/** 从路径推包目录（用于 T1/T2/build）。 */
export function packageDirOf(path) {
  const p = norm(path)
  const m = p.match(/^(apps\/[^/]+|packages\/[^/]+)\//)
  return m ? m[1] : null
}

function packageNameOf(dir) {
  try {
    const pkg = JSON.parse(readFileSync(join(ROOT, dir, 'package.json'), 'utf8'))
    return pkg.name || null
  } catch {
    return null
  }
}

function tsconfigOf(dir) {
  if (!dir) return existsSync(join(ROOT, 'tsconfig.json')) ? 'tsconfig.json' : null
  const p = join(ROOT, dir, 'tsconfig.json')
  return existsSync(p) ? `${dir}/tsconfig.json` : null
}

/**
 * 生成每层的命令描述；纯函数，不执行。
 *
 * t2Scope（2026-12-11 立）：
 *  - `related`（默认）：只跑与改动文件相关的测试（`vitest related`；改动本身就是测试文件时直接点名跑），
 *    解掉"整包全量恒红 ⇒ 任何候选都被拒"的死锁；未触及区域的债由每日 `--full-t2` 巡检兜。
 *  - `full`：整包 `pnpm --filter <pkg> test`，巡检/回归时用。
 */
export function planLayers({ paths, cwd = ROOT, t2Scope = 'related' } = {}) {
  const { layers } = layersForPaths(paths)
  const files = (paths || []).map(norm).filter(Boolean)
  const pkgDirs = [...new Set(files.map(packageDirOf).filter(Boolean))]
  const plans = []
  for (const layer of layers) {
    if (layer === 'T0') {
      const cmds = []
      for (const f of files.filter((x) => /\.(mjs|cjs|js)$/.test(x))) {
        cmds.push({ cmd: process.execPath, args: ['--check', join(cwd, f)], label: `node --check ${f}` })
        try {
          const text = readFileSync(join(cwd, f), 'utf8')
          if (text.includes('--self-test')) {
            cmds.push({ cmd: process.execPath, args: [join(cwd, f), '--self-test'], label: `self-test ${f}` })
          }
        } catch {
          /* 读不到就只做语法检查，由该层结果如实报错 */
        }
      }
      plans.push({ layer, label: 'T0 语法/自检', cmds })
    } else if (layer === 'T1') {
      const cmds = []
      const seen = new Set()
      for (const dir of pkgDirs.length ? pkgDirs : [null]) {
        const ts = tsconfigOf(dir)
        if (!ts || seen.has(ts)) continue
        seen.add(ts)
        cmds.push({ cmd: 'npx', args: ['tsc', '--noEmit', '-p', ts], label: `tsc ${ts}` })
      }
      plans.push({ layer, label: 'T1 类型', cmds })
    } else if (layer === 'T2') {
      const cmds = []
      for (const dir of pkgDirs) {
        const name = packageNameOf(dir)
        if (!name) continue
        const relFiles = files.filter((f) => f.startsWith(`${dir}/`)).map((f) => f.slice(dir.length + 1))
        const testFiles = relFiles.filter((f) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(f))
        if (t2Scope === 'full' || relFiles.length === 0) {
          cmds.push({ cmd: 'pnpm', args: ['--filter', name, 'test'], label: `test ${name}` })
        } else if (testFiles.length > 0) {
          cmds.push({
            cmd: 'pnpm',
            args: ['--filter', name, 'exec', 'vitest', 'run', ...testFiles, '--passWithNoTests'],
            label: `related ${name}（直跑改动测试 ${testFiles.length} 个）`,
          })
        } else {
          cmds.push({
            cmd: 'pnpm',
            args: ['--filter', name, 'exec', 'vitest', 'related', ...relFiles, '--run', '--passWithNoTests'],
            label: `related ${name}（按引用面圈 ${relFiles.length} 个改动文件）`,
          })
        }
      }
      plans.push({ layer, label: 'T2 单测', cmds })
    } else if (layer === 'T3') {
      plans.push({
        layer,
        label: 'T3 冒烟',
        cmds: [{ kind: 'health', url: 'http://127.0.0.1:8802/api/health', label: 'health /api/health' }],
      })
    } else if (layer === 'build') {
      const cmds = []
      const webDirs = [...new Set(files.filter((x) => x.startsWith('apps/web/')).map(packageDirOf).filter(Boolean))]
      for (const dir of webDirs) {
        const name = packageNameOf(dir)
        if (!name) continue
        cmds.push({ cmd: 'pnpm', args: ['--filter', name, 'build'], label: `build ${name}` })
      }
      plans.push({ layer, label: 'build 构建', cmds })
    }
  }
  return { layers, plans }
}

function runCommand(spec, { cwd, timeoutMs }) {
  if (spec.kind === 'health') {
    return fetch(spec.url, { signal: AbortSignal.timeout(Math.min(timeoutMs, 8000)) })
      .then(async (r) => ({ ok: r.ok, exitCode: r.ok ? 0 : 1, output: `${r.status} ${spec.url}` }))
      .catch((e) => ({ ok: false, exitCode: 1, output: `health failed: ${e.message}` }))
  }
  const isWin = process.platform === 'win32'
  const cmd = isWin && ['npx', 'pnpm'].includes(spec.cmd) ? `${spec.cmd}.cmd` : spec.cmd
  const t = nodeToolCommand(cmd, spec.args)
  const r = spawnSync(t.cmd, t.args, { cwd, encoding: 'utf8', timeout: timeoutMs, shell: false, env: rulerEnv() })
  const output = `${r.stdout || ''}${r.stderr || ''}`.trim()
  const timedOut = r.error && r.error.code === 'ETIMEDOUT'
  return {
    ok: r.status === 0 && !timedOut,
    exitCode: r.status ?? (timedOut ? 124 : 1),
    output: timedOut ? `timeout ${timeoutMs}ms` : output,
  }
}

/** 每层独立跑；任何一层异常只落该层。 */
export async function runLayeredRuler({ paths, cwd = ROOT, timeoutMs = 180_000, runners = {}, t2Scope = 'related' } = {}) {
  const { layers, plans } = planLayers({ paths, cwd, t2Scope })
  const results = []
  for (const plan of plans) {
    const started = Date.now()
    const tmo = layerTimeout(plan.layer, timeoutMs)
    try {
      let ok = true
      let output = ''
      let exitCode = 0
      for (const cmd of plan.cmds) {
        const runner = runners[plan.layer] || ((c) => runCommand(c, { cwd, timeoutMs: tmo }))
        const r = await runner(cmd, { cwd, timeoutMs: tmo })
        output += `${output ? '\n' : ''}[${cmd.label}] ${r.output || ''}`.trim()
        if (!r.ok) {
          const baselineDebt =
            ((plan.layer === 'T1' && hasFileDiagnostic(r.output)) ||
              (plan.layer === 'build' && hasFileReference(r.output))) &&
            (paths || []).length > 0 &&
            !outputMentionsAnyPath(r.output, paths)
          if (baselineDebt) {
            output += `\n[baseline-debt-ignored] ${plan.layer} 失败输出未出现本次改动路径 ⇒ 存量红,不阻断候选`
            continue
          }
          ok = false
          exitCode = r.exitCode ?? 1
          break
        }
      }
      results.push({ layer: plan.layer, label: plan.label, ok, exitCode, output, ms: Date.now() - started })
    } catch (e) {
      results.push({
        layer: plan.layer,
        label: plan.label,
        ok: false,
        exitCode: 1,
        output: `runner-threw: ${e?.message ?? e}`,
        ms: Date.now() - started,
      })
    }
  }
  return { ok: results.every((r) => r.ok), layers: results, selected: layers }
}

/** 同步版：供 preCommitGate 这类同步出口调用；T3 用子进程 fetch，不阻塞事件循环。 */
export function runLayeredRulerSync({ paths, cwd = ROOT, timeoutMs = 180_000, runners = {}, t2Scope = 'related' } = {}) {
  const { layers, plans } = planLayers({ paths, cwd, t2Scope })
  const results = []
  const healthScript =
    "fetch(process.argv[1],{signal:AbortSignal.timeout(7000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
  for (const plan of plans) {
    const started = Date.now()
    const tmo = layerTimeout(plan.layer, timeoutMs)
    try {
      let ok = true
      let output = ''
      let exitCode = 0
      for (const cmd of plan.cmds) {
        const runner = runners[plan.layer]
        let r
        if (runner) {
          r = runner(cmd, { cwd, timeoutMs: tmo })
        } else if (cmd.kind === 'health') {
          const x = spawnSync(process.execPath, ['-e', healthScript, cmd.url], { cwd, encoding: 'utf8', timeout: tmo, windowsHide: true })
          r = { ok: x.status === 0, exitCode: x.status ?? 1, output: `${x.stdout || ''}${x.stderr || ''}`.trim() }
        } else {
          const isWin = process.platform === 'win32'
          const exe = isWin && ['npx', 'pnpm'].includes(cmd.cmd) ? `${cmd.cmd}.cmd` : cmd.cmd
          const t = nodeToolCommand(exe, cmd.args)
          const x = spawnSync(t.cmd, t.args, { cwd, encoding: 'utf8', timeout: tmo, shell: false, env: rulerEnv() })
          const timedOut = x.error && x.error.code === 'ETIMEDOUT'
          r = {
            ok: x.status === 0 && !timedOut,
            exitCode: x.status ?? (timedOut ? 124 : 1),
            output: timedOut ? `timeout ${timeoutMs}ms` : `${x.stdout || ''}${x.stderr || ''}`.trim(),
          }
        }
        output += `${output ? '\n' : ''}[${cmd.label}] ${r.output || ''}`.trim()
        if (!r.ok) {
          const baselineDebt =
            ((plan.layer === 'T1' && hasFileDiagnostic(r.output)) ||
              (plan.layer === 'build' && hasFileReference(r.output))) &&
            (paths || []).length > 0 &&
            !outputMentionsAnyPath(r.output, paths)
          if (baselineDebt) {
            output += `\n[baseline-debt-ignored] ${plan.layer} 失败输出未出现本次改动路径 ⇒ 存量红,不阻断候选`
            continue
          }
          ok = false
          exitCode = r.exitCode ?? 1
          break
        }
      }
      results.push({ layer: plan.layer, label: plan.label, ok, exitCode, output, ms: Date.now() - started })
    } catch (e) {
      results.push({
        layer: plan.layer,
        label: plan.label,
        ok: false,
        exitCode: 1,
        output: `runner-threw: ${e?.message ?? e}`,
        ms: Date.now() - started,
      })
    }
  }
  return { ok: results.every((r) => r.ok), layers: results, selected: layers }
}

/** P1-3 降权账：48h 内同一票不再派；写入是原子替换，失败不丢旧账。 */
export function writeRulerDownweight(ticketKey, result, { root = ROOT, now = Date.now() } = {}) {
  if (!ticketKey) throw new Error('ticketKey required')
  const file = join(root, '.ihui-agent/state/ruler-downweights.json')
  let data = { version: 1, tickets: {} }
  try {
    const old = JSON.parse(readFileSync(file, 'utf8'))
    if (old && old.version === 1 && old.tickets) data = old
  } catch {
    /* 首次写或旧账坏：从空账起，不把坏 JSON 当有效账 */
  }
  const until = new Date(now + 48 * 3600_000).toISOString()
  data.tickets[ticketKey] = {
    at: new Date(now).toISOString(),
    until,
    failedLayers: (result?.layers || []).filter((l) => !l.ok).map((l) => l.layer),
    why: failureFallback(result)?.why || 'layered ruler failed',
  }
  mkdirSync(dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.tmp`
  writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`)
  renameSync(tmp, file)
  return data.tickets[ticketKey]
}

export function isRulerDownweighted(ticketKey, { root = ROOT, now = Date.now() } = {}) {
  try {
    const data = JSON.parse(readFileSync(join(root, '.ihui-agent/state/ruler-downweights.json'), 'utf8'))
    const row = data?.tickets?.[ticketKey]
    return Boolean(row && Date.parse(row.until) > now)
  } catch {
    return false
  }
}

/** P1-3：失败回退（纯函数）。 */
export function failureFallback(result) {
  if (!result || result.ok) return null
  const failed = (result.layers || []).filter((l) => !l.ok)
  return {
    action: 'code-ruler-regression',
    ticketDownweightHours: 48,
    failedLayers: failed.map((l) => l.layer),
    why: `分层尺子红:${failed.map((l) => `${l.layer}(exit=${l.exitCode})`).join(',') || 'unknown'} ⇒ 票退回池并降权 48h`,
  }
}

function selfTest() {
  let pass = 0
  let total = 0
  const check = (name, cond) => {
    total++
    if (cond) pass++
    else console.error(`FAIL: ${name}`)
  }

  const s = layersForPaths(['scripts/a.mjs'])
  check('scripts 选 T0+T1', s.layers.join(',') === 'T0,T1')
  const api = layersForPaths(['apps/api/src/x.ts'])
  check('apps/api 选 T1+T2+T3', api.layers.join(',') === 'T1,T2,T3')
  const web = layersForPaths(['apps/web/app/x.tsx'])
  check('apps/web 选 T1+T2+build', web.layers.join(',') === 'T1,T2,build')
  const mixed = layersForPaths(['scripts/a.mjs', 'apps/web/x.tsx'])
  check('混合路径取并集且按层序', mixed.layers.join(',') === 'T0,T1,T2,build')
  check('空路径只出空计划', layersForPaths([]).layers.length === 0)
  check('未知路径回退 T0+T1', layersForPaths(['docs/x.md']).layers.join(',') === 'T0,T1')
  const mixedPlan = planLayers({ paths: ['apps/api/src/x.ts', 'apps/web/app/y.tsx'] })
  const build = mixedPlan.plans.find((p) => p.layer === 'build')
  check('build 只带 apps/web 包，不带 api', Boolean(build) && build.cmds.length > 0 && build.cmds.every((c) => c.label.includes('@ihui/web')))

  return { pass, total }
}

async function selfTestAsync() {
  let pass = 0
  let total = 0
  const check = (name, cond) => {
    total++
    if (cond) pass++
    else console.error(`FAIL: ${name}`)
  }

  // 假 runner：按图返回，证明层间独立。
  const mk = (map) => (cmd, ctx) => {
    const layer = ctx?.layer || 'T1'
    return Promise.resolve(map[layer] || { ok: true, exitCode: 0, output: 'ok' })
  }

  const allPass = await runLayeredRuler({
    paths: ['scripts/auto-evolve.mjs'],
    runners: { T0: async () => ({ ok: true, exitCode: 0, output: 't0' }), T1: async () => ({ ok: true, exitCode: 0, output: 't1' }) },
  })
  check('全过 ok=true', allPass.ok === true && allPass.layers.length === 2)

  const t0Fail = await runLayeredRuler({
    paths: ['scripts/auto-evolve.mjs'],
    runners: {
      T0: async () => ({ ok: false, exitCode: 1, output: 'syntax' }),
      T1: async () => ({ ok: true, exitCode: 0, output: 't1' }),
    },
  })
  check('T0 红不污染 T1', t0Fail.layers.find((l) => l.layer === 'T0').ok === false && t0Fail.layers.find((l) => l.layer === 'T1').ok === true)

  const typeFail = await runLayeredRuler({
    paths: ['apps/api/src/x.ts'],
    runners: {
      T1: async () => ({ ok: false, exitCode: 2, output: 'TS2322' }),
      T2: async () => ({ ok: true, exitCode: 0, output: 'tests' }),
      T3: async () => ({ ok: true, exitCode: 0, output: 'health' }),
    },
  })
  check('类型错被拦', typeFail.ok === false && typeFail.layers.find((l) => l.layer === 'T1').ok === false)
  check('类型错回退记 regression+48h', failureFallback(typeFail)?.action === 'code-ruler-regression' && failureFallback(typeFail)?.ticketDownweightHours === 48)

  const testFail = await runLayeredRuler({
    paths: ['apps/api/src/x.ts'],
    runners: {
      T1: async () => ({ ok: true, exitCode: 0, output: 'tsc' }),
      T2: async () => ({ ok: false, exitCode: 1, output: '1 failed' }),
      T3: async () => ({ ok: true, exitCode: 0, output: 'health' }),
    },
  })
  check('单测错被拦', testFail.ok === false && testFail.layers.find((l) => l.layer === 'T2').ok === false)

  const smokeFail = await runLayeredRuler({
    paths: ['apps/api/src/x.ts'],
    runners: {
      T1: async () => ({ ok: true, exitCode: 0, output: 'tsc' }),
      T2: async () => ({ ok: true, exitCode: 0, output: 'tests' }),
      T3: async () => ({ ok: false, exitCode: 1, output: '500' }),
    },
  })
  check('接口 500 被拦', smokeFail.ok === false && smokeFail.layers.find((l) => l.layer === 'T3').ok === false)

  const thrown = await runLayeredRuler({
    paths: ['scripts/x.mjs'],
    runners: {
      T0: async () => {
        throw new Error('boom')
      },
      T1: async () => ({ ok: true, exitCode: 0, output: 't1' }),
    },
  })
  check('runner 抛错只落该层', thrown.ok === false && thrown.layers.find((l) => l.layer === 'T1').ok === true)

  check('全过无回退', failureFallback(allPass) === null)

  const tmpRoot = join(ROOT, `.ihui-agent/tmp/ruler-selftest-${process.pid}`)
  const dw = writeRulerDownweight('ea5555d962e59709', smokeFail, { root: tmpRoot })
  const hours = (Date.parse(dw.until) - Date.parse(dw.at)) / 3600_000
  check('降权 48h 且可查询', Math.round(hours) === 48 && isRulerDownweighted('ea5555d962e59709', { root: tmpRoot }))
  check('过期票不再降权', isRulerDownweighted('ea5555d962e59709', { root: tmpRoot, now: Date.now() + 49 * 3600_000 }) === false)
  try {
    rmSync(tmpRoot, { recursive: true, force: true })
  } catch (e) {
    // Windows 上偶发 ENOTEMPTY(句柄未释放/杀软占用):清理失败不得把自检判红(2026-12-11 实测)。
    console.warn(`[self-test] 临时目录清理失败(忽略): ${e?.code ?? e?.message} ${tmpRoot}`)
  }
  return { pass, total }
}

async function main() {
  const args = process.argv.slice(2)
  if (args.includes('--self-test')) {
    const a = selfTest()
    const b = await selfTestAsync()
    const pass = a.pass + b.pass
    const total = a.total + b.total
    console.log(`SELF-TEST ${pass === total ? 'OK' : 'FAIL'}: ${pass}/${total} 条断言全绿（选层/层间独立/三类坏改动拦截/失败回退）`)
    process.exit(pass === total ? 0 : 1)
  }
  const pi = args.indexOf('--paths')
  const paths = pi >= 0 ? String(args[pi + 1] || '').split(',').map((x) => x.trim()).filter(Boolean) : []
  const json = args.includes('--json')
  const run = args.includes('--run')
  const t2Scope = args.includes('--full-t2') ? 'full' : 'related'
  const ti = args.indexOf('--ticket-key')
  const ticketKey = ti >= 0 ? String(args[ti + 1] || '').trim() : ''
  if (run) {
    const r = await runLayeredRuler({ paths, t2Scope })
    const out = { ...r, fallback: failureFallback(r) }
    if (!r.ok && ticketKey) {
      out.downweight = writeRulerDownweight(ticketKey, r)
    }
    console.log(JSON.stringify(out, null, json ? 2 : 0))
    process.exit(r.ok ? 0 : 1)
  }
  const plan = planLayers({ paths })
  console.log(JSON.stringify(plan, null, json ? 2 : 0))
  process.exit(0)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e)
    process.exit(1)
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
