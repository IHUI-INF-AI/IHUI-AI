// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * D20 尾票(RN 侧):取消置顶后条目要**立刻落到渲染列表中的真实排位**。
 *
 * 与同端 message-center.test.tsx 的分工:那份已锁"点置顶 → 网络出口参数 + 成功重排 +
 * 置顶失败 Alert";本票补它没覆盖的两格 ——
 *   ① **取消置顶**的落位判据打在渲染行 index 上(不是数组长度 —— 长度对错位无感);
 *   ② 失败态在**已有置顶行**的列表上逐字回滚(那份失败用例初始无置顶行,
 *      "原样"只验了序、没验 pinned 标记本身没被偷翻)。
 * 替身组件逐行按数组序渲染,而真实共享屏(packages/app MessageCenterScreen)
 * 同样是 conversations.map(...) 数组序 ⇒ 测试里读到的行 index 即"渲染后的 index"。
 *
 * '@ihui/shared/chat/conversation-pin' 由端内 vitest alias 直连真实源码
 * (apps/mobile-rn/vitest.config.ts 注释:给它写 mock 测的就是 mock)⇒ 这里断的是线上链路。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, waitFor, fireEvent } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { ReactNode } from 'react'
import type * as BottomPopsModule from '../src/components/BottomPops'

const { apiMocks } = vi.hoisted(() => ({
  apiMocks: {
    fetchApi: vi.fn(),
    listConversations: vi.fn(),
    setConversationPinned: vi.fn(),
    navigate: vi.fn(),
    goBack: vi.fn(),
    alert: vi.fn(),
  },
}))

vi.mock('@ihui/api-client', () => ({
  fetchApi: apiMocks.fetchApi,
  listConversations: apiMocks.listConversations,
  setConversationPinned: apiMocks.setConversationPinned,
}))

vi.mock('@react-navigation/native', async () => {
  // MessageCenterScreen 经 useRefreshOnFocus(src/hooks/use-refresh-on-focus.ts)取 useFocusEffect;
  // 缺出口即渲染期抛 ⇒ 7 条用例全红。语义照端内唯一实现
  // apps/miniapp-taro/src/rn-compat/navigation.tsx 的 useFocusEffect(useEffect 跑 effect + 卸载调 cleanup)。
  const { useEffect } = await import('react')
  return {
    createNavigationContainerRef: () => ({
      isReady: () => false,
      getRootState: () => undefined,
      getCurrentRoute: () => undefined,
      navigate: () => {},
      reset: () => {},
      canGoBack: () => false,
      addListener: () => () => {},
    }),
    useNavigation: () => ({ navigate: apiMocks.navigate, goBack: apiMocks.goBack }),
    useFocusEffect: (effect: () => void | (() => void)) =>
      useEffect(() => {
        const cleanup = effect()
        return () => cleanup?.()
      }, [effect]),
  }
})

// t 必须是**稳定引用**(与 message-center.test.tsx 同一条):每次渲染新建箭头函数 ⇒
// wrapper 的 load 身份每轮变化 ⇒ useEffect 每渲染重取一次 ⇒ 取消置顶后的重排被回填覆盖。
vi.mock('../src/i18n', () => {
  const t = (key: string) => key
  return { useI18n: () => ({ t }) }
})

vi.mock('../src/context/ThemeContext', () => ({
  useTheme: () => ({ resolvedTheme: 'light' }),
}))

interface StubConv {
  id: string
  name: string
  lastMessage?: string
  time?: string
  pinned?: boolean
}

// features 共享层 MessageCenterScreen 骨架替身:比 message-center.test.tsx 多暴露
// data-conv-id / data-pinned 两个属性 —— 本票判据要同时读"行落在第几个 index"
// 与"该行渲染出的置顶标记",缺其一就验不出「UI 说没变、数据已经变了」那一型。
//
// 2026-11-06:mock key 必须是**深路径**(与 message-center.test.tsx 同一条)。wrapper 走
// `@ihui/rn-app/features/message-center/MessageCenterScreen`,barrel 那条 vi.mock 拦不到
// ⇒ 真共享屏被渲染,会话区 data-testid 不存在,renderedRows 读到 null 即炸。
vi.mock('@ihui/rn-app/features/message-center/MessageCenterScreen', async () => {
  const { createElement: h } = await import('react')
  return {
    MessageCenterScreen: ({
      conversations,
      onPressConversation,
      onTogglePin,
    }: {
      conversations?: StubConv[]
      onPressConversation?: (c: StubConv) => void
      onTogglePin?: (c: StubConv) => void
    }) =>
      h('div', { 'data-testid': 'message-center-root' }, [
        h(
          'div',
          { 'data-testid': 'conversations' },
          (conversations ?? []).map((c) =>
            h(
              'button',
              {
                key: c.id,
                'data-conv-id': c.id,
                'data-pinned': String(c.pinned === true),
                onClick: () => onPressConversation?.(c),
              },
              c.name,
            ),
          ),
        ),
        h(
          'div',
          { 'data-testid': 'pin-actions' },
          (conversations ?? []).map((c) =>
            h(
              'button',
              {
                key: `pin-${c.id}`,
                'data-pin-id': c.id,
                onClick: () => onTogglePin?.(c),
              },
              `pin:${c.id}`,
            ),
          ),
        ),
      ]),
  }
})

// 本套件保留自己的精简替身(比共享替身更贴本屏的 DOM 形状),只补共享层新增的必需出口:
// PixelRatio(返回键/更多入口在模块求值期按字体缩放取档)与 DevSettings(active-tokens 单例
// 的主题重载路径 import 了它)。ESM 下缺一个出口 = 整份文件加载失败,不是拿 undefined。
vi.mock('react-native', async () => {
  const { createElement: h } = await import('react')
  const mk = (tag: string) =>
    function MockComp(props: { children?: ReactNode; [k: string]: unknown }) {
      return h(tag, null, props.children)
    }
  return {
    View: mk('div'),
    Text: mk('span'),
    TouchableOpacity: mk('button'),
    TextInput: mk('input'),
    Pressable: mk('button'),
    ScrollView: mk('div'),
    Image: mk('img'),
    RefreshControl: () => null,
    PixelRatio: {
      getFontScale: () => 1,
      getPixelSizeForLayoutSize: (n: number) => n,
      roundToNearestPixel: (n: number) => n,
    },
    // MessageCenterScreen → src/lib/token.ts → src/lib/config.ts 在模块求值期读 Platform.OS
    // (APP_USER_AGENT / API_BASE_URL 两处);ESM 下 import 一个 mock 没有的出口不是拿 undefined,
    // 而是整个模块加载失败 ⇒ 收集期 0 用例。键与共享替身 __mocks__/react-native.ts 的 Platform 同源。
    Platform: { OS: 'web' as const },
    // BottomPops(经 MessageCenterScreen 的 appAlert 导入拉入)模块求值期读窗口高;
    // 主题单例(active-tokens)求值期读 Appearance.getColorScheme,两者缺一整文件加载即炸。
    Dimensions: { get: () => ({ width: 375, height: 812, scale: 1, fontScale: 1 }) },
    Appearance: { getColorScheme: () => 'light', addChangeListener: () => ({ remove() {} }) },
    DevSettings: { reload: () => {} },
    // AppState(2026-10-30):useRefreshOnFocus 的 RN adapter 挂载期订阅;本套件不测回前台。
    AppState: { currentState: 'active' as const, addEventListener: () => ({ remove() {} }) },
    // BottomPops 经 importOriginal 真加载(只把 appAlert 换 spy),它的模块求值面还要
    // Animated / Easing / Modal / PanResponder / KeyboardAvoidingView;缺一枚整份文件就炸。
    Animated: {
      View: mk('div'),
      Text: mk('span'),
      Value: class {
        constructor(_v: number) {}
        setValue(_v: number) {}
        interpolate() {
          return { interpolate: () => '0' }
        }
      },
      timing: (_v: unknown, _c: unknown) => ({
        start: (cb?: (r: { finished: boolean }) => void) => cb?.({ finished: true }),
        stop: () => {},
      }),
      spring: (_v: unknown, _c: unknown) => ({
        start: (cb?: (r: { finished: boolean }) => void) => cb?.({ finished: true }),
        stop: () => {},
      }),
      parallel: (_a: unknown) => ({
        start: (cb?: (r: { finished: boolean }) => void) => cb?.({ finished: true }),
        stop: () => {},
      }),
      sequence: (_a: unknown) => ({
        start: (cb?: (r: { finished: boolean }) => void) => cb?.({ finished: true }),
        stop: () => {},
      }),
      loop: (_a: unknown) => ({ start: () => {}, stop: () => {} }),
      multiply: () => ({ interpolate: () => '0' }),
      add: () => ({ interpolate: () => '0' }),
    },
    Easing: {
      ease: (t: number) => t,
      linear: (t: number) => t,
      out: (f: (t: number) => number) => f,
      inOut: (f: (t: number) => number) => f,
      bezier: () => (t: number) => t,
    },
    Modal: ({ children, visible }: { children?: ReactNode; visible?: boolean }) =>
      visible === false ? null : h('div', null, children),
    PanResponder: { create: () => ({ panHandlers: {} }) },
    KeyboardAvoidingView: mk('div'),
    StyleSheet: { create: (s: Record<string, unknown>) => s },
  }
})

// MessageCenterScreen 置顶/取消失败反馈改走共享 appAlert(见 components/BottomPops);
// 用 importOriginal 保底其余导出,只把 appAlert 替成 spy,断言失败出口喊的是 appAlert。
vi.mock('../src/components/BottomPops', async (importOriginal) => {
  const mod = await importOriginal<typeof BottomPopsModule>()
  return { ...mod, appAlert: apiMocks.alert }
})

import { MessageCenterScreen } from '../src/screens/MessageCenterScreen'

/** 渲染序读取器:返回会话区按钮的 [id, pinned 标记] 序列 —— 判据一律打在它上面 */
function renderedRows(
  container: HTMLElement,
): Array<{ id: string; index: number; pinned: boolean }> {
  const buttons = Array.from(
    container.querySelector('[data-testid="conversations"]')!.querySelectorAll('button'),
  )
  return buttons.map((b, index) => ({
    id: b.getAttribute('data-conv-id') ?? '',
    index,
    pinned: b.getAttribute('data-pinned') === 'true',
  }))
}

describe('取消置顶即时落位(RN 渲染 index 判据)', () => {
  beforeEach(() => {
    // RN 壳已改为与 Web 同源:会话列表走 fetchApi('/api/messages/list');
    // listConversations 直调路径不再被产品代码消费,这里按新口径喂同一组夹具。
    apiMocks.fetchApi.mockResolvedValue({
      success: true,
      data: {
        list: [
          { id: 'A', title: '置顶一', pinned: true },
          { id: 'B', title: '置顶二', pinned: true },
          { id: 'C', title: '普通一' },
          { id: 'D', title: '普通二' },
        ],
        total: 4,
      },
    })
    apiMocks.setConversationPinned.mockResolvedValue({ conversation: { id: 'ok' } })
    apiMocks.listConversations.mockResolvedValue({
      success: true,
      data: {
        // 服务端按置顶优先回:[A✓, B✓, C, D]
        conversations: [
          { id: 'A', title: '置顶一', pinned: true },
          { id: 'B', title: '置顶二', pinned: true },
          { id: 'C', title: '普通一' },
          { id: 'D', title: '普通二' },
        ],
        total: 4,
      },
    })
  })

  it('取消置顶成功后:该行渲染 index 由 0 落到 1(置顶区只剩 B),不在置顶区首位、也不在末尾', async () => {
    const { container } = render(<MessageCenterScreen />)
    await waitFor(() => {
      expect(renderedRows(container).map((r) => r.id)).toEqual(['A', 'B', 'C', 'D'])
    })

    fireEvent.click(container.querySelector('[data-pin-id="A"]') as HTMLButtonElement)

    await waitFor(() => {
      expect(apiMocks.setConversationPinned).toHaveBeenCalledWith('A', false)
    })
    await waitFor(() => {
      const rows = renderedRows(container)
      // 落位判据:取消后 A 的渲染 index = 剩余置顶行数(1) + 原列中 A 之前的非置顶行数(0) = 1
      expect(rows.map((r) => r.id)).toEqual(['B', 'A', 'C', 'D'])
      const landedA = rows.find((r) => r.id === 'A')!
      expect(landedA.index).toBe(1)
      // 置顶标记也须同帧翻落:false 的行不得再排在 true 的行之前(渲染序满足置顶优先)
      expect(landedA.pinned).toBe(false)
      expect(rows[0]).toMatchObject({ id: 'B', pinned: true })
      // 反向排除"追加末尾"形态:A 不在末位
      expect(landedA.index).not.toBe(rows.length - 1)
    })
  })

  it('服务端拒绝取消置顶:渲染序与置顶标记逐字不动(不出现 UI/数据分叉),且 Alert 喊出', async () => {
    apiMocks.setConversationPinned.mockRejectedValueOnce(new Error('PATCH 500'))
    const { container } = render(<MessageCenterScreen />)
    await waitFor(() => {
      expect(renderedRows(container).map((r) => r.id)).toEqual(['A', 'B', 'C', 'D'])
    })
    const before = renderedRows(container)

    fireEvent.click(container.querySelector('[data-pin-id="A"]') as HTMLButtonElement)

    await waitFor(() => {
      expect(apiMocks.setConversationPinned).toHaveBeenCalledWith('A', false)
      expect(apiMocks.alert).toHaveBeenCalledTimes(1)
    })
    // 失败后整表逐行对账:id 序、每行 index、每行 pinned 标记全部原样 ——
    // 既没有"UI 已经重排而数据说失败",也没有"数据回滚而界面留在中间态"。
    const after = renderedRows(container)
    expect(after).toEqual(before)
    expect(after.find((r) => r.id === 'A')).toMatchObject({ index: 0, pinned: true })
  })
})

describe('源码级反向锁(RN 端):置顶动作只有共享出口一个,端内不得写第二份排序', () => {
  const src = readFileSync(resolve(__dirname, '../src/screens/MessageCenterScreen.tsx'), 'utf8')

  it('置顶切换从共享包导入并调用 togglePinnedItem(AGENTS §3 共享层优先 / 守门 40)', () => {
    expect(src).toContain("@ihui/shared/chat/conversation-pin'")
    expect(src).toContain('togglePinnedItem(')
  })

  it('端内零第二份排序:出现 .sort( 调用或自引 sortPinnedFirst( 就是在端里另起炉灶(本票立论的反面)', () => {
    // 排序动作全在共享出口内部完成;端里若自己 sort,「取消后落真实位」就有了第二真相源。
    // 判**调用形态**而非裸标识符:本文件头注引用"共享 sortPinnedFirst 的稳定重排"是叙述,
    // 不是端内取用 —— 锁把叙述判红,后人就只能删注释保门,那正是本仓"注释谎话"要防的反向。
    expect(src).not.toMatch(/\.sort\(/)
    expect(src).not.toMatch(/sortPinnedFirst\s*\(/)
    // 阳性对照:当前源码确实没有这两处调用形态(若判据退化成 toContain 的反面写法,这条会红)
    expect(src.match(/\.sort\(/g) ?? []).toHaveLength(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
