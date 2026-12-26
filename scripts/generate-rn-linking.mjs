// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * I-04 深链生成器（2026-11-27）。
 *
 * 输入：
 *  - scripts/data/cross-end-route-contract.jsonl（932 条 Web↔小程序↔RN 路由契约）
 *  - apps/mobile-rn/src/navigation/RootNavigator.tsx（RootStackParamList 屏名唯一真相源）
 *  - scripts/data/rn-linking-overrides.json（人工覆盖：basename 指错屏、参数改名、嵌套 tab）
 *
 * 输出：
 *  - apps/mobile-rn/src/navigation/linking.screens.generated.ts
 *  - scripts/data/rn-linking-coverage.json
 *
 * 用法：
 *  - node scripts/generate-rn-linking.mjs --write
 *  - node scripts/generate-rn-linking.mjs --check   # 生成结果与磁盘不一致/契约行未覆盖 => exit 1
 *
 * 纪律：只收契约内 `rn != null` 的行；不凭 Web 路径猜屏。自动匹配只做 basename
 * （`FooScreen` → `Foo`），凡不一致必须落在 overrides 里并写明 reason。
 */

import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as prettier from 'prettier'
import { injectText } from './watermark.mjs'
import { sha256FileHex as sha256 } from './lib/script-utils.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CONTRACT = join(ROOT, 'scripts/data/cross-end-route-contract.jsonl')
const NAV = join(ROOT, 'apps/mobile-rn/src/navigation/RootNavigator.tsx')
const OVERRIDES = join(ROOT, 'scripts/data/rn-linking-overrides.json')
const OUTPUT = join(ROOT, 'apps/mobile-rn/src/navigation/linking.screens.generated.ts')
const COVERAGE = join(ROOT, 'scripts/data/rn-linking-coverage.json')
const CATALOG = join(ROOT, 'packages/shared/src/data/function-catalog/index.ts')
const CATALOG_OVERRIDES = join(ROOT, 'scripts/data/function-catalog-web-path-overrides.json')
const CATALOG_OUTPUT = join(
  ROOT,
  'packages/shared/src/data/function-catalog/web-paths.generated.ts',
)

function readJsonLines(path) {
  return readFileSync(path, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line))
}

/** 从 RootStackParamList 提取 Screen 名。与 generate-ui-routes 的口径一致：只认两空格缩进的键。 */
function readScreenNames() {
  const text = readFileSync(NAV, 'utf8')
  const start = text.indexOf('export type RootStackParamList')
  if (start < 0) throw new Error('RootStackParamList not found')
  const open = text.indexOf('{', start)
  let depth = 0
  let end = -1
  for (let i = open; i < text.length; i += 1) {
    if (text[i] === '{') depth += 1
    else if (text[i] === '}') {
      depth -= 1
      if (depth === 0) {
        end = i
        break
      }
    }
  }
  if (end < 0) throw new Error('RootStackParamList closing brace not found')
  const body = text.slice(open + 1, end)
  const names = new Set()
  for (const line of body.split(/\r?\n/)) {
    const m = line.match(/^  ([A-Za-z][A-Za-z0-9_]*):/)
    if (m) names.add(m[1])
  }
  return names
}

/** MainTabs 的 tab 屏名同样取自 RootNavigator,不再手抄一份会漂移的清单。 */
function mainTabNames() {
  const text = readFileSync(NAV, 'utf8')
  const names = new Set()
  for (const m of text.matchAll(/<MainTabs\.Screen\s+name="([A-Za-z][A-Za-z0-9_]*)"/g))
    names.add(m[1])
  return names
}

function basenameToScreen(rnPath) {
  return rnPath
    .split('/')
    .pop()
    .replace(/\.(tsx|ts)$/, '')
    .replace(/Screen$/, '')
}

/** Web 路径 → react-navigation path pattern；只替换 [param] 段，不做猜测。 */
function toPattern(webPath, paramMap = {}) {
  return webPath
    .split('/')
    .filter(Boolean)
    .map((segment) => {
      const m = segment.match(/^\[(?:\.\.\.)?([A-Za-z0-9_]+)\]$/)
      if (!m) return segment
      const key = paramMap[m[1]] ?? m[1]
      return `:${key}`
    })
    .join('/')
}

function dynamicDepth(pattern) {
  return (pattern.match(/:/g) ?? []).length
}

/** 只读 FUNCTION_CATALOG 的 route 字段(目录本体仍在 shared 唯一维护,这里仅做映射对账)。 */
function readFunctionCatalogRoutes() {
  const text = readFileSync(CATALOG, 'utf8')
  // 兼容单行条目({ route: ... })与多行条目(route 上方可能有注释,如 Enterprise)。
  const routes = new Set()
  for (const match of text.matchAll(/\{\s*route:\s*'([A-Za-z0-9_]+)'/g)) routes.add(match[1])
  for (const match of text.matchAll(/^\s*route:\s*'([A-Za-z0-9_]+)'/gm)) routes.add(match[1])
  return [...routes]
}

function readJsonIfExists(path, fallback) {
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : fallback
}

/** 把 `\` 开头且非协议相对的站内路径校验为真实 Web 页面,防止画布嵌到 404。 */
function assertWebPageExists(webPath, source) {
  if (!webPath.startsWith('/') || webPath.startsWith('//')) {
    throw new Error(`${source} 的 Web 路径必须以单个 / 开头: ${webPath}`)
  }
  if (webPath.includes(':')) {
    throw new Error(`${source} 的功能目录项必须使用无参路径: ${webPath}`)
  }
  const cleanPath = webPath.split(/[?#]/, 1)[0]
  const pageFile = join(ROOT, 'apps/web/app/(main)', cleanPath.replace(/^\//, ''), 'page.tsx')
  if (!existsSync(pageFile)) {
    throw new Error(`${source} 的 Web 页面不存在: ${webPath} (${relative(ROOT, pageFile)})`)
  }
}

function buildCatalogPaths(screens, catalogOverrides) {
  const routes = readFunctionCatalogRoutes()
  const paths = {}
  const rnOnly = []
  for (const route of routes) {
    const screenConfig = screens[route]
    let webPath = null
    if (typeof screenConfig === 'string') webPath = `/${screenConfig}`
    else if (screenConfig && typeof screenConfig.path === 'string')
      webPath = `/${screenConfig.path}`
    if (!webPath && Object.prototype.hasOwnProperty.call(catalogOverrides, route)) {
      webPath = catalogOverrides[route]
    }
    if (webPath) {
      assertWebPageExists(webPath, `功能目录路由 ${route}`)
      paths[route] = webPath
    } else if (Object.prototype.hasOwnProperty.call(catalogOverrides, route)) {
      rnOnly.push(route)
    } else {
      throw new Error(
        `功能目录路由 ${route} 缺少 Web 路径映射: 请在 ${relative(ROOT, CATALOG_OVERRIDES)} 补路径或显式写 null`,
      )
    }
  }
  return { paths, rnOnly, routes }
}

function pickCanonical(a, b) {
  const da = dynamicDepth(a.pattern)
  const db = dynamicDepth(b.pattern)
  if (da !== db) return da - db
  if (a.pattern.length !== b.pattern.length) return a.pattern.length - b.pattern.length
  return a.webPath.localeCompare(b.webPath)
}

async function main() {
  const mode = process.argv.includes('--check') ? 'check' : 'write'
  const screenNames = readScreenNames()
  const rows = readJsonLines(CONTRACT).filter(
    (row) => row.rn && !(row.retiredAt && row.retiredFromSha),
  )
  const overrides = existsSync(OVERRIDES) ? JSON.parse(readFileSync(OVERRIDES, 'utf8')) : {}
  const overrideRows = Object.entries(overrides).filter(([key]) => !key.startsWith('_'))

  const resolved = []
  const unresolved = []

  for (const row of rows) {
    const override = overrides[row.webPath] ?? {}
    if (override.aliasOf) continue
    const screen = override.screen ?? basenameToScreen(row.rn)
    if (screen.startsWith('__NESTED_MAIN_')) {
      const raw = screen.slice('__NESTED_MAIN_'.length, -2)
      const tab = raw
        .toLowerCase()
        .split('_')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join('')
      const screenName = `${tab}Main`
      const mainTabs = mainTabNames()
      if (!mainTabs.has(screenName)) {
        unresolved.push({ webPath: row.webPath, rn: row.rn, guessedScreen: screenName })
        continue
      }
      resolved.push({
        webPath: row.webPath,
        screen: `Main/${screenName}`,
        nested: true,
        pattern: '',
      })
      continue
    }
    if (!screenNames.has(screen)) {
      unresolved.push({ webPath: row.webPath, rn: row.rn, guessedScreen: screen })
      continue
    }
    resolved.push({
      webPath: row.webPath,
      screen,
      pattern: toPattern(row.webPath, override.paramMap),
      reason: override.reason,
      nested: false,
    })
  }

  // aliasOf 显式合并到主行，避免同一屏出现两个 canonical。
  for (const [webPath, override] of overrideRows) {
    if (!override.aliasOf) continue
    const target = resolved.find((item) => item.webPath === override.aliasOf)
    if (!target) throw new Error(`aliasOf target missing: ${webPath} -> ${override.aliasOf}`)
    target.aliases = target.aliases ?? []
    target.aliases.push(webPath)
  }

  const byScreen = new Map()
  for (const item of resolved) {
    if (item.nested) continue
    const list = byScreen.get(item.screen) ?? []
    list.push(item)
    byScreen.set(item.screen, list)
  }

  const screens = {}
  const pathOwners = new Map()
  for (const [screen, list] of byScreen.entries()) {
    list.sort(pickCanonical)
    const canonical = list[0]
    const aliases = list.slice(1).map((item) => item.pattern)
    if (canonical.aliases) aliases.push(...canonical.aliases.map((p) => toPattern(p)))
    for (const pattern of [canonical.pattern, ...aliases]) {
      const owner = pathOwners.get(pattern)
      if (owner && owner !== screen) {
        throw new Error(`path collision: ${pattern} => ${owner} / ${screen}`)
      }
      pathOwners.set(pattern, screen)
    }
    screens[screen] = aliases.length
      ? { path: canonical.pattern, alias: [...new Set(aliases)].sort() }
      : canonical.pattern
  }

  const inputSha = {
    contract: sha256(CONTRACT),
    navigator: sha256(NAV),
    overrides: sha256(OVERRIDES),
  }
  const catalogOverrides = readJsonIfExists(CATALOG_OVERRIDES, {})
  const catalog = buildCatalogPaths(screens, catalogOverrides)
  const catalogInputSha = sha256(CATALOG)
  const catalogLines = [
    '// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top',
    '// GENERATED FILE — DO NOT EDIT. 由 scripts/generate-rn-linking.mjs 生成。',
    '// 数据源: linking.screens.generated.ts 同名路由 + function-catalog-web-path-overrides.json',
    `// inputSha256: catalog=${catalogInputSha} routes=${catalog.routes.length} mapped=${Object.keys(catalog.paths).length} rnOnly=${catalog.rnOnly.length}`,
    '',
    '/** 功能目录路由 → Web 页面路径(以单个 / 开头);无限画布功能界面节点据此同源内嵌。 */',
    'export const FUNCTION_CATALOG_WEB_PATHS: Readonly<Record<string, string>> = {',
    ...Object.entries(catalog.paths)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([route, webPath]) => `  ${JSON.stringify(route)}: ${JSON.stringify(webPath)},`),
    '}',
    '',
    '/** 明确无同路径 Web 页面的移动端专属路由(由 overrides 文件显式声明)。 */',
    `export const FUNCTION_CATALOG_RN_ONLY_ROUTES: readonly string[] = ${JSON.stringify(
      catalog.rnOnly.sort(),
    )}`,
    '',
  ]
  const generatedCatalog = injectText(catalogLines.join('\n'), {
    rel: relative(ROOT, CATALOG_OUTPUT),
  }).text
  const catalogPrettierConfig = (await prettier.resolveConfig(CATALOG_OUTPUT)) ?? {}
  const formattedCatalog = await prettier.format(generatedCatalog, {
    ...catalogPrettierConfig,
    filepath: CATALOG_OUTPUT,
  })
  const aliasMerged = overrideRows.filter(([, item]) => item.aliasOf).length
  const coveredRows = resolved.length + aliasMerged
  if (coveredRows !== rows.length) {
    const detail = unresolved
      .map((item) => `${item.webPath} -> ${item.rn} (${item.guessedScreen})`)
      .join('\n')
    throw new Error(`coverage mismatch: ${coveredRows}/${rows.length}\nunresolved:\n${detail}`)
  }
  const screenCount = Object.keys(screens).length
  const coverage = {
    generatedAt: new Date().toISOString(),
    inputSha256: inputSha,
    contractRowsWithRn: rows.length,
    coveredRows,
    resolvedRows: resolved.length,
    aliasMerged,
    unresolvedRows: unresolved.length,
    screenCount,
    aliasRows: resolved.length - screenCount,
    nestedTabs: resolved.filter((item) => item.nested).length,
    unresolved,
    screens,
  }

  const lines = [
    '// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top',
    '// GENERATED FILE — DO NOT EDIT. 由 scripts/generate-rn-linking.mjs 生成。',
    '// 数据源: cross-end-route-contract.jsonl + RootNavigator.tsx + rn-linking-overrides.json',
    `// inputSha256: contract=${inputSha.contract} navigator=${inputSha.navigator} overrides=${inputSha.overrides}`,
    '',
    "import type { RootStackParamList } from './RootNavigator'",
    '',
    '/** 只放契约内确认有 RN 承载的 Web 路径；Main 的 tab 子路由仍写在 linking.ts 手写段。 */',
    'export const LINKING_SCREENS: Record<',
    '  string,',
    '  string | { path: string; alias?: string[] }',
    '> = {',
  ]
  for (const [screen, config] of Object.entries(screens).sort(([a], [b]) => a.localeCompare(b))) {
    lines.push(`  ${JSON.stringify(screen)}: ${JSON.stringify(config)},`)
  }
  lines.push('} as const', '')
  lines.push('// 编译期兜底：生成键必须真的是 RootStackParamList 的屏名。')
  lines.push(
    'export type LinkingScreenName = keyof typeof LINKING_SCREENS & keyof RootStackParamList',
  )
  lines.push('')

  // 统一走水印注入：可见横幅 + L3 隐形载荷 + 末尾归位行，与其他 .generated.ts 同构。
  // 之前这里只写一行 ©，导致 --check 与磁盘上已注入水印的产物恒不等（不是路由覆盖缺失）。
  const generated = injectText(lines.join('\n'), { rel: relative(ROOT, OUTPUT) }).text
  // 生成物先过项目 Prettier（含 .prettierrc 配置），否则提交链的格式化钩子会把文件改回
  // 单引号/紧凑对象形态，而本脚本 --check 按原始 JSON.stringify 形态逐字节比对 ⇒ 恒判 stale。
  const prettierConfig = (await prettier.resolveConfig(OUTPUT)) ?? {}
  const formatted = await prettier.format(generated, { ...prettierConfig, filepath: OUTPUT })
  const existing = existsSync(OUTPUT) ? readFileSync(OUTPUT, 'utf8') : ''
  const existingCatalog = existsSync(CATALOG_OUTPUT) ? readFileSync(CATALOG_OUTPUT, 'utf8') : ''
  const coverageJson = `${JSON.stringify(coverage, null, 2)}\n`

  if (mode === 'check') {
    if (formatted !== existing || formattedCatalog !== existingCatalog) {
      console.error(
        '[rn-linking] generated file is stale; run: node scripts/generate-rn-linking.mjs --write',
      )
      process.exit(1)
    }
    if (unresolved.length) {
      console.error(`[rn-linking] ${unresolved.length} 条契约行未能解析到 RootStack 屏:`)
      for (const item of unresolved.slice(0, 10))
        console.error(`  ${item.webPath} -> ${item.guessedScreen}`)
      process.exit(1)
    }
    console.log(
      `[rn-linking] OK: ${coveredRows}/${rows.length} 条契约行 → ${screenCount} 屏 + ${coverage.aliasRows} alias，功能目录 ${Object.keys(catalog.paths).length} 个 Web 路径 / ${catalog.rnOnly.length} 个移动端专属`,
    )
    return
  }

  // 原子写：先落同目录临时文件再 rename 覆盖。
  // 直接 writeFileSync 覆盖时，正在跑的 Metro / gradle bundle 任务可能读到
  // 写了一半的 linking 表（791 行），生成出坏 bundle —— 真机上表现为冷启动黑屏、
  // JS 一行日志都没有。临时文件 + rename 在同一分区是原子的，读方要么看旧文件、
  // 要么看新文件，不会看到半份。
  const writeAtomic = (target, content) => {
    const tmp = `${target}.tmp-${process.pid}`
    writeFileSync(tmp, content)
    renameSync(tmp, target)
  }
  writeAtomic(OUTPUT, formatted)
  writeAtomic(CATALOG_OUTPUT, formattedCatalog)
  // coverage 带 generatedAt 时间戳:输入与映射都没变时不重写,避免仅因跑一次生成器制造假 diff。
  const stableCoverage = (value) => JSON.stringify({ ...value, generatedAt: undefined })
  let coverageChanged = true
  if (existsSync(COVERAGE)) {
    try {
      coverageChanged =
        stableCoverage(JSON.parse(readFileSync(COVERAGE, 'utf8'))) !== stableCoverage(coverage)
    } catch {
      coverageChanged = true
    }
  }
  if (coverageChanged) writeAtomic(COVERAGE, coverageJson)
  console.log(
    `[rn-linking] wrote ${relative(ROOT, OUTPUT)}: ${coveredRows}/${rows.length} 行 → ${screenCount} 屏 + ${coverage.aliasRows} alias`,
  )
  console.log(
    `[rn-linking] wrote ${relative(ROOT, CATALOG_OUTPUT)}: ${Object.keys(catalog.paths).length} 个功能界面 Web 路径 / ${catalog.rnOnly.length} 个移动端专属`,
  )
  if (unresolved.length) {
    console.error(`[rn-linking] ${unresolved.length} 条未解析，见 ${relative(ROOT, COVERAGE)}`)
    process.exit(1)
  }
}

main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
