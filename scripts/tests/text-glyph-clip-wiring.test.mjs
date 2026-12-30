// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkTextGlyphClipRange } from '../check-text-glyph-clip.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8')

test('中文截断文字裁顶守门已接全链通道且无跳过变量', () => {
  const pre = read('scripts/lib/pre-commit-hook.js')
  assert.match(pre, /check-text-glyph-clip\.mjs --staged/)

  const guardian = read('scripts/guardian-runner.mjs')
  assert.match(guardian, /id: '364'/)
  assert.match(guardian, /id: '364p'/)

  const pkg = JSON.parse(read('package.json'))
  assert.equal(typeof pkg.scripts['check:text-glyph-clip'], 'string')
  assert.equal(typeof pkg.scripts['check:text-glyph-clip:staged'], 'string')
  assert.equal(typeof pkg.scripts['check:text-glyph-clip:self-test'], 'string')

  const webPre = read('scripts/web-prebuild.mjs')
  assert.match(webPre, /text-glyph-clip-check/)

  const land = read('scripts/land-file.mjs')
  assert.match(land, /check-text-glyph-clip\.mjs', '--staged'/)

  const osl = read('scripts/object-space-land.mjs')
  assert.match(osl, /function runTextGlyphClipGate/)
  assert.match(osl, /\[gate, '--rev', tree, '--base', base, '--only'/)

  const push = read('scripts/lib/push-gate-check.mjs')
  assert.match(push, /import \{ checkTextGlyphClipRange \} from '\.\.\/check-text-glyph-clip\.mjs'/)
  assert.match(push, /中文截断文字顶部裁切红线/)

  const gate = read('scripts/check-text-glyph-clip.mjs')
  assert.match(gate, /export function checkTextGlyphClipRange/)

  const doc = read('docs/UI_GUIDELINES.md')
  assert.match(doc, /check-text-glyph-clip\.mjs/)
  assert.match(doc, /push-gate-check\.mjs/)
  const agents = read('AGENTS.md')
  assert.match(agents, /中文截断文字禁止 leading-none/)
  assert.match(agents, /check-text-glyph-clip\.mjs/)

  for (const file of [
    'scripts/lib/pre-commit-hook.js',
    'scripts/land-file.mjs',
    'scripts/object-space-land.mjs',
    'scripts/lib/push-gate-check.mjs',
    'scripts/check-text-glyph-clip.mjs',
  ]) {
    assert.doesNotMatch(
      read(file),
      /(?:HUSKY_SKIP|BYPASS|SKIP)[A-Z_]*(?:TEXT_GLYPH|GLYPH_CLIP)|(?:TEXT_GLYPH|GLYPH_CLIP)[A-Z_]*(?:SKIP|BYPASS)/i,
      `${file} 不得为中文截断文字裁顶守门留跳过变量`,
    )
  }
})

test('区间审计复用唯一判据:直接违规与跨文件公共类名常量带红未改动消费方都能拦住', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-text-glyph-range-'))
  const git = (args) =>
    execFileSync('git', args, { cwd: dir, encoding: 'utf8', windowsHide: true }).trim()
  const write = (rel, content) => {
    const abs = path.join(dir, rel)
    fs.mkdirSync(path.dirname(abs), { recursive: true })
    fs.writeFileSync(abs, content, 'utf8')
  }
  try {
    git(['init', '-q'])
    git(['config', 'user.email', 'glyph-test@example.com'])
    git(['config', 'user.name', 'glyph-test'])
    write('packages/shared/src/nav-classes.ts', "export const MENU_BASE = 'flex items-center'\n")
    write(
      'apps/web/src/components/Menu.tsx',
      'import { MENU_BASE } from \'../../../packages/shared/src/nav-classes\'\nexport const Menu = () => <div className={MENU_BASE}><span className="truncate">社区</span></div>\n',
    )
    git(['add', '-A'])
    git(['commit', '-q', '-m', 'base'])
    const base = git(['rev-parse', 'HEAD'])

    write(
      'packages/shared/src/nav-classes.ts',
      "export const MENU_BASE = 'flex items-center leading-none'\n",
    )
    git(['add', '-A'])
    git(['commit', '-q', '-m', 'bad constant'])
    const bad = git(['rev-parse', 'HEAD'])
    const rBad = checkTextGlyphClipRange({
      root: dir,
      base,
      target: bad,
      only: ['packages/shared/src/nav-classes.ts'],
    })
    assert.equal(rBad.error, null)
    assert.equal(rBad.ok, false)
    assert.ok(
      rBad.violations.some((v) => v.file === 'apps/web/src/components/Menu.tsx' && v.rule === 'R2'),
      JSON.stringify(rBad.violations),
    )

    write('packages/shared/src/nav-classes.ts', "export const MENU_BASE = 'flex items-center'\n")
    git(['add', '-A'])
    git(['commit', '-q', '-m', 'fix constant'])
    const fixed = git(['rev-parse', 'HEAD'])
    const rFixed = checkTextGlyphClipRange({
      root: dir,
      base: bad,
      target: fixed,
      only: ['packages/shared/src/nav-classes.ts'],
    })
    assert.equal(rFixed.error, null)
    assert.equal(rFixed.ok, true, JSON.stringify(rFixed.violations))

    write('docs/note.md', '# 非产品源码改动\n')
    git(['add', '-A'])
    git(['commit', '-q', '-m', 'docs only'])
    const docsOnly = git(['rev-parse', 'HEAD'])
    const rDocs = checkTextGlyphClipRange({
      root: dir,
      base: fixed,
      target: docsOnly,
      only: ['docs/note.md'],
    })
    assert.equal(rDocs.error, null)
    assert.equal(rDocs.ok, true)
    assert.equal(rDocs.scanned, 0)
  } finally {
    for (let i = 0; i < 30; i += 1) {
      try {
        fs.rmSync(dir, { recursive: true, force: true })
        break
      } catch (e) {
        if (i === 29) throw e
      }
    }
  }
})
