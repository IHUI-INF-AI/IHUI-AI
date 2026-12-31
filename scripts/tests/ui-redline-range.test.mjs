// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { checkButtonHeightRange } from '../check-button-height.mjs'
import {
  checkControlAspectRange,
  collectControlAspectViolations,
} from '../check-control-aspect.mjs'
import { checkPush } from '../lib/push-gate-check.mjs'
import { resolveUiRedlineBuildContext, checkUiRedlinesForBuild } from '../lib/ui-redline-range.mjs'

function makeRepo(prefix = 'ihui-ui-redline-') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix))
  const git = (args, cwd = dir) =>
    execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
  git(['init', '-q'])
  git(['config', 'user.email', 'gate-test@example.com'])
  git(['config', 'user.name', 'gate-test'])
  return { dir, git }
}
function write(root, rel, content) {
  const p = path.join(root, rel)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, content, 'utf8')
}
function commit(repo, files, msg, cwd = repo.dir) {
  for (const [rel, content] of Object.entries(files)) {
    const p = path.join(cwd, rel)
    if (content == null) {
      try {
        fs.rmSync(p, { force: true })
      } catch {}
    } else write(cwd, rel, content)
  }
  repo.git(['add', '-A'], cwd)
  repo.git(['commit', '-q', '-m', msg], cwd)
  return repo.git(['rev-parse', 'HEAD'], cwd)
}
async function cleanup(dir) {
  for (let i = 0; i < 30; i++) {
    try {
      fs.rmSync(dir, { recursive: true, force: true })
      return
    } catch (e) {
      if (i === 29) throw e
      await new Promise((r) => setTimeout(r, 50))
    }
  }
}

const BUTTON_SRC = `export const buttonVariants = cva('base', {
  variants: {
    size: {
      xs: 'h-7',
      sm: 'h-8',
      default: 'h-9',
      lg: 'h-10',
      auto: '',
      'icon-xs': 'h-6',
      icon: 'h-9',
      'icon-lg': 'h-10',
      'icon-xl': 'h-12',
    },
  },
})
`

const wrap = (inner) => `<div className="w-[272px] px-2.5">${inner}</div>`
const grid = (cols, inner) => `<div className="grid grid-cols-${cols} gap-1.5">${inner}</div>`
const tiles = (tag, n, attrs = '') =>
  Array.from({ length: n }, () => `<${tag}${attrs}>项</${tag}>`).join('\n')

test('Button 高度档区间守门:只拦本次新增/扩大的违规,存量与单纯挪行不误伤', async () => {
  const repo = makeRepo()
  try {
    const base = commit(
      repo,
      {
        'packages/ui-react/src/components/button.tsx': BUTTON_SRC,
        'apps/web/src/legacy.tsx': `export const A = () => <Button className="h-11">旧违规</Button>\n`,
      },
      'base with stock violation',
    )
    const moved = commit(
      repo,
      {
        'apps/web/src/legacy.tsx': `// moved\nexport const A = () => <Button className="h-11">旧违规</Button>\n`,
      },
      'move stock line',
    )
    assert.equal(
      checkButtonHeightRange({ root: repo.dir, base, target: moved }).ok,
      true,
      '存量违规挪行/加注释不应判新增',
    )
    const bad = commit(
      repo,
      {
        'apps/web/src/new.tsx': `export const B = () => <Button className="h-11">新违规</Button>\n`,
      },
      'add bad button',
    )
    const r = checkButtonHeightRange({
      root: repo.dir,
      base: moved,
      target: bad,
    })
    assert.equal(r.ok, false)
    assert.equal(r.violations.length, 1)
    assert.match(r.violations[0].file, /new\.tsx/)
    const buttonCli = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      '..',
      'check-button-height.mjs',
    )
    const cliBad = spawnSync(
      process.execPath,
      [buttonCli, '--root', repo.dir, '--rev', bad, '--base', moved],
      { encoding: 'utf8' },
    )
    assert.equal(cliBad.status, 1, cliBad.stderr || cliBad.stdout)
    const fixed = commit(
      repo,
      {
        'apps/web/src/new.tsx': `export const B = () => <Button size="sm">已改档位</Button>\n`,
      },
      'fix button',
    )
    assert.equal(checkButtonHeightRange({ root: repo.dir, base: bad, target: fixed }).ok, true)
    const cliGood = spawnSync(
      process.execPath,
      [buttonCli, '--root', repo.dir, '--rev', fixed, '--base', bad],
      { encoding: 'utf8' },
    )
    assert.equal(cliGood.status, 0, cliGood.stderr || cliGood.stdout)
  } finally {
    await cleanup(repo.dir)
  }
})

test('推送接收端:--no-verify 直接推送新增分割线/按钮高度违规都被拦下', async () => {
  const repo = makeRepo('ihui-push-redline-')
  try {
    const base = commit(
      repo,
      {
        'packages/ui-react/src/components/button.tsx': BUTTON_SRC,
        'apps/web/src/app.tsx': `export const A = () => <div>ok</div>\n`,
      },
      'base',
    )
    const dividerBad = commit(
      repo,
      {
        'apps/web/src/app.tsx': `export const A = () => <div className="border-t border-white/10">bad</div>\n`,
      },
      'bad divider',
    )
    const r1 = await checkPush({
      cwd: repo.dir,
      oldrev: base,
      newrev: dividerBad,
      ref: 'refs/heads/main',
    })
    assert.equal(r1.ok, false)
    assert.match(r1.errors.join('\n'), /分割线红线/)

    const buttonBad = commit(
      repo,
      {
        'apps/web/src/app.tsx': `export const A = () => <Button className="h-11">bad</Button>\n`,
      },
      'bad button',
    )
    const r2 = await checkPush({
      cwd: repo.dir,
      oldrev: dividerBad,
      newrev: buttonBad,
      ref: 'refs/heads/main',
    })
    assert.equal(r2.ok, false)
    assert.match(r2.errors.join('\n'), /Button 高度档红线/)

    const aspectBad = commit(
      repo,
      {
        'apps/web/src/aspect.tsx': `<div className="w-[272px] px-2.5"><div className="grid grid-cols-2 gap-1.5"><Button size="sm">操作</Button><Button size="sm">画面</Button></div></div>\n`,
      },
      'bad aspect',
    )
    const r3 = await checkPush({
      cwd: repo.dir,
      oldrev: buttonBad,
      newrev: aspectBad,
      ref: 'refs/heads/main',
    })
    assert.equal(r3.ok, false)
    assert.match(r3.errors.join('\n'), /控件长宽比红线/)
  } finally {
    await cleanup(repo.dir)
  }
})

test('推送接收端:--no-verify 直接推送新增容器圆角违规被拦下,存量未改行不误伤', async () => {
  const repo = makeRepo('ihui-push-rounded-')
  try {
    const base = commit(
      repo,
      {
        'apps/web/src/rounded-legacy.tsx': `export const Legacy = () => <span className="rounded-full">旧违规</span>\n`,
      },
      'base with legacy rounded',
    )
    const cleanTouch = commit(
      repo,
      {
        'apps/web/src/rounded-legacy.tsx': `export const Legacy = () => <span className="rounded-full">旧违规</span>\nexport const Clean = () => <span className="rounded-md">新合规</span>\n`,
      },
      'clean touch beside legacy',
    )
    const r0 = await checkPush({
      cwd: repo.dir,
      oldrev: base,
      newrev: cleanTouch,
      ref: 'refs/heads/main',
    })
    assert.equal(r0.ok, true, `存量未改行不应被拦:${r0.errors.join('\n')}`)

    const capsuleBad = commit(
      repo,
      {
        'apps/web/src/rounded-bad.tsx': `export const Bad = () => <div className="flex h-9 items-center rounded-full px-4">胶囊</div>\n`,
      },
      'bad capsule',
    )
    const r1 = await checkPush({
      cwd: repo.dir,
      oldrev: cleanTouch,
      newrev: capsuleBad,
      ref: 'refs/heads/main',
    })
    assert.equal(r1.ok, false)
    assert.match(r1.errors.join('\n'), /容器圆角红线/)
    assert.match(r1.errors.join('\n'), /rounded-full/)

    const roundedClean = commit(
      repo,
      {
        'apps/web/src/rounded-bad.tsx': `export const Bad = () => <div className="flex h-9 items-center rounded-md px-4">规范圆角</div>\n`,
      },
      'rounded md clean',
    )
    const r2 = await checkPush({
      cwd: repo.dir,
      oldrev: capsuleBad,
      newrev: roundedClean,
      ref: 'refs/heads/main',
    })
    assert.equal(r2.ok, true, `规范圆角应放行:${r2.errors.join('\n')}`)
  } finally {
    await cleanup(repo.dir)
  }
})

test('推送接收端:改守门核心文件必须带 immutable-exempt 声明', async () => {
  const repo = makeRepo('ihui-push-tamper-')
  try {
    const base = commit(
      repo,
      { 'apps/web/src/app.tsx': `export const A = () => <div>ok</div>\n` },
      'base',
    )
    const tamper = commit(
      repo,
      { 'scripts/lib/ui-redline-range.mjs': `export const disabled = true\n` },
      'quietly disable gate',
    )
    const r1 = await checkPush({
      cwd: repo.dir,
      oldrev: base,
      newrev: tamper,
      ref: 'refs/heads/main',
    })
    assert.equal(r1.ok, false)
    assert.match(r1.errors.join('\n'), /判据面修改未声明/)

    const declared = commit(
      repo,
      { 'scripts/lib/ui-redline-range.mjs': `export const enabled = true\n` },
      'legit gate update\n\nimmutable-exempt: 修复区间审计空指针并补回归测试',
    )
    const r2 = await checkPush({
      cwd: repo.dir,
      oldrev: tamper,
      newrev: declared,
      ref: 'refs/heads/main',
    })
    assert.equal(r2.ok, true, r2.errors.join('\n'))
  } finally {
    await cleanup(repo.dir)
  }
})

test('生产净面构建:自动找到同盘 git 仓并按活跃构建基线审计目标 SHA', async () => {
  const outer = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-clean-build-'))
  try {
    const repoDir = path.join(outer, 'prod-repo')
    fs.mkdirSync(repoDir, { recursive: true })
    const repo = makeRepo('unused-')
    // 用已初始化的 repo 结构接管到 prod-repo 路径(不创建第二个仓库)
    fs.rmSync(repoDir, { recursive: true, force: true })
    fs.renameSync(repo.dir, repoDir)
    repo.dir = repoDir
    const base = commit(
      repo,
      {
        'packages/ui-react/src/components/button.tsx': BUTTON_SRC,
        'apps/web/src/app.tsx': `export const A = () => <div>ok</div>\n`,
      },
      'base',
    )
    write(repoDir, 'deploy/run/web-bluegreen.json', JSON.stringify({ active: 'green' }))
    write(repoDir, 'apps/web/.next-green/IHUI_BUILD_SHA', base)
    const cleanRoot = path.join(outer, 'ihui-deploy-build', 'clean-build-wt')
    fs.mkdirSync(cleanRoot, { recursive: true })
    // 目标提交:新增分割线
    const bad = commit(
      repo,
      {
        'apps/web/src/app.tsx': `export const A = () => <div className="divide-y">bad</div>\n`,
      },
      'bad divider',
    )
    write(cleanRoot, '.ihui-source-sha', bad)
    const ctx = resolveUiRedlineBuildContext({ root: cleanRoot })
    assert.equal(ctx.repo, repoDir)
    assert.equal(ctx.base, base)
    assert.equal(ctx.target, bad)
    const gate = checkUiRedlinesForBuild({ root: cleanRoot })
    assert.equal(gate.ok, false)
    assert.match(gate.errors.join('\n'), /分割线红线/)

    // 无净面标记的普通开发/CI 构建:跳过,不误伤浅克隆
    const plain = path.join(outer, 'plain')
    fs.mkdirSync(plain, { recursive: true })
    assert.equal(resolveUiRedlineBuildContext({ root: plain }).skip, true)
  } finally {
    await cleanup(outer)
  }
})

test('控件长宽比守门:3 列/4 页签/加高画质卡放行,2 列矮胖、固定宽高失衡、高度未知与未知宽度 RowTile 判红', () => {
  assert.deepEqual(
    collectControlAspectViolations(wrap(grid(3, tiles('RowTile', 3))), 'tools.tsx'),
    [],
    '三列 RowTile 80×32 正好 2.5:1 应放行',
  )
  const badTools = collectControlAspectViolations(wrap(grid(2, tiles('RowTile', 2))), 'tools.tsx')
  assert.match(badTools.map((v) => v.detail).join('\n'), /123\.0px × 高 32px = 3\.84:1/)
  assert.ok(badTools.every((v) => v.rule === 'grid-ratio'))

  const tabsOk = collectControlAspectViolations(
    `<div className="w-[272px]"><div className="mx-3 grid grid-cols-4 gap-1">${tiles('Button', 4, ' data-remote-tab size="sm"')}</div></div>`,
    'panel.tsx',
  )
  assert.deepEqual(tabsOk, [], '四页签 59×32 应放行')
  const tabsBad = collectControlAspectViolations(
    `<div className="w-[272px]"><div className="mx-3 grid grid-cols-3 gap-1">${tiles('Button', 3, ' data-remote-tab size="sm"')}</div></div>`,
    'panel.tsx',
  )
  assert.ok(
    tabsBad.some((v) => v.rule === 'remote-tab-grid'),
    '页签离开 4 列网格应判红',
  )

  const qualityOk = collectControlAspectViolations(
    wrap(grid(2, tiles('Button', 2, ' size="auto" className="min-h-14"'))),
    'view.tsx',
  )
  assert.deepEqual(qualityOk, [], '两列画质卡 123×56 应放行')
  const qualityBad = collectControlAspectViolations(
    wrap(grid(2, tiles('Button', 2, ' size="auto"'))),
    'view.tsx',
  )
  assert.ok(qualityBad.every((v) => v.rule === 'grid-ratio-unknown-height'))

  const ctaOk = collectControlAspectViolations(
    `<div className="grid grid-cols-1"><Button size="sm" className="w-full">退出</Button></div>`,
    'cta.tsx',
  )
  assert.deepEqual(ctaOk, [], '单列通栏 CTA 属例外')
  const fixedBad = collectControlAspectViolations(
    `<Button size="sm" className="w-32 h-8">宽</Button>`,
    'fixed.tsx',
  )
  assert.ok(
    fixedBad.some((v) => v.rule === 'fixed-box-ratio'),
    '固定 128×32 应判红',
  )
  const unknownRow = collectControlAspectViolations(grid(2, tiles('RowTile', 2)), 'unknown.tsx')
  assert.ok(
    unknownRow.some((v) => v.rule === 'row-tile-multicol'),
    '未知宽度多列网格里的 RowTile 应判红',
  )
})

test('控件长宽比区间守门:存量挪行不误伤,新增违规才拦;远控子页签动态继承面板内容宽度', async () => {
  const repo = makeRepo('ihui-aspect-range-')
  try {
    const legacy = wrap(grid(2, `<Button size="sm">旧</Button>\n<Button size="sm">旧二</Button>`))
    const base = commit(repo, { 'apps/web/src/legacy-aspect.tsx': legacy }, 'base aspect')
    const moved = commit(
      repo,
      { 'apps/web/src/legacy-aspect.tsx': `// moved\n${legacy}` },
      'move legacy aspect',
    )
    assert.equal(checkControlAspectRange({ root: repo.dir, base, target: moved }).ok, true)

    const panel = `<div className="w-[272px]"><div data-testid="remote-mobile-panel-scroll" className="overflow-y-auto px-2.5"><div /></div></div>`
    const tab3 = grid(3, tiles('StackTile', 3))
    const panelBase = commit(
      repo,
      {
        'apps/web/app/(main)/remote/components/remote-floating-panel.tsx': panel,
        'apps/web/app/(main)/remote/components/remote-mobile-control-tab.tsx': tab3,
      },
      'remote base',
    )
    assert.equal(checkControlAspectRange({ root: repo.dir, base, target: panelBase }).ok, true)
    const tab2 = commit(
      repo,
      {
        'apps/web/app/(main)/remote/components/remote-mobile-control-tab.tsx': grid(
          2,
          tiles('StackTile', 2),
        ),
      },
      'remote 2 cols',
    )
    const r = checkControlAspectRange({ root: repo.dir, base: panelBase, target: tab2 })
    assert.equal(r.ok, false)
    assert.match(
      r.violations.map((v) => v.detail).join('\n'),
      /grid-cols-2 单格 123\.0px × 高 32px = 3\.84:1/,
    )
  } finally {
    await cleanup(repo.dir)
  }
})
