// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 守门 340 判据回归网（2026-12-09 立）。
 *
 * 钉住四类边界（立因是真实事故：报告引用的真机截图资产被并发提交批量摘除，全链无人拦截）：
 *   (a) 引用抽取覆盖 docs/ 前缀、裸 assets/、相对 ../assets/、Markdown 图片四种写法，且去重；
 *   (b) 引用存在但资产缺失 → 逐条点名（报告 + 资产两名俱全），不得笼统报红；
 *   (c) 资产存在但无人引用（orphan）只报数，不进 missing；
 *   (d) 真实仓库（worktree 面）跑判据必须落到 ok/bad 的确定结论，不落 undetermined。
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import { extractAssetRefs, judgeReports } from '../check-acceptance-assets.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..', '..')

test('(a) 四种引用写法都能抽到，同一资产只算一次', () => {
  const md = [
    '截图 `docs/acceptance/assets/2026-12-09-rn-ask-ai-autosent.png`（反引号）',
    '![图](../assets/a-shot.jpg)',
    '另见 assets/another.webp',
    '再贴一次 docs/acceptance/assets/2026-12-09-rn-ask-ai-autosent.png',
    '非资产：docs/engineering/evidence/x.png（不在射程）',
  ].join('\n')
  const refs = extractAssetRefs(md)
  assert.deepEqual(
    refs.sort(),
    ['2026-12-09-rn-ask-ai-autosent.png', 'a-shot.jpg', 'another.webp'].sort(),
  )
})

test('(b) 引用在、资产不在 → 点名到「哪份报告缺哪个资产」', () => {
  const reports = [
    { file: 'docs/acceptance/r1.md', refs: ['keep.png', 'gone.png'] },
    { file: 'docs/acceptance/r2.md', refs: ['keep.png'] },
  ]
  const { refCount, missing } = judgeReports(reports, (a) => a === 'keep.png')
  assert.equal(refCount, 3)
  assert.deepEqual(missing, [{ report: 'docs/acceptance/r1.md', asset: 'gone.png' }])
})

test('(c) 无引用的孤儿资产不进 missing', () => {
  const reports = [{ file: 'docs/acceptance/r1.md', refs: [] }]
  const { refCount, missing } = judgeReports(reports, () => false)
  assert.equal(refCount, 0)
  assert.deepEqual(missing, [])
})

test('(d) 真实仓库 worktree 面必须落确定结论（吃自己的狗粮）', () => {
  const dir = path.join(ROOT, 'docs/acceptance')
  const assetDir = path.join(ROOT, 'docs/acceptance/assets')
  if (!fs.existsSync(dir)) return // 空仓照旧不恒红
  const reports = fs
    .readdirSync(dir)
    .filter((n) => n.endsWith('.md'))
    .map((n) => ({
      file: `docs/acceptance/${n}`,
      refs: extractAssetRefs(fs.readFileSync(path.join(dir, n), 'utf8')),
    }))
  const assets = new Set(fs.existsSync(assetDir) ? fs.readdirSync(assetDir) : [])
  const { missing } = judgeReports(reports, (a) => assets.has(a))
  // 仓库当前状态：报告引用必须齐备（本次修复后基线即 0 缺失；若真有人再删资产，这条会先红）
  assert.ok(reports.length > 0, '验收目录至少应有一份报告')
  assert.equal(missing.length, 0, `报告引用的资产缺失：${JSON.stringify(missing)}`)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
