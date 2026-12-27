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
  isJsxAttribute,
  isJsxElement,
  isJsxOpeningElement,
  isJsxSelfClosingElement,
  type Node,
} from 'typescript'
import { describe, expect, it } from 'vitest'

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
const TAGS = new Set([
  'Button',
  'IconButton',
  'RowDeleteButton',
  'IconDeleteButton',
  'TapTarget',
  'button',
  'a',
  'Link',
])
const H6 = /(?<![\w-])h-6(?![\w-])/
const W6 = /(?<![\w-])w-6(?![\w-])/

function* sourceFiles(dir: string): Generator<string> {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.next') || SKIP_DIRS.has(entry.name)) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) yield* sourceFiles(full)
    else if (/\.(tsx|jsx)$/.test(entry.name) && !/\.(test|spec)\./.test(entry.name)) yield full
  }
}

describe('24×24 方形按钮尺寸令牌单一来源', () => {
  it('全 Web 不再有手写 h-6 w-6 的方形按钮容器', () => {
    const violations: string[] = []
    for (const file of sourceFiles(WEB_ROOT)) {
      const source = fs.readFileSync(file, 'utf8')
      if (!source.includes('h-6') || !source.includes('w-6')) continue
      const sf = createSourceFile(file, source, ScriptTarget.Latest, true, ScriptKind.TSX)
      const inspect = (node: Node) => {
        if (isJsxElement(node) || isJsxSelfClosingElement(node)) {
          const opening = isJsxElement(node) ? node.openingElement : node
          if (isJsxOpeningElement(opening) || isJsxSelfClosingElement(opening)) {
            const tag = opening.tagName.getText(sf)
            if (TAGS.has(tag)) {
              const clsAttr = opening.attributes.properties.find(
                (attr) => isJsxAttribute(attr) && attr.name.getText(sf) === 'className',
              )
              const cls =
                clsAttr && isJsxAttribute(clsAttr) && clsAttr.initializer
                  ? clsAttr.initializer.getText(sf)
                  : ''
              if (H6.test(cls) && W6.test(cls)) {
                const line = sf.getLineAndCharacterOfPosition(opening.getStart(sf)).line + 1
                const rel = path.relative(WEB_ROOT, file).replace(/\\/g, '/')
                violations.push(`${rel}:${line} <${tag}> ${cls.replace(/\s+/g, ' ').slice(0, 120)}`)
              }
            }
          }
        }
        forEachChild(node, inspect)
      }
      inspect(sf)
    }
    expect(violations).toEqual([])
  })
})
