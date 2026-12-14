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
 * 画统一页头;共享屏自身的返回行只服务 Web/小程序,不重复加共享玻璃壳。
 * 新增例外必须在这里登记,否则本测试判红 —— 统一不是口头约定。
 */
const NATIVE_HOST_SHARED_SCREENS = new Set([
  'CourseDetailScreen.tsx',
  'DevicesScreen.tsx',
  'LiveDetailScreen.tsx',
  'ProfileScreen.tsx',
  'SettingsScreen.tsx',
  'StudyPublishScreen.tsx',
  // 总管在途面板:真实页头由宿主 MasterScreen 的 PageShell.Header 承担,面板内 BackChevron
  // 只是二级返回;与 page-frame-layout 豁免清单一致,收编后必须从本表移除(见该表复核日期)。
  'MasterTasksScreen.tsx',
  'MasterApprovalsScreen.tsx',
])

/**
 * 原生屏里只保留两种自绘返回形态:
 * - CommunityScreen:整屏只有一枚返回键,没有标题栏,属于沉浸外壳;
 * - WebViewScreen 的 immersive 分支:远程控制独占画面,标题栏会压掉画面,
 *   非 immersive 分支已经走 PageHeader(本清单不豁免它,靠源码含 PageHeader 自然放行)。
 * 其余原生屏只要出现 BackChevron / ChevronLeft,必须走 PageHeader 或 NavChrome。
 */
const NATIVE_SELF_HEADER_EXCEPTIONS = new Set(['CommunityScreen.tsx'])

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

describe('页头全端统一', () => {
  it('共享屏凡有返回键,必须使用 PageHeader 或登记为原生宿主接管页', () => {
    const offenders: string[] = []
    for (const file of walk(sharedFeaturesDir)) {
      const source = readFileSync(file, 'utf8')
      // PageShell 是 2026-12-06 收口后的单一页面入口,内部只由 PageHeader /
      // HeaderSurface 画页头;直接 PageHeader 与 PageShell 都算已覆盖。
      if (
        !source.includes('BackChevron') ||
        source.includes('PageHeader') ||
        source.includes('PageShell')
      )
        continue
      const name = file.split(/[\\/]/).pop() ?? file
      if (!NATIVE_HOST_SHARED_SCREENS.has(name)) offenders.push(name)
    }
    expect(offenders).toEqual([])
  })

  it('原生 NavBar 页面必须全部包在 NavChrome 里(同一枚共享页头壳)', () => {
    const offenders: string[] = []
    for (const file of walk(nativeScreensDir)) {
      const source = readFileSync(file, 'utf8')
      if (!/<NavBar[\s>]/.test(source)) continue
      if (!source.includes('<NavChrome')) offenders.push(file)
    }
    expect(offenders).toEqual([])
  })

  it('原生屏不得绕过 PageHeader / NavChrome / PageShell 自绘标题返回行', () => {
    const offenders: string[] = []
    for (const file of walk(nativeScreensDir)) {
      const source = readFileSync(file, 'utf8')
      if (!/<BackChevron|<ChevronLeft/.test(source)) continue
      // PageShell 是 2026-12-06 收口后的单一页面入口,其 header 槽内部就是 PageHeader;
      // 此前只认字面量 <PageHeader/<NavChrome,会把已走 PageShell 的屏(EduAttendanceQr、
      // WebView 非 immersive 分支)误判成自绘头 —— 判据要与唯一入口同步,不是放水。
      if (
        source.includes('<PageHeader') ||
        source.includes('<NavChrome') ||
        source.includes('<PageShell')
      )
        continue
      const name = file.split(/[\\/]/).pop() ?? file
      if (!NATIVE_SELF_HEADER_EXCEPTIONS.has(name)) offenders.push(name)
    }
    expect(offenders).toEqual([])
  })

  it('NavChrome 不得再自绘第二套页头', () => {
    const source = readFileSync(
      join(repoRoot, 'apps', 'mobile-rn', 'src', 'components', 'NavChrome.tsx'),
      'utf8',
    )
    expect(source).toContain('HeaderSurface')
    expect(source).not.toContain('NativeGlassSurface')
    expect(source).not.toContain('GlassBarLighting')
  })

  it('共享页与原生页共用同一条页面留白(16dp),不再出现贴屏幕的分叉', () => {
    const headerSrc = readFileSync(
      join(repoRoot, 'packages', 'app', 'src', 'components', 'PageHeader.tsx'),
      'utf8',
    )
    const nav = readFileSync(
      join(repoRoot, 'apps', 'mobile-rn', 'src', 'components', 'NavChrome.tsx'),
      'utf8',
    )
    // 页头内缩不再自成一套 10dp,而是取页面留白唯一角色(2026-12-14 改判):
    // 页头左边缘 == 正文卡左边缘,用户不再看到标题比内容"多出来一点"。
    expect(headerSrc).toContain('HEADER_INSET_PX = rnSpacingFor.pagePadX')
    expect(headerSrc).toContain('inset = HEADER_INSET_PX')
    expect(nav).toContain('HEADER_INSET_PX')
  })

  it('共享页与原生页共用同一条 56px 页头高度', () => {
    const headerSrc = readFileSync(
      join(repoRoot, 'packages', 'app', 'src', 'components', 'PageHeader.tsx'),
      'utf8',
    )
    const nav = readFileSync(
      join(repoRoot, 'apps', 'mobile-rn', 'src', 'components', 'NavChrome.tsx'),
      'utf8',
    )
    expect(headerSrc).toContain('HEADER_HEIGHT_PX = 56')
    expect(headerSrc).toContain('minHeight: HEADER_HEIGHT_PX')
    expect(nav).toContain('HEADER_HEIGHT_PX')
    expect(nav).toContain('minHeight: HEADER_HEIGHT_PX')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
