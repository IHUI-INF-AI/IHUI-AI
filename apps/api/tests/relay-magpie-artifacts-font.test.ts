import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { ARTIFACT_RUNTIME_JS } from '../src/services/relay-magpie-artifacts-runtime.js'

describe('Magpie Artifacts 字体统一', () => {
  it('运行时给 Chart.js 注入 HarmonyOS Sans SC 默认字体（即使晚于运行时加载）', () => {
    const win: Record<string, unknown> = { claude: { use: () => null } }
    runInNewContext(ARTIFACT_RUNTIME_JS, { window: win })
    win.Chart = { defaults: { font: { family: 'sans-serif' } } }
    const chart = win.Chart as { defaults: { font: { family: string } } }
    expect(chart.defaults.font.family).toContain('HarmonyOS Sans SC UI')
  })

  it('运行时给已存在的 Chart 实例默认值补上 HarmonyOS Sans SC', () => {
    const chart = { defaults: { font: { family: 'Arial' } } }
    const win: Record<string, unknown> = { claude: { use: () => null }, Chart: chart }
    runInNewContext(ARTIFACT_RUNTIME_JS, { window: win })
    expect(chart.defaults.font.family).toContain('HarmonyOS Sans SC UI')
  })

  it('fonts.css 给 body 与 SVG 文本兜底项目字体', () => {
    const css = readFileSync(
      new URL('../src/services/relay-magpie-artifacts-libs/fonts.css', import.meta.url),
      'utf8',
    )
    expect(css).toContain('html,body{font-family')
    expect(css).toContain('svg text{font-family')
    expect(css).toContain('HarmonyOS Sans SC UI')
    expect(css).not.toContain('kbd, kbd *')
  })
})
