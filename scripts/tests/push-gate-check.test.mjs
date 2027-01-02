// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkPush, runPreReceive } from '../lib/push-gate-check.mjs'
import { extractSection, sha256Of } from '../root-guard.mjs'

function makeRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-push-gate-'))
  const git = (args) => execFileSync('git', args, { stdio: ['ignore', 'pipe', 'pipe'], cwd: dir, encoding: 'utf8' }).trim()
  git(['init', '-q'])
  git(['config', 'user.email', 'gate-test@example.com'])
  git(['config', 'user.name', 'gate-test'])
  return { dir, git }
}

function write(dir, rel, content) {
  const p = path.join(dir, rel)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, content, 'utf8')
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

function commitFiles(repo, files, msg) {
  for (const [rel, content] of Object.entries(files)) {
    if (content == null) fs.rmSync(path.join(repo.dir, rel), { force: true })
    else write(repo.dir, rel, content)
  }
  repo.git(['add', '-A'])
  repo.git(['commit', '-q', '-m', msg])
  return repo.git(['rev-parse', 'HEAD'])
}

test('移除仍被别处导入的导出 → 接收端直接拦截', async () => {
  const repo = makeRepo()
  try {
    const base = commitFiles(
      repo,
      {
        'apps/web/src/a.ts': 'export function foo() { return 1; }\nexport const keep = 1;\n',
        'apps/web/src/use.ts': "import { foo } from './a';\nexport const v = foo();\n",
      },
      'base',
    )
    const bad = commitFiles(
      repo,
      {
        'apps/web/src/a.ts': 'export const keep = 1;\n',
      },
      'remove exported foo',
    )
    const r = await checkPush({ cwd: repo.dir, oldrev: base, newrev: bad, ref: 'refs/heads/main' })
    assert.equal(r.ok, false)
    assert.match(r.errors.join('\n'), /foo/)
    assert.match(r.errors.join('\n'), /use\.ts/)
  } finally {
    await cleanup(repo.dir)
  }
})

test('语法错误与不存在的本地模块 → 拦截；正常改动 → 放行', async () => {
  const repo = makeRepo()
  try {
    const base = commitFiles(repo, { 'apps/web/src/a.ts': 'export const a = 1;\n' }, 'base')
    const syntaxBad = commitFiles(repo, { 'apps/web/src/a.ts': 'export const a = ;\n' }, 'syntax')
    const r1 = await checkPush({
      cwd: repo.dir,
      oldrev: base,
      newrev: syntaxBad,
      ref: 'refs/heads/main',
    })
    assert.equal(r1.ok, false)

    const missingMod = commitFiles(
      repo,
      {
        'apps/web/src/a.ts': "import { x } from './missing';\nexport const a = x;\n",
      },
      'missing module',
    )
    const r2 = await checkPush({
      cwd: repo.dir,
      oldrev: syntaxBad,
      newrev: missingMod,
      ref: 'refs/heads/main',
    })
    assert.equal(r2.ok, false)
    assert.match(r2.errors.join('\n'), /missing/)

    const good = commitFiles(
      repo,
      {
        'apps/web/src/a.ts': "import { b } from './b';\nexport const a = b + 1;\n",
        'apps/web/src/b.ts': 'export const b = 2;\n',
      },
      'good',
    )
    const r3 = await checkPush({
      cwd: repo.dir,
      oldrev: missingMod,
      newrev: good,
      ref: 'refs/heads/main',
    })
    assert.equal(r3.ok, true, r3.errors.join('\n'))

    const docOnly = commitFiles(repo, { 'docs/note.md': '# hi\n' }, 'docs')
    const r4 = await checkPush({
      cwd: repo.dir,
      oldrev: good,
      newrev: docOnly,
      ref: 'refs/heads/main',
    })
    assert.equal(r4.ok, true)
  } finally {
    await cleanup(repo.dir)
  }
})

test('拒绝非快进更新与删除 main；非 main 分支不做代码门', async () => {
  const repo = makeRepo()
  try {
    const a = commitFiles(repo, { 'apps/web/src/a.ts': 'export const a = 1;\n' }, 'a')
    const b = commitFiles(repo, { 'apps/web/src/a.ts': 'export const a = 2;\n' }, 'b')
    const r = await checkPush({ cwd: repo.dir, oldrev: b, newrev: a, ref: 'refs/heads/main' })
    assert.equal(r.ok, false)
    assert.match(r.errors.join('\n'), /非快进|强推/)
    const del = await checkPush({
      cwd: repo.dir,
      oldrev: b,
      newrev: '0'.repeat(40),
      ref: 'refs/heads/main',
    })
    assert.equal(del.ok, false)
    const other = await checkPush({
      cwd: repo.dir,
      oldrev: a,
      newrev: b,
      ref: 'refs/heads/feature',
    })
    assert.equal(other.ok, true)
  } finally {
    await cleanup(repo.dir)
  }
})

test('官网营销页新增彩色渐变/硬编码颜色 → 推送接收端拦截；旧存量行与语义令牌放行', async () => {
  const repo = makeRepo()
  try {
    const legacy = 'apps/web/src/components/marketing/Legacy.tsx'
    const base = commitFiles(
      repo,
      {
        [legacy]: 'export const Legacy = () => <div className="bg-emerald-500/10" />;\n',
      },
      'base legacy',
    )
    const good = commitFiles(
      repo,
      {
        [legacy]:
          'export const Legacy = () => <div className="bg-emerald-500/10" />;\nexport const Clean = () => <span className="bg-card text-foreground">ok</span>;\n',
      },
      'keep legacy add semantic',
    )
    const rGood = await checkPush({
      cwd: repo.dir,
      oldrev: base,
      newrev: good,
      ref: 'refs/heads/main',
    })
    assert.equal(rGood.ok, true, rGood.errors.join('\n'))

    const bad = commitFiles(
      repo,
      {
        'apps/web/src/components/marketing/HomeCapabilityAtlas.tsx':
          'export const Bad = () => <div className="bg-gradient-to-br from-violet-500/15 to-emerald-500/10 bg-clip-text text-transparent" />;\n',
      },
      'bad marketing',
    )
    const rBad = await checkPush({
      cwd: repo.dir,
      oldrev: good,
      newrev: bad,
      ref: 'refs/heads/main',
    })
    assert.equal(rBad.ok, false)
    assert.match(rBad.errors.join('\n'), /官网营销页视觉语言红线/)

    const cssBad = commitFiles(
      repo,
      {
        'apps/web/src/components/marketing/hero.css': '.hero { color: #7c3aed; }\n',
      },
      'bad css marketing',
    )
    const rCssBad = await checkPush({
      cwd: repo.dir,
      oldrev: bad,
      newrev: cssBad,
      ref: 'refs/heads/main',
    })
    assert.equal(rCssBad.ok, false)
    assert.match(rCssBad.errors.join('\n'), /hero\.css:1/)

    const clean = commitFiles(
      repo,
      {
        'apps/web/src/components/marketing/HomeCapabilityAtlas.tsx':
          'export const Good = () => <div className="bg-card text-foreground border-line-divider" />;\n',
      },
      'clean marketing',
    )
    const rClean = await checkPush({
      cwd: repo.dir,
      oldrev: cssBad,
      newrev: clean,
      ref: 'refs/heads/main',
    })
    assert.equal(rClean.ok, true, rClean.errors.join('\n'))
  } finally {
    await cleanup(repo.dir)
  }
})

test('中文截断文字叠加 leading-none → 推送接收端拦截;干净改动放行', async () => {
  const repo = makeRepo()
  try {
    const file = 'apps/web/src/components/GlyphClipCase.tsx'
    const base = commitFiles(
      repo,
      {
        [file]:
          'export const GlyphClean = () => <span className="truncate text-sm">全部功能</span>;\n',
      },
      'base glyph clean',
    )
    const bad = commitFiles(
      repo,
      {
        [file]:
          'export const GlyphBad = () => <span className="truncate text-sm leading-none">全部功能</span>;\n',
      },
      'bad glyph leading-none',
    )
    const rBad = await checkPush({
      cwd: repo.dir,
      oldrev: base,
      newrev: bad,
      ref: 'refs/heads/main',
    })
    assert.equal(rBad.ok, false)
    assert.match(rBad.errors.join('\n'), /中文截断文字顶部裁切红线/)
    assert.match(rBad.errors.join('\n'), /GlyphClipCase\.tsx:1/)

    const clean = commitFiles(
      repo,
      {
        [file]:
          'export const GlyphClean = () => <span className="truncate text-sm">全部功能</span>;\n',
      },
      'clean glyph',
    )
    const rClean = await checkPush({
      cwd: repo.dir,
      oldrev: bad,
      newrev: clean,
      ref: 'refs/heads/main',
    })
    assert.equal(rClean.ok, true, rClean.errors.join('\n'))
  } finally {
    await cleanup(repo.dir)
  }
})

test('runPreReceive 在转发前拦截；通过时按顺序转发一次', async () => {
  const repo = makeRepo()
  try {
    const base = commitFiles(
      repo,
      {
        'apps/web/src/a.ts': 'export const foo = 1;\n',
        'apps/web/src/use.ts': "import { foo } from './a';\nexport const v = foo;\n",
      },
      'base',
    )
    const bad = commitFiles(repo, { 'apps/web/src/a.ts': 'export const bar = 1;\n' }, 'bad')
    const oldrev = base
    const inputBad = `${oldrev} ${bad} refs/heads/main\n`
    let forwarded = 0
    const rBad = await runPreReceive({
      cwd: repo.dir,
      env: process.env,
      input: inputBad,
      onForward: () => {
        forwarded++
        return { ok: true }
      },
    })
    assert.equal(rBad.ok, false)
    assert.equal(forwarded, 0)

    const good = commitFiles(repo, { 'apps/web/src/a.ts': 'export const foo = 2;\n' }, 'good')
    const rGood = await runPreReceive({
      cwd: repo.dir,
      env: process.env,
      input: `${bad} ${good} refs/heads/main\n`,
      onForward: () => {
        forwarded++
        return { ok: true }
      },
    })
    assert.equal(rGood.ok, true, rGood.errors.join('\n'))
    assert.equal(forwarded, 1)
  } finally {
    await cleanup(repo.dir)
  }
})

test('迁移 journal 乱序 when 或未登记 SQL → 推送门直接拦截；严格递增且双向一致 → 放行', async () => {
  const repo = makeRepo()
  const journalPath = 'packages/database/drizzle/meta/_journal.json'
  const sqlA = 'packages/database/drizzle/20261220000000_a.sql'
  const sqlB = 'packages/database/drizzle/20261220010000_b.sql'
  const j = (entries) => JSON.stringify({ version: '7', dialect: 'postgresql', entries }, null, 2)
  try {
    const base = commitFiles(
      repo,
      {
        [sqlA]: 'SELECT 1;\n',
        [journalPath]: j([
          { version: '7', idx: 0, when: 1000, tag: '20261220000000_a', breakpoints: true },
        ]),
      },
      'base',
    )
    const outOfOrder = commitFiles(
      repo,
      {
        [sqlB]: 'SELECT 2;\n',
        [journalPath]: j([
          { version: '7', idx: 0, when: 1000, tag: '20261220000000_a', breakpoints: true },
          { version: '7', idx: 1, when: 900, tag: '20261220010000_b', breakpoints: true },
        ]),
      },
      'out of order',
    )
    const rBad = await checkPush({
      cwd: repo.dir,
      oldrev: base,
      newrev: outOfOrder,
      ref: 'refs/heads/main',
    })
    assert.equal(rBad.ok, false)
    assert.match(rBad.errors.join('\n'), /when 必须严格递增/)

    const good = commitFiles(
      repo,
      {
        [sqlB]: 'SELECT 2;\n',
        [journalPath]: j([
          { version: '7', idx: 0, when: 1000, tag: '20261220000000_a', breakpoints: true },
          { version: '7', idx: 1, when: 2000, tag: '20261220010000_b', breakpoints: true },
        ]),
      },
      'good',
    )
    const rGood = await checkPush({
      cwd: repo.dir,
      oldrev: outOfOrder,
      newrev: good,
      ref: 'refs/heads/main',
    })
    assert.equal(rGood.ok, true, rGood.errors.join('\n'))

    const orphanSql = commitFiles(
      repo,
      { 'packages/database/drizzle/20261220020000_c.sql': 'SELECT 3;\n' },
      'unregistered sql',
    )
    const rOrphan = await checkPush({
      cwd: repo.dir,
      oldrev: good,
      newrev: orphanSql,
      ref: 'refs/heads/main',
    })
    assert.equal(rOrphan.ok, false)
    assert.match(rOrphan.errors.join('\n'), /未登记/)
  } finally {
    await cleanup(repo.dir)
  }
})

test('部署前预检 CLI 与门禁同判据：坏提交 exit 1，基线即目标/正常提交 exit 0', async () => {
  const repo = makeRepo()
  const preflight = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '..',
    'push-gate-preflight.mjs',
  )
  const run = (args) => {
    try {
      const out = execFileSync(process.execPath, [preflight, ...args], {
        cwd: repo.dir,
        encoding: 'utf8',
        windowsHide: true,
      })
      return { rc: 0, out }
    } catch (e) {
      return { rc: e.status, out: `${e.stdout || ''}${e.stderr || ''}` }
    }
  }
  try {
    const base = commitFiles(repo, { 'apps/web/src/a.ts': 'export const a = 1;\n' }, 'base')
    const bad = commitFiles(repo, { 'apps/web/src/a.ts': 'export const a = ;\n' }, 'bad')
    const rBad = run(['--sha', bad, '--base', base])
    assert.equal(rBad.rc, 1, rBad.out)
    assert.match(rBad.out, /预检未通过/)
    const rJson = run(['--sha', bad, '--base', base, '--json'])
    assert.equal(rJson.rc, 1)
    const parsed = JSON.parse(rJson.out.trim().split(/\r?\n/).pop())
    assert.equal(parsed.ok, false)
    assert.equal(parsed.sha, bad)
    const rGood = run(['--sha', base])
    assert.equal(rGood.rc, 0, rGood.out)
    const rSame = run(['--sha', base, '--base', base])
    assert.equal(rSame.rc, 0, rSame.out)
  } finally {
    await cleanup(repo.dir)
  }
})

test('防复活硬门:删后无台账登记 ⇒ 拒推;同批登记 ⇒ 放行;再次复活 ⇒ 拒推', async () => {
  const repo = makeRepo()
  const ledger = 'scripts/data/intentional-file-deletions.jsonl'
  const dead = 'apps/web/src/legacy-dead.ts'
  try {
    const base = commitFiles(
      repo,
      {
        [dead]: 'export const dead = 1;\n',
        [ledger]: '',
      },
      'base',
    )
    // 删除但不记账 ⇒ 完备性拦截
    const deletedNoLedger = commitFiles(repo, { [dead]: null }, 'delete without ledger')
    const rMissing = await checkPush({
      cwd: repo.dir,
      oldrev: base,
      newrev: deletedNoLedger,
      ref: 'refs/heads/main',
    })
    assert.equal(rMissing.ok, false)
    assert.match(rMissing.errors.join('\n'), /本次推送删除.*未登记防复活台账/)

    // 同批补上通知书 ⇒ 放行
    const deletedWithLedger = commitFiles(
      repo,
      {
        [ledger]: `${JSON.stringify({ path: dead, reason: '测试:旧文件整文件删除并登记防回潮台账', until: '2099-12-31' })}\n`,
      },
      'declare deletion',
    )
    const rDeclared = await checkPush({
      cwd: repo.dir,
      oldrev: deletedNoLedger,
      newrev: deletedWithLedger,
      ref: 'refs/heads/main',
    })
    assert.equal(rDeclared.ok, true, rDeclared.errors.join('\n'))

    // 再把它加回来(整工作区快照回潮)⇒ 直接拦截
    const resurrected = commitFiles(repo, { [dead]: 'export const dead = 1;\n' }, 'resurrect')
    const rRevived = await checkPush({
      cwd: repo.dir,
      oldrev: deletedWithLedger,
      newrev: resurrected,
      ref: 'refs/heads/main',
    })
    assert.equal(rRevived.ok, false)
    assert.match(rRevived.errors.join('\n'), /回潮拦截/)
    assert.match(rRevived.errors.join('\n'), /legacy-dead\.ts/)

    // 删掉台账来绕过 ⇒ 同样拦截
    const killLedger = commitFiles(repo, { [ledger]: null }, 'delete ledger')
    const rKill = await checkPush({
      cwd: repo.dir,
      oldrev: resurrected,
      newrev: killLedger,
      ref: 'refs/heads/main',
    })
    assert.equal(rKill.ok, false)
    assert.match(rKill.errors.join('\n'), /防复活台账.*被删除/)
  } finally {
    await cleanup(repo.dir)
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

test('Web 端新增裸 input/textarea/select → 推送接收端拦截；共享 Input 放行', async () => {
  const repo = makeRepo()
  try {
    const base = commitFiles(
      repo,
      {
        'apps/web/src/form-ok.tsx':
          'const Input = () => null;\nexport const Ok = () => <Input type="text" />;\n',
      },
      'base form ok',
    )
    const badInput = commitFiles(
      repo,
      { 'apps/web/src/form-bad.tsx': 'export const Bad = () => <input type="text" />;\n' },
      'bad input',
    )
    const r1 = await checkPush({
      cwd: repo.dir,
      oldrev: base,
      newrev: badInput,
      ref: 'refs/heads/main',
    })
    assert.equal(r1.ok, false)
    assert.match(r1.errors.join('\n'), /表单控件单源红线/)
    assert.match(r1.errors.join('\n'), /\[F3\]/)

    const badSelect = commitFiles(
      repo,
      {
        'apps/web/src/form-bad.tsx':
          'export const Bad = () => <select><option>a</option></select>;\n',
      },
      'bad select',
    )
    const r2 = await checkPush({
      cwd: repo.dir,
      oldrev: badInput,
      newrev: badSelect,
      ref: 'refs/heads/main',
    })
    assert.equal(r2.ok, false)
    assert.match(r2.errors.join('\n'), /\[F2\]/)

    const clean = commitFiles(
      repo,
      {
        'apps/web/src/form-bad.tsx':
          'const Input = () => null;\nexport const Clean = () => <Input type="text" />;\n',
      },
      'clean form',
    )
    const r3 = await checkPush({
      cwd: repo.dir,
      oldrev: badSelect,
      newrev: clean,
      ref: 'refs/heads/main',
    })
    assert.equal(r3.ok, true, r3.errors.join('\n'))

    const badExtension = commitFiles(
      repo,
      {
        'apps/extension/entrypoints/popup/App.tsx':
          'export const Bad = () => <input type="search" />;\n',
      },
      'bad extension input',
    )
    const r4 = await checkPush({
      cwd: repo.dir,
      oldrev: clean,
      newrev: badExtension,
      ref: 'refs/heads/main',
    })
    assert.equal(r4.ok, false)
    assert.match(r4.errors.join('\n'), /\[F3\]/)
    assert.match(r4.errors.join('\n'), /apps\/extension\/entrypoints\/popup\/App\.tsx/)

    const badShared = commitFiles(
      repo,
      {
        'apps/extension/entrypoints/popup/App.tsx': 'export const Ok = () => null;\n',
        'packages/ui-react/src/components/data-table.tsx':
          'export const Bad = () => <select><option>a</option></select>;\n',
      },
      'bad shared component select',
    )
    const r5 = await checkPush({
      cwd: repo.dir,
      oldrev: badExtension,
      newrev: badShared,
      ref: 'refs/heads/main',
    })
    assert.equal(r5.ok, false)
    assert.match(r5.errors.join('\n'), /\[F2\]/)
    assert.match(r5.errors.join('\n'), /packages\/ui-react\/src\/components\/data-table\.tsx/)
  } finally {
    await cleanup(repo.dir)
  }
})

test('桌面静态壳表单控件未继承 shell-controls.css 基座 → 推送接收端拦截', async () => {
  const repo = makeRepo()
  try {
    const base = commitFiles(
      repo,
      {
        'apps/desktop/src-tauri/shell/shell-controls.css':
          'button { font: inherit; cursor: pointer; }\nbutton:disabled { cursor: not-allowed; }\nbutton:focus-visible { outline: 2px solid var(--accent); }\ninput, textarea, select { appearance: none; font: inherit; -webkit-app-region: no-drag; }\ninput:focus-visible, textarea:focus-visible, select:focus-visible { outline: 2px solid var(--accent); }\n',
      },
      'base shell css',
    )
    const badHtml = commitFiles(
      repo,
      {
        'apps/desktop/src-tauri/shell/desktop-hud.html':
          '<html><head><style>.command-input{}</style></head><body><input class="command-input" /></body></html>\n',
      },
      'bad shell html without shared css',
    )
    const r1 = await checkPush({
      cwd: repo.dir,
      oldrev: base,
      newrev: badHtml,
      ref: 'refs/heads/main',
    })
    assert.equal(r1.ok, false)
    assert.match(r1.errors.join('\n'), /桌面静态壳表单控件单源红线/)
    assert.match(r1.errors.join('\n'), /\[D1\]/)

    const badCss = commitFiles(
      repo,
      {
        'apps/desktop/src-tauri/shell/shell-controls.css': 'button { appearance: none; }\n',
      },
      'bad shell css missing field base',
    )
    const r2 = await checkPush({
      cwd: repo.dir,
      oldrev: badHtml,
      newrev: badCss,
      ref: 'refs/heads/main',
    })
    assert.equal(r2.ok, false)
    assert.match(r2.errors.join('\n'), /\[D3\]/)
    assert.match(r2.errors.join('\n'), /\[D4\]/)

    const clean = commitFiles(
      repo,
      {
        'apps/desktop/src-tauri/shell/shell-controls.css':
          'button { font: inherit; cursor: pointer; }\nbutton:disabled { cursor: not-allowed; }\nbutton:focus-visible { outline: 2px solid var(--accent); }\ninput, textarea, select { appearance: none; font: inherit; -webkit-app-region: no-drag; }\ninput:focus-visible, textarea:focus-visible, select:focus-visible { outline: 2px solid var(--accent); }\n',
        'apps/desktop/src-tauri/shell/desktop-hud.html':
          '<html><head><link rel="stylesheet" href="shell-controls.css" /><style>.command-input{}</style></head><body><input class="command-input" /></body></html>\n',
      },
      'clean shell controls',
    )
    const r3 = await checkPush({
      cwd: repo.dir,
      oldrev: badCss,
      newrev: clean,
      ref: 'refs/heads/main',
    })
    assert.equal(r3.ok, true, r3.errors.join('\n'))
  } finally {
    await cleanup(repo.dir)
  }
})

test('RN 端新增手写纯图标按钮 → 推送接收端按 RN 单源门拦截；共享 Button 放行', async () => {
  const repo = makeRepo()
  try {
    const base = commitFiles(
      repo,
      {
        'scripts/data/rn-ui-single-source-baseline.json': JSON.stringify({
          schema: 1,
          fileCount: 1,
          totals: {},
          files: {},
        }),
        'apps/mobile-rn/src/components/ok.tsx':
          'export const Ok = () => <Button variant="icon-muted" size="icon" />;\n',
      },
      'base rn clean',
    )
    const bad = commitFiles(
      repo,
      {
        'apps/mobile-rn/src/components/bad.tsx':
          'export const Bad = () => <Tappable onPress={go}><RefreshCw size={20} /></Tappable>;\n',
      },
      'add hand rolled icon button',
    )
    const r1 = await checkPush({
      cwd: repo.dir,
      oldrev: base,
      newrev: bad,
      ref: 'refs/heads/main',
    })
    assert.equal(r1.ok, false)
    assert.match(r1.errors.join('\n'), /RN 端 UI 单源红线/)
    assert.match(r1.errors.join('\n'), /\[R44\]/)

    const clean = commitFiles(
      repo,
      {
        'apps/mobile-rn/src/components/bad.tsx':
          'export const Ok = () => <Button variant="icon-muted" size="icon" />;\n',
      },
      'use shared button',
    )
    const r2 = await checkPush({
      cwd: repo.dir,
      oldrev: bad,
      newrev: clean,
      ref: 'refs/heads/main',
    })
    assert.equal(r2.ok, true, r2.errors.join('\n'))
  } finally {
    await cleanup(repo.dir)
  }
})

test('小程序端新增直接 Taro Input 或绕过 FocusField → 推送接收端拦截;清理后放行;删除唯一适配器拦截', async () => {
  const repo = makeRepo()
  try {
    const focusOk =
      "import { Input as SharedInput } from '@ihui/ui-native'\n" +
      'export function FocusInput(props: any) { return <SharedInput {...props} /> }\n' +
      'export function FocusTextarea(props: any) { return <SharedInput {...props} multiline /> }\n'
    const base = commitFiles(
      repo,
      { 'apps/miniapp-taro/src/platform/focus-field.tsx': focusOk },
      'base miniapp focus field',
    )
    const bad = commitFiles(
      repo,
      {
        'apps/miniapp-taro/src/components/bad-form.tsx':
          'import { Input } from \'@tarojs/components\'\nexport const Bad = () => <Input value="" />;\n',
      },
      'add direct taro input',
    )
    const r1 = await checkPush({
      cwd: repo.dir,
      oldrev: base,
      newrev: bad,
      ref: 'refs/heads/main',
    })
    assert.equal(r1.ok, false)
    assert.match(r1.errors.join('\n'), /小程序端表单控件单源红线/)
    assert.match(r1.errors.join('\n'), /\[M2\]/)

    const clean = commitFiles(
      repo,
      { 'apps/miniapp-taro/src/components/bad-form.tsx': 'export const Ok = () => null;\n' },
      'remove direct taro input',
    )
    const r2 = await checkPush({
      cwd: repo.dir,
      oldrev: bad,
      newrev: clean,
      ref: 'refs/heads/main',
    })
    assert.equal(r2.ok, true, r2.errors.join('\n'))

    const badSwitch = commitFiles(
      repo,
      {
        'apps/miniapp-taro/src/components/bad-form.tsx':
          "import { Switch } from '@tarojs/components'\nexport const Bad = () => <Switch checked />;\n",
      },
      'add direct taro switch',
    )
    const rSwitch = await checkPush({
      cwd: repo.dir,
      oldrev: clean,
      newrev: badSwitch,
      ref: 'refs/heads/main',
    })
    assert.equal(rSwitch.ok, false)
    assert.match(rSwitch.errors.join('\n'), /小程序端表单控件单源红线/)
    assert.match(rSwitch.errors.join('\n'), /\[M9\]/)

    const sharedSwitch = commitFiles(
      repo,
      {
        'apps/miniapp-taro/src/components/bad-form.tsx':
          "import { Switch } from '@ihui/ui-native'\nexport const Ok = () => <Switch value={true} />;\n",
      },
      'use shared switch',
    )
    const rSharedSwitch = await checkPush({
      cwd: repo.dir,
      oldrev: badSwitch,
      newrev: sharedSwitch,
      ref: 'refs/heads/main',
    })
    assert.equal(rSharedSwitch.ok, true, rSharedSwitch.errors.join('\n'))

    const deleted = commitFiles(
      repo,
      { 'apps/miniapp-taro/src/platform/focus-field.tsx': null },
      'delete focus field',
    )
    const r3 = await checkPush({
      cwd: repo.dir,
      oldrev: sharedSwitch,
      newrev: deleted,
      ref: 'refs/heads/main',
    })
    assert.equal(r3.ok, false)
    assert.match(r3.errors.join('\n'), /小程序端表单控件单源红线/)
    assert.match(r3.errors.join('\n'), /禁止删除/)
  } finally {
    await cleanup(repo.dir)
  }
})

test('服务端/静态 HTML 控件单源（push-gate 接收端）：绕过基座拦截，走共享基座放行，删除真相源拦截', async () => {
  const repo = makeRepo()
  try {
    const { extractStaticControlsSource, renderStaticControlsBlock, STATIC_CONTROLS_SOURCE_REL } =
      await import('../lib/static-html-controls-source.mjs')
    const sourceTs = fs.readFileSync(
      fileURLToPath(
        new URL('../../packages/shared/src/design/static-html-controls.ts', import.meta.url),
      ),
      'utf8',
    )
    const block = renderStaticControlsBlock(extractStaticControlsSource(sourceTs))
    const goodHtml = `<!doctype html><html><head>${block}</head><body><button>OK</button></body></html>\n`
    const base = commitFiles(
      repo,
      {
        [STATIC_CONTROLS_SOURCE_REL]: sourceTs,
        'apps/web/public/downloads/ok.html': goodHtml,
      },
      'base static controls',
    )
    const badHtml = commitFiles(
      repo,
      {
        'apps/web/public/downloads/bad.html':
          '<!doctype html><html><head><style>button{color:red}</style></head><body><button>BAD</button></body></html>\n',
      },
      'bare static html controls',
    )
    const r1 = await checkPush({
      cwd: repo.dir,
      oldrev: base,
      newrev: badHtml,
      ref: 'refs/heads/main',
    })
    assert.equal(r1.ok, false)
    assert.match(r1.errors.join('\n'), /服务端\/静态 HTML 控件单源红线/)
    assert.match(r1.errors.join('\n'), /\[S2\]/)

    const cleanHtml = commitFiles(
      repo,
      { 'apps/web/public/downloads/bad.html': goodHtml },
      'sync static html controls',
    )
    const r2 = await checkPush({
      cwd: repo.dir,
      oldrev: badHtml,
      newrev: cleanHtml,
      ref: 'refs/heads/main',
    })
    assert.equal(r2.ok, true, r2.errors.join('\n'))

    const badTs = commitFiles(
      repo,
      {
        'apps/api/src/routes/bad-page.ts':
          "export const html = '<!doctype html><html><body><button>BAD</button></body></html>'\n",
      },
      'bare ts static page',
    )
    const r3 = await checkPush({
      cwd: repo.dir,
      oldrev: cleanHtml,
      newrev: badTs,
      ref: 'refs/heads/main',
    })
    assert.equal(r3.ok, false)
    assert.match(r3.errors.join('\n'), /服务端\/静态 HTML 控件单源红线/)
    assert.match(r3.errors.join('\n'), /\[S1\]/)

    const cleanTs = commitFiles(
      repo,
      {
        'apps/api/src/routes/bad-page.ts':
          "import { staticHtmlControlsStyleTag } from '@ihui/shared/design/static-html-controls'\n" +
          'export const html = `<!doctype html><html><head>${staticHtmlControlsStyleTag()}</head><body><button>OK</button></body></html>`\n',
      },
      'use shared static controls tag',
    )
    const r4 = await checkPush({
      cwd: repo.dir,
      oldrev: badTs,
      newrev: cleanTs,
      ref: 'refs/heads/main',
    })
    assert.equal(r4.ok, true, r4.errors.join('\n'))

    const badWrapper = commitFiles(
      repo,
      {
        'apps/api/src/services/relay-magpie-artifacts-runtime.ts':
          'export function injectArtifactRuntime(html: string): string { return `<head>${html}</head>` }\n',
      },
      'artifact html wrapper bypasses static controls',
    )
    const r4b = await checkPush({
      cwd: repo.dir,
      oldrev: cleanTs,
      newrev: badWrapper,
      ref: 'refs/heads/main',
    })
    assert.equal(r4b.ok, false)
    assert.match(r4b.errors.join('\n'), /服务端\/静态 HTML 控件单源红线/)
    assert.match(r4b.errors.join('\n'), /\[S4\]/)

    const cleanWrapper = commitFiles(
      repo,
      {
        'apps/api/src/services/relay-magpie-artifacts-runtime.ts':
          "import { ensureStaticHtmlControlsStyleTag } from '@ihui/shared/design/static-html-controls'\n" +
          'export function injectArtifactRuntime(html: string): string { return ensureStaticHtmlControlsStyleTag(`<head>${html}</head>`) }\n',
      },
      'artifact html wrapper injects shared static controls',
    )
    const r4c = await checkPush({
      cwd: repo.dir,
      oldrev: badWrapper,
      newrev: cleanWrapper,
      ref: 'refs/heads/main',
    })
    assert.equal(r4c.ok, true, r4c.errors.join('\n'))

    const deleted = commitFiles(
      repo,
      { [STATIC_CONTROLS_SOURCE_REL]: null },
      'delete static controls source',
    )
    const r5 = await checkPush({
      cwd: repo.dir,
      oldrev: cleanWrapper,
      newrev: deleted,
      ref: 'refs/heads/main',
    })
    assert.equal(r5.ok, false)
    assert.match(r5.errors.join('\n'), /服务端\/静态 HTML 控件单源红线/)
    assert.match(r5.errors.join('\n'), /唯一真相源缺失/)
  } finally {
    await cleanup(repo.dir)
  }
})

test('根护栏：改受保护文件未同批重封清单 → 接收端拦截；同批重封 → 放行', async () => {
  const repo = makeRepo()
  try {
    const md = '## 0. 全局铁律\n\n第一条\n\n## 1. 其它\n\n内容\n'
    const baseFiles = {
      'scripts/guardian-runner.mjs': 'export const runner = 1\n',
      'scripts/data/judgement-libs.json': '{"libs":[]}\n',
      'AGENTS.md': md,
      'scripts/git-guardian.mjs': 'export const guardian = 1\n',
    }
    const manifestFor = (files) =>
      JSON.stringify(
        {
          version: 1,
          targets: [
            {
              id: 'guardian-runner',
              path: 'scripts/guardian-runner.mjs',
              mode: 'file',
              sha256: sha256Of(files['scripts/guardian-runner.mjs']),
            },
            {
              id: 'judgement-libs',
              path: 'scripts/data/judgement-libs.json',
              mode: 'file',
              sha256: sha256Of(files['scripts/data/judgement-libs.json']),
            },
            {
              id: 'agents-ironlaw',
              path: 'AGENTS.md',
              mode: 'section',
              start: '## 0. 全局铁律',
              sha256: sha256Of(extractSection(md, '## 0. 全局铁律')),
            },
            {
              id: 'git-guardian',
              path: 'scripts/git-guardian.mjs',
              mode: 'file',
              sha256: sha256Of(files['scripts/git-guardian.mjs']),
            },
          ],
        },
        null,
        2,
      )
    const base = commitFiles(
      repo,
      { ...baseFiles, 'scripts/data/root-guard-manifest.json': manifestFor(baseFiles) },
      'base: root-guard manifest sealed',
    )
    const bad = commitFiles(
      repo,
      { 'scripts/guardian-runner.mjs': 'export const runner = 2\n' },
      'change guardian-runner without reseal',
    )
    const rBad = await checkPush({ cwd: repo.dir, oldrev: base, newrev: bad, ref: 'refs/heads/main' })
    assert.equal(rBad.ok, false)
    assert.match(rBad.errors.join('\n'), /根护栏清单不一致/)
    assert.match(rBad.errors.join('\n'), /guardian-runner/)

    const next = { ...baseFiles, 'scripts/guardian-runner.mjs': 'export const runner = 3\n' }
    const good = commitFiles(
      repo,
      { ...next, 'scripts/data/root-guard-manifest.json': manifestFor(next) },
      'change guardian-runner and reseal manifest',
    )
    const rGood = await checkPush({ cwd: repo.dir, oldrev: bad, newrev: good, ref: 'refs/heads/main' })
    assert.equal(rGood.ok, true, rGood.errors.join('\n'))
  } finally {
    await cleanup(repo.dir)
  }
})

test('i18n 键引用：把键挂到不存在的命名空间 → 推送接收端拦截；改回根命名空间取共享键 → 放行', async () => {
  const repo = makeRepo()
  try {
    const pack = JSON.stringify({
      publish: { accounts: { back: '返回' } },
      byokWizard: { prev: '上一步' },
    })
    const langs = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']
    const packs = Object.fromEntries(langs.map((l) => [`packages/i18n/messages/web/${l}.json`, pack]))
    const pageOk = "import { useTranslations } from 'next-intl'\nexport default function P(){ const t = useTranslations('publish'); return <span>{t('accounts.back')}</span> }\n"
    const base = commitFiles(repo, { ...packs, 'apps/web/app/x/page.tsx': pageOk }, 'base: i18n fixture')
    // 1) 引用挂错命名空间(publish 下没有 byokWizard.prev) ⇒ 接收端拦
    const badPage = "import { useTranslations } from 'next-intl'\nexport default function P(){ const t = useTranslations('publish'); return <span>{t('byokWizard.prev')}</span> }\n"
    const bad = commitFiles(repo, { 'apps/web/app/x/page.tsx': badPage }, 'bad: wrong namespace')
    const rBad = await checkPush({ cwd: repo.dir, oldrev: base, newrev: bad, ref: 'refs/heads/main' })
    assert.equal(rBad.ok, false)
    assert.match(rBad.errors.join('\n'), /i18n 键引用门/)
    assert.match(rBad.errors.join('\n'), /byokWizard\.prev/)
    // 2) 改成根命名空间取共享键 ⇒ 放行
    const goodPage = "import { useTranslations } from 'next-intl'\nexport default function P(){ const tRoot = useTranslations(); return <span>{tRoot('byokWizard.prev')}</span> }\n"
    const good = commitFiles(repo, { 'apps/web/app/x/page.tsx': goodPage }, 'good: root namespace')
    const rGood = await checkPush({ cwd: repo.dir, oldrev: bad, newrev: good, ref: 'refs/heads/main' })
    assert.equal(rGood.ok, true, rGood.errors.join('\n'))
  } finally {
    await cleanup(repo.dir)
  }
})

test('i18n 词条值回退：新文案被改回上一版旧值 → 推送接收端拦截；带 i18n-value-revert-ok 说明的定向还原 → 放行', async () => {
  const repo = makeRepo()
  try {
    const file = 'packages/i18n/messages/web/zh-CN.json'
    const pack = (label) => JSON.stringify({ app: { label } }, null, 2) + '\n'
    commitFiles(repo, { [file]: pack('旧文案') }, 'c1: 旧文案')
    const c2 = commitFiles(repo, { [file]: pack('新文案') }, 'c2: 新文案上线')
    const bad = commitFiles(repo, { [file]: pack('旧文案') }, 'c3: 合并旧基线误回退')
    const rBad = await checkPush({ cwd: repo.dir, oldrev: c2, newrev: bad, ref: 'refs/heads/main' })
    assert.equal(rBad.ok, false)
    assert.equal(rBad.stats.i18nValue, 'violation')
    assert.match(rBad.errors.join('\n'), /i18n 词条值回退门/)
    assert.match(rBad.errors.join('\n'), /app\.label/)
    assert.match(rBad.errors.join('\n'), /旧文案/)
    const waived = commitFiles(
      repo,
      { [file]: pack('新文案') },
      'c4: 定向恢复新文案\n\ni18n-value-revert-ok: 恢复 c2 已上线文案',
    )
    const rWaived = await checkPush({ cwd: repo.dir, oldrev: bad, newrev: waived, ref: 'refs/heads/main' })
    assert.equal(rWaived.ok, true, rWaived.errors.join('\n'))
    assert.equal(rWaived.stats.i18nValue, 'ok')
    const fresh = commitFiles(repo, { [file]: pack('全新文案') }, 'c5: 全新文案')
    const rFresh = await checkPush({ cwd: repo.dir, oldrev: waived, newrev: fresh, ref: 'refs/heads/main' })
    assert.equal(rFresh.ok, true, rFresh.errors.join('\n'))
  } finally {
    await cleanup(repo.dir)
  }
})

test('i18n 词条值回退：合并提交本身把新文案合回旧值（TREESAME 于第二父）→ --full-history 仍需拦截', async () => {
  const repo = makeRepo()
  try {
    const file = 'packages/i18n/messages/web/zh-CN.json'
    const pack = (label) => JSON.stringify({ app: { label } }, null, 2) + '\n'
    const branch = repo.git(['symbolic-ref', '--short', 'HEAD'])
    const c1 = commitFiles(repo, { [file]: pack('旧文案') }, 'c1: 旧文案')
    const c2 = commitFiles(repo, { [file]: pack('新文案') }, 'c2: 新文案上线')
    repo.git(['checkout', '-q', '-b', 'side', c1])
    commitFiles(repo, { 'docs/side.md': 'side\n' }, 'side: 无关改动')
    repo.git(['checkout', '-q', branch])
    repo.git(['merge', '--no-ff', '--no-commit', 'side'])
    write(repo.dir, file, pack('旧文案'))
    repo.git(['add', '-A'])
    repo.git(['commit', '-q', '-m', 'merge: 解决冲突时误抄旧词条'])
    const mergeSha = repo.git(['rev-parse', 'HEAD'])
    const r = await checkPush({ cwd: repo.dir, oldrev: c2, newrev: mergeSha, ref: 'refs/heads/main' })
    assert.equal(r.ok, false)
    assert.equal(r.stats.i18nValue, 'violation')
    assert.match(r.errors.join('\n'), /i18n 词条值回退门/)
    assert.match(r.errors.join('\n'), /app\.label/)
  } finally {
    await cleanup(repo.dir)
  }
})

test('i18n 词条删除：未声明删键 → 接收端拦截；带 i18n-key-removal-ok 或已登记删键台账 → 放行', async () => {
  const repo = makeRepo()
  try {
    const file = 'packages/i18n/messages/web/zh-CN.json'
    const pack = (obj) => JSON.stringify(obj, null, 2) + '\n'
    const base = commitFiles(repo, { [file]: pack({ app: { label: '文案', hint: '提示', extra: '多余' } }) }, 'base: 三个词条')
    const bad = commitFiles(repo, { [file]: pack({ app: { label: '文案', hint: '提示' } }) }, 'bad: 未声明删除 app.extra')
    const rBad = await checkPush({ cwd: repo.dir, oldrev: base, newrev: bad, ref: 'refs/heads/main' })
    assert.equal(rBad.ok, false)
    assert.equal(rBad.stats.i18nValue, 'violation')
    assert.match(rBad.errors.join('\n'), /未声明词条/)
    assert.match(rBad.errors.join('\n'), /app\.extra/)
    const byMarker = commitFiles(
      repo,
      { [file]: pack({ app: { label: '文案' } }) },
      'chore(i18n): 清理死词条 app.hint\n\ni18n-key-removal-ok: 确认 app.hint 零引用清理',
    )
    const rMarker = await checkPush({ cwd: repo.dir, oldrev: bad, newrev: byMarker, ref: 'refs/heads/main' })
    assert.equal(rMarker.ok, true, rMarker.errors.join('\n'))
    assert.equal(rMarker.stats.i18nValue, 'ok')
    const ledger = JSON.stringify(
      {
        removals: [
          {
            file,
            keys: ['app.label'],
            reason: '测试登记删除最新一枚词条',
            until: '2027-06-01',
          },
        ],
      },
      null,
      2,
    )
    const byLedger = commitFiles(
      repo,
      { [file]: pack({ app: {} }), 'scripts/data/i18n-key-removals.json': ledger },
      'chore(i18n): 登记并清理 app.label',
    )
    const rLedger = await checkPush({ cwd: repo.dir, oldrev: byMarker, newrev: byLedger, ref: 'refs/heads/main' })
    assert.equal(rLedger.ok, true, rLedger.errors.join('\n'))
    assert.equal(rLedger.stats.i18nValue, 'ok')
  } finally {
    await cleanup(repo.dir)
  }
})

test('i18n 整份语言包删除：未声明删整文件 → 接收端拦截；带 i18n-key-removal-ok → 放行', async () => {
  const repo = makeRepo()
  try {
    const file = 'packages/i18n/messages/web/zh-CN.json'
    const pack = JSON.stringify({ app: { label: '文案' } }, null, 2) + '\n'
    const base = commitFiles(repo, { [file]: pack }, 'base: 完整语言包')
    const removed = commitFiles(repo, { [file]: null }, 'bad: 整份语言包被删但未声明')
    const rBad = await checkPush({ cwd: repo.dir, oldrev: base, newrev: removed, ref: 'refs/heads/main' })
    assert.equal(rBad.ok, false)
    assert.equal(rBad.stats.i18nValue, 'violation')
    assert.match(rBad.errors.join('\n'), /整份 i18n 语言包被删除/)
    const restored = commitFiles(repo, { [file]: pack }, 'restore: 恢复语言包')
    const waivedDelete = commitFiles(
      repo,
      { [file]: null },
      'chore(i18n): 下线整份测试语言包\n\ni18n-key-removal-ok: 测试整包下线声明',
    )
    const rGood = await checkPush({ cwd: repo.dir, oldrev: restored, newrev: waivedDelete, ref: 'refs/heads/main' })
    assert.equal(rGood.ok, true, rGood.errors.join('\n'))
    assert.equal(rGood.stats.i18nValue, 'ok')
  } finally {
    await cleanup(repo.dir)
  }
})

test('i18n 词条值回退：跨多个版本抄回更早旧值（A→B→C→A）→ 仍被历史旧值判据拦截', async () => {
  const repo = makeRepo()
  try {
    const file = 'packages/i18n/messages/web/zh-CN.json'
    const pack = (label) => JSON.stringify({ app: { label } }, null, 2) + '\n'
    const c1 = commitFiles(repo, { [file]: pack('最初旧文案') }, 'c1: 最初旧文案')
    const c2 = commitFiles(repo, { [file]: pack('第二版文案') }, 'c2: 第二版文案')
    const c3 = commitFiles(repo, { [file]: pack('第三版新文案') }, 'c3: 第三版新文案')
    const revertToC1 = commitFiles(repo, { [file]: pack('最初旧文案') }, 'c4: 整文件抄回两版前的旧文案')
    const r = await checkPush({ cwd: repo.dir, oldrev: c3, newrev: revertToC1, ref: 'refs/heads/main' })
    assert.equal(r.ok, false)
    assert.equal(r.stats.i18nValue, 'violation')
    assert.match(r.errors.join('\n'), /i18n 词条值回退门/)
    assert.match(r.errors.join('\n'), /app\.label/)
    assert.match(r.errors.join('\n'), /最初旧文案/)
    assert.ok(c1 && c2)
  } finally {
    await cleanup(repo.dir)
  }
})

test('i18n 合并丢改动：分支全新文案被合并结果覆盖（结果与第一父相同）→ 三路核对拦截；带 i18n-merge-drop-ok 放行', async () => {
  const repo = makeRepo()
  try {
    const file = 'packages/i18n/messages/web/zh-CN.json'
    const pack = (label) => JSON.stringify({ app: { label } }, null, 2) + '\n'
    const branch = repo.git(['symbolic-ref', '--short', 'HEAD'])
    const base = commitFiles(repo, { [file]: pack('旧文案') }, 'base: 旧文案')
    repo.git(['checkout', '-q', '-b', 'feature', base])
    commitFiles(repo, { [file]: pack('分支全新文案') }, 'feature: 全新文案')
    repo.git(['checkout', '-q', branch])
    const main = commitFiles(repo, { 'docs/main.md': 'main\n' }, 'main: 无关改动')
    repo.git(['merge', '--no-ff', '--no-commit', 'feature'])
    write(repo.dir, file, pack('旧文案'))
    repo.git(['add', '-A'])
    repo.git(['commit', '-q', '-m', 'merge: 误保留旧文件丢掉分支新文案'])
    const mergeBad = repo.git(['rev-parse', 'HEAD'])
    const rBad = await checkPush({ cwd: repo.dir, oldrev: main, newrev: mergeBad, ref: 'refs/heads/main' })
    assert.equal(rBad.ok, false, `${JSON.stringify(rBad.stats)} ${rBad.errors.join(' | ')}`)
    assert.equal(rBad.stats.i18nValue, 'violation')
    assert.match(rBad.errors.join('\n'), /合并丢弃父提交近期改动/)
    assert.match(rBad.errors.join('\n'), /分支全新文案/)

    repo.git(['checkout', '-q', '-b', 'feature2', mergeBad])
    commitFiles(repo, { [file]: pack('第二分支新文案') }, 'feature2: 第二分支文案')
    repo.git(['checkout', '-q', branch])
    const main2 = commitFiles(repo, { 'docs/main2.md': 'main2\n' }, 'main: 再加无关改动')
    repo.git(['merge', '--no-ff', '--no-commit', 'feature2'])
    write(repo.dir, file, pack('旧文案'))
    repo.git(['add', '-A'])
    repo.git([
      'commit',
      '-q',
      '-m',
      'merge: 有意舍弃第二分支文案\n\ni18n-merge-drop-ok: 产品确认不采用该分支文案',
    ])
    const mergeGood = repo.git(['rev-parse', 'HEAD'])
    const rGood = await checkPush({ cwd: repo.dir, oldrev: main2, newrev: mergeGood, ref: 'refs/heads/main' })
    assert.equal(rGood.ok, true, rGood.errors.join('\n'))
    assert.equal(rGood.stats.i18nValue, 'ok')
  } finally {
    await cleanup(repo.dir)
  }
})

test('i18n 合并丢新增语言包：分支新增整份语言包被合并结果丢弃（净树同第一父）→ 三路核对拦截', async () => {
  const repo = makeRepo()
  try {
    const file = 'packages/i18n/messages/web/zh-CN.json'
    const pack = JSON.stringify({ app: { label: '新语言包文案' } }, null, 2) + '\n'
    const branch = repo.git(['symbolic-ref', '--short', 'HEAD'])
    const base = commitFiles(repo, { 'docs/base.md': 'base\n' }, 'base: 无语言包')
    repo.git(['checkout', '-q', '-b', 'feature-add-locale', base])
    commitFiles(repo, { [file]: pack }, 'feature: 新增整份语言包')
    repo.git(['checkout', '-q', branch])
    const main = commitFiles(repo, { 'docs/main.md': 'main\n' }, 'main: 无关改动')
    repo.git(['merge', '--no-ff', '--no-commit', 'feature-add-locale'])
    fs.rmSync(path.join(repo.dir, file), { force: true })
    repo.git(['add', '-A'])
    repo.git(['commit', '-q', '-m', 'merge: 误删分支新增的整份语言包'])
    const mergeBad = repo.git(['rev-parse', 'HEAD'])
    const rBad = await checkPush({ cwd: repo.dir, oldrev: main, newrev: mergeBad, ref: 'refs/heads/main' })
    assert.equal(rBad.ok, false, `${JSON.stringify(rBad.stats)} ${rBad.errors.join(' | ')}`)
    assert.equal(rBad.stats.i18nValue, 'violation')
    assert.match(rBad.errors.join('\n'), /合并丢弃第二父新增的整份语言包/)
  } finally {
    await cleanup(repo.dir)
  }
})

test('i18n 删键台账过期：until 早于提交日期 → 不再作为豁免，接收端拦截', async () => {
  const repo = makeRepo()
  try {
    const file = 'packages/i18n/messages/web/zh-CN.json'
    const pack = (obj) => JSON.stringify(obj, null, 2) + '\n'
    const base = commitFiles(repo, { [file]: pack({ app: { label: '待删文案' } }) }, 'base: 含待删词条')
    const expiredLedger = JSON.stringify(
      {
        removals: [
          {
            file,
            keys: ['app.label'],
            reason: '历史已过期的删键登记',
            until: '2020-01-01',
          },
        ],
      },
      null,
      2,
    )
    const bad = commitFiles(
      repo,
      { [file]: pack({ app: {} }), 'scripts/data/i18n-key-removals.json': expiredLedger },
      'chore(i18n): 借用过期台账删除 app.label',
    )
    const rBad = await checkPush({ cwd: repo.dir, oldrev: base, newrev: bad, ref: 'refs/heads/main' })
    assert.equal(rBad.ok, false, `${JSON.stringify(rBad.stats)} ${rBad.errors.join(' | ')}`)
    assert.equal(rBad.stats.i18nValue, 'violation')
    assert.match(rBad.errors.join('\n'), /未声明词条/)
    assert.match(rBad.errors.join('\n'), /app\.label/)
  } finally {
    await cleanup(repo.dir)
  }
})

test('@ihui 通配子路径缺导出符号(TS2459) → 接收端拦截;导出存在 → 放行', async () => {
  const repo = makeRepo()
  try {
    const base = commitFiles(
      repo,
      {
        'packages/shared/package.json': JSON.stringify({
          name: '@ihui/shared',
          exports: {
            './utils/*': {
              types: './src/utils/*.ts',
              import: './src/utils/*.ts',
              default: './src/utils/*.ts',
            },
          },
        }),
        'packages/shared/src/utils/m.ts': 'export type A = string\nexport const a = 1\n',
        'apps/web/src/x.ts': 'export const x = 1\n',
      },
      'base',
    )
    const bad = commitFiles(
      repo,
      {
        'apps/web/src/x.ts':
          "import type { A, Missing } from '@ihui/shared/utils/m'\n" +
          'export const v: A | null = null\n' +
          'export const m: Missing | null = null\n',
      },
      'import missing symbol from wildcard subpath',
    )
    const rBad = await checkPush({ cwd: repo.dir, oldrev: base, newrev: bad, ref: 'refs/heads/main' })
    assert.equal(rBad.ok, false, rBad.errors.join('\n'))
    assert.match(rBad.errors.join('\n'), /Missing/)
    assert.match(rBad.errors.join('\n'), /xlsx|x\.ts/)
    const good = commitFiles(
      repo,
      {
        'apps/web/src/x.ts':
          "import type { A } from '@ihui/shared/utils/m'\nexport const v: A | null = null\n",
      },
      'use real export',
    )
    const rGood = await checkPush({ cwd: repo.dir, oldrev: bad, newrev: good, ref: 'refs/heads/main' })
    assert.equal(rGood.ok, true, rGood.errors.join('\n'))
  } finally {
    await cleanup(repo.dir)
  }
})

test('apps/web 未使用导入(TS6133 noUnusedLocals) → 接收端拦截;删除未用导入 → 放行', async () => {
  const repo = makeRepo()
  try {
    const base = commitFiles(
      repo,
      {
        'apps/web/tsconfig.json': JSON.stringify({ compilerOptions: { noUnusedLocals: true } }),
        'apps/web/src/tap.ts': 'export function Tap() {\n  return 1\n}\n',
        'apps/web/src/a.ts': "import { Tap } from './tap'\nexport const v = Tap()\n",
      },
      'base',
    )
    const bad = commitFiles(
      repo,
      {
        'apps/web/src/a.ts': "import { Tap } from './tap'\nexport const v = 1\n",
      },
      'drop usage but keep unused import',
    )
    const rBad = await checkPush({ cwd: repo.dir, oldrev: base, newrev: bad, ref: 'refs/heads/main' })
    assert.equal(rBad.ok, false, rBad.errors.join('\n'))
    assert.match(rBad.errors.join('\n'), /Tap/)
    assert.match(rBad.errors.join('\n'), /TS6133/)
    const good = commitFiles(
      repo,
      { 'apps/web/src/a.ts': 'export const v = 1\n' },
      'remove unused import',
    )
    const rGood = await checkPush({ cwd: repo.dir, oldrev: bad, newrev: good, ref: 'refs/heads/main' })
    assert.equal(rGood.ok, true, rGood.errors.join('\n'))
  } finally {
    await cleanup(repo.dir)
  }
})
