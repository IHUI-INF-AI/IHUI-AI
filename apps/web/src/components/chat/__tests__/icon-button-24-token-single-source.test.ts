// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

// 回归锁:全 Web 图标按钮统一走 Button 的 icon-* 共享尺寸档(24/28/32/36/40),
// 禁止再在 className / 类名常量 / 裸标签 / Button asChild 里手写固定宽高与内边距绕开
// 单一真相源(packages/design-tokens/src/icon-button.ts + @ihui/ui-react Button size="icon-*")。
import * as fs from 'node:fs'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  ScriptKind,
  ScriptTarget,
  createSourceFile,
  forEachChild,
  isBinaryExpression,
  isCallExpression,
  isConditionalExpression,
  isIdentifier,
  isImportDeclaration,
  isJsxAttribute,
  isJsxElement,
  isJsxExpression,
  isJsxFragment,
  isJsxSelfClosingElement,
  isJsxText,
  isNamedImports,
  isNumericLiteral,
  isParenthesizedExpression,
  isPropertyAccessExpression,
  isStringLiteral,
  isTemplateExpression,
  isNoSubstitutionTemplateLiteral,
  isAsExpression,
  isNonNullExpression,
  isVariableDeclaration,
  SyntaxKind,
  type Node,
  type SourceFile,
} from 'typescript'
import { describe, expect, it } from 'vitest'
import {
  ICON_BUTTON_SIZES,
  closeButtonBaseClass,
  closeButtonIconClass,
  iconButtonClasses,
} from '@ihui/design-tokens'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const WEB_ROOT = path.resolve(HERE, '../../../..')
const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'coverage',
  'e2e',
  'tests',
  '__tests__',
  'public',
  'scripts',
  '.turbo',
])

const ICON_SIZE_ATTR = /^['"]?icon(?:-(?:3xs|2xs|xs|sm|lg|xl))?['"]?$/
function isIconSizeValue(raw: string): boolean {
  const trimmed = raw.trim()
  if (ICON_SIZE_ATTR.test(trimmed)) return true
  // 允许在两个合法 icon-* 尺寸之间做响应式选择(如 compact ? 'icon-xs' : 'icon')
  const literals = trimmed.match(/'[^']*'|"[^"]*"/g)
  return literals !== null && literals.length > 0 && literals.every((literal) => ICON_SIZE_ATTR.test(literal))
}
const RAW_ICON_TAGS = new Set(['button', 'a', 'Link', 'TapTarget', 'summary', 'motion.button'])
const CLICK_ATTRS = new Set([
  'onClick',
  'onKeyDown',
  'onKeyUp',
  'onPointerDown',
  'onPointerUp',
  'onMouseDown',
  'onTouchStart',
  'onPress',
])
const FIXED_BOX_OR_PADDING =
  /(?<![\w-])(?:(?:[a-z-]+|\[[^\]]+\]|data-\[[^\]]+\]):)*(?:h|w|p|px|py|pt|pb|pl|pr)-(?:auto|full|\[[^\]]+\]|[0-9.]+)(?![\w-])/
const SHARED_SIZE_TOKEN =
  /iconButtonClasses|ICON_BUTTON_(?:SIZES|SIZE|BASE_CLASS)|icon-(?:3xs|2xs|xs|sm|lg|xl)\b|\bicon\b/
const ALLOWED_NON_BUTTON_CONTROLS: readonly RegExp[] = [
  /^app\/\(main\)\/admin\/users\/UserDialog\.tsx Button /, // 头像上传遮罩层(absolute inset-0 整层,不是图标按钮)
  /^app\/\(main\)\/learn\/me\/my-resources\/page\.tsx Link /, // 资源封面媒体链接(整块渐变封面,不是按钮容器)
  /^app\/\(main\)\/remote\/components\/remote-mobile-rail\.tsx Button /, // 远程移动轨竖向把手 / 收起条
  /^src\/components\/ai\/ai-side-panel\.tsx TapTarget /, // 桌面端可拖拽 AI 悬浮球(48/56 触控 FAB)
  /^src\/components\/ai\/progress-sections\/overview-section\.tsx div /, // 16px 复制摘要微型动作
  /^src\/components\/chat\/mobile-voice-fab\.tsx Button /, // 手机语音悬浮球(48px FAB)
  /^src\/components\/ide\/status-bar\.tsx Button /, // IDE 状态栏 12px 内联状态项
  /^src\/components\/media\/office-preview\.tsx Button /, // Office 批注编号定位点(16px pin)
  /^app\/\(main\)\/news\/ai-news\/components\/LeaderboardFrontier\.tsx TapTarget /, // 折线图 SVG 数据点(非按钮)
  /^app\/\(main\)\/tools\/exchange-rates\/history-chart\.tsx TapTarget /, // 汇率历史图 role=img 交互容器
  /^src\/components\/ai\/memory-graph-panel\.tsx TapTarget /, // 记忆图谱 SVG 节点
  /^src\/components\/ai\/swarm-topology-view\.tsx TapTarget /, // 智能体拓扑 SVG 节点
  /^src\/components\/sidebar\/SidebarHeader\.tsx TapTarget /, // 侧栏品牌 Logo 链接
]
const ALLOWED_BUTTON_CLASS_OVERRIDES: readonly RegExp[] = [
  /^app\/\(main\)\/remote\/components\/remote-mobile-rail\.tsx:/, // 远程移动轨竖向把手 / 收起条
  /^src\/components\/sidebar\/SidebarHeader\.tsx:/, // 120–135px 窄侧栏把折叠钮横向槽位压到 24px 的响应式例外
]

function* sourceFiles(dir: string): Generator<string> {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.next') || SKIP_DIRS.has(entry.name)) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) yield* sourceFiles(full)
    else if (/\.(tsx|jsx)$/.test(entry.name) && !/\.(test|spec)\./.test(entry.name)) yield full
  }
}

function relPath(file: string): string {
  return path.relative(WEB_ROOT, file).replace(/\\/g, '/')
}

function lineOf(sf: SourceFile, node: Node): number {
  return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
}

function stripComments(raw: string): string {
  return raw.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ')
}

function collectIconNames(sf: SourceFile): Set<string> {
  const names = new Set<string>()
  for (const statement of sf.statements) {
    if (
      isImportDeclaration(statement) &&
      isStringLiteral(statement.moduleSpecifier) &&
      statement.moduleSpecifier.text === 'lucide-react' &&
      statement.importClause?.namedBindings &&
      isNamedImports(statement.importClause.namedBindings)
    ) {
      for (const element of statement.importClause.namedBindings.elements) {
        names.add(element.name.text)
      }
    }
  }
  return names
}

function collectClassConstants(sf: SourceFile): Map<string, string> {
  const constants = new Map<string, string>()
  const collectString = (key: string, init: Node | undefined) => {
    if (!init) return
    const text = init.getText(sf)
    if (/['"`]/.test(text) && FIXED_BOX_OR_PADDING.test(text)) constants.set(key, text)
  }
  const visit = (node: Node) => {
    if (isVariableDeclaration(node) && isIdentifier(node.name) && node.initializer) {
      const init = node.initializer
      if (init.kind === SyntaxKind.ObjectLiteralExpression) {
        const props = (init as { properties?: readonly Node[] }).properties ?? []
        for (const prop of props) {
          if (prop.kind !== SyntaxKind.PropertyAssignment) continue
          const assignment = prop as { name?: Node; initializer?: Node }
          if (!assignment.name) continue
          if (isIdentifier(assignment.name) || isStringLiteral(assignment.name)) {
            collectString(`${node.name.text}.${assignment.name.text}`, assignment.initializer)
          }
        }
      } else {
        collectString(node.name.text, init)
      }
    }
    forEachChild(node, visit)
  }
  visit(sf)
  return constants
}

function expandClassText(raw: string, constants: Map<string, string>, depth = 0): string {
  if (depth > 2) return raw
  let out = raw
  const names = [...constants.keys()].sort((a, b) => b.length - a.length)
  for (const name of names) {
    const value = constants.get(name) ?? ''
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const re = new RegExp(`(?<![\\w$])${escaped}(?![\\w$.:])`, 'g')
    if (re.test(out)) out = out.replace(re, `(${expandClassText(value, constants, depth + 1)})`)
  }
  return out
}

function getAttrs(opening: Node, sf: SourceFile): Map<string, string> {
  const attrs = new Map<string, string>()
  if (!('attributes' in opening)) return attrs
  const props = (opening as { attributes: { properties: unknown } }).attributes.properties as Node[]
  for (const prop of props) {
    if (!isJsxAttribute(prop)) continue
    const key = prop.name.getText(sf)
    let value = ''
    if (prop.initializer) {
      const init = prop.initializer
      if (isStringLiteral(init)) value = init.text
      else
        value = init
          .getText(sf)
          .replace(/^\{|\}$/g, '')
          .trim()
    }
    attrs.set(key, value)
  }
  return attrs
}

function classTextOf(
  attrs: Map<string, string>,
  constants: Map<string, string>,
): string {
  const raw = attrs.get('className') ?? attrs.get('class') ?? ''
  const expanded = expandClassText(raw, constants)
  // quotes are only around literal pieces; remove them so class tokens stay searchable
  const stripped = stripComments(expanded).replace(/['"`]/g, ' ')
  return stripped.replace(/\s+/g, ' ').trim()
}

interface IconInfo {
  icons: number
  text: boolean
  detail: string
}

function inspectChildren(
  children: readonly Node[],
  sf: SourceFile,
  iconNames: Set<string>,
): IconInfo {
  let icons = 0
  let text = false
  const details: string[] = []
  const isIconTag = (tag: string) =>
    iconNames.has(tag) || tag === 'Loading' || /icon|glyph|logo/i.test(tag)

  const visitExpr = (expr: Node | undefined) => {
    if (!expr) return
    if (isParenthesizedExpression(expr) || isAsExpression(expr) || isNonNullExpression(expr)) {
      visitExpr(expr.expression)
      return
    }
    if (isJsxElement(expr) || isJsxSelfClosingElement(expr) || isJsxFragment(expr)) {
      add(expr)
      return
    }
    if (isConditionalExpression(expr)) {
      visitExpr(expr.whenTrue)
      visitExpr(expr.whenFalse)
      return
    }
    if (
      isBinaryExpression(expr) &&
      (expr.operatorToken.kind === SyntaxKind.AmpersandAmpersandToken ||
        expr.operatorToken.kind === SyntaxKind.BarBarToken ||
        expr.operatorToken.kind === SyntaxKind.QuestionQuestionToken)
    ) {
      visitExpr(expr.right)
      return
    }
    if (isStringLiteral(expr) || isNoSubstitutionTemplateLiteral(expr)) {
      if (expr.text.trim()) {
        text = true
        details.push('S')
      }
      return
    }
    if (isTemplateExpression(expr)) {
      const raw = expr.getText(sf).replace(/[`$]/g, '').trim()
      if (raw) {
        text = true
        details.push('S')
      }
      return
    }
    if (isNumericLiteral(expr)) {
      text = true
      details.push('N')
      return
    }
    if (isIdentifier(expr)) {
      if (isIconTag(expr.text)) {
        icons++
        details.push(`I:${expr.text}`)
      } else {
        text = true
        details.push(`V:${expr.text}`)
      }
      return
    }
    if (isCallExpression(expr)) {
      const name = expr.expression.getText(sf)
      if (/icon|glyph/i.test(name)) {
        icons++
        details.push(`I:${name}`)
      } else {
        text = true
        details.push('C')
      }
      return
    }
    if (isPropertyAccessExpression(expr)) {
      const name = expr.getText(sf)
      if (/icon|glyph/i.test(name)) {
        icons++
        details.push(`I:${name}`)
      } else {
        text = true
        details.push('P')
      }
      return
    }
    if (
      expr.kind === SyntaxKind.ArrayLiteralExpression ||
      expr.kind === SyntaxKind.ObjectLiteralExpression
    ) {
      return
    }
    let foundJsx = false
    const scan = (inner: Node) => {
      if (isJsxElement(inner) || isJsxSelfClosingElement(inner) || isJsxFragment(inner)) {
        add(inner)
        foundJsx = true
        return
      }
      forEachChild(inner, scan)
    }
    scan(expr)
    if (!foundJsx) {
      text = true
      details.push('U')
    }
  }

  const add = (child: Node) => {
    if (isJsxText(child)) {
      if (child.getText(sf).trim()) {
        text = true
        details.push('T')
      }
      return
    }
    if (isJsxExpression(child)) {
      visitExpr(child.expression)
      return
    }
    if (isJsxElement(child) || isJsxSelfClosingElement(child)) {
      const opening = isJsxElement(child) ? child.openingElement : child
      const tag = opening.tagName.getText(sf)
      const childAttrs = getAttrs(opening, sf)
      const childClass = childAttrs.get('className') ?? ''
      // 条件类名(如 compact ? 'sr-only' : undefined)只在部分视图隐藏文字,不按纯图标按钮判
      if (/sr-only/.test(childClass) && !/[?:]/.test(childClass)) return
      if (tag === 'span' || tag === 'div' || tag === 'Fragment' || tag === 'motion.span') {
        if (isJsxElement(child)) child.children.forEach(add)
        return
      }
      if (
        /^(?:svg|path|circle|rect|line|polyline|polygon|g|defs|linearGradient|stop|clipPath|ellipse|use|mask)$/.test(
          tag,
        )
      ) {
        icons++
        details.push(`I:${tag}`)
        return
      }
      if (/^[A-Z]/.test(tag)) {
        if (isIconTag(tag)) {
          icons++
          details.push(`I:${tag}`)
          return
        }
        if (isJsxElement(child) && child.children.length > 0) {
          child.children.forEach(add)
          return
        }
        text = true
        details.push(`C:${tag}`)
        return
      }
      text = true
      details.push(`X:${tag}`)
      return
    }
    if (isJsxFragment(child)) child.children.forEach(add)
  }

  children.forEach(add)
  return { icons, text, detail: details.join(',') }
}

function inspectIconOnly(
  node: Node,
  sf: SourceFile,
  iconNames: Set<string>,
  asChild: boolean,
): IconInfo {
  if (!isJsxElement(node)) return { icons: 0, text: false, detail: '' }
  if (asChild) {
    const child = node.children.find((item) => isJsxElement(item) || isJsxSelfClosingElement(item))
    if (!child) return { icons: 0, text: false, detail: '' }
    if (isJsxSelfClosingElement(child)) return { icons: 0, text: false, detail: '' }
    return inspectChildren(child.children, sf, iconNames)
  }
  return inspectChildren(node.children, sf, iconNames)
}

function isAllowed(rel: string, tag: string): boolean {
  const key = `${rel} ${tag} `
  return ALLOWED_NON_BUTTON_CONTROLS.some((pattern) => pattern.test(key))
}

function scanIconButtons(): string[] {
  const violations: string[] = []
  for (const file of sourceFiles(WEB_ROOT)) {
    const source = fs.readFileSync(file, 'utf8')
    if (!/Button|button|TapTarget|Link|<a\b/.test(source)) continue
    const sf = createSourceFile(file, source, ScriptTarget.Latest, true, ScriptKind.TSX)
    const iconNames = collectIconNames(sf)
    const constants = collectClassConstants(sf)
    const rel = relPath(file)

    const visit = (node: Node) => {
      if (isJsxElement(node) || isJsxSelfClosingElement(node)) {
        const opening = isJsxElement(node) ? node.openingElement : node
        const tag = opening.tagName.getText(sf)
        if (['NativeSelect', 'select', 'input', 'textarea', 'option', 'form'].includes(tag)) {
          forEachChild(node, visit)
          return
        }
        const attrs = getAttrs(opening, sf)
        const cls = classTextOf(attrs, constants)
        const role = (attrs.get('role') ?? '').trim()
        const isButton = tag === 'Button'
        const isRawIconTag = RAW_ICON_TAGS.has(tag)
        const isRoleButton =
          (tag === 'span' || tag === 'div') &&
          (role === 'button' || Array.from(attrs.keys()).some((name) => CLICK_ATTRS.has(name)))
        if (isButton || isRawIconTag || isRoleButton) {
          const asChild = isButton && attrs.has('asChild')
          const info = inspectIconOnly(node, sf, iconNames, asChild)
          const iconOnly = info.icons > 0 && !info.text && !/sr-only/.test(cls)
          if (iconOnly) {
            const location = `${rel}:${lineOf(sf, opening)}`
            if (!isAllowed(rel, tag)) {
              if (isButton) {
                const size = (attrs.get('size') ?? '').trim()
                if (!isIconSizeValue(size) || FIXED_BOX_OR_PADDING.test(cls)) {
                  violations.push(
                    `${location} <Button size="${size}"> ${cls.slice(0, 120)} [${info.detail}]`,
                  )
                }
              } else if (isRawIconTag) {
                const combined = `${cls} ${attrs.get('size') ?? ''}`
                if (!SHARED_SIZE_TOKEN.test(combined)) {
                  violations.push(`${location} <${tag}> ${cls.slice(0, 120)} [${info.detail}]`)
                }
              } else if (FIXED_BOX_OR_PADDING.test(cls) && !SHARED_SIZE_TOKEN.test(cls)) {
                violations.push(
                  `${location} <${tag} role="button"> ${cls.slice(0, 120)} [${info.detail}]`,
                )
              }
            }
            if (!isRoleButton || tag === 'div' || tag === 'span') {
              // 交互图标容器内部不再继续拆(避免把 Button asChild 内的 Link 误判为裸标签)
              return
            }
          }
          if (isButton) return
        }
      }
      forEachChild(node, visit)
    }
    visit(sf)
  }
  return violations
}

function scanIconSizeClassOverrides(): string[] {
  const violations: string[] = []
  for (const file of sourceFiles(WEB_ROOT)) {
    const source = fs.readFileSync(file, 'utf8')
    if (!source.includes('icon-')) continue
    const sf = createSourceFile(file, source, ScriptTarget.Latest, true, ScriptKind.TSX)
    const constants = collectClassConstants(sf)
    const rel = relPath(file)
    if (ALLOWED_BUTTON_CLASS_OVERRIDES.some((pattern) => pattern.test(`${rel}:`))) continue
    const visit = (node: Node) => {
      if (isJsxElement(node) || isJsxSelfClosingElement(node)) {
        const opening = isJsxElement(node) ? node.openingElement : node
        if (opening.tagName.getText(sf) === 'Button') {
          const attrs = getAttrs(opening, sf)
          const size = (attrs.get('size') ?? '').trim()
          const cls = classTextOf(attrs, constants)
          if (isIconSizeValue(size) && FIXED_BOX_OR_PADDING.test(cls)) {
            violations.push(
              `${rel}:${lineOf(sf, opening)} <Button size="${size}"> ${cls.slice(0, 120)}`,
            )
          }
        }
      }
      forEachChild(node, visit)
    }
    visit(sf)
  }
  return violations
}

describe('图标按钮尺寸令牌单一来源', () => {
  it('全 Web 图标按钮统一走 Button 的 icon-* 尺寸档(覆盖裸标签、Button asChild、图标变量与类名常量)', () => {
    expect(scanIconButtons()).toEqual([])
  })

  it('Button 使用 icon-* 尺寸档时不得在 className 再写死 h/w/p 覆盖并存档令牌尺寸', () => {
    expect(scanIconSizeClassOverrides()).toEqual([])
  })

  it('全 Web 不再新增 IconButton 调用(统一走 Button size="icon-*")', () => {
    const violations: string[] = []
    for (const file of sourceFiles(WEB_ROOT)) {
      const source = fs.readFileSync(file, 'utf8')
      if (!source.includes('<IconButton')) continue
      const sf = createSourceFile(file, source, ScriptTarget.Latest, true, ScriptKind.TSX)
      const visit = (node: Node) => {
        if (isJsxElement(node) || isJsxSelfClosingElement(node)) {
          const opening = isJsxElement(node) ? node.openingElement : node
          if (opening.tagName.getText(sf) === 'IconButton') {
            violations.push(`${relPath(file)}:${lineOf(sf, opening)} <IconButton>`)
          }
        }
        forEachChild(node, visit)
      }
      visit(sf)
    }
    expect(violations).toEqual([])
  })

  it('共享尺寸令牌表高度收编为 28/32/36/40 四档(旧名已收编删除),CloseButton 复用同表', () => {
    expect(ICON_BUTTON_SIZES).toEqual({
      xs: { box: 'h-7 w-7', icon: 'h-4 w-4', svg: '' },
      sm: { box: 'h-8 w-8', icon: 'h-4 w-4', svg: '' },
      lg: { box: 'h-9 w-9', icon: 'h-4 w-4', svg: '' },
      xl: { box: 'h-10 w-10', icon: 'h-5 w-5', svg: '[&_svg]:size-5' },
    })
    expect(closeButtonBaseClass('xs')).toMatch(/(?<![\w-])h-7(?![\w-])/)
    expect(closeButtonBaseClass('xs')).toMatch(/(?<![\w-])w-7(?![\w-])/)
    expect(closeButtonIconClass('xs')).toBe('h-4 w-4')
    expect(iconButtonClasses('xs')).toMatch(/(?<![\w-])h-7(?![\w-])/)
    expect(iconButtonClasses('xs')).toMatch(/(?<![\w-])w-7(?![\w-])/)
    expect(closeButtonBaseClass()).toContain('h-8 w-8')
    expect(closeButtonIconClass()).toBe('h-4 w-4')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
