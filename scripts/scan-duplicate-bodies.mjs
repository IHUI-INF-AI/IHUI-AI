// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 重复函数体扫描 —— 找出「跨文件函数体归一化后逐字相同」的组。
 *
 * 为什么需要它:`check-shared-layer-duplication.mjs` 只按「导出名与 shared 同名」判,
 * 抓不到"名字不同、实现一字不差"的第二套实现(实测一次全仓扫描就扫出 135 组)。
 * 这个脚本补的就是那个盲区:按**实现内容**比对,不看名字。
 *
 * 用法:
 *   node scripts/scan-duplicate-bodies.mjs              扫磁盘,打印全部重复组
 *   node scripts/scan-duplicate-bodies.mjs --json       机器可读
 *   node scripts/scan-duplicate-bodies.mjs --min 80     只看函数体 ≥80 字符的组(过滤样板)
 *   node scripts/scan-duplicate-bodies.mjs --gate-boilerplate  列门脚本里各写一份的样板函数(续做入口)
 *   node scripts/scan-duplicate-bodies.mjs --ratchet    差值棘轮:只拦「新增组」,存量减少只报数
 *   node scripts/scan-duplicate-bodies.mjs --ratchet --update  把当前组数写成新基线
 *   node scripts/scan-duplicate-bodies.mjs --self-test  固定样本自检
 *
 * 判据口径(与一次人工清算同源,不另立一套):
 *  - 提取 `function NAME(...) {...}` 与 `const NAME = (...) => {...}`;
 *  - 函数体去注释、压平空白后逐字比较 —— 只认**完全一致**,不做相似度(相似度判据会造假阳性);
 *  - 跨文件才算重复(同文件内的重复由 lint 处理);
 *  - 扫描面为磁盘工作区,排除 node_modules / .git / .DevEnv / rescue / dist / build。
 *
 * 它**不是** blocking 门:存量是真实存在的重复,一次性清零不现实(很多是合法的端内投影),
 * 所以本脚本只出报告,由人判断哪一组该合并(判据见各组附带的 `apps` 字段)。
 */
import { stripJsCommentsKeepUrl } from './lib/scan-utils.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { selectFace } from './lib/face-reader.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
/**
 * 跳过目录:构建产物与静态资源不算"第二套实现"。
 * `dist`/`dist-*`(小程序分包产物)、`public`(web 静态资源,含 monaco worker)、
 * `build`/`out`/`coverage` 都是生成物 —— 把它们算进去会刷出上千组假重复。
 */
function skipDir(name) {
  if (name.startsWith('.')) return true
  if (name === 'dist' || name.startsWith('dist-') || name.startsWith('dist.')) return true
  if (
    name === 'node_modules' ||
    name === 'logs' ||
    name === 'fixtures' ||
    name === 'rescue' ||
    name === 'tmp' ||
    name === 'coverage' ||
    name === 'build' ||
    name === 'out' ||
    name === 'public' ||
    name === 'public-edge'
  ) {
    return true
  }
  return false
}

const EXTS = new Set(['.ts', '.tsx', '.mjs', '.js'])

/** 递归枚举候选文件。 */
/** 生成物/部署暂存目录：不属于源码，不纳入重复统计（deploy/prod-bundle 已被 .gitignore 忽略）。 */
const GENERATED_DIRS = new Set([path.join(ROOT, 'deploy', 'prod-bundle')])

function listFiles(dir, out = []) {
  let entries
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const entry of entries) {
    if (skipDir(entry.name)) continue
    // `__head128.mjs` 这类临时探针脚本不是产品代码
    if (entry.isFile() && entry.name.startsWith('__')) continue
    const abs = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (!GENERATED_DIRS.has(abs)) listFiles(abs, out)
    }
    else if (EXTS.has(path.extname(entry.name))) out.push(abs)
  }
  return out
}

/** 去掉注释(行注释 + 块注释),保留字符串内容。 */
const stripComments = stripJsCommentsKeepUrl

const NORMALIZE = (text) => stripComments(text).replace(/\s+/g, ' ').trim()

/** 从 `open` 位置的成对括号起做括号配平,返回闭合位置(找不到返回 -1)。 */
function matchPair(src, open, openCh = '{', closeCh = '}') {
  let depth = 0
  for (let i = open; i < src.length; i += 1) {
    const ch = src[i]
    const next = src[i + 1]
    if (ch === '/' && next === '/') {
      i += 2
      while (i < src.length && src[i] !== '\n') i += 1
      continue
    }
    if (ch === '/' && next === '*') {
      i += 2
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i += 1
      i += 1
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch
      i += 1
      while (i < src.length) {
        if (src[i] === '\\') i += 1
        else if (src[i] === quote) break
        i += 1
      }
      continue
    }
    if (ch === '/' && looksLikeRegexStart(src, i)) {
      let inClass = false
      i += 1
      while (i < src.length) {
        const c = src[i]
        if (c === '\\') {
          i += 1
        } else if (c === '[') {
          inClass = true
        } else if (c === ']') {
          inClass = false
        } else if (c === '/' && !inClass) {
          break
        } else if (c === '\n') {
          i -= 1
          break
        }
        i += 1
      }
      continue
    }
    if (ch === openCh) depth += 1
    else if (ch === closeCh) {
      depth -= 1
      if (depth === 0) return i
    }
  }
  return -1
}

function matchBrace(src, open) {
  return matchPair(src, open)
}

const EXPR_CONT_END = new Set(['?', ':', '+', '-', '*', '/', '%', '=', '&', '|', '^', '!', '~', ',', '.', '<', '>'])
const EXPR_CONT_START = new Set(['?', ':', '.', '+', '-', '*', '/', '%', '&', '|', '^', '='])

/** 从表达式体起点扫描完整单行/跨行表达式,按顶层分号或换行收束;多行三元/链式调用等续行不截断。 */
function findExpressionEnd(src, start) {
  let depth = 0
  let lastCode = ''
  for (let i = start; i < src.length; i += 1) {
    const ch = src[i]
    const next = src[i + 1]
    if (ch === '/' && next === '/') {
      i += 2
      while (i < src.length && src[i] !== '\n') i += 1
      i -= 1
      continue
    }
    if (ch === '/' && next === '*') {
      i += 2
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i += 1
      i += 1
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch
      i += 1
      while (i < src.length) {
        if (src[i] === '\\') i += 1
        else if (src[i] === quote) break
        i += 1
      }
      lastCode = quote
      continue
    }
    if (ch === '/' && looksLikeRegexStart(src, i)) {
      let inClass = false
      i += 1
      while (i < src.length) {
        const c = src[i]
        if (c === '\\') i += 1
        else if (c === '[') inClass = true
        else if (c === ']') inClass = false
        else if (c === '/' && !inClass) break
        else if (c === '\n') {
          i -= 1
          break
        }
        i += 1
      }
      lastCode = '/'
      continue
    }
    if (ch === '(' || ch === '[' || ch === '{') {
      depth += 1
      lastCode = ch
      continue
    }
    if (ch === ')' || ch === ']' || ch === '}') {
      if (depth > 0) depth -= 1
      lastCode = ch
      continue
    }
    if (depth === 0 && ch === ';') return i - 1
    if (depth === 0 && ch === '\n') {
      let j = i + 1
      while (j < src.length && /\s/.test(src[j])) j += 1
      if (EXPR_CONT_END.has(lastCode) || EXPR_CONT_START.has(src[j] || '')) continue
      return i - 1
    }
    if (!/\s/.test(ch)) lastCode = ch
  }
  return src.length - 1
}

/** 从参数右括号之后扫描箭头 `=>`,跳过 TS 返回类型注解里的嵌套括号与箭头类型。 */
function findArrowOp(src, from) {
  let depth = 0
  for (let i = from; i < src.length; i += 1) {
    const ch = src[i]
    const next = src[i + 1]
    if (ch === '/' && next === '/') {
      i += 2
      while (i < src.length && src[i] !== '\n') i += 1
      continue
    }
    if (ch === '/' && next === '*') {
      i += 2
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i += 1
      i += 1
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch
      i += 1
      while (i < src.length) {
        if (src[i] === '\\') i += 1
        else if (src[i] === quote) break
        i += 1
      }
      continue
    }
    if (ch === '/' && looksLikeRegexStart(src, i)) {
      let inClass = false
      i += 1
      while (i < src.length) {
        const c = src[i]
        if (c === '\\') i += 1
        else if (c === '[') inClass = true
        else if (c === ']') inClass = false
        else if (c === '/' && !inClass) break
        else if (c === '\n') {
          i -= 1
          break
        }
        i += 1
      }
      continue
    }
    if (ch === '(' || ch === '[' || ch === '{') depth += 1
    else if (ch === ')' || ch === ']' || ch === '}') {
      if (depth === 0) return -1
      depth -= 1
    } else if (depth === 0 && ch === '=' && next === '>') return i
    else if (depth === 0 && ch === ';') return -1
  }
  return -1
}

function looksLikeRegexStart(src, i) {
  let j = i - 1
  while (j >= 0 && /\s/.test(src[j])) j -= 1
  if (j < 0) return true
  return '([{,;:=!&|?+-*%<>~^'.includes(src[j])
}

/**
 * 提取函数:返回 [{ name, body, params }]。
 * 只认两种声明形态,`export` 前缀不影响 —— 名字取声明名。
 */
export function extractFunctions(src) {
  const out = []
  const seen = new Set()
  const push = (name, params, bodyStart, bodyEnd) => {
    if (seen.has(bodyStart)) return
    seen.add(bodyStart)
    out.push({ name, params, body: src.slice(bodyStart, bodyEnd + 1) })
  }

  // function NAME(params) { ... }
  const fnRe = /\bfunction\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)\s*\{/g
  let m
  while ((m = fnRe.exec(src))) {
    const open = m.index + m[0].length - 1
    const close = matchBrace(src, open)
    if (close > 0) push(m[1], m[2], open, close)
  }

  // const NAME = (params)[: 返回类型] => { ... }   /   const NAME = (params)[: 返回类型] => expr
  const arrowDeclRe = /\bconst\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*/g
  while ((m = arrowDeclRe.exec(src))) {
    const openParen = m.index + m[0].length
    if (src[openParen] !== '(') continue
    const closeParen = matchPair(src, openParen, '(', ')')
    if (closeParen < 0) continue
    const arrowAt = findArrowOp(src, closeParen + 1)
    if (arrowAt < 0) continue
    const params = src.slice(openParen + 1, closeParen)
    let after = arrowAt + 2
    while (after < src.length && /\s/.test(src[after])) after += 1
    if (src[after] === '{') {
      const close = matchBrace(src, after)
      if (close > 0) push(m[1], params, after, close)
    } else {
      // 表达式体:按括号配平跨行收束,顶层换行/分号为止
      push(m[1], params, after, findExpressionEnd(src, after))
    }
  }
  return out
}

/** 扫全仓,返回按"归一化函数体 + 参数个数"分桶后跨文件的重复组。 */
export function scan(root = ROOT, { minChars = 40 } = {}) {
  const buckets = new Map()
  for (const abs of listFiles(root)) {
    const rel = path.relative(root, abs).split(path.sep).join('/')
    if (rel.includes('.test.') || rel.includes('.spec.') || rel.includes('__tests__')) continue
    let src
    try {
      src = fs.readFileSync(abs, 'utf8')
    } catch {
      continue
    }
    for (const fn of extractFunctions(src)) {
      const normalized = NORMALIZE(fn.body)
      if (normalized.length < minChars) continue
      const key = `${fn.params.trim()}|${normalized}`
      const entry = buckets.get(key) ?? { params: fn.params.trim(), body: normalized, hits: [] }
      entry.hits.push({ file: rel, name: fn.name })
      buckets.set(key, entry)
    }
  }

  const groups = []
  for (const entry of buckets.values()) {
    const files = new Set(entry.hits.map((h) => h.file))
    if (files.size < 2) continue
    groups.push(entry)
  }
  // 函数体越大越值得看,排前面
  groups.sort((a, b) => b.body.length - a.body.length)
  return groups
}

/** 打印报告。 */
export function report(groups, { json = false } = {}) {
  if (json) {
    console.log(JSON.stringify(groups, null, 2))
    return groups.length
  }
  console.log(`重复函数体:${groups.length} 组(函数体归一化后逐字相同,跨文件)\n`)
  groups.forEach((group, index) => {
    const names = [...new Set(group.hits.map((h) => h.name))].join(' / ')
    console.log(`[${index + 1}] ${group.body.length} 字符 · 参数(${group.params}) · 名字 ${names}`)
    for (const hit of group.hits) console.log(`    ${hit.file}  →  ${hit.name}`)
  })
  console.log(`\n判定提示:名字相同且实现相同 ⇒ 可直接合并;名字不同但实现相同 ⇒ 看两端是否同一语义,`)
  console.log(`语义相同就该收成一个,语义不同(同名不同义)要在调用点注释里写清为什么不能合。`)
  return groups.length
}

function selfTest() {
  const sample = `
    function alpha(a, b) {
      // 注释不计入比较
      if (!a) return b
      return a + b
    }
    const beta = (a, b) => {
      if (!a) return b
      return a + b
    }
    function gamma(x) {
      return x * 2
    }
  `
  const fns = extractFunctions(sample)
  const byName = (name) => fns.find((fn) => fn.name === name)
  const assert = (cond, label) => {
    if (!cond) throw new Error(`自检失败:${label}`)
  }
  assert(fns.length === 3, `应提取 3 个函数,实际 ${fns.length}`)
  // 提取顺序是「先 function、后 arrow」,所以按名字取,不按下标
  const alpha = byName('alpha')
  const beta = byName('beta')
  const gamma = byName('gamma')
  assert(alpha && beta && gamma, '三个样本函数都应被提取')
  assert(
    NORMALIZE(alpha.body) === NORMALIZE(beta.body),
    'alpha 与 beta 归一化后应相同(注释与空白不计)',
  )
  assert(NORMALIZE(alpha.body) !== NORMALIZE(gamma.body), 'gamma 应与 alpha 不同')
  const typed = extractFunctions(`
    const subscribe = (onStoreChange: () => void): (() => void) =>
      ledger.subscribe(onStoreChange)
    const fmt = (n: number): string => String(n).padStart(3, '0')
  `)
  const typedSubscribe = typed.find((fn) => fn.name === 'subscribe')
  assert(
    typedSubscribe && typedSubscribe.body.includes('ledger.subscribe(onStoreChange)'),
    '带返回类型注解的 arrow 应取真实函数体,不应把 void): (() => void) => 当函数体',
  )
  const typedFmt = typed.find((fn) => fn.name === 'fmt')
  assert(typedFmt && typedFmt.body.includes('padStart'), '带参数/返回类型注解的箭头函数应被提取')
  const multiline = extractFunctions(`
    const labelA = (status: string) =>
      status === 'normal'
        ? 'ok'
        : 'bad'
    const labelB = (status: string) =>
      status === 'normal'
        ? 'ok'
        : 'bad'
    const labelC = (status: string) =>
      status === 'normal'
        ? 'OK'
        : 'bad'
    const labelD = (status: string) => status
    // 注释行不吞掉下一条语句
    const afterComment = (x: number) => 1
  `)
  const ml = (name) => multiline.find((fn) => fn.name === name)
  const labelA = ml('labelA')
  assert(labelA && labelA.body.includes("'bad'"), '多行三元表达式应被完整提取')
  assert(
    labelA && ml('labelB') && NORMALIZE(labelA.body) === NORMALIZE(ml('labelB').body),
    '多行三元表达式相同应被归一化匹配',
  )
  assert(
    labelA && ml('labelC') && NORMALIZE(labelA.body) !== NORMALIZE(ml('labelC').body),
    '多行三元表达式仅末行不同也不应误判相同',
  )
  assert(ml('labelD') && !ml('labelD').body.includes('afterComment'), '单行表达式不应吞下一条语句')
  assert(
    ml('afterComment') && NORMALIZE(ml('afterComment').body) === '1',
    '行尾注释不应吞掉下一条语句',
  )
  console.log(
    '✅ 自检通过:10 个函数、注释与空白不影响比较、TS 类型注解不截断函数体、多行表达式完整提取',
  )
  return 0
}

/**
 * 门脚本样板函数盘点：哪些 check-*.mjs 还在自带一份本可共用的小工具。
 *
 * 起因：face-reader 缺组合层导出时，81 个门各写一份 5 行 readFace、18 个门各写一份
 * listFacePaths、4 个门各写一份 45 行 staged diff 解析器。逐字同体的已收成薄壳委托，
 * 剩下的形态各异（默认面不同、返回值是 { paths } 还是数组），只能逐个读、不能批量刷。
 * 这个子命令就是那批存量的续做入口：跑一次拿到清单，改完一个少一个。
 */
// 残余「独立实现」的判定结论（2026-12-15，逐组实测，勿重复劳动）：
// 按「函数名 + 签名」分组共 57 组，其中同签名 ≥2 的 17 组里 16 组实测 DIFF ——
// **同签名不等于同实现**，差异集中在四类维度：
//   · readFace(face) 7 处：枚举入口各不相同（listFaceFiles / listCandidates / gitRaw 直拼）
//   · readFace(root, face, files) 7 处：4 处返回 Map、3 处返回 {rel, src}[]，返回形态不同
//   · stripComments 13 + 7 处：8 种剥法（正则 / 逐字符状态机 / 按行 / 复用 scanCode）
//   · listFiles(...) 8 组：扩展名集合、是否含未跟踪件、是否缓存各不同
// 唯一逐字同体的一组 resolveRootArg(list) 3 处已收进 scan-utils（resolveRootArgFromList）。
// 结论：剩余部分属「语义不同」，强行合并会把不同判据拧成一把尺子 —— 本轮实测按名字
// 批量硬合 22 门，20 门崩在 .filter / .map / .has 上。新增门要写新样板前先查本清单。
const GATE_BOILERPLATE_NAMES = [
  'getStagedAddedLines',
  'listFacePaths',
  'listFacePathsFor',
  'readFace',
  'readFaceContents',
  'readBatch',
  'stripComments',
  'listFiles',
  'resolveRootArg',
]

export function scanGateBoilerplate(root) {
  const dir = path.join(root, 'scripts')
  let names
  try {
    names = fs.readdirSync(dir)
  } catch {
    return []
  }
  const rows = []
  for (const name of names.sort()) {
    if (!name.startsWith('check-') || !name.endsWith('.mjs')) continue
    let src
    try {
      src = fs.readFileSync(path.join(dir, name), 'utf8')
    } catch {
      continue
    }
    for (const fn of GATE_BOILERPLATE_NAMES) {
      const decl = src.indexOf(`function ${fn}(`)
      if (decl < 0) continue
      const body = src.slice(decl, decl + 200)
      const isShell =
        /return (readFaceShared|listFacePathsFor|stagedAddedLines|listTsxFiles|stripBlockComments|stripLineAndBlockComments|resolveRootArgFromList|listScopedSourceFiles)\(/.test(
          body,
        )
      rows.push({ file: name, fn, shell: isShell })
    }
  }
  return rows
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

// ── 差值棘轮(2026-12-15 立) ────────────────────────────────────────────────
// 扫描器本身不是门:存量里很多是合法的端内投影,一次性清零不现实。但「只减不增」是
// 可以钉住的 —— 没有棘轮,今天收口的 30 多组明天就能被新写的第二套实现加回去,而且
// 谁都不会发现。判据只比「组的指纹集合」:只拦**新增组**,存量减少只报数不判红(§12e)。
export const RATCHET_BASELINE_REL = 'scripts/data/duplicate-bodies-baseline.json'

/** 一组的指纹 = 各命中点 `文件::函数名` 排序后拼接(实现内容已由分组保证相同)。 */
export function groupFingerprint(group) {
  return group.hits
    .map((h) => `${h.file}::${h.name}`)
    .sort()
    .join(' | ')
}

/** 纯判据:基线 vs 当前。不读盘、不求值,便于构造面测试。 */
export function judgeRatchet(baseline, groups) {
  const keys = groups.map(groupFingerprint)
  if (!baseline || !Array.isArray(baseline.keys)) {
    return { state: 'baseline-missing', count: keys.length, added: keys, shrank: [] }
  }
  const known = new Set(baseline.keys)
  const cur = new Set(keys)
  const added = keys.filter((k) => !known.has(k))
  const shrank = baseline.keys.filter((k) => !cur.has(k))
  const base = { count: keys.length, baselineCount: baseline.keys.length, added, shrank }
  if (added.length > 0) return { state: 'grew', ...base }
  if (shrank.length > 0) return { state: 'shrank', ...base }
  return { state: 'clean', ...base }
}

function ratchetPath(root) {
  return path.join(root, RATCHET_BASELINE_REL)
}

export function readRatchetBaseline(root) {
  try {
    return JSON.parse(fs.readFileSync(ratchetPath(root), 'utf8'))
  } catch {
    return null
  }
}

export function writeRatchetBaseline(root, groups, minChars) {
  const abs = ratchetPath(root)
  fs.mkdirSync(path.dirname(abs), { recursive: true })
  fs.writeFileSync(
    abs,
    `${JSON.stringify(
      {
        minChars,
        groups: groups.length,
        keys: groups.map(groupFingerprint).sort(),
        updatedAt: new Date().toISOString().slice(0, 10),
      },
      null,
      2,
    )}\n`,
    'utf8',
  )
  return abs
}

/** 直接给子命令用的那一趟:读数 + 人类话 + 退出码。 */
function runRatchet(root, { update = false } = {}) {
  // 判面:本门只判**工作区**(磁盘上的全部源码),不拷某一面 blob —— 判据问的就是
  // "此刻工作区里有没有第二份逐字相同的实现"。声明落在
  // scripts/data/gate-face-declarations.json(face=worktree),这里走统一入口求值,
  // 门体同代自检也由它兜住(§0.4 / 守门 118)。
  const { error } = selectFace({ staged: false, worktree: true, def: 'worktree' })
  if (error) {
    console.error(`[UNDETERMINED] ${error}`)
    return 2
  }
  const baseline = readRatchetBaseline(root)
  const minChars = baseline?.minChars ?? 120
  const groups = scan(root, { minChars })
  if (update) {
    const abs = writeRatchetBaseline(root, groups, minChars)
    console.log(`已写基线(${minChars} 字符档):${groups.length} 组 → ${path.relative(root, abs)}`)
    return 0
  }
  const v = judgeRatchet(baseline, groups)
  if (v.state === 'baseline-missing') {
    console.error(
      `[UNDETERMINED] 未判定:基线缺失或不可解析(${RATCHET_BASELINE_REL})—— 不记绿、不冒红,先跑 --ratchet --update 立基线`,
    )
    return 2
  }
  if (v.state === 'grew') {
    console.error(
      `❌ 重复组比基线多了 ${v.added.length} 组(现 ${v.count} / 基线 ${v.baselineCount})—— 新写的第二套实现请收成一份:`,
    )
    for (const k of v.added) console.error(`   + ${k}`)
    return 1
  }
  if (v.state === 'shrank') {
    console.log(
      `✅ 比基线少 ${v.shrank.length} 组(现 ${v.count} / 基线 ${v.baselineCount}) —— 可跑 --ratchet --update 把基线降下来`,
    )
    return 0
  }
  console.log(`✅ 与基线一致:${v.count} 组(未新增第二套实现)`)
  return 0
}
if (isDirectRun) {
  const argv = process.argv.slice(2)
  if (argv.includes('--gate-boilerplate')) {
  const rows = scanGateBoilerplate(ROOT)
  const own = rows.filter((r) => !r.shell)
  console.log(
    `门样板函数：共 ${rows.length} 处，薄壳委托 ${rows.length - own.length} 处，仍独立实现 ${own.length} 处`,
  )
  for (const r of own) console.log(`  独立 ${r.file} :: ${r.fn}`)
  process.exit(0)
}

if (argv.includes('--ratchet')) {
  process.exitCode = runRatchet(ROOT, { update: argv.includes('--update') })
} else if (argv.includes('--self-test')) {
    process.exitCode = selfTest()
  } else {
    const minIdx = argv.indexOf('--min')
    const minChars = minIdx >= 0 ? Number(argv[minIdx + 1]) || 40 : 40
    report(scan(ROOT, { minChars }), { json: argv.includes('--json') })
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
