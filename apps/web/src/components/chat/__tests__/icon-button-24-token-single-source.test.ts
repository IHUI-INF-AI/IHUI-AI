// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

// 回归锁:全 Web 的 24×24 方形按钮统一走 Button 的 icon-3xs 尺寸档(24×24 容器 + 14px 图标),
// 禁止再在 className 里手写 h-6 w-6 绕开共享尺寸令牌(单一真相源 = design-tokens/icon-button.ts)。
import * as fs from 'node:fs'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  ScriptKind,
  ScriptTarget,
  createSourceFile,
  forEachChild,
  isIdentifier,
  isJsxAttribute,
  isJsxElement,
  isJsxExpression,
  isJsxOpeningElement,
  isJsxSelfClosingElement,
  isVariableDeclaration,
  type Node,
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
  'public',
  'scripts',
  '.turbo',
])
const H6 = /(?<![\w-])h-6(?![\w-])/
const W6 = /(?<![\w-])w-6(?![\w-])/
const HAND_PADDED_ICON_BUTTON = /(?<![\w-])p-(?:1(?:\.5)?|2)(?![\w.-])/
const ICON_GLYPH_24 = /(?<![\w-])h-6(?![\w-])/
const INTERACTION_ATTRS = new Set([
  'onClick',
  'onKeyDown',
  'onKeyUp',
  'onPointerDown',
  'onPointerUp',
  'onMouseDown',
  'onTouchStart',
  'onPress',
  'href',
  'tabIndex',
])

function* sourceFiles(dir: string): Generator<string> {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.next') || SKIP_DIRS.has(entry.name)) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) yield* sourceFiles(full)
    else if (/\.(tsx|jsx)$/.test(entry.name) && !/\.(test|spec)\./.test(entry.name)) yield full
  }
}

function inspectIconChildren(
  node: Node,
  sf: ReturnType<typeof createSourceFile>,
): { icons: number; text: boolean } {
  const combine = (parts: { icons: number; text: boolean }[]) => ({
    icons: parts.reduce((sum, part) => sum + part.icons, 0),
    text: parts.some((part) => part.text),
  })
  const one = (child: Node): { icons: number; text: boolean } => {
    if (child.getText(sf).trim() === '') return { icons: 0, text: false }
    if (isJsxElement(child) || isJsxSelfClosingElement(child)) {
      const opening = isJsxElement(child) ? child.openingElement : child
      const tag = opening.tagName.getText(sf)
      if (tag === 'span' || tag === 'div') {
        return isJsxElement(child) ? combine(child.children.map(one)) : { icons: 0, text: false }
      }
      if (tag === 'Loading' || tag === 'svg' || /Icon|Glyph/.test(tag) || /^[A-Z]/.test(tag)) {
        return { icons: 1, text: false }
      }
      return { icons: 0, text: true }
    }
    if (isJsxExpression(child)) {
      const inner = child.getText(sf).trim().replace(/^\{|\}$/g, '').trim()
      return {
        icons: inner.includes('<') ? 1 : 0,
        text: !!inner && !/^\/\*/.test(inner) && !/^(true|false|null|undefined)$/.test(inner),
      }
    }
    if (child.getText(sf).includes('<')) return { icons: 1, text: false }
    if (/['"`]/.test(child.getText(sf))) return { icons: 0, text: true }
    return { icons: 0, text: false }
  }
  if (!isJsxElement(node)) return { icons: 0, text: false }
  const parts: { icons: number; text: boolean }[] = []
  for (const child of node.children) {
    const text = child.getText(sf)
    if (isJsxElement(child) || isJsxSelfClosingElement(child)) parts.push(one(child))
    else if (text.includes('?')) {
      const branches = text.split('?').slice(1)
      const iconCounts = branches.map((branch) =>
        branch.includes('<') || /Icon|Glyph|<[A-Z]/.test(branch) ? 1 : 0,
      )
      const textBranch = branches.some((branch) =>
        /['"`]|\bt\(/.test(branch.replace(/<[^>]*>/g, '')),
      )
      parts.push({ icons: Math.max(...iconCounts), text: textBranch })
    } else if (text.includes('<')) parts.push(one(child))
    else if (/^\{[\s\S]*\}$/.test(text.trim())) {
      const inner = text.trim().slice(1, -1).trim()
      parts.push({
        icons: 0,
        text: !(!inner || /^\/\*/.test(inner) || /^(true|false|null|undefined)$/.test(inner)),
      })
    } else if (text.trim()) parts.push({ icons: 0, text: true })
  }
  return combine(parts)
}

function collectSizeConstants(sf: ReturnType<typeof createSourceFile>): Map<string, string> {
  const constants = new Map<string, string>()
  const visit = (node: Node) => {
    if (
      isVariableDeclaration(node) &&
      isIdentifier(node.name) &&
      node.initializer &&
      (node.initializer.getText(sf).includes('h-6') ||
        node.initializer.getText(sf).includes('w-6') ||
        HAND_PADDED_ICON_BUTTON.test(node.initializer.getText(sf)))
    ) {
      constants.set(node.name.text, node.initializer.getText(sf))
    }
    forEachChild(node, visit)
  }
  visit(sf)
  return constants
}

function expandClassText(raw: string, constants: Map<string, string>, depth = 0): string {
  if (depth > 2) return raw
  let out = raw
  for (const [name, value] of constants) {
    const re = new RegExp(`(?<![\\w$])${name.replace(/[$]/g, '\\$&')}(?![\\w$])`, 'g')
    if (re.test(out)) out = out.replace(re, `(${expandClassText(value, constants, depth + 1)})`)
  }
  return out
}

describe('24×24 方形按钮尺寸令牌单一来源', () => {
  it('全 Web 不再有手写 h-6 w-6 的可交互方形按钮容器(含原生标签、自定义组件与类名常量)', () => {
    const violations: string[] = []
    for (const file of sourceFiles(WEB_ROOT)) {
      const source = fs.readFileSync(file, 'utf8')
      if (!source.includes('h-6') || !source.includes('w-6')) continue
      const sf = createSourceFile(file, source, ScriptTarget.Latest, true, ScriptKind.TSX)
      const constants = collectSizeConstants(sf)
      const inspect = (node: Node) => {
        if (isJsxElement(node) || isJsxSelfClosingElement(node)) {
          const opening = isJsxElement(node) ? node.openingElement : node
          if (isJsxOpeningElement(opening) || isJsxSelfClosingElement(opening)) {
            const tag = opening.tagName.getText(sf)
            const attrs = opening.attributes.properties.filter(isJsxAttribute)
            const attrsByName = new Map(attrs.map((attr) => [attr.name.getText(sf), attr]))
            const clsAttr = attrsByName.get('className')
            const rawCls = clsAttr && clsAttr.initializer ? clsAttr.initializer.getText(sf) : ''
            const cls = expandClassText(rawCls, constants)
            const role = attrsByName.get('role')?.initializer?.getText(sf) ?? ''
            const interactive =
              /Button$/.test(tag) ||
              tag === 'button' ||
              tag === 'a' ||
              tag === 'Link' ||
              tag === 'TapTarget' ||
              Array.from(attrsByName.keys()).some((name) => INTERACTION_ATTRS.has(name)) ||
              /button|link|menuitem/i.test(role) ||
              /cursor-pointer|cursor-grab/.test(cls)
            if (interactive && H6.test(cls) && W6.test(cls)) {
              const line = sf.getLineAndCharacterOfPosition(opening.getStart(sf)).line + 1
              const rel = path.relative(WEB_ROOT, file).replace(/\\/g, '/')
              violations.push(`${rel}:${line} <${tag}> ${cls.replace(/\s+/g, ' ').slice(0, 120)}`)
            }
          }
        }
        forEachChild(node, inspect)
      }
      inspect(sf)
    }
    expect(violations).toEqual([])
  })

  it('全 Web 不再用 p-1 / p-1.5 / p-2 内边距手写图标按钮尺寸(统一走 icon-3xs / icon-2xs / icon-sm)', () => {
    const violations: string[] = []
    for (const file of sourceFiles(WEB_ROOT)) {
      const source = fs.readFileSync(file, 'utf8')
      if (!HAND_PADDED_ICON_BUTTON.test(source)) continue
      const sf = createSourceFile(file, source, ScriptTarget.Latest, true, ScriptKind.TSX)
      const constants = collectSizeConstants(sf)
      const inspect = (node: Node) => {
        if (isJsxElement(node) || isJsxSelfClosingElement(node)) {
          const opening = isJsxElement(node) ? node.openingElement : node
          const tag = opening.tagName.getText(sf)
          const attrs = opening.attributes.properties.filter(isJsxAttribute)
          const attrsByName = new Map(attrs.map((attr) => [attr.name.getText(sf), attr]))
          const rawCls = attrsByName.get('className')?.initializer?.getText(sf) ?? ''
          const cls = expandClassText(rawCls, constants)
          const isCandidateTag =
            tag === 'TapTarget' ||
            tag === 'button' ||
            tag === 'a' ||
            tag === 'Link' ||
            tag === 'IconDeleteButton' ||
            tag === 'Button'
          if (
            isCandidateTag &&
            HAND_PADDED_ICON_BUTTON.test(cls) &&
            !/\bw-full\b|\bflex-1\b/.test(cls)
          ) {
            const childText = isJsxElement(node)
              ? node.children.map((child) => child.getText(sf)).join(' ')
              : ''
            const iconOnly =
              tag === 'IconDeleteButton' || inspectIconChildren(node, sf).icons === 1
            const textChildren = isJsxElement(node)
              ? inspectIconChildren(node, sf).text
              : false
            if (iconOnly && !textChildren && !ICON_GLYPH_24.test(childText)) {
              const line = sf.getLineAndCharacterOfPosition(opening.getStart(sf)).line + 1
              const rel = path.relative(WEB_ROOT, file).replace(/\\/g, '/')
              violations.push(`${rel}:${line} <${tag}> ${cls.replace(/\s+/g, ' ').slice(0, 120)}`)
            }
          }
        }
        forEachChild(node, inspect)
      }
      inspect(sf)
    }
    expect(violations).toEqual([])
  })

  it('CloseButton 的 24px 档复用同一张图标按钮尺寸表(24×24 容器 + 14px 图标)', () => {
    const compact = closeButtonBaseClass('3xs')
    expect(compact).toMatch(H6)
    expect(compact).toMatch(W6)
    expect(closeButtonIconClass('3xs')).toBe('h-3.5 w-3.5')
    expect(iconButtonClasses('compact')).toMatch(H6)
    expect(iconButtonClasses('compact')).toMatch(W6)
    expect(ICON_BUTTON_SIZES['3xs']).toEqual({
      box: 'h-6 w-6',
      icon: 'h-3.5 w-3.5',
      svg: '[&_svg]:size-3.5',
    })
    expect(closeButtonBaseClass()).toContain('h-8 w-8')
    expect(closeButtonIconClass()).toBe('h-4 w-4')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
