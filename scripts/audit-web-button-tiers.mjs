#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 只读尺子为 CLI 工具,需 console 输出诊断 */
/**
 * audit-web-button-tiers.mjs — Web 端统一按钮「档位口径」只读审计尺子(2027-01-01 立)
 *
 * 立因:
 *   Web 端按钮统一收尾时,`variant="bare"` 归零与「标准档按钮带手写 px- / py- 前缀内边距覆盖」
 *   两件事长期靠 %TEMP% 里的临时探针脚本复算,口径散落在会话里、换台机器就复现不了。
 *   本脚本把两条口径固化为仓库内唯一可重复执行的只读尺子:
 *     B. `variant="bare"` —— 全仓 Web 生产 TSX 的 bare 存量(目标 0,新增即需收编)。
 *        三种写法都算:字面量 `variant="bare"`;表达式 variant 里出现 `'bare'` 字面量
 *        (如 `variant={mode === 'preview' ? undefined : 'bare'}`);动态 DOM 直调
 *        `buttonVariants({ variant: 'bare' })`。
 *     P. 内边距覆盖 —— `<Button>` 静态 className 含 `px-` / `py-` 前缀 词元(排除 bare + 描边结构例外),
 *        逐条与 `scripts/data/button-padding-auto-exemptions.json` 登记清单对账。
 *     R. RN/小程序 bare —— apps/mobile-rn、apps/miniapp-taro、packages/ui-native/src、packages/app
 *        里的 Button bare 存量(RN_BARE,目标 0;2026-12-31 三端归零,只计 bare 不套 Web padding 口径)。
 *     D. DYN_PAD —— 动态 className(如 cn("px-2 py-1 ...", 条件)、模板字符串 className、buttonVariants({ className }))的
 *        字符串字面量/模板字面片段里带 px-/py- 词元的命中,逐条与 `scripts/data/button-dynamic-padding-exemptions.json` 登记清单对账;
 *        未登记的动态命中计入 --check(2027-01-01 第十七轮:剩余项逐条登记原因后收口,与静态口径同法)。
 *
 * 判定面(AGENTS §0.4 同名约定):
 *   缺省判 HEAD blob;`--staged` 判索引 blob;`--worktree` 判工作区磁盘(仅人工逃生舱)。
 *
 * 用法:
 *   node scripts/audit-web-button-tiers.mjs            # 摘要 + bare / 未登记明细
 *   node scripts/audit-web-button-tiers.mjs --list     # 追加列出全部内边距覆盖行
 *   node scripts/audit-web-button-tiers.mjs --json     # 机器可读
 *   node scripts/audit-web-button-tiers.mjs --check    # bare>0、未登记内边距覆盖(含动态 DYN)或 RN_BARE>0 时 exit 1
 *   node scripts/audit-web-button-tiers.mjs --self-test
 *
 * 退出码:0 通过/仅报告;1 `--check` 命中;2 未判定(取不到被审面)。
 */
import { createRequire } from 'node:module'
import { hasFlag } from './lib/cli-args.mjs'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { faceSpecOf as specOf } from './lib/face-rel-paths.mjs'
import { faceTextMap, listFaceFiles, selectFace, Undetermined } from './lib/face-reader.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const REQ = createRequire(resolve(ROOT, 'apps/web/package.json'))
const ts = REQ('typescript')

const TARGETS = [
  'apps/web/app',
  'apps/web/src',
  'apps/extension/entrypoints',
  'packages/ui-react/src',
]
const EXCLUDE_RE = /(\.test\.|\.spec\.|__tests__[/\\]|\.stories\.)/
const EXEMPTIONS_REL = 'scripts/data/button-padding-auto-exemptions.json'
const DYN_EXEMPTIONS_REL = 'scripts/data/button-dynamic-padding-exemptions.json'
/**
 * RN / 小程序 / 共享层也清了 Button 的 bare(2026-12-31 三端归零,RN 288 处分三批收编为 ghost)。
 * 这些目录只计 bare 存量(RN_BARE,目标 0),不套 Web 的 className 内边距豁免对账口径。
 */
const RN_TARGETS = ['apps/mobile-rn', 'apps/miniapp-taro', 'packages/ui-native/src', 'packages/app']
/** 与历史口径一致:className 里出现 `px-` / `py-` 词元(含 `max-md:px-2` 这类带变体前缀的)即视为内边距覆盖。 */
const PAD_TOKEN_RE = /\b(px|py)-/

/**
 * 解析单文件源码里的 `<Button>` 开标签,产出两类命中:bare 与内边距覆盖。
 * 动态 className(variant/size/className 非字符串字面量)不猜值、不计数。
 * @param {string} rel
 * @param {string} src
 */
export function scanButtonTiers(rel, src, externalPadNames = []) {
  const bare = []
  const padding = []
  const dynPadding = []
  if (!src.includes('<Button') && !src.includes('buttonVariants'))
    return { bare, padding, dynPadding }
  const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const attr = (el, name) =>
    el.attributes.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText() === name) || null
  const literal = (a) => {
    if (!a || !a.initializer) return null
    const init = a.initializer
    if (ts.isStringLiteral(init)) return init.text
    if (ts.isJsxExpression(init) && init.expression && ts.isStringLiteral(init.expression)) {
      return init.expression.text
    }
    return null
  }
  /** 表达式形式的取值(如 variant={cond ? undefined : 'bare'})里出现 bare 字符串字面量即视为命中。 */
  const hasBareLiteral = (text) => /(['"`])bare\1/.test(text)
  /** 收集表达式内字符串字面量与模板字面片段(模板字符串 `${...}` 的 head/middle/tail 文本)。 */
  const collectLiteralTexts = (e, out) => {
    if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) {
      out.push(e.text)
      return
    }
    if (ts.isTemplateExpression(e)) {
      out.push(e.head.text)
      for (const sp of e.templateSpans) out.push(sp.literal.text)
    }
    ts.forEachChild(e, (c) => collectLiteralTexts(c, out))
  }
  // 文件内顶层常量(字符串/模板/cva 调用等)若带 px-/py-，被 <Button className> 引用时同样算内边距旁路；
  // 对象字面量常量(如 SHELL_TOKENS)不做整对象猜测，避免把对象的其他属性误记到 Button 上。
  const padConstNames = [...externalPadNames]
  for (const stmt of sf.statements) {
    if (!ts.isVariableStatement(stmt)) continue
    for (const decl of stmt.declarationList.declarations) {
      if (!ts.isIdentifier(decl.name) || !decl.initializer) continue
      let init = decl.initializer
      while (ts.isAsExpression(init) || ts.isSatisfiesExpression(init)) init = init.expression
      if (ts.isObjectLiteralExpression(init) || ts.isArrayLiteralExpression(init)) continue
      const texts = []
      collectLiteralTexts(init, texts)
      if (texts.some((t) => PAD_TOKEN_RE.test(t))) padConstNames.push(decl.name.text)
    }
  }
  const referencesPadConst = (text) =>
    padConstNames.some((name) => new RegExp(`(^|[^\\w.$])${name}(?=[^\\w$.]|$)`).test(text))
  const visit = (node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      if (node.tagName.getText() === 'Button') {
        const variantAttr = attr(node, 'variant')
        const variant = literal(variantAttr)
        const size = literal(attr(node, 'size'))
        const cls = literal(attr(node, 'className'))
        const line = sf.getLineAndCharacterOfPosition(node.getStart()).line + 1
        let isBare = variant === 'bare'
        if (
          !isBare &&
          variantAttr &&
          variantAttr.initializer &&
          ts.isJsxExpression(variantAttr.initializer)
        ) {
          const expr = variantAttr.initializer.expression
          if (expr && hasBareLiteral(expr.getText(sf))) isBare = true
        }
        if (isBare)
          bare.push({
            file: rel,
            line,
            size,
            variant: variant || 'bare(表达式)',
            className: cls || '',
          })
        if (cls) {
          const tokens = cls.split(/\s+/).filter(Boolean)
          const hasPad = tokens.some((t) => PAD_TOKEN_RE.test(t))
          const bordered = tokens.includes('border') && tokens.includes('border-line-container')
          if (hasPad && !(isBare && bordered)) {
            padding.push({ file: rel, line, size, variant, className: cls })
          }
        } else {
          // 动态 className(如 cn("px-2 py-1 text-caption", active ? ... : ...)):
          // 只看表达式里字符串字面量含 px-/py- 词元的,计入 DYN_PAD 信息指标(不进字面量豁免对账)。
          const clsAttr = attr(node, 'className')
          if (clsAttr && clsAttr.initializer && ts.isJsxExpression(clsAttr.initializer)) {
            const expr = clsAttr.initializer.expression
            if (expr) {
              const lits = []
              collectLiteralTexts(expr, lits)
              if (lits.some((t) => PAD_TOKEN_RE.test(t)) || referencesPadConst(expr.getText(sf))) {
                dynPadding.push({
                  file: rel,
                  line,
                  size,
                  variant,
                  className: expr.getText(sf).replace(/\s+/g, ' '),
                })
              }
            }
          }
        }
      }
    }
    if (ts.isCallExpression(node)) {
      // 直接调 buttonVariants({ variant: 'bare' }) 的动态 DOM 按钮(不走 JSX <Button>)同样计入。
      const callee = node.expression.getText(sf)
      if (callee === 'buttonVariants' || callee.endsWith('.buttonVariants')) {
        const arg = node.arguments[0]
        if (arg && ts.isObjectLiteralExpression(arg)) {
          const line = sf.getLineAndCharacterOfPosition(node.getStart()).line + 1
          for (const prop of arg.properties) {
            if (!ts.isPropertyAssignment(prop)) continue
            const name = prop.name.getText(sf).replace(/^['"]|['"]$/g, '')
            const init = prop.initializer
            if (name === 'variant') {
              const hit =
                (ts.isStringLiteral(init) && init.text === 'bare') ||
                hasBareLiteral(prop.initializer.getText(sf))
              if (hit) {
                bare.push({
                  file: rel,
                  line,
                  size: null,
                  variant: 'bare(buttonVariants)',
                  className: '',
                })
              }
            }
            if (name === 'className') {
              if (ts.isStringLiteral(init) || ts.isNoSubstitutionTemplateLiteral(init)) {
                const tokens = init.text.split(/\s+/).filter(Boolean)
                if (tokens.some((t) => PAD_TOKEN_RE.test(t))) {
                  padding.push({
                    file: rel,
                    line,
                    size: null,
                    variant: 'buttonVariants',
                    className: init.text,
                  })
                }
              } else {
                const lits = []
                collectLiteralTexts(init, lits)
                if (
                  lits.some((t) => PAD_TOKEN_RE.test(t)) ||
                  referencesPadConst(init.getText(sf))
                ) {
                  dynPadding.push({
                    file: rel,
                    line,
                    size: null,
                    variant: 'buttonVariants',
                    className: init.getText(sf).replace(/\s+/g, ' '),
                  })
                }
              }
            }
          }
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return { bare, padding, dynPadding }
}

const exemptionKey = (x) => `${x.file}\u0000${x.className}`

function countByKey(list) {
  const m = new Map()
  for (const x of list) m.set(exemptionKey(x), (m.get(exemptionKey(x)) || 0) + 1)
  return m
}

/**
 * 把扫描命中与豁免登记清单逐条对账(按 file + className 多重集;行号会随改动漂移,不作键)。
 * @param {{file:string,className:string}[]} findings
 * @param {{file:string,className:string}[]} items
 */
export function reconcileExemptions(findings, items) {
  // 未被登记兜住的命中 ⇒ unregistered
  const pool = countByKey(items)
  const unregistered = []
  for (const x of findings) {
    const k = exemptionKey(x)
    const n = pool.get(k) || 0
    if (n > 0) pool.set(k, n - 1)
    else unregistered.push(x)
  }
  // 登记了但当前扫描已不存在的条 ⇒ stale
  const remainFindings = countByKey(findings)
  const stale = []
  for (const x of items) {
    const k = exemptionKey(x)
    const n = remainFindings.get(k) || 0
    if (n > 0) remainFindings.set(k, n - 1)
    else stale.push(x)
  }
  return { unregistered, stale }
}

export function loadExemptions(root = ROOT) {
  const p = resolve(root, EXEMPTIONS_REL)
  if (!existsSync(p)) return { items: [], missing: true }
  const json = JSON.parse(readFileSync(p, 'utf8'))
  return { items: Array.isArray(json.items) ? json.items : [], missing: false }
}

export function loadDynamicExemptions(root = ROOT) {
  const p = resolve(root, DYN_EXEMPTIONS_REL)
  if (!existsSync(p)) return { items: [], missing: true }
  const json = JSON.parse(readFileSync(p, 'utf8'))
  return { items: Array.isArray(json.items) ? json.items : [], missing: false }
}

function collectLiteralTextsForAudit(e, out) {
  if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) {
    out.push(e.text)
    return
  }
  if (ts.isTemplateExpression(e)) {
    out.push(e.head.text)
    for (const sp of e.templateSpans) out.push(sp.literal.text)
  }
  ts.forEachChild(e, (c) => collectLiteralTextsForAudit(c, out))
}

/** 全仓扫描导出名：导出的常量(字符串/模板/cva 调用，跳过对象/数组)或函数体字面带 px-/py- ⇒ 记入集合。 */
function collectExportPadNames(files, getText) {
  const names = new Set()
  for (const rel of files) {
    const src = getText(rel)
    if (!src || !/\bexport\s+(?:const|function)\b/.test(src) || !/\b(?:px|py)-/.test(src)) continue
    const sf = ts.createSourceFile(
      rel,
      src,
      ts.ScriptTarget.Latest,
      true,
      /\.(tsx|jsx)$/.test(rel) ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    )
    const hasExport = (node) =>
      !!node.modifiers && node.modifiers.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    for (const stmt of sf.statements) {
      if (ts.isVariableStatement(stmt) && hasExport(stmt)) {
        for (const decl of stmt.declarationList.declarations) {
          if (!ts.isIdentifier(decl.name) || !decl.initializer) continue
          let init = decl.initializer
          while (ts.isAsExpression(init) || ts.isSatisfiesExpression(init)) init = init.expression
          if (ts.isObjectLiteralExpression(init) || ts.isArrayLiteralExpression(init)) continue
          const texts = []
          collectLiteralTextsForAudit(init, texts)
          if (texts.some((t) => PAD_TOKEN_RE.test(t))) names.add(decl.name.text)
        }
      }
      if (ts.isFunctionDeclaration(stmt) && stmt.name && stmt.body && hasExport(stmt)) {
        const texts = []
        collectLiteralTextsForAudit(stmt.body, texts)
        if (texts.some((t) => PAD_TOKEN_RE.test(t))) names.add(stmt.name.text)
      }
    }
  }
  return names
}

/** 取本文件 import 的具名绑定中，来源导出名在 exportPadNames 集合里的本地名(支持 as 别名)。 */
function importedPadBindingNames(src, exportPadNames) {
  if (!src || exportPadNames.size === 0 || !src.includes('import')) return []
  const out = new Set()
  const re = /import\s+([\s\S]*?)\s+from\s+['"][^'"]+['"]/g
  let m
  while ((m = re.exec(src))) {
    const clause = m[1].trim()
    if (/^type\b/.test(clause)) continue
    const brace = clause.match(/\{([\s\S]*?)\}/)
    if (!brace) continue
    for (const part of brace[1].split(',')) {
      const p = part.trim()
      if (!p || /^type\s/.test(p)) continue
      const mm = p.match(/^([\w$]+)(?:\s+as\s+([\w$]+))?$/)
      if (!mm) continue
      const orig = mm[1]
      const local = mm[2] || mm[1]
      if (exportPadNames.has(orig)) out.add(local)
    }
  }
  return [...out]
}

function selfTest() {
  const cases = [
    ['bare only', `<Button variant="bare">x</Button>`, 1, 0],
    [
      'padding only',
      `<Button size="auto" variant="ghost" className="flex px-2 py-1">x</Button>`,
      0,
      1,
    ],
    [
      'bare + 描边结构例外不记 padding',
      `<Button variant="bare" className="px-2 py-1 border border-line-container">x</Button>`,
      1,
      0,
    ],
    ['dynamic className 不猜值', `<Button className={cn('px-2', x)}>x</Button>`, 0, 0],
    ['无 padding 词元', `<Button size="sm" className="flex w-full">x</Button>`, 0, 0],
    ['非 Button 标签不计', `<button className="px-2 py-1">x</button>`, 0, 0],
    [
      '变体前缀也算 padding 覆盖',
      `<Button size="auto" className="max-md:px-2 py-1 text-body">x</Button>`,
      0,
      1,
    ],
    [
      '表达式 variant 含 bare 也计入',
      `<Button size="sm" variant={mode === 'preview' ? undefined : 'bare'}>x</Button>`,
      1,
      0,
    ],
    [
      'buttonVariants 调用的 bare 也计入',
      `const c = buttonVariants({ variant: 'bare', size: 'auto' })`,
      1,
      0,
    ],
    [
      'buttonVariants 调用的 className 内边距也计入',
      `const c = buttonVariants({ variant: 'ghost', className: 'px-2 text-xs' })`,
      0,
      1,
    ],
  ]
  let fail = 0
  for (const [name, code, wantBare, wantPad] of cases) {
    const got = scanButtonTiers('test.tsx', code)
    if (got.bare.length !== wantBare || got.padding.length !== wantPad) {
      console.error(
        `SELF_TEST_FAIL ${name}: want bare=${wantBare}/pad=${wantPad}, got bare=${got.bare.length}/pad=${got.padding.length}`,
      )
      fail++
    }
  }
  const dynCases = [
    [
      '动态 className 字面量内边距计入 DYN_PAD',
      `<Button size="auto" variant="ghost" className={cn('px-2 py-1 text-caption', active ? 'bg-x' : 'bg-y')}>x</Button>`,
      1,
    ],
    [
      '动态 className 无内边距词元不计',
      `<Button className={cn('flex', on && 'bg-muted')}>x</Button>`,
      0,
    ],
    [
      '模板字符串 className 里的 px-/py- 也计入 DYN_PAD',
      "<Button size=\"auto\" className={`inline-flex gap-1 px-2 py-1 ${active ? 'x' : 'y'}`}>x</Button>",
      1,
    ],
    [
      '文件内顶层常量带内边距被 Button 引用也计入 DYN_PAD',
      `const CHIP = 'px-2 text-xs'\nfunction X() { return <Button size="auto" className={CHIP}>x</Button> }`,
      1,
    ],
  ]
  for (const [name, code, want] of dynCases) {
    const got = scanButtonTiers('test.tsx', code).dynPadding.length
    if (got !== want) {
      console.error(`SELF_TEST_FAIL ${name}: want ${want}, got ${got}`)
      fail++
    }
  }
  const importedDyn = scanButtonTiers(
    'test.tsx',
    `<Button size="auto" className={IMPORTED_CHIP}>x</Button>`,
    ['IMPORTED_CHIP'],
  ).dynPadding.length
  if (importedDyn !== 1) {
    console.error(`SELF_TEST_FAIL imported-const-ref: want 1, got ${importedDyn}`)
    fail++
  }
  const eq = reconcileExemptions(
    [{ file: 'a.tsx', className: 'px-2' }],
    [{ file: 'a.tsx', className: 'px-2' }],
  )
  if (eq.unregistered.length !== 0 || eq.stale.length !== 0) {
    console.error('SELF_TEST_FAIL reconcile-equal')
    fail++
  }
  const un = reconcileExemptions(
    [
      { file: 'a.tsx', className: 'px-2' },
      { file: 'a.tsx', className: 'py-1' },
    ],
    [{ file: 'a.tsx', className: 'px-2' }],
  )
  if (un.unregistered.length !== 1 || un.stale.length !== 0) {
    console.error('SELF_TEST_FAIL reconcile-unregistered')
    fail++
  }
  const st = reconcileExemptions(
    [{ file: 'a.tsx', className: 'px-2' }],
    [
      { file: 'a.tsx', className: 'px-2' },
      { file: 'b.tsx', className: 'py-1' },
    ],
  )
  if (st.unregistered.length !== 0 || st.stale.length !== 1) {
    console.error('SELF_TEST_FAIL reconcile-stale')
    fail++
  }
  if (fail) process.exit(1)
  console.log(
    `✅ 自测通过(${cases.length} 例 + 动态 ${dynCases.length} 例 + 对账 3 例 + 导入常量 1 例)`,
  )
  process.exit(0)
}

function main() {
  if (hasFlag('--self-test')) return selfTest()
  const picked = selectFace({
    staged: hasFlag('--staged'),
    worktree: hasFlag('--worktree'),
    def: 'head',
  })
  if (picked.error) {
    console.error(`WEB_BUTTON_TIERS=UNDETERMINED ${picked.error}`)
    process.exit(2)
  }
  const face = picked.face
  let list
  try {
    list = listFaceFiles(ROOT, face, { paths: TARGETS })
  } catch (e) {
    if (e instanceof Undetermined) {
      console.error(`WEB_BUTTON_TIERS=UNDETERMINED 枚举被审面失败(face=${face}):${e.message}`)
      process.exit(2)
    }
    throw e
  }
  const files = list.filter((p) => /\.(tsx|jsx)$/.test(p) && !EXCLUDE_RE.test(p))
  if (files.length === 0) {
    console.error(`WEB_BUTTON_TIERS=UNDETERMINED 枚举到 0 个候选文件(face=${face}),判死不记绿`)
    process.exit(2)
  }
  const texts = faceTextMap(face, files)
  const exportPadNames = collectExportPadNames(files, (rel) => texts.get(specOf(face, rel)))
  const bare = []
  const padding = []
  const dynPadding = []
  let unreadable = 0
  for (const rel of files) {
    const text = texts.get(specOf(face, rel))
    if (text === null || text === undefined) {
      unreadable++
      continue
    }
    const got = scanButtonTiers(rel, text, importedPadBindingNames(text, exportPadNames))
    bare.push(...got.bare)
    padding.push(...got.padding)
    dynPadding.push(...got.dynPadding)
  }
  if (unreadable > 0) {
    console.error(`WEB_BUTTON_TIERS=UNDETERMINED (${unreadable} files unreadable, face=${face})`)
    process.exit(2)
  }
  // RN / 小程序 / 共享层:只统计 Button 的 bare 存量(三端已归零,防回潮)。
  let rnList
  try {
    rnList = listFaceFiles(ROOT, face, { paths: RN_TARGETS })
  } catch (e) {
    if (e instanceof Undetermined) {
      console.error(`WEB_BUTTON_TIERS=UNDETERMINED 枚举 RN 面失败(face=${face}):${e.message}`)
      process.exit(2)
    }
    throw e
  }
  const rnFiles = rnList.filter((p) => /\.(tsx|jsx)$/.test(p) && !EXCLUDE_RE.test(p))
  const rnTexts = faceTextMap(face, rnFiles)
  const rnBare = []
  let rnUnreadable = 0
  for (const rel of rnFiles) {
    const text = rnTexts.get(specOf(face, rel))
    if (text === null || text === undefined) {
      rnUnreadable++
      continue
    }
    rnBare.push(...scanButtonTiers(rel, text).bare)
  }
  if (rnUnreadable > 0) {
    console.error(
      `WEB_BUTTON_TIERS=UNDETERMINED (${rnUnreadable} RN files unreadable, face=${face})`,
    )
    process.exit(2)
  }
  const { items, missing } = loadExemptions()
  const { unregistered, stale } = reconcileExemptions(padding, items)
  const { items: dynItems, missing: dynMissing } = loadDynamicExemptions()
  const { unregistered: dynUnregistered, stale: dynStale } = reconcileExemptions(
    dynPadding,
    dynItems,
  )
  const summary = {
    face,
    filesScanned: files.length,
    bare: bare.length,
    padding: padding.length,
    registered: items.length,
    unregistered: unregistered.length,
    stale: stale.length,
    rnFilesScanned: rnFiles.length,
    rnBare: rnBare.length,
    dynamicPadding: dynPadding.length,
    dynamicRegistered: dynItems.length,
    dynamicUnregistered: dynUnregistered.length,
    dynamicStale: dynStale.length,
    exemptionsFileMissing: missing,
    dynamicExemptionsFileMissing: dynMissing,
  }
  if (hasFlag('--json')) {
    console.log(
      JSON.stringify(
        {
          ...summary,
          bareItems: bare,
          paddingItems: padding,
          unregisteredItems: unregistered,
          staleItems: stale,
          rnBareItems: rnBare,
          dynamicPaddingItems: dynPadding,
          dynamicUnregisteredItems: dynUnregistered,
          dynamicStaleItems: dynStale,
        },
        null,
        2,
      ),
    )
  } else {
    console.log(
      `WEB_BUTTON_TIERS face=${face} files=${files.length} BARE=${bare.length} PAD=${padding.length} REGISTERED=${items.length} UNREGISTERED=${unregistered.length} STALE=${stale.length} DYN_PAD=${dynPadding.length} DYN_REG=${dynItems.length} DYN_UNREG=${dynUnregistered.length} DYN_STALE=${dynStale.length} RN_BARE=${rnBare.length}${missing ? ' (豁免清单缺失)' : ''}${dynMissing ? ' (动态豁免清单缺失)' : ''}`,
    )
    for (const x of bare)
      console.log(`  BARE ${x.file}:${x.line} [${x.size || '-'}|bare] ${x.className}`)
    for (const x of rnBare)
      console.log(`  RN_BARE ${x.file}:${x.line} [${x.size || '-'}|bare] ${x.className}`)
    for (const x of unregistered) {
      console.log(
        `  UNREGISTERED ${x.file}:${x.line} [${x.size || '-'}|${x.variant || '-'}] ${x.className}`,
      )
    }
    for (const x of dynUnregistered) {
      console.log(
        `  DYN_UNREGISTERED ${x.file}:${x.line} [${x.size || '-'}|${x.variant || '-'}] ${x.className}`,
      )
    }
    if (hasFlag('--list')) {
      for (const x of padding) {
        console.log(
          `  PAD ${x.file}:${x.line} [${x.size || '-'}|${x.variant || '-'}] ${x.className}`,
        )
      }
      for (const x of dynPadding) {
        console.log(
          `  DYN_PAD ${x.file}:${x.line} [${x.size || '-'}|${x.variant || '-'}] ${x.className}`,
        )
      }
      for (const x of stale) console.log(`  STALE-EXEMPTION ${x.file} ${x.className}`)
      for (const x of dynStale) console.log(`  DYN_STALE-EXEMPTION ${x.file} ${x.className}`)
    }
  }
  if (
    hasFlag('--check') &&
    (bare.length > 0 || unregistered.length > 0 || rnBare.length > 0 || dynUnregistered.length > 0)
  )
    process.exit(1)
}

if (
  process.argv[1] &&
  (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` ||
    process.argv[1].endsWith('audit-web-button-tiers.mjs'))
) {
  main()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
