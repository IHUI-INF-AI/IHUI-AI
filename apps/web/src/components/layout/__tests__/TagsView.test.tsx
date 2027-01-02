// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, act, fireEvent } from '@testing-library/react'

// Mock next/link:渲染为原生 a 标签,避免 RSC 边界
// 透传 draggable + onContextMenu(测试 Feature 3 右键菜单 / Feature 4 拖拽需要)
vi.mock('next/link', () => ({
  __esModule: true,
  default: ({
    children,
    className,
    href,
    draggable,
    onDragStart,
    onDragOver,
    onDrop,
    onDragEnd,
    onContextMenu,
    onAuxClick,
    onMouseDown,
  }: {
    children: React.ReactNode
    className?: string
    href: string
    draggable?: boolean
    onDragStart?: React.DragEventHandler
    onDragOver?: React.DragEventHandler
    onDrop?: React.DragEventHandler
    onDragEnd?: React.DragEventHandler
    onContextMenu?: React.MouseEventHandler
    onAuxClick?: React.MouseEventHandler
    onMouseDown?: React.MouseEventHandler
  }) => (
    <a
      href={href}
      className={className}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      onContextMenu={onContextMenu}
      onAuxClick={onAuxClick}
      onMouseDown={onMouseDown}
    >
      {children}
    </a>
  ),
}))

// Mock next/navigation:返回固定 pathname,触发 addTag
const { mockPush, mockReplace } = vi.hoisted(() => ({
  mockPush: vi.fn(),
  mockReplace: vi.fn(),
}))
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useSearchParams: () => null,
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}))

// Mock Dropdown:仅渲染 trigger,避免 Radix 依赖
vi.mock('@/components/feedback', () => ({
  Dropdown: ({ trigger }: { trigger: React.ReactNode }) => <>{trigger}</>,
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

// 2026-12-06 全量面修复:SearchBar 经 search-input-rn 拉入 RN 源码(Flow 语法),
// Vitest 解析不了。本测试只验标签页交互,搜索框用空替身。
vi.mock('@/components/business', () => ({
  SearchBar: () => null,
}))

// Mock next-intl:TagsView 用 useTranslations 解析 nav/admin/common 翻译。
// 单元测试不依赖 messages 文件,只为 common 命名空间提供中文文案(供菜单文案断言用),
// 其他命名空间直接回传 key 作为字面值(测试只校验样式/交互,不校验文案翻译)。
// 返回稳定引用(useCallback 依赖 useTranslations 结果,若每次返回新函数会导致 useEffect 重复触发)
//
// locale 切换模拟:用 vi.hoisted 提升状态,使 mock 工厂能感知 currentLocale 变化。
// 关键:TagLabel 子组件被 React.memo 包裹,path prop 不变时父组件 rerender 不会下钻,
// 故必须让 useTranslations 在 locale 变化时主动触发组件 rerender。
// 实现:mockLocale 实现 useSyncExternalStore 协议(subscribe + getSnapshot),
// useTranslations 内用 React.useSyncExternalStore 订阅 locale,locale 变化时所有调用
// useTranslations 的组件(含 React.memo 包裹的 TagLabel)自动 rerender,用新 locale 重算 t。
const { mockLocale, MESSAGES, setMockLocale } = vi.hoisted(() => {
  const messages = {
    'zh-CN': {
      common: {
        close: '关闭',
        closeAll: '关闭全部',
        unsaved: '未保存',
        moreActions: '更多操作',
      },
      // zh-CN 下 nav 返回 key 字面值,保持现有断言 toContain('home') 兼容
      nav: {
        home: 'home',
        workspace: 'workspace',
        following: '关注',
        userFans: '粉丝',
      },
      docs: { detail: '文档详情' },
      subagents: { detail: '子智能体详情' },
    },
    en: {
      common: {
        close: 'Close',
        closeAll: 'Close all',
        unsaved: 'Unsaved',
        moreActions: 'More',
      },
      nav: {
        home: 'Home',
        workspace: 'Workspace',
        following: 'Following',
        userFans: 'Followers',
      },
      docs: { detail: 'Document detail' },
      subagents: { detail: 'Subagent detail' },
    },
  }
  const listeners = new Set<() => void>()
  const state = {
    value: 'zh-CN' as 'zh-CN' | 'en',
    subscribe(l: () => void) {
      listeners.add(l)
      return () => {
        listeners.delete(l)
      }
    },
    getSnapshot() {
      return state.value
    },
  }
  const setMockLocale = (v: 'zh-CN' | 'en') => {
    if (state.value === v) return
    state.value = v
    listeners.forEach((l) => l())
  }
  return { mockLocale: state, MESSAGES: messages, setMockLocale }
})

// 测试用 helper:切换 mock locale(测试用例用 __setMockLocale('en') 模拟语言切换)
function __setMockLocale(l: 'zh-CN' | 'en') {
  setMockLocale(l)
}

vi.mock('next-intl', async () => {
  // 用 dynamic import 拿到 React(vi.mock 工厂先于顶层 import 执行)
  const React = await import('react')
  // 按 (ns, locale) 二维缓存,确保同一 (ns, locale) 返回稳定引用(避免 useEffect 重复触发),
  // 但 locale 变化时返回新引用(触发 nsTranslators 重建,从而重算 title)
  const cache = new Map<string, (key: string) => string>()
  return {
    useTranslations: (ns: string) => {
      // 订阅外部 locale store:locale 变化时所有调用 useTranslations 的组件自动 rerender
      const locale = React.useSyncExternalStore(
        mockLocale.subscribe,
        mockLocale.getSnapshot,
        mockLocale.getSnapshot,
      )
      const key = `${ns}:${locale}`
      let t = cache.get(key)
      if (!t) {
        const msgs = (MESSAGES[locale] as Record<string, Record<string, string>>)[ns] ?? {}
        const translate = (k: string) => msgs[k] ?? k
        t = Object.assign(translate, {
          has: (k: string) => k in msgs,
          // 2026-10-19:TagLabel 用 raw() 判"该 key 是不是字符串"。
          // next-intl 的 t.has() 只判 null,对象子树也返回 true(见 use-intl resolvePath),
          // 而 t() 对非字符串抛 FORMATTING_ERROR 后回退成裸键名 —— 必须靠 raw 的类型拦住。
          raw: (k: string) => msgs[k],
        }) as (k: string) => string
        cache.set(key, t)
      }
      return t
    },
  }
})

// Mock path-labels:绕过对 sidebar / AdminNav 的真实导入,
// 直接提供测试所需的路径 → 标签规格映射。
vi.mock('@/lib/path-labels', () => ({
  resolvePathLabelSpec: (
    pathname: string,
    query?: Readonly<Record<string, string | undefined>> | URLSearchParams | null,
  ) => {
    if (!pathname || pathname === '/') return { ns: 'nav', key: 'home' }
    const [pathOnly, embeddedQuery] = pathname.split('?')
    const tab =
      query instanceof URLSearchParams
        ? query.get('tab')
        : (query?.tab ?? (embeddedQuery ? new URLSearchParams(embeddedQuery).get('tab') : null))
    if (pathOnly === '/following') {
      return tab === 'followers' ? { ns: 'nav', key: 'userFans' } : { ns: 'nav', key: 'following' }
    }
    if (pathOnly!.startsWith('/docs/') || pathOnly!.startsWith('/en/docs/')) {
      return { ns: 'docs', key: 'detail' }
    }
    if (pathOnly === '/subagents/detail') {
      return { ns: 'subagents', key: 'detail' }
    }
    return null
  },
  canonicalTagPath: (
    pathname: string,
    query?: Readonly<Record<string, string | undefined>> | URLSearchParams | null,
  ) => {
    if (pathname === '/chat') return '/'
    if (pathname === '/m/master') return '/master'
    const tab = query instanceof URLSearchParams ? query.get('tab') : query?.tab
    if (pathname === '/following' && tab === 'followers') return '/following?tab=followers'
    return pathname
  },
  queryIdentityValuesOf: (
    pathname: string,
    query?: Readonly<Record<string, string | undefined>> | URLSearchParams | null,
  ) => {
    if (!pathname.startsWith('/subagents/detail')) return []
    const embedded = pathname.includes('?') ? pathname.slice(pathname.indexOf('?') + 1) : ''
    const value =
      query instanceof URLSearchParams
        ? query.get('id')
        : (query?.id ?? (embedded ? new URLSearchParams(embedded).get('id') : null))
    return value ? [value] : []
  },
  resolvePathIcon: (_pathname: string) => null,
}))

import { TagsView, TagsViewChevronButton } from '../TagsView'
import { useTagsViewStore } from '@/stores/tags-view'
import { useWorkPanelStore } from '@/stores/work-panel'

/**
 * TagsView 视觉守门单元测试。
 *
 * 防止以下回归(2026-07-18 用户要求):
 *   - 标签容器丢失圆角(rounded-lg)
 *   - 标签容器与父级工作展示区顶部/左右无间距(mx-2 mt-2 被误删)
 *   - 标签容器背景丢失(bg-muted/40)
 *
 * 设计说明:
 *   - 单元测试相比 E2E 优势:不依赖后端/登录态/完整页面渲染,
 *     / 路由当前因 "Tooltip must be used within TooltipProvider" bug 无法跑 E2E,
 *     单元测试绕开此问题,直接渲染组件验证 className。
 *   - className 是样式的"事实来源",Tailwind 编译后会原样输出 token 到 class 属性。
 */
describe('TagsView 视觉守门', () => {
  beforeEach(() => {
    // 重置 store,确保每个 test 独立
    useTagsViewStore.setState({
      tags: [],
      activePath: null,
      dirtyPaths: new Set(),
      pinnedPaths: new Set(),
      recentClosed: [],
    })
    window.sessionStorage.clear()
    useWorkPanelStore.setState({ open: false, tabs: [], activeTabId: null })
    // 重置 mock locale 为 zh-CN(防止上一条用例切换到 en 后影响下一条)
    __setMockLocale('zh-CN')
    mockPush.mockClear()
    mockReplace.mockClear()
  })

  afterEach(() => {
    cleanup()
  })

  /**
   * 渲染 TagsView 并返回外层容器(第一个子 div)。
   * 前置条件:store 里有至少 1 个 tag,否则 TagsView return null。
   */
  function renderWithTags() {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/', title: '首页' })
    })
    const { container } = render(<TagsView />)
    // TagsView 根 div(外层带 bg-muted/40)
    const outerDiv = container.firstChild as HTMLElement
    expect(outerDiv, 'TagsView 应渲染外层 div').not.toBeNull()
    expect(outerDiv.tagName, '外层应为 div').toBe('DIV')
    return outerDiv
  }

  // 2026-08-05 更新:第八轮做减法(2026-07-30)后 TagsView 根容器是内容区 flex 容器
  it('容器 className 包含 flex 布局(保持横向排列)', () => {
    const outerDiv = renderWithTags()
    expect(outerDiv.className, '应有 flex').toContain('flex')
    expect(outerDiv.className, '应有 items-center').toContain('items-center')
    expect(outerDiv.className, '应有 gap-1').toContain('gap-1')
  })

  it('标签 Link active 态用 2px outline 外描边 + 主题灰(非纯黑/纯白)', () => {
    const outerDiv = renderWithTags()
    const link = outerDiv.querySelector('a')
    expect(link, '应有 a 标签').not.toBeNull()
    // 当前 tag 是 active(addTag 后默认激活)
    // 2026-08-13 用户反馈:pure black/white 太突兀,active 态定稿为 outline-2 + outline-line-container(主题灰),
    //   与全局边框同色、对比度刚好可辨,不占元素内部空间。
    // 2026-08-17 重构误回退成 outline-black/dark:outline-white,本测试随定稿方案同步恢复断言。
    expect(link!.className, 'active tag 应用 outline-2 宽度').toContain('outline-2')
    expect(link!.className, 'active tag 应用 outline-line-container 主题灰').toContain(
      'outline-line-container',
    )
    expect(link!.className, 'active tag 不应再用纯黑描边').not.toContain('outline-black')
    expect(link!.className, 'active tag 不应再用纯白描边').not.toContain('dark:outline-white')
  })

  it('关闭按钮 X 绝对定位在右侧留白区 + opacity-0(hover 才显示)', () => {
    const outerDiv = renderWithTags()
    const closeBtn = outerDiv.querySelector('[aria-label="关闭"]')
    expect(closeBtn, '应有 X 关闭按钮').not.toBeNull()
    // 2027-01-01: X 改为绝对定位浮在标签右侧 38px 留白区内,不再参与文档流、也不再在悬停时挤文字。
    expect(closeBtn!.className, 'X 按钮应绝对定位').toContain('absolute')
    expect(closeBtn!.className, 'X 按钮应贴右 right-1').toContain('right-1')
    // 2026-12-30 高度整合:关闭按钮统一走 ICON_BUTTON_SIZES.xs(h-7 w-7,28px 档)
    expect(closeBtn!.className, 'X 按钮应为 28px 档 w-7').toContain('w-7')
    expect(closeBtn!.className, 'X 按钮应为 28px 档 h-7').toContain('h-7')
    expect(closeBtn!.className, 'X 按钮默认透明').toContain('opacity-0')
    expect(closeBtn!.className, 'X 按钮 hover 时显示').toContain('group-hover:opacity-100')
  })

  it('关闭按钮 X 减少动画偏好的用户始终可见(motion-reduce a11y)', () => {
    const outerDiv = renderWithTags()
    const closeBtn = outerDiv.querySelector('[aria-label="关闭"]')
    expect(closeBtn, '应有 X 关闭按钮').not.toBeNull()
    expect(
      closeBtn!.className,
      'X 按钮在 prefers-reduced-motion 偏好下应常驻 60% 不透明',
    ).toContain('motion-reduce:opacity-60')
  })

  it('关闭按钮 X 键盘焦点态可见(focus-visible a11y)', () => {
    const outerDiv = renderWithTags()
    const closeBtn = outerDiv.querySelector('[aria-label="关闭"]')
    expect(closeBtn, '应有 X 关闭按钮').not.toBeNull()
    expect(closeBtn!.className, 'X 按钮键盘焦点应显示').toContain('focus-visible:opacity-100')
    expect(closeBtn!.className, 'X 按钮应无默认 outline').not.toContain(
      'focus-visible:outline-none',
    )
    expect(closeBtn!.className, 'X 按钮应有 2px 焦点环').toContain('focus-visible:outline-2')
    expect(closeBtn!.className, 'X 按钮焦点环使用唯一墨环 token').toContain(
      'focus-visible:outline-line-focus',
    )
  })

  it('关闭按钮 X 在触屏上常驻(touch-reveal:G-815933)', () => {
    const outerDiv = renderWithTags()
    const closeBtn = outerDiv.querySelector('[aria-label="关闭"]')
    expect(closeBtn, '应有 X 关闭按钮').not.toBeNull()
    // hover 揭示 intact(桌面观感不变) + touch 标记在位(hover:none 下常驻)
    expect(closeBtn!.className, 'X 按钮 hover 时显示').toContain('group-hover:opacity-100')
    expect(closeBtn!.className, 'X 按钮触屏须常驻可见').toContain('touch-reveal')
  })

  it('标签 Link 左右留白对称且等宽(px-8 + 文字区 mx-1.5 = 38px),字号 text-title(16px),悬停不改内边距、文字零位移', () => {
    const outerDiv = renderWithTags()
    const link = outerDiv.querySelector('a')
    expect(link, '应有 a 标签').not.toBeNull()
    // 2027-01-01 李总两轮反馈定稿:第一版 px-2.5(左右各 10px)被指「左右的距离咋都没了」,
    // 改为左右各 38px 等宽留白:外壳 px-8(32px)+文字区 mx-1.5(6px×2),由档位令牌组合,不写任意像素值
    // (等于关闭按钮让位区:右缘 4 + 按钮 28 + 图标内空 6),文字居中、X 在原位淡入。
    // 追加反馈「文字是不是有点小啊」:字号由 text-label(12) / 内层 text-body(14) 统一升到 text-title(16)。
    const tokens = link!.className.split(/\s+/)
    expect(tokens, '左右各 38px 对称留白(外壳 32px 档)').toContain('px-8')
    expect(tokens, '不写任意像素留白类').not.toContain('px-[38px]')
    const labelRoot = link!.querySelector('[data-testid="tag-label-base"]')?.parentElement
    expect(labelRoot?.className, '文字区左右各 6px 档补齐到 38px').toContain('mx-1.5')
    expect(tokens, '标签字号提升到 16px(text-title)').toContain('text-title')
    expect(tokens, '标签不再用偏小的 text-label 字号').not.toContain('text-label')
    expect(link!.className, '不应残留已无图标对应的 pl-8').not.toContain('pl-8')
    expect(link!.className, '不应残留右侧不等距 pr-1').not.toContain('pr-1')
    // 不再靠悬停改 padding 让位(会撑宽标签、文字跳动);留白恒定 38px,X 绝对定位在留白区里只做淡入。
    expect(tokens, '不应再用 hover:pr-[38px] 改内边距').not.toContain('hover:pr-[38px]')
    expect(tokens, '不得用不命中自身的 group-hover 让位').not.toContain('group-hover:pr-[38px]')
    expect(tokens, '不应再按触屏/减弱动效切内边距').not.toContain('[@media(hover:none)]:pr-[38px]')
    expect(link!.className, '长标题可显示宽度随字号同步放宽(max-w 252)').toContain('max-w-[252px]')
    expect(link!.className, '应有 gap-1(有脏点/后缀时仍与文字紧贴)').toContain('gap-1')
  })

  it('激活标签文字加粗(font-semibold),未激活保持 font-normal,内层不再把字重锁回 400', () => {
    const outerDiv = renderWithTags()
    // 挂载时的 hydrate 会以当前路由 / 重建标签列表,故在挂载后再补一枚未激活标签(不动 activePath)。
    act(() => {
      useTagsViewStore.setState((s) => ({
        tags: [...s.tags, { path: '/community' }],
      }))
    })
    const links = Array.from(outerDiv.querySelectorAll('a'))
    expect(links.length, '应渲染激活与未激活两枚页面标签').toBeGreaterThanOrEqual(2)
    // 测试里的 next/link mock 不透传 aria-current,按激活/未激活各自的字重档位定位。
    const activeLink = links.find((a) => a.className.includes('font-semibold'))
    const inactiveLink = links.find((a) => a.className.includes('font-normal'))
    expect(activeLink, '应有激活标签').toBeTruthy()
    expect(inactiveLink, '应有未激活标签').toBeTruthy()
    expect(activeLink!.className, '激活标签文字加粗到 font-semibold').toContain('font-semibold')
    expect(activeLink!.className, '激活标签不再停留 font-medium').not.toContain('font-medium')
    expect(inactiveLink!.className, '未激活标签保持 font-normal').toContain('font-normal')
    const labelRoot = activeLink!.querySelector('[data-testid="tag-label-base"]')?.parentElement
    expect(labelRoot?.className ?? '', '内层不得再挂 text-body 把字重锁回 400').not.toContain(
      'text-body',
    )
  })

  it('关闭按钮 X 图标走 24px 档统一尺寸 h-3.5(与文字大小匹配)', () => {
    const outerDiv = renderWithTags()
    const closeBtn = outerDiv.querySelector('[aria-label="关闭"]')
    expect(closeBtn, '应有 X 关闭按钮').not.toBeNull()
    const icon = closeBtn!.querySelector('svg')
    expect(icon, '应有 X 图标').not.toBeNull()
    // lucide-react SVG 在 jsdom 下 className 属性可能为空,用 getAttribute('class') 兜底
    const iconClass =
      icon!.className.baseVal || icon!.getAttribute('class') || icon!.className || ''
    // 2026-12-30 高度整合:24px 档并入 28px,图标统一 16px(h-4 w-4)
    expect(iconClass, 'X 图标应为 h-4(检查 class 属性)').toContain('h-4')
    expect(iconClass, 'X 图标应为 w-4(检查 class 属性)').toContain('w-4')
  })

  it('容器 className 包含 h-full(高度跟随父级,2026-08-05 更新)', () => {
    const outerDiv = renderWithTags()
    expect(outerDiv.className, '应有 h-full').toContain('h-full')
  })

  it('派生式标题:渲染时根据 path + 当前 locale 实时计算,忽略 store 中的 title 字段', () => {
    // 故意传入错误的 title 字段,验证渲染时不使用此值(派生式优先)
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/', title: 'STALE_TITLE_SHOULD_NOT_RENDER' })
    })
    const { container } = render(<TagsView />)
    const link = container.querySelector('a')
    expect(link, '应有 a 标签').not.toBeNull()
    // path='/' → resolvePathLabelSpec 返回 {ns:'nav', key:'home'} → tNav('home')
    // zh-CN mock 下 nav.home 字面值 = 'home'
    expect(link!.textContent, '应使用派生标题(home),而非 store 中的 STALE_TITLE').toContain('home')
    expect(link!.textContent, '不应渲染 store 中的 stale title').not.toContain('STALE_TITLE')
  })

  it('语言切换重译:locale 变化时已存在标签的标题自动重算(无需刷新页面)', () => {
    // 模拟用户已经在系统中(zh-CN)打开 / 标签
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/' })
    })
    const { container, rerender } = render(<TagsView />)
    const linkBefore = container.querySelector('a')!
    expect(linkBefore, '应有 a 标签').not.toBeNull()
    expect(linkBefore.textContent, 'zh-CN 下应渲染 home').toContain('home')

    // 切换语言到 en(模拟 sidebar 的 handleLocaleChange 调 setLocale + router.refresh)
    // mock 行为:next-intl 的 useTranslations 在 locale 变化后返回新引用 t 函数,
    // TagsView 中 nsTranslators useMemo 依赖变化 → resolveTitle useCallback 重新计算 →
    // 标签 title 按 en 重译
    __setMockLocale('en')
    rerender(<TagsView />)

    const linkAfter = container.querySelector('a')!
    expect(linkAfter, 'rerender 后应有 a 标签').not.toBeNull()
    expect(linkAfter.textContent, 'en 下应重译为 Home').toContain('Home')
    // 验证 store 数据未变(派生式架构本质:store 只存 path,标题在渲染时派生)
    expect(useTagsViewStore.getState().tags.length, 'store 标签数量应保持 1').toBe(1)
    expect(useTagsViewStore.getState().tags[0]!.path, 'store 标签 path 仍为 /').toBe('/')
    // 切回 zh-CN 验证可逆
    __setMockLocale('zh-CN')
    rerender(<TagsView />)
    const linkBack = container.querySelector('a')!
    expect(linkBack.textContent, '切回 zh-CN 后应重新变为 home').toContain('home')
  })

  // ─── Feature 5: 未保存状态指示点 ───
  it('默认不渲染未保存指示点(dirtyPaths 为空)', () => {
    const outerDiv = renderWithTags()
    const dot = outerDiv.querySelector('[data-testid="tag-dirty-dot"]')
    expect(dot, '未 dirty 时不应有指示点').toBeNull()
  })

  it('dirty 状态时渲染未保存指示点,使用 amber-500 与主色区分', () => {
    act(() => {
      useTagsViewStore.getState().setDirty('/', true)
    })
    const outerDiv = renderWithTags()
    const dot = outerDiv.querySelector('[data-testid="tag-dirty-dot"]')
    expect(dot, '应有未保存指示点').not.toBeNull()
    expect(dot!.getAttribute('aria-label'), '指示点应有无障碍标签').toBe('未保存')
    expect(dot!.className, '指示点应使用 amber-500 区分主色').toContain('bg-amber-500')
    expect(dot!.className, '指示点应为小圆点').toContain('rounded-full')
  })

  it('dirty 取消后指示点自动消失(无残留)', () => {
    act(() => {
      useTagsViewStore.getState().setDirty('/', true)
    })
    const { container, rerender } = render(<TagsView />)
    expect(
      container.querySelector('[data-testid="tag-dirty-dot"]'),
      'dirty=true 时应有指示点',
    ).not.toBeNull()
    act(() => {
      useTagsViewStore.getState().setDirty('/', false)
    })
    rerender(<TagsView />)
    expect(
      container.querySelector('[data-testid="tag-dirty-dot"]'),
      'dirty=false 时应无指示点',
    ).toBeNull()
  })

  it('removeTag 应同步清理对应 path 的脏状态', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/x', title: 'X' })
      useTagsViewStore.getState().setDirty('/x', true)
    })
    act(() => {
      useTagsViewStore.getState().removeTag('/x')
    })
    expect(useTagsViewStore.getState().dirtyPaths.has('/x'), 'removeTag 后 dirty 应清掉').toBe(
      false,
    )
  })

  it('closeAll 应清空所有脏状态', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/a', title: 'A' })
      useTagsViewStore.getState().addTag({ path: '/b', title: 'B' })
      useTagsViewStore.getState().setDirty('/a', true)
      useTagsViewStore.getState().setDirty('/b', true)
    })
    act(() => {
      useTagsViewStore.getState().closeAll()
    })
    expect(useTagsViewStore.getState().dirtyPaths.size, 'closeAll 后 dirtyPaths 应为空').toBe(0)
  })

  // ─── Feature 3: 右键上下文菜单 ───
  it('在首页关闭最后一个标签后当前页标签自动补回,不出现“页面开着但标签栏为空”', () => {
    const { container } = render(<TagsView />)
    const closeBtn = container.querySelector('[aria-label="关闭"]') as HTMLElement
    expect(closeBtn, '应有关闭按钮').not.toBeNull()
    act(() => {
      fireEvent.click(closeBtn)
    })
    const state = useTagsViewStore.getState()
    expect(
      state.tags.map((t) => t.path),
      '当前首页标签必须仍在',
    ).toEqual(['/'])
    expect(state.activePath, '当前激活页必须仍是 /').toBe('/')
  })

  it('在首页执行关闭全部后自动保留当前首页标签', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/status' })
      useTagsViewStore.setState({ activePath: '/' })
    })
    render(<TagsView />)
    act(() => {
      window.dispatchEvent(new Event('ihui:tags-request-close-all'))
    })
    const state = useTagsViewStore.getState()
    expect(
      state.tags.map((t) => t.path),
      '关闭全部后仍必须为当前页 / 保留标签',
    ).toEqual(['/'])
    expect(state.activePath, '当前激活页应为 /').toBe('/')
  })

  it('关闭当前标签切到带查询参数的相邻标签时保留原查询串', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/assets', query: { tab: 'paper-trading' } })
      useTagsViewStore.getState().addTag({ path: '/', query: undefined })
    })
    const { container } = render(<TagsView />)
    const closeBtn = container.querySelector(
      'a[href="/"] [role="button"][aria-label="关闭"]',
    ) as HTMLElement
    expect(closeBtn, '首页激活标签应有关闭按钮').not.toBeNull()
    act(() => {
      fireEvent.click(closeBtn)
    })
    expect(
      mockReplace,
      '应替换到相邻标签且保留其 query,不能用 push 留下已关闭标签历史',
    ).toHaveBeenCalledWith('/assets?tab=paper-trading')
    expect(mockPush, '关闭当前标签不得 push 历史').not.toHaveBeenCalled()
    const state = useTagsViewStore.getState()
    expect(state.activePath, '激活页应切到左侧相邻标签').toBe('/assets')
    expect(
      state.tags.find((t) => t.path === '/assets')?.query,
      '相邻标签 query 不得被覆盖',
    ).toEqual({
      tab: 'paper-trading',
    })
  })

  it('同一动态路由打开多个实例时自动追加路径短标识以区分同名标签', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/' })
      useTagsViewStore.getState().addTag({ path: '/docs/quickstart' })
      useTagsViewStore.getState().addTag({ path: '/docs/faq' })
    })
    const { container } = render(<TagsView />)
    const docLinks = Array.from(container.querySelectorAll('a')).filter((a) =>
      (a.getAttribute('href') ?? '').startsWith('/docs/'),
    )
    expect(docLinks.length, '应有两个文档详情标签').toBe(2)
    const texts = docLinks.map((a) => a.textContent ?? '')
    expect(
      texts.some((t) => t.includes('文档详情') && t.includes('quickstart')),
      '第一个文档标签应带 quickstart 标识',
    ).toBe(true)
    expect(
      texts.some((t) => t.includes('文档详情') && t.includes('faq')),
      '第二个文档标签应带 faq 标识',
    ).toBe(true)
    expect(texts[0], '两个同名标签的完整文本必须不同').not.toBe(texts[1])
    expect(
      docLinks.every((a) =>
        (a.querySelector('span[title]')?.getAttribute('title') ?? '').includes('文档详情'),
      ),
      '标签标题应带完整 title 便于截断时悬停查看',
    ).toBe(true)
  })

  it('同名动态标签末段相同(如多语言路径前缀)时自动加长到父级路径以继续区分', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/docs/guide' })
      useTagsViewStore.getState().addTag({ path: '/en/docs/guide' })
    })
    const { container } = render(<TagsView />)
    const a = container.querySelector('a[href="/docs/guide"]')
    const b = container.querySelector('a[href="/en/docs/guide"]')
    expect(a).not.toBeNull()
    expect(b).not.toBeNull()
    expect(a!.textContent).toContain('docs/guide')
    expect(b!.textContent).toContain('en/docs/guide')
    expect(a!.textContent).not.toBe(b!.textContent)
  })

  it('同名动态标签末段截断后仍重名时追加确定性序号兜底', () => {
    const sharedTail = '1234567890abcdef'
    act(() => {
      useTagsViewStore.getState().addTag({ path: `/docs/article-a-${sharedTail}` })
      useTagsViewStore.getState().addTag({ path: `/docs/article-b-${sharedTail}` })
    })
    const { container } = render(<TagsView />)
    const links = Array.from(container.querySelectorAll('a')).filter((a) =>
      (a.getAttribute('href') ?? '').startsWith('/docs/article-'),
    )
    const texts = links.map((a) => a.textContent ?? '')
    expect(texts.every((text) => text.includes('文档详情'))).toBe(true)
    expect(new Set(texts).size, '截断后也必须能区分').toBe(2)
  })

  it('同一动态路由只有一个实例时不追加路径短标识', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/' })
      useTagsViewStore.getState().addTag({ path: '/docs/quickstart' })
    })
    const { container } = render(<TagsView />)
    const docLink = container.querySelector('a[href="/docs/quickstart"]')
    expect(docLink, '应有文档详情标签').not.toBeNull()
    expect(docLink!.textContent, '单个实例保持纯标题').toContain('文档详情')
    expect(docLink!.textContent, '单个实例不追加路径短标识').not.toContain('quickstart')
  })

  it('右键标签弹出 [data-testid="tagsview-context-menu"],含三项操作', () => {
    const { container } = render(<TagsView />)
    const link = container.querySelector('a') as HTMLElement
    expect(link, '应有 a 标签').not.toBeNull()
    // 用原生 MouseEvent 派发,绕过 React Synthetic 事件的 event-pooling
    act(() => {
      link.dispatchEvent(
        new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          clientX: 100,
          clientY: 50,
        }),
      )
    })
    const menu = container.querySelector('[data-testid="tagsview-context-menu"]')
    expect(menu, '右键应弹出菜单').not.toBeNull()
    expect(menu!.getAttribute('role'), '菜单应有 menu role').toBe('menu')
    const items = menu!.querySelectorAll('[role="menuitem"]')
    // 2026-08-05 更新:2026-07-31 新增 pin 项,菜单为「关闭/固定/关闭全部」
    expect(items.length, '菜单应有 3 项操作(关闭/固定/关闭全部)').toBe(3)
    expect(items[0]!.textContent, '第一项应为"关闭"').toContain('关闭')
    expect(items[1]!.textContent, '第二项应为"固定"(mock 无翻译回退 key pin)').toContain('pin')
    expect(items[2]!.textContent, '第三项应为"关闭全部"').toContain('关闭全部')
  })

  it('右键菜单点击外部会关闭(点击 document 触发 close)', () => {
    const { container } = render(<TagsView />)
    const link = container.querySelector('a') as HTMLElement
    act(() => {
      link.dispatchEvent(
        new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          clientX: 100,
          clientY: 50,
        }),
      )
    })
    expect(
      container.querySelector('[data-testid="tagsview-context-menu"]'),
      '右键后菜单应存在',
    ).not.toBeNull()
    act(() => {
      document.body.click()
    })
    expect(
      container.querySelector('[data-testid="tagsview-context-menu"]'),
      '点击 document 后菜单应消失',
    ).toBeNull()
  })

  it('右键菜单支持方向键切换焦点、Escape 关闭并把焦点还给标签', () => {
    const { container } = render(<TagsView />)
    const link = container.querySelector('a') as HTMLElement
    act(() => {
      link.dispatchEvent(
        new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          clientX: 100,
          clientY: 50,
        }),
      )
    })
    const menu = container.querySelector('[data-testid="tagsview-context-menu"]') as HTMLElement
    expect(menu).not.toBeNull()
    expect(document.activeElement?.textContent, '打开菜单后焦点落到第一项关闭').toContain('关闭')
    fireEvent.keyDown(document, { key: 'ArrowDown' })
    expect(document.activeElement?.textContent, '方向键下移到固定项').toContain('pin')
    fireEvent.keyDown(document, { key: 'End' })
    expect(document.activeElement?.textContent, 'End 跳到关闭全部').toContain('关闭全部')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(container.querySelector('[data-testid="tagsview-context-menu"]')).toBeNull()
    expect(document.activeElement, 'Escape 后焦点回到触发菜单的标签').toBe(link)
  })

  it('未保存关闭确认弹窗支持 Escape 取消并恢复焦点', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/', title: '首页' })
      useTagsViewStore.getState().addTag({ path: '/a', title: 'A' })
      useTagsViewStore.getState().setDirty('/a', true)
    })
    const { container } = render(<TagsView />)
    const closeBtn = container.querySelector('a[href="/a"] [role="button"]') as HTMLElement
    closeBtn.focus()
    fireEvent.click(closeBtn)
    const dialog = container.querySelector('[data-testid="tagsview-close-confirm"]')
    expect(dialog).not.toBeNull()
    const cancel = container.querySelector(
      '[data-testid="tagsview-close-confirm-cancel"]',
    ) as HTMLElement
    expect(document.activeElement, '弹窗打开后默认聚焦取消按钮').toBe(cancel)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(container.querySelector('[data-testid="tagsview-close-confirm"]')).toBeNull()
    expect(useTagsViewStore.getState().tags.some((t) => t.path === '/a')).toBe(true)
    expect(document.activeElement, '关闭弹窗后焦点回到关闭按钮').toBe(closeBtn)
  })

  it('右键菜单点击固定项真实生效并关闭菜单', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/', title: '首页' })
      useTagsViewStore.getState().addTag({ path: '/a', title: 'A' })
    })
    const { container } = render(<TagsView />)
    const link = container.querySelector('a[href="/a"]') as HTMLElement
    act(() => {
      link.dispatchEvent(
        new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          clientX: 100,
          clientY: 50,
        }),
      )
    })
    const items = container.querySelectorAll(
      '[data-testid="tagsview-context-menu"] [role="menuitem"]',
    )
    expect(items.length).toBe(3)
    fireEvent.click(items[1]!)
    expect(useTagsViewStore.getState().pinnedPaths.has('/a'), '点固定菜单项应真正固定标签').toBe(
      true,
    )
    expect(container.querySelector('[data-testid="tagsview-context-menu"]')).toBeNull()
  })

  // ─── Feature 4: HTML5 拖拽排序 ───
  it('reorderTags 移动非 active 标签到目标位置,active 标签保持不动', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/', title: '首页' })
      useTagsViewStore.getState().addTag({ path: '/a', title: 'A' })
      useTagsViewStore.getState().addTag({ path: '/b', title: 'B' })
    })
    const before = useTagsViewStore.getState().tags.map((t) => t.path)
    expect(before, '初始顺序应为 [/ , /a, /b]').toEqual(['/', '/a', '/b'])
    act(() => {
      useTagsViewStore.getState().reorderTags(1, 2) // A → B 之后
    })
    const after = useTagsViewStore.getState().tags.map((t) => t.path)
    expect(after, '重排后应为 [/ , /b, /a]').toEqual(['/', '/b', '/a'])
  })

  it('reorderTags 越界/相同索引直接 return,保持原状', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/', title: '首页' })
      useTagsViewStore.getState().addTag({ path: '/a', title: 'A' })
    })
    const before = useTagsViewStore.getState().tags.map((t) => t.path)
    act(() => {
      useTagsViewStore.getState().reorderTags(0, 0) // 相同
    })
    expect(
      useTagsViewStore.getState().tags.map((t) => t.path),
      '同索引 noop',
    ).toEqual(before)
    act(() => {
      useTagsViewStore.getState().reorderTags(-1, 1) // 越界
    })
    expect(
      useTagsViewStore.getState().tags.map((t) => t.path),
      '越界 noop',
    ).toEqual(before)
    act(() => {
      useTagsViewStore.getState().reorderTags(0, 99) // 越界
    })
    expect(
      useTagsViewStore.getState().tags.map((t) => t.path),
      '目标越界 noop',
    ).toEqual(before)
  })

  it('所有路由标签都可拖拽（含当前页与固定页），固定区边界由拖放校验限制', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/', title: '首页' })
      useTagsViewStore.getState().addTag({ path: '/a', title: 'A' })
      useTagsViewStore.getState().addTag({ path: '/b', title: 'B' })
      useTagsViewStore.getState().togglePin('/')
      useTagsViewStore.setState({ activePath: '/b' })
    })
    const { container } = render(<TagsView />)
    const links = container.querySelectorAll('a')
    expect(links.length, '应有三个 Link').toBe(3)
    const [pinnedLink, inactiveLink, activeLink] = Array.from(links) as unknown as [HTMLElement, HTMLElement, HTMLElement]
    expect(pinnedLink.getAttribute('draggable'), '固定标签可拖拽（仅限固定区内重排）').toBe('true')
    expect(inactiveLink.getAttribute('draggable'), '非 active 标签可拖拽').toBe('true')
    expect(activeLink.getAttribute('draggable'), 'active 标签也可拖拽').toBe('true')
  })

  it('拖拽事件链能把当前页标签拖到目标位置并重排', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/', title: '首页' })
      useTagsViewStore.getState().addTag({ path: '/a', title: 'A' })
      useTagsViewStore.getState().addTag({ path: '/b', title: 'B' })
      useTagsViewStore.setState({ activePath: '/b' })
    })
    const { container } = render(<TagsView />)
    act(() => {
      useTagsViewStore.setState({ activePath: '/b' })
    })
    const source = container.querySelector('a[href="/b"]') as HTMLElement
    const target = container.querySelector('a[href="/a"]') as HTMLElement
    const dataTransfer = { effectAllowed: '', dropEffect: '', setData: vi.fn() }
    act(() => {
      fireEvent.dragStart(source, { dataTransfer })
      fireEvent.dragOver(target, { dataTransfer })
      fireEvent.drop(target, { dataTransfer })
      fireEvent.dragEnd(source, { dataTransfer })
    })
    expect(
      useTagsViewStore.getState().tags.map((t) => t.path),
      '当前页 /b 应被拖到 /a 前面',
    ).toEqual(['/', '/b', '/a'])
    expect(useTagsViewStore.getState().activePath, '拖动当前页不能改变当前激活页面').toBe('/b')
  })

  it('固定区与普通区不能交叉拖放', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/', title: '首页' })
      useTagsViewStore.getState().addTag({ path: '/a', title: 'A' })
      useTagsViewStore.getState().addTag({ path: '/b', title: 'B' })
      useTagsViewStore.getState().togglePin('/')
    })
    const { container } = render(<TagsView />)
    const pinned = container.querySelector('a[href="/"]') as HTMLElement
    const normal = container.querySelector('a[href="/b"]') as HTMLElement
    const dataTransfer = { effectAllowed: '', dropEffect: '', setData: vi.fn() }
    act(() => {
      fireEvent.dragStart(normal, { dataTransfer })
      fireEvent.dragOver(pinned, { dataTransfer })
      fireEvent.drop(pinned, { dataTransfer })
      fireEvent.dragEnd(normal, { dataTransfer })
      fireEvent.dragStart(pinned, { dataTransfer })
      fireEvent.dragOver(normal, { dataTransfer })
      fireEvent.drop(normal, { dataTransfer })
      fireEvent.dragEnd(pinned, { dataTransfer })
    })
    expect(
      useTagsViewStore.getState().tags.map((t) => t.path),
      '跨固定区拖放应被拒绝，顺序保持 [/, /a, /b]',
    ).toEqual(['/', '/a', '/b'])
  })

  // ─── Feature 6: Alt+W 快捷键关闭当前 active 标签 ───
  it('Alt+W 关闭当前 active 标签(Ctrl+W/Cmd+W/Shift+W 不触发,避免与浏览器冲突)', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/', title: '首页' })
      useTagsViewStore.getState().addTag({ path: '/a', title: 'A' })
    })
    render(<TagsView />)
    // 模拟 Alt+W (按 a 字母对应的 close-all 动作,但我们关闭的是 active tag 即 /a)
    // 由于 / 路径是 addTag 第一次调用产生的,但我们想让 /a 处于 active。
    // 重置:重新设置 active 为 /a
    act(() => {
      useTagsViewStore.setState({ activePath: '/a' })
    })
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w', altKey: true, bubbles: true }))
    })
    const tags = useTagsViewStore.getState().tags.map((t) => t.path)
    expect(tags.includes('/a'), 'Alt+W 应关闭 active 标签 /a').toBe(false)
    // 验证 Ctrl+W 不触发关闭
    act(() => {
      useTagsViewStore.setState({ activePath: '/' })
    })
    const tagsBeforeCtrlW = useTagsViewStore.getState().tags.map((t) => t.path)
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w', ctrlKey: true, bubbles: true }))
    })
    expect(
      useTagsViewStore.getState().tags.map((t) => t.path),
      'Ctrl+W 不应被本组件拦截',
    ).toEqual(tagsBeforeCtrlW)
  })

  // ─── 标签导航增强：未保存确认 + 最近关闭恢复 ───
  it('关闭未保存标签先弹确认，取消保留，确认后可从最近关闭恢复', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/', title: '首页' })
      useTagsViewStore.getState().addTag({ path: '/a', title: 'A', query: { tab: 'detail' } })
      useTagsViewStore.getState().setDirty('/a', true)
    })
    const { container } = render(<TagsView />)
    const closeBtn = container.querySelector(
      'a[href="/a?tab=detail"] [role="button"]',
    ) as HTMLElement
    expect(closeBtn).not.toBeNull()

    act(() => {
      fireEvent.click(closeBtn)
    })
    expect(useTagsViewStore.getState().tags.some((t) => t.path === '/a')).toBe(true)
    expect(container.querySelector('[data-testid="tagsview-close-confirm"]')).not.toBeNull()

    act(() => {
      fireEvent.click(container.querySelector('[data-testid="tagsview-close-confirm-cancel"]')!)
    })
    expect(container.querySelector('[data-testid="tagsview-close-confirm"]')).toBeNull()
    expect(useTagsViewStore.getState().tags.some((t) => t.path === '/a')).toBe(true)

    act(() => {
      fireEvent.click(closeBtn)
    })
    act(() => {
      fireEvent.click(container.querySelector('[data-testid="tagsview-close-confirm-ok"]')!)
    })
    expect(useTagsViewStore.getState().tags.some((t) => t.path === '/a')).toBe(false)
    expect(useTagsViewStore.getState().recentClosed.some((t) => t.path === '/a')).toBe(true)

    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'T', altKey: true, shiftKey: true, bubbles: true }),
      )
    })
    expect(useTagsViewStore.getState().tags.some((t) => t.path === '/a')).toBe(true)
    expect(useTagsViewStore.getState().activePath).toBe('/a')
  })

  it('Alt+W 遇到未保存标签时只弹确认，不会直接关闭', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/', title: '首页' })
      useTagsViewStore.getState().addTag({ path: '/a', title: 'A' })
      useTagsViewStore.getState().setDirty('/a', true)
    })
    const { container } = render(<TagsView />)
    act(() => {
      useTagsViewStore.setState({ activePath: '/a' })
    })
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w', altKey: true, bubbles: true }))
    })
    expect(useTagsViewStore.getState().tags.some((t) => t.path === '/a')).toBe(true)
    expect(container.querySelector('[data-testid="tagsview-close-confirm"]')).not.toBeNull()
  })

  it('带查询态的页面按当前查询显示正确标题：/following?tab=followers 显示粉丝而非关注', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/following', query: { tab: 'followers' } })
    })
    const { container, rerender } = render(<TagsView />)
    const followersLink = container.querySelector('a[href="/following?tab=followers"]')
    expect(followersLink, '应有带查询参数的粉丝页标签').not.toBeNull()
    expect(followersLink!.textContent, '应显示侧栏入口对应的“粉丝”').toContain('粉丝')

    act(() => {
      useTagsViewStore.getState().addTag({ path: '/following', query: { tab: 'following' } })
    })
    rerender(<TagsView />)
    const followingLink = container.querySelector('a[href="/following?tab=following"]')
    expect(followingLink, '查询切换后仍是同一枚标签并更新 href').not.toBeNull()
    expect(followingLink!.textContent, '切回关注态应显示“关注”').toContain('关注')
    expect(
      container.querySelectorAll('[data-tagsview] a[href^="/following"]').length,
      '同一路径的查询态切换只更新一枚标签，不得重复开花',
    ).toBe(1)
  })

  it('刷新/整页加载后从 sessionStorage 恢复同会话标签、固定态与最近关闭', () => {
    const seeded = {
      v: 1,
      tags: [{ path: '/models' }, { path: '/docs/quickstart' }],
      pinnedPaths: ['/models'],
      recentClosed: [{ path: '/status', query: { tab: 'all' } }],
    }
    window.sessionStorage.setItem('ihui.workspace.tags.v1', JSON.stringify(seeded))
    const { container } = render(<TagsView />)
    const state = useTagsViewStore.getState()
    expect(state.tags.map((t) => t.path)).toContain('/models')
    expect(state.tags.map((t) => t.path)).toContain('/docs/quickstart')
    expect(state.tags.map((t) => t.path)).toContain('/')
    expect(state.pinnedPaths.has('/models')).toBe(true)
    expect(state.recentClosed[0]?.path).toBe('/status')
    const restoredLinks = container.querySelectorAll('[data-tagsview] a')
    expect(restoredLinks.length, '恢复标签 + 当前页标签都应渲染').toBeGreaterThanOrEqual(3)
  })

  it('带查询态的独立导航页(粉丝)与基础页(关注)可同时保留为两枚标签，互不覆盖且各自可切换', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/following', query: { tab: 'following' } })
      useTagsViewStore.getState().addTag({
        path: '/following?tab=followers',
        routePath: '/following',
        query: { tab: 'followers' },
      })
    })
    const { container } = render(<TagsView />)
    const followingLinks = container.querySelectorAll('[data-tagsview] a[href^="/following"]')
    expect(followingLinks.length, '关注与粉丝应各占一枚标签').toBe(2)
    const followingLink = container.querySelector('a[href="/following?tab=following"]')
    const followersLink = container.querySelector('a[href="/following?tab=followers"]')
    expect(followingLink, '关注标签应保留自己的 href').not.toBeNull()
    expect(followersLink, '粉丝标签 href 不得出现重复查询串').not.toBeNull()
    expect(followingLink!.textContent).toContain('关注')
    expect(followersLink!.textContent).toContain('粉丝')
    expect(
      useTagsViewStore
        .getState()
        .tags.map((t) => t.path)
        .filter((path) => path.startsWith('/following')),
    ).toEqual(['/following', '/following?tab=followers'])
  })

  it('查询参数标识实例的详情页可并存多枚标签，并显示实例短标识区分同名标题', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/' })
      useTagsViewStore.getState().addTag({
        path: '/subagents/detail?id=42',
        routePath: '/subagents/detail',
        query: { id: '42' },
      })
      useTagsViewStore.getState().addTag({
        path: '/subagents/detail?id=43',
        routePath: '/subagents/detail',
        query: { id: '43' },
      })
    })
    const { container } = render(<TagsView />)
    const links = Array.from(container.querySelectorAll('a[href^="/subagents/detail?id="]'))
    expect(links.length, '两个不同 id 的子智能体详情应并存为两枚标签').toBe(2)
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/subagents/detail?id=42',
      '/subagents/detail?id=43',
    ])
    const texts = links.map((a) => a.textContent ?? '')
    expect(texts.every((text) => text.includes('子智能体详情'))).toBe(true)
    expect(texts[0], '第一枚应带实例标识 42').toContain('42')
    expect(texts[1], '第二枚应带实例标识 43').toContain('43')
    expect(texts[0]).not.toBe(texts[1])
    for (const link of links) {
      const base = link.querySelector('[data-testid="tag-label-base"]')
      const suffix = link.querySelector('[data-testid="tag-label-suffix"]')
      expect(base, '标签标题与消歧后缀必须拆成独立节点').not.toBeNull()
      expect(suffix, '同名标签必须渲染消歧后缀').not.toBeNull()
      expect(base!.contains(suffix!), '消歧后缀不能放进会截断的标题节点内').toBe(false)
      expect(suffix!.className, '消歧后缀应 shrink-0 优先完整显示').toContain('shrink-0')
    }
  })

  it('macOS Option 组合键改写 e.key 时仍按物理键位识别 Alt+Shift+T / Alt+W', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/' })
      useTagsViewStore.getState().addTag({ path: '/a' })
    })
    render(<TagsView />)
    act(() => {
      useTagsViewStore.setState({ activePath: '/a' })
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: '∑',
          code: 'KeyW',
          altKey: true,
          bubbles: true,
          cancelable: true,
        }),
      )
    })
    expect(useTagsViewStore.getState().tags.map((t) => t.path)).toEqual(['/'])
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'ˇ',
          code: 'KeyT',
          altKey: true,
          shiftKey: true,
          bubbles: true,
          cancelable: true,
        }),
      )
    })
    expect(useTagsViewStore.getState().tags.map((t) => t.path)).toEqual(['/', '/a'])
    expect(useTagsViewStore.getState().activePath).toBe('/a')
  })

  it('浏览器页签激活时重新打开最近关闭页面，会收起停靠浏览器并把新页面显出来', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/' })
      useTagsViewStore.getState().addTag({ path: '/a' })
      useTagsViewStore.getState().removeTag('/a')
      useWorkPanelStore.getState().openDockedTab('https://example.com')
    })
    expect(useWorkPanelStore.getState().open, '前置：停靠浏览器面板已展开').toBe(true)
    render(<TagsView />)
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'ˇ',
          code: 'KeyT',
          altKey: true,
          shiftKey: true,
          bubbles: true,
          cancelable: true,
        }),
      )
    })
    expect(useTagsViewStore.getState().tags.map((t) => t.path)).toEqual(['/', '/a'])
    expect(useTagsViewStore.getState().activePath).toBe('/a')
    expect(mockPush, '应导航回重新打开的页面').toHaveBeenCalledWith('/a')
    expect(useWorkPanelStore.getState().open, '浏览器面板不能继续盖住重新打开的页面').toBe(false)
  })

  it('更多操作按钮在窄视口也显示（不再被 max-[639px]:hidden 隐藏）', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/' })
    })
    const { container } = render(<TagsViewChevronButton />)
    const btn = container.querySelector('button[aria-label="更多操作"]') as HTMLElement
    expect(btn, '应渲染更多操作按钮').not.toBeNull()
    expect(btn.className, '窄视口不得隐藏更多操作').not.toContain('max-[639px]:hidden')
  })

  it('中键点击标签直接关闭该标签（Chrome 风格）', () => {
    act(() => {
      useTagsViewStore.getState().addTag({ path: '/' })
      useTagsViewStore.getState().addTag({ path: '/a' })
    })
    const { container } = render(<TagsView />)
    const linkA = container.querySelector('a[href="/a"]') as HTMLElement
    expect(linkA).not.toBeNull()
    act(() => {
      fireEvent(linkA, new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }))
    })
    expect(useTagsViewStore.getState().tags.map((t) => t.path)).toEqual(['/'])
    expect(useTagsViewStore.getState().recentClosed[0]?.path).toBe('/a')
  })

  it('右键菜单按 Tab 会关闭菜单并把焦点还给触发标签', () => {
    const { container } = render(<TagsView />)
    const link = container.querySelector('a') as HTMLElement
    act(() => {
      link.dispatchEvent(
        new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          clientX: 100,
          clientY: 50,
        }),
      )
    })
    expect(container.querySelector('[data-testid="tagsview-context-menu"]')).not.toBeNull()
    act(() => {
      fireEvent.keyDown(document, { key: 'Tab' })
    })
    expect(container.querySelector('[data-testid="tagsview-context-menu"]')).toBeNull()
    expect(document.activeElement).toBe(link)
  })

  it('旧会话迁移出的首页别名深链标签，链接仍保留会话与筛选查询参数', () => {
    const { container } = render(<TagsView />)
    act(() => {
      useTagsViewStore.setState({
        tags: [{ path: '/', routePath: '/chat', query: { conversationId: 'abc', mode: 'deep' } }],
        activePath: '/',
      })
    })
    const link = container.querySelector('a[href^="/chat"]')
    expect(link?.getAttribute('href')).toBe('/chat?conversationId=abc&mode=deep')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
