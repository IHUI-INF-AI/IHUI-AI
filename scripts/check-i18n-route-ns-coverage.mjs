#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * check-i18n-route-ns-coverage.mjs — 路由/壳词库命名空间覆盖守门(2026-12-22 立)。
 *
 * 立因:线上「文案暂不可用」的一大来源是页面新增或改词后,route-ns-map.json /
 * shell-ns.json 未同步重生成,首屏按路由切片时把页面真正要用的命名空间切掉。
 * 本守门直接复用 gen-route-i18n-map.mjs 的同一套收词函数(零复制判据),按当前源码
 * 现算每页必需命名空间,要求已提交的词库映射是它的超集;缺路由键、缺命名空间、
 * 壳层首屏词库缺失任何一项都判红(exit 1),取不到输入则 exit 2 显式未判定。
 *
 * 只要求映射覆盖当前源码(可以是超集),不要求与生成器输出逐字相等,避免旧映射里
 * 人工登记的兼容命名空间被误删。重生成命令:node scripts/gen-route-i18n-map.mjs
 *
 * 用法:node scripts/check-i18n-route-ns-coverage.mjs [--worktree] [--self-test]
 * 退出码:0 覆盖完整 / 1 有缺口 / 2 未判定(缺目录/缺文件/JSON 损坏/参数不识别)
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { buildRouteNamespaceMap } from './gen-route-i18n-map.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/** 对比「现算路由命名空间」与「已提交映射」,返回缺口 */
export function diffRouteCoverage(computed, existing) {
  const missingRoutes = []
  const missingNamespaces = []
  for (const [route, ns] of Object.entries(computed)) {
    const current = existing && existing[route]
    if (!Array.isArray(current)) {
      missingRoutes.push(route)
      continue
    }
    const have = new Set(current)
    const missing = ns.filter((name) => !have.has(name))
    if (missing.length) missingNamespaces.push({ route, namespaces: missing })
  }
  return { missingRoutes, missingNamespaces }
}

/** 对比壳层首屏/延迟词库:首屏缺失必判,延迟命名空间在首屏或延迟任一处有即可 */
export function diffShellCoverage(
  computedShell,
  computedDeferred,
  existingShell,
  existingDeferred,
) {
  const activeHave = new Set(existingShell)
  const anyHave = new Set([...existingShell, ...existingDeferred])
  return {
    missingActive: computedShell.filter((name) => !activeHave.has(name)),
    missingDeferred: computedDeferred.filter((name) => !anyHave.has(name)),
  }
}

function selfTest() {
  const routeDiffs = diffRouteCoverage(
    { '/a': ['x', 'y'], '/b': ['z'], '/c': ['q'] },
    { '/a': ['x', 'extra'], '/b': ['z'] },
  )
  const shellDiffs = diffShellCoverage(
    ['activeA', 'activeB'],
    ['deferredA', 'deferredB'],
    ['activeA', 'deferredA'],
    ['deferredA'],
  )
  const checks = [
    [
      '缺路由键被发现',
      routeDiffs.missingRoutes.length === 1 && routeDiffs.missingRoutes[0] === '/c',
    ],
    [
      '缺命名空间被发现',
      routeDiffs.missingNamespaces.length === 1 &&
        routeDiffs.missingNamespaces[0].route === '/a' &&
        routeDiffs.missingNamespaces[0].namespaces.join(',') === 'y',
    ],
    ['现有映射超集放行', routeDiffs.missingRoutes.includes('/a') === false],
    [
      '首屏壳命名空间缺失被发现',
      shellDiffs.missingActive.join(',') === 'activeB',
    ],
    [
      '延迟命名空间在首屏或延迟任一处存在即放行',
      shellDiffs.missingDeferred.join(',') === 'deferredB',
    ],
    [
      '延迟命名空间在首屏表里也认可',
      diffShellCoverage([], ['sharedNs'], ['sharedNs'], []).missingDeferred.length === 0,
    ],
  ]
  for (const [name, ok] of checks) console.log(`${ok ? '✓' : '✗'} ${name}`)
  process.exit(checks.every(([, ok]) => ok) ? 0 : 1)
}

function readJsonFile(file, label) {
  if (!existsSync(file)) {
    console.error(`❌ 未判定:缺少${label} ${path.relative(ROOT, file)}`)
    process.exit(2)
  }
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    console.error(`❌ 未判定:${label} JSON 无法解析 ${path.relative(ROOT, file)}: ${error.message}`)
    process.exit(2)
  }
}

function main() {
  const args = process.argv.slice(2)
  if (args.includes('--self-test')) {
    selfTest()
    return
  }
  const unknown = args.filter((a) => a !== '--worktree')
  if (unknown.length) {
    console.error(`❌ 未判定:不识别参数 ${unknown.join(' ')}`)
    process.exit(2)
  }
  for (const [dir, label] of [
    ['apps/web/app', 'Web 页面目录'],
    ['packages/app/src', '共享屏源码目录'],
  ]) {
    if (!existsSync(path.join(ROOT, dir))) {
      console.error(`❌ 未判定:缺少${label} ${dir}`)
      process.exit(2)
    }
  }
  const i18nDir = path.join(ROOT, 'apps/web/src/i18n')
  const existingMap = readJsonFile(path.join(i18nDir, 'route-ns-map.json'), '路由词库映射')
  const existingShell = readJsonFile(path.join(i18nDir, 'shell-ns.json'), '壳层首屏词库')
  const existingDeferred = readJsonFile(
    path.join(i18nDir, 'shell-deferred-ns.json'),
    '壳层延迟词库',
  )
  if (
    !existingMap ||
    typeof existingMap !== 'object' ||
    Array.isArray(existingMap) ||
    !Array.isArray(existingShell) ||
    !Array.isArray(existingDeferred)
  ) {
    console.error('❌ 未判定:路由/壳层词库文件结构不符合预期')
    process.exit(2)
  }

  const computed = buildRouteNamespaceMap()
  const routeDiffs = diffRouteCoverage(computed.map, existingMap)
  const shellDiffs = diffShellCoverage(
    computed.shellNs,
    computed.shellDeferredNs,
    existingShell,
    existingDeferred,
  )
  const bad =
    routeDiffs.missingRoutes.length > 0 ||
    routeDiffs.missingNamespaces.length > 0 ||
    shellDiffs.missingActive.length > 0 ||
    shellDiffs.missingDeferred.length > 0
  if (bad) {
    console.error('❌ i18n 路由/壳层词库命名空间覆盖有缺口:')
    if (routeDiffs.missingRoutes.length) {
      console.error(`  路由缺键(${routeDiffs.missingRoutes.length}):`)
      for (const route of routeDiffs.missingRoutes.slice(0, 30)) console.error(`    ${route}`)
      if (routeDiffs.missingRoutes.length > 30) {
        console.error(`    ...其余 ${routeDiffs.missingRoutes.length - 30} 条省略`)
      }
    }
    if (routeDiffs.missingNamespaces.length) {
      console.error(`  路由命名空间缺失(${routeDiffs.missingNamespaces.length}):`)
      for (const item of routeDiffs.missingNamespaces.slice(0, 30)) {
        console.error(`    ${item.route} → ${item.namespaces.join(', ')}`)
      }
      if (routeDiffs.missingNamespaces.length > 30) {
        console.error(`    ...其余 ${routeDiffs.missingNamespaces.length - 30} 条省略`)
      }
    }
    if (shellDiffs.missingActive.length) {
      console.error(`  壳层首屏命名空间缺失: ${shellDiffs.missingActive.join(', ')}`)
    }
    if (shellDiffs.missingDeferred.length) {
      console.error(`  壳层延迟命名空间缺失: ${shellDiffs.missingDeferred.join(', ')}`)
    }
    console.error('  修复:node scripts/gen-route-i18n-map.mjs 后重新提交词库映射')
    process.exit(1)
  }
  console.log(
    `✓ i18n 路由/壳层词库覆盖完整: ${Object.keys(computed.map).length} 条路由 / ${computed.shellNs.length} 个首屏壳命名空间 / ${computed.shellDeferredNs.length} 个延迟命名空间`,
  )
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍‌​​​​​‌‍‍‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌​​‌‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍‌​​‌‌‌​‍‍​‌​​​​​‌‍‍‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠