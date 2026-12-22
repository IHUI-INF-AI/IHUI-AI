// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * StudyIndexScreen 薄壳契约测试。
 *
 * 判的是壳侧职责:视频/模型取数、25 项 props 映射、pageType 三态与返回逻辑、
 * 搜索/分类端口真实生效;共享屏渲染本身由 packages/app 套件负责。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { studyIndexScreenPropsCaptured } from './__mocks__/ihui-rn-app'

const { apiMocks, navBarMock } = vi.hoisted(() => ({
  apiMocks: { fetchApi: vi.fn(), fetchModels: vi.fn(), navigate: vi.fn(), goBack: vi.fn() },
  navBarMock: { props: [] as Array<Record<string, unknown>> },
}))

vi.mock('@ihui/api-client', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  fetchApi: apiMocks.fetchApi,
  fetchModels: apiMocks.fetchModels,
  fetchChatModels: apiMocks.fetchModels,
}))
vi.mock('@ihui/shared/utils', () => ({
  toUserFriendlyMessage: (e: unknown) => (e instanceof Error ? e.message : String(e)),
  apiFailureToError: (res: { error?: string }) => new Error(res.error ?? 'api failed'),
}))
vi.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: apiMocks.navigate, goBack: apiMocks.goBack }),
}))
vi.mock('@react-navigation/native-stack', () => ({}))
vi.mock('../src/i18n', async () => {
  const mod = (await import('../../../packages/i18n/messages/mobile-rn/zh-CN.json')) as {
    default?: Record<string, unknown>
  }
  const dict = mod.default ?? (mod as Record<string, unknown>)
  const t = (key: string) =>
    key.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), dict) ?? key
  return { useI18n: () => ({ t }) }
})
vi.mock('../src/context/ThemeContext', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))
vi.mock('../src/components/NavBar', () => ({
  NavBar: (props: Record<string, unknown>) => {
    navBarMock.props.push(props)
    return null
  },
}))
vi.mock('lucide-react-native', () => {
  const icons = {
    // ScreenStates 空态/错误态默认图标(真图标库)
    Inbox: () => null,
    TriangleAlert: () => null,
    Search: () => null,
    X: () => null,
    // @ihui/rn-app 替身转发真 SettingsScreen,模块求值即取这五个图标
    Check: () => null,
    ChevronRight: () => null,
    Moon: () => null,
    RefreshCw: () => null,
    Sun: () => null,
    // AboutScreen 的 about-icons 模块求值即取这九个图标
    Blocks: () => null,
    CircleDollarSign: () => null,
    Cpu: () => null,
    Database: () => null,
    Globe: () => null,
    Plug: () => null,
    ShieldCheck: () => null,
    Users: () => null,
    Workflow: () => null,
  }
  return new Proxy(icons, {
    get(target, prop) {
      if (prop in target) return target[prop as keyof typeof target]
      if (typeof prop === 'string' && prop !== 'then' && prop !== '__esModule') return () => null
      return undefined
    },
  })
})
vi.mock('@ihui/ui-native', () => ({
  // 2026-12-15:徽标单源(badgeBox/badgeTextStyle + 三档几何)同属 ui-native 公共出口。
  // 整包 mock 后缺一枚,徽标一渲染就抛「No "badgeBox" export」。
  badgeBox: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 2, borderRadius: 6 },
  badgeTextStyle: { fontSize: 12, fontWeight: '600' },
  BADGE_PADDING_X: 10,
  BADGE_PADDING_Y: 2,
  BADGE_RADIUS: 6,
  Checkbox: () => null,
  Radio: () => null,
  // 2026-12-14:buttonAppearance/buttonForeground 是按钮单一档新增的纯函数出口。
  // 整包 mock 后必须给符号,否则 StyleSheet 里一展开就抛
  // 「No "buttonAppearance" export is defined on the "@ihui/ui-native" mock」。
  buttonAppearance: () => ({
    minHeight: 36,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  }),
  buttonForeground: () => '#000',
  // 2026-12-14:玻璃弹层三件套(弹层遮罩浓度唯一源 modalScrim + Provider/Surface)。
  // 同属 ui-native 公共出口,整包 mock 后缺一枚就在挂载期抛。
  ModalHost: ({ children }: { children?: unknown }) => children,
  ModalPanel: ({ children }: { children?: unknown }) => children,
  modalScrim: () => 'rgba(0,0,0,0.3)',
  // 2026-12-14:按钮基座与同窗弹层宿主同属 ui-native 公共出口;本套件未点按钮,只保 children。
  Button: (props: { children?: unknown }) => props.children as never,
  SameWindowModalHost: () => null,
  // R18 外链单源:openExternal 是纯函数(真实现可留),setOpenExternalFailureHandler
  // 由 AppConfirmHost 挂载期调用 —— 整包 mock 后必须给符号,否则提示栈一挂就崩。
  openExternal: async () => true,
  setOpenExternalFailureHandler: () => {},
  setOpenAppSettingsFailureHandler: () => {},
  Tappable: () => null,
}))

import { StudyIndexScreen } from '../src/screens/StudyIndexScreen'

const VIDEO_ROWS = [
  { id: 'v1', title: '视频一', cover: '', playUrl: '', duration: 10 },
  { id: 'v2', title: '视频二', cover: '', playUrl: '', duration: 20 },
  { id: 'v3', title: '视频三', cover: '', playUrl: '', duration: 30 },
  { id: 'v4', title: '视频四', cover: '', playUrl: '', duration: 40 },
]

const MODEL_ROWS = [
  { id: 'm1', name: '模型一', provider: 'provider-a', context_length: 4096, input_price: 0 },
  { id: 'm2', name: '模型二', provider: 'provider-b', context_length: 8192, input_price: 0.5 },
]

function lastProps(): Record<string, unknown> {
  return studyIndexScreenPropsCaptured[studyIndexScreenPropsCaptured.length - 1]!
}

function lastNavBar(): Record<string, unknown> {
  return navBarMock.props[navBarMock.props.length - 1]!
}

async function renderLoaded() {
  render(<StudyIndexScreen />)
  await waitFor(() => {
    expect(lastProps().initialLoading).toBe(false)
  })
}

describe('StudyIndexScreen 薄壳', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    studyIndexScreenPropsCaptured.length = 0
    navBarMock.props.length = 0
    apiMocks.fetchApi.mockResolvedValue({ success: true, data: { list: VIDEO_ROWS, total: 12 } })
    apiMocks.fetchModels.mockResolvedValue({ models: MODEL_ROWS, default: 'm1', stub_mode: false })
  })

  afterEach(() => {
    studyIndexScreenPropsCaptured.length = 0
    navBarMock.props.length = 0
  })

  it('挂载即取视频第 1 页并拉模型列表', async () => {
    render(<StudyIndexScreen />)
    await waitFor(() => {
      expect(apiMocks.fetchApi).toHaveBeenCalledWith('/api/study/videos', {
        params: { page: 1, pageSize: 10, search: undefined, category: undefined },
      })
      expect(apiMocks.fetchModels).toHaveBeenCalled()
    })
  })

  it('共享屏收到 25 项 props 的关键映射(含预览与文案)', async () => {
    await renderLoaded()
    const props = lastProps()
    expect((props.items as Array<Record<string, unknown>>).map((v) => v.id)).toEqual([
      'v1',
      'v2',
      'v3',
      'v4',
    ])
    expect(props.total).toBe(12)
    expect(props.pageType).toBe('index')
    expect(props.activeCategory).toBe('all')
    expect(props.showSearch).toBe(false)
    await waitFor(() => {
      expect((lastProps().previewModels as unknown[]).length).toBe(2)
    })
    expect((props.previewItems as Array<Record<string, unknown>>).map((v) => v.id)).toEqual([
      'v1',
      'v2',
      'v3',
    ])
    expect(lastProps().previewModels).toEqual([
      { id: 'm1', name: '模型一', description: '', isFree: true },
      { id: 'm2', name: '模型二', description: '', isFree: false },
    ])
    expect(props.retryText).toBe('重试')
    expect(props.emptyText).toBe('暂无学习视频')
    expect(props.noMoreText).toBe('没有更多了')
    expect(props.loadingMoreText).toBe('加载更多...')
    expect(props.colorScheme).toBe('light')
  })

  it('onViewMoreModels/onViewMoreCourses 切换 pageType', async () => {
    await renderLoaded()
    ;(lastProps().onViewMoreModels as () => void)()
    await waitFor(() => {
      expect(lastProps().pageType).toBe('model')
    })
    ;(lastProps().onViewMoreCourses as () => void)()
    await waitFor(() => {
      expect(lastProps().pageType).toBe('study')
    })
  })

  it('NavBar 返回:非 index 先回 index,index 才退屏', async () => {
    await renderLoaded()
    ;(lastProps().onViewMoreCourses as () => void)()
    await waitFor(() => {
      expect(lastProps().pageType).toBe('study')
    })
    ;(lastNavBar().onBack as () => void)()
    await waitFor(() => {
      expect(lastProps().pageType).toBe('index')
    })
    expect(apiMocks.goBack).not.toHaveBeenCalled()
    ;(lastNavBar().onBack as () => void)()
    expect(apiMocks.goBack).toHaveBeenCalledTimes(1)
  })

  it('搜索提交让 search 参数真实生效', async () => {
    await renderLoaded()
    expect(apiMocks.fetchApi).toHaveBeenCalledTimes(1)
    ;(lastProps().onSearchInputChange as (v: string) => void)('AI')
    await waitFor(() => {
      expect(lastProps().searchInput).toBe('AI')
    })
    ;(lastProps().onSubmitSearch as () => void)()
    await waitFor(() => {
      expect(apiMocks.fetchApi).toHaveBeenLastCalledWith('/api/study/videos', {
        params: { page: 1, pageSize: 10, search: 'AI', category: undefined },
      })
    })
    expect(lastProps().showSearch).toBe(false)
  })

  it('分类切换让 category 参数真实生效', async () => {
    await renderLoaded()
    ;(lastProps().onCategoryChange as (v: string) => void)('douyin')
    await waitFor(() => {
      expect(lastProps().activeCategory).toBe('douyin')
      expect(apiMocks.fetchApi).toHaveBeenLastCalledWith('/api/study/videos', {
        params: { page: 1, pageSize: 10, search: undefined, category: 'douyin' },
      })
    })
  })

  it('onRefresh 触发重取且不影响 pageType', async () => {
    await renderLoaded()
    expect(apiMocks.fetchApi).toHaveBeenCalledTimes(1)
    ;(lastProps().onRefresh as () => void)()
    await waitFor(() => {
      expect(apiMocks.fetchApi).toHaveBeenCalledTimes(2)
      expect(lastProps().pageType).toBe('index')
    })
  })
})
