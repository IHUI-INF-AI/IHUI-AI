// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const repoRoot = join(__dirname, '..', '..', '..')
const sharedFeaturesDir = join(repoRoot, 'packages', 'app', 'src', 'features')
const nativeScreensDir = join(repoRoot, 'apps', 'mobile-rn', 'src', 'screens')

/**
 * 这 6 个共享屏在 RN 原生宿主里有独立实现,原生宿主用 `<NavBar>` + `<NavChrome>`
 * 画统一玻璃页头;共享屏自身的返回行只服务 Web/小程序,不重复加共享玻璃壳。
 * 新增例外必须在这里登记,否则本测试判红 —— 统一不是口头约定。
 */
const NATIVE_HOST_SHARED_SCREENS = new Set([
  'CourseDetailScreen.tsx',
  'DevicesScreen.tsx',
  'LiveDetailScreen.tsx',
  'ProfileScreen.tsx',
  'SettingsScreen.tsx',
  'StudyPublishScreen.tsx',
])

function walk(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    const stat = statSync(full)
    if (stat.isDirectory()) out.push(...walk(full))
    else if (name.endsWith('Screen.tsx')) out.push(full)
  }
  return out
}

describe('玻璃页头全端统一', () => {
  it('共享屏凡有返回键,必须使用 GlassHeader 或登记为原生宿主接管页', () => {
    const offenders: string[] = []
    for (const file of walk(sharedFeaturesDir)) {
      const source = readFileSync(file, 'utf8')
      if (!source.includes('BackChevron') || source.includes('GlassHeader')) continue
      const name = file.split(/[\\/]/).pop() ?? file
      if (!NATIVE_HOST_SHARED_SCREENS.has(name)) offenders.push(name)
    }
    expect(offenders).toEqual([])
  })

  it('原生 NavBar 页面必须全部包在 NavChrome 里(同一枚共享玻璃壳)', () => {
    const offenders: string[] = []
    for (const file of walk(nativeScreensDir)) {
      const source = readFileSync(file, 'utf8')
      if (!/<NavBar[\s>]/.test(source)) continue
      if (!source.includes('<NavChrome')) offenders.push(file)
    }
    expect(offenders).toEqual([])
  })

  it('NavChrome 不得再自绘第二套玻璃', () => {
    const source = readFileSync(
      join(repoRoot, 'apps', 'mobile-rn', 'src', 'components', 'NavChrome.tsx'),
      'utf8',
    )
    expect(source).toContain('GlassHeaderSurface')
    expect(source).not.toContain('NativeGlassSurface')
    expect(source).not.toContain('GlassBarLighting')
  })

  it('共享页与原生页共用同一条 10px 左右留边,不再出现贴屏幕的分叉', () => {
    const glass = readFileSync(
      join(repoRoot, 'packages', 'app', 'src', 'components', 'GlassHeader.tsx'),
      'utf8',
    )
    const nav = readFileSync(
      join(repoRoot, 'apps', 'mobile-rn', 'src', 'components', 'NavChrome.tsx'),
      'utf8',
    )
    expect(glass).toContain('GLASS_HEADER_INSET_PX = 10')
    expect(glass).toContain('inset = GLASS_HEADER_INSET_PX')
    expect(nav).toContain('GLASS_HEADER_INSET_PX')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
