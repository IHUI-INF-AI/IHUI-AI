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
  isJsxOpeningElement,
  isJsxSelfClosingElement,
  isVariableDeclaration,
  type Node,
} from 'typescript'
import { describe, expect, it } from 'vitest'
import { closeButtonBaseClass, closeButtonIconClass } from '@ihui/design-tokens'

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

function collectSizeConstants(sf: ReturnType<typeof createSourceFile>): Map<string, string> {
  const constants = new Map<string, string>()
  const visit = (node: Node) => {
    if (
      isVariableDeclaration(node) &&
      isIdentifier(node.name) &&
      node.initializer &&
      (node.initializer.getText(sf).includes('h-6') || node.initializer.getText(sf).includes('w-6'))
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

  it('CloseButton 的 24px 档复用同一张图标按钮尺寸表(24×24 容器 + 14px 图标)', () => {
    const compact = closeButtonBaseClass('3xs')
    expect(compact).toMatch(H6)
    expect(compact).toMatch(W6)
    expect(closeButtonIconClass('3xs')).toBe('h-3.5 w-3.5')
    expect(closeButtonBaseClass()).toContain('h-8 w-8')
    expect(closeButtonIconClass()).toBe('h-4 w-4')
  })
})
