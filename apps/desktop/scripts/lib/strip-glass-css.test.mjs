// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { stripGlassCss, stripGlassFromHtml } from './strip-glass-css.mjs'

test('整段玻璃规则、@supports 包裹层与玻璃声明都被剥掉', () => {
  const css = `
    .keep { color: red; background: #fff; }
    .backdrop-blur { --tw-backdrop-blur: blur(8px); backdrop-filter: var(--tw-backdrop-blur); }
    .mixed { background: #fff; -webkit-backdrop-filter: blur(2px); color: blue; }
    @supports ((-webkit-backdrop-filter: blur(0)) or (backdrop-filter: blur(0))) {
      .wrapped { color: green; }
    }
    :root { --color-glass-bg: rgba(255,255,255,.4); --color-foreground: #111; }
  `
  const out = stripGlassCss(css)
  assert.ok(out.includes('.keep'))
  assert.ok(out.includes('color: blue'))
  assert.ok(out.includes('--color-foreground: #111'))
  assert.ok(!/backdrop|glass/i.test(out), out)
})

test('HTML 只清 style 块与内联 style，不动正文', () => {
  const html = `<style>.backdrop-blur{backdrop-filter:blur(8px)}.ok{color:red}</style><p>glass 文案保留</p><div class="ok">ok</div>`
  const out = stripGlassFromHtml(html)
  assert.ok(!out.includes('backdrop-filter'))
  assert.ok(out.includes('.ok{color:red}'))
  assert.ok(out.includes('glass 文案保留'))
})

// 装车断言(AGENTS §0.9「造好没装车 = 没有」):本模块必须真的被两个离线页入口调用。
// 此前它只有本测试引用、生成脚本从不调用 ⇒ 快照里的玻璃定义随安装包出厂而无人拦。
test('data URI 的 base64 正文偶然含 glass 字样不被误判为残留', () => {
  const dataUri = 'url("data:font/woff2;base64,AAAAEGlassBBBB")'
  const css = `.icon{background-image:${dataUri}}`
  assert.equal(stripGlassCss(css), css)
})

test('两个离线页入口都接线了去玻璃化', () => {
  const here = path.dirname(fileURLToPath(import.meta.url))
  const scripts = path.resolve(here, '..')
  const sync = readFileSync(path.join(scripts, 'sync-offline-shell.mjs'), 'utf8')
  const build = readFileSync(path.join(scripts, 'build-offline-page.mjs'), 'utf8')
  assert.match(sync, /stripGlassFromHtml\(compact\.html\)/, 'sync 未对 shell-compact.html 去玻璃')
  assert.match(sync, /stripGlassFromHtml\(wide\.html\)/, 'sync 未对 shell-wide.html 去玻璃')
  assert.match(sync, /stripGlassCss\(cssParts\.join/, 'sync 未对 shell.css 去玻璃')
  assert.match(build, /stripGlassFromHtml\(html\)/, 'build 未对最终 index.html 去玻璃')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
