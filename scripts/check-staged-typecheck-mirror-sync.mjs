#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * check-staged-typecheck-mirror-sync.mjs — 源/测 export 锚点回归测试
 *
 * 2026-08-18 立 | 2026-08-18 降级 (从镜像漂移检测 → export 锚点回归)
 *
 * 背景(第一阶段, 已退役):
 *   scripts/check-staged-typecheck.mjs 的核心过滤函数
 *   (filterTscOutputForStagedFiles / getOriginalInclude / normalizePath)
 *   未从源脚本导出, 测试文件用「镜像常量」复制函数体单测。
 *   风险: 有人改了源函数但忘了同步测试镜像, 导致"测试全绿但生产路径仍是
 *   旧逻辑"的隐性 bug。守门脚本用两阶段指纹比对(行号范围 + 字面量子串)
 *   检测漂移。
 *
 * 第二阶段(当前, 2026-08-18 根治镜像常量):
 *   源脚本新增 `export const __test__ = { ... }`(L399 附近, main() 之前),
 *   测试改为直接 `import { __test__ as sourceFns } from '../check-staged-typecheck.mjs'`,
 *   镜像常量已全部删除, 不存在「源/测字面量子串漂移」的可能性。
 *
 *   本脚本同步降级为「export 锚点回归测试」, 仅校验:
 *     A) 源脚本包含 `export const __test__` 关键字;
 *     B) `__test__` 包含三个期望键名:
 *        getOriginalInclude / normalizePath / filterTscOutputForStagedFiles;
 *     C) 测试文件包含 import 引用:
 *        `import { __test__ as sourceFns } from '../check-staged-typecheck.mjs'`;
 *     D) 源脚本包含 isDirectRun 入口守护 (AGENTS.md §22d 红线):
 *        `pathToFileURL(process.argv[1] || '').href`, 即
 *        `if (import.meta.url === pathToFileURL(process.argv[1] || '').href) { main() }`。
 *
 *   失败信息: 「源/测 export 锚点漂移, 请检查:
 *             1) 源脚本 __test__ 导出未变;
 *             2) 测试 import 路径未变;
 *             3) 源脚本 isDirectRun 入口守护未丢失 (避免 import 触发 main 副作用)。」
 *             (详见修复指南段)
 *
 * 检测目标:
 *   - 源脚本 scripts/check-staged-typecheck.mjs 的 __test__ 导出
 *   - 测试文件 scripts/tests/check-staged-typecheck.test.mjs 的 import 引用
 *
 * 集成位置:
 *   - guardian-runner.mjs (blocking, 见 id '16c' 守门项, AGENTS.md §25)
 *   - 也可单独调用: node scripts/check-staged-typecheck-mirror-sync.mjs
 *
 * 跳过方法(应急):
 *   HUSKY_SKIP_STAGED_TYPECHECK_MIRROR_SYNC=1 git commit ...
 *   或临时把本守门改成 warn-only 起步。
 *
 * 退出码:
 *   0  通过 (源/测 export 锚点完全一致)
 *   1  漂移 (任一锚点缺失或被改名, 详细诊断已打印)
 *   2  异常 (源/测文件缺失或脚本本身执行异常)
 *
 * 用法:
 *   node scripts/check-staged-typecheck-mirror-sync.mjs
 *   node scripts/check-staged-typecheck-mirror-sync.mjs --quiet   # 仅 exit code
 *   node scripts/check-staged-typecheck-mirror-sync.mjs --json    # 输出 JSON 报告
 *   node scripts/check-staged-typecheck-mirror-sync.mjs --help
 */
import { spawnSync } from 'node:child_process'
import { selectFace } from './lib/face-reader.mjs'
import { readFileSync, existsSync, copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')

const SOURCE_PATH = join(__dirname, 'check-staged-typecheck.mjs')
const TEST_PATH = join(ROOT, 'scripts', 'tests', 'check-staged-typecheck.test.mjs')

// === 颜色(ANSI) ===
const C = {
  red: '\x1B[31m',
  green: '\x1B[32m',
  yellow: '\x1B[33m',
  cyan: '\x1B[36m',
  bold: '\x1B[1m',
  dim: '\x1B[2m',
  reset: '\x1B[0m',
}

// === 期望的 export 锚点(三个核心函数键名) ===
// 修改源脚本核心函数体允许, 但 export 键名不允许重命名。
// 修改源脚本允许重命名键时, 必须同步更新本常量 + 测试 import + AGENTS.md §22b + §22c。
const EXPECTED_KEYS = ['getOriginalInclude', 'normalizePath', 'filterTscOutputForStagedFiles']

// === CLI 参数解析 ===
const argv = process.argv.slice(2)
const QUIET = argv.includes('--quiet')
const JSON_OUT = argv.includes('--json')
const SHOW_HELP = argv.includes('--help') || argv.includes('-h')

// §22d(G-239)双形态入口:此前顶层直接点火 main(),任何 import 都会真的去读源/测文件并 process.exit。
// 守卫只决定何时点火,不改判什么;须经 pathToFileURL():Windows 下 argv[1] 带反斜杠,手拼永不相等。
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

// 判面统一入口(守门 312 R1):本门判磁盘上的源码/配置,声明面 = worktree。
if (isDirectRun) {
  const { error: faceError } = selectFace({ worktree: true, def: 'worktree' })
  if (faceError) {
    console.error(`[UNDETERMINED] ${faceError}`)
    process.exit(2)
  }
}


if (isDirectRun && SHOW_HELP) {
  console.log(`
check-staged-typecheck-mirror-sync.mjs — 源/测 export 锚点回归测试

用法:
  node scripts/check-staged-typecheck-mirror-sync.mjs [选项]

选项:
  --quiet   仅返回 exit code,不打印诊断
  --json    以 JSON 格式输出报告
  --help    打印此帮助

退出码:
  0  通过 (源/测 export 锚点完全一致)
  1  漂移 (任一锚点缺失或被改名)
  2  异常 (源/测文件缺失)

检测目标:
  源脚本 scripts/check-staged-typecheck.mjs:
    export const __test__ = {
      getOriginalInclude,
      normalizePath,
      filterTscOutputForStagedFiles,
    }
    if (import.meta.url === pathToFileURL(process.argv[1] || '').href) { main() }

镜像测试文件:
  scripts/tests/check-staged-typecheck.test.mjs
    import { __test__ as sourceFns } from '../check-staged-typecheck.mjs'
`)
  process.exit(0)
}

// === 工具函数 ===

function log(level, msg) {
  if (QUIET) return
  const map = {
    info: { color: C.cyan, icon: '🔒' },
    ok: { color: C.green, icon: '✅' },
    warn: { color: C.yellow, icon: '⚠️ ' },
    err: { color: C.red, icon: '❌' },
  }
  const { color, icon } = map[level] || map.info
  console.log(`${color}${icon} ${msg}${C.reset}`)
}

function reportToJson(report) {
  return JSON.stringify(report, null, 2)
}

function stripComments(text) {
  let s = text.replace(/\/\/[^\n]*/g, '')
  s = s.replace(/\/\*[\s\S]*?\*\//g, '')
  return s
}

/**
 * 从源脚本文本中提取 __test__ export 对象字面量。
 * 用花括号配对扫描: 从 "export const __test__" 起, 找到下一个等量匹配的 '}',
 * 截取中间内容作为"键定义区"。
 * 鲁棒处理: 允许 { 后换行/空格; 允许键名后跟 ',' 或 '}'; 不依赖 AST。
 * @returns {string|null} 提取的键定义区字符串 (例: "  getOriginalInclude,\n  normalizePath,\n  ...")
 */
function extractTestExportKeys(sourceText) {
  const idx = sourceText.indexOf('export const __test__')
  if (idx === -1) return null
  // 从 export 关键字之后开始找第一个 '{'
  let i = sourceText.indexOf('{', idx)
  if (i === -1) return null
  // 花括号配对扫描 (深度计数, 跳过字符串字面量)
  let depth = 0
  const start = i
  let inStr = null // 当前字符串引号 (' " `), null 表示不在字符串内
  let escape = false
  for (; i < sourceText.length; i++) {
    const ch = sourceText[i]
    if (escape) {
      escape = false
      continue
    }
    if (inStr) {
      if (ch === '\\') {
        escape = true
        continue
      }
      if (ch === inStr) {
        inStr = null
      }
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      inStr = ch
      continue
    }
    if (ch === '{') {
      depth++
      continue
    }
    if (ch === '}') {
      depth--
      if (depth === 0) {
        return sourceText.slice(start + 1, i)
      }
    }
  }
  return null
}

/**
 * 从键定义区字符串中识别"标识符 token"(忽略空白/逗号/换行)。
 * @returns {string[]}
 */
function extractKeyNames(keysBlock) {
  const names = []
  const re = /[A-Za-z_$][A-Za-z0-9_$]*/g
  let m
  while ((m = re.exec(keysBlock)) !== null) {
    // 过滤掉 JS 关键字 (虽然 export const __test__ = { ... } 内不会有, 但稳妥)
    if (m[0] === 'true' || m[0] === 'false' || m[0] === 'null' || m[0] === 'undefined') continue
    names.push(m[0])
  }
  return names
}

// === 主流程 ===

function main() {
  // 1) 源/测文件存在性
  if (!existsSync(SOURCE_PATH)) {
    if (JSON_OUT) {
      console.log(
        reportToJson({
          ok: false,
          error: 'source_missing',
          sourcePath: SOURCE_PATH,
        }),
      )
    } else {
      log('err', `源脚本不存在: ${SOURCE_PATH}`)
    }
    process.exit(2)
  }
  if (!existsSync(TEST_PATH)) {
    if (JSON_OUT) {
      console.log(
        reportToJson({
          ok: false,
          error: 'test_missing',
          testPath: TEST_PATH,
        }),
      )
    } else {
      log('err', `测试文件不存在: ${TEST_PATH}`)
    }
    process.exit(2)
  }

  const sourceText = readFileSync(SOURCE_PATH, 'utf8')
  const testText = readFileSync(TEST_PATH, 'utf8')

  const report = {
    ok: true,
    drift: [],
    checks: {
      sourceHasExportConstTest: false,
      sourceKeys: [],
      testHasImportFromSource: false,
      sourceHasIsDirectRunAnchor: false,
    },
  }

  // 2) 阶段 A: 源脚本 export const __test__ 关键字存在性
  const hasExportConstTest = /export\s+const\s+__test__\b/.test(sourceText)
  report.checks.sourceHasExportConstTest = hasExportConstTest
  if (!hasExportConstTest) {
    report.ok = false
    report.drift.push({
      kind: 'source_export_missing',
      needle: 'export const __test__',
      hint: '源脚本未导出 __test__ 别名; 测试文件无法 import 源函数, 已退化为不可编译',
    })
  }

  // 3) 阶段 B: 源脚本 __test__ 包含三个期望键
  const keysBlock = extractTestExportKeys(sourceText)
  const actualKeys = keysBlock ? extractKeyNames(keysBlock) : []
  report.checks.sourceKeys = actualKeys
  for (const expected of EXPECTED_KEYS) {
    if (!actualKeys.includes(expected)) {
      report.ok = false
      report.drift.push({
        kind: 'source_key_missing',
        key: expected,
        actualKeys,
        hint: `源脚本 __test__ 未包含键 "${expected}"; 键名重命名会破坏测试 import`,
      })
    }
  }

  // 4) 阶段 C: 测试文件 import 引用存在性
  // 检测两种合法形式: `import { __test__ }` 与 `import { __test__ as ... }`
  const hasImportTest =
    /import\s*\{[^}]*\b__test__\b[^}]*\}\s*from\s*['"]\.\.\/check-staged-typecheck\.mjs['"]/.test(
      stripComments(testText),
    )
  report.checks.testHasImportFromSource = hasImportTest
  if (!hasImportTest) {
    report.ok = false
    report.drift.push({
      kind: 'test_import_missing',
      needle: "import { __test__ as sourceFns } from '../check-staged-typecheck.mjs'",
      hint: '测试文件未 import __test__ 别名; 测试已退化为不可解析',
    })
  }

  // 4.5) 阶段 D: 源脚本 isDirectRun 入口守护锚点 (AGENTS.md §22d)
  // 检测源脚本是否包含:
  //   if (import.meta.url === pathToFileURL(process.argv[1] || '').href) { main() ... }
  // 用途: 测试 `import { __test__ }` 时, 守护条件必须为 false, 否则 main() 副作用
  //       (扫 staged / 调 tsc) 会被触发, 测试无法在隔离环境跑通。
  const hasIsDirectRunAnchor = /pathToFileURL\s*\(\s*process\.argv\[1\][^)]*\)\.href/.test(
    sourceText,
  )
  report.checks.sourceHasIsDirectRunAnchor = hasIsDirectRunAnchor
  if (!hasIsDirectRunAnchor) {
    report.ok = false
    report.drift.push({
      kind: 'source_isDirectRun_missing',
      needle: "if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {",
      hint: '源脚本丢失 isDirectRun 入口守护; 测试 import 时会触发 main() 副作用 (扫 staged / 调 tsc)',
    })
  }

  // 5) 输出报告
  if (JSON_OUT) {
    console.log(reportToJson(report))
    process.exit(report.ok ? 0 : 1)
  }

  if (report.ok) {
    log('ok', '源/测 export 锚点一致, 无漂移')
    if (!QUIET) {
      console.log(`${C.dim}   source  export const __test__           ✓${C.reset}`)
      console.log(`${C.dim}   source  keys: getOriginalInclude           ✓${C.reset}`)
      console.log(`${C.dim}   source  keys: normalizePath                 ✓${C.reset}`)
      console.log(`${C.dim}   source  keys: filterTscOutputForStagedFiles ✓${C.reset}`)
      console.log(`${C.dim}   test    import { __test__ } from ...         ✓${C.reset}`)
      console.log(`${C.dim}   source  isDirectRun 入口守护             ✓${C.reset}`)
    }
    process.exit(0)
  }

  log('err', `检测到源/测 export 锚点漂移(${report.drift.length} 处):`)
  for (const d of report.drift) {
    console.log(`${C.red}   ✗ [${d.kind}]${C.reset}`)
    if (d.key) console.log(`       缺失键: ${d.key}`)
    if (d.actualKeys) console.log(`       实际键: ${d.actualKeys.join(', ') || '(无)'}`)
    if (d.needle) console.log(`       期望字串: ${d.needle}`)
    if (d.hint) console.log(`       提示: ${d.hint}`)
  }
  console.log('')
  console.log(
    `${C.yellow}修复方法: 1) 源脚本 __test__ 导出未变(三个键名: ${EXPECTED_KEYS.join(' / ')});${C.reset}`,
  )
  console.log(
    `${C.yellow}          2) 测试 import 路径未变 ('../check-staged-typecheck.mjs');${C.reset}`,
  )
  console.log(
    `${C.yellow}          3) 详见 AGENTS.md §22b 红线规则 + §22c 镜像常量守门模式。${C.reset}`,
  )
  process.exit(1)
}

/**
 * `--self-test`:用一个临时仓(scratch)复刻本门的目录布局,把**本脚本自身**复制过去当被测门,
 * 由子进程真点 main() 的 exit 码;夹具只造源/测两个文件。不读仓库活面、不联网、不写生产路径。
 * 判据本体(main 内的四阶段锚点比对)一行未改。
 */
async function runSelfTest() {
  // 动态导入:本门自检会把"本脚本自身"复制进 scratch 当被测门,若静态依赖 lib,
  // 复制件会因找不到 lib 而启动失败。自检才需要这两支,正常门路径不加载。
  const { mkScratch, rmScratch } = await import('./lib/scratch-dir.mjs')
  const { makeRegistrar } = await import('./lib/selftest-registrant.mjs')
  const { t, report } = makeRegistrar()
  const dir = mkScratch('typecheck-mirror-sync-selftest-')
  try {
    const scriptsDir = join(dir, 'scripts')
    const testsDir = join(scriptsDir, 'tests')
    mkdirSync(testsDir, { recursive: true })
    const selfPath = fileURLToPath(import.meta.url)
    const copyPath = join(scriptsDir, 'check-staged-typecheck-mirror-sync.mjs')
    copyFileSync(selfPath, copyPath)
    const sourcePath = join(scriptsDir, 'check-staged-typecheck.mjs')
    const testPath = join(testsDir, 'check-staged-typecheck.test.mjs')

    const buildSource = (keys, withAnchor) =>
      [
        'export const __test__ = {',
        ...keys.map((k) => `  ${k},`),
        '}',
        withAnchor
          ? "if (import.meta.url === pathToFileURL(process.argv[1] || '').href) { main() }"
          : 'main()',
      ].join('\n') + '\n'
    const TEST_BODY = "import { __test__ as sourceFns } from '../check-staged-typecheck.mjs'\n"

    const runCli = () => {
      const r = spawnSync(process.execPath, [copyPath, '--json'], {
        cwd: dir,
        encoding: 'utf8',
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      let json = null
      try {
        json = JSON.parse(String(r.stdout || '').trim())
      } catch {
        json = null
      }
      return { code: r.status, json }
    }

    writeFileSync(sourcePath, buildSource(EXPECTED_KEYS, true), 'utf8')
    writeFileSync(testPath, TEST_BODY, 'utf8')
    const ok = runCli()

    writeFileSync(sourcePath, buildSource(EXPECTED_KEYS.slice(0, 2), true), 'utf8')
    const keyDrift = runCli()

    writeFileSync(sourcePath, buildSource(EXPECTED_KEYS, false), 'utf8')
    const anchorDrift = runCli()

    rmSync(sourcePath)
    const srcMissing = runCli()

    writeFileSync(sourcePath, buildSource(EXPECTED_KEYS, true), 'utf8')
    rmSync(testPath)
    const testMissing = runCli()

    const kinds = (r) =>
      r.json && Array.isArray(r.json.drift) ? r.json.drift.map((d) => d.kind) : []

    t(
      '①正例:三枚 export 键 + import + isDirectRun 齐全 ⇒ exit 0',
      () => ok.code === 0 && ok.json && ok.json.ok === true,
      `code=${ok.code} ok=${ok.json && ok.json.ok}`,
    )
    t(
      '②反例:filterTscOutputForStagedFiles 被改名(删键)⇒ exit 1 且点名 source_key_missing',
      () => keyDrift.code === 1 && kinds(keyDrift).includes('source_key_missing'),
      `code=${keyDrift.code} drift=${kinds(keyDrift).join(',')}`,
    )
    t(
      '③反例:isDirectRun 入口守护丢失 ⇒ exit 1 且点名 source_isDirectRun_missing',
      () => anchorDrift.code === 1 && kinds(anchorDrift).includes('source_isDirectRun_missing'),
      `code=${anchorDrift.code} drift=${kinds(anchorDrift).join(',')}`,
    )
    t(
      '④反例:源脚本缺失 ⇒ exit 2 未判定(source_missing)',
      () => srcMissing.code === 2 && srcMissing.json && srcMissing.json.error === 'source_missing',
      `code=${srcMissing.code} error=${srcMissing.json && srcMissing.json.error}`,
    )
    t(
      '⑤反例:镜像测试文件缺失 ⇒ exit 2 未判定(test_missing)',
      () => testMissing.code === 2 && testMissing.json && testMissing.json.error === 'test_missing',
      `code=${testMissing.code} error=${testMissing.json && testMissing.json.error}`,
    )

    const { fail, cases } = report()
    for (const c of cases)
      console.log(`${c.pass ? '✅' : '❌'} ${c.name}${c.pass ? '' : ` —— 实得:${c.got}`}`)
    console.log(
      fail
        ? `self-test: 未通过(${fail}/${cases.length} 组失败)`
        : `self-test: 全绿(${cases.length} 组)`,
    )
    return fail ? 1 : 0
  } finally {
    rmScratch(dir)
  }
}

if (isDirectRun && argv.includes('--self-test')) {
  runSelfTest().then((code) => process.exit(code))
} else if (isDirectRun) {
  try {
    main()
  } catch (err) {
    if (JSON_OUT) {
      console.log(
        reportToJson({
          ok: false,
          error: 'script_exception',
          message: err?.message || String(err),
        }),
      )
    } else {
      log('err', `脚本执行异常: ${err?.message || String(err)}`)
      if (err?.stack) console.error(err.stack)
    }
    process.exit(2)
  }
}

// §22c/§22d(G-239):导出判据单元,镜像测试可走「调生产入口」通道,不必再抄一份材料。
// 导入本模块(经 isDirectRun 守卫)不触发 CLI、不读源/测文件、不 process.exit。
export const __test__ = {
  EXPECTED_KEYS,
  stripComments,
  extractTestExportKeys,
  extractKeyNames,
  main,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
