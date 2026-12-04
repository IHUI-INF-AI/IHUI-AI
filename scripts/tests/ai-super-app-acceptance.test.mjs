// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 守门 334 判据回归网（2026-12-03 立，O41）。
 *
 * 钉住五类边界：
 *   (a) 合规报告 → ok；
 *   (b) 缺标记 / 缺整段 / 缺某一问 / 字数不足 → 逐条点名，不得笼统报红；
 *   (c) 「不适用 + 理由」豁免只在理由够长时成立，短理由照旧打回；
 *   (d) 模板与判据数据逐字对齐（问句标题、标记、章节名），防止两处漂移；
 *   (e) 仓库内那份示例交付必须真能通过本判据（吃自己的狗粮）。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import {
  countChars,
  extractSection,
  judgeReport,
  loadSpec,
  normalizeText,
} from '../lib/ai-super-app-acceptance.mjs'
import { resolveGateFace } from '../lib/gate-body-provenance.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..', '..')
const spec = loadSpec()

const SAMPLE_OK = `<!-- ${spec.marker} -->
# 交付报告：示例

## AI 增量

### 它让 AI 多做了什么

让智能体能够从搜索空态直接接手用户的原始问题，并带上搜索词与筛选条件。

### 用户从哪个入口交给 AI

搜索页空态按钮「交给 AI」，路径 apps/web/app/(main)/search/empty-state.tsx。

### 空态与错误态能否交给 AI

空态与请求失败态都可交给 AI，AI 拿到错误原文、搜索词与筛选条件。

### 后端能力是否可被智能体调用

复用 /api/ai/chat 与 search 工具，无需新增路由，能力已在清单内。

### 上下文是否贯通

跨页交接带错误原文、渠道、时间与对象 id，落在 ai-assist 上下文契约里。
`

function withIssue(report, id) {
  return report.issues.some((it) => it.id === id)
}

test('合规报告通过', () => {
  const r = judgeReport(SAMPLE_OK, spec)
  assert.equal(r.ok, true, JSON.stringify(r.issues))
  assert.equal(r.exempt, false)
  assert.equal(r.marked, true)
})

test('缺标记被判红并点名 marker', () => {
  const r = judgeReport(SAMPLE_OK.replace(`<!-- ${spec.marker} -->`, ''), spec)
  assert.equal(r.ok, false)
  assert.ok(withIssue(r, 'marker'))
})

test('整段缺失被判红并点名 section', () => {
  const r = judgeReport(`<!-- ${spec.marker} -->\n# 报告\n`, spec)
  assert.equal(r.ok, false)
  assert.ok(withIssue(r, 'section'))
})

test('缺某一问被判红且只点名该问', () => {
  const broken = SAMPLE_OK.replace(/### 上下文是否贯通[\s\S]*$/, '')
  const r = judgeReport(broken, spec)
  assert.equal(r.ok, false)
  assert.ok(withIssue(r, 'context'))
  assert.equal(r.issues.filter((it) => it.id !== 'context').length, 0)
})

test('字数不足被判红并报实际字数', () => {
  const broken = SAMPLE_OK.replace(
    '让智能体能够从搜索空态直接接手用户的原始问题，并带上搜索词与筛选条件。',
    '接了 AI。',
  )
  const r = judgeReport(broken, spec)
  assert.equal(r.ok, false)
  assert.ok(withIssue(r, 'delta'))
  assert.match(r.issues.find((it) => it.id === 'delta').reason, /只有 \d+ 字/)
})

test('豁免：理由够长则通过并标记 exempt', () => {
  const reason = '本次只改构建脚本与依赖锁文件，不产生任何用户可见界面或智能体能力变化。'
  const md = `<!-- ${spec.marker} -->\n# 报告\n\n## AI 增量\n\n不适用：${reason}\n`
  const r = judgeReport(md, spec)
  assert.equal(r.ok, true, JSON.stringify(r.issues))
  assert.equal(r.exempt, true)
  assert.ok(r.exemptReason.length >= spec.exemptionMinChars)
})

test('豁免：理由太短照样打回', () => {
  const md = `<!-- ${spec.marker} -->\n# 报告\n\n## AI 增量\n\n不适用：没碰。\n`
  const r = judgeReport(md, spec)
  assert.equal(r.ok, false)
  assert.ok(withIssue(r, 'exemption'))
})

test('子节乱序也能按关键词认领', () => {
  const lines = SAMPLE_OK.split('\n')
  const head = lines.slice(0, lines.indexOf('## AI 增量') + 1).join('\n')
  const subs = {
    delta: '### 它让 AI 多做了什么\n\n让智能体能够从搜索空态直接接手用户的原始问题，并带上搜索词与筛选条件。\n',
    entry: '### 用户从哪个入口交给 AI\n\n搜索页空态按钮「交给 AI」，路径 apps/web/app/(main)/search/empty-state.tsx。\n',
    fallback: '### 空态与错误态能否交给 AI\n\n空态与请求失败态都可交给 AI，AI 拿到错误原文、搜索词与筛选条件。\n',
    tool: '### 后端能力是否可被智能体调用\n\n复用 /api/ai/chat 与 search 工具，无需新增路由，能力已在清单内。\n',
    context: '### 上下文是否贯通\n\n跨页交接带错误原文、渠道、时间与对象 id，落在 ai-assist 上下文契约里。\n',
  }
  const shuffled = [subs.context, subs.tool, subs.fallback, subs.entry, subs.delta].join('\n')
  const r = judgeReport(`${head}\n${shuffled}`, spec)
  assert.equal(r.ok, true, JSON.stringify(r.issues))
})

test('模板与判据数据逐字对齐（防两处漂移）', () => {
  const tpl = readFileSync(path.join(ROOT, 'docs/templates/delivery-report.md'), 'utf8')
  assert.ok(tpl.includes(`<!-- ${spec.marker} -->`), '模板缺标记')
  assert.ok(tpl.includes(`## ${spec.section}`), '模板缺 AI 增量章节')
  for (const q of spec.questions) {
    assert.ok(tpl.includes(`### ${q.title}`), `模板缺问句：${q.title}`)
  }
})

test('仓库内示例交付真能通过本判据', () => {
  const sample = readFileSync(
    path.join(ROOT, 'docs/acceptance/2026-12-03-o41-ai-super-app-acceptance.md'),
    'utf8',
  )
  const r = judgeReport(sample, spec)
  assert.equal(r.ok, true, JSON.stringify(r.issues, null, 2))
})

test('计数与归一化：中文按字、空白与修饰不计', () => {
  assert.equal(countChars('  你好，世界！ '), 6)
  assert.equal(normalizeText('### 标题 **粗体**'), '标题 粗体')
  const section = extractSection('## AI 增量\n\n### A\n\n正文\n\n### B\n\n更多', spec)
  assert.equal(section.subs.length, 2)
  assert.equal(section.subs[1].title, 'B')
})

test('判面通电：派发层问缺省面时本门有资格回答（auto ⇒ head，显式旗改判）', () => {
  const entryRel = 'scripts/check-ai-super-app-acceptance.mjs'
  const head = resolveGateFace({ root: ROOT, entryRel, argv: [], env: {} })
  assert.equal(head.face, 'head')
  assert.match(head.source, /gate-face-declarations/)
  const staged = resolveGateFace({ root: ROOT, entryRel, argv: ['--staged'], env: {} })
  assert.equal(staged.face, 'staged')
  const worktree = resolveGateFace({ root: ROOT, entryRel, argv: ['--worktree'], env: {} })
  assert.equal(worktree.face, 'worktree')
})

test('判面旗冲突不许猜：两面旗同给当场抛错（exit 2 口径）', () => {
  assert.throws(
    () =>
      resolveGateFace({
        root: ROOT,
        entryRel: 'scripts/check-ai-super-app-acceptance.mjs',
        argv: ['--staged', '--worktree'],
        env: {},
      }),
    /判面声明冲突/,
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
