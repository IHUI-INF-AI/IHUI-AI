// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//
// 生成式应用与资产原生屏：钉住同源接口、路由注册、以及「不内嵌 Web 工作区」。
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = join(__dirname, '..')
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8')
const NAV = read('src/navigation/RootNavigator.tsx')

describe('AssetsScreen 原生资产总览', () => {
  const SCREEN = read('src/screens/AssetsScreen.tsx')

  it('聚合六类资产接口并跳原生能力页', () => {
    expect(SCREEN).toContain('/api/publish/accounts/me')
    expect(SCREEN).toContain('/api/publish/stats?days=30')
    expect(SCREEN).toContain('getArtifacts({ page: 1, pageSize: 1 })')
    expect(SCREEN).toContain('listKnowledgeBases({ page: 1, pageSize: 1 })')
    expect(SCREEN).toContain('listMemoryEntries({})')
    expect(SCREEN).toContain('getBalance()')
    expect(SCREEN).toContain("'KnowledgeBaseList'")
  })

  it('路由已注册', () => {
    expect(NAV).toContain('Assets: undefined')
    expect(NAV).toContain('name="Assets" component={AssetsScreen}')
  })
})

describe('MyAppsScreen 原生我的应用', () => {
  const SCREEN = read('src/screens/MyAppsScreen.tsx')

  it('接 /api/gen-apps 列表并进原生 GenAppView', () => {
    expect(SCREEN).toContain('/api/gen-apps?page=')
    expect(SCREEN).toContain("navigate('GenAppView'")
    expect(SCREEN).not.toContain("navigate('WebView'")
    expect(SCREEN).not.toContain('WEB_BASE_URL')
  })

  it('路由已注册', () => {
    expect(NAV).toContain('MyApps: undefined')
    expect(NAV).toContain('name="MyApps" component={MyAppsScreen}')
  })
})

describe('AppSquareScreen 原生应用广场', () => {
  const SCREEN = read('src/screens/AppSquareScreen.tsx')

  it('接 /api/app-square 并在原生屏打开公开应用', () => {
    expect(SCREEN).toContain('/api/app-square?')
    expect(SCREEN).toContain("navigate('GenAppView'")
    expect(SCREEN).not.toContain("navigate('WebView'")
  })

  it('路由已注册', () => {
    expect(NAV).toContain('AppSquare: undefined')
    expect(NAV).toContain('name="AppSquare" component={AppSquareScreen}')
  })
})

describe('GenAppViewScreen 生成式应用原生浏览', () => {
  const SCREEN = read('src/screens/GenAppViewScreen.tsx')
  const BLOCKS = read('src/screens/GenAppBlocks.tsx')

  it('私有与公开两入口同源取数，不用 WebView', () => {
    expect(SCREEN).toContain('/api/public/gen-apps/')
    expect(SCREEN).toContain('/api/gen-apps/')
    expect(SCREEN).toContain('<GenAppBlocks')
    expect(SCREEN).not.toContain("navigate('WebView'")
    expect(SCREEN).not.toContain('WEB_BASE_URL')
  })

  it('区块渲染器覆盖首页常用类型', () => {
    expect(BLOCKS).toContain("case 'hero':")
    expect(BLOCKS).toContain("case 'text':")
    expect(BLOCKS).toContain("case 'image':")
    expect(BLOCKS).toContain("case 'card_grid':")
    expect(BLOCKS).toContain("case 'stat':")
  })

  it('路由已注册且参数齐备', () => {
    expect(NAV).toContain('GenAppView: { appId?: string; code?: string; title?: string; pagePath?: string }')
    expect(NAV).toContain('GenAppData: { appId: string; collectionKey: string; title?: string; collectionName?: string }')
    expect(NAV).toContain('GenAppSettings: { appId: string; title?: string }')
    expect(NAV).toContain('name="GenAppView" component={GenAppViewScreen}')
    expect(NAV).toContain('name="GenAppData" component={GenAppDataScreen}')
    expect(NAV).toContain('name="GenAppSettings" component={GenAppSettingsScreen}')
  })
})

describe('CapabilityMarketScreen 原生能力市场', () => {
  const SCREEN = read('src/screens/CapabilityMarketScreen.tsx')

  it('同源取 MCP 能力并原生启停', () => {
    expect(SCREEN).toContain('getCapabilities({ page: 1, page_size: 100, category: cat, q: search })')
    expect(SCREEN).toContain('enableCapability(cap.id)')
    expect(SCREEN).toContain('disableCapability(cap.id)')
  })

  it('路由已注册', () => {
    expect(NAV).toContain('CapabilityMarket: undefined')
    expect(NAV).toContain('name="CapabilityMarket" component={CapabilityMarketScreen}')
  })
})

describe('RecruitmentDetailScreen 原生招聘详情', () => {
  const SCREEN = read('src/screens/RecruitmentDetailScreen.tsx')

  it('同源取 /api/recruitment 并渲染要求与权益', () => {
    expect(SCREEN).toContain("fetchApi<RecruitmentPlan>('/api/recruitment')")
    expect(SCREEN).toContain('plan.requirements.map')
    expect(SCREEN).toContain('plan.benefits.map')
  })

  it('路由已注册', () => {
    expect(NAV).toContain('RecruitmentDetail: { id: string; title?: string }')
    expect(NAV).toContain('name="RecruitmentDetail" component={RecruitmentDetailScreen}')
  })
})

describe('GenAppDataScreen / GenAppSettingsScreen 数据与设置', () => {
  const DATA = read('src/screens/GenAppDataScreen.tsx')
  const SETTINGS = read('src/screens/GenAppSettingsScreen.tsx')

  it('数据页同源取记录并按权限审核', () => {
    expect(DATA).toContain('/records?')
    expect(DATA).toContain('collection: params.collectionKey')
    expect(DATA).toContain("status: 'approved'")
    expect(DATA).toContain("method: 'PATCH'")
  })

  it('设置页列出数据表并逐表进原生数据页', () => {
    expect(SETTINGS).toContain('/collections`')
    expect(SETTINGS).toContain("navigate(\n                    'GenAppData'")
  })
})
describe('CapabilityAppViewScreen 原生能力应用详情', () => {
  const SCREEN = read('src/screens/CapabilityAppViewScreen.tsx')

  it('同源取能力应用并原生渲染区块', () => {
    expect(SCREEN).toContain('getCapabilityApp(appId)')
    expect(SCREEN).toContain('block.kind')
    expect(SCREEN).not.toContain("navigate('WebView'")
    expect(SCREEN).not.toContain('WEB_BASE_URL')
  })

  it('我的应用与路由均已接原生入口', () => {
    const MYAPPS = read('src/screens/MyAppsScreen.tsx')
    expect(MYAPPS).toContain('listCapabilityApps()')
    expect(MYAPPS).toContain("navigate('CapabilityAppView'")
    expect(NAV).toContain('CapabilityAppView: { appId: string; title?: string }')
    expect(NAV).toContain('name="CapabilityAppView" component={CapabilityAppViewScreen}')
  })
})

describe('ForbiddenScreen 原生 403 状态页', () => {
  const SCREEN = read('src/screens/ForbiddenScreen.tsx')

  it('原生渲染无权限状态并可回首页', () => {
    expect(SCREEN).toContain('没有访问权限')
    expect(SCREEN).toContain("routes: [{ name: 'Main' }]")
    expect(SCREEN).not.toContain('WEB_BASE_URL')
  })

  it('路由已注册', () => {
    expect(NAV).toContain('Forbidden: undefined')
    expect(NAV).toContain('name="Forbidden" component={ForbiddenScreen}')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

describe('FeatureCenterScreen 原生功能中心', () => {
  const SCREEN = read('src/screens/FeatureCenterScreen.tsx')
  const LIST = read('src/screens/FeatureCenterListScreen.tsx')

  it('主屏同取 stats，五个入口逐项进原生列表', () => {
    expect(SCREEN).toContain('/api/feature-center/stats')
    expect(SCREEN).toContain("navigation.navigate('FeatureCenterList'")
    expect(SCREEN).not.toContain('WEB_BASE_URL')
  })

  it('列表屏按分区同取端点，不用 WebView', () => {
    expect(LIST).toContain('/api/feature-center/${section}')
    expect(LIST).not.toContain("navigate('WebView'")
    expect(NAV).toContain('FeatureCenter: undefined')
    expect(NAV).toContain('FeatureCenterList: { section: string; title?: string }')
  })
})
