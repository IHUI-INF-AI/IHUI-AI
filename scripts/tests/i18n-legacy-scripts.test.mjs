// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

/**
 * 旧 i18n 工具链收口回归：
 *   1) 仍在使用的旧入口统一指向 packages/i18n/messages/web，不再访问已删除的 apps/web/messages；
 *   2) 官方写盘入口必须带语言包写锁与原子写；
 *   3) 付费批量翻译入口已退役，不发起网络请求、不读写文件，调用返回 exit 2；
 *   4) pre-deploy 与 dev-server 重启提醒均已迁移到新语言包路径。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SCRIPTS_DIR = path.resolve(HERE, '..')
const read = (name) => fs.readFileSync(path.join(SCRIPTS_DIR, name), 'utf8')

test('旧工作流脚本统一迁移到 packages/i18n/messages/web，不残留已删除旧路径', () => {
  for (const name of [
    'apply-brand-glossary.mjs',
    'apply-i18n-translations.mjs',
    'export-untranslated-i18n.mjs',
  ]) {
    const src = read(name)
    assert.match(src, /packages\/i18n\/messages\/web/, `${name} 未指向新语言包目录`)
    assert.doesNotMatch(src, /apps\/web\/messages/, `${name} 仍引用已删除旧路径`)
  }

  for (const name of ['pre-deploy.mjs', 'check-messages-dev-restart.mjs']) {
    const src = read(name)
    assert.match(src, /packages\/i18n\/messages\//, `${name} 未指向新语言包目录`)
    assert.doesNotMatch(src, /apps\/web\/messages/, `${name} 仍引用已删除旧路径`)
  }
})

test('旧写盘入口接入写锁与原子写', () => {
  for (const name of ['apply-brand-glossary.mjs', 'apply-i18n-translations.mjs']) {
    const src = read(name)
    assert.match(src, /acquireI18nWriteLock\(/, `${name} 未接语言包写锁`)
    assert.match(src, /atomicWriteFileSync\(/, `${name} 未用原子写`)
  }
})

test('付费批量翻译入口已退役：无外部调用、exit 2、不写文件', () => {
  const src = read('translate-i18n-batch.mjs')
  assert.match(src, /process\.exit\(2\)/)
  assert.doesNotMatch(src, /STEPFUN_API_KEY|fetch\(|writeFileSync|from\s+['"]node:fs['"]/)
  const r = spawnSync(process.execPath, [path.join(SCRIPTS_DIR, 'translate-i18n-batch.mjs')], {
    cwd: SCRIPTS_DIR,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  })
  assert.equal(r.status, 2)
  assert.match(r.stderr, /已退役/)
})