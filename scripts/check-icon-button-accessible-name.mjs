#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 门 344:图标按钮必须有无障碍名。
 *
 * 背景(2026-12-13 实测):全仓 3838 处 `<Button>`,其中 size 以 icon 开头的 262 处里,
 * 89 处曾对屏幕阅读器"无名"(只念"按钮",不念用途),已逐处补中文 aria-label 归零。
 * 视障用户靠读屏操作,图标按钮没有名字等于按钮不存在 —— 这是硬缺陷,不是观感问题。
 *
 * 判据(AST,不用正则):
 *   `<Button size="icon…">` 必须满足其一:
 *     ① 有 aria-label / aria-labelledby / title 任一属性;
 *     ② 祖先链上有 Tooltip / TooltipTrigger(Radix trigger 自动挂 aria-describedby)。
 *   其余一律违规。
 *
 * 为什么必须 AST:正则取开标签会被 `onClick={() => …}` 里的 `>` 截断 —— 本项目
 * 2026-12-13 已因此把 40 处"本已有 aria-label"误判成缺名,并误插了重复属性。
 *
 * 存量纪律:按文件对 HEAD 自身计数做差值棘轮,只拦"本次新增";存量只报数。
 *   当前基线全仓为 0(已清),任何新增即红。
 *
 * 用法:
 *   node scripts/check-icon-button-accessible-name.mjs            (判定面=HEAD blob)
 *   node scripts/check-icon-button-accessible-name.mjs --staged   (判定面=索引 blob)
 *   node scripts/check-icon-button-accessible-name.mjs --worktree (判定面=工作区,仅人工)
 *   node scripts/check-icon-button-accessible-name.mjs --list     (逐条明细)
 *   node scripts/check-icon-button-accessible-name.mjs --json
 *   node scripts/check-icon-button-accessible-name.mjs --self-test
 * 退出码:0 通过 / 1 有新增违规 / 2 未判定或脚本异常
 * 紧急跳过:HUSKY_SKIP_ICON_BUTTON_NAME=1(须在提交信息写定向说明)
 */
import { readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

import {
  Undetermined,
  assertRepoRoot,
  readWorktreeFile,
  selectFace,
  readFaceMap,
} from './lib/face-reader.mjs'
import { makeFacePathListerWithOpts } from './lib/scan-utils.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '..')

const ROOTS = ['apps/web', 'packages/ui-react/src', 'packages/app/src']
const NAME_ATTRS = new Set(['aria-label', 'aria-labelledby', 'title'])
// RN 共享屏走 accessibilityLabel；Web 的 aria-* / title 不会自动替代 RN 无障碍名。
const RN_NAME_ATTRS = new Set(['accessibilityLabel'])
const isRnSharedPath = (rel) => rel.replace(/\\/g, '/').startsWith('packages/app/src/')
const TIP_TAGS = new Set(['Tooltip', 'TooltipTrigger'])
const EXCLUDE_RE = [/(^|\/)__tests__\//, /\.test\.tsx?$/, /\.d\.ts$/]

const require = createRequire(REPO + '/package.json')
let cachedTs = null
function tsLib() {
  if (!cachedTs) cachedTs = require('typescript')
  return cachedTs
}

const isScanned = (rel) => /\.tsx$/.test(rel) && !EXCLUDE_RE.some((re) => re.test(rel))

/** 单文件判据(纯函数,夹具可喂)。返回违规 [{line,size}]。 */
function violationsInSource(rel, src) {
  const ts = tsLib()
  const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const out = []
  const attrName = (a) =>
    a.name && ts.isIdentifier(a.name) ? a.name.text : a.name ? a.name.getText(sf) : ''
  const visit = (node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      if (node.tagName.getText(sf) === 'Button') {
        const attrs = node.attributes.properties
        const sizeAttr = attrs.find((a) => attrName(a) === 'size')
        const size =
          sizeAttr && sizeAttr.initializer
            ? sizeAttr.initializer.getText(sf).replace(/^["']|["']$/g, '')
            : ''
        if (size.startsWith('icon')) {
          const nameAttrs = isRnSharedPath(rel)
            ? new Set([...NAME_ATTRS, ...RN_NAME_ATTRS])
            : NAME_ATTRS
          const hasName = attrs.some((a) => nameAttrs.has(attrName(a)))
          let inTip = false
          let cur = node.parent
          for (let i = 0; cur && i < 24; i++) {
            let tag = null
            if (ts.isJsxElement(cur)) tag = cur.openingElement.tagName.getText(sf)
            else if (ts.isJsxSelfClosingElement(cur)) tag = cur.tagName.getText(sf)
            if (tag && TIP_TAGS.has(tag)) {
              inTip = true
              break
            }
            cur = cur.parent
          }
          if (!hasName && !inTip) {
            const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
            out.push({ line, size })
          }
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return out
}

function walkTsx(dir, out) {
  let es
  try {
    es = readdirSync(dir)
  } catch {
    return
  }
  for (const e of es) {
    const f = path.join(dir, e)
    let st
    try {
      st = statSync(f)
    } catch {
      continue
    }
    if (st.isDirectory()) {
      if (e !== '__tests__' && e !== 'node_modules' && !e.startsWith('.')) walkTsx(f, out)
    } else if (e.endsWith('.tsx')) out.push(f)
  }
}

const listFaceFiles = makeFacePathListerWithOpts({ paths: ROOTS })

const readFaceFiles = readFaceMap

/** 按面收集:文件 → 违规条数(导出供对拍:归属错位是 2026-12-13 实测过的坑) */
function collect(root, face) {
  const counts = new Map()
  const details = []
  let fileCount = 0
  if (face === 'worktree') {
    const files = []
    for (const r of ROOTS) {
      try {
        if (statSync(path.join(root, r)).isDirectory()) walkTsx(path.join(root, r), files)
      } catch {
        /* 端目录不存在 */
      }
    }
    fileCount = files.length
    for (const f of files) {
      const rel = path.relative(root, f).replaceAll('\\', '/')
      if (!isScanned(rel)) continue
      const src = readWorktreeFile(root, rel)
      if (src === null) continue
      const vs = violationsInSource(rel, src)
      if (vs.length) {
        counts.set(rel, vs.length)
        details.push(...vs.map((v) => ({ file: rel, ...v })))
      }
    }
  } else {
    assertRepoRoot(root, 'check-icon-button-accessible-name')
    const all = listFaceFiles(root, face).filter(isScanned)
    fileCount = all.length
    if (all.length) {
      const contents = readFaceFiles(root, face, all)
      for (const rel of all) {
        const src = contents.get(rel)
        if (src === null || src === undefined)
          throw new Undetermined(`${face} 面取不到 ${rel} 正文(不把没拿到记成没违规)`)
        const vs = violationsInSource(rel, src)
        if (vs.length) {
          counts.set(rel, vs.length)
          details.push(...vs.map((v) => ({ file: rel, ...v })))
        }
      }
    }
  }
  return { counts, details, fileCount }
}

/** 差值棘轮:counts > anchors 即红;anchors 缺省 = 0 */
function applyRatchet(counts, anchors) {
  const out = []
  for (const [f, n] of counts) {
    const base = anchors[f] || 0
    if (n > base) out.push({ file: f, current: n, anchor: base })
  }
  return out
}

function selfTest() {
  const t = (name, cond) => {
    console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`)
    if (!cond) process.exitCode = 1
  }
  const V = (src) => violationsInSource('fixture.tsx', src)
  t('① 反例:size=icon 无名字 → 1 违规', V('<Button size="icon"><X /></Button>').length === 1)
  t('② 正例:aria-label → 0', V('<Button size="icon" aria-label="关闭"><X /></Button>').length === 0)
  t('③ 正例:title → 0', V('<Button size="icon" title="关闭"><X /></Button>').length === 0)
  t(
    '④ 正例:aria-labelledby → 0',
    V('<Button size="icon" aria-labelledby="t1"><X /></Button>').length === 0,
  )
  t(
    '⑤ 正例:Tooltip 包裹 → 0',
    V('<Tooltip content="关闭"><Button size="icon"><X /></Button></Tooltip>').length === 0,
  )
  t(
    '⑥ 反例:Tooltip 包裹但那是兄弟节点 → 仍 1',
    V('<Tooltip content="a"><span>x</span></Tooltip><Button size="icon"><X /></Button>').length ===
      2 - 1,
  )
  t('⑦ 非 icon size → 不判', V('<Button size="sm"><X /></Button>').length === 0)
  t('⑧ 无 size(默认档) → 不判', V('<Button><X /></Button>').length === 0)
  t(
    '⑨ 箭头函数里 > 不截断开标签(正则必错、AST 必对)',
    V('<Button size="icon" onClick={() => setOpen(false)}><X /></Button>').length === 1,
  )
  t(
    '⑩ 箭头函数里已有 aria-label → 0',
    V('<Button size="icon" onClick={() => setOpen(false)} aria-label="关闭"><X /></Button>')
      .length === 0,
  )
  t('⑪ size=icon-xs 同样受判', V('<Button size="icon-xs"><Trash2 /></Button>').length === 1)
  t(
    '⑫ 模板字符串里的 } 不影响配对',
    V('<Button size="icon" onClick={() => { void fn({ t: `a${b}c` }) }}><X /></Button>').length ===
      1,
  )
  t(
    '⑬ 棘轮:存量 2 / 锚点 2 → 不红',
    applyRatchet(new Map([['a.tsx', 2]]), { 'a.tsx': 2 }).length === 0,
  )
  t(
    '⑭ 棘轮:存量 3 / 锚点 2 → 红',
    applyRatchet(new Map([['a.tsx', 3]]), { 'a.tsx': 2 }).length === 1,
  )
  t('⑮ 棘轮:新文件 1 / 无锚点 → 红', applyRatchet(new Map([['new.tsx', 1]]), {}).length === 1)
  t(
    '⑯ RN 共享屏 accessibilityLabel → 0',
    violationsInSource(
      'packages/app/src/x.tsx',
      '<Button size="icon" accessibilityLabel="关闭"><X /></Button>',
    ).length === 0,
  )
  t(
    '⑰ Web 不接受 accessibilityLabel 冒充 aria-label → 1',
    V('<Button size="icon" accessibilityLabel="关闭"><X /></Button>').length === 1,
  )
  console.log(process.exitCode ? '\nSELF_TEST=FAIL' : '\nSELF_TEST=PASS (17 cases)')
}

function main() {
  const args = process.argv.slice(2)
  if (args.includes('--self-test')) return selfTest()
  const staged = args.includes('--staged')
  const worktree = args.includes('--worktree')
  if (staged && worktree) {
    console.error('未判定:--staged 与 --worktree 同给')
    process.exit(2)
  }
  const sel = selectFace({ staged, worktree, def: 'head' })
  if (sel.error) {
    console.error(`未判定:${sel.error}`)
    process.exit(2)
  }
  const face = sel.face

  const root = REPO
  let res
  try {
    res = collect(root, face)
  } catch (e) {
    console.error(`未判定:[icon-button-name] ${e.message}`)
    process.exit(2)
  }
  if (res.fileCount === 0) {
    console.error(`未判定:${ROOTS.join(', ')}(${face}) 下枚举到 0 个 tsx(尺子成摆设)`)
    process.exit(2)
  }

  let anchors = {}
  try {
    if (face !== 'head') {
      const headRes = collect(root, 'head')
      anchors = Object.fromEntries(headRes.counts)
    }
  } catch (e) {
    console.error(`未判定:取不到 HEAD 锚点(${e.message})`)
    process.exit(2)
  }

  const red = applyRatchet(res.counts, anchors)
  const total = [...res.counts.values()].reduce((s, n) => s + n, 0)
  const base = Object.values(anchors).reduce((s, n) => s + n, 0)
  if (args.includes('--json')) {
    console.log(
      JSON.stringify(
        {
          face,
          fileCount: res.fileCount,
          violations: total,
          baseline: base,
          red,
          details: res.details,
        },
        null,
        1,
      ),
    )
  } else if (args.includes('--list')) {
    for (const d of res.details) console.log(`  ${d.file}:${d.line}  size=${d.size}`)
  }
  if (!args.includes('--json')) {
    console.log(
      `[icon-button-name] ${red.length ? '❌' : '✅'} face=${face} 扫 ${res.fileCount} 文 违规 ${total} 处(基线 ${base})`,
    )
    for (const r of red) console.log(`  判红 ${r.file} 本次 ${r.current} > 锚点 ${r.anchor}`)
    if (total && !red.length) console.log('  (全部在锚点内:存量只报数,只拦本次新增)')
  }
  process.exit(red.length ? 1 : 0)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
