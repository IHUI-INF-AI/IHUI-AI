// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序宿主骨架分析共用的 TSX AST 小工具（单一真相源）。
 *
 * miniapp-shell-form.mjs 与 miniapp-shell-worklist.mjs 曾各抄一份
 * parseTsx / unwrapParens / findExportedComponent / returnRoots（逐字或等价），
 * 两份一起演进必然漂移：一处改了"根"的判定、另一处没改，同一页面就会在
 * "是否薄壳"与"开标签数"两个判据上得到不同答案。现统一到这里。
 */
import ts from 'typescript'

/** 把页面正文解析成 TSX 源文件（解析失败由调用方 try/catch 折成不可判定）。 */
export function parseTsx(text) {
  return ts.createSourceFile(
    'page.tsx',
    String(text ?? ''),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
}

/**
 * `return (<View/>)` 的表达式在 TS AST 里是 ParenthesizedExpression；不剥皮会丢掉
 * "这是根"的标记，根容器高度/背景基准豁免随之失效（实测会把根 View 计成业务节点）。
 * 这里只剥括号，不改任何判据。
 */
export function unwrapParens(n) {
  let cur = n
  while (cur && ts.isParenthesizedExpression(cur)) cur = cur.expression
  return cur
}

/** 找页面默认导出的组件声明（函数声明 / 变量声明 / 直接表达式）。 */
export function findExportedComponent(sf) {
  const decls = new Map()
  for (const st of sf.statements) {
    if (ts.isFunctionDeclaration(st) && st.name) decls.set(st.name.text, st)
    if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) {
        if (ts.isIdentifier(d.name)) decls.set(d.name.text, d)
      }
    }
  }
  for (const st of sf.statements) {
    if (!ts.isExportAssignment(st)) continue
    const ex = st.expression
    if (ts.isIdentifier(ex)) return decls.get(ex.text) ?? null
    return ex
  }
  for (const st of sf.statements) {
    if (!st.modifiers) continue
    const has = (k) => st.modifiers.some((m) => m.kind === k)
    if (has(ts.SyntaxKind.ExportKeyword) && has(ts.SyntaxKind.DefaultKeyword)) return st
  }
  return null
}

/** 组件体内所有 return 表达式（剥括号），嵌套函数里的 return 不计入。 */
export function returnRoots(comp) {
  const out = []
  if (!comp) return out
  const body = ts.isVariableDeclaration(comp) ? comp.initializer : comp.body
  if (!body) return out
  if (!ts.isBlock(body)) {
    out.push(unwrapParens(body))
    return out
  }
  const walk = (n) => {
    if (ts.isFunctionLike(n)) return // 组件体内的嵌套函数(render prop/回调)不并入 return 树
    if (ts.isReturnStatement(n) && n.expression) out.push(unwrapParens(n.expression))
    ts.forEachChild(n, walk)
  }
  walk(body)
  return out
}
