// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

/**
 * shared 关键消息防并发旧工作区覆盖回归。
 *
 * 背景：2026-12-26 多次出现旧工作区整文件覆盖主线，把已修复的 shared 严格 ICU 消息、
 * 单花括号占位符与日文「中間」再次带回主线。这里直接读取仓库真实语言包钉住这几类回归，
 * 让单测在提交前就能点名，而不只依赖每日聚合门禁事后发现。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..', '..')
const LOCALES = ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']
const MSG_DIR = path.join(ROOT, 'packages', 'i18n', 'messages', 'shared')
const get = (obj, key) => key.split('.').reduce((cur, part) => (cur && typeof cur === 'object' ? cur[part] : undefined), obj)
const packs = Object.fromEntries(
  LOCALES.map((locale) => [locale, JSON.parse(fs.readFileSync(path.join(MSG_DIR, `${locale}.json`), 'utf8'))]),
)

async function loadIntlMessageFormat() {
  const pkgJson = path.join(ROOT, 'packages', 'i18n', 'package.json')
  const requireFromI18n = createRequire(pkgJson)
  const entry = requireFromI18n.resolve('intl-messageformat')
  const mod = await import(pathToFileURL(entry).href)
  return mod.IntlMessageFormat ?? mod.default?.IntlMessageFormat ?? mod.default
}

test('shared 关键消息全部符合严格 ICU 语法(防旧工作区覆盖回归)', async () => {
  const IntlMessageFormat = await loadIntlMessageFormat()
  const keys = [
    'chat.icuProbe.flowState',
    'chat.terminal.promptLabel',
    'chat.terminal.timeoutNoInput',
    'taskStatus.customActivity',
    'taskStatus.searchActivity',
    'taskStatus.thinkingActivity',
  ]
  for (const locale of LOCALES) {
    for (const key of keys) {
      const text = get(packs[locale], key)
      assert.equal(typeof text, 'string', `${locale} 缺少 ${key}`)
      assert.doesNotThrow(() => new IntlMessageFormat(text, locale), `${locale} ${key} 不是合法 ICU 消息`)
    }
  }
})

test('shared 简单占位符统一为单花括号(严格 ICU 口径)', () => {
  for (const locale of LOCALES) {
    const prompt = get(packs[locale], 'chat.terminal.promptLabel')
    const timeout = get(packs[locale], 'chat.terminal.timeoutNoInput')
    assert.match(prompt, /\{prompt\}/, `${locale} promptLabel 缺少单花括号占位符`)
    assert.doesNotMatch(prompt, /\{\{prompt\}\}/, `${locale} promptLabel 仍残留双花括号`)
    assert.match(timeout, /\{seconds\}/, `${locale} timeoutNoInput 缺少单花括号占位符`)
    assert.doesNotMatch(timeout, /\{\{seconds\}\}/, `${locale} timeoutNoInput 仍残留双花括号`)
  }
})

test('shared/ja 回滚确认说明不得混入简体「中间」', () => {
  const value = get(packs.ja, 'master.agentEditor.rollbackConfirmDesc')
  assert.equal(typeof value, 'string', 'shared/ja 缺少 master.agentEditor.rollbackConfirmDesc')
  assert.doesNotMatch(value, /中间/, 'shared/ja 仍混入简体「中间」')
  assert.match(value, /中間/, 'shared/ja 应使用日文「中間」')
})

test('每日 i18n 门禁工作流已挂载 shared 回归测试(防造好没装车)', () => {
  const workflow = fs.readFileSync(
    path.join(ROOT, '.github', 'workflows', 'i18n-dead-key-audit.yml'),
    'utf8',
  )
  const testBlock = workflow.slice(workflow.indexOf('node --test \\'))
  assert.ok(testBlock.length > 0, '工作流缺少 node --test 单测步骤')
  assert.match(testBlock, /scripts\/tests\/i18n-shared-regression\.test\.mjs/)
})