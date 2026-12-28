// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * miniapp-shell-ast 单一真相源的接线锁。
 *
 * 立因：miniapp-shell-form.mjs 与 miniapp-shell-worklist.mjs 曾各抄一份
 * parseTsx / unwrapParens / findExportedComponent / returnRoots。同一页面在
 * "是否薄壳"与"开标签数"两个判据上会因两份副本漂移给出不同答案。本测试钉住：
 * ① 两个 lib 不再保留本地定义；② 都从同一模块引入；③ 抽掉的函数行为不变。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

import {
  findExportedComponent,
  parseTsx,
  returnRoots,
  unwrapParens,
} from '../lib/miniapp-shell-ast.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const FORMS = [
  join(ROOT, 'scripts', 'lib', 'miniapp-shell-form.mjs'),
  join(ROOT, 'scripts', 'lib', 'miniapp-shell-worklist.mjs'),
]

test('A1 两个 lib 不再各留一份 AST 小工具', () => {
  for (const file of FORMS) {
    const src = readFileSync(file, 'utf8')
    for (const name of ['parseTsx', 'unwrapParens', 'findExportedComponent', 'returnRoots']) {
      assert.ok(
        !new RegExp(`function\\s+${name}\\s*\\(`).test(src),
        `${file.split(/[\\/]/).pop()} 仍有本地 ${name} 定义`,
      )
    }
  }
})

test('A2 两个 lib 都从 miniapp-shell-ast 引入', () => {
  for (const file of FORMS) {
    const src = readFileSync(file, 'utf8')
    assert.match(src, /from '\.\/miniapp-shell-ast\.mjs'/, `${file} 未接共享 AST 模块`)
  }
})

test('A3 unwrapParens 只剥括号、不改节点', () => {
  const sf = parseTsx('const a = (((1)))\n')
  const decl = sf.statements[0].declarationList.declarations[0]
  const inner = unwrapParens(decl.initializer)
  assert.equal(inner.kind, ts.SyntaxKind.NumericLiteral)
  assert.equal(inner.text, '1')
})

test('A4 returnRoots 剥掉根括号且不并入嵌套函数里的 return', () => {
  const sf = parseTsx(`
import { View, Text } from '@tarojs/components'
export default function Page() {
  const renderRow = () => {
    return <Text>row</Text>
  }
  return (<View className="page">{renderRow()}</View>)
}
`)
  const comp = findExportedComponent(sf)
  assert.ok(comp, '应找到默认导出组件')
  const roots = returnRoots(comp)
  assert.equal(roots.length, 1, '嵌套函数里的 return 不得并入根集合')
  const root = roots[0]
  assert.ok(ts.isJsxElement(root), '根应为 JSX 元素')
  assert.equal(root.openingElement.tagName.getText(), 'View')
})

test('A5 export default 标识符能回溯到函数声明', () => {
  const sf = parseTsx(`
import { View } from '@tarojs/components'
function Page() {
  return <View />
}
export default Page
`)
  const comp = findExportedComponent(sf)
  assert.ok(comp && ts.isFunctionDeclaration(comp), '应回溯到 FunctionDeclaration')
  assert.equal(comp.name.text, 'Page')
  assert.equal(returnRoots(comp).length, 1)
})

test('A6 直接导出表达式时按表达式返回', () => {
  const sf = parseTsx(`
import { View } from '@tarojs/components'
function Page() {
  return <View />
}
export default () => <View />
`)
  const comp = findExportedComponent(sf)
  assert.ok(comp && ts.isArrowFunction(comp), '应为箭头函数表达式')
  const roots = returnRoots(comp)
  assert.equal(roots.length, 1)
  assert.ok(ts.isJsxSelfClosingElement(roots[0]))
})
