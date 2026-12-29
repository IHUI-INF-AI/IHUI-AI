// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

/**
 * 旧 i18n 工具链收口回归：
 *   1) 仍在使用的入口统一指向 packages/i18n/messages/，不再访问已删除的 apps/web/messages；
 *   2) 官方写盘入口必须带语言包写锁与原子写；
 *   3) 付费批量翻译入口已退役，不发起网络请求、不读写文件，调用返回 exit 2；
 *   4) pre-deploy、dev-server 重启提醒与 guardian 失败提示均已迁移到新路径；
 *   5) 活跃文档与 scripts/README 索引不再指向已删除脚本或旧路径。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SCRIPTS_DIR = path.resolve(HERE, '..')
const ROOT = path.resolve(SCRIPTS_DIR, '..')
const read = (name) => fs.readFileSync(path.join(SCRIPTS_DIR, name), 'utf8')
const OLD_MESSAGE_PATH_RE = /apps\/(?:web|extension)\/messages/

test('旧工作流脚本统一迁移到 packages/i18n/messages，不残留已删除旧路径', () => {
  for (const name of [
    'apply-brand-glossary.mjs',
    'apply-i18n-translations.mjs',
    'export-untranslated-i18n.mjs',
    'verify-i18n.mjs',
    'guardian-runner.mjs',
    'check-i18n-keys.mjs',
    'scan-i18n-zh-residue.mjs',
    'fix-zh-tw-residue.mjs',
    'audit-i18n-unused-keys.mjs',
    'lib/i18n-message-faces.mjs',
  ]) {
    const src = read(name)
    assert.match(src, /packages\/i18n\/messages(?:\/|\b)/, `${name} 未指向新语言包目录`)
    assert.doesNotMatch(src, OLD_MESSAGE_PATH_RE, `${name} 仍引用已删除旧路径`)
  }

  for (const name of ['pre-deploy.mjs', 'check-messages-dev-restart.mjs']) {
    const src = read(name)
    assert.match(src, /packages\/i18n\/messages\//, `${name} 未指向新语言包目录`)
    assert.doesNotMatch(src, OLD_MESSAGE_PATH_RE, `${name} 仍引用已删除旧路径`)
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

test('活跃文档不再把开发者指向已删除的旧词包路径', () => {
  for (const rel of [
    'docs/I18N.md',
    'docs/FAQ.md',
    'docs/CONTRIBUTING.md',
    'docs/guardian-reference.md',
    'docs/AI_LEADERBOARD.md',
    'docs/engineering/readme-04-architecture-and-modules.md',
    'docs/marketing/en-launch-post.md',
    'docs/GATEKEEPERS.md',
    '.husky/README.md',
    'scripts/README.md',
    'README.md',
    'README.en.md',
    'README.ja.md',
    'README.ko.md',
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8')
    assert.doesNotMatch(src, OLD_MESSAGE_PATH_RE, `${rel} 仍引用已删除的旧词包路径`)
  }
})

test('活跃文档不再把日语残留门禁描述为 warn-only', () => {
  const targetLineRe =
    /scan-i18n-zh-residue(?:\.mjs)?\s+ja\b|第 2d 项.*scan-i18n-zh-residue|ja\.json.*(?:中文残留|中国語残留|중국어 잔류)/
  for (const rel of [
    '.husky/README.md',
    'docs/GATEKEEPERS.md',
    'docs/engineering/readme-04-architecture-and-modules.md',
    'scripts/README.md',
    'README.ja.md',
    'README.ko.md',
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8')
    for (const line of src.split(/\r?\n/)) {
      if (!targetLineRe.test(line)) continue
      assert.doesNotMatch(line, /warn-only|只 warn 不阻塞|始终 exit 0/, `${rel} 仍把 ja 残留门禁写成 warn-only: ${line}`)
    }
    assert.doesNotMatch(src, /所有汉字只 warn 不阻塞|纯残留仅警告/, `${rel} 仍残留旧日语门禁说明`)
  }
  for (const rel of [
    '.husky/README.md',
    'docs/GATEKEEPERS.md',
    'docs/engineering/readme-04-architecture-and-modules.md',
    'scripts/README.md',
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8')
    assert.match(src, /joyo|常用汉字表|常用漢字表/, `${rel} 未写明现行 ja joyo 判据`)
  }
})

test('活跃 i18n 脚本不再把 ja 残留检测写成 warnOnly 模式', () => {
  assert.doesNotMatch(
    read('i18n-diff.mjs'),
    /scan-i18n-zh-residue\.mjs\s+warnOnly/,
    'i18n-diff.mjs 仍把 ja 残留检测描述为 warnOnly',
  )
})

test('scripts/README i18n 索引中的脚本全部真实存在', () => {
  const readme = fs.readFileSync(path.join(SCRIPTS_DIR, 'README.md'), 'utf8')
  const start = readme.indexOf('## 一、i18n')
  const end = readme.indexOf('## 二、', start)
  assert.ok(start >= 0 && end > start, 'scripts/README.md 缺少 i18n 索引段')
  const section = readme.slice(start, end)
  const names = [...section.matchAll(/^\|\s*([a-zA-Z0-9_-]+\.(?:mjs|js|cjs))\s*\|/gm)].map(
    (m) => m[1],
  )
  assert.equal(names.length, 25, 'i18n 索引脚本数量变化时请同步更新表头与清单')
  for (const name of names) {
    assert.ok(fs.existsSync(path.join(SCRIPTS_DIR, name)), `scripts/README 索引指向不存在的脚本: ${name}`)
  }
})