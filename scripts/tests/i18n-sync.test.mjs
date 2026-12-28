// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { mkScratch, rmScratch } from '../lib/scratch-dir.mjs'
import {
  entryLocales,
  ledgerTargetView,
  loadLedger,
  saveLedger,
  setLedgerTarget,
  sourceHash,
} from '../lib/i18n-source-ledger.mjs'
import {
  buildReuseIndex,
  loadAllMessages,
  lookupReuse,
  placeholderSignature,
} from '../lib/i18n-reuse-index.mjs'
import {
  applyReuseToPending,
  buildLedgerKeys,
  collectPending,
  detectOrphanKeys,
  isSafeReuse,
  isUntranslated,
  pruneOrphanKeys,
  scopeLedgerKeys,
  validateTranslation,
} from '../lib/i18n-sync-core.mjs'
import { collectIcuErrors, compareIcuErrors } from '../check-i18n-icu-syntax.mjs'
import { deleteNested } from '../lib/i18n-tree.mjs'
import { translateWithPool } from '../i18n-sync.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(HERE, '..', '..')
const SYNC_SCRIPT = path.join(REPO_ROOT, 'scripts', 'i18n-sync.mjs')
const ADD_KEYS_SCRIPT = path.join(REPO_ROOT, 'scripts', 'i18n-add-keys.mjs')

function writeMsg(root, target, lang, obj) {
  const dir = path.join(root, 'packages', 'i18n', 'messages', target)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, `${lang}.json`), JSON.stringify(obj, null, 2) + '\n', 'utf8')
}

function makeWebFixture(root) {
  writeMsg(root, 'web', 'zh-CN', {
    ns: { same: '确定', missing: '新功能', other: '另一项' },
  })
  const en = { ns: { same: 'OK', other: 'Another' } }
  const ja = { ns: { same: 'OK', missing: 'OK', other: 'OK' } }
  const ko = { ns: { same: 'OK', missing: 'OK', other: 'OK' } }
  const tw = { ns: { same: '確認', missing: '新功能', other: '另一項' } }
  writeMsg(root, 'web', 'en', en)
  writeMsg(root, 'web', 'ja', ja)
  writeMsg(root, 'web', 'ko', ko)
  writeMsg(root, 'web', 'zh-TW', tw)
  writeMsg(root, 'shared', 'zh-CN', { ns: { missing: '新功能' } })
  writeMsg(root, 'shared', 'en', { ns: { missing: 'New feature' } })
  writeMsg(root, 'shared', 'ja', { ns: { missing: '新機能' } })
  writeMsg(root, 'shared', 'ko', { ns: { missing: '새 기능' } })
  writeMsg(root, 'shared', 'zh-TW', { ns: { missing: '新功能' } })
}

test('账本：16 位源文哈希与紧凑语种编码可往返', () => {
  const h = sourceHash('保存')
  assert.equal(h.length, 16)
  assert.equal(h, sourceHash('保存'))
  assert.notEqual(h, sourceHash('保存 '))
  assert.deepEqual([...entryLocales({ h })].sort(), ['en', 'ja', 'ko', 'zh-TW'].sort())
  assert.deepEqual([...entryLocales({ h, s: '' })], [])
  assert.deepEqual([...entryLocales({ h, s: 'en,ko' })].sort(), ['en', 'ko'])
  const root = mkScratch('ihui-i18n-ledger-')
  try {
    const ledger = { version: 1, targets: {} }
    setLedgerTarget(ledger, 'web', { k: { h, s: 'en' } })
    saveLedger(root, ledger)
    const loaded = loadLedger(root)
    assert.equal(ledgerTargetView(loaded, 'web').k.h, h)
    assert.equal(ledgerTargetView(loaded, 'web').k.s, 'en')
    const emptyRoot = mkScratch('ihui-i18n-ledger-empty-')
    try {
      assert.equal(loadLedger(emptyRoot).targets.web, undefined)
    } finally {
      rmScratch(emptyRoot)
    }
  } finally {
    rmScratch(root)
  }
})

test('复用索引：同源唯一译文可复用，冲突/中文占位/占位符不一致不复用', () => {
  const messages = {
    web: {
      'zh-CN': { a: '保存', b: '冲突项', c: '未翻译', d: '你好 {name}', e: '版本 {v}', f: 'API' },
      en: {
        a: 'Save',
        b: 'Conflict A',
        c: '未翻译',
        d: 'Hello {name}',
        e: 'Version {wrong}',
        f: 'API',
      },
      ja: {
        a: '保存する',
        b: 'Conflict B',
        c: '未翻译',
        d: 'Hello {name}',
        e: 'Version {v}',
        f: 'API',
      },
      ko: {
        a: '저장',
        b: 'Conflict A',
        c: '未翻译',
        d: 'Hello {name}',
        e: 'Version {v}',
        f: 'API',
      },
      'zh-TW': { a: '儲存', b: '衝突', c: '未翻译', d: '你好 {name}', e: '版本 {v}', f: 'API' },
    },
    shared: {
      'zh-CN': { b: '冲突项' },
      en: { b: 'Conflict X' },
      ja: { b: 'Conflict Y' },
      ko: { b: 'Conflict Z' },
      'zh-TW': { b: '衝突二' },
    },
  }
  const index = buildReuseIndex(messages)
  assert.equal(lookupReuse(index, 'en', '保存'), 'Save')
  assert.equal(lookupReuse(index, 'en', '冲突项'), null) // 同语种多译文冲突
  assert.equal(lookupReuse(index, 'en', '未翻译'), null) // 中文占位跳过
  assert.equal(lookupReuse(index, 'en', '你好 {name}'), 'Hello {name}')
  assert.equal(lookupReuse(index, 'en', '版本 {v}'), null) // 占位符不一致跳过
  assert.equal(lookupReuse(index, 'ko', 'API'), 'API')
  assert.equal(isSafeReuse('en', '保存', 'Save'), true)
  assert.equal(isSafeReuse('en', '保存', '保存'), false)
  assert.equal(placeholderSignature('{n, plural, one {#} other {#}}'), null)
  assert.equal(placeholderSignature('你好 {name}'), 'name')
  assert.equal(placeholderSignature('你好 {{name}}'), 'name')
})

test('待译判定：缺键/中文占位/源文变更与命名空间过滤', () => {
  const messages = {
    'zh-CN': { ns: { a: '保存', b: '未翻译', c: '旧源文' }, other: { x: '别处' } },
    en: { ns: { b: '未翻译', c: 'Old source' }, other: { x: 'Elsewhere' } },
    ja: { ns: { a: '保存', b: '未翻译', c: '旧訳' }, other: { x: '別処' } },
    ko: { ns: { a: '저장', b: '未翻译', c: '이전' }, other: { x: '다른 곳' } },
    'zh-TW': { ns: { a: '儲存', b: '未翻译', c: '舊譯' }, other: { x: '別處' } },
  }
  const ledgerKeys = {
    'ns.a': { h: sourceHash('保存') },
    'ns.b': { h: sourceHash('未翻译') },
    'ns.c': { h: sourceHash('源文已改') }, // 与当前“旧源文”哈希不同 ⇒ stale
    'other.x': { h: sourceHash('别处') },
  }
  const result = collectPending({ target: 'web', messages, ledgerKeys, prefix: 'ns' })
  const types = result.items.map((it) => `${it.locale}:${it.key}:${it.type}`).sort()
  assert.ok(types.includes('en:ns.a:missing'))
  assert.ok(types.includes('en:ns.b:untranslated'))
  assert.ok(types.includes('en:ns.c:stale'))
  assert.ok(types.includes('ja:ns.c:stale'))
  assert.ok(types.includes('ko:ns.a:stale') === false) // 保存/저장 已有译文且源文未变
  assert.equal(
    result.items.some((it) => it.key.startsWith('other.')),
    false,
  )
  assert.ok(isUntranslated('en', '保存', '保存', 'x'))
  assert.ok(!isUntranslated('ja', '保存', '保存', 'x'))
})

test('复用与校验：冲突项留给待译，账号池/输入校验占位符与中文残留', () => {
  const index = buildReuseIndex({
    web: {
      'zh-CN': { a: '保存', b: '冲突项' },
      en: { a: 'Save', b: 'Conflict A' },
      ja: { a: '保存する', b: 'Conflict B' },
      ko: { a: '저장', b: 'Conflict A' },
      'zh-TW': { a: '儲存', b: '衝突' },
    },
    shared: {
      'zh-CN': { b: '冲突项' },
      en: { b: 'Conflict X' },
      ja: { b: 'Conflict Y' },
      ko: { b: 'Conflict Z' },
      'zh-TW': { b: '衝突二' },
    },
  })
  const items = [
    { locale: 'en', key: 'a', source: '保存', type: 'missing' },
    { locale: 'en', key: 'b', source: '冲突项', type: 'missing' },
  ]
  const reused = applyReuseToPending(items, index)
  assert.equal(reused.reusedCount, 1)
  assert.equal(reused.reused.en.a, 'Save')
  assert.equal(reused.unresolved.length, 1)
  assert.equal(reused.unresolved[0].key, 'b')
  assert.equal(validateTranslation('en', '保存 {n}', 'Save {n}'), null)
  assert.match(validateTranslation('en', '保存 {n}', 'Save'), /占位符不一致/)
  assert.match(validateTranslation('en', '保存', '保存'), /中文/)
})

test('账本重建：源文变更不把旧译文登记到新哈希；prune 清理孤儿键与空命名空间', () => {
  const oldHash = sourceHash('旧源文')
  const newHash = sourceHash('新源文')
  const messages = {
    'zh-CN': { ns: { a: '新源文', keep: '保留' } },
    en: { ns: { a: 'Old translation', keep: 'Keep' }, emptyNs: { gone: 'Gone' } },
    ja: { ns: { a: '旧訳', keep: '保持' }, emptyNs: { gone: '削除' } },
    ko: { ns: { a: '이전', keep: '유지' }, emptyNs: { gone: '삭제' } },
    'zh-TW': { ns: { a: '舊譯', keep: '保留' }, emptyNs: { gone: '刪除' } },
  }
  const prev = {
    'ns.a': { h: oldHash },
    'ns.keep': { h: sourceHash('保留') },
    'emptyNs.gone': { h: sourceHash('删掉') },
  }
  const pending = buildLedgerKeys(messages, { previousKeys: prev, acceptCurrent: false })
  assert.equal(pending['ns.a'].h, oldHash) // 未被误记成新哈希，下次仍会判 stale
  const accepted = buildLedgerKeys(messages, { previousKeys: prev, acceptCurrent: true })
  assert.equal(accepted['ns.a'].h, newHash)
  assert.deepEqual(detectOrphanKeys(messages), {
    en: ['emptyNs.gone'],
    ja: ['emptyNs.gone'],
    ko: ['emptyNs.gone'],
    'zh-TW': ['emptyNs.gone'],
  })
  const removed = pruneOrphanKeys(messages)
  assert.equal(removed.en, 1)
  assert.equal(messages.en.emptyNs, undefined)
  assert.equal(deleteNested({ a: { b: { c: 1 } } }, 'a.b.c'), true)
  assert.equal(deleteNested({ a: { b: { c: 1 } } }, 'a.b.x'), false)
})

test('i18n-sync CLI：跨端复用、待译清单、源文变更识别与账本基线', () => {
  const root = mkScratch('ihui-i18n-sync-cli-')
  try {
    makeWebFixture(root)
    const run = (args) =>
      spawnSync(process.execPath, [SYNC_SCRIPT, `--root=${root}`, ...args], {
        cwd: REPO_ROOT,
        encoding: 'utf8',
        env: { ...process.env, IHUI_I18N_SYNC_WAIT_MS: '0' },
      })

    const dry = run(['--target=web', '--json'])
    assert.equal(dry.status, 0, dry.stderr + dry.stdout)
    const dryJson = JSON.parse(dry.stdout)
    const web = dryJson.results[0]
    assert.equal(web.target, 'web')
    assert.equal(web.status, 'ready')
    assert.equal(web.pendingTotal, 1)
    assert.equal(web.reusedCount, 1)
    assert.equal(web.unresolvedTotal, 0)
    const payload = JSON.parse(fs.readFileSync(path.join(root, web.translationsFile), 'utf8'))
    assert.equal(payload.target, 'web')
    assert.equal(payload.messagesDir, 'packages/i18n/messages/web')
    assert.equal(payload.translations.en['ns.missing'], 'New feature')
    assert.equal(fs.existsSync(path.join(root, web.pendingFile)), true)

    const base = run(['--target=web', '--baseline', '--apply', '--json'])
    assert.equal(base.status, 0, base.stderr + base.stdout)
    assert.equal(
      fs.existsSync(path.join(root, 'scripts', 'data', 'i18n-sync-ledger.json.gz')),
      true,
    )

    // 修改 zh-CN 源文后，账本应识别 stale 并重新进入待译
    writeMsg(root, 'web', 'zh-CN', {
      ns: { same: '确定（改）', missing: '新功能', other: '另一项' },
    })
    const changed = run(['--target=web', '--json'])
    assert.equal(changed.status, 1, changed.stderr + changed.stdout)
    const changedJson = JSON.parse(changed.stdout)
    const cw = changedJson.results[0]
    assert.equal(cw.status, 'pending')
    assert.ok(cw.unresolvedTotal >= 4)
    const p = JSON.parse(fs.readFileSync(path.join(root, cw.pendingFile), 'utf8'))
    const enStale = p.unresolved.en.find((it) => it.key === 'ns.same')
    assert.equal(enStale?.type, 'stale')
  } finally {
    rmScratch(root)
  }
})

test('i18n-add-keys --zh-only：只写 zh-CN 的载荷可通过校验且不动其他语种', () => {
  const root = mkScratch('ihui-i18n-add-only-zh-')
  try {
    const payloadFile = path.join(root, 'payload.json')
    fs.writeFileSync(
      payloadFile,
      JSON.stringify({
        target: 'api',
        keys: { 'i18nSyncTest.onlyZh': { 'zh-CN': '仅中文测试' } },
      }),
      'utf8',
    )
    const ok = spawnSync(
      process.execPath,
      [ADD_KEYS_SCRIPT, '--keys', payloadFile, '--target=api', '--zh-only', '--dry-run'],
      { cwd: REPO_ROOT, encoding: 'utf8' },
    )
    assert.equal(ok.status, 0, ok.stderr + ok.stdout)
    assert.match(ok.stdout, /zh-only/)
    assert.match(ok.stdout, /written=1/)
    assert.match(ok.stdout, /待 i18n-sync 异步补齐/)
    const strict = spawnSync(
      process.execPath,
      [ADD_KEYS_SCRIPT, '--keys', payloadFile, '--target=api', '--dry-run'],
      { cwd: REPO_ROOT, encoding: 'utf8' },
    )
    assert.equal(strict.status, 2)
    assert.match(strict.stderr, /五语言必须齐备/)
    const inline = spawnSync(
      process.execPath,
      [
        ADD_KEYS_SCRIPT,
        '--target=api',
        '--key=i18nSyncTest.inlineZh',
        '--zh=快捷中文',
        '--dry-run',
      ],
      { cwd: REPO_ROOT, encoding: 'utf8' },
    )
    assert.equal(inline.status, 0, inline.stderr + inline.stdout)
    assert.match(inline.stdout, /zh-only/)
    assert.match(inline.stdout, /written=1/)
    const missingZh = spawnSync(
      process.execPath,
      [ADD_KEYS_SCRIPT, '--target=api', '--key=i18nSyncTest.inlineZh', '--dry-run'],
      { cwd: REPO_ROOT, encoding: 'utf8' },
    )
    assert.equal(missingZh.status, 2)
    assert.match(missingZh.stderr, /成对提供/)
    const bothSources = spawnSync(
      process.execPath,
      [
        ADD_KEYS_SCRIPT,
        '--keys',
        payloadFile,
        '--target=api',
        '--key=i18nSyncTest.inlineZh',
        '--zh=快捷中文',
        '--dry-run',
      ],
      { cwd: REPO_ROOT, encoding: 'utf8' },
    )
    assert.equal(bothSources.status, 2)
    assert.match(bothSources.stderr, /不能同时使用/)
  } finally {
    rmScratch(root)
  }
})

test('i18n-report --fail-on-pending：存在待译返回失败，补齐后返回通过', () => {
  const root = mkScratch('ihui-i18n-report-gate-')
  try {
    const reportScript = path.join(REPO_ROOT, 'scripts', 'i18n-report.mjs')
    writeMsg(root, 'web', 'zh-CN', { hello: '你好' })
    for (const lang of ['en', 'ja', 'ko', 'zh-TW']) writeMsg(root, 'web', lang, {})
    const bad = spawnSync(
      process.execPath,
      [reportScript, `--root=${root}`, '--target=web', '--fail-on-pending', '--json'],
      { cwd: REPO_ROOT, encoding: 'utf8' },
    )
    assert.equal(bad.status, 1, bad.stderr + bad.stdout)
    assert.ok(JSON.parse(bad.stdout).totals.pendingTotal > 0)
    writeMsg(root, 'web', 'en', { hello: 'Hello' })
    writeMsg(root, 'web', 'ja', { hello: 'こんにちは' })
    writeMsg(root, 'web', 'ko', { hello: '안녕하세요' })
    writeMsg(root, 'web', 'zh-TW', { hello: '你好' })
    const ok = spawnSync(
      process.execPath,
      [reportScript, `--root=${root}`, '--target=web', '--fail-on-pending', '--json'],
      { cwd: REPO_ROOT, encoding: 'utf8' },
    )
    assert.equal(ok.status, 0, ok.stderr + ok.stdout)
    assert.equal(JSON.parse(ok.stdout).totals.pendingTotal, 0)
  } finally {
    rmScratch(root)
  }
})

test('i18n-report --fail-on-ledger-gap：语言齐备但账本未登记也判红，重建账本后通过', () => {
  const root = mkScratch('ihui-i18n-report-ledger-gap-')
  try {
    const reportScript = path.join(REPO_ROOT, 'scripts', 'i18n-report.mjs')
    writeMsg(root, 'web', 'zh-CN', { hello: '你好' })
    writeMsg(root, 'web', 'en', { hello: 'Hello' })
    writeMsg(root, 'web', 'ja', { hello: 'こんにちは' })
    writeMsg(root, 'web', 'ko', { hello: '안녕하세요' })
    writeMsg(root, 'web', 'zh-TW', { hello: '你好' })
    const gap = spawnSync(
      process.execPath,
      [
        reportScript,
        `--root=${root}`,
        '--target=web',
        '--fail-on-pending',
        '--fail-on-ledger-gap',
        '--json',
      ],
      { cwd: REPO_ROOT, encoding: 'utf8' },
    )
    assert.equal(gap.status, 1, gap.stderr + gap.stdout)
    const gapJson = JSON.parse(gap.stdout)
    assert.equal(gapJson.totals.pendingTotal, 0)
    assert.equal(gapJson.totals.ledgerMissing, 1)
    const built = spawnSync(
      process.execPath,
      [SYNC_SCRIPT, `--root=${root}`, '--target=web', '--baseline', '--apply', '--json'],
      { cwd: REPO_ROOT, encoding: 'utf8', env: { ...process.env, IHUI_I18N_SYNC_WAIT_MS: '0' } },
    )
    assert.equal(built.status, 0, built.stderr + built.stdout)
    const ok = spawnSync(
      process.execPath,
      [
        reportScript,
        `--root=${root}`,
        '--target=web',
        '--fail-on-pending',
        '--fail-on-ledger-gap',
        '--json',
      ],
      { cwd: REPO_ROOT, encoding: 'utf8' },
    )
    assert.equal(ok.status, 0, ok.stderr + ok.stdout)
    assert.equal(JSON.parse(ok.stdout).totals.ledgerMissing, 0)
  } finally {
    rmScratch(root)
  }
})

test('ICU 语法校验：可注入解析器、基线差分只拦新增并统计已修复', async () => {
  const root = mkScratch('ihui-i18n-icu-')
  try {
    writeMsg(root, 'web', 'zh-CN', { k: { good: '你好 {name}', bad: '坏语法 {name' } })
    writeMsg(root, 'web', 'en', {
      k: { good: 'Hi {name}', bad: 'Bad {name', items: ['Fine', 'Also bad {name'] },
    })
    writeMsg(root, 'web', 'ja', { k: { good: 'やあ {name}', bad: 'Bad {name' } })
    writeMsg(root, 'web', 'ko', { k: { good: '안녕 {name}', bad: 'Bad {name' } })
    writeMsg(root, 'web', 'zh-TW', { k: { good: '你好 {name}', bad: '壞語法 {name' } })
    const fakeCtor = class {
      constructor(value, locale) {
        if (
          (locale === 'en' || locale === 'ja') &&
          value.includes('{name') &&
          !value.includes('}')
        ) {
          throw new Error('UNCLOSED_BRACE')
        }
      }
    }
    const res = await collectIcuErrors({ root, target: 'web', IntlMessageFormat: fakeCtor })
    assert.equal(res.errors.length, 3)
    assert.deepEqual(
      res.errors.map((e) => e.id),
      ['web/en/k.bad', 'web/en/k.items[1]', 'web/ja/k.bad'],
    )
    const diff = compareIcuErrors(
      res.errors,
      new Set(['web/en/k.items[1]', 'web/ja/k.bad', 'web/ko/k.old']),
    )
    assert.equal(diff.newErrors.length, 1)
    assert.equal(diff.fixedCount, 1)
  } finally {
    rmScratch(root)
  }
})

test('ICU 语法校验：原生端 mustache 归一，web 仅监控原始模板豁免，普通双花括号仍判错', async () => {
  const root = mkScratch('ihui-i18n-icu-mustache-')
  try {
    const locales = ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']
    for (const lang of locales) {
      writeMsg(root, 'mobile-rn', lang, {
        raw: 'Hi {{name}}',
        literalJson: '例:{"a":1}',
        badIcu: 'Bad {count, plural, one {x}',
      })
    }
    for (const lang of locales) {
      writeMsg(root, 'web', lang, {
        admin: { monitorPanels: { labels: { labc: '{{volume}} 读' } } },
        normal: 'Hi {{name}}',
      })
    }
    const fakeCtor = class {
      constructor(value) {
        if (value.includes('{{')) throw new Error('MUSTACHE')
        if (value.includes('Bad {count, plural')) throw new Error('BAD_ICU')
      }
    }
    const sortedLocales = ['en', 'ja', 'ko', 'zh-CN', 'zh-TW']
    const native = await collectIcuErrors({
      root,
      target: 'mobile-rn',
      IntlMessageFormat: fakeCtor,
    })
    assert.deepEqual(
      native.errors.map((e) => e.id),
      sortedLocales.map((lang) => `mobile-rn/${lang}/badIcu`),
    )
    const web = await collectIcuErrors({ root, target: 'web', IntlMessageFormat: fakeCtor })
    assert.deepEqual(
      web.errors.map((e) => e.id),
      sortedLocales.map((lang) => `web/${lang}/normal`),
    )
  } finally {
    rmScratch(root)
  }
})

test('loadAllMessages 读取全部端，缺失文件不崩溃', () => {
  const root = mkScratch('ihui-i18n-load-')
  try {
    makeWebFixture(root)
    const all = loadAllMessages(root)
    assert.ok(all.web)
    assert.ok(all.shared)
    assert.equal(all.web.en.ns.same, 'OK')
    assert.equal(all.web['zh-CN'].ns.missing, '新功能')
  } finally {
    rmScratch(root)
  }
})

test('账号池适配器：只走本机 /v1 + 账号池标识，失败不回落付费接口或官方 key', async () => {
  const calls = []
  const replies = {
    en: { save: 'Save {name}' },
    ja: { save: '保存する {name}' },
    ko: { save: '저장 {name}' },
    'zh-TW': { save: '儲存 {name}' },
  }
  const fetchImpl = async (url, init) => {
    const payload = JSON.parse(init.body)
    const promptText = payload.messages.map((m) => m.content).join('\n')
    const lang = Object.keys(replies).find((l) =>
      promptText.includes(
        l === 'en' ? 'English' : l === 'ja' ? '日本語' : l === 'ko' ? '한국어' : '繁體中文',
      ),
    )
    calls.push({ url, init, lang })
    return {
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content: JSON.stringify(replies[lang]) } }] }),
    }
  }
  const items = [
    ...['en', 'ja', 'ko', 'zh-TW'].map((locale) => ({
      locale,
      key: 'save',
      source: '保存 {name}',
    })),
    { locale: 'en', key: 'plural', source: '{count, plural, one {# item} other {# items}}' },
  ]
  const result = await translateWithPool(items, {
    apiBase: 'http://127.0.0.1:8802',
    jwtSecret: 'test-secret-0123456789abcdef0123456789abcdef',
    limit: 40,
    fetchImpl,
  })
  assert.equal(calls.length, 4)
  const tickets = new Set()
  for (const c of calls) {
    assert.equal(c.url, 'http://127.0.0.1:8802/v1/chat/completions')
    assert.equal(c.init.headers['X-Ihui-Account-Pool-Only'], '1')
    assert.equal(c.init.headers.Authorization, 'Bearer account-pool-service')
    const ticket = c.init.headers['x-internal-service-ticket']
    assert.match(ticket, /^[^.]+\.[^.]+\.[^.]+$/)
    const claims = JSON.parse(Buffer.from(ticket.split('.')[1], 'base64url').toString('utf8'))
    assert.equal(claims.type, 'internal-service-ticket')
    assert.equal(claims.scope, 'account-pool-chat')
    assert.equal(claims.sub, 'service:ai-service')
    assert.equal(claims.aud, 'ihui-internal-service')
    assert.ok(claims.exp - claims.iat <= 300)
    tickets.add(ticket)
    const payload = JSON.parse(c.init.body)
    assert.equal(payload.model, 'raccoon/sn-glm-5-3-flash')
    assert.match(payload.messages[0].content, /翻译引擎/)
    assert.ok(payload.messages[1].content.includes('目标语言：'))
  }
  assert.equal(tickets.size, calls.length, '每次请求必须签新的 jti 内部票，避免一次性票重放')
  for (const [locale, expected] of Object.entries({
    en: 'Save {name}',
    ja: '保存する {name}',
    ko: '저장 {name}',
    'zh-TW': '儲存 {name}',
  })) {
    assert.equal(result.translated[locale].save, expected)
  }
  assert.equal(result.translated.en.plural, undefined)
  assert.ok(result.failures.some((f) => f.key === 'plural' && f.reason.includes('花括号')))

  const failedCalls = []
  const failed = await translateWithPool([{ locale: 'en', key: 'save', source: '保存' }], {
    apiBase: 'http://127.0.0.1:8802/v1',
    apiKey: 'relay-key-test',
    retries: 0,
    fetchImpl: async (url, init) => {
      failedCalls.push({ url, init })
      return { ok: false, status: 503, json: async () => ({}) }
    },
  })
  assert.equal(failedCalls.length, 1)
  assert.equal(failedCalls[0].url, 'http://127.0.0.1:8802/v1/chat/completions')
  assert.equal(failedCalls[0].init.headers.Authorization, 'Bearer relay-key-test')
  assert.equal(
    failedCalls[0].init.headers['X-Ihui-Account-Pool-Only'],
    undefined,
    '普通转发 key 不能带 pool-only 头（否则必 401）',
  )
  assert.deepEqual(failed.translated.en, {})
  assert.match(failed.errors.join(' '), /HTTP 503/)

  // 既没有 JWT_SECRET 也没有转发 key 时不发请求，明确报错（不回落官方 key/付费接口）。
  let noCredCalls = 0
  const noCred = await translateWithPool([{ locale: 'en', key: 'save', source: '保存' }], {
    fetchImpl: async () => {
      noCredCalls++
      throw new Error('should not fetch')
    },
  })
  assert.equal(noCredCalls, 0)
  assert.match(noCred.errors.join(' '), /缺少 JWT_SECRET/)
})

test('账号池适配器：临时 502 自动重试并重新签票，400 参数错误不空转', async () => {
  const attempts = []
  const retried = await translateWithPool([{ locale: 'en', key: 'save', source: '保存' }], {
    apiBase: 'http://127.0.0.1:8802',
    jwtSecret: 'test-secret-0123456789abcdef0123456789abcdef',
    retries: 2,
    retryDelayMs: 0,
    fetchImpl: async (url, init) => {
      attempts.push(init)
      if (attempts.length === 1) return { ok: false, status: 502, json: async () => ({}) }
      return {
        ok: true,
        status: 200,
        json: async () => ({ choices: [{ message: { content: '{"save":"Save"}' } }] }),
      }
    },
  })
  assert.equal(attempts.length, 2)
  assert.equal(retried.translated.en.save, 'Save')
  assert.equal(retried.errors.length, 0)
  assert.notEqual(
    attempts[0].headers['x-internal-service-ticket'],
    attempts[1].headers['x-internal-service-ticket'],
    '重试必须重新签一次性内部票，不能复用旧 jti',
  )

  const badRequests = []
  const fatal = await translateWithPool([{ locale: 'en', key: 'save', source: '保存' }], {
    apiBase: 'http://127.0.0.1:8802',
    jwtSecret: 'test-secret-0123456789abcdef0123456789abcdef',
    retries: 2,
    retryDelayMs: 0,
    fetchImpl: async (url, init) => {
      badRequests.push(init)
      return { ok: false, status: 400, json: async () => ({}) }
    },
  })
  assert.equal(badRequests.length, 1, '400 属参数错误，不应无意义重试')
  assert.match(fatal.errors.join(' '), /HTTP 400/)
})

test('数组/结构化源文：纳入待译与账本，校验结构，且不被 --prune 误删', () => {
  const messages = {
    'zh-CN': {
      ns: {
        opts: ['甲', '乙 {n}'],
        cards: [{ title: '组织', desc: '描述 {n}' }],
        staleArr: ['旧'],
      },
    },
    en: {
      ns: {
        opts: ['甲', '乙 {n}'],
        cards: [{ title: 'Org', desc: 'Desc {n}' }],
        staleArr: ['Old'],
      },
    },
    ja: {
      ns: {
        opts: ['甲', '乙 {n}'],
        cards: [{ title: '組織', desc: '説明 {n}' }],
        staleArr: ['旧'],
      },
    },
    ko: {
      ns: {
        opts: ['甲', '乙 {n}'],
        cards: [{ title: '조직', desc: '설명 {n}' }],
        staleArr: ['Old'],
      },
    },
    'zh-TW': {
      ns: {
        opts: ['甲', '乙 {n}'],
        cards: [{ title: '組織', desc: '描述 {n}' }],
        staleArr: ['舊'],
      },
    },
  }
  const pending = collectPending({ target: 'web', messages, ledgerKeys: {} })
  assert.ok(
    pending.items.some(
      (it) => it.key === 'ns.opts' && it.locale === 'en' && it.type === 'untranslated',
    ),
  )
  assert.ok(
    pending.items.some(
      (it) => it.key === 'ns.opts' && it.locale === 'ko' && it.type === 'untranslated',
    ),
  )
  assert.ok(!pending.items.some((it) => it.key === 'ns.cards' && it.locale === 'en'))

  assert.equal(validateTranslation('en', ['甲', '乙 {n}'], ['Alpha', 'Beta {n}']), null)
  assert.match(validateTranslation('en', ['甲', '乙'], ['Alpha']), /数组长度不一致/)
  assert.match(validateTranslation('en', ['甲 {n}'], ['Alpha {m}']), /占位符不一致/)
  assert.equal(validateTranslation('en', [{ title: '组织' }], [{ title: 'Org' }]), null)
  assert.match(
    validateTranslation('en', [{ title: '组织' }], [{ name: 'Org' }]),
    /对象结构与源文不一致/,
  )
  assert.equal(validateTranslation('en', 42, 42), null)
  assert.match(validateTranslation('en', 42, 43), /非文本值必须与源文一致/)

  const ledgerKeys = buildLedgerKeys(messages)
  assert.ok(ledgerKeys['ns.opts'])
  assert.ok(ledgerKeys['ns.cards'])
  assert.ok(sourceHash(['甲']) !== sourceHash('甲'))
  // 空数组无可翻译内容：账本不记，但仍是合法键，不得被 --prune 当孤儿删除。
  messages['zh-CN'].ns.emptyList = []
  for (const lang of ['en', 'ja', 'ko', 'zh-TW']) messages[lang].ns.emptyList = []
  assert.equal(buildLedgerKeys(messages)['ns.emptyList'], undefined)
  assert.deepEqual(detectOrphanKeys(messages), {})
  const removed = pruneOrphanKeys(messages)
  assert.deepEqual(removed, {})
  assert.deepEqual(messages.en.ns.opts, ['甲', '乙 {n}'])
  assert.deepEqual(messages.en.ns.emptyList, [])
})

test('命名空间隔离：局部 prune 只清指定前缀孤儿，局部账本回写不覆盖外部 stale', () => {
  const messages = {
    'zh-CN': { ns: { keep: '保留' }, other: { keep: '其他' } },
    en: {
      ns: { keep: 'Keep', orphan: 'Ghost' },
      other: { keep: 'Other', orphan: 'OtherGhost' },
    },
  }
  assert.deepEqual(detectOrphanKeys(messages, 'ns'), { en: ['ns.orphan'] })
  const removed = pruneOrphanKeys(messages, { prefix: 'ns' })
  assert.deepEqual(removed, { en: 1 })
  assert.equal(messages.en.ns.orphan, undefined)
  assert.equal(messages.en.other.orphan, 'OtherGhost')

  const prev = { 'ns.a': { h: 'old-ns' }, 'other.stale': { h: 'old-other' } }
  const rebuilt = { 'ns.a': { h: 'new-ns' }, 'other.stale': { h: 'new-other' } }
  assert.deepEqual(scopeLedgerKeys(prev, rebuilt, 'ns'), {
    'ns.a': { h: 'new-ns' },
    'other.stale': { h: 'old-other' },
  })
  assert.equal(scopeLedgerKeys(prev, rebuilt, '')['other.stale'].h, 'new-other')
})

test('i18n-sync --namespace 局部应用：容忍 i18n-apply 命名空间外 parity 的退出码 1，且不动外部 stale 账本', () => {
  const root = mkScratch('ihui-i18n-ns-')
  try {
    writeMsg(root, 'web', 'zh-CN', {
      ns: { a: '仅命名空间内' },
      outside: { b: '外部未译' },
    })
    for (const lang of ['en', 'ja', 'ko', 'zh-TW']) {
      writeMsg(root, 'web', lang, { ns: {}, outside: {} })
    }
    const oldOutside = { h: sourceHash('旧外部源文'), s: 'en' }
    saveLedger(root, { version: 1, targets: { web: { keys: { 'outside.b': oldOutside } } } })
    fs.mkdirSync(path.join(root, 'scripts'), { recursive: true })
    fs.writeFileSync(
      path.join(root, 'scripts', 'i18n-apply.mjs'),
      `
import fs from 'node:fs'
import path from 'node:path'
const argv = process.argv.slice(2)
const input = JSON.parse(fs.readFileSync(argv[argv.indexOf('--input') + 1], 'utf8'))
function setNested(obj, key, value) {
  const keys = key.split('.')
  let cur = obj
  for (let i = 0; i < keys.length - 1; i++) {
    if (!cur[keys[i]] || typeof cur[keys[i]] !== 'object') cur[keys[i]] = {}
    cur = cur[keys[i]]
  }
  cur[keys[keys.length - 1]] = value
}
for (const [lang, map] of Object.entries(input.translations || {})) {
  const file = path.join(process.cwd(), 'packages/i18n/messages/web', lang + '.json')
  const obj = JSON.parse(fs.readFileSync(file, 'utf8'))
  for (const [key, value] of Object.entries(map)) setNested(obj, key, value)
  fs.writeFileSync(file, JSON.stringify(obj, null, 2) + '\\n')
}
// 模拟真实 i18n-apply 写盘后的整端 parity 校验：命名空间外仍有缺键 => exit 1
process.exit(1)
`,
      'utf8',
    )
    const inputFile = path.join(root, 'input.json')
    fs.writeFileSync(
      inputFile,
      JSON.stringify({
        target: 'web',
        messagesDir: 'packages/i18n/messages/web',
        translatedAt: new Date().toISOString(),
        translatedBy: 'test',
        translations: {
          en: { 'ns.a': 'Namespace only' },
          ja: { 'ns.a': '名前空間のみ' },
          ko: { 'ns.a': '네임스페이스 전용' },
          'zh-TW': { 'ns.a': '僅命名空間內' },
        },
      }),
      'utf8',
    )
    const r = spawnSync(
      process.execPath,
      [
        SYNC_SCRIPT,
        `--root=${root}`,
        '--target=web',
        '--namespace=ns',
        '--apply',
        `--input=${inputFile}`,
        `--out=${path.join(root, '.out')}`,
        '--json',
      ],
      { cwd: root, encoding: 'utf8', timeout: 30_000 },
    )
    assert.equal(r.status, 0, r.stderr || r.stdout)
    const summary = JSON.parse(r.stdout).results[0]
    assert.equal(summary.status, 'applied')
    assert.equal(summary.applyParityOutsideNamespace, true)
    assert.equal(
      JSON.parse(fs.readFileSync(path.join(root, 'packages/i18n/messages/web/en.json'), 'utf8')).ns
        .a,
      'Namespace only',
    )
    const ledger = loadLedger(root)
    assert.deepEqual(ledger.targets.web.keys['outside.b'], oldOutside)
    assert.ok(ledger.targets.web.keys['ns.a'])
  } finally {
    rmScratch(root)
  }
})

test('i18n-sync --apply --prune：调用现有写入器并重建账本、清理孤儿键', () => {
  const root = mkScratch('ihui-i18n-apply-')
  try {
    makeWebFixture(root)
    const enPath = path.join(root, 'packages/i18n/messages/web/en.json')
    const enBefore = JSON.parse(fs.readFileSync(enPath, 'utf8'))
    enBefore.ns.orphan = 'Orphan'
    fs.writeFileSync(enPath, JSON.stringify(enBefore, null, 2) + '\n')
    fs.mkdirSync(path.join(root, 'scripts'), { recursive: true })
    const fakeApply = `
import fs from 'node:fs'
import path from 'node:path'
const argv = process.argv.slice(2)
fs.writeFileSync(path.join(process.cwd(), 'apply-args.json'), JSON.stringify(argv))
const inputIdx = argv.indexOf('--input')
const input = JSON.parse(fs.readFileSync(argv[inputIdx + 1], 'utf8'))
function setNested(obj, key, value) {
  const keys = key.split('.')
  let cur = obj
  for (let i = 0; i < keys.length - 1; i++) {
    if (!cur[keys[i]] || typeof cur[keys[i]] !== 'object') cur[keys[i]] = {}
    cur = cur[keys[i]]
  }
  cur[keys[keys.length - 1]] = value
}
for (const [lang, map] of Object.entries(input.translations || {})) {
  const file = path.join(process.cwd(), 'packages/i18n/messages/web', lang + '.json')
  const obj = JSON.parse(fs.readFileSync(file, 'utf8'))
  for (const [key, value] of Object.entries(map)) setNested(obj, key, value)
  fs.writeFileSync(file, JSON.stringify(obj, null, 2) + '\\n')
}
`
    fs.writeFileSync(path.join(root, 'scripts', 'i18n-apply.mjs'), fakeApply)

    const r = spawnSync(
      process.execPath,
      [
        SYNC_SCRIPT,
        `--root=${root}`,
        '--target=web',
        '--apply',
        '--prune',
        `--out=${path.join(root, '.out')}`,
        '--json',
      ],
      { cwd: root, encoding: 'utf8', timeout: 30_000 },
    )
    assert.equal(r.status, 0, r.stderr || r.stdout)
    const summary = JSON.parse(r.stdout).results[0]
    assert.equal(summary.status, 'applied')
    assert.equal(summary.reusedCount, 1)
    assert.equal(summary.pruneRemoved.en, 1)
    const applyArgs = JSON.parse(fs.readFileSync(path.join(root, 'apply-args.json'), 'utf8'))
    assert.ok(applyArgs.includes('--target=web'))
    assert.ok(applyArgs.includes('--check-first'))
    assert.ok(applyArgs.includes('--input'))
    const enAfter = JSON.parse(fs.readFileSync(enPath, 'utf8'))
    assert.equal(enAfter.ns.missing, 'New feature')
    assert.equal(enAfter.ns.orphan, undefined)
    const ledger = loadLedger(root)
    assert.ok(ledger.targets.web.keys['ns.missing'])
    assert.ok(entryLocales(ledger.targets.web.keys['ns.missing']).has('en'))
  } finally {
    rmScratch(root)
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
