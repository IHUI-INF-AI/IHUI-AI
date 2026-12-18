// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * rn-spacing-token-guard.mjs — RN 三包全量间距属性 token 唯一源判据(2026-12-16 第十四轮)
 *
 * 立因(李总原话):「这种问题太多了 全部分析找出来 统一数值 统一管理 不允许再出现这种问题」。
 * R3~R11 只覆盖页面级容器与透明包装水平叠加;屏内卡片、输入区、弹层里仍可写
 * `padding: 12 / gap: 8 / rpx(24) / 局部 const PADDING=16`,每个位置各记一个数,改 spacing.ts
 * 不会联动,同类卡片间距还会分 8/10/12 三派(排行榜三甲→第4名曾因此不一致)。
 *
 * 判据:RN 三包生产代码里间距属性(padding 族 / margin 族 / gap / rowGap / columnGap)的值只接受:
 *   ① `rnSpacing.*` / `rnSpacingFor.*`(档位或语义角色);② 0 / 'auto' / 百分比;③ 动态值
 *      (insets/useWindowDimensions/函数参数等);④ 基于上述值的派生表达式;⑤ 外部 import
 *      的共享规格常量(共享规格本身由 R13 判必须引用间距 token)。
 *   以下一律违规:裸数字、`rpx()`、数值字符串/padding 单位串、局部写死的间距常量
 *   (如 `const CARD_GAP = 12` 再喂给 `gap`)。同一行 `// spacing-role-exempt: <原因>` 可豁免。
 *
 * 单源:本文件是间距 token 判据唯一实现;守门 scripts/check-rn-page-spacing-roles.mjs(R12/R13)
 * 与回归测试 packages/app/tests/rn-spacing-token-guard.test.tsx 都 import 这里。
 */
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
let ts = null
try {
  ts = require('typescript')
} catch {
  ts = null
}

/** 全部间距盒属性(含简写/单边/行距列距)。 */
export const SPACING_TOKEN_PROPS = new Set([
  'padding',
  'paddingTop',
  'paddingBottom',
  'paddingLeft',
  'paddingRight',
  'paddingStart',
  'paddingEnd',
  'paddingHorizontal',
  'paddingVertical',
  'margin',
  'marginTop',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'marginStart',
  'marginEnd',
  'marginHorizontal',
  'marginVertical',
  'gap',
  'rowGap',
  'columnGap',
])

/** 局部常量名像间距常量时,定义本身也必须是 token 派生,不能在文件内另立第二份真相。 */
const SPACING_CONST_NAME = /(gap|padding|margin|spacing|inset)/i
const EXEMPT_MARK = /spacing-role-exempt\s*:/
const NUMERIC_UNIT_STRING = /^-?\d+(?:\.\d+)?(?:rpx|px|dp)?$/i
const HAS_NUMERIC_UNIT = /(?:^|\s)-?\d+(?:\.\d+)?(?:rpx|px|dp)(?:\s|$)/i
/** NativeWind className 里的间距类只允许走 tailwind.config.cjs 映射到 SPACING_STEPS 的
 *  标准数字键或语义档位名(p-4 / p-md / px-2 等);任何裸任意值(p-[16px])、已退役的
 *  历史 rpx 刻度类(p-r40)或未映射的数字键(p-7,会落回 Tailwind 默认 28px 而脱离 token)一律拦。 */
const SPACING_CLASS_RE =
  /\b((?:p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|row-gap|column-gap|space-x|space-y)-)(\[[^\]]+\]|-?r\d+|-?\d+(?:\.\d+)?)(?![A-Za-z0-9_.-])/g
function tailwindMappedNumericKeys() {
  try {
    const p = resolve(
      dirname(fileURLToPath(import.meta.url)),
      '../../apps/mobile-rn/tailwind.config.cjs',
    )
    const src = readFileSync(p, 'utf8')
    const block = /const _tokenSpacing\s*=\s*\{([\s\S]*?)\n\}/.exec(src)
    if (!block) return new Set()
    const keys = new Set(['0'])
    for (const m of block[1].matchAll(/(?:['"]([^'"]+)['"]|([A-Za-z0-9_.]+))\s*:/g))
      keys.add(m[1] || m[2])
    return keys
  } catch {
    return new Set(['0'])
  }
}
const TAILWIND_MAPPED_NUMERIC_KEYS = tailwindMappedNumericKeys()

function propName(name) {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name))
    return name.text
  return null
}

function unwrap(node) {
  let cur = node
  while (
    cur &&
    (ts.isParenthesizedExpression(cur) ||
      ts.isAsExpression(cur) ||
      ts.isSatisfiesExpression(cur) ||
      ts.isNonNullExpression(cur) ||
      ts.isTypeAssertionExpression(cur))
  ) {
    cur = cur.expression
  }
  return cur
}

function isZeroLiteral(node) {
  return ts.isNumericLiteral(node) && Number(node.text) === 0
}

function isPureNumericLiteral(node) {
  const n = unwrap(node)
  if (ts.isNumericLiteral(n)) return Number(n.text)
  if (
    ts.isPrefixUnaryExpression(n) &&
    n.operator === ts.SyntaxKind.MinusToken &&
    ts.isNumericLiteral(n.operand)
  ) {
    return -Number(n.operand.text)
  }
  return null
}

/**
 * 扫描单文件 RN 源码里的间距属性/局部间距常量是否绕过 token。
 * @param {string} source
 * @param {string} [fileName]
 * @returns {{line:number,column:number,prop:string,detail:string,snippet:string}[]}
 */
export function rnSpacingTokenViolations(source, fileName = 'file.tsx') {
  if (!ts) throw new Error('typescript 不可用,无法执行 RN 间距 token 判据')
  const kind = fileName.endsWith('.tsx')
    ? ts.ScriptKind.TSX
    : fileName.endsWith('.jsx')
      ? ts.ScriptKind.JSX
      : ts.ScriptKind.TS
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, kind)
  const lines = source.split(/\r?\n/)
  const imported = new Set()
  const localConsts = new Map()
  const violations = []
  const seenKeys = new Set()

  function addViolation(node, prop, detail) {
    const pos = node.getStart(sf)
    const lc = sf.getLineAndCharacterOfPosition(pos)
    const line = lc.line + 1
    const key = `${line}:${lc.character}:${prop}:${detail}`
    if (seenKeys.has(key)) return
    seenKeys.add(key)
    violations.push({
      line,
      column: lc.character + 1,
      prop,
      detail,
      snippet: (lines[line - 1] ?? '').trim().slice(0, 180),
    })
  }

  function collectTop(node) {
    if (ts.isImportDeclaration(node) && node.importClause) {
      const c = node.importClause
      if (c.name) imported.add(c.name.text)
      if (c.namedBindings) {
        if (ts.isNamespaceImport(c.namedBindings)) imported.add(c.namedBindings.name.text)
        else for (const el of c.namedBindings.elements) imported.add(el.name.text)
      }
    }
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      const arr = localConsts.get(node.name.text) ?? []
      arr.push(node.initializer)
      localConsts.set(node.name.text, arr)
    }
    ts.forEachChild(node, collectTop)
  }
  collectTop(sf)

  function exemptAt(node) {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line
    return EXEMPT_MARK.test(lines[line] ?? '')
  }

  /** 返回 null 表示合规;返回字符串表示违规原因。 */
  function checkExpr(node, seen = new Set(), opts = {}) {
    if (!node) return null
    const cur = unwrap(node)

    if (isZeroLiteral(cur)) return null

    if (ts.isNumericLiteral(cur)) {
      if (opts.scaleFactor) return null
      return `裸数字 ${cur.text}`
    }

    if (ts.isPrefixUnaryExpression(cur)) {
      if (cur.operator === ts.SyntaxKind.MinusToken || cur.operator === ts.SyntaxKind.PlusToken) {
        const n = isPureNumericLiteral(cur)
        if (n !== null) {
          if (n === 0 || opts.scaleFactor) return null
          return `裸数字 ${n}`
        }
      }
      return checkExpr(cur.operand, seen, opts)
    }

    if (ts.isStringLiteral(cur) || ts.isNoSubstitutionTemplateLiteral(cur)) {
      const v = cur.text.trim()
      if (
        v === '' ||
        v === '0' ||
        v === '0px' ||
        v === '0rpx' ||
        v === '0%' ||
        v === 'auto' ||
        v.endsWith('%')
      ) {
        return null
      }
      if (NUMERIC_UNIT_STRING.test(v) || HAS_NUMERIC_UNIT.test(v)) return `写死的间距字符串 "${v}"`
      return null
    }

    if (ts.isTemplateExpression(cur)) {
      for (const span of cur.templateSpans) {
        const bad = checkExpr(span.expression, seen, opts)
        if (bad) return bad
        const raw = span.literal.text.trim()
        if (NUMERIC_UNIT_STRING.test(raw) && Number.parseFloat(raw) !== 0) {
          return `写死的间距模板 "${raw}"`
        }
      }
      return null
    }

    if (ts.isIdentifier(cur)) {
      const name = cur.text
      if (
        name === 'rnSpacing' ||
        name === 'rnSpacingFor' ||
        name === 'taroSpacing' ||
        name === 'taroSpacingFor'
      ) {
        return null
      }
      if (name === 'undefined' || name === 'NaN') return null
      if (imported.has(name)) return null
      if (!localConsts.has(name)) return null // 动态值(insets/钩子/函数参数等)
      if (seen.has(name)) return null
      const nextSeen = new Set(seen)
      nextSeen.add(name)
      for (const init of localConsts.get(name) ?? []) {
        const bad = checkExpr(init, nextSeen, opts)
        if (bad) return `局部常量 ${name} 未走 token(${bad})`
      }
      return null
    }

    if (ts.isPropertyAccessExpression(cur)) {
      const base = unwrap(cur.expression)
      if (ts.isIdentifier(base) && (base.text === 'rnSpacing' || base.text === 'rnSpacingFor'))
        return null
      return null
    }

    if (ts.isElementAccessExpression(cur)) {
      const base = unwrap(cur.expression)
      if (ts.isIdentifier(base) && (base.text === 'rnSpacing' || base.text === 'rnSpacingFor'))
        return null
      return checkExpr(cur.argumentExpression, seen, opts)
    }

    if (ts.isCallExpression(cur)) {
      const callee = unwrap(cur.expression)
      const isRpx =
        (ts.isIdentifier(callee) && callee.text === 'rpx') ||
        (ts.isPropertyAccessExpression(callee) &&
          ts.isIdentifier(callee.expression) &&
          callee.expression.text === 'rpx')
      if (isRpx) {
        for (const arg of cur.arguments) {
          const bad = checkExpr(arg, seen, opts)
          if (bad) return `rpx() 写死(${bad})`
        }
        return null
      }
      for (const arg of cur.arguments) {
        if (ts.isArrowFunction(arg) || ts.isFunctionExpression(arg)) continue
        const bad = checkExpr(arg, seen, opts)
        if (bad) return bad
      }
      return null
    }

    if (ts.isBinaryExpression(cur)) {
      const op = cur.operatorToken.kind
      const scaleOp =
        op === ts.SyntaxKind.SlashToken ||
        op === ts.SyntaxKind.AsteriskToken ||
        op === ts.SyntaxKind.PercentToken
      const l = unwrap(cur.left)
      const r = unwrap(cur.right)
      const ln = isPureNumericLiteral(l)
      const rn = isPureNumericLiteral(r)
      if (ln !== null && rn !== null) {
        if (ln === 0 && rn === 0) return null
        return `裸数字表达式 ${ln}${cur.operatorToken.getText(sf)}${rn}`
      }
      if (scaleOp) {
        const scaleOpts = { ...opts, scaleFactor: true }
        const badL = checkExpr(l, seen, scaleOpts)
        if (badL) return badL
        return checkExpr(r, seen, scaleOpts)
      }
      const badL = checkExpr(l, seen, opts)
      if (badL) return badL
      return checkExpr(r, seen, opts)
    }

    if (ts.isConditionalExpression(cur)) {
      return checkExpr(cur.whenTrue, seen, opts) ?? checkExpr(cur.whenFalse, seen, opts)
    }

    if (ts.isLogicalExpression || ts.isCoalesceExpression) {
      return checkExpr(cur.left, seen, opts) ?? checkExpr(cur.right, seen, opts)
    }

    if (ts.isObjectLiteralExpression(cur)) {
      for (const p of cur.properties) {
        if (ts.isPropertyAssignment(p)) {
          const bad = checkExpr(p.initializer, seen, opts)
          if (bad) return bad
        } else if (ts.isShorthandPropertyAssignment(p)) {
          const bad = checkExpr(p.name, seen, opts)
          if (bad) return bad
        }
      }
      return null
    }

    if (ts.isArrayLiteralExpression(cur)) {
      for (const el of cur.elements) {
        if (ts.isSpreadElement(el)) continue
        const bad = checkExpr(el, seen, opts)
        if (bad) return bad
      }
      return null
    }

    if (ts.isAwaitExpression(cur)) return checkExpr(cur.expression, seen, opts)
    if (ts.isVoidExpression(cur)) return checkExpr(cur.expression, seen, opts)
    if (ts.isTypeOfExpression(cur)) return checkExpr(cur.expression, seen, opts)

    return null
  }

  function spacingClassHit(text) {
    for (const m of text.matchAll(SPACING_CLASS_RE)) {
      const raw = m[2]
      if (raw.startsWith('[') || /^-?r\d+$/.test(raw)) return m[0]
      if (/^-?\d+(?:\.\d+)?$/.test(raw) && !TAILWIND_MAPPED_NUMERIC_KEYS.has(raw.replace(/^-/, '')))
        return m[0]
    }
    return null
  }

  function scanClassName(node) {
    if (!ts.isJsxAttribute(node) || propName(node.name) !== 'className' || !node.initializer) return
    if (exemptAt(node)) return
    let hit = null
    const visit = (n) => {
      if (!n || hit) return
      if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
        hit = spacingClassHit(n.text)
        return
      }
      if (ts.isTemplateExpression(n)) {
        hit = spacingClassHit(n.head.text)
        for (const span of n.templateSpans) {
          if (hit) break
          hit = spacingClassHit(span.literal.text)
          if (!hit) visit(span.expression)
        }
        return
      }
      ts.forEachChild(n, visit)
    }
    visit(node.initializer)
    if (hit)
      addViolation(node, 'className', `className 写死间距 ${hit}(改走标准间距类或 rnSpacing token)`)
  }

  function scan(node) {
    scanClassName(node)
    // 间距属性(对象字面量属性)
    if (ts.isPropertyAssignment(node) && ts.isObjectLiteralExpression(node.parent)) {
      const name = propName(node.name)
      if (name && SPACING_TOKEN_PROPS.has(name) && !exemptAt(node)) {
        const bad = checkExpr(node.initializer)
        if (bad) addViolation(node.name, name, bad)
      }
    } else if (
      ts.isShorthandPropertyAssignment(node) &&
      ts.isObjectLiteralExpression(node.parent)
    ) {
      const name = propName(node.name)
      if (name && SPACING_TOKEN_PROPS.has(name) && !exemptAt(node)) {
        const bad = checkExpr(node.name)
        if (bad) addViolation(node.name, name, bad)
      }
    }

    // 局部写死的间距常量定义(`const CARD_GAP = 12` / `rpx(16)`),即使还没被引用也拦。
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      SPACING_CONST_NAME.test(node.name.text) &&
      !/letter_?spacing/i.test(node.name.text) &&
      !exemptAt(node)
    ) {
      const init = unwrap(node.initializer)
      const n = isPureNumericLiteral(init)
      const isRpx =
        ts.isCallExpression(init) &&
        ts.isIdentifier(unwrap(init.expression)) &&
        unwrap(init.expression).text === 'rpx'
      if ((n !== null && n !== 0) || isRpx) {
        addViolation(
          node.name,
          node.name.text,
          `局部间距常量写死(${isRpx ? 'rpx()' : `裸数字 ${n}`})`,
        )
      }
    }

    ts.forEachChild(node, scan)
  }
  scan(sf)

  return violations.sort((a, b) => a.line - b.line || a.column - b.column)
}

/**
 * R13:共享规格/外观档案里的间距类导出常量必须从 `rnSpacing` / `rnSpacingFor`(或同源派生常量)取值,
 * 不得再写一份裸数字。返回违反项(`line/name/detail`)。
 */
export function sharedSpacingSpecViolations(source, fileName = 'spec.ts') {
  if (!ts) throw new Error('typescript 不可用,无法执行共享规格间距常量判据')
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const lines = source.split(/\r?\n/)
  const out = []
  function scan(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      const name = node.name.text
      if (
        SPACING_CONST_NAME.test(name) &&
        !/letter_?spacing/i.test(name) &&
        !EXEMPT_MARK.test(lines[sf.getLineAndCharacterOfPosition(node.getStart(sf)).line] ?? '')
      ) {
        const init = unwrap(node.initializer)
        const n = isPureNumericLiteral(init)
        const isRpx =
          ts.isCallExpression(init) &&
          ts.isIdentifier(unwrap(init.expression)) &&
          unwrap(init.expression).text === 'rpx'
        if ((n !== null && n !== 0) || isRpx) {
          const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
          out.push({
            line,
            name,
            detail: isRpx ? 'rpx() 写死' : `裸数字 ${n}`,
            snippet: (lines[line - 1] ?? '').trim(),
          })
        }
      }
    }
    ts.forEachChild(node, scan)
  }
  scan(sf)
  return out
}
/** 取出对象字面量里某个属性的初始化表达式。 */
function objectPropInit(obj, keyName) {
  if (!obj || !ts.isObjectLiteralExpression(obj)) return null
  for (const p of obj.properties) {
    if (ts.isPropertyAssignment(p) && propName(p.name) === keyName) return p.initializer
  }
  return null
}

/**
 * R14:列表分隔器(ItemSeparatorComponent)高度必须走卡片间距语义角色 `rnSpacingFor.cardGap`。
 * 聊天消息列表(ChatMessageList)走消息间距角色 `rnSpacingFor.gap`(两类间距语义不同,各归各角色)。
 * 返回 [{line, detail}];找不到样式引用时按未判定违规处理(防止新写法绕过)。
 */
export function listSeparatorRoleViolations(source, fileName = 'file.tsx') {
  if (!ts) throw new Error('typescript 不可用,无法执行列表分隔器间距判据')
  if (/features\/chat\/ChatMessageList\.tsx$/.test(fileName)) return []
  const sf = ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.Latest,
    true,
    fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const localConsts = new Map()
  const styleHeights = new Map()
  const fnDecls = new Map()
  const violations = []

  function collect(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      const arr = localConsts.get(node.name.text) ?? []
      arr.push(node.initializer)
      localConsts.set(node.name.text, arr)
    }
    if (ts.isFunctionDeclaration(node) && node.name && node.body) {
      fnDecls.set(node.name.text, node)
    }
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      (ts.isArrowFunction(unwrap(node.initializer)) ||
        ts.isFunctionExpression(unwrap(node.initializer)))
    ) {
      fnDecls.set(node.name.text, unwrap(node.initializer))
    }
    if (
      ts.isPropertyAssignment(node) &&
      propName(node.name) &&
      ts.isObjectLiteralExpression(node.initializer)
    ) {
      const h = objectPropInit(node.initializer, 'height')
      if (h) {
        const key = propName(node.name)
        const arr = styleHeights.get(key) ?? []
        arr.push(h)
        styleHeights.set(key, arr)
      }
    }
    ts.forEachChild(node, collect)
  }
  collect(sf)

  function resolvesTo(expr, want, seen = new Set()) {
    const cur = unwrap(expr)
    if (!cur) return false
    if (ts.isPropertyAccessExpression(cur)) {
      const base = unwrap(cur.expression)
      return ts.isIdentifier(base) && base.text === 'rnSpacingFor' && cur.name.text === want
    }
    if (ts.isIdentifier(cur)) {
      if (seen.has(cur.text)) return false
      const next = new Set(seen)
      next.add(cur.text)
      const inits = localConsts.get(cur.text) ?? []
      return inits.length > 0 && inits.every((i) => resolvesTo(i, want, next))
    }
    return false
  }

  function checkExpr(expr, node, detail) {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
    if (resolvesTo(expr, 'cardGap')) return
    violations.push({ line, detail })
  }

  function checkStyleAttr(styleExpr, node) {
    const cur = unwrap(styleExpr)
    if (!cur) return
    if (ts.isObjectLiteralExpression(cur)) {
      const h = objectPropInit(cur, 'height')
      if (h) checkExpr(h, node, '列表分隔器 height 未使用 rnSpacingFor.cardGap')
      return
    }
    if (ts.isPropertyAccessExpression(cur)) {
      const key = cur.name.text
      const hs = styleHeights.get(key) ?? []
      if (hs.length === 0) {
        const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
        violations.push({
          line,
          detail: `列表分隔器样式 ${key} 未找到 height 定义(无法确认走了 cardGap)`,
        })
        return
      }
      for (const h of hs)
        checkExpr(h, node, `列表分隔器样式 ${key}.height 未使用 rnSpacingFor.cardGap`)
    }
  }

  function checkReturnExpr(expr, node, seenFns = new Set()) {
    const cur = unwrap(expr)
    if (!cur) return
    if (ts.isArrowFunction(cur) || ts.isFunctionExpression(cur)) {
      if (cur.body) {
        if (ts.isBlock(cur.body)) {
          for (const st of cur.body.statements) {
            if (ts.isReturnStatement(st) && st.expression)
              checkReturnExpr(st.expression, node, seenFns)
          }
        } else checkReturnExpr(cur.body, node, seenFns)
      }
      return
    }
    if (ts.isIdentifier(cur)) {
      if (seenFns.has(cur.text)) return
      const fn = fnDecls.get(cur.text)
      if (fn) {
        const next = new Set(seenFns)
        next.add(cur.text)
        checkReturnExpr(fn, node, next)
      }
      return
    }
    if (ts.isFunctionDeclaration(cur) && cur.body) {
      for (const st of cur.body.statements) {
        if (ts.isReturnStatement(st) && st.expression) checkReturnExpr(st.expression, node, seenFns)
      }
      return
    }
    if (ts.isConditionalExpression(cur)) {
      checkReturnExpr(cur.whenTrue, node, seenFns)
      checkReturnExpr(cur.whenFalse, node, seenFns)
      return
    }
    if (ts.isJsxElement(cur) || ts.isJsxSelfClosingElement(cur)) {
      const attrs = ts.isJsxElement(cur)
        ? cur.openingElement.attributes.properties
        : cur.attributes.properties
      for (const attr of attrs) {
        if (
          ts.isJsxAttribute(attr) &&
          propName(attr.name) === 'style' &&
          attr.initializer &&
          ts.isJsxExpression(attr.initializer)
        ) {
          checkStyleAttr(attr.initializer.expression, node)
        }
      }
      return
    }
    if (ts.isJsxFragment(cur)) {
      for (const child of cur.children) {
        if (ts.isJsxExpression(child) && child.expression)
          checkReturnExpr(child.expression, node, seenFns)
        else if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child))
          checkReturnExpr(child, node, seenFns)
      }
    }
  }

  function scan(node) {
    if (ts.isJsxAttribute(node) && propName(node.name) === 'ItemSeparatorComponent') {
      const init = node.initializer
      if (init && ts.isJsxExpression(init) && init.expression) {
        checkReturnExpr(init.expression, node)
      }
    }
    ts.forEachChild(node, scan)
  }
  scan(sf)
  return violations.sort((a, b) => a.line - b.line)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
