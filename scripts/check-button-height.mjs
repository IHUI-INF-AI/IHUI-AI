#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// Button 高度/宽度覆盖守门(2026-09-07 立,AGENTS.md §4「Button 高度档位守门」配套)
// 规则:<Button> 禁止 className h-* / w-* 覆盖尺寸,必须用 size 档位
//       (xs/sm/default/lg/icon-xs/icon/icon-lg/icon-xl;档位清单从
//        packages/ui-react/src/components/button.tsx 的 size 表动态解析,勿硬编码)
// 同时校验 size 值合法性(防拼写错误静默回退 default 档)。
// 豁免:原生 <button> 自绘(IDE 面板等 24px 紧凑档为有意设计)、Input/SelectTrigger/Skeleton、
//       Button 上的 h-4/h-5/h-6 仅当显式 size="auto"(内容自适应档,几何由 className 声明)时放行、
//       packages/ui-react/src/components/button.tsx 定义文件本身、测试文件、注释内的示例代码。
// 用法:node scripts/check-button-height.mjs            (判定面=HEAD blob,全量/guardian 档)
//       node scripts/check-button-height.mjs --staged   (判定面=索引 blob,提交链用)
//       node scripts/check-button-height.mjs --worktree (判定面=工作区磁盘,仅人工逃生舱)
//       node scripts/check-button-height.mjs --root <dir> | --root=<dir>
//                                                       (显式注入夹具根,强制工作区面;
//                                                        根不存在 → exit 2,绝不静默 exit 0;
//                                                        与 --staged 互斥,同给 → exit 2)
//       环境变量 BUTTON_HEIGHT_ROOT 等价 --root(同样强制工作区面、同样与 --staged 互斥)
//       node scripts/check-button-height.mjs --self-test (独立夹具正反成对取证,不扫真仓)
// 判定面纪律(AGENTS §0.4):全量 HEAD / --staged 索引 / --worktree 仅人工;取不到面 exit 2,
//   绝不回落另一个面;两面旗同给 exit 2。
// 退出码:0 通过 / 1 发现违规 / 2 未判定或脚本自身异常
// 紧急跳过:HUSKY_SKIP_BUTTON_HEIGHT_GUARD=1 git commit ...
import { lineNumberAt as lineOf } from './lib/script-utils.mjs'
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import {
  Undetermined,
  assertRepoRoot,
  catBatch,
  gitRaw,
  readWorktreeFile,
  selectFace,
  readFaceMap,
  listFacePathsFor,
} from './lib/face-reader.mjs'
import { makeRegistrar } from './lib/selftest-registrant.mjs'
import { mkScratch, rmScratch } from './lib/scratch-dir.mjs'
// G-322:带值旗标的**唯一取值出口**(值必须存在且不以 `-` 开头,否则判死,绝不折回默认)。
import { requireFlagValue } from './lib/flag-value.mjs'

// ───────────────────── 扫描根注入(2026-09-24 自检加固) ─────────────────────
// 此前 ROOT = process.cwd():自检若只"cd 到夹具"实际仍静默扫真仓(本仓实证事故形态:
// 14 例里 13 例根本没碰夹具),红绿都不作数。现优先级:
//   --root <dir>(空格形态)/ --root=<dir>(等号形态)> env BUTTON_HEIGHT_ROOT > 脚本自身推导仓库根。
// 等号形态必须认:早期只认空格形态时 `--root=<不存在的目录>` 被静默忽略 → 直扫真仓假绿。
const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))
const SELF = path.join(SCRIPT_DIR, 'check-button-height.mjs')
const SCRIPT_REPO_ROOT = path.resolve(SCRIPT_DIR, '..')

/**
 * 解析扫描根。--root / --root=<dir> > BUTTON_HEIGHT_ROOT > 脚本自身推导仓库根。
 * @param {string[]} argv
 * @param {NodeJS.ProcessEnv} env
 * @returns {{ root: string, explicitCli: boolean }}
 * @throws {Error} --root / --root= 给了开关但缺目录值
 */
function resolveRoot(argv, env) {
  const eq = argv.find((a) => typeof a === 'string' && a.startsWith('--root='))
  if (eq !== undefined) {
    const v = eq.slice('--root='.length)
    if (!v.trim()) throw new Error('--root= 缺少目录值(要么给路径,要么去掉这个参数)')
    return { root: path.resolve(SCRIPT_REPO_ROOT, v), explicitCli: true }
  }
  const i = requireFlagValue(argv, '--root', { noun: '目录参数' })
  if (i.error) throw new Error(i.error)
  if (i.present) {
    return { root: path.resolve(SCRIPT_REPO_ROOT, i.value), explicitCli: true }
  }
  if (env && env.BUTTON_HEIGHT_ROOT) {
    return { root: path.resolve(env.BUTTON_HEIGHT_ROOT), explicitCli: true }
  }
  return { root: SCRIPT_REPO_ROOT, explicitCli: false }
}

const ROOTS = [
  'apps/web/app',
  'apps/web/src',
  'apps/extension/src',
  'apps/extension/entrypoints',
  'apps/desktop/src',
  'packages/ui-react/src',
  'apps/miniapp-taro/src',
  'apps/mobile-rn/src',
  'packages/app/src',
  'packages/ui-native/src',
]
const EXCLUDE_FILE = 'packages/ui-react/src/components/button.tsx' // size 档位定义文件
// 兜底表必须与 button.tsx 的 size 表同名同数(2026-12-13 补 2xs):
// 解析失败时才用它,缺项会让合法档位在兜底路径上被误报「不在档位表」。
// 它只是"解析不到时的最后一道防线",不是第二真相源 —— 真源仍是 button.tsx。
const FALLBACK_SIZES = [
  '2xs',
  'xs',
  'sm',
  'default',
  'lg',
  'auto',
  'icon-xs',
  'icon-sm',
  'icon',
  'icon-lg',
  'icon-xl',
]

/**
 * 档位白名单:从 button.tsx 的 size 表动态解析(2026-09-21 起,此前为硬编码)。
 *
 * 背景:原为 `new Set(['xs','sm','default','lg','icon-xs','icon-sm','icon'])`。
 * 2026-09-21 按 AGENTS.md §4「需要新高度先在 size 表立档」新增 icon-xs 档位后,
 * 守门立即把合法用法误报成「不在档位表」—— 文档 / 实现 / 守门三处手抄同一份清单,
 * 必然漂移。改为单一事实源(button.tsx):立档后守门自动生效,无需再改三处。
 * 兜底:解析失败(文件缺失/结构变更)时回退静态表,保证守门不静默失效。
 * ⚠️ 兜底表与真表现值相同,"回退了"没有任何声响 —— 判动态解析是否真生效靠 --self-test
 *    的双向探针:夹具表独有档位 zz-mega 必须被认(回退会拦 → 红),夹具删除的 icon-xs
 *    必须被拦(回退会放 → 红)。两个方向都钉死。
 * @param {string} root
 * @returns {Set<string>}
 */
/** 纯解析:档位表源码 → Set(空解析回退静态兜底表;回退是否发生由 --self-test 双向探针钉住) */
function parseValidSizes(src) {
  const m = /size:\s*\{/.exec(src)
  if (!m) return new Set(FALLBACK_SIZES)
  const tail = src.slice(m.index + m[0].length)
  const end = tail.indexOf('defaultVariants')
  const body = (end > 0 ? tail.slice(0, end) : tail)
    .replace(/\/\/[^\n]*/g, '') // 去行注释(注释中的 `key:` 形态会污染键名解析)
    .replace(/\/\*[\s\S]*?\*\//g, '')
  // 键名允许数字开头:'2xs' / '3xl' 这类在 JS 对象里是合法字符串键(Tailwind 生态同形,
  // 本项目已有 icon-xs)。首字符若限定 [A-Za-z],立档了也解析不到 ⇒ 合法用法被误报"不在档位表"。
  const names = [...body.matchAll(/^\s*'?([A-Za-z0-9][A-Za-z0-9_-]*)'?\s*:/gm)].map((x) => x[1])
  return names.length > 0 ? new Set(names) : new Set(FALLBACK_SIZES)
}

/** 工作区面便捷读(镜像测试/自检旧签名);读不到回退兜底表,与旧语义一致 */
function loadValidSizes(root) {
  try {
    const src = readWorktreeFile(root, EXCLUDE_FILE)
    return src === null ? new Set(FALLBACK_SIZES) : parseValidSizes(src)
  } catch {
    return new Set(FALLBACK_SIZES)
  }
}
// h-7 / h-[36px] 等字面量属"该走档位"的一档。
// 2026-12-30 四档统一收尾:微标签 h-4/h-5/h-6 不再做全局豁免 —— 标准按钮一律走
// xs/sm/default/lg;确实需要内容自适应几何的控件必须显式写 size="auto"(由 auto 档声明几何归 className)。
// 这样既消灭了 h-6+sm/xs 这类隐性第五档,又保留图形/色块/贴边小按钮的既有紧凑形态。
const SIZE_TOKEN_RE = /^(h|w)-(?:[7-9]|[1-9][0-9]+|\[.+\])$/
const BAD_SIZE_RE = /^(h|w)-/ // h-*/w-* 类(SIZE_TOKEN_RE 已排除紧凑档)

/**
 * 把行注释与块注释内容替换为空格(保留长度与换行,行号不漂移),字符串字面量原样保留。
 * 根治:注释里留档/举例的 `<Button className="h-7">` 此前会被当真代码判红(误伤);
 * "不得判红注释"是判据的一部分,由 --self-test 正反成对钉住。
 * @param {string} src
 * @returns {string}
 */
function maskComments(src) {
  const out = src.split('')
  const n = src.length
  let i = 0
  while (i < n) {
    const c = src[i]
    const c2 = src[i + 1]
    if (c === '/' && c2 === '/') {
      while (i < n && src[i] !== '\n') {
        out[i] = ' '
        i++
      }
      continue
    }
    if (c === '/' && c2 === '*') {
      const end = src.indexOf('*/', i + 2)
      const stop = end < 0 ? n : end + 2
      for (; i < stop; i++) if (src[i] !== '\n') out[i] = ' '
      continue
    }
    if (c === '"' || c === "'" || c === '`') {
      const q = c
      i++
      while (i < n) {
        if (src[i] === '\\') {
          i += 2
          continue
        }
        if (src[i] === q) {
          i++
          break
        }
        i++
      }
      continue
    }
    i++
  }
  return out.join('')
}

// 提取从 <Button 开始的完整开标签(感知字符串/花括号,零误报)
function extractTag(src, start) {
  let i = start + 1
  while (i < src.length && /[A-Za-z0-9]/.test(src[i])) i++
  let depth = 0
  let quote = null
  while (i < src.length) {
    const c = src[i]
    if (quote) {
      if (c === '\\') {
        i += 2
        continue
      }
      if (c === quote) quote = null
      i++
      continue
    }
    if (c === '"' || c === "'" || c === '`') {
      quote = c
      i++
      continue
    }
    if (c === '{') depth++
    else if (c === '}') depth--
    else if (c === '>' && depth === 0) return src.slice(start, i + 1)
    i++
  }
  return null
}

function extractClasses(tag) {
  const out = []
  for (const s of tag.match(/\bclassName\s*=\s*"([^"]*)"/g) || [])
    out.push(...s.replace(/^.*?"/, '').replace(/"$/, '').split(/\s+/))
  for (const b of tag.match(/\bclassName\s*=\s*\{[\s\S]*?\}/g) || [])
    for (const s of b.match(/'([^']*)'/g) || []) out.push(...s.slice(1, -1).split(/\s+/))
  return out.filter(Boolean)
}
function extractSize(tag) {
  const m = tag.match(/\bsize\s*=\s*"([^"]*)"/) || tag.match(/\bsize\s*=\s*\{\s*'([^']*)'\s*\}/)
  return m ? m[1] : null
}

// ─────────────── 尺寸抵消冲突判据(2026-12-27 发送按钮 32×16 塌陷根治) ───────────────
// 立因:12-26「按钮统一收编」把原生 <button> 换成 <Button variant="bare"> 时,为抵消
// Button 默认档(h-9 px-4 py-2 gap-2)在 className 里塞了 `h-auto px-0 py-0 gap-0 justify-start`。
// 但图标方块的 h-8/justify-center 来自 ICON_BUTTON_ACTION_BASE_CLASS 常量,经 tailwind-merge
// 后 `h-auto` 把 h-8 吃掉(只余 w-8)→ 按钮塌成 32×16 扁条,`justify-start` 把箭头推偏。
// 既有 extractClasses 只认单引号字面量,模板串/双引号/常量引用全漏,故新增宽松取词函数;
// 不改 extractClasses 的既有语义(避免全仓存量判据瞬时漂移成恒红门)。
const FIXED_H_RE = /^h-(7|8|9|10|11|12|\[.+\])$/
const FIXED_W_RE = /^w-(7|8|9|10|11|12|\[.+\])$/
const ICON_BUTTON_SIZE_CONST_RE =
  /\b(ICON_BUTTON_(?:ACTION_BASE_CLASS|BASE_CLASS|SIZE|SIZES|SIZE_ALIAS)|iconButtonClasses)\b/

/** 取 <Button> 开标签里 className 的原始表达式片段(双引号 / 单引号 / {...} 配平 / 模板串) */
function extractClassNameChunks(tag) {
  const chunks = []
  let i = 0
  while (i < tag.length) {
    const idx = tag.indexOf('className', i)
    if (idx < 0) break
    // 词边界:避免命中 data-className 之类
    const prev = idx === 0 ? '' : tag[idx - 1]
    if (/[A-Za-z0-9_-]/.test(prev)) {
      i = idx + 9
      continue
    }
    let j = idx + 'className'.length
    while (j < tag.length && /\s/.test(tag[j])) j++
    if (tag[j] !== '=') {
      i = j
      continue
    }
    j++
    while (j < tag.length && /\s/.test(tag[j])) j++
    if (tag[j] === '"' || tag[j] === "'") {
      const q = tag[j]
      const end = tag.indexOf(q, j + 1)
      if (end < 0) break
      chunks.push(tag.slice(j + 1, end))
      i = end + 1
    } else if (tag[j] === '{') {
      let depth = 0
      let k = j
      let quote = null
      while (k < tag.length) {
        const c = tag[k]
        if (quote) {
          if (c === '\\') k++
          else if (c === quote) quote = null
        } else if (c === '"' || c === "'" || c === '`') quote = c
        else if (c === '{') depth++
        else if (c === '}') {
          depth--
          if (depth === 0) {
            k++
            break
          }
        }
        k++
      }
      chunks.push(tag.slice(j + 1, k - 1))
      i = k
    } else {
      i = j
    }
  }
  return chunks
}

/** className 表达式里的字面量类名(模板串插值 ${...} 先剥掉;单双引号串全收) */
function extractLooseClassTokens(tag) {
  const out = []
  for (const chunk of extractClassNameChunks(tag)) {
    const local = []
    for (const m of chunk.matchAll(/(['"`])((?:\\.|(?!\1)[\s\S])*?)\1/g)) {
      const body = m[2].replace(/\$\{[^}]*\}/g, ' ')
      local.push(...body.split(/\s+/))
    }
    // 裸 className="..." 的片段本身没有引号(外层引号已被 extractClassNameChunks 剥掉)
    if (local.length === 0) local.push(...chunk.replace(/\$\{[^}]*\}/g, ' ').split(/\s+/))
    out.push(...local)
  }
  return out.filter(Boolean)
}
/** 豁免文件:button.tsx 定义本体、测试目录/测试文件(与旧版逐字同口径) */
function isScannedFile(rel) {
  if (rel === EXCLUDE_FILE) return false
  if (/(^|\/)(tests?|e2e|__tests__)\//.test(rel) || /\.(test|spec)\./.test(rel)) return false
  return true
}
/**
 * 解析 style={styles.X} 引用的样式对象里是否写了固定高度覆盖(height/minHeight/maxHeight)。
 * 返回命中列表（如 `{ prop: 'height', val: '52rpx' }`）；跳过值为 auto 的声明（无论是否 auto 档都由内联规则单独判）。
 * 只看对象花括号内部，避免把同名类型的其它字段误当样式块。
 */
function findStyleObjectHeightOverrides(src, name) {
  const re = new RegExp(`(?:^|[^A-Za-z0-9_$])${name.replace(/[$]/g, '\\$&')}\\s*:\\s*\\{`, 'g')
  const hits = []
  let m
  while ((m = re.exec(src))) {
    const open = src.indexOf('{', m.index)
    if (open < 0) continue
    let depth = 0
    let quote = null
    let end = -1
    for (let i = open; i < src.length; i++) {
      const ch = src[i]
      if (quote) {
        if (ch === '\\') i++
        else if (ch === quote) quote = null
        continue
      }
      if (ch === '"' || ch === "'" || ch === '`') quote = ch
      else if (ch === '{') depth++
      else if (ch === '}') {
        depth--
        if (depth === 0) {
          end = i
          break
        }
      }
    }
    if (end < 0) continue
    const block = src.slice(open + 1, end)
    // 只取样式对象的顶层字段：嵌套对象（如 shadowOffset: { height: 2 }）里的 height 不是按钮高度。
    let top = ''
    let nested = 0
    let q = null
    for (let i = 0; i < block.length; i++) {
      const ch = block[i]
      if (q) {
        if (ch === '\\') {
          if (nested === 0) top += ch + (block[++i] ?? '')
          else i++
          continue
        }
        if (nested === 0) top += ch
        if (ch === q) q = null
        continue
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        q = ch
        if (nested === 0) top += ch
      } else if (ch === '{') {
        nested++
      } else if (ch === '}') {
        if (nested > 0) nested--
      } else if (nested === 0) {
        top += ch
      }
    }
    const hre = /(?:^|[\n,;])\s*(height|minHeight|maxHeight)\s*:\s*([^,\n}]+)/g
    let hm
    while ((hm = hre.exec(top))) {
      const val = hm[2].trim()
      if (/^['"]auto['"]$/.test(val)) continue
      hits.push({ prop: hm[1], val })
    }
  }
  return hits
}

/**
 * 单文件纯函数面:源码 → 违规清单。无 fs 依赖,供自检直接调用。
 * 注释处理刻意收窄:maskComments 只用于 <Button 开标签的"定位"面(消灭"注释里的示例代码被判红");
 * 标签体一律从**原始源码**提取,与旧版逐字节同语义 —— 全仓现绿,任何解析强化都可能把某处历史
 * 真违规瞬间变红(恒红门 = 全队 --no-verify 的教训)。由"标签体截断"产生的漏拦见 --self-test
 * 未覆盖面清单与交付报告,属另一票。
 */
function collectViolationsInSource(src, validSizes, rel = '<memory>') {
  const masked = maskComments(src)
  const violations = []
  const re = /<(Button|SharedButton|ShareButton|CloseButton|IconButton)(?=[\s/>])/g
  let m
  while ((m = re.exec(masked))) {
    const tag = extractTag(src, m.index)
    if (!tag) continue
    const tagName = m[1]
    const classes = extractClasses(tag)
    const size = extractSize(tag)
    const bad = classes.filter((c) => BAD_SIZE_RE.test(c) && SIZE_TOKEN_RE.test(c))
    // 微标签紧凑高度(h-4/h-5/h-6)只允许显式 size="auto" 的自适应按钮使用;
    // 其余按钮必须走四档(xs 28 / sm 32 / default 36 / lg 40),不再留全局豁免口子。
    if (size !== 'auto') {
      for (const c of classes) {
        if (/^(h|w)-[456]$/.test(c) && !bad.includes(c)) bad.push(c)
      }
    }
    const badSize =
      (tagName === 'Button' || tagName === 'SharedButton' || tagName === 'ShareButton') &&
      size !== null &&
      !validSizes.has(size)
        ? [`size="${size}" 不在档位表 ${[...validSizes].join('/')}`]
        : []
    // 尺寸抵消冲突族(宽松取词,覆盖模板串/双引号/常量引用;先剥标签内注释,防注释里的
    // h-auto/justify-start 示例被当代码判红)
    const cleanTag = maskComments(tag)
    const looseClasses = extractLooseClassTokens(cleanTag)
    const fixedH = [...new Set(looseClasses.filter((c) => FIXED_H_RE.test(c)))]
    const fixedW = [...new Set(looseClasses.filter((c) => FIXED_W_RE.test(c)))]
    const hasHAuto = looseClasses.includes('h-auto')
    const hasWAuto = looseClasses.includes('w-auto')
    const minHOverride = [
      ...new Set(looseClasses.filter((c) => /^min-h-(?:\[.+\]|[4-9]|[1-9][0-9]+)$/.test(c))),
    ]
    const iconSize = typeof size === 'string' && size.startsWith('icon-')
    const usesIconConst = ICON_BUTTON_SIZE_CONST_RE.test(extractClassNameChunks(cleanTag).join(' '))
    const conflict = []
    if (hasHAuto && fixedH.length)
      conflict.push(
        `h-auto 与 ${fixedH.join('/')} 并存(抵消类按书写顺序吃掉固定高度→塌成扁条;固定高度改走 size 档位)`,
      )
    if (hasWAuto && fixedW.length)
      conflict.push(
        `w-auto 与 ${fixedW.join('/')} 并存(抵消类按书写顺序吃掉固定宽度;固定宽度改走 size 档位)`,
      )
    if (hasHAuto)
      conflict.push(
        size === 'auto'
          ? 'size="auto" 与 className 的 h-auto 重复(自适应高度只走 size="auto",删除 h-auto 以免与 h-5/h-6 等抢高度)'
          : size !== null
            ? `size="${size}" 与 className 的 h-auto 冲突(h-auto 吃掉档位高度→塌成扁条)`
            : '未声明 size 却用 h-auto 覆盖默认高度档(内容自适应必须显式 size="auto")',
      )
    if (size !== 'auto' && minHOverride.length)
      conflict.push(
        `className 的 ${minHOverride.join('/')} 覆盖了按钮高度档(固定档位禁止 min-h 抬高压高;内容自适应必须显式 size="auto")`,
      )
    if (iconSize && looseClasses.includes('justify-start'))
      conflict.push(`size="${size}" 的图标钮被 className 的 justify-start 推偏(图标须居中)`)
    const inlineStyle = cleanTag.match(/\bstyle\s*=\s*\{\{([\s\S]*?)\}\}/)?.[1] ?? ''
    if (/(?:^|[,;\s])height\s*:\s*['"]auto['"]/.test(inlineStyle)) {
      conflict.push(
        '内联 style 的 height:"auto" 不得使用(内容自适应高度走 size="auto",不要用 height auto 覆盖)',
      )
    }
    if (size !== 'auto' && /(?:^|[,;\s])(?:height|minHeight|maxHeight)\s*:/.test(inlineStyle)) {
      conflict.push(
        '内联 style 固定高度与 size 档冲突(高度改走四档,内容自适应必须显式 size="auto";仅宽度/最小宽度布局占位不冲突)',
      )
    }
    if (size !== 'auto') {
      const styleRefs = [...new Set([...cleanTag.matchAll(/\bstyles\.([A-Za-z_$][\w$]*)/g)].map((x) => x[1]))]
      for (const styleName of styleRefs) {
        for (const { prop, val } of findStyleObjectHeightOverrides(src, styleName)) {
          conflict.push(
            `style={styles.${styleName}} 的 ${prop}:${val} 隐藏覆盖了按钮高度档(高度改走四档,整行铺满/内容自适应必须显式 size="auto")`,
          )
        }
      }
    }
    if (usesIconConst)
      conflict.push(
        'className 引用 ICON_BUTTON_* 尺寸常量(Button 尺寸必须走 size 档位;常量只给原生 <button>/<IconButton>)',
      )
    if (usesIconConst && looseClasses.includes('justify-start'))
      conflict.push('justify-start 会盖掉图标常量里的 justify-center(图标被推到左侧)')
    if (bad.length || badSize.length || conflict.length) {
      violations.push({
        file: rel,
        line: lineOf(masked, m.index),
        bad: [...bad, ...conflict, ...badSize],
      })
    }
  }
  return violations
}
function walkTsx(dir, out) {
  for (const e of readdirSync(dir)) {
    const p = path.join(dir, e)
    const s = statSync(p)
    if (s.isDirectory()) walkTsx(p, out)
    else if (/\.(tsx|jsx)$/.test(e)) out.push(p.replaceAll('\\', '/'))
  }
}
/** 工作区面扫描(人工逃生舱/自检夹具);仓库内容读取一律走 face-reader 的 readWorktreeFile */
function scanTree(root) {
  const validSizes = loadValidSizes(root)
  const files = []
  for (const r of ROOTS) {
    try {
      if (statSync(path.join(root, r)).isDirectory()) walkTsx(path.join(root, r), files)
    } catch {
      /* 该端目录不存在,跳过(与旧版 filter 同语义) */
    }
  }
  const violations = []
  for (const f of files) {
    const rel = path.relative(root, f).replaceAll('\\', '/')
    if (!isScannedFile(rel)) continue
    let src
    try {
      src = readWorktreeFile(root, rel)
    } catch {
      continue
    }
    if (src === null) continue
    violations.push(...collectViolationsInSource(src, validSizes, rel))
  }
  return { violations, fileCount: files.length, validSizes }
}

/** HEAD/索引面的清单:只列 ROOTS 下路径;取不到面由共享 Git 读取层抛 Undetermined */
const listFaceFiles = (root, face) => listFacePathsFor(root, face, { paths: ROOTS })

/** 按面批量取正文:HEAD 用 HEAD:<rel>,索引用 :<rel>(索引 blob 与工作区磁盘无关) */
const readFaceFiles = (root, face, rels) => readFaceMap(root, face, rels)

/** 档位表必须与判定面同面:HEAD/索引面取不到 ⇒ 未判定,绝不回退兜底表冒绿 */
function loadValidSizesFromFace(root, face) {
  const src = readFaceFiles(root, face, [EXCLUDE_FILE]).get(EXCLUDE_FILE)
  if (src === null || src === undefined) {
    if (face === 'worktree') return new Set(FALLBACK_SIZES)
    throw new Undetermined(`${face} 面取不到档位源 ${EXCLUDE_FILE}(不回落兜底表)`)
  }
  return parseValidSizes(src)
}

/** 三面取材单源:worktree 复用 scanTree,HEAD/索引面走 face-reader */
function scanFace(root, face) {
  if (face === 'worktree') return scanTree(root)
  assertRepoRoot(root, 'check-button-height')
  const validSizes = loadValidSizesFromFace(root, face)
  const allFiles = listFaceFiles(root, face).filter((rel) => /\.(tsx|jsx)$/.test(rel))
  const targets = allFiles.filter(isScannedFile)
  if (targets.length === 0) return { violations: [], fileCount: allFiles.length, validSizes }
  const contents = readFaceFiles(root, face, targets)
  const violations = []
  for (const rel of targets) {
    const src = contents.get(rel)
    if (src === null || src === undefined) {
      throw new Undetermined(`${face} 面取不到 ${rel} 的正文(不把没拿到记成没违规)`)
    }
    violations.push(...collectViolationsInSource(src, validSizes, rel))
  }
  return { violations, fileCount: allFiles.length, validSizes }
}

/** 空扫策略:索引面无 tsx 变更 = 本次没有可判内容(绿);HEAD/工作区面无候选 = ROOTS 漂移(判死) */
function emptyFaceVerdict(face) {
  return face === 'staged' ? 'pass' : 'fail'
}
// ── 改动区间审计(2026-12-31 立,李总"所有可能都要堵死") ──
// 供推送中继 pre-receive、旁路落地器、生产净面构建与统一区间 CLI 复用同一份判据:
// 对比 base..target 改动文件的违规多重集差值,只拦新增/扩大违规;存量与单纯挪行不误伤。
const BUTTON_RANGE_EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904'

function buttonRangeGit(root, args, env, { allowFail = false } = {}) {
  const res = spawnSync('git', args, {
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: root,
    env,
    encoding: 'utf8',
    maxBuffer: 128 * 1024 * 1024,
    windowsHide: true,
  })
  if (res.error) throw res.error
  if (res.status !== 0) {
    if (allowFail) return null
    throw new Error(
      `git ${args.slice(0, 4).join(' ')} 失败(status=${res.status}):${String(res.stderr ?? '')
        .trim()
        .slice(0, 400)}`,
    )
  }
  return res.stdout
}

/**
 * 区间审计:base..target 改动文件只拦新增/扩大的 Button 高度档违规。
 * @param {{root?: string, base?: string, target?: string, only?: string|string[]|null, env?: NodeJS.ProcessEnv}} opts
 */
export function checkButtonHeightRange({
  root = SCRIPT_REPO_ROOT,
  base,
  target,
  only = null,
  env = process.env,
} = {}) {
  const violations = []
  if (!base || !target) {
    return { ok: false, violations, scanned: 0, error: '缺少 base/target 修订' }
  }
  try {
    const onlyList = Array.isArray(only)
      ? only.map((p) => String(p).replace(/\\/g, '/')).filter(Boolean)
      : typeof only === 'string' && only.trim()
        ? only
            .split(/[;\n]/)
            .map((p) => p.trim().replace(/\\/g, '/'))
            .filter(Boolean)
        : null
    const onlySet = onlyList ? new Set(onlyList) : null
    let candidates
    if (onlyList) {
      candidates = [...new Set(onlyList)]
    } else {
      const raw = buttonRangeGit(
        root,
        ['diff', '--name-only', '--diff-filter=ACMR', '--no-renames', base, target, '--'],
        env,
      )
      candidates = String(raw ?? '')
        .split(/\r?\n/)
        .map((s) => s.trim().replace(/\\/g, '/'))
        .filter(Boolean)
    }
    const scoped = [...new Set(candidates)]
      .filter((f) => /\.(tsx|jsx)$/.test(f) && isScannedFile(f))
      .filter((f) => !onlySet || onlySet.has(f))
    if (scoped.length === 0) return { ok: true, violations, scanned: 0, error: null }

    let validSizes = new Set(FALLBACK_SIZES)
    const btnSrc = buttonRangeGit(root, ['show', `${target}:${EXCLUDE_FILE}`], env, {
      allowFail: true,
    })
    if (typeof btnSrc === 'string' && btnSrc.trim()) validSizes = parseValidSizes(btnSrc)

    for (const file of scoped) {
      const targetText = buttonRangeGit(root, ['show', `${target}:${file}`], env, {
        allowFail: true,
      })
      if (typeof targetText !== 'string') continue
      const baseText =
        base === BUTTON_RANGE_EMPTY_TREE
          ? ''
          : (buttonRangeGit(root, ['show', `${base}:${file}`], env, { allowFail: true }) ?? '')
      const baseViolations = baseText
        ? collectViolationsInSource(baseText, validSizes, file)
        : []
      const targetViolations = collectViolationsInSource(targetText, validSizes, file)
      const baseCounts = new Map()
      for (const v of baseViolations) {
        const key = `${v.file}::${[...v.bad].sort().join(',')}`
        baseCounts.set(key, (baseCounts.get(key) ?? 0) + 1)
      }
      const seen = new Map()
      for (const v of targetViolations) {
        const key = `${v.file}::${[...v.bad].sort().join(',')}`
        const idx = (seen.get(key) ?? 0) + 1
        seen.set(key, idx)
        if (idx > (baseCounts.get(key) ?? 0)) {
          violations.push({
            ...v,
            detail: `新增按钮高度/宽度违规:${v.bad.join('；')}`,
          })
        }
      }
    }
    return { ok: violations.length === 0, violations, scanned: scoped.length, error: null }
  } catch (e) {
    return {
      ok: false,
      violations,
      scanned: 0,
      error: e instanceof Error ? e.message : String(e),
    }
  }
}

function report(violations, fileCount, validSizes) {
  if (violations.length) {
    console.error(`❌ Button 高度/宽度覆盖守门:发现 ${violations.length} 处违规\n`)
    for (const v of violations) {
      console.error(`  ${v.file}:${v.line}  →  ${v.bad.join(', ')}`)
    }
    console.error(
      `\n修复:改用 size 档位(${[...validSizes].join('/')}),需要新高度先在 button.tsx size 表立档。`,
    )
    console.error(
      '规则详见 AGENTS.md §4「Button 高度档位守门」。紧急跳过:HUSKY_SKIP_BUTTON_HEIGHT_GUARD=1',
    )
    return 1
  }
  console.log(`✅ Button 高度/宽度守门通过(0 违规,扫描 ${fileCount} 个 tsx/jsx)`)
  return 0
}

async function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) return runSelfTest()
  const known = new Set()
  argv.forEach((a, i) => {
    if (a === '--staged' || a === '--worktree' || a === '--self-test') known.add(i)
    if (a === '--root' || a === '--rev' || a === '--target' || a === '--base' || a === '--only') {
      known.add(i)
      known.add(i + 1)
    }
    if (
      a.startsWith('--root=') ||
      a.startsWith('--rev=') ||
      a.startsWith('--target=') ||
      a.startsWith('--base=') ||
      a.startsWith('--only=')
    ) {
      known.add(i)
    }
  })
  const unknown = argv.filter((_, i) => !known.has(i))
  if (unknown.length) {
    console.error(
      `❌ 未知参数:${unknown.join(' ')}(用法:--staged | --worktree | --root <dir|--root=<dir>> | --rev <rev> --base <rev> [--only a;b] | --self-test)`,
    )
    return 2
  }
  const rangeFlag = (name) => {
    const eq = argv.find((a) => a === name || a.startsWith(`${name}=`))
    if (eq === undefined) return undefined
    if (eq.startsWith(`${name}=`)) return eq.slice(name.length + 1)
    return argv[argv.indexOf(eq) + 1]
  }
  let parsed
  try {
    parsed = resolveRoot(argv, process.env)
  } catch (e) {
    console.error(`❌ ${e.message}`)
    return 2
  }
  const { root, explicitCli } = parsed
  const rangeTarget = rangeFlag('--rev') ?? rangeFlag('--target')
  const rangeBase = rangeFlag('--base')
  if (rangeTarget !== undefined || rangeBase !== undefined) {
    if (!rangeTarget || !rangeBase) {
      console.error('❌ 区间模式必须同时提供 --rev/--target 与 --base')
      return 2
    }
    if (argv.includes('--staged') || argv.includes('--worktree')) {
      console.error('❌ 区间模式不得与 --staged/--worktree 并用')
      return 2
    }
    let rangeRootOk = false
    try {
      rangeRootOk = statSync(root).isDirectory()
    } catch {
      rangeRootOk = false
    }
    if (!rangeRootOk) {
      console.error(`❌ 扫描根不存在或不是目录:${root}`)
      return 2
    }
    const rangeResult = checkButtonHeightRange({
      root,
      base: rangeBase,
      target: rangeTarget,
      only: rangeFlag('--only') ?? null,
    })
    if (rangeResult.error) {
      console.error(`❌ 未判定(区间 ${rangeBase}..${rangeTarget}):${rangeResult.error}`)
      return 2
    }
    if (rangeResult.violations.length) {
      console.error(
        `❌ Button 高度/宽度区间守门:发现 ${rangeResult.violations.length} 处新增违规(${rangeBase}..${rangeTarget})\n`,
      )
      for (const v of rangeResult.violations) {
        console.error(`  ${v.file}:${v.line}  →  ${v.bad.join(', ')}`)
      }
      console.error('\n修复:改用 size 档位,需要新高度先在 button.tsx size 表立档。')
      return 1
    }
    console.log(
      `✅ Button 高度/宽度区间守门通过(0 新增违规,扫描 ${rangeResult.scanned} 个 tsx/jsx)`,
    )
    return 0
  }
  const staged = argv.includes('--staged')
  const worktree = argv.includes('--worktree')
  if (staged && explicitCli) {
    console.error(
      '❌ --staged 不得与 --root/BUTTON_HEIGHT_ROOT 并用(暂存集来自真仓、扫描根却是夹具 → 必假绿)',
    )
    return 2
  }
  // 显式夹具根只能判工作区面:夹具在真仓树内且通常不是独立仓库,HEAD/索引面会认到真仓 ⇒ 必错位
  const faceSel = selectFace({ staged, worktree, def: explicitCli ? 'worktree' : 'head' })
  if (faceSel.error) {
    console.error(`❌ ${faceSel.error}`)
    return 2
  }
  const face = faceSel.face
  let rootOk = false
  try {
    rootOk = statSync(root).isDirectory()
  } catch {
    rootOk = false
  }
  if (!rootOk) {
    console.error(`❌ 扫描根不存在或不是目录:${root}(--root 指错绝不静默放行)`)
    return 2
  }
  let scan
  try {
    scan = scanFace(root, face)
  } catch (e) {
    console.error(`❌ 未判定(${face} 面):${e?.message ?? e}`)
    return 2
  }
  const { violations, fileCount, validSizes } = scan
  if (fileCount === 0) {
    if (emptyFaceVerdict(face) === 'pass') {
      console.log(`✅ Button 高度/宽度守门:${face} 面无 tsx/jsx 变更(0 个候选,无违规)`)
      return 0
    }
    console.error(
      `❌ 在 ${root} 的 ${face} 面未扫到任何 tsx/jsx(ROOTS 漂移或面取不到),按未判定处理`,
    )
    return 2
  }
  return report(violations, fileCount, validSizes)
}

// ═════════════ self-test(独立夹具正反成对取证,绝不扫真仓) ═════════════
// 夹具落 <repo>/.ihui-agent/tmp/button-height/selftest-<pid>/(AGENTS.md §15 项目内路径)。
// 每一组"必红"都配同源/同形"必绿"对照;所有 CLI 判定经 --root 注入夹具,
// 若判据其实静默扫了真仓,fileCount 对不上夹具数量 → 立即红(反"只改 cwd"陷阱)。
function buildButtonTsx(withIconXs, withZzMega) {
  const lines = [
    `import { cva } from 'class-variance-authority'`,
    `export const buttonVariants = cva('base', {`,
    `  variants: {`,
    `    size: {`,
    `      xs: 'h-7 rounded-md px-3 text-xs',`,
    `      default: 'h-9 px-4 py-2',`,
    `      sm: 'h-8 rounded-md px-3 text-xs',`,
    `      lg: 'h-10 rounded-md px-8',`,
    `      auto: '',`,
    `      // 注释里的 key: fake 不得污染档位解析`,
  ]
  if (withIconXs) lines.push(`      'icon-xs': ICON_BUTTON_SIZES.xs.box,`)
  lines.push(
    `      'icon': ICON_BUTTON_SIZES.sm.box,`,
    `      'icon-lg': ICON_BUTTON_SIZES.lg.box,`,
    `      'icon-xl': ICON_BUTTON_SIZES.xl.box,`,
  )
  if (withZzMega) lines.push(`      'zz-mega': 'h-12 w-12',`)
  lines.push(`    },`, `  },`, `  defaultVariants: { variant: 'default', size: 'default' },`, `})`)
  return lines.join('\n') + '\n'
}
const FIX_VIOLATIONS_TSX = `import { Button, Input } from '@ihui/ui-react'
// 注释里的历史代码不得判红:// <Button className="h-7 w-7" /> 与 size="nope" 都在注释内
export function Demo({ isOpen, ...props }) {
  return (
    <>
      <Button className="h-7 w-7">A 覆盖高度宽度</Button>
      <Button size="xl2">B 不存在的档位</Button>
      <Button className={isOpen ? 'h-7 w-7' : 'px-2'}>C 三元 className</Button>
      <Button
        variant="outline"
        {...props}
        className="h-9"
      >D 多行属性</Button>
      <Button size="auto" className="h-5 w-5 px-1">E 自适应档紧凑控件</Button>
      <Button size="auto" className="h-6">F 自适应档紧凑控件</Button>
      {/* <Button className="h-7 w-7">G 块注释里的覆盖</Button> */}
      <Input className="h-9" />
      <div className="h-10 w-11" />
      <button className="h-8 w-8">原生按钮</button>
    </>
  )
}
`
const FIX_OK_TSX = `import { Button, Input } from '@ihui/ui-react'
export function Ok(props) {
  return (
    <>
      <Button size="icon-xs">合法档位</Button>
      <Button size="sm">合法档位</Button>
      <Button size="zz-mega">夹具表独有档位(回退兜底表没有它,被拦即证明动态解析失效)</Button>
      <Button size="auto" className="h-5">自适应档紧凑控件</Button>
      <Button {...props}>无 className</Button>
      <Input className="h-9" />
      <div className="h-10 w-11" />
      <button className="h-8 w-8">原生按钮</button>
    </>
  )
}
`
const FIX_TOOLBAR_TSX = `export const T = () => <Button className="h-7">ui-react 内非 button.tsx 文件,必红</Button>\n`
const FIX_TESTS_TSX = `export const E = () => <Button className="h-7">与 A 同内容,但 tests 目录必须豁免</Button>\n`

async function runSelfTest() {
  // 登记器走共用出口 scripts/lib/selftest-registrant.mjs(ticket-X:本地自造的
  // `const ck = (name, cond) => results.push({ name, ok: !!cond })` 收到 `() =>` 用例时
  // 求的是"函数对象是否为真值"(恒真)⇒ 自检一路报绿却一条都没判过;出口把求值点收进
  // report(),函数形态用例必被真判,取不到结论一律失败不记绿)。
  const { t: ck, report } = makeRegistrar()
  const FIX = path.join(
    SCRIPT_REPO_ROOT,
    '.ihui-agent',
    'tmp',
    'button-height',
    `selftest-${process.pid}`,
  )
  let GITFIX = null
  const MAIN = path.join(FIX, 'main')
  const MIN = path.join(FIX, 'min')
  const OKR = path.join(FIX, 'ok')
  const EMPTY = path.join(FIX, 'empty')
  const w = (abs, content) => {
    mkdirSync(path.dirname(abs), { recursive: true })
    writeFileSync(abs, content, 'utf8')
  }
  const runCli = (args, env) =>
    spawnSync(process.execPath, [SELF, ...args], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 120000,
      maxBuffer: 32 * 1024 * 1024,
      env: env ? { ...process.env, ...env } : process.env,
      // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  try {
    mkdirSync(MAIN, { recursive: true })
    w(path.join(MAIN, EXCLUDE_FILE), buildButtonTsx(true, true))
    w(path.join(MAIN, 'packages/ui-react/src/components/toolbar.tsx'), FIX_TOOLBAR_TSX)
    w(path.join(MAIN, 'apps/web/src/demo/violations.tsx'), FIX_VIOLATIONS_TSX)
    w(path.join(MAIN, 'apps/web/src/demo/ok.tsx'), FIX_OK_TSX)
    w(path.join(MAIN, 'apps/web/src/demo/tests/excluded.tsx'), FIX_TESTS_TSX)
    w(path.join(MIN, EXCLUDE_FILE), buildButtonTsx(false, false))
    w(
      path.join(MIN, 'apps/web/src/b.tsx'),
      `export const X = () => <Button size="icon-xs">最小表删了 icon-xs,必红</Button>\n`,
    )
    w(path.join(OKR, EXCLUDE_FILE), buildButtonTsx(true, true))
    w(path.join(OKR, 'apps/web/src/ok.tsx'), FIX_OK_TSX)
    mkdirSync(EMPTY, { recursive: true })

    // ── 1 必红:h-7 w-7 覆盖 ── 2 必绿:合法档位 icon-xs/sm ──
    const mainScan = scanTree(MAIN)
    ck(
      '夹具规模=fileCount 恰为 5(若其实扫了真仓,此数对不上 → 反静默扫真仓)',
      mainScan.fileCount === 5,
    )
    ck('违规总数恰为 5(violations.tsx 4 + toolbar.tsx 1)', mainScan.violations.length === 5)
    const vio = mainScan.violations
    const badFlat = vio.flatMap((v) => v.bad)
    ck(
      'A:<Button className="h-7 w-7"> 必红且点名 h-7 与 w-7',
      badFlat.includes('h-7') && badFlat.includes('w-7'),
    )
    ck(
      'B:size="xl2"(不存在档位)必红且报"不在档位表"',
      badFlat.some((b) => b.includes('size="xl2"') && b.includes('不在档位表')),
    )
    ck('C:三元 className 里的 h-7 必红', badFlat.filter((b) => b === 'h-7').length >= 2)
    ck('D:多行属性 + {...props} 展开后的 h-9 必红', badFlat.includes('h-9'))
    ck(
      'ok.tsx 全绿:icon-xs/sm/zz-mega 档位与白名单不产生任何违规',
      !vio.some((v) => v.file.endsWith('ok.tsx')),
    )

    // ── 3 白名单对照:h-5/h-6 放过而 h-7 仍拦(同断言内对照,防豁免通道被顺手放宽) ──
    ck(
      '自适应档对照:E/F 显式 auto 的 h-5 h-6 w-5 未被判红,而同文件 h-7/h-9 判红',
      !badFlat.includes('h-5') &&
        !badFlat.includes('h-6') &&
        !badFlat.includes('w-5') &&
        badFlat.includes('h-7') &&
        badFlat.includes('h-9'),
    )
    const tinyRed = collectViolationsInSource(
      '<Button className="h-6">非 auto 微标签</Button>',
      new Set(['xs', 'sm', 'default', 'lg', 'auto', 'icon-xs', 'icon', 'icon-lg', 'icon-xl']),
    )
    ck(
      '非 auto 的 h-6 微标签必红(不再有隐性第五档)',
      tinyRed.length === 1 && tinyRed[0].bad.includes('h-6'),
    )
    const wrapperRed = collectViolationsInSource(
      '<ShareButton size="sm" className="h-auto px-2">分享</ShareButton>',
      new Set(['xs', 'sm', 'default', 'lg', 'auto', 'icon-xs', 'icon', 'icon-lg', 'icon-xl']),
    )
    ck(
      '包装按钮 ShareButton 固定 sm 档 + h-auto 必红',
      wrapperRed.length === 1 && wrapperRed[0].bad.some((b) => b.includes('h-auto')),
    )
    const aliasRed = collectViolationsInSource(
      '<SharedButton size="sm" className="h-auto px-2">别名</SharedButton>',
      new Set(['xs', 'sm', 'default', 'lg', 'auto', 'icon-xs', 'icon', 'icon-lg', 'icon-xl']),
    )
    ck(
      '别名 SharedButton 固定 sm 档 + h-auto 必红',
      aliasRed.length === 1 && aliasRed[0].bad.some((b) => b.includes('h-auto')),
    )
    const aliasInlineRed = collectViolationsInSource(
      '<SharedButton style={{ height: 56 }}>别名</SharedButton>',
      new Set(['xs', 'sm', 'default', 'lg', 'auto', 'icon-xs', 'icon', 'icon-lg', 'icon-xl']),
    )
    ck(
      '别名 SharedButton 未声明 auto 且内联固定高度必红',
      aliasInlineRed.length === 1 && aliasInlineRed[0].bad.some((b) => b.includes('内联 style')),
    )
    const aliasAutoOk = collectViolationsInSource(
      '<SharedButton size="auto" style={{ height: 56 }} className="px-2">别名</SharedButton>',
      new Set(['xs', 'sm', 'default', 'lg', 'auto', 'icon-xs', 'icon', 'icon-lg', 'icon-xl']),
    )
    ck('别名 SharedButton 显式 auto + 内联自身几何放行', aliasAutoOk.length === 0)
    const inlineRed = collectViolationsInSource(
      '<Button size="icon-xs" style={{ width: 32, height: 28 }} />',
      new Set(['xs', 'sm', 'default', 'lg', 'auto', 'icon-xs', 'icon', 'icon-lg', 'icon-xl']),
    )
    ck(
      '非 auto 档按钮用内联 style 固定宽高必红',
      inlineRed.length === 1 && inlineRed[0].bad.some((b) => b.includes('内联 style')),
    )
    const inlineWidthOnlyOk = collectViolationsInSource(
      '<Button size="lg" style={{ minWidth: 64 }} />',
      new Set(['xs', 'sm', 'default', 'lg', 'auto', 'icon-xs', 'icon', 'icon-lg', 'icon-xl']),
    )
    ck(
      '非 auto 档仅内联宽度/最小宽度布局占位不判红(高度仍由档位决定)',
      inlineWidthOnlyOk.length === 0,
    )
    const inlineOk = collectViolationsInSource(
      '<Button size="auto" style={{ width: 32, height: 28 }} />',
      new Set(['xs', 'sm', 'default', 'lg', 'auto', 'icon-xs', 'icon', 'icon-lg', 'icon-xl']),
    )
    ck('显式 auto 档允许内联自定义几何', inlineOk.length === 0)
    const autoHAutoRed = collectViolationsInSource(
      '<Button size="auto" className="h-auto h-6">微按钮</Button>',
      new Set(['xs', 'sm', 'default', 'lg', 'auto', 'icon-xs', 'icon', 'icon-lg', 'icon-xl']),
    )
    ck(
      '显式 auto 档仍写 h-auto 必红(与 h-5/h-6 并列会抢高度)',
      autoHAutoRed.length === 1 && autoHAutoRed[0].bad.some((b) => b.includes('h-auto')),
    )
    const minHRed = collectViolationsInSource(
      '<Button size="sm" className="min-h-9 px-2">按钮</Button>',
      new Set(['xs', 'sm', 'default', 'lg', 'auto', 'icon-xs', 'icon', 'icon-lg', 'icon-xl']),
    )
    ck(
      '固定档按钮用 className 的 min-h-* 抬高压高必红',
      minHRed.length === 1 && minHRed[0].bad.some((b) => b.includes('min-h')),
    )
    const minHAutoOk = collectViolationsInSource(
      '<Button size="auto" className="min-h-9 px-2">按钮</Button>',
      new Set(['xs', 'sm', 'default', 'lg', 'auto', 'icon-xs', 'icon', 'icon-lg', 'icon-xl']),
    )
    ck('显式 auto 档允许 className 的 min-h-* 自定义几何', minHAutoOk.length === 0)
    const inlineHeightAutoRed = collectViolationsInSource(
      '<Button size="auto" style={{ height: \'auto\', padding: 0 }} />',
      new Set(['xs', 'sm', 'default', 'lg', 'auto', 'icon-xs', 'icon', 'icon-lg', 'icon-xl']),
    )
    ck(
      '内联 style height:auto 即使显式 auto 档也必红(自适应高度只走 size 档)',
      inlineHeightAutoRed.length === 1 &&
        inlineHeightAutoRed[0].bad.some((b) => b.includes('height:"auto"')),
    )
    const bareHAutoRed = collectViolationsInSource(
      '<Button variant="bare" className="h-auto px-2 py-1">按钮</Button>',
      new Set(['xs', 'sm', 'default', 'lg', 'auto', 'icon-xs', 'icon', 'icon-lg', 'icon-xl']),
    )
    ck(
      '未声明 size 的 bare 按钮用 h-auto 覆盖默认高度必红',
      bareHAutoRed.length === 1 && bareHAutoRed[0].bad.some((b) => b.includes('h-auto')),
    )
    const styleObjectHeightRed = collectViolationsInSource(
      `const styles = { tab: { height: '52rpx', borderRadius: 8 } };\nexport const T = () => <Button variant="bare" style={styles.tab}>x</Button>\n`,
      new Set(['xs', 'sm', 'default', 'lg', 'auto', 'icon-xs', 'icon', 'icon-lg', 'icon-xl']),
    )
    ck(
      'style={styles.X} 样式对象里的固定 height 即使不在 className 也必红',
      styleObjectHeightRed.length === 1 &&
        styleObjectHeightRed[0].bad.some((b) => b.includes('styles.tab') && b.includes('52rpx')),
    )
    const styleObjectAutoOk = collectViolationsInSource(
      `const styles = { fill: { height: '100%' } };\nexport const T = () => <Button size="auto" style={styles.fill}>x</Button>\n`,
      new Set(['xs', 'sm', 'default', 'lg', 'auto', 'icon-xs', 'icon', 'icon-lg', 'icon-xl']),
    )
    ck('显式 size="auto" 允许样式对象的整行铺满 height', styleObjectAutoOk.length === 0)
    const styleObjectShadowOk = collectViolationsInSource(
      `const styles = { card: { shadowOffset: { height: 2 }, shadowRadius: 4 } };\nexport const T = () => <Button style={styles.card}>x</Button>\n`,
      new Set(['xs', 'sm', 'default', 'lg', 'auto', 'icon-xs', 'icon', 'icon-lg', 'icon-xl']),
    )
    ck('样式对象嵌套字段 shadowOffset.height 不误判为按钮高度', styleObjectShadowOk.length === 0)
    const styleObjectMinHeightRed = collectViolationsInSource(
      `const styles = { row: { minHeight: 32, flexDirection: 'row' } };\nexport const T = () => <Button size="xs" style={styles.row}>x</Button>\n`,
      new Set(['xs', 'sm', 'default', 'lg', 'auto', 'icon-xs', 'icon', 'icon-lg', 'icon-xl']),
    )
    ck(
      'style={styles.X} 样式对象里的固定 minHeight 即使不在 className 也必红',
      styleObjectMinHeightRed.length === 1 &&
        styleObjectMinHeightRed[0].bad.some((b) => b.includes('styles.row') && b.includes('minHeight:32')),
    )
    const styleObjectMaxHeightRed = collectViolationsInSource(
      `const styles = { cap: { maxHeight: 28 } };\nexport const T = () => <Button style={styles.cap}>x</Button>\n`,
      new Set(['xs', 'sm', 'default', 'lg', 'auto', 'icon-xs', 'icon', 'icon-lg', 'icon-xl']),
    )
    ck(
      'style={styles.X} 样式对象里的固定 maxHeight 必红',
      styleObjectMaxHeightRed.length === 1 &&
        styleObjectMaxHeightRed[0].bad.some((b) => b.includes('maxHeight:28')),
    )
    const styleObjectMinHeightAutoOk = collectViolationsInSource(
      `const styles = { row: { minHeight: 32 } };\nexport const T = () => <Button size="auto" style={styles.row}>x</Button>\n`,
      new Set(['xs', 'sm', 'default', 'lg', 'auto', 'icon-xs', 'icon', 'icon-lg', 'icon-xl']),
    )
    ck('显式 size="auto" 允许样式对象的 minHeight 自适应几何', styleObjectMinHeightAutoOk.length === 0)

    // ── 5 非 Button 元素必绿(拦了即误伤) ──
    ck(
      '非 Button:<Input h-9>/<div h-10>/<button h-8> 不判红',
      collectViolationsInSource(
        `export const N = () => (<><Input className="h-9" /><div className="h-10 w-11" /><button className="h-8 w-8" /></>)`,
        new Set(['default']),
      ).length === 0,
    )

    // ── 7 JSX 边界:注释不得判红 ──
    ck(
      '注释:单行// 与 块/* */ 及 JSX {/* */} 内的 h-7 Button 全不判红',
      collectViolationsInSource(
        `// <Button className="h-7 w-7" /> x\n/* <Button className="h-8">y */\nexport const Q = () => <p>{"z"}</p>\n`,
        new Set(),
      ).length === 0,
    )
    ck(
      '多行开标签本身可被提取(extractTag 感知花括号配平)',
      extractTag(`a <Button\n x={ {a:1} }\n className="h-9">`, 2).endsWith('className="h-9">'),
    )
    // 钉死旧语义:标签体内注释含 > 会在注释处截断提取,其后的真 className 不被读。
    // 这是 SidebarHeader.tsx:280 历史绿到今天的根因,属"已知漏拦面"(见报告);
    // 本条把"零行为变更"变成可回归的事实 —— 若将来收紧标签体,本条必红,倒逼显式改判据。
    ck(
      '标签体保留原始截断语义(注释内含 > 时其后 className 不被读 = 已知漏拦,防无声变红/变绿)',
      collectViolationsInSource(
        `export const L = () => <Button\n // 示例 [&>svg]:!h-5 注释含尖括号\n className="h-7">x</Button>\n`,
        new Set(),
      ).length === 0,
    )

    // ── 8 尺寸抵消冲突族(2026-12-27 发送按钮塌成 32×16 扁条根治,正反成对) ──
    const FIX_SQUASH = `export const S = () => <Button variant="bare" className={cn(ICON_BUTTON_ACTION_BASE_CLASS, 'h-auto px-0 py-0 gap-0 justify-start')} />`
    const squashVio = collectViolationsInSource(FIX_SQUASH, new Set(['icon-sm']))
    ck(
      '抵消冲突:ICON_BUTTON_ACTION_BASE_CLASS + h-auto/justify-start 收编形态必红(常量与推偏均点名)',
      squashVio.length === 1 &&
        squashVio[0].bad.some((b) => b.includes('ICON_BUTTON_*')) &&
        squashVio[0].bad.some((b) => b.includes('justify-start')),
    )
    ck(
      '抵消冲突:h-auto 与 h-7 并存(模板串形态)必红',
      collectViolationsInSource(
        '<Button variant="bare" className={`h-auto inline-flex h-7 px-2`} />',
        new Set(['icon-sm']),
      ).some((v) => v.bad.some((b) => b.includes('h-auto') && b.includes('h-7'))),
    )
    ck(
      '抵消冲突:size="icon-sm" + className 的 h-auto 必红',
      collectViolationsInSource(
        `<Button variant="bare" size="icon-sm" className="h-auto px-0 py-0" />`,
        new Set(['icon-sm']),
      ).some((v) => v.bad.some((b) => b.includes('h-auto') && b.includes('扁条'))),
    )
    ck(
      '抵消冲突:size="icon-sm" + className 的 justify-start 必红',
      collectViolationsInSource(
        `<Button variant="bare" size="icon-sm" className="justify-start" />`,
        new Set(['icon-sm']),
      ).some((v) => v.bad.some((b) => b.includes('justify-start'))),
    )
    ck(
      '抵消冲突对照:size="icon-sm" + 纯颜色 className(32×32 修复终态)必绿',
      collectViolationsInSource(
        `<Button variant="bare" size="icon-sm" className="bg-cta text-cta-foreground hover:bg-cta/90" />`,
        new Set(['icon-sm']),
      ).length === 0,
    )
    ck(
      '抵消冲突:标签内注释里的 h-auto 示例不判红(先剥注释只判代码面)',
      collectViolationsInSource(
        `<Button variant="bare" size="icon-sm"\n // 禁写 h-auto / justify-start\n className="bg-cta" />`,
        new Set(['icon-sm']),
      ).length === 0,
    )
    ck(
      '抵消冲突对照:显式 auto 档文本按钮(无固定尺寸/无图标档/无常量)仍放行',
      collectViolationsInSource(
        `<Button variant="bare" size="auto" className="px-0 py-0 gap-0 justify-start text-primary" />`,
        new Set(['icon-sm', 'auto']),
      ).length === 0,
    )

    // ── 6 动态档位解析:双向探针(防"动态解析其实没生效、回落到硬编码兜底表") ──
    ck(
      '探针①:夹具独有档位 zz-mega 被 loadValidSizes 认出(兜底表无此档,回退即红)',
      mainScan.validSizes.has('zz-mega'),
    )
    ck(
      '探针①b:夹具档位集 ≠ 兜底集(相等即解析根本没读夹具文件)',
      mainScan.validSizes.size !== new Set(FALLBACK_SIZES).size,
    )
    const minScan = scanTree(MIN)
    ck(
      '探针②:夹具表删掉 icon-xs 后 size="icon-xs" 立即变红(判据跟着表走)',
      minScan.violations.length === 1 && minScan.violations[0].bad[0].includes('icon-xs'),
    )
    ck(
      '真仓 sanity:loadValidSizes(真仓根) ⊇ 核心档位 xs/sm/default/lg/icon-xs',
      (() => {
        const s = loadValidSizes(SCRIPT_REPO_ROOT)
        return ['xs', 'sm', 'default', 'lg', 'icon-xs'].every((k) => s.has(k))
      })(),
    )

    // ── tests 目录豁免(同内容必绿) ──
    ck(
      'tests 目录豁免:excluded.tsx 与违规文件同内容但不判红',
      !vio.some((v) => v.file.includes('tests/')),
    )

    // ── CLI 装车证明:退出码全部经 --root 注入夹具,不触真仓 ──
    const rBad = runCli(['--root', MAIN])
    ck(
      'CLI --root 有违规夹具 → exit 1 且 stderr 点名 h-7',
      rBad.status === 1 && rBad.stderr.includes('h-7'),
    )
    const rOk = runCli(['--root', OKR])
    ck('CLI --root 全绿夹具 → exit 0', rOk.status === 0 && rOk.stdout.includes('守门通过'))
    const MISSING = path.join(FIX, 'nope-not-exist')
    const rMiss = runCli(['--root', MISSING])
    ck(
      'CLI --root 指不存在目录 → exit 2(绝不静默 exit 0)',
      rMiss.status === 2 && rMiss.stderr.includes('根不存在'),
    )
    const rEqMiss = runCli([`--root=${MISSING}`])
    ck(
      'CLI --root=<不存在目录> 等号形态同样 exit 2(防等号形态被静默忽略→直扫真仓假绿)',
      rEqMiss.status === 2 && rEqMiss.stderr.includes('根不存在'),
    )
    const rEqOk = runCli([`--root=${OKR}`])
    ck('CLI --root=<dir> 等号形态正常注入生效 → exit 0', rEqOk.status === 0)
    const rEnv = runCli([], { BUTTON_HEIGHT_ROOT: MAIN })
    ck(
      'CLI 环境变量 BUTTON_HEIGHT_ROOT 注入有违规夹具 → exit 1(env 通道装车证明)',
      rEnv.status === 1,
    )
    const rConflict = runCli(['--staged', '--root', MAIN])
    ck('CLI --staged 与 --root 并用 → exit 2(互斥,防暂存集/扫描根错配假绿)', rConflict.status === 2)
    const rEmpty = runCli(['--root', EMPTY])
    ck('CLI --root 指向存在但无 tsx 的目录 → exit 2(反"扫描 0 个也通过"假绿)', rEmpty.status === 2)
    const rBogus = runCli(['--bogus'])
    ck('CLI 未知参数 → exit 2', rBogus.status === 2)
    const rNoVal = runCli(['--root='])
    ck('CLI --root= 空值 → exit 2(明确报错不静默)', rNoVal.status === 2)

    // ── 判定面纪律(AGENTS §0.4):默认 HEAD / --staged 索引 / --worktree 仅人工 ──
    const rWt = runCli(['--worktree', '--root', MAIN])
    ck('CLI --worktree + --root 夹具 → exit 1(工作区面装车)', rWt.status === 1)
    const rBothFaces = runCli(['--staged', '--worktree'])
    ck('CLI --staged 与 --worktree 同给 → exit 2(两面互斥)', rBothFaces.status === 2)
    const rEnvStaged = runCli(['--staged'], { BUTTON_HEIGHT_ROOT: MAIN })
    ck(
      'CLI BUTTON_HEIGHT_ROOT 与 --staged 同给 → exit 2(env 也是显式夹具根)',
      rEnvStaged.status === 2,
    )
    let headOnNonRepo = null
    try {
      scanFace(EMPTY, 'head')
    } catch (e) {
      headOnNonRepo = e
    }
    ck('默认 HEAD 面在非仓库根 → 未判定(绝不回落工作区面)', headOnNonRepo instanceof Undetermined)
    ck(
      '空扫策略:索引面无 tsx 变更判绿,HEAD/工作区面无候选判死',
      emptyFaceVerdict('staged') === 'pass' &&
        emptyFaceVerdict('head') === 'fail' &&
        emptyFaceVerdict('worktree') === 'fail',
    )

    // ── 三面分叉真 git 正控(项目外 mkScratch,§15b;同一仓三个面必须给出三种结论) ──
    GITFIX = mkScratch('button-height-git-')
    // 2026-10-26：夹具里的裸 git 也走 face-reader.gitRaw(绝对 git + safe.directory + quotepath
    //   + stdio 两态都在层内)。失败时抛 Undetermined(仍是 Error 子类),自检断言只看 stdout。
    const git = (...args) => gitRaw(args, GITFIX)
    git('init', '-q')
    git('config', 'user.email', 'selftest@example.invalid')
    git('config', 'user.name', 'selftest')
    w(path.join(GITFIX, EXCLUDE_FILE), buildButtonTsx(true, true))
    w(path.join(GITFIX, 'apps/web/src/x.tsx'), FIX_VIOLATIONS_TSX)
    git('add', '-A')
    git('commit', '-qm', 'head-red')
    ck(
      'git 正控①:HEAD 面读到 h-7(默认面不读工作区)',
      scanFace(GITFIX, 'head').violations.some((v) => v.bad.includes('h-7')),
    )
    w(path.join(GITFIX, 'apps/web/src/x.tsx'), FIX_OK_TSX)
    git('add', 'apps/web/src/x.tsx')
    ck(
      'git 正控②:索引面已修 ⇒ 0 违规,同刻 HEAD 面仍红(两面分叉)',
      scanFace(GITFIX, 'staged').violations.length === 0 &&
        scanFace(GITFIX, 'head').violations.length > 0,
    )
    w(path.join(GITFIX, 'apps/web/src/x.tsx'), FIX_VIOLATIONS_TSX)
    ck(
      'git 正控③:工作区改回红但未 add ⇒ 索引面仍 0、工作区面见红',
      scanFace(GITFIX, 'staged').violations.length === 0 &&
        scanFace(GITFIX, 'worktree').violations.some((v) => v.bad.includes('h-7')),
    )
    ck('git 正控④:HEAD 面不受索引/工作区影响(仍红)', scanFace(GITFIX, 'head').violations.length > 0)
    git('reset', '-q', '--', 'apps/web/src/x.tsx')
    w(path.join(GITFIX, 'apps/web/src/y.ts'), 'export const y = 1\n')
    git('add', 'apps/web/src/y.ts')
    const stagedEmpty = scanFace(GITFIX, 'staged')
    ck(
      'git 正控⑤:索引只改非 tsx ⇒ 候选 0 且策略判绿(不是"没量到")',
      stagedEmpty.fileCount === 0 && emptyFaceVerdict('staged') === 'pass',
    )
  } finally {
    try {
      rmSync(FIX, { recursive: true, force: true })
    } catch {
      /* 临时夹具清理失败不影响自检结论 */
    }
    if (GITFIX) {
      try {
        rmScratch(GITFIX)
      } catch {
        /* 项目外临时仓清理失败不影响自检结论 */
      }
    }
  }
  const { fail, cases } = report()
  for (const c of cases) if (!c.pass) console.error(`  ❌ ${c.name}`)
  console.log(
    fail
      ? `❌ check-button-height self-test FAILED ${fail}/${cases.length}`
      : `✅ check-button-height self-test 全部通过(${cases.length} 例,正反成对,夹具经 --root 注入未触真仓)`,
  )
  return fail ? 1 : 0
}

// §22d isDirectRun 守卫:直接 node 执行才跑 main();被测试 import 只取 __test__ 导出,零副作用。
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main()
    .then((code) => {
      if (code !== 0) process.exit(code)
    })
    .catch((e) => {
      console.error(`❌ ${e?.message ?? e}\n${e?.stack ?? ''}`)
      process.exit(2)
    })
}

// §22c:核心纯函数经 __test__ 暴露给镜像测试(scripts/tests/check-button-height.test.mjs),
// 测试禁止复制源实现当镜像常量。
export const __test__ = {
  resolveRoot,
  parseValidSizes,
  loadValidSizes,
  maskComments,
  extractTag,
  extractClasses,
  extractSize,
  extractClassNameChunks,
  extractLooseClassTokens,
  isScannedFile,
  collectViolationsInSource,
  scanTree,
  scanFace,
  emptyFaceVerdict,
  FALLBACK_SIZES,
  SIZE_TOKEN_RE,
  BAD_SIZE_RE,
  SELF,
  SCRIPT_REPO_ROOT,
}
