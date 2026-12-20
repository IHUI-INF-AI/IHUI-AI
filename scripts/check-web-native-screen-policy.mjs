#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- CLI 工具,需 console 输出诊断信息 */
/**
 * check-web-native-screen-policy.mjs — Web 原生渲染红线守门(2026-12-20 李总定规)。
 *
 * 规范:Web 桌面端只允许 Web 原生组件渲染(apps/web 内 React DOM + @ihui/ui-react /
 * Tailwind / Web 设计系统),严禁在 Web 页面及其 Web 依赖包(apps/web/app、apps/web/src、
 * apps/extension/entrypoints、apps/extension/src、packages 各中性包 src 中除 RN 专属视图包
 * app/ui-native 外的全部源码)生产代码中 import/require
 * @ihui/rn-app、@ihui/ui-native、react-native、react-native-web,
 * 禁止新增「RN 共享屏 + Web 薄壳」页面,禁止经 react-native-web 转出 RN 界面。
 * 跨端共享只共享类型、API client、hooks、纯逻辑、i18n 词包、业务常量;不共享 RN 视图层。
 *
 * 2026-12-20 补漏立因:此前只扫 apps/web,漏掉了 @ihui/ui-react 的 SearchInput 仍在
 * 转出 @ihui/rn-app/components/SearchInputWeb(底层经 react-native-web 渲染 RN 组件),
 * 导致近 190 个 Web 页面仍被 RN 移动端样式污染。现在把 Web 依赖包一并纳入扫描面。
 *
 * 判据(AST,零正则误伤注释/字符串):
 *   - 非 type-only 的 ImportDeclaration / ExportDeclaration 模块名命中禁止包;
 *   - require(...) / import(...) 字面量命中禁止包。
 *   - type-only import(type T from ...)放行(只借类型,不渲染 RN 组件)。
 *
 * 存量治理(§12e 差值棘轮 + §7 豁免带到期):
 *   - 历史遗留文件登记在 scripts/data/web-native-screen-debt.json(路径 -> 允许的违规数/到期日);
 *   - 只拦「新增路径 / 违规数增加 / 豁免到期」;减少只报数,不阻断,提醒运行 --update-baseline 缩表;
 *   - 全量档清零后基线 entries 为空,新增即红。
 *
 * 用法:
 *   node scripts/check-web-native-screen-policy.mjs --staged   # 判索引面(提交链用)
 *   node scripts/check-web-native-screen-policy.mjs             # 判 HEAD 面
 *   node scripts/check-web-native-screen-policy.mjs --worktree  # 仅人工全量核验
 *   node scripts/check-web-native-screen-policy.mjs --update-baseline [--worktree]
 *   node scripts/check-web-native-screen-policy.mjs --self-test
 *
 * 应急:HUSKY_SKIP_WEB_NATIVE_SCREEN_POLICY=1(判据误报时用,须在提交信息写定向说明)。
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SCAN_ROOTS = [
  'apps/web/app',
  'apps/web/src',
  'apps/extension/entrypoints',
  'apps/extension/src',
  // Web 依赖包全覆盖:凡是 Web 可能消费的中性包都在扫描面内,不只盯 apps/web 自身。
  // RN 专属视图包(app / ui-native)不在此列,它们本来就是 RN 实现。
  'packages/agent-sdk/src',
  'packages/api-client/src',
  'packages/attendance-core/src',
  'packages/auth/src',
  'packages/browser-platform/src',
  'packages/context-compaction/src',
  'packages/database/src',
  'packages/design-tokens/src',
  'packages/dom-actions/src',
  'packages/i18n/src',
  'packages/ptc-runtime/src',
  'packages/sdk/src',
  'packages/shared/src',
  'packages/types/src',
  'packages/ui-react/src',
]
const FILE_RE = /\.(tsx?|jsx?)$/
const TEST_PATH_RE = /(?:^|\/)(?:__tests__|tests?|e2e)\/|\.(?:test|spec)\.[cm]?[jt]sx?$/
const FORBIDDEN = [
  /^@ihui\/rn-app(?:\/.*)?$/,
  /^@ihui\/ui-native(?:\/.*)?$/,
  /^react-native(?:\/.*)?$/,
  /^react-native-web$/,
]
const FORBIDDEN_LABEL = '@ihui/rn-app、@ihui/ui-native、react-native、react-native-web'
const BASELINE_REL = 'scripts/data/web-native-screen-debt.json'
const BASELINE_FILE = path.join(ROOT, BASELINE_REL)
const REVIEW_BY_DEFAULT = '2027-03-31'

const isForbidden = (spec) => typeof spec === 'string' && FORBIDDEN.some((re) => re.test(spec))
const isTestPath = (rel) => TEST_PATH_RE.test(rel.replaceAll('\\', '/'))

/** 从源码 AST 抽取所有非 type-only 的禁用包引用(返回行号从 1 起)。 */
export function collectViolationsFromSource(source, fileName = 'file.tsx') {
  const sf = ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.Latest,
    true,
    fileName.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const out = []
  const lineOf = (node) => sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1

  const visit = (node) => {
    if (
      ts.isImportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      const typeOnly = Boolean(node.importClause?.isTypeOnly)
      const spec = node.moduleSpecifier.text
      if (!typeOnly && isForbidden(spec)) out.push({ line: lineOf(node), spec })
    } else if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      const spec = node.moduleSpecifier.text
      if (!node.isTypeOnly && isForbidden(spec)) out.push({ line: lineOf(node), spec })
    } else if (ts.isCallExpression(node) && node.expression && node.arguments?.length) {
      const isRequire = ts.isIdentifier(node.expression) && node.expression.text === 'require'
      const isDynamicImport = node.expression.kind === ts.SyntaxKind.ImportKeyword
      const arg = node.arguments[0]
      if (
        (isRequire || isDynamicImport) &&
        arg &&
        ts.isStringLiteralLike(arg) &&
        isForbidden(arg.text)
      ) {
        out.push({ line: lineOf(node), spec: arg.text })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return out
}

function listFilesInWorktree() {
  const files = []
  const walk = (relDir) => {
    const abs = path.join(ROOT, relDir)
    if (!fs.existsSync(abs)) return
    for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name === '.next' || e.name === 'dist') continue
      const rel = path.join(relDir, e.name).replaceAll('\\', '/')
      if (e.isDirectory()) walk(rel)
      else if (FILE_RE.test(e.name) && !isTestPath(rel)) files.push(rel)
    }
  }
  for (const r of SCAN_ROOTS) walk(r)
  return files.sort()
}

function listFilesAtGitFace(face) {
  const args =
    face === 'staged'
      ? ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '--', ...SCAN_ROOTS]
      : ['ls-tree', '-r', '--name-only', face, '--', ...SCAN_ROOTS]
  const out = execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' })
  return out
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((p) => p && FILE_RE.test(p) && !isTestPath(p))
    .sort()
}

function readGitFaceBatch(faceSpec, files) {
  const map = new Map()
  if (!files.length) return map
  const input = files.map((rel) => `${faceSpec}${rel}`).join('\n') + '\n'
  const buf = execFileSync('git', ['cat-file', '--batch'], {
    cwd: ROOT,
    input: Buffer.from(input),
    maxBuffer: 1 << 30,
  })
  let pos = 0
  for (const rel of files) {
    const nl = buf.indexOf(10, pos)
    if (nl < 0) break
    const header = buf.subarray(pos, nl).toString('utf8')
    pos = nl + 1
    const m = /^[0-9a-f]{40} blob (\d+)$/.exec(header)
    if (!m) {
      map.set(rel, null)
      continue
    }
    const size = Number(m[1])
    map.set(rel, buf.subarray(pos, pos + size).toString('utf8'))
    pos += size + 1
  }
  return map
}

function scanFiles(files, readSource) {
  const map = new Map()
  for (const rel of files) {
    const source = readSource(rel)
    if (source == null) continue
    const violations = collectViolationsFromSource(source, rel)
    if (violations.length) map.set(rel, violations)
  }
  return map
}

function loadBaseline() {
  if (!fs.existsSync(BASELINE_FILE)) return { entries: {} }
  try {
    const j = JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf8'))
    return { ...j, entries: j && typeof j.entries === 'object' && j.entries ? j.entries : {} }
  } catch {
    return { entries: {}, invalid: true }
  }
}

function compareToBaseline(actual, baseline, today, scopeToActual = false) {
  const violations = []
  const shrunk = []
  const expired = []
  for (const [rel, list] of [...actual.entries()].sort()) {
    const entry = baseline.entries[rel]
    const allowed = entry && Number.isFinite(entry.count) ? entry.count : 0
    if (!entry) {
      violations.push({ rel, count: list.length, allowed: 0, items: list, why: '新增禁用引用' })
    } else if (entry.reviewBy && entry.reviewBy < today) {
      expired.push({ rel, reviewBy: entry.reviewBy })
    } else if (list.length > allowed) {
      violations.push({ rel, count: list.length, allowed, items: list, why: '禁用引用数增加' })
    } else if (list.length < allowed) {
      shrunk.push({ rel, count: list.length, allowed })
    }
  }
  if (!scopeToActual) {
    for (const [rel, entry] of Object.entries(baseline.entries)) {
      if (entry?.reviewBy && entry.reviewBy < today) expired.push({ rel, reviewBy: entry.reviewBy })
      if (!actual.has(rel)) shrunk.push({ rel, count: 0, allowed: entry?.count ?? 0 })
    }
  }
  return { violations, shrunk, expired }
}

function buildBaseline(actual, existing) {
  const entries = {}
  for (const [rel, list] of [...actual.entries()].sort()) {
    entries[rel] = {
      count: list.length,
      since: existing.entries[rel]?.since ?? '2026-12-20',
      reviewBy: existing.entries[rel]?.reviewBy ?? REVIEW_BY_DEFAULT,
      note: 'Web 端历史 RN 共享屏/薄壳存量，只减不增；迁移为 Web 原生组件后运行 --update-baseline 缩表',
    }
  }
  return {
    $schema: 'ihui.web-native-screen-debt/v1',
    owner: 'web-native-rendering-policy',
    note: 'Web 端禁止经 react-native-web 渲染 RN 共享屏(@ihui/rn-app / @ihui/ui-native / react-native / react-native-web)。本表只登记 2026-12-20 前存量债务，只减不增；新增路径或违规数增加即红，reviewBy 到期即红。',
    updatedAt: new Date().toISOString(),
    totalFiles: Object.keys(entries).length,
    totalViolations: Object.values(entries).reduce((a, e) => a + e.count, 0),
    entries,
  }
}

function selfTest() {
  const cases = [
    {
      name: '普通 import @ihui/rn-app 命中',
      src: "import { FooScreen } from '@ihui/rn-app/pilot'\nexport default FooScreen",
      expect: 1,
    },
    {
      name: '多行 import 命中',
      src: "import {\n  FooScreen,\n  type Bar,\n} from '@ihui/rn-app/features/foo/FooScreen'\n",
      expect: 1,
    },
    {
      name: 'react-native / react-native-web 命中',
      src: "import { View } from 'react-native'\nimport x from 'react-native-web'\n",
      expect: 2,
    },
    {
      name: 'require / 动态 import 命中',
      src: "const a = require('@ihui/ui-native')\nconst b = import('@ihui/rn-app')\n",
      expect: 2,
    },
    {
      name: 'type-only import 放行',
      src: "import type { Foo } from '@ihui/rn-app/pilot'\nexport type X = Foo\n",
      expect: 0,
    },
    {
      name: '注释/字符串不误伤',
      src: "// 禁止 @ihui/rn-app 与 react-native-web\nconst s = '@ihui/rn-app/pilot'\n",
      expect: 0,
    },
    {
      name: '普通 Web import 放行',
      src: "import { Button } from '@ihui/ui-react'\nimport { PageShell } from '@/components/common'\n",
      expect: 0,
    },
    {
      name: 'Web 依赖包(@ihui/ui-react)转出 RN 适配壳命中',
      src: "export { SearchInput } from '@ihui/rn-app/components/SearchInputWeb'\n",
      expect: 1,
    },
    {
      name: 'Web 依赖包相对 import 自身原生组件放行',
      src: "import { SearchInput } from './search-input'\n",
      expect: 0,
    },
  ]
  let failed = 0
  for (const c of cases) {
    const got = collectViolationsFromSource(c.src, 'fixture.tsx').length
    const ok = got === c.expect
    console.log(`${ok ? '✅' : '❌'} ${c.name}: expect=${c.expect} got=${got}`)
    if (!ok) failed++
  }
  if (failed) {
    console.error(`self-test FAILED: ${failed}/${cases.length}`)
    process.exit(1)
  }
  console.log(`self-test PASSED: ${cases.length}/${cases.length}`)
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) return selfTest()
  const staged = argv.includes('--staged')
  const worktree = argv.includes('--worktree')
  const updateBaseline = argv.includes('--update-baseline')
  const face = staged ? 'staged' : worktree ? 'worktree' : 'HEAD'

  if (staged) {
    // 索引面读取索引 blob(与本次提交同面),只判已暂存文件
    const files = listFilesAtGitFace('staged')
    const sources = readGitFaceBatch(':', files)
    const actual = scanFiles(files, (rel) => sources.get(rel) ?? null)
    const total = [...actual.values()].reduce((a, l) => a + l.length, 0)
    console.log(
      `[web-native-screen-policy] 面=${face} 检查暂存文件=${files.length} 命中文件=${actual.size} 违例=${total}`,
    )
    const baseline = loadBaseline()
    const today = new Date().toISOString().slice(0, 10)
    const { violations, shrunk, expired } = compareToBaseline(actual, baseline, today, true)
    if (expired.length) {
      for (const e of expired) console.error(`❌ 豁免到期: ${e.rel}(reviewBy=${e.reviewBy})`)
      process.exit(1)
    }
    if (violations.length) {
      for (const v of violations) {
        console.error(`❌ ${v.rel}: ${v.why}(${v.count} > 允许 ${v.allowed})`)
        for (const item of v.items) console.error(`   L${item.line}: ${item.spec}`)
      }
      console.error(
        `\nWeb 端必须用 Web 原生组件渲染(@ihui/ui-react / Tailwind / Web 设计系统),` +
          `不得 import ${FORBIDDEN_LABEL}。请改原生 Web 实现后重试。`,
      )
      process.exit(1)
    }
    if (shrunk.length)
      console.log(
        `ℹ️ 本次索引面清理了 ${shrunk.length} 个存量文件(可运行 --staged --update-baseline 缩表)`,
      )
    return
  }

  const files = face === 'worktree' ? listFilesInWorktree() : listFilesAtGitFace('HEAD')
  const sources = face === 'worktree' ? null : readGitFaceBatch('HEAD:', files)
  const actual = scanFiles(files, (rel) =>
    face === 'worktree' ? fs.readFileSync(path.join(ROOT, rel), 'utf8') : (sources.get(rel) ?? null),
  )
  const totalFiles = actual.size
  const total = [...actual.values()].reduce((a, l) => a + l.length, 0)
  console.log(
    `[web-native-screen-policy] 面=${face} 扫描生产文件=${files.length} 命中文件=${totalFiles} 违例=${total}`,
  )
  if (updateBaseline) {
    const baseline = loadBaseline()
    return writeBaseline(actual, baseline, face)
  }
  const baseline = loadBaseline()
  const today = new Date().toISOString().slice(0, 10)
  const { violations, shrunk, expired } = compareToBaseline(actual, baseline, today)
  if (expired.length) {
    for (const e of expired) console.error(`❌ 豁免到期: ${e.rel}(reviewBy=${e.reviewBy})`)
  }
  if (shrunk.length) {
    console.log(`ℹ️ 存量债务已减少 ${shrunk.length} 个文件(仅报数;请运行 --update-baseline 缩表):`)
    for (const s of shrunk.slice(0, 20)) console.log(`   - ${s.rel}: ${s.allowed} → ${s.count}`)
  }
  if (violations.length) {
    for (const v of violations) {
      console.error(`❌ ${v.rel}: ${v.why}(${v.count} > 允许 ${v.allowed})`)
      for (const item of v.items) console.error(`   L${item.line}: ${item.spec}`)
    }
    console.error(
      `\nWeb 端必须用 Web 原生组件渲染,不得 import ${FORBIDDEN_LABEL};` +
        `存量迁移后用 --update-baseline 缩表。`,
    )
    process.exit(1)
  }
  if (expired.length) process.exit(1)
  console.log(
    `✅ Web 原生渲染红线通过:无新增 ${FORBIDDEN_LABEL} 引用,存量 ${totalFiles} 文件 / ${total} 处未增加`,
  )
}

function writeBaseline(actual, existing, face) {
  const payload = buildBaseline(actual, existing)
  fs.mkdirSync(path.dirname(BASELINE_FILE), { recursive: true })
  fs.writeFileSync(BASELINE_FILE, JSON.stringify(payload, null, 2) + '\n')
  console.log(
    `✅ 已写 ${BASELINE_REL}(面=${face}):${payload.totalFiles} 文件 / ${payload.totalViolations} 处存量`,
  )
}

const invokedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (invokedDirectly) main()
else if (process.env.WEB_NATIVE_POLICY_TEST === '1') selfTest()

export const __test__ = { collectViolationsFromSource, compareToBaseline, isForbidden }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
