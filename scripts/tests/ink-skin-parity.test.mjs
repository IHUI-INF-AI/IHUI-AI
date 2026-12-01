// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「水墨山河」跨端色板对账(2026-12-01 立)。
 *
 * 为什么需要这道对账:
 *   皮肤色板的唯一真相源是 packages/design-tokens/src/skins.ts,
 *   但 web 的装饰墨色与小程序的主题变量在 CSS 里各要落一份十六进制(运行时拿不到 TS 常量)。
 *   两份一旦漂移,用户看到的就是"网页是宣纸、小程序是灰纸",而没有任何门能发现。
 *   这里把三份逐键比对:skins.ts ↔ web globals.css ↔ 小程序 app.css。
 *
 * 口径:
 *   - web: html[data-skin='ink'] 的 --ink-* 七色 ↔ INK_MOTIF;暗档 --ink-* ↔ 暗档覆盖值;
 *   - 小程序: .skin-ink 的六键 ↔ INK_SKIN.light;.dark.skin-ink 的六键 ↔ INK_SKIN.dark;
 *   - 版图路径: 必须存在且点数/长度在合理区间(防被手改成空串或整段标准地图)。
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

function read(relative) {
  return readFileSync(join(ROOT, relative), 'utf8')
}

/** 取 CSS 中某个选择器的声明块(按第一个 '{' 配对到 '}';这些块里没有嵌套规则) */
function cssBlock(css, selector) {
  const start = css.indexOf(selector)
  if (start < 0) return null
  const open = css.indexOf('{', start)
  const close = css.indexOf('}', open)
  return open < 0 || close < 0 ? null : css.slice(open + 1, close)
}

function cssVars(block) {
  const out = {}
  for (const match of block.matchAll(/--([\w-]+)\s*:\s*(#[0-9a-fA-F]{3,8})/g)) {
    out[match[1]] = match[2].toLowerCase()
  }
  return out
}

function tsSkin() {
  const text = read('packages/design-tokens/src/skins.ts')
  const light = text.match(/export const INK_SKIN[\s\S]*?light:\s*\{([\s\S]*?)\}/)
  const dark = text.match(/export const INK_SKIN[\s\S]*?dark:\s*\{([\s\S]*?)\}/)
  const motif = text.match(/export const INK_MOTIF = \{([\s\S]*?)\} as const/)
  assert.ok(light && dark && motif, 'skins.ts 里找不到 INK_SKIN / INK_MOTIF 结构')
  const parse = (src) => {
    const out = {}
    for (const m of src.matchAll(/(\w+):\s*'#([0-9a-fA-F]{6})'/g)) out[m[1]] = '#' + m[2].toLowerCase()
    return out
  }
  return { light: parse(light[1]), dark: parse(dark[1]), motif: parse(motif[1]) }
}

const SKIN_FILE = 'packages/design-tokens/src/skins.ts'

describe('ink skin / 色板对账', () => {
  const skin = tsSkin()

  it('skins.ts 自身六键齐全(亮/暗都不许缺键)', () => {
    for (const mode of ['light', 'dark']) {
      assert.deepEqual(
        Object.keys(skin[mode]).sort(),
        ['background', 'border', 'card', 'foreground', 'muted', 'primary'].sort(),
        `${mode} 档缺键`,
      )
    }
  })

  it('web globals.css 的 --ink-* 与 INK_MOTIF 逐键相等', () => {
    const css = read('apps/web/app/globals.css')
    const block = cssBlock(css, "html[data-skin='ink'] {")
    assert.ok(block, "globals.css 缺 html[data-skin='ink'] 块")
    const vars = cssVars(block)
    for (const [key, hex] of Object.entries(skin.motif)) {
      assert.equal(vars[`ink-${key}`], hex, `--ink-${key} 与 INK_MOTIF.${key} 不一致`)
    }
  })

  it('小程序 app.css 的 .skin-ink 六键与 INK_SKIN.light 逐键相等', () => {
    const css = read('apps/miniapp-taro/src/app.css')
    const block = cssBlock(css, '.skin-ink {')
    assert.ok(block, '小程序 app.css 缺 .skin-ink 块')
    const vars = cssVars(block)
    for (const [key, hex] of Object.entries(skin.light)) {
      assert.equal(vars[`color-${key}`], hex, `--color-${key} 与 INK_SKIN.light.${key} 不一致`)
    }
  })

  it('小程序暗档 .dark.skin-ink 与 INK_SKIN.dark 逐键相等', () => {
    const css = read('apps/miniapp-taro/src/app.css')
    const block = cssBlock(css, '.dark.skin-ink {')
    assert.ok(block, '小程序 app.css 缺 .dark.skin-ink 块')
    const vars = cssVars(block)
    for (const [key, hex] of Object.entries(skin.dark)) {
      assert.equal(vars[`color-${key}`], hex, `暗档 --color-${key} 与 INK_SKIN.dark.${key} 不一致`)
    }
  })

  it('版图路径存在且规模合理(防被替换成空串或整段超大地图)', () => {
    const text = read('packages/design-tokens/src/skins.ts')
    const path = text.match(/export const INK_MAP_PATH =\s*\n?\s*'([^']*)'/)
    assert.ok(path, 'skins.ts 缺 INK_MAP_PATH')
    const points = (path[1].match(/L/g) || []).length
    assert.ok(points > 200, `版图点数过少(${points}),疑似被截断`)
    assert.ok(path[1].length < 12000, `版图路径过长(${path[1].length} 字节),应保持在装饰用简化档`)
  })

  it('web 装饰墨色变量在暗档有覆盖(否则深底上纹样看不见)', () => {
    const css = read('apps/web/app/globals.css')
    const dark = cssBlock(css, "html.dark[data-skin='ink'] {")
    assert.ok(dark, "globals.css 缺 html.dark[data-skin='ink'] 块")
    const vars = cssVars(dark)
    assert.ok(vars['ink-ink'] && vars['ink-ink'] !== skin.motif.ink, '暗档 --ink-ink 未覆盖')
    assert.ok(vars['ink-tile'], '暗档 --ink-tile 未覆盖')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
