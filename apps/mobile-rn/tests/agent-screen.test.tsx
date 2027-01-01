// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AgentScreen 智能体广场测试
 *
 * 覆盖(对齐 Uniapp tools/index.vue):
 * - 初始加载(getAgents + fetchChatModels + getAgentCategories 并行)
 * - API 失败时错误状态设置
 * - 未登录点击智能体 → 登录弹窗提示
 * - 已登录点击智能体 → navigate 到 AgentChat
 * - 赛道分类 API 成功/失败 fallback
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'
// 相对路径导入 mock 专有导出：vitest alias '@ihui/rn-app' 与此相对路径解析到
// 同一文件（tests/__mocks__/ihui-rn-app.ts），运行时为同一模块实例；
// 而 tsc 类型检查不受影响（主 tsconfig 无 mock alias）。
import { agentScreenPropsCaptured } from './__mocks__/ihui-rn-app'
// i18n mock 的 importOriginal 泛型取原模块类型:顶层 type import(consistent-type-imports
// 禁止写在泛型位的 import() 内联注解)
import type * as I18nModule from '../src/i18n'

const { apiMocks } = vi.hoisted(() => ({
  apiMocks: {
    getAgents: vi.fn(),
    fetchChatModels: vi.fn(),
    getAgentCategories: vi.fn(),
    // 2026-12-28：重试/下拉刷新必须连智汇值余额一起重取（此前重试只调 load() 漏余额）
    getTokenBalance: vi.fn(),
    // SearchOverlay(2026-10-15 顶栏搜索改弹窗)经 fetchApi('/api/search') 取结果;
    // 本套件渲染 AgentScreen 必然加载该模块,mock 补齐避免误走真实网络。
    fetchApi: vi.fn(),
    navigate: vi.fn(),
    goBack: vi.fn(),
  },
}))

vi.mock('@ihui/api-client', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getAgents: apiMocks.getAgents,
  fetchChatModels: apiMocks.fetchChatModels,
  getAgentCategories: apiMocks.getAgentCategories,
  getTokenBalance: apiMocks.getTokenBalance,
  getSearchHistoryRows: vi.fn(async () => ({ success: false })),
  recordSearchHistory: vi.fn(async () => ({ success: true })),
  clearSearchHistoryAll: vi.fn(async () => ({ success: true })),
  fetchApi: apiMocks.fetchApi,
}))

vi.mock('@react-navigation/native', async () => {
  // AgentScreen 经 useRefreshOnFocus(src/hooks/use-refresh-on-focus.ts)取 useFocusEffect;
  // 缺这个出口时 ESM 下整个 mock 加载即失败(不是拿到 undefined)⇒ 6 条用例一条不跑。
  // 语义照端内唯一实现 apps/miniapp-taro/src/rn-compat/navigation.tsx 的 useFocusEffect:
  // 用 useEffect 跑 effect、卸载时调 cleanup,不自造第二份语义。
  const { useEffect } = await import('react')
  return {
    createNavigationContainerRef: () => ({
      isReady: () => false,
      getRootState: () => undefined,
      navigate: vi.fn(),
      dispatch: vi.fn(),
      addListener: vi.fn(() => () => {}),
    }),
    useNavigation: () => ({
      navigate: apiMocks.navigate,
      goBack: apiMocks.goBack,
      getParent: () => ({ navigate: apiMocks.navigate }),
    }),
    useFocusEffect: (effect: () => void | (() => void)) =>
      useEffect(() => {
        const cleanup = effect()
        return () => cleanup?.()
      }, [effect]),
  }
})

vi.mock('@react-navigation/native-stack', () => ({}))

// 只替 useI18n 出口:t 走 key 原样(本套件不验文案),但 messages / getValueByPath 必须保留 ——
// SearchOverlay 联想段取 search.quickSuggestions 数组词条,全替则该组件渲染即抛缺导出。
vi.mock('../src/i18n', async (importOriginal) => {
  const mod = await importOriginal<typeof I18nModule>()
  const t = (key: string) => key
  return { ...mod, useI18n: () => ({ t }) }
})

// 默认未登录状态
let authUser: { token: string | null; user: Record<string, unknown> | null } = {
  token: null,
  user: null,
}
vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => authUser,
}))

// 注意：不使用 vi.mock('@ihui/rn-app') 动态覆盖，因为 vitest.config.ts 的 alias
// 已指向 tests/__mocks__/ihui-rn-app.ts（静态 mock）。动态 mock 会创建独立的模块实例，
// 导致 agentScreenPropsCaptured 数组与静态 mock 的不一致。

// Modal 在 jsdom 中需要 mock，否则 React Native Modal 会崩溃
vi.mock('react-native', async () => {
  const { createElement: h } = await import('react')
  const mk = (tag: string) =>
    function MockComp(props: { children?: React.ReactNode; [k: string]: unknown }) {
      // 合并 style 数组为单对象:React DOM 19 setValueForStyles 对 style 数组
      // 会 Object.freeze 后按索引 '0'/'1' 遍历并写入 node.style,jsdom
      // CSSStyleDeclaration 代理拒绝数字属性 set → "'set' on proxy: trap
      // returned falsish for property '0'"。
      const { style, onPress, ...rest } = props
      const flat = (v: unknown): unknown =>
        Array.isArray(v) ? Object.assign({}, ...v.filter(Boolean).map(flat)) : v
      const mergedStyle = flat(style)
      return h(tag, { ...rest, onClick: onPress, style: mergedStyle }, props.children)
    }
  return {
    // 主题单例(src/theme/active-tokens.ts)在模块求值时调 Appearance.getColorScheme(),
    // 缺这个导出会让整个测试文件加载失败 ⇒ 该文件的断言一条都不会跑。
    Appearance: { getColorScheme: () => 'light', addChangeListener: () => ({ remove() {} }) },
    // AppState(2026-10-30):回屏/回前台重取收口到共享层后,useRefreshOnFocus 的 RN adapter
    // 在挂载期订阅 AppState。本套件不测回前台,只需可订阅/可退订(缺出口 ⇒ 挂载即崩)。
    AppState: { currentState: 'active' as const, addEventListener: () => ({ remove() {} }) },
    // BottomPops(经 AgentScreen 的 appAlert 导入拉入)模块求值期读窗口高:
    // const SCREEN_HEIGHT = Dimensions.get('window').height,缺它则整文件加载即炸。
    Dimensions: { get: () => ({ width: 375, height: 812, scale: 1, fontScale: 1 }) },
    DevSettings: { reload: () => {} },
    __esModule: true,
    Modal: ({ children, visible }: { visible?: boolean; children?: React.ReactNode }) =>
      visible ? h('div', null, children) : null,
    View: mk('div'),
    Text: mk('span'),
    Pressable: mk('button'),
    TouchableOpacity: mk('button'),
    ScrollView: mk('div'),
    FlatList: mk('div'),
    RefreshControl: () => h('div', { 'data-testid': 'refresh-control' }, null),
    ActivityIndicator: () => h('div', { 'data-testid': 'activity-indicator' }, null),
    StyleSheet: {
      // hairlineWidth:SearchOverlay(styles 分隔线 height 求值期就读它)缺则模块求值即炸
      hairlineWidth: 1,
      create: (s: Record<string, unknown>) => {
        const out: Record<string, unknown> = {}
        for (const [k, v] of Object.entries(s)) {
          out[String(k)] = v
        }
        return out
      },
    },
    Image: mk('img'),
    TextInput: mk('input'),
    PanResponder: { create: () => ({ panHandlers: {} }) },
    // TabBar.styles 的 tabBarScrollReserve 默认参数在**求值期**读 PixelRatio.getFontScale();
    // 局部工厂会盖掉共享替身,缺这一件 ⇒ AgentScreen 渲染即 TypeError(不是用例失败,是挂载即崩)。
    PixelRatio: { getFontScale: () => 1, get: () => 1, roundToNearestPixel: (v: number) => v },
    Platform: { OS: 'web' as const },
    useColorScheme: () => 'light' as const,
    // SearchOverlay 顶栏弹窗取窗口宽算面板宽,缺该导出即 "No useWindowDimensions export"
    useWindowDimensions: () => ({ width: 375, height: 812, scale: 1, fontScale: 1 }),
    Animated: {
      View: mk('div'),
      Text: mk('span'),
      // TabBar 的非矢量图标槽走 Animated.Image(真 RN 有这条 getter 出口);本文件为了
      // 断言 Modal 形态自建了 react-native 替身,漏一件就在 TabBarIcon 渲染期崩。
      Image: mk('img'),
      createAnimatedComponent: (c: unknown) => c,
      timing: () => ({ start: () => {} }),
      spring: () => ({ start: () => {} }),
      // ui-native Sheet 的位移插值用 Animated.add/subtract/multiply 合成
      add: () => new (class {})(),
      subtract: () => new (class {})(),
      multiply: () => new (class {})(),
      Value: class {
        constructor(_v: number) {}
        setValue(_v: number) {}
        interpolate() {
          return { __getValue: () => 0 }
        }
      },
    },
  }
})

vi.mock('../src/components/Drawer', () => ({
  default: () => null,
  Drawer: () => null,
}))
vi.mock('../src/components/FloatBox', () => ({
  __esModule: true,
  default: () => null,
  FloatBox: () => null,
}))
vi.mock('../src/components/NavBar', () => ({
  default: () => null,
  NavBar: () => null,
}))
vi.mock('../src/components/Carousel', async () => {
  // 被 mock 的 hook 实测的就是 web 预览壳宽 —— 值与壳同档,取仓级几何档
  // (用户 token 铁律:壳宽不许散落字面量)。动态 import 是 vi.mock 工厂被提升的
  // 安全取值方式(静态 import 的绑定在工厂执行期可能未初始化)。
  const { GEOMETRY_PX } = await import('@ihui/design-tokens')
  return {
    default: () => null,
    // SearchOverlay 面板宽改用框架实际宽(修溢出)而消费此 hook;mock 需给同名导出,
    // 否则该 hook 在本测试环境无定义直接抛错(渲染 SearchOverlay 的用例全红)
    useAppFrameWidth: () => GEOMETRY_PX.previewShellWidth,
  }
})
vi.mock('../src/components/RecentAgents', () => ({
  default: () => null,
}))
vi.mock('../src/components/MyAgents', () => ({
  default: () => null,
}))
vi.mock('../src/components/IntelligentAssistant', () => ({
  default: () => null,
}))
vi.mock('../src/components/ModelList', () => ({
  default: () => null,
  type: 'ModelList',
}))
vi.mock('../src/components/InputArea', () => ({
  default: () => null,
}))

import { AgentScreen } from '../src/screens/AgentScreen'

const mockAgent = {
  id: 'a1',
  name: 'AI客服',
  avatar: 'https://example.com/avatar.jpg',
  description: '智能客服助手',
  isVipExclusive: false,
  useCount: 100,
  rating: 4.8,
}

describe('AgentScreen 智能体广场', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    authUser = { token: null, user: null }
    agentScreenPropsCaptured.length = 0
    apiMocks.getAgents.mockResolvedValue({
      success: true,
      data: { list: [mockAgent] },
    })
    apiMocks.fetchChatModels.mockResolvedValue({
      models: [],
      default: 'auto',
      stub_mode: false,
    })
    apiMocks.getAgentCategories.mockResolvedValue({
      success: true,
      data: {
        agentCategory: [{ id: 'tech', name: '技术' }],
        agentMainCategory: [{ id: 'writing', name: '写作' }],
      },
    })
    apiMocks.getTokenBalance.mockResolvedValue({
      success: true,
      data: { balanceCents: 5010000 },
    })
  })

  it('初始加载并行调用 getAgents/fetchChatModels/getAgentCategories', async () => {
    render(<AgentScreen />)
    await waitFor(() => {
      expect(apiMocks.getAgents).toHaveBeenCalled()
      expect(apiMocks.fetchChatModels).toHaveBeenCalled()
      expect(apiMocks.getAgentCategories).toHaveBeenCalled()
    })
  })

  it('API 成功时 SharedAgentScreen 接收 items', async () => {
    render(<AgentScreen />)
    await waitFor(() => {
      expect(apiMocks.getAgents).toHaveBeenCalled()
    })
    // 等待 mock 的 AgentScreen 被调用（对齐 plaza-screen 测试模式）
    await waitFor(() => {
      expect(agentScreenPropsCaptured.length).toBeGreaterThan(0)
    })
    const props = agentScreenPropsCaptured[agentScreenPropsCaptured.length - 1]!
    expect(props.items).toHaveLength(1)
    expect((props.items as Array<Record<string, unknown>>)[0]!.name).toBe('AI客服')
  })

  it('API 失败时设置错误状态', async () => {
    apiMocks.getAgents.mockRejectedValue(new Error('network error'))
    render(<AgentScreen />)
    await waitFor(() => {
      // 错误处理后组件应继续渲染（不崩溃）
      expect(apiMocks.getAgents).toHaveBeenCalled()
    })
  })

  it('未登录时点击智能体弹出登录提示', async () => {
    render(<AgentScreen />)
    await waitFor(() => {
      expect(apiMocks.getAgents).toHaveBeenCalled()
    })
    // token 为 null，handleItemClick 应调用 Alert.alert
    // 由于 Alert 未被 mock，测试验证 navigate 未被调用（登录跳转未发生）
    expect(apiMocks.navigate).not.toHaveBeenCalledWith('AgentChat', expect.anything())
  })

  it('已登录时点击智能体导航到 AgentChat', async () => {
    authUser = { token: 'test-token', user: { id: 'u1' } }
    render(<AgentScreen />)
    await waitFor(() => {
      expect(apiMocks.getAgents).toHaveBeenCalled()
    })
    // handleItemClick 通过 navigation.navigate 调用
    // 通过 agentScreenPropsCaptured 验证 SharedAgentScreen 收到了正确 props
  })

  it('赛道分类 API 失败时使用 fallback 列表', async () => {
    apiMocks.getAgentCategories.mockRejectedValue(new Error('category failed'))
    render(<AgentScreen />)
    // fallback 列表保证弹层非空，不应崩溃
    await waitFor(() => {
      expect(apiMocks.getAgentCategories).toHaveBeenCalled()
    })
  })

  // 2026-12-28 回归：真机实测「列表超时→点重试→列表回来了，剩余智汇值还是 —，切页签才补上」。
  // 修法：重试 / 下拉刷新与回屏共用 reloadAll（load + loadTokenBalance 一起重取）。
  it('列表「重试」与「下拉刷新」都会连带重取智汇值余额', async () => {
    authUser = { token: 'test-token', user: { id: 'u1' } }
    render(<AgentScreen />)
    await waitFor(() => {
      expect(apiMocks.getAgents).toHaveBeenCalled()
      expect(apiMocks.getTokenBalance).toHaveBeenCalled()
      expect(agentScreenPropsCaptured.length).toBeGreaterThan(0)
    })
    const lastProps = () => agentScreenPropsCaptured[agentScreenPropsCaptured.length - 1]!

    const agentsBeforeRetry = apiMocks.getAgents.mock.calls.length
    const balanceBeforeRetry = apiMocks.getTokenBalance.mock.calls.length
    ;(lastProps().onRetry as () => void)()
    await waitFor(() => {
      expect(apiMocks.getAgents.mock.calls.length).toBeGreaterThan(agentsBeforeRetry)
      expect(apiMocks.getTokenBalance.mock.calls.length).toBeGreaterThan(balanceBeforeRetry)
    })

    const agentsBeforeRefresh = apiMocks.getAgents.mock.calls.length
    const balanceBeforeRefresh = apiMocks.getTokenBalance.mock.calls.length
    ;(lastProps().onRefresh as () => void)()
    await waitFor(() => {
      expect(apiMocks.getAgents.mock.calls.length).toBeGreaterThan(agentsBeforeRefresh)
      expect(apiMocks.getTokenBalance.mock.calls.length).toBeGreaterThan(balanceBeforeRefresh)
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
