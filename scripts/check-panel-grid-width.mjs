#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 门：面板族网格列数按容器宽度（2026-12-15 立）。
 *
 * 为什么要有这道门：右侧工作区面板只有 ≈320–480px 宽，但页面里的网格列数
 * 长期按「视口断点」写（`min-[1024px]:grid-cols-3` 之类）。视口 1280 时断点判成
 * 「空间很宽」，于是在 440px 面板里排 3~4 列，每列压到 100~130px——
 * 模型卡的价格「官方价/实付价/输出价」竖排成一列单字、「模型总数」被截成「模…」、
 * 六张资讯卡标题全断。改 auto-fit + minmax 后同一份类名在面板内 1~2 列、全屏 3~4 列都成立。
 *
 * 判据（全部命中才绿）：
 *  R1 面板族目录内不得用视口断点定列数（`(min-[Npx]|sm|md|lg|xl|2xl):grid-cols-[2-9]`）
 *  R2 豁免条目必须带「原因 + 到期日」，过期或残缺即红（豁免验过才免、且会到期）
 *  R3 已改点必须保持容器自适应（`repeat(auto-fit`），防有人改回视口断点
 *
 * 用法：node scripts/check-panel-grid-width.mjs [--root <repo>] [--self-test] [--list]
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

/** 面板族：会被右侧工作区面板（≈320–480px）承载的页面目录 */
const PANEL_DIRS = [
  'apps/web/app/(main)/models',
  'apps/web/app/(main)/available-channels',
  'apps/web/app/(main)/channel-status',
]

/** 视口断点定列数（固定列数不带断点前缀的 dl/small grid 不在射程内） */
const VIEWPORT_COLS_RE = /(?:min-\[\d+px\]|(?:^|[\s"'`])(?:sm|md|lg|xl|2xl)):grid-cols-[2-9]\b/

/**
 * 豁免：文件相对路径 → { reason, until }
 * 只收「确实不该按容器算」的情形，且必须写到期日，到期复查。
 */
const EXEMPT = {
  'apps/web/app/(main)/models/ModelDetailDialog.tsx': {
    reason: '详情弹窗自带固定宽度（max-w 系），列数跟弹窗走不跟面板走，属既定设计',
    until: '2026-12-31',
  },
}

/** R3：这些点必须是容器自适应（改了就直接红） */
const MUST_BE_CONTAINER_GRID = [
  'apps/web/app/(main)/models/ModelsMarketplace.tsx',
  'apps/web/app/(main)/models/ModelsHeader.tsx',
  'apps/web/app/(main)/models/AiNewsStrip.tsx',
  'apps/web/app/(main)/models/usage/page.tsx',
  'apps/web/app/(main)/models/openclaw/page.tsx',
  'apps/web/app/(main)/models/contact/page.tsx',
  'apps/web/app/(main)/models/eval/RunDetailDialog.tsx',
  'apps/web/app/(main)/available-channels/PageClient.tsx',
  'apps/web/app/(main)/channel-status/PageClient.tsx',
]

function walk(dir, out) {
  let entries = []
  try {
    entries = readdirSync(dir)
  } catch {
    return out
  }
  for (const name of entries) {
    if (name === 'node_modules' || name === '.next' || name.startsWith('.')) continue
    const full = path.join(dir, name)
    let st
    try {
      st = statSync(full)
    } catch {
      continue
    }
    if (st.isDirectory()) walk(full, out)
    else if (/\.(tsx?|jsx?)$/.test(name)) out.push(full)
  }
  return out
}

function relOf(root, abs) {
  return path.relative(root, abs).split(path.sep).join('/')
}

function isExemptExpired(until, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(until || '')) return true
  return until < today
}

function evaluate(root, today = new Date().toISOString().slice(0, 10)) {
  const failed = []
  const hits = []

  // R1：面板族内不得用视口断点定列数
  for (const dir of PANEL_DIRS) {
    const files = walk(path.join(root, dir), [])
    for (const abs of files) {
      const rel = relOf(root, abs)
      const exempt = EXEMPT[rel]
      if (exempt) {
        // R2：豁免必须验过（原因够具体 + 未到期）
        if (!exempt.reason || exempt.reason.trim().length < 12) {
          failed.push({ id: 'R2', file: rel, label: '豁免缺原因（≥12 字）' })
        }
        if (isExemptExpired(exempt.until, today)) {
          failed.push({ id: 'R2', file: rel, label: `豁免已到期（${exempt.until}），请改掉并删除豁免` })
        }
        continue
      }
      let source = ''
      try {
        source = readFileSync(abs, 'utf8')
      } catch {
        failed.push({ id: 'MISSING', file: rel, label: '文件读取失败（未判定=失败）' })
        continue
      }
      // 先剥掉注释（保留换行，行号才对得上）：注释里举例说明旧写法不算违规
      const stripped = source
        .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ''))
        .replace(/(^|[^:])\/\/[^\n]*/g, '$1')
      stripped.split('\n').forEach((line, i) => {
        if (VIEWPORT_COLS_RE.test(line)) {
          hits.push({ file: rel, line: i + 1, text: line.trim().slice(0, 120) })
        }
      })
    }
  }
  for (const h of hits) {
    failed.push({
      id: 'R1',
      file: `${h.file}:${h.line}`,
      label: `面板族用视口断点定列数，应改 repeat(auto-fit,minmax(min(100%,Npx),1fr)) —— ${h.text}`,
    })
  }

  // R3：已改点必须保持容器自适应
  for (const file of MUST_BE_CONTAINER_GRID) {
    let source = ''
    try {
      source = readFileSync(path.join(root, file), 'utf8')
    } catch {
      failed.push({ id: 'MISSING', file, label: '文件不存在（未判定=失败）' })
      continue
    }
    if (!/repeat\(auto-fit,minmax\(min\(100%,/.test(source)) {
      failed.push({ id: 'R3', file, label: '容器自适应列数被改回（缺 repeat(auto-fit,minmax(min(100%,…))）' })
    }
  }

  return { failed, hits }
}

function selfTest() {
  const cases = [
    {
      name: 'R1 识别 min-[1024px]:grid-cols-3',
      ok: VIEWPORT_COLS_RE.test('<div className="grid grid-cols-1 min-[1024px]:grid-cols-3">'),
    },
    {
      name: 'R1 识别 sm:grid-cols-4',
      ok: VIEWPORT_COLS_RE.test('<div className="grid grid-cols-2 sm:grid-cols-4">'),
    },
    {
      name: 'R1 不误判容器自适应写法',
      ok: !VIEWPORT_COLS_RE.test(
        '<div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-3">',
      ),
    },
    {
      name: 'R1 不误判无断点的固定小格子（dl 两列）',
      ok: !VIEWPORT_COLS_RE.test('<dl className="grid grid-cols-2 gap-2 text-label">'),
    },
    {
      name: 'R2 到期判定',
      ok: isExemptExpired('2026-01-01', '2026-12-15') && !isExemptExpired('2026-12-22', '2026-12-15'),
    },
  ]
  const bad = cases.filter((c) => !c.ok)
  for (const c of cases) console.log(`${c.ok ? 'ok  ' : 'FAIL'} ${c.name}`)
  return bad.length === 0
}

const args = process.argv.slice(2)
if (args.includes('--self-test')) {
  process.exit(selfTest() ? 0 : 1)
}
const rootIndex = args.indexOf('--root')
const root = rootIndex >= 0 && args[rootIndex + 1] ? args[rootIndex + 1] : process.cwd()
const { failed, hits } = evaluate(root)
const exemptCount = Object.keys(EXEMPT).length
if (args.includes('--list')) {
  console.log(`扫描 ${PANEL_DIRS.length} 个面板族目录，命中 ${hits.length} 处视口断点，豁免 ${exemptCount} 条`)
  for (const h of hits) console.log(`  ${h.file}:${h.line}  ${h.text}`)
}
if (failed.length === 0) {
  console.log(`面板族网格列数：通过（${PANEL_DIRS.length} 目录 / ${MUST_BE_CONTAINER_GRID.length} 个已改点 / 豁免 ${exemptCount}）`)
  process.exit(0)
}
for (const f of failed) console.error(`红 [${f.id}] ${f.file} —— ${f.label}`)
console.error(`面板族网格列数：${failed.length} 条判据未通过`)
process.exit(1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
