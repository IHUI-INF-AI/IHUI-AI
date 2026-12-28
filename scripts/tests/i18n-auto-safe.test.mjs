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
import { loadLedger } from '../lib/i18n-source-ledger.mjs'
import { collectGlossaryErrors } from '../check-i18n-glossary.mjs'
import {
  GLOSSARY_REL,
  buildGlossaryPromptBlock,
  loadGlossary,
  validateGlossaryTranslation,
} from '../lib/i18n-glossary.mjs'
import { highRiskTokenOf, partitionAutoSafeItems } from '../lib/i18n-auto-safe.mjs'
import { translateWithPool } from '../i18n-sync.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(HERE, '..', '..')
const SYNC_SCRIPT = path.join(REPO_ROOT, 'scripts', 'i18n-sync.mjs')

function writeMsg(root, target, lang, obj) {
  const dir = path.join(root, 'packages', 'i18n', 'messages', target)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, `${lang}.json`), JSON.stringify(obj, null, 2) + '\n', 'utf8')
}

function copyGlossary(root) {
  const dst = path.join(root, GLOSSARY_REL)
  fs.mkdirSync(path.dirname(dst), { recursive: true })
  fs.copyFileSync(path.join(REPO_ROOT, GLOSSARY_REL), dst)
}

function readMsg(root, target, lang) {
  return JSON.parse(
    fs.readFileSync(
      path.join(root, 'packages', 'i18n', 'messages', target, `${lang}.json`),
      'utf8',
    ),
  )
}

test('自动安全分类：高危业务域/结构化/复杂花括号跳过，其余低风险可自动补译', () => {
  for (const key of [
    'auth.loginTitle',
    'accountDelete.title',
    'paymentCheckout.submit',
    'walletBalance.amount',
    'vipMembership.renew',
    'privacyPolicy.body',
    'userPermission.confirm',
    'dangerZone.delete',
  ]) {
    assert.ok(highRiskTokenOf(key), `${key} 应判为高危`)
  }
  for (const key of ['home.welcome', 'feature.newTitle', 'common.save', 'docs.searchPlaceholder']) {
    assert.equal(highRiskTokenOf(key), null, `${key} 应判为低风险`)
  }
  const { eligible, skipped } = partitionAutoSafeItems([
    { locale: 'en', key: 'feature.title', source: '新功能', type: 'missing' },
    { locale: 'en', key: 'auth.loginTitle', source: '登录', type: 'missing' },
    { locale: 'en', key: 'docs.list', source: ['文档', '表格'], type: 'missing' },
    {
      locale: 'en',
      key: 'billing.count',
      source: '{count, plural, one {# 项} other {# 项}}',
      type: 'missing',
    },
    {
      locale: 'en',
      key: 'feature.plural',
      source: '{count, plural, one {# 项} other {# 项}}',
      type: 'missing',
    },
  ])
  assert.deepEqual(
    eligible.map((it) => it.key),
    ['feature.title'],
  )
  assert.equal(skipped.length, 4)
  const reasons = Object.fromEntries(skipped.map((it) => [it.key, it.skipReason]))
  assert.equal(reasons['auth.loginTitle'], 'high-risk')
  assert.equal(reasons['docs.list'], 'structured')
  assert.equal(reasons['feature.plural'], 'complex-braces')
})

test('术语单一真相源：品牌术语表 uiTerms 驱动提示词注入与译文校验', async () => {
  const glossary = loadGlossary(REPO_ROOT)
  assert.ok(glossary, 'brand-glossary.json 必须可读')
  assert.ok(glossary.uiTerms['智能体'], 'uiTerms 应包含智能体')

  const block = buildGlossaryPromptBlock(glossary, 'en', ['保存智能体配置'])
  assert.match(block, /智能体 → Agent/)
  assert.match(block, /scripts\/brand-glossary\.json/)
  assert.match(
    validateGlossaryTranslation(glossary, 'en', '保存智能体配置', 'Save bot settings') ?? '',
    /术语「智能体」/,
  )
  assert.equal(
    validateGlossaryTranslation(glossary, 'en', '保存智能体配置', 'Save Agent settings'),
    null,
  )
  // “对话框”是 dialog 而非 chat：关闭对话框文案不得被要求包含 chat/conversation；真正的“对话”仍按术语校验。
  assert.equal(
    validateGlossaryTranslation(glossary, 'en', '关闭导入分享对话框', 'Close import share dialog'),
    null,
  )
  assert.match(
    validateGlossaryTranslation(glossary, 'en', '开始对话', 'Start') ?? '',
    /术语「对话」/,
  )

  const calls = []
  const fetchImpl = async (url, init) => {
    const payload = JSON.parse(init.body)
    calls.push(payload)
    return {
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{ message: { content: '{"feature.saveAgent":"Save Agent"}' } }],
      }),
    }
  }
  const result = await translateWithPool(
    [{ locale: 'en', key: 'feature.saveAgent', source: '保存智能体' }],
    {
      apiBase: 'http://127.0.0.1:8802',
      apiKey: 'relay-key-test',
      glossary,
      fetchImpl,
    },
  )
  assert.match(calls[0].messages[0].content, /智能体 → Agent/)
  assert.equal(result.translated.en['feature.saveAgent'], 'Save Agent')

  const wrong = await translateWithPool(
    [{ locale: 'en', key: 'feature.saveAgent', source: '保存智能体' }],
    {
      apiBase: 'http://127.0.0.1:8802',
      apiKey: 'relay-key-test',
      glossary,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{ message: { content: '{"feature.saveAgent":"Save bot"}' } }],
        }),
      }),
    },
  )
  assert.deepEqual(wrong.translated.en, {})
  assert.match(wrong.failures[0]?.reason ?? '', /术语「智能体」/)
})

test('低风险自动补译闭环：高危不写盘、低风险完整 key 才写入、账本不误确认高危', () => {
  const root = mkScratch('ihui-i18n-auto-safe-')
  try {
    copyGlossary(root)
    writeMsg(root, 'web', 'zh-CN', {
      feature: { title: '新功能标题', subtitle: '副标题' },
      multi: { title: '多语言标题' },
      auth: { loginTitle: '登录' },
      complex: { items: '{count, plural, one {# 项} other {# 项}}' },
    })
    for (const lang of ['en', 'ja', 'ko', 'zh-TW']) {
      writeMsg(root, 'web', lang, {
        feature: { subtitle: 'Existing' },
        multi: {},
        auth: {},
        complex: {},
      })
    }
    // 夹具写入器：按输入写入并模拟整端 parity 失败（仍有跳过/未译项时 exit 1）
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
          en: {
            'feature.title': 'New feature title',
            'feature.subtitle': 'Subtitle',
            'multi.title': 'Multilingual title',
            'auth.loginTitle': 'Sign in',
          },
          ja: {
            'feature.title': '新機能タイトル',
            'feature.subtitle': 'サブタイトル',
            'multi.title': '多言語タイトル',
            'auth.loginTitle': 'ログイン',
          },
          ko: {
            'feature.title': '새 기능 제목',
            'feature.subtitle': '부제목',
            'multi.title': '다국어 제목',
            'auth.loginTitle': '로그인',
          },
          'zh-TW': {
            'feature.title': '新功能標題',
            'feature.subtitle': '副標題',
            'auth.loginTitle': '登入',
          },
        },
      }),
      'utf8',
    )
    const run = spawnSync(
      process.execPath,
      [
        SYNC_SCRIPT,
        `--root=${root}`,
        '--target=web',
        '--auto-safe',
        '--apply',
        `--input=${inputFile}`,
        `--out=${path.join(root, '.out')}`,
        '--json',
      ],
      { cwd: root, encoding: 'utf8', timeout: 30_000 },
    )
    assert.equal(run.status, 0, run.stderr || run.stdout)
    const summary = JSON.parse(run.stdout).results[0]
    assert.equal(summary.status, 'applied', JSON.stringify(summary))
    assert.equal(summary.autoSafe.eligible, 8)
    assert.equal(summary.autoSafe.readyItems, 4)
    assert.ok(summary.skippedTotal >= 2)
    assert.equal(summary.applyParityOutsideScope, true)

    // feature 的低风险 key 全部语种已写
    assert.equal(readMsg(root, 'web', 'en').feature.title, 'New feature title')
    assert.equal(readMsg(root, 'web', 'ja').feature.title, '新機能タイトル')
    assert.equal(readMsg(root, 'web', 'zh-TW').feature.title, '新功能標題')

    // 高危 auth 与复杂 plural 不写盘，且保留在 pending 的 autoSafe.skipped 里
    assert.equal(readMsg(root, 'web', 'en').auth.loginTitle, undefined)
    assert.equal(readMsg(root, 'web', 'ja').auth.loginTitle, undefined)
    assert.equal(readMsg(root, 'web', 'en').complex.items, undefined)
    const pendingOut = JSON.parse(fs.readFileSync(path.join(root, summary.pendingFile), 'utf8'))
    assert.ok(
      pendingOut.autoSafe.skipped.en.some(
        (it) => it.key === 'auth.loginTitle' && it.skipReason === 'high-risk',
      ),
    )
    assert.ok(
      pendingOut.autoSafe.skipped.en.some(
        (it) => it.key === 'complex.items' && it.skipReason === 'complex-braces',
      ),
    )

    // multi.title 缺少 zh-TW，按完整 key 原子跳过：即使 en/ja/ko 有输入也不写
    assert.equal(readMsg(root, 'web', 'en').multi.title, undefined)
    assert.equal(readMsg(root, 'web', 'ja').multi.title, undefined)
    assert.equal(readMsg(root, 'web', 'ko').multi.title, undefined)

    // 账本：只接受完整就绪的低风险 key；高危/未完整 key 不被误确认
    const ledger = loadLedger(root)
    assert.ok(ledger.targets.web.keys['feature.title'])
    assert.equal(ledger.targets.web.keys['multi.title'], undefined)
    assert.equal(ledger.targets.web.keys['auth.loginTitle'], undefined)
  } finally {
    rmScratch(root)
  }
})

test('低风险自动补译预检：术语不符合规范时判定失败且一个字节不写', () => {
  const root = mkScratch('ihui-i18n-auto-safe-glossary-')
  try {
    copyGlossary(root)
    writeMsg(root, 'web', 'zh-CN', { feature: { saveAgent: '保存智能体' } })
    for (const lang of ['en', 'ja', 'ko', 'zh-TW']) {
      writeMsg(root, 'web', lang, { feature: {} })
    }
    const inputFile = path.join(root, 'input.json')
    fs.writeFileSync(
      inputFile,
      JSON.stringify({
        target: 'web',
        messagesDir: 'packages/i18n/messages/web',
        translatedAt: new Date().toISOString(),
        translatedBy: 'test',
        translations: {
          en: { 'feature.saveAgent': 'Save bot' },
          ja: { 'feature.saveAgent': 'エージェントを保存' },
          ko: { 'feature.saveAgent': '에이전트 저장' },
          'zh-TW': { 'feature.saveAgent': '儲存智能體' },
        },
      }),
      'utf8',
    )
    const before = fs.readFileSync(path.join(root, 'packages/i18n/messages/web/en.json'), 'utf8')
    const run = spawnSync(
      process.execPath,
      [
        SYNC_SCRIPT,
        `--root=${root}`,
        '--target=web',
        '--auto-safe',
        '--apply',
        `--input=${inputFile}`,
        `--out=${path.join(root, '.out')}`,
        '--json',
      ],
      { cwd: root, encoding: 'utf8', timeout: 30_000 },
    )
    const summary = JSON.parse(run.stdout).results[0]
    assert.equal(summary.status, 'blocked-pending')
    assert.equal(
      fs.readFileSync(path.join(root, 'packages/i18n/messages/web/en.json'), 'utf8'),
      before,
      '术语校验失败时不得写入语言包',
    )
    const pendingOut = JSON.parse(fs.readFileSync(path.join(root, summary.pendingFile), 'utf8'))
    assert.match(
      pendingOut.unresolved.en.find((it) => it.key === 'feature.saveAgent')?.invalidReason ?? '',
      /术语「智能体」/,
    )
  } finally {
    rmScratch(root)
  }
})

test('术语门禁 check-i18n-glossary：复用 uiTerms 判据并给出稳定违规 ID', () => {
  const root = mkScratch('ihui-i18n-glossary-gate-')
  try {
    copyGlossary(root)
    writeMsg(root, 'web', 'zh-CN', { feature: { saveAgent: '保存智能体' } })
    writeMsg(root, 'web', 'en', { feature: { saveAgent: 'Save Agent' } })
    writeMsg(root, 'web', 'ja', { feature: { saveAgent: 'エージェントを保存' } })
    writeMsg(root, 'web', 'ko', { feature: { saveAgent: '에이전트 저장' } })
    writeMsg(root, 'web', 'zh-TW', { feature: { saveAgent: '儲存智慧體' } })
    const ok = collectGlossaryErrors({ root, target: 'web' })
    assert.equal(ok.glossaryLoaded, true)
    assert.equal(
      ok.errors.some((e) => e.term === '智能体'),
      false,
      '允许的术语变体应通过',
    )

    writeMsg(root, 'web', 'en', { feature: { saveAgent: 'Save bot' } })
    const bad = collectGlossaryErrors({ root, target: 'web' })
    const hit = bad.errors.find((e) => e.key === 'feature.saveAgent')
    assert.ok(hit)
    assert.equal(hit.id, 'web/en/feature.saveAgent:智能体')
    assert.deepEqual(hit.expected, ['Agent'])
  } finally {
    rmScratch(root)
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
