import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  scanCssAlphaBackgrounds,
  scanNearOpaqueAlphaTokenSurfaces,
  scanSurfaceTokens,
  stripComments,
} from '../lib/no-glass-scan.mjs'

test('离线编译快照跳过装饰半透明与工具类定义误报，但结构令牌仍判红', () => {
  const fixture = mkdtempSync(path.join(tmpdir(), 'no-glass-offline-artifact-'))
  try {
    mkdirSync(path.join(fixture, 'apps/desktop/src-tauri/offline/source'), { recursive: true })
    mkdirSync(path.join(fixture, 'apps/web/app'), { recursive: true })
    mkdirSync(path.join(fixture, 'apps/web/src'), { recursive: true })
    const shellCss = [
      ':root{--color-success-tint:#4ade8024;--color-white-95:rgba(255,255,255,.95);--color-black-90:rgba(0,0,0,.9)}',
      '.bg-white\\/95{background-color:var(--color-white-95)}',
      '.bg-black\\/90{background-color:var(--color-black-90)}',
      '.decor{background:linear-gradient(90deg,rgba(34,211,238,.5),transparent)}',
    ].join('\n')
    const indexHtml = `<!doctype html><style>.decor{background:linear-gradient(90deg,#22d3ee80,#0000)}.bg-white\\/95{background-color:var(--color-white-95)}</style>`
    const badCss = '.bad{background:rgba(0,0,0,.4)}'
    const badTsx = 'export const X = () => <div className="bg-white-95" />'
    writeFileSync(path.join(fixture, 'apps/desktop/src-tauri/offline/source/shell.css'), shellCss)
    writeFileSync(path.join(fixture, 'apps/desktop/src-tauri/offline/index.html'), indexHtml)
    writeFileSync(path.join(fixture, 'apps/web/app/globals.css'), badCss)
    writeFileSync(path.join(fixture, 'apps/web/src/Bad.tsx'), badTsx)
    const entries = [
      ['apps/desktop/src-tauri/offline/source/shell.css', shellCss],
      ['apps/desktop/src-tauri/offline/index.html', indexHtml],
      ['apps/web/app/globals.css', badCss],
      ['apps/web/src/Bad.tsx', badTsx],
    ].map(([rel, source]) => ({ rel, source, raw: stripComments(source) }))

    const css = scanCssAlphaBackgrounds(fixture, entries)
    assert.ok(css.some((item) => item.includes('apps/web/app/globals.css') && item.includes('CSS 半透明背景')))
    assert.equal(css.some((item) => item.includes('/offline/')), false)

    const near = scanNearOpaqueAlphaTokenSurfaces(fixture, entries)
    assert.ok(near.some((item) => item.includes('apps/web/src/Bad.tsx') && item.includes('近实心透明档底色')))
    assert.equal(near.some((item) => item.includes('/offline/')), false)

    const tokens = scanSurfaceTokens(fixture, entries)
    assert.ok(tokens.some((item) => item.includes('offline/source/shell.css') && item.includes('结构面令牌半透明')))
  } finally {
    rmSync(fixture, { recursive: true, force: true })
  }
})

