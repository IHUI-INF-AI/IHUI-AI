// 中文截断文字顶部裁切扫描器(单一判据;守门脚本、回归测试与构建前置共用)。
//
// 根因:leading-none 把 line-height 压到 1(小于中文字形的自然行盒),同一元素或其祖先再叠加
// truncate / overflow-hidden / line-clamp 时,overflow:hidden 会把中文笔画顶部裁掉。
// 本扫描器只判「可机械判定」的三型:
//   R1 同一 JSX 元素同时带 leading-none 与截断类;
//   R2 JSX 元素带 leading-none,其后代截断文本元素继承了这条行高;
//   R3 类名字符串/常量同时包含 leading-none 与截断类(含跨文件导入的公共类名常量)。
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

export const SCAN_ROOTS = [
  'apps/web/src',
  'apps/web/app',
  'apps/extension/entrypoints',
  'apps/miniapp-taro/src',
  'packages/ui-react/src',
  'packages/ui-native/src',
  'packages/shared/src',
  'packages/app/src',
  'packages/design-tokens/src',
]

/** 生成物/测试面不做源码扫描(离线壳是抓取快照,由线上源码修复后重抓收敛)。 */
export const EXCLUDED_PATH_RE =
  /(?:^|\/)(?:__tests__|tests|e2e|node_modules|\.next|dist|build|coverage)\/|\.(?:test|spec)\.(?:ts|tsx|js|jsx)$|^apps\/desktop\/src-tauri\/offline\//

export const SOURCE_EXT_RE = /\.(tsx?|jsx?)$/
const TSX_EXT_RE = /\.(jsx?|tsx)$/

export const LEADING_NONE_RE = /leading-none(?![A-Za-z0-9_-])/
export const CLIP_TOKEN_RE =
  /\b(?:truncate|overflow-hidden|overflow-x-hidden|overflow-clip|line-clamp-\d+|text-ellipsis|ihui-ellipsis)\b/

function collectStrings(node) {
  let out = ''
  const visit = (n) => {
    if (!n) return
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      out += ` ${n.text}`
    } else if (ts.isTemplateExpression(n)) {
      out += ` ${n.head.text}`
      for (const span of n.templateSpans) out += ` ${span.literal.text}`
    } else {
      ts.forEachChild(n, visit)
    }
  }
  visit(node)
  return out
}

function parseSource(rel, source) {
  const kind = TSX_EXT_RE.test(rel) ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  return ts.createSourceFile(rel, source, ts.ScriptTarget.Latest, true, kind)
}

/**
 * 收集本文件导出的、含 leading-none 的字符串常量(供跨文件解析 className 引用)。
 * @param {string} rel
 * @param {string} source
 * @returns {Map<string, string>} 常量名 → 拼接后的类名文本
 */
export function collectExportedClassConstants(rel, source) {
  const sf = parseSource(rel, source)
  const out = new Map()
  const visit = (node) => {
    if (ts.isVariableStatement(node)) {
      const exported = node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
      if (exported) {
        for (const decl of node.declarationList.declarations) {
          if (ts.isIdentifier(decl.name) && decl.initializer) {
            const text = collectStrings(decl.initializer)
            if (LEADING_NONE_RE.test(text)) out.set(decl.name.text, text)
          }
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return out
}

/**
 * 扫描单份源码文本,返回违规数组。
 * @param {string} rel 仓库相对路径
 * @param {string} source 源码文本
 * @param {{externalConstants?: Map<string, string>}} [opts] 跨文件解析到的含 leading-none 常量
 * @returns {Array<{line:number, rule:'R1'|'R2'|'R3', detail:string}>}
 */
export function scanTextGlyphClipSource(rel, source, opts = {}) {
  if (!SOURCE_EXT_RE.test(rel)) return []
  const sf = parseSource(rel, source)
  const externalConstants = opts.externalConstants ?? new Map()
  const rawConsts = new Map()

  const gather = (node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      rawConsts.set(node.name.text, node.initializer)
    }
    ts.forEachChild(node, gather)
  }
  gather(sf)

  const constCache = new Map()
  const resolving = new Set()
  const resolveIdentifier = (name) => {
    if (externalConstants.has(name)) return externalConstants.get(name)
    if (constCache.has(name)) return constCache.get(name)
    if (!rawConsts.has(name) || resolving.has(name)) return ''
    resolving.add(name)
    const text = resolveExpression(rawConsts.get(name))
    resolving.delete(name)
    constCache.set(name, text)
    return text
  }
  const resolveExpression = (expr) => {
    let out = collectStrings(expr)
    const walk = (n) => {
      if (!n) return
      if (ts.isIdentifier(n)) {
        const isPropertyName =
          (ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) ||
          (ts.isPropertyAssignment(n.parent) && n.parent.name === n)
        if (!isPropertyName) {
          const t = resolveIdentifier(n.text)
          if (t) out += ` ${t}`
        }
      }
      ts.forEachChild(n, walk)
    }
    walk(expr)
    return out
  }

  const attrText = (attr) => {
    if (!attr.initializer) return ''
    if (ts.isStringLiteral(attr.initializer)) return attr.initializer.text
    return resolveExpression(attr.initializer)
  }

  const classNameOf = (opening) => {
    let text = ''
    for (const attr of opening.attributes.properties) {
      if (ts.isJsxAttribute(attr) && /^(className|class)$/.test(attr.name.getText(sf))) {
        text += ` ${attrText(attr)}`
      }
    }
    return text.replace(/\s+/g, ' ').trim()
  }

  const hasTextContent = (element) => {
    if (!ts.isJsxElement(element)) return false
    for (const child of element.children) {
      if (ts.isJsxText(child) && child.getText(sf).trim()) return true
      if (ts.isJsxExpression(child) && child.expression) return true
      if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child) || ts.isJsxFragment(child)) {
        return true
      }
    }
    return false
  }

  const violations = []
  const seen = new Set()
  const report = (node, rule, detail) => {
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf))
    const key = `${line + 1}:${rule}`
    if (seen.has(key)) return
    seen.add(key)
    violations.push({
      line: line + 1,
      rule,
      detail: detail.replace(/\s+/g, ' ').trim().slice(0, 220),
    })
  }

  const visit = (node) => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const opening = ts.isJsxElement(node) ? node.openingElement : node
      const tag = opening.tagName.getText(sf)
      const cls = classNameOf(opening)
      const lead = LEADING_NONE_RE.test(cls)
      const clip = CLIP_TOKEN_RE.test(cls)
      if (lead && clip) {
        report(opening, 'R1', `<${tag}> ${cls}`)
      }
      if (lead && ts.isJsxElement(node)) {
        let descendant = ''
        const scanChildren = (children) => {
          for (const child of children) {
            if (descendant) return
            if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child)) {
              const childOpening = ts.isJsxElement(child) ? child.openingElement : child
              const childCls = classNameOf(childOpening)
              if (CLIP_TOKEN_RE.test(childCls) && hasTextContent(child)) {
                descendant = `<${childOpening.tagName.getText(sf)}> ${childCls}`
                return
              }
              if (ts.isJsxElement(child)) scanChildren(child.children)
            } else if (ts.isJsxExpression(child) && child.expression) {
              const scanExpr = (expr) => {
                if (descendant) return
                ts.forEachChild(expr, (sub) => {
                  if (ts.isJsxElement(sub) || ts.isJsxSelfClosingElement(sub)) {
                    scanChildren([sub])
                  } else if (ts.isJsxFragment(sub)) {
                    scanChildren(sub.children)
                  } else {
                    scanExpr(sub)
                  }
                })
              }
              scanExpr(child.expression)
            } else if (ts.isJsxFragment(child)) {
              scanChildren(child.children)
            }
          }
        }
        scanChildren(node.children)
        if (descendant) {
          report(opening, 'R2', `<${tag}> ${cls} >> ${descendant}`)
        }
      }
    } else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      // JSX className 已在元素级判过;这里专抓类名常量/普通字符串同时含两类的写法。
      let inClassAttr = false
      let cur = node.parent
      for (let i = 0; i < 4 && cur; i += 1) {
        if (ts.isJsxAttribute(cur) && /^(className|class)$/.test(cur.name.getText(sf))) {
          inClassAttr = true
          break
        }
        cur = cur.parent
      }
      if (!inClassAttr && LEADING_NONE_RE.test(node.text) && CLIP_TOKEN_RE.test(node.text)) {
        report(node, 'R3', node.text)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return violations.sort((a, b) => a.line - b.line)
}

const SKIP_DIRS = new Set([
  'node_modules',
  '.next',
  'dist',
  'build',
  '.turbo',
  'coverage',
  '__snapshots__',
])

/**
 * 扫工作区磁盘文件(测试与 `--worktree` 人工逃生舱共用):
 * 两遍收集跨文件导出的 leading-none 常量,再对含这些常量的消费文件判 R1/R2/R3。
 * @param {string} repoRoot
 * @param {{ withMeta?: boolean }} [options]
 * @returns {Array<{file:string,line:number,rule:'R1'|'R2'|'R3',detail:string}> | {files:number, violations:Array<{file:string,line:number,rule:'R1'|'R2'|'R3',detail:string}>}}
 */
export function scanTextGlyphClipWorktree(repoRoot, options = {}) {
  const allFiles = []
  const walk = (absDir) => {
    if (!fs.existsSync(absDir)) return
    for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) walk(path.join(absDir, entry.name))
        continue
      }
      if (!SOURCE_EXT_RE.test(entry.name)) continue
      const abs = path.join(absDir, entry.name)
      const rel = path.relative(repoRoot, abs).split(path.sep).join('/')
      if (EXCLUDED_PATH_RE.test(rel)) continue
      allFiles.push({ rel, abs })
    }
  }
  for (const root of SCAN_ROOTS) walk(path.join(repoRoot, root))
  if (allFiles.length === 0) return options.withMeta ? { files: 0, violations: [] } : []
  const contents = new Map()
  for (const { rel, abs } of allFiles) {
    try {
      contents.set(rel, fs.readFileSync(abs, 'utf8'))
    } catch {
      // 读不到的单文件留给调用方按人工场景处理;不把空内容当通过判据
    }
  }
  const externalConstants = new Map()
  for (const [rel, source] of contents) {
    if (!source.includes('leading-none')) continue
    for (const [name, text] of collectExportedClassConstants(rel, source)) {
      externalConstants.set(name, text)
    }
  }
  const violations = []
  for (const [rel, source] of contents) {
    const candidate =
      source.includes('leading-none') ||
      [...externalConstants.keys()].some((name) => source.includes(name))
    if (!candidate) continue
    for (const v of scanTextGlyphClipSource(rel, source, { externalConstants })) {
      violations.push({ file: rel, ...v })
    }
  }
  return options.withMeta ? { files: contents.size, violations } : violations
}

export const __test__ = { collectStrings, parseSource }
