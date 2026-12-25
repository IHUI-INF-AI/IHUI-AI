#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * check-i18n-icu-syntax：用标准 ICU MessageFormat 解析器校验语言包中的带花括号文案。
 *
 * 复用 packages/i18n 已安装的 intl-messageformat（不新增依赖）；按文件+key 建立只减不增基线，
 * 存量报错只报数，新增报错判红（§12e 同型：历史存量不制造恒红门）。
 */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { atomicWriteFileSync } from './lib/atomic-write.mjs'
import { collectLeafEntries } from './lib/i18n-tree.mjs'
import { ALL_LOCALES } from './lib/i18n-source-ledger.mjs'
import { TARGET_DIRS } from './lib/i18n-reuse-index.mjs'
import { VALID_TARGETS, loadTargetMessages } from './lib/i18n-sync-core.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const BASELINE_REL = 'scripts/data/i18n-icu-syntax-baseline.json'

// 原生端 @ihui/i18n loader 同时支持 {{name}} 与 {name} 插值，校验前把简单 mustache 归一成 ICU 单花括号。
const MUSTACHE_NORMALIZED_TARGETS = new Set([
  'api',
  'cli',
  'extension',
  'miniapp-taro',
  'mobile-rn',
])
// Web 端经 next-intl 走标准 ICU；仅监控面板图例是 translateRuntime 取出的原始模板，
// 由 panel-render 再替换 {{var}}，因此只豁免该前缀，普通 web 双花括号仍按语法错误拦截。
const RAW_MUSTACHE_KEY_PREFIXES = ['admin.monitorPanels.labels.']
const SIMPLE_MUSTACHE_RE = /\{\{(\w+)\}\}/g
// 与 packages/i18n/src/icu.ts 的 hasIcuSyntax 同口径：原生端只有命中 plural/select/number
// 才会进入 formatIcu，其余花括号（字面 JSON、CLI 示例等）由普通插值路径原样保留，不算 ICU 语法错误。
const ICU_SYNTAX_RE = /\{\s*[\w$]+\s*,\s*(?:plural|select|selectordinal|number)\b/u

function normalizeMustachePlaceholders(text) {
  return text.replace(SIMPLE_MUSTACHE_RE, '{$1}')
}

function allowsMustacheTemplate(target, key) {
  return (
    MUSTACHE_NORMALIZED_TARGETS.has(target) ||
    RAW_MUSTACHE_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))
  )
}

function parseArgs(argv) {
  const out = {
    target: 'all',
    updateBaseline: false,
    baseline: null,
    json: false,
    root: ROOT,
    help: false,
  }
  const errors = []
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    const eq = arg.indexOf('=')
    const flag = arg.startsWith('--') ? (eq >= 0 ? arg.slice(0, eq) : arg) : arg
    const inline = arg.startsWith('--') && eq >= 0 ? arg.slice(eq + 1) : undefined
    const valueOf = () => {
      if (inline !== undefined && inline !== '') return inline
      const next = argv[i + 1]
      if (next === undefined || next === '' || next.startsWith('-')) {
        errors.push(`${flag} 缺值`)
        return null
      }
      i++
      return next
    }
    switch (flag) {
      case '--help':
      case '-h':
        out.help = true
        break
      case '--update-baseline':
        out.updateBaseline = true
        break
      case '--json':
        out.json = true
        break
      case '--target': {
        const v = valueOf()
        if (v) out.target = v
        break
      }
      case '--baseline': {
        const v = valueOf()
        if (v) out.baseline = v
        break
      }
      case '--root': {
        const v = valueOf()
        if (v) out.root = path.resolve(v)
        break
      }
      default:
        errors.push(`未识别参数 ${arg}`)
    }
  }
  return { args: out, errors }
}

async function loadIntlMessageFormat(root) {
  const pkgJson = path.join(root, 'packages', 'i18n', 'package.json')
  if (!fs.existsSync(pkgJson))
    throw new Error(`找不到 ${path.relative(root, pkgJson)}，无法定位 intl-messageformat`)
  const requireFromI18n = createRequire(pkgJson)
  let entry
  try {
    entry = requireFromI18n.resolve('intl-messageformat')
  } catch (e) {
    throw new Error(`intl-messageformat 未安装或无法解析：${e?.message ?? e}`)
  }
  const mod = await import(pathToFileURL(entry).href)
  const Ctor = mod.IntlMessageFormat ?? mod.default?.IntlMessageFormat ?? mod.default
  if (typeof Ctor !== 'function')
    throw new Error('intl-messageformat 模块未导出 IntlMessageFormat 构造函数')
  return Ctor
}

/**
 * 把叶子值里的可翻译字符串展开（数组/对象型文案里的字符串也逐个校验）。
 * @param {string} key
 * @param {unknown} value
 * @returns {Array<[string, string]>}
 */
function expandStringLeaves(key, value) {
  if (typeof value === 'string') return [[key, value]]
  if (Array.isArray(value)) {
    return value.flatMap((item, i) => expandStringLeaves(`${key}[${i}]`, item))
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => expandStringLeaves(`${key}.${k}`, v))
  }
  return []
}

function icuErrorForText({ target, locale, key, text, IntlMessageFormat }) {
  if (!text.includes('{') && !text.includes('}')) return null
  if (MUSTACHE_NORMALIZED_TARGETS.has(target) && !ICU_SYNTAX_RE.test(text)) return null
  const parseText = allowsMustacheTemplate(target, key) ? normalizeMustachePlaceholders(text) : text
  try {
    new IntlMessageFormat(parseText, locale)
    return null
  } catch (e) {
    return {
      id: `${target}/${locale}/${key}`,
      target,
      locale,
      key,
      message: e?.message ?? String(e),
    }
  }
}

/**
 * 用与语言包扫描完全相同的解析口径，校验一批内存态译文（写盘前预检用）。
 * @param {{ target: string, entries: Array<{locale:string,key:string,value:unknown}>, root?: string, IntlMessageFormat?: any }} opts
 */
export async function collectIcuErrorsForValues({
  target,
  entries,
  root = ROOT,
  IntlMessageFormat: injectedCtor,
}) {
  let IntlMessageFormat = injectedCtor
  if (!IntlMessageFormat) {
    try {
      IntlMessageFormat = await loadIntlMessageFormat(root)
    } catch {
      // 夹具根目录没有 packages/i18n 依赖时，复用本镜像仓库同一份解析器（仍是同一校验口径）。
      IntlMessageFormat = await loadIntlMessageFormat(ROOT)
    }
  }
  const errors = []
  for (const { locale, key, value } of entries) {
    for (const [leafKey, text] of expandStringLeaves(key, value)) {
      const err = icuErrorForText({
        target,
        locale,
        key: leafKey,
        text,
        IntlMessageFormat,
      })
      if (err) errors.push(err)
    }
  }
  errors.sort((a, b) => a.id.localeCompare(b.id))
  return errors
}

/**
 * 扫描指定端语言包里所有带 `{`/`}` 的字符串，交给标准 ICU 解析器校验。
 * @returns {Promise<{errors: Array<{id:string,target:string,locale:string,key:string,message:string}>, scanned:number}>}
 */
export async function collectIcuErrors({
  root = ROOT,
  target = 'all',
  IntlMessageFormat: injectedCtor,
} = {}) {
  const IntlMessageFormat = injectedCtor ?? (await loadIntlMessageFormat(root))
  let targets
  if (target === 'all') {
    targets = VALID_TARGETS.filter((t) => fs.existsSync(path.join(root, TARGET_DIRS[t])))
  } else {
    if (!VALID_TARGETS.includes(target)) {
      throw new Error(
        `未知 --target=${JSON.stringify(target)}，可用：${VALID_TARGETS.join(' / ')} / all`,
      )
    }
    targets = [target]
  }
  const errors = []
  let scanned = 0
  for (const t of targets) {
    const { messages } = loadTargetMessages(root, t)
    for (const locale of ALL_LOCALES) {
      const obj = messages[locale]
      if (!obj || typeof obj !== 'object') continue
      for (const { key, value } of collectLeafEntries(obj)) {
        for (const [leafKey, text] of expandStringLeaves(key, value)) {
          if (!text.includes('{') && !text.includes('}')) continue
          scanned++
          const err = icuErrorForText({
            target: t,
            locale,
            key: leafKey,
            text,
            IntlMessageFormat,
          })
          if (err) errors.push(err)
        }
      }
    }
  }
  errors.sort((a, b) => a.id.localeCompare(b.id))
  return { errors, scanned }
}

function baselinePath(root, custom) {
  if (!custom) return path.join(root, BASELINE_REL)
  return path.isAbsolute(custom) ? custom : path.resolve(root, custom)
}

/** 对比当前错误与基线集合：返回新增错误与已修复数量（纯函数，便于单测）。 */
export function compareIcuErrors(errors, baselineSet) {
  const currentIds = new Set(errors.map((e) => e.id))
  const newErrors = errors.filter((e) => !baselineSet.has(e.id))
  const fixedCount = [...baselineSet].filter((id) => !currentIds.has(id)).length
  return { newErrors, fixedCount }
}

function readBaseline(file) {
  if (!fs.existsSync(file)) return null
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
  if (!raw || raw.version !== 1 || !Array.isArray(raw.entries)) {
    throw new Error(`ICU 语法基线结构不合法：${file}（需要 version=1 与 entries 数组）`)
  }
  return { ...raw, entrySet: new Set(raw.entries) }
}

export async function main(argv = process.argv.slice(2)) {
  const { args, errors } = parseArgs(argv)
  if (args.help) {
    console.log(
      '用法: node scripts/check-i18n-icu-syntax.mjs [--target=all|<端>] [--update-baseline] [--baseline=<file>] [--json] [--root=<目录>]',
    )
    return 0
  }
  if (errors.length) {
    for (const e of errors) console.error(`❌ [i18n-icu] ${e}`)
    return 2
  }
  let result
  try {
    result = await collectIcuErrors({ root: args.root, target: args.target })
  } catch (e) {
    console.error(`❌ [i18n-icu] ${e?.message ?? e}`)
    return 2
  }
  const file = baselinePath(args.root, args.baseline)
  if (args.updateBaseline) {
    const payload = {
      version: 1,
      generatedAt: new Date().toISOString(),
      count: result.errors.length,
      entries: result.errors.map((e) => e.id),
    }
    fs.mkdirSync(path.dirname(file), { recursive: true })
    atomicWriteFileSync(file, JSON.stringify(payload, null, 2) + '\n', { encoding: 'utf8' })
    if (args.json)
      console.log(JSON.stringify({ updated: true, baseline: file, count: payload.count }))
    else
      console.log(
        `[i18n-icu] 基线已更新：${path.relative(args.root, file)}，存量错误 ${payload.count} 条（扫描 ${result.scanned} 条带花括号文案）`,
      )
    return 0
  }
  let baseline
  try {
    baseline = readBaseline(file)
  } catch (e) {
    console.error(`❌ [i18n-icu] ${e?.message ?? e}`)
    return 2
  }
  if (!baseline) {
    console.error(
      `❌ [i18n-icu] 基线不存在或不可读：${path.relative(args.root, file)}；请先运行 --update-baseline 生成并评审存量清单（未判定，不记绿）`,
    )
    return 2
  }
  const { newErrors, fixedCount } = compareIcuErrors(result.errors, baseline.entrySet)
  const out = {
    baselineCount: baseline.entrySet.size,
    currentCount: result.errors.length,
    scanned: result.scanned,
    newCount: newErrors.length,
    fixedCount,
    newErrors: newErrors.slice(0, 50),
  }
  if (args.json) console.log(JSON.stringify(out, null, 2))
  else if (newErrors.length > 0) {
    console.error(
      `❌ [i18n-icu] 新增 ${newErrors.length} 条 ICU 语法错误（基线 ${baseline.entrySet.size} 条，存量已减少 ${fixedCount} 条）：`,
    )
    for (const e of newErrors.slice(0, 20)) console.error(`   · ${e.id}: ${e.message}`)
    if (newErrors.length > 20) console.error(`   … 其余 ${newErrors.length - 20} 条见 --json`)
  } else {
    console.log(
      `✅ [i18n-icu] 通过：扫描 ${result.scanned} 条，存量 ${result.errors.length}/${baseline.entrySet.size} 条（本次无新增${fixedCount ? `，可更新基线减少 ${fixedCount} 条` : ''}）`,
    )
  }
  return newErrors.length > 0 ? 1 : 0
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main().then((code) => process.exit(code ?? 0))
}

export const __test__ = { parseArgs, baselinePath, compareIcuErrors }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
