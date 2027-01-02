// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = join(__dirname, '..')

describe('RN 字体门不得回退系统字体', () => {
  it('App.tsx 只在三档项目字体就绪后挂载业务树，失败/超时走显式重试页', () => {
    const app = readFileSync(join(ROOT, 'App.tsx'), 'utf8')
    expect(app).toContain("const fontReady = fontsLoaded || Platform.OS === 'web'")
    expect(app).toContain(
      'const fontLoadFailed = !fontReady && (Boolean(fontError) || fontGateExpired)',
    )
    expect(app).toContain('<FontLoadFailureScreen onRetry={handleFontRetry} />')
    expect(app).not.toMatch(/以系统字体继续启动|fontReady\s*=\s*fontsLoaded\s*\|\|\s*fontError/)
  })

  it('字体失败页用项目设计令牌与重试文案，不静默进入业务页', () => {
    const screen = readFileSync(join(ROOT, 'src/components/FontLoadFailureScreen.tsx'), 'utf8')
    expect(screen).toContain("t('common.loadFailed')")
    expect(screen).toContain("t('common.retry')")
    expect(screen).toContain('RN_FONT_FAMILIES.sans')
    expect(screen).toContain('paletteFor')
  })
})
