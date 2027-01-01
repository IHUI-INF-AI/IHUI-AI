// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * rn-page-wrapper-spacing.mjs — RN 页面「骨架 gut 之外不许再叠水平留白」结构判据(2026-12-16 第十三轮)
 *
 * 立因(李总「那得根治啊,不能再犯了啊」):排行榜 podiumRow 叠了 paddingHorizontal: sm-loose(10dp),
 * 与 PageFrame 的 gut=pagePadX(16dp) 叠成 26dp,前三甲左右比列表窄 20px。上一轮 R10 只认
 * 「固定顶部区」+ 样式名名单,名单漏登就看不见;更早的 R3~R9 只看页面级样式名与 `contentContainerStyle`,
 * 单行样式块(`searchRow: { paddingHorizontal: ... }`)也扫不到 —— 全仓实测还有 10 处同类叠层。
 *
 * 本轮把判据升级成结构式(用 TypeScript AST 读 JSX 真实嵌套,不认样式名):
 *   PageFrame 已给主滚动体 contentContainerStyle、固定顶部区每个子节点、非滚动分支统一 gut 后,
 *   从 <PageShell>/<PageFrame> 的直接子节点出发,沿「竖向流」一路往下穿:
 *     · 透明容器(无底色/描边/圆角/阴影,backgroundColor:'transparent' 不算面):只要自己带
 *       水平 padding/margin(padding / paddingHorizontal / paddingLeft/Right/Start/End /
 *       margin / marginHorizontal / marginLeft/Right/Start/End,0 与 'auto' 放行)→ 违规;
 *     · 遇到有面色块(卡片/按钮/输入框等)即停止:面内自带内距是卡片内部布局,不参与页面竖线;
 *     · 遇到横向容器(flexDirection 含 row)只判它自己(整行加内距就是 podiumRow 那类错),
 *       不再往下钻:行内子项之间的 marginLeft/Right 是行内间距,不是页面缩进;
 *     · 遇到竖向 ScrollView / FlatList 继续往下判;FlatList 的 renderItem / ListHeaderComponent /
 *       ListFooterComponent / ListEmptyComponent 同样判;主滚动体的 contentContainerStyle 由
 *       PageFrame 覆盖 paddingHorizontal,只判仍会生效的单边 paddingLeft/Right/Start/End;
 *     · PageShell.Header / PageHeader 内部是页头卡,不判;横向 ScrollView/FlatList 是页内横滑条,不判;
 *       <Text>/<Pressable>/图片等叶子元素不判。
 *
 * 单源:本文件是结构判据唯一实现;守门 scripts/check-rn-page-spacing-roles.mjs(R11)与
 * 回归测试 packages/app/tests/page-frame-wrapper-spacing.test.tsx 都 import 这里,禁止另写第二份。
 */
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
let ts = null
try {
  ts = require('typescript')
} catch {
  ts = null
}

/** 会改变水平尺寸/位置的盒属性(简写含水平方向)。0/'auto' 放行。 */
const WRAPPER_HORIZONTAL_PROPS = [
  'padding',
  'paddingHorizontal',
  'paddingLeft',
  'paddingRight',
  'paddingStart',
  'paddingEnd',
  'margin',
  'marginHorizontal',
  'marginLeft',
  'marginRight',
  'marginStart',
  'marginEnd',
]
/** 自带底色/描边/圆角/阴影即视为「有面色块」,面内内距不参与页面竖线。 */
const SURFACE_PROPS = new Set([
  'backgroundColor',
  'borderWidth',
  'borderColor',
  'borderTopColor',
  'borderBottomColor',
  'borderLeftColor',
  'borderRightColor',
  'borderRadius',
  'shadowColor',
  'shadowOpacity',
  'shadowRadius',
  'shadowOffset',
  'elevation',
])
/** 视作竖向流容器的元素:透明包装只可能是这些;按钮/文字等叶子不判。 */
const LAYOUT_TAGS = new Set([
  'View',
  'Animated.View',
  'KeyboardAvoidingView',
  'SafeAreaView',
  'KeyboardAware',
])
const SCROLL_TAGS = new Set(['ScrollView', 'FlatList', 'Animated.ScrollView', 'Animated.FlatList'])
const LEAF_TAGS = new Set(['Text', 'Pressable', 'TouchableOpacity', 'Image', 'Typography'])

/** 剥掉 `as const` / `satisfies ...` / 括号 / 非空断言,拿到真实表达式。 */
function unwrapExpression(e) {
  let cur = e
  while (
    cur &&
    (ts.isParenthesizedExpression(cur) ||
      ts.isAsExpression(cur) ||
      ts.isNonNullExpression(cur) ||
      ts.isTypeAssertionExpression(cur) ||
      (ts.isSatisfiesExpression && ts.isSatisfiesExpression(cur)))
  ) {
    cur = cur.expression
  }
  return cur
}

function propName(node) {
  if (!node) return null
  if (
    ts.isIdentifier(node) ||
    ts.isStringLiteral(node) ||
    ts.isNoSubstitutionTemplateLiteral(node)
  ) {
    return node.text
  }
  return null
}

function isZeroValue(text, prop) {
  const t = (text || '').trim()
  if (!t) return true
  if (/^['"]?(0|0px)['"]?$/.test(t)) return true
  if (
    (prop === 'marginLeft' ||
      prop === 'marginRight' ||
      prop === 'marginStart' ||
      prop === 'marginEnd' ||
      prop === 'marginHorizontal') &&
    /^['"]auto['"]$/.test(t)
  ) {
    return true
  }
  return false
}

function isTransparentColor(text) {
  const t = (text || '').trim()
  return /^['"](transparent|rgba?\([^)]*,\s*0(?:\.0+)?\s*\)|#00000000)['"]$/.test(t)
}

function isSurfaceSpread(text) {
  return /cardSurface|cardStyle|makeCard|\bcard\b|\bsurface\b/i.test(text || '')
}

/**
 * 判一个 Screen 源码里 PageShell/PageFrame 正文顶层透明包装容器自带水平留白的位置。
 * @param {string} source TSX 源码
 * @param {{ resolveSource?: (specifier: string) => string | null }} [options]
 *   可选:resolveSource 按 import 的相对说明符(specifier)回源码正文(2026-12-17 起用来穿透独立样式模块)。
 * @returns {{line:number, tag:string, detail:string}[]}
 */
export function pageFrameWrapperSpacingViolations(source, options = {}) {
  if (!ts) throw new Error('typescript 不可用,无法解析 TSX AST')
  if (typeof source !== 'string' || source.length === 0) return []
  if (!/<PageShell\b|<PageFrame\b/.test(source)) return []

  const sf = ts.createSourceFile(
    'Screen.tsx',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1

  /** 样式表:样式名 → { props: Map<属性名,{text,line}>, surface:boolean } */
  const styles = new Map()
  const collectStyleSheet = (rootSf, target, lineOfFn, overwrite) => {
    const visit = (node) => {
      if (
        ts.isCallExpression(node) &&
        /StyleSheet\.create$/.test(node.expression.getText(rootSf))
      ) {
        // 兼容 `StyleSheet.create({...} satisfies Record<string, ViewStyle>)` / `as const` 与括号包裹
        const arg = unwrapExpression(node.arguments[0])
        if (arg && ts.isObjectLiteralExpression(arg)) {
          for (const p of arg.properties) {
            if (!ts.isPropertyAssignment(p)) continue
            const nm = propName(p.name)
            if (!nm) continue
            if (!overwrite && target.has(nm)) continue
            const init = unwrapExpression(p.initializer)
            const set = { props: new Map(), surface: false }
            if (ts.isObjectLiteralExpression(init)) {
              for (const q of init.properties) {
                if (ts.isPropertyAssignment(q)) {
                  const qn = propName(q.name)
                  if (!qn) continue
                  const text = q.initializer.getText(rootSf)
                  if (SURFACE_PROPS.has(qn)) {
                    if (qn === 'backgroundColor' && isTransparentColor(text)) continue
                    if ((qn === 'borderWidth' || qn === 'borderRadius') && isZeroValue(text, qn))
                      continue
                    set.surface = true
                  }
                  const ln = lineOfFn(q.getStart(rootSf))
                  set.props.set(qn, { text, line: ln })
                } else if (
                  ts.isSpreadAssignment(q) &&
                  isSurfaceSpread(q.expression.getText(rootSf))
                ) {
                  set.surface = true
                }
              }
            }
            target.set(nm, set)
          }
        }
      }
      ts.forEachChild(node, visit)
    }
    visit(rootSf)
  }
  collectStyleSheet(sf, styles, lineOf, true)

  // 2026-12-17 补漏:页面把样式抽进独立模块(`*-styles.ts` 的 createXxxStyles)、(styles.field
  // 引用不在本文件)时,原判据只看本文件 StyleSheet.create ⇒ 导入样式全成盲区。实测漏网:
  // master 系列 7 屏自带 12dp 叠在骨架 16dp 上成 28dp、快捷笔记 4 处 12dp 同类叠层。
  // 现在只追踪本文件 `styles` 变量初始化式里真正调用到的那个导入绑定(如
  // `const styles = useMemo(() => createXxxStyles(tk, cs), [...])` → createXxxStyles 的说明符),
  // 让调用方给该模块源码(resolveSource);同页导入的无关样式模块(如只要一个调色板常量)
  // 不并进来,避免同名键(`scroll`/`header` 等)互相冒充造成误报。同名以本文件为准。
  if (typeof options.resolveSource === 'function') {
    const importBindings = new Map()
    for (const st of sf.statements) {
      if (!ts.isImportDeclaration(st)) continue
      const specNode = st.moduleSpecifier
      if (!specNode || !ts.isStringLiteral(specNode)) continue
      const spec = specNode.text
      if (!spec.startsWith('.')) continue
      const clause = st.importClause
      if (!clause) continue
      if (clause.name) importBindings.set(clause.name.text, spec)
      const nb = clause.namedBindings
      if (nb && ts.isNamespaceImport(nb)) importBindings.set(nb.name.text, spec)
      else if (nb && ts.isNamedImports(nb)) {
        for (const el of nb.elements) importBindings.set(el.name.text, spec)
      }
    }
    const styleSpecs = new Set()
    if (importBindings.has('styles')) styleSpecs.add(importBindings.get('styles'))
    for (const st of sf.statements) {
      if (!ts.isVariableStatement(st)) continue
      for (const decl of st.declarationList.declarations) {
        if (!ts.isIdentifier(decl.name) || decl.name.text !== 'styles' || !decl.initializer)
          continue
        const stack = [decl.initializer]
        let guard = 0
        while (stack.length > 0 && guard++ < 20000) {
          const n = stack.pop()
          if (ts.isIdentifier(n)) {
            const spec = importBindings.get(n.text)
            if (spec) styleSpecs.add(spec)
            continue
          }
          // 注意用块体 { stack.push(c) }:forEachChild 把回调返回的真值当"短路",箭头表达式返回的数字会截断遍历
          ts.forEachChild(n, (c) => {
            stack.push(c)
          })
        }
      }
    }
    for (const spec of styleSpecs) {
      let modSrc = null
      try {
        modSrc = options.resolveSource(spec)
      } catch {
        modSrc = null
      }
      if (typeof modSrc !== 'string' || modSrc.length === 0) continue
      const msf = ts.createSourceFile(
        spec.replace(/[\\/]/g, '_') + '.tsx',
        modSrc,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX,
      )
      const mlineOf = (pos) => msf.getLineAndCharacterOfPosition(pos).line + 1
      collectStyleSheet(msf, styles, mlineOf, false)
    }
  }

  /** 文件内局部渲染函数/JSX 变量表:`const renderX = () => <View/>`、`function renderX(){}`、`const x = <View/>`。
   *  页面把区块抽成 renderX() 或 {x} 再挂进 PageShell 时,仍要沿真实渲染结果往下一层层判。 */
  const localFns = new Map()
  const localVars = new Map()
  ;(function collectLocals(n) {
    if (ts.isFunctionDeclaration(n) && n.name && n.body) localFns.set(n.name.text, n)
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) {
      if (ts.isArrowFunction(n.initializer) || ts.isFunctionExpression(n.initializer))
        localFns.set(n.name.text, n.initializer)
      else localVars.set(n.name.text, n.initializer)
    }
    ts.forEachChild(n, collectLocals)
  })(sf)

  /** 取函数体里所有 ReturnStatement 表达式或一个表达式的 JSX 返回值(迭代遍历,避免深文件递归栈溢出)。 */
  function returnExprsOf(fn) {
    if (ts.isArrowFunction(fn) && !ts.isBlock(fn.body)) return [fn.body]
    const out = []
    const stack = [fn.body || fn]
    let guard = 0
    while (stack.length > 0 && guard++ < 200000) {
      const n = stack.pop()
      // 遇到嵌套函数不穿进去,避免把别的组件的 return 当成本函数的
      if (ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n))
        continue
      if (ts.isReturnStatement(n) && n.expression) out.push(n.expression)
      ts.forEachChild(n, (c) => stack.push(c))
    }
    return out
  }

  /** 解析 className(NativeWind)里的水平留白/面/横向/绝对定位信息;动态变量类名不解析。 */
  function resolveClassName(attr) {
    const out = { props: [], surface: false, row: false, absolute: false }
    if (!attr || !attr.initializer) return out
    const init = attr.initializer
    const texts = []
    if (ts.isStringLiteral(init)) texts.push(init.text)
    else if (ts.isJsxExpression(init) && init.expression) {
      const e = init.expression
      if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) texts.push(e.text)
      else if (ts.isTemplateExpression(e)) {
        for (const part of e.head.text ? [e.head.text] : []) texts.push(part)
        for (const span of e.templateSpans) if (span.literal.text) texts.push(span.literal.text)
      }
    }
    const scale = {
      0: 0,
      0.5: 2,
      1: 4,
      1.5: 6,
      2: 8,
      2.5: 10,
      3: 12,
      3.5: 14,
      4: 16,
      5: 20,
      6: 24,
      7: 28,
      8: 32,
      9: 36,
      10: 40,
      11: 44,
      12: 48,
      14: 56,
      16: 64,
    }
    for (const token of texts.join(' ').split(/\s+/)) {
      if (!token) continue
      const t = token.slice(token.lastIndexOf(':') + 1)
      if (/^(-)?(?:p|px|pl|pr|ps|pe|m|mx|ml|mr|ms|me)-(0|auto)$/.test(t)) continue
      const m = t.match(/^(-)?(p|px|pl|pr|ps|pe|m|mx|ml|mr|ms|me)-(\[[^\]]+\]|[\d.]+)$/)
      if (m) {
        const raw = m[3]
        const val = raw.startsWith('[') ? raw : scale[raw]
        if (val === 0 || val === '0' || val === '0px') continue
        out.props.push({ prop: `className(${t})`, text: t, line: 0 })
        continue
      }
      if (
        /^bg-(?!transparent$|gradient)/.test(t) ||
        (!/^border-0$/.test(t) && /^border($|-)/.test(t)) ||
        (!/^rounded-none$/.test(t) && /^rounded($|-)/.test(t)) ||
        (/^shadow($|-)/.test(t) && !/^shadow-none$/.test(t))
      ) {
        out.surface = true
      }
      if (/^flex-row(-reverse)?$/.test(t)) out.row = true
      if (/^(absolute|fixed)$/.test(t)) out.absolute = true
    }
    return out
  }

  /** 解析 style={...} 表达式:收集样式、是否有面、是否横向容器、以及命中的水平盒属性。 */
  function resolveStyle(expr) {
    const names = new Set()
    const props = []
    let surface = false
    let row = false
    let absolute = false
    const addStyle = (nm) => {
      names.add(nm)
      const s = styles.get(nm)
      if (!s) return
      if (s.surface) surface = true
      const fd = s.props.get('flexDirection')
      if (fd && /row/.test(fd.text)) row = true
      const pos = s.props.get('position')
      if (pos && /absolute|fixed/.test(pos.text)) absolute = true
      for (const [qn, info] of s.props) {
        if (qn === 'flexDirection' && /row/.test(info.text)) row = true
        if (!WRAPPER_HORIZONTAL_PROPS.includes(qn)) continue
        if (isZeroValue(info.text, qn)) continue
        props.push({ prop: qn, text: info.text, styleName: nm, line: info.line })
      }
    }
    const walk = (e) => {
      if (!e) return
      if (
        ts.isParenthesizedExpression(e) ||
        ts.isAsExpression(e) ||
        ts.isNonNullExpression(e) ||
        (ts.isSatisfiesExpression && ts.isSatisfiesExpression(e))
      ) {
        return walk(e.expression)
      }
      if (ts.isPropertyAccessExpression(e) && e.expression.getText(sf) === 'styles') {
        return addStyle(e.name.text)
      }
      if (
        ts.isElementAccessExpression(e) &&
        e.expression.getText(sf) === 'styles' &&
        e.argumentExpression &&
        ts.isStringLiteral(e.argumentExpression)
      ) {
        return addStyle(e.argumentExpression.text)
      }
      if (ts.isArrayLiteralExpression(e)) {
        for (const el of e.elements) walk(el)
        return
      }
      if (ts.isCallExpression(e) && isSurfaceSpread(e.expression.getText(sf))) {
        // cardSurface(tk) / cardSurfaceRaised(tokens, 'subtle') 这类卡片面工厂:整块是面
        surface = true
        return
      }
      if (ts.isConditionalExpression(e)) {
        walk(e.whenTrue)
        walk(e.whenFalse)
        return
      }
      if (
        ts.isBinaryExpression(e) &&
        [
          ts.SyntaxKind.AmpersandAmpersandToken,
          ts.SyntaxKind.BarBarToken,
          ts.SyntaxKind.QuestionQuestionToken,
        ].includes(e.operatorToken.kind)
      ) {
        walk(e.left)
        walk(e.right)
        return
      }
      if (ts.isObjectLiteralExpression(e)) {
        for (const p of e.properties) {
          if (ts.isPropertyAssignment(p)) {
            const qn = propName(p.name)
            if (!qn) continue
            const text = p.initializer.getText(sf)
            if (SURFACE_PROPS.has(qn)) {
              if (qn === 'backgroundColor' && isTransparentColor(text)) continue
              if ((qn === 'borderWidth' || qn === 'borderRadius') && isZeroValue(text, qn)) continue
              surface = true
            }
            if (qn === 'flexDirection' && /row/.test(text)) row = true
            if (qn === 'position' && /absolute|fixed/.test(text)) absolute = true
            if (WRAPPER_HORIZONTAL_PROPS.includes(qn) && !isZeroValue(text, qn)) {
              const ln = lineOf(p.getStart(sf))
              props.push({ prop: qn, text, inline: true, line: ln })
            }
          } else if (ts.isSpreadAssignment(p)) {
            const t = p.expression.getText(sf)
            if (isSurfaceSpread(t)) surface = true
            else if (ts.isObjectLiteralExpression(p.expression)) walk(p.expression)
          }
        }
      }
    }
    walk(expr)
    return { names, props, surface, row, absolute }
  }

  const tagOf = (el) =>
    ts.isJsxElement(el) ? el.openingElement.tagName.getText(sf) : el.tagName.getText(sf)
  const attrsOf = (el) => (ts.isJsxElement(el) ? el.openingElement.attributes : el.attributes)
  const getAttr = (attrs, name) => {
    for (const a of attrs.properties) {
      if (ts.isJsxAttribute(a) && a.name.getText(sf) === name) return a
    }
    return null
  }
  const attrExpr = (a) => {
    if (!a || !a.initializer) return null
    return ts.isJsxExpression(a.initializer) ? a.initializer.expression || null : null
  }

  /** 取 JSX 子节点(穿透 Fragment / 三元 / && / map 回调 / 局部 render 函数/JSX 变量),只看元素。 */
  function kids(node) {
    const out = []
    const seen = new Set()
    const pushExpr = (e, depth = 0) => {
      if (!e || depth > 6) return
      if (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isNonNullExpression(e))
        return pushExpr(e.expression, depth + 1)
      if (ts.isConditionalExpression(e)) {
        pushExpr(e.whenTrue, depth + 1)
        pushExpr(e.whenFalse, depth + 1)
        return
      }
      if (
        ts.isBinaryExpression(e) &&
        e.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
      ) {
        pushExpr(e.right, depth + 1)
        return
      }
      if (ts.isJsxElement(e) || ts.isJsxSelfClosingElement(e)) {
        out.push(e)
        return
      }
      if (ts.isJsxFragment(e)) {
        for (const c of e.children) pushNode(c)
        return
      }
      // {renderSearchBar()} 这类局部渲染函数:按真实返回的 JSX 展开
      if (ts.isCallExpression(e) && ts.isIdentifier(e.expression)) {
        const nm = e.expression.text
        const fn = localFns.get(nm)
        if (fn && !seen.has('fn:' + nm)) {
          seen.add('fn:' + nm)
          for (const re of returnExprsOf(fn)) pushExpr(re, depth + 1)
          seen.delete('fn:' + nm)
        }
        for (const a of e.arguments) {
          if (ts.isArrowFunction(a) || ts.isFunctionExpression(a)) {
            for (const re of returnExprsOf(a)) pushExpr(re, depth + 1)
          }
        }
        return
      }
      if (ts.isCallExpression(e)) {
        for (const a of e.arguments) {
          if (ts.isArrowFunction(a) || ts.isFunctionExpression(a)) {
            for (const re of returnExprsOf(a)) pushExpr(re, depth + 1)
          }
        }
        return
      }
      // {content} 这类局部 JSX 变量
      if (ts.isIdentifier(e)) {
        const init = localVars.get(e.text)
        if (init && !seen.has('var:' + e.text)) {
          seen.add('var:' + e.text)
          pushExpr(init, depth + 1)
          seen.delete('var:' + e.text)
        }
      }
    }
    const pushNode = (n) => {
      if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)) out.push(n)
      else if (ts.isJsxFragment(n)) for (const c of n.children) pushNode(c)
      else if (ts.isJsxExpression(n) && n.expression) pushExpr(n.expression)
    }
    if (ts.isJsxElement(node)) for (const c of node.children) pushNode(c)
    return out
  }

  /** 从表达式(箭头函数/条件/JSX)中取出最终渲染的顶层元素。 */
  function jsxFromExpr(expr) {
    const out = []
    const walk = (x) => {
      if (!x) return
      if (ts.isParenthesizedExpression(x) || ts.isAsExpression(x) || ts.isNonNullExpression(x))
        return walk(x.expression)
      if (ts.isArrowFunction(x) || ts.isFunctionExpression(x)) {
        const b = x.body
        if (ts.isBlock(b)) {
          for (const st of b.statements) if (ts.isReturnStatement(st)) walk(st.expression)
        } else walk(b)
        return
      }
      if (ts.isConditionalExpression(x)) {
        walk(x.whenTrue)
        walk(x.whenFalse)
        return
      }
      if (
        ts.isBinaryExpression(x) &&
        x.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
      ) {
        walk(x.right)
        return
      }
      if (ts.isJsxElement(x) || ts.isJsxSelfClosingElement(x)) {
        out.push(x)
        return
      }
      if (ts.isJsxFragment(x)) {
        for (const c of kids(x)) out.push(c)
        return
      }
      if (ts.isCallExpression(x)) {
        for (const a of x.arguments) walk(a)
      }
    }
    walk(expr)
    return out
  }

  const roots = []
  const findRoots = (n) => {
    if (ts.isJsxElement(n)) {
      const tn = n.openingElement.tagName.getText(sf)
      if (tn === 'PageShell' || tn === 'PageFrame') {
        roots.push(n)
        return
      }
    }
    ts.forEachChild(n, findRoots)
  }
  findRoots(sf)
  if (roots.length === 0) return []

  const violations = []
  const record = (el, tag, props) => {
    const ln = lineOf(el.getStart(sf))
    const active = props
    if (active.length === 0) return
    const detail = active
      .map((p) => `${p.prop}${p.styleName ? `(${p.styleName})` : ''}=${p.text}`)
      .join(', ')
    violations.push({ line: ln, tag, detail })
  }

  function checkElement(el, isMainScroll) {
    const tag = tagOf(el)
    if (tag === 'PageShell.Header' || tag === 'PageHeader') return
    if (LEAF_TAGS.has(tag)) return
    const attrs = attrsOf(el)
    const styleExpr = attrExpr(getAttr(attrs, 'style'))
    const info = styleExpr
      ? resolveStyle(styleExpr)
      : { names: new Set(), props: [], surface: false, row: false, absolute: false }
    // className 与 style 共用同一判据(NativeWind 下 className 的 px-4/p-3 一样会叠在 gut 上)
    const cls = resolveClassName(getAttr(attrs, 'className'))
    if (cls.surface) info.surface = true
    if (cls.row) info.row = true
    if (cls.absolute) info.absolute = true
    if (cls.props.length) info.props = [...info.props, ...cls.props]
    // 绝对定位浮层(遮罩/弹窗 overlay)自成一套视口内留白,不参与页面竖线判定
    if (info.absolute) return

    if (LAYOUT_TAGS.has(tag)) {
      if (info.surface) return
      record(el, tag, info.props)
      if (info.row) return
      for (const c of kids(el)) checkElement(c, false)
      return
    }

    if (SCROLL_TAGS.has(tag)) {
      if (!info.surface) record(el, tag, info.props)
      const horizontal = attrs.properties.some(
        (a) =>
          ts.isJsxAttribute(a) &&
          a.name.getText(sf) === 'horizontal' &&
          (!a.initializer || a.initializer.getText(sf) !== '{false}'),
      )
      if (horizontal) return
      const ccExpr = attrExpr(getAttr(attrs, 'contentContainerStyle'))
      if (ccExpr) {
        const ci = resolveStyle(ccExpr)
        if (!ci.surface) {
          // 主滚动体的 paddingHorizontal 会被 PageFrame 覆盖成 gut,只有单边属性仍生效;嵌套滚动体全部生效
          const live = ci.props.filter((p) =>
            isMainScroll
              ? ['paddingLeft', 'paddingRight', 'paddingStart', 'paddingEnd'].includes(p.prop)
              : true,
          )
          record(el, tag, live)
        }
      }
      const isList = tag === 'FlatList' || tag === 'Animated.FlatList'
      if (isList) {
        for (const an of [
          'renderItem',
          'ListHeaderComponent',
          'ListFooterComponent',
          'ListEmptyComponent',
        ]) {
          const ex = attrExpr(getAttr(attrs, an))
          if (!ex) continue
          for (const child of jsxFromExpr(ex)) {
            if (tagOf(child) === 'PageShell.Header') continue
            checkElement(child, false)
          }
        }
        return
      }
      for (const c of kids(el)) checkElement(c, false)
      return
    }

    // 自定义组件(含共享屏/卡片组件):看不到内部实现,不判也不往下钻
  }

  for (const root of roots) {
    for (const c of kids(root)) {
      if (tagOf(c) === 'PageShell.Header') continue
      checkElement(c, true)
    }
  }
  const seenViolations = new Set()
  return violations.filter((v) => {
    const key = `${v.line}|${v.tag}|${v.detail}`
    if (seenViolations.has(key)) return false
    seenViolations.add(key)
    return true
  })
}

/** 旧/辅助口径:只要违规行号。 */

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
