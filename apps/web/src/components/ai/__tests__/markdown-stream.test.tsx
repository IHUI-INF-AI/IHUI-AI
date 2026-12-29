// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import * as React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, fireEvent, waitFor, cleanup } from '@testing-library/react'

// next-intl 在 vitest 下不接 NextIntlClientProvider 上下文,直接 mock 掉 useTranslations
// 用 key 直接当 label 返回(测试不依赖 i18n 文案正确性,只验证 aria-label 渲染逻辑)
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

// 2026-09-14:MarkdownStream 的"应用至文件"等按钮由原生 title 改为项目 <Tooltip>
// (守门强制),其 Radix Root 要求 TooltipProvider 祖先。本单测直接 render 组件、
// 不经过应用根布局(app/layout.tsx 已全局挂 TooltipProvider),故此处透传 mock;
// 用例仅断言 markdown 渲染 / 高亮 / 复制行为,不覆盖 tooltip 交互本身。
vi.mock('@/components/feedback', () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

const renderWithIntl = (ui: React.ReactElement) => render(ui)

// 2026-10-28 观感档⑤源码级对账:jsdom 不计算样式,CSS 真相用 readFileSync 直验
// (本仓源码级判据惯例,back-chevron 族同型)——规则在位、贴最后一个块元素、
// 色走 design-token、节拍与思考区光标同谱(cursor-blink),四缺一即断。

// 提升 vi.fn 引用,便于在 mock 工厂和测试用例中共享(支持运行时改主题)
// 返回类型用 union 形式,允许测试动态切换 light/dark
const { mockUseTheme } = vi.hoisted(() => ({
  mockUseTheme: vi.fn((): { resolvedTheme: 'light' | 'dark' } => ({ resolvedTheme: 'light' })),
}))

// 2026-12-17:动态分包改走 prism-light 包装 `code-highlighter-light`,mock 同一入口
vi.mock('@/components/ai/code-highlighter-light', () => {
  const MockPrism = ({
    language,
    style,
    children,
  }: {
    language?: string
    style?: unknown
    children?: string
  }) => {
    const styleAttr = style ? `__style__:${JSON.stringify(style)}` : ''
    return React.createElement(
      'pre',
      {
        'data-testid': 'syntax-highlighter',
        'data-style-key': styleAttr,
        className: `language-${language ?? ''}`,
      },
      children,
    )
  }
  return { default: MockPrism }
})

// Mock react-syntax-highlighter 的 Prism 为可检测的 <pre>(避免加载真实高亮库)
// 2026-11-28:生产已改为动态 import `dist/esm/prism` 的 default;旧根路径 mock 不再命中。
vi.mock('react-syntax-highlighter/dist/esm/prism', () => {
  const MockPrism = ({
    language,
    style,
    children,
  }: {
    language?: string
    style?: unknown
    children?: string
  }) => {
    const styleAttr = style ? `__style__:${JSON.stringify(style)}` : ''
    return React.createElement(
      'pre',
      {
        'data-testid': 'syntax-highlighter',
        'data-style-key': styleAttr,
        className: `language-${language ?? ''}`,
      },
      children,
    )
  }
  return { default: MockPrism }
})

vi.mock('react-syntax-highlighter', async () => {
  return {
    Prism: ({
      language,
      style,
      children,
    }: {
      language?: string
      style?: unknown
      children?: string
    }) => {
      // P2 中期增强测试:把传入的 style 序列化到 data-* 属性,用于验证主题切换
      const styleAttr = style ? `__style__:${JSON.stringify(style)}` : ''
      return React.createElement(
        'pre',
        {
          'data-testid': 'syntax-highlighter',
          'data-style-key': styleAttr,
          className: `language-${language ?? ''}`,
        },
        children,
      )
    },
  }
})

// Mock next-themes:用 vi.hoisted 提供的 vi.fn,支持在用例中动态切换 resolvedTheme
vi.mock('next-themes', () => ({
  useTheme: () => mockUseTheme(),
}))

// Mock 主题对象(避免加载真实样式表);MarkdownStream 现走按主题拆分入口
vi.mock('react-syntax-highlighter/dist/esm/styles/prism/one-dark', () => ({
  default: { __styleKey: 'oneDark' },
}))
vi.mock('react-syntax-highlighter/dist/esm/styles/prism/one-light', () => ({
  default: { __styleKey: 'oneLight' },
}))
vi.mock('react-syntax-highlighter/dist/esm/styles/prism', () => ({
  oneDark: { __styleKey: 'oneDark' },
  oneLight: { __styleKey: 'oneLight' },
}))

// Mock MermaidDiagram,避免依赖真实 mermaid(测试不依赖真实渲染)
vi.mock('@/components/media/MermaidDiagram', async () => {
  return {
    default: ({ code }: { code?: string }) =>
      React.createElement('div', { 'data-testid': 'mermaid' }, code),
  }
})

import { MarkdownStream } from '../markdown-stream'
// G-826:流式 stable/active 切分用的是生产同一实现,测试拿它**自证**用例确实落在两条腿上
// (只测一条腿 = 另一条没人看守)。
import { splitMarkdownStable } from '@/lib/markdown-stable-split'
// D76 残余②(2026-09-25):正文产物链接 → ihui:focus-artifact → 容器定位高亮闭环。
// 监听 hook 与事件名复用生产同一实现(禁止测试自建第二通道)。
import {
  useFocusArtifactScroll,
  FOCUS_ARTIFACT_EVENT,
} from '@/components/media/artifact-turn-badge'
import { useWorkPanelStore } from '@/stores/work-panel'

describe('MarkdownStream - P2-1 流式 Markdown 增强', () => {
  const writeText = vi.fn()

  beforeEach(() => {
    writeText.mockReset()
    writeText.mockResolvedValue(undefined)
    // jsdom 默认无 clipboard,这里注入 mock
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })
  })

  it('未闭合代码块能渲染为 <pre>(而非段落)', async () => {
    // 流式中的代码块,未闭合(只有一个 ```)
    const content = '前文\n```js\nconst x = 1'

    const { container } = renderWithIntl(<MarkdownStream content={content} isStreaming />)

    // 应该渲染出 <pre>(代码块),且包含代码内容
    // 代码块走 SyntaxHighlighter(动态加载),需等待内容渲染
    await waitFor(() => {
      expect(container.querySelector('pre')).toBeTruthy()
      expect(container.textContent).toContain('const x = 1')
    })
    // 2026-10-28 流式观感档③④:流式代码块不再整块"草稿灰"(opacity-60 已退役,
    // 在写信号交给硬闪终端光标);反向锁死灰化不回潮。
    const pre = container.querySelector('pre')
    expect(pre?.className).not.toContain('opacity-60')
    expect(pre?.className).not.toContain('opacity-')
    // 2026-10-28 观感档⑤:正文打字光标内联化 —— 容器挂 stream-caret-host,
    // CSS ::after 贴最后一个块元素(定义在 animations.css,jsdom 不带样式表,
    // DOM 面锁两件:类在位 + 容器里不再有多余的 caret span——悬行旧形态禁回潮)。
    const root = container.querySelector('[data-testid="markdown-stream"]')
    expect(root?.className).toContain('stream-caret-host')
    expect(root?.querySelector('span[aria-hidden]')).toBeNull()
  })

  it('完成态容器不挂 stream-caret-host(光标随流结束消失,规则判据全在 isStreaming)', () => {
    const { container } = renderWithIntl(
      <MarkdownStream content="已经写完的一段话。" isStreaming={false} />,
    )
    const root = container.querySelector('[data-testid="markdown-stream"]')
    expect(root?.className).not.toContain('stream-caret-host')
    expect(root?.querySelector('span[aria-hidden]')).toBeNull()
  })

  it('2026-10-28 流式观感档③:长代码块流式中尾部跟随全展(不再是冻前 5 行)', async () => {
    // 12 行未闭合围栏:此前流式档 collapsed=true ⇒ 显示恒为前 5 行,
    // 模型写到 v11、屏幕停在 v4 = 观感断档主罪;档③后末行应可达。
    const content =
      '```js\n' + Array.from({ length: 12 }, (_, i) => `const v${i} = ${i}`).join('\n')
    const { container } = renderWithIntl(<MarkdownStream content={content} isStreaming />)
    await waitFor(() => {
      expect(container.textContent).toContain('const v11 = 11')
    })
    // 折叠控件流式中不出现(不打扰书写,完成后再给)
    expect(container.textContent).not.toContain('展开 (12 行)')
  })

  it('2026-10-28 渲染层平滑:节流尾沿 flush 不丢尾,长内容最终完整渲染', async () => {
    // base 超过 stable/active 切分阈值(1500)→ 走双容器路径,验证节流尾沿仍能补全。
    const base = '填'.repeat(2200)
    const { container, rerender } = renderWithIntl(<MarkdownStream content={base} isStreaming />)
    await waitFor(() => expect(container.textContent).toContain(base))

    // 续写更长内容:若节流尾沿 flush 失效,末尾文字会卡在节流窗口的旧值、永不补全。
    const extended = base + '追加的结尾文字 XYZ'
    rerender(<MarkdownStream content={extended} isStreaming />)
    await waitFor(() => expect(container.textContent).toContain('追加的结尾文字 XYZ'))
  })

  it('完整代码块渲染语法高亮(SyntaxHighlighter 被调用 + className 含 language-)', async () => {
    const content = '```js\nconst x = 1\n```'

    const { container } = render(<MarkdownStream content={content} />)

    // 等待动态加载的 SyntaxHighlighter 渲染完成
    await waitFor(() => {
      const sh = container.querySelector('[data-testid="syntax-highlighter"]')
      expect(sh).toBeTruthy()
    })
    const sh = container.querySelector('[data-testid="syntax-highlighter"]')
    // className 应包含 language-js
    expect(sh?.className).toContain('language-js')
    // 代码内容应渲染
    expect(sh?.textContent).toContain('const x = 1')
  })

  it('复制按钮点击后调用 navigator.clipboard.writeText', () => {
    const content = '```js\nconst x = 1\n```'

    const { container } = render(<MarkdownStream content={content} />)

    // 复制按钮同步渲染(在 <pre> 中)
    const button = container.querySelector('button[data-testid="copy-button"]') as HTMLButtonElement
    expect(button).toBeTruthy()

    fireEvent.click(button)

    expect(writeText).toHaveBeenCalledTimes(1)
    // 代码内容(可能带尾换行,用 stringContaining 兼容)
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('const x = 1'))
  })

  it('复制按钮 hover 有视觉变化(className 含 hover:bg-,不含蓝光/纯黑边框)', () => {
    const content = '```js\nconst x = 1\n```'

    const { container } = render(<MarkdownStream content={content} />)

    const button = container.querySelector('button[data-testid="copy-button"]')
    expect(button).toBeTruthy()
    // hover 状态用浅色背景变化(项目 UI 规范:不要蓝光边框,不要纯黑边框)
    expect(button?.className).toMatch(/hover:bg-/)
    expect(button?.className).not.toMatch(/hover:border-blue/)
    expect(button?.className).not.toMatch(/hover:border-black/)
    // 2026-11-16 用户口径:代码块头行与思考/过程叙述头行的字号/粗细/大小/描边/背景必须一致。
    // 头行 24px ⇒ 行内动作走 STREAM_HEADER_ACTION_CLASS(24px 紧凑档,rounded-md),
    // 不再用 32px IconButton(会把头行撑高,三处头行尺寸就不再相等)。
    expect(button?.className).toContain('w-6')
    expect(button?.className).toContain('rounded-md')
    expect(button?.className).not.toContain('h-8')
  })

  it('纯文本语言(text/plain)不走 SyntaxHighlighter,直接渲染 <pre>', () => {
    const content = '```text\nplain code here\n```'

    const { container } = render(<MarkdownStream content={content} />)

    // 不应渲染 SyntaxHighlighter(避免开销)
    expect(container.querySelector('[data-testid="syntax-highlighter"]')).toBeNull()
    // 应该渲染 <pre>(纯文本)
    const pre = container.querySelector('pre')
    expect(pre).toBeTruthy()
    expect(pre?.textContent).toContain('plain code here')
    // 纯文本代码块也应有复制按钮
    expect(container.querySelector('button[data-testid="copy-button"]')).toBeTruthy()
  })

  it('增量解析:content 扩展时已渲染代码块的 DOM 节点保留(key 稳定 + memo)', async () => {
    // 用 > 20 字符的代码,确保 code.slice(0, 20) 在两次渲染间稳定
    const code1 = 'const a = 1\nconst b = 2\nconst c = 3\n'
    const code2 = 'const d = 4\nconst e = 5\nconst f = 6\n'
    const content1 = '```js\n' + code1 + '```'
    const content2 = content1 + '\n```ts\n' + code2 + '```'

    const { container, rerender } = render(<MarkdownStream content={content1} />)

    // 等待第一个代码块的 SyntaxHighlighter 加载完成
    await waitFor(() => {
      expect(container.querySelectorAll('[data-testid="syntax-highlighter"]')).toHaveLength(1)
    })
    const firstBlock = container.querySelector('[data-testid="syntax-highlighter"]')!

    // 扩展 content(在末尾追加新代码块,不改变已有结构)
    rerender(<MarkdownStream content={content2} />)

    // 等待第二个代码块加载完成
    await waitFor(() => {
      expect(container.querySelectorAll('[data-testid="syntax-highlighter"]')).toHaveLength(2)
    })

    // 第一个代码块的 DOM 节点应该被保留(说明 key 稳定 + React.memo 生效)
    const firstBlockAfter = container.querySelectorAll('[data-testid="syntax-highlighter"]')[0]!
    expect(firstBlockAfter).toBe(firstBlock)
  })

  it('mermaid 代码块仍交给 MermaidDiagram 渲染(不动 mermaid 分支)', async () => {
    const content = '```mermaid\ngraph TD;A-->B\n```'

    const { container } = render(<MarkdownStream content={content} />)

    // 应渲染 MermaidDiagram(mock 后为 data-testid="mermaid")
    await waitFor(() => {
      expect(container.querySelector('[data-testid="mermaid"]')).toBeTruthy()
    })
    // 不应渲染 SyntaxHighlighter
    expect(container.querySelector('[data-testid="syntax-highlighter"]')).toBeNull()
  })
})

/**
 * P2 中期增强:oneDark → oneLight 主题切换测试。
 *
 * 验证项:
 *   - resolvedTheme='light' 时,SyntaxHighlighter 收到 oneLight 样式对象
 *   - resolvedTheme='dark' 时,SyntaxHighlighter 收到 oneDark 样式对象
 *   - 代码容器底色统一取 --color-muted-soft(实色 token,明暗由 token 自身覆盖)
 */
describe('MarkdownStream - P2 中期增强 oneDark → oneLight 主题切换', () => {
  beforeEach(() => {
    // 每个用例前重置为 light
    // 用 mockReturnValue(不用 Once),因为单个 render 中 useTheme 会被调用多次
    // (MarkdownStream 一次 + ThemedCodeBlock 一次),Once 模式只能命中一次
    mockUseTheme.mockReturnValue({ resolvedTheme: 'light' } as ReturnType<typeof mockUseTheme>)
  })

  it('resolvedTheme=light 时,SyntaxHighlighter 收到的 style 是 oneLight 对象', async () => {
    const content = '```js\nconst x = 1\n```'
    const { container } = render(<MarkdownStream content={content} />)

    await waitFor(() => {
      expect(container.querySelector('[data-testid="syntax-highlighter"]')).toBeTruthy()
    })

    const sh = container.querySelector('[data-testid="syntax-highlighter"]') as HTMLElement
    const styleKey = sh.getAttribute('data-style-key') ?? ''
    expect(styleKey).toContain('oneLight')
    expect(styleKey).not.toContain('oneDark')
  })

  it('resolvedTheme=dark 时,SyntaxHighlighter 收到的 style 是 oneDark 对象', async () => {
    // 覆盖为 dark(mockReturnValue 覆盖整个 render 期间所有 useTheme 调用)
    mockUseTheme.mockReturnValue({ resolvedTheme: 'dark' } as ReturnType<typeof mockUseTheme>)

    const content = '```js\nconst x = 1\n```'
    const { container } = render(<MarkdownStream content={content} />)

    await waitFor(() => {
      expect(container.querySelector('[data-testid="syntax-highlighter"]')).toBeTruthy()
    })

    const sh = container.querySelector('[data-testid="syntax-highlighter"]') as HTMLElement
    const styleKey = sh.getAttribute('data-style-key') ?? ''
    expect(styleKey).toContain('oneDark')
    expect(styleKey).not.toContain('oneLight')
  })

  it('主题从 light 切到 dark 时,样式对象引用切换(触发 SyntaxHighlighter 重渲染)', async () => {
    // 第一次:light
    mockUseTheme.mockReturnValue({ resolvedTheme: 'light' } as ReturnType<typeof mockUseTheme>)
    const content = '```js\nconst x = 1\n```'
    const { container, rerender } = render(<MarkdownStream content={content} collapseLines={5} />)

    await waitFor(() => {
      expect(container.querySelector('[data-testid="syntax-highlighter"]')).toBeTruthy()
    })

    const sh1 = container.querySelector('[data-testid="syntax-highlighter"]') as HTMLElement
    expect(sh1.getAttribute('data-style-key')).toContain('oneLight')

    // 第二次:dark。真实运行时由代码块内部 useTheme 订阅驱动；测试里的 useTheme 是静态桩，
    // 用 prop 变化触发父级重渲染，验证样式对象确实从 light 引用切到 dark 引用。
    mockUseTheme.mockReturnValue({ resolvedTheme: 'dark' } as ReturnType<typeof mockUseTheme>)
    rerender(<MarkdownStream content={content} collapseLines={6} />)

    await waitFor(() => {
      const sh2 = container.querySelector('[data-testid="syntax-highlighter"]') as HTMLElement
      expect(sh2.getAttribute('data-style-key')).toContain('oneDark')
    })
  })

  it('代码容器底色统一使用 --color-muted-soft(不再按明暗写死 zinc 色阶)', async () => {
    const content = '```js\nconst x = 1\n```'
    const { container } = render(<MarkdownStream content={content} />)

    await waitFor(() => {
      expect(container.querySelector('pre')).toBeTruthy()
    })

    const pre = container.querySelector('pre') as HTMLElement
    // 底色统一画在外层 frame(单一底面),header/正文透明 ⇒ 分段之间不可能出现色差
    expect(pre.className).toContain('bg-transparent')
    expect(pre.closest('.bg-muted-soft')).not.toBeNull()
    expect(pre.className).not.toContain('bg-zinc-100')
    expect(pre.className).not.toContain('dark:bg-zinc-950')
  })

  // 2026-10-28 观感档⑥:「完成瞬间 active→stable 重排」回归锁。
  // 旧实现 isStreaming=false 强制不切分 ⇒ 渲染子节点从 [StableBlock, Active] 塌成
  // [ReactMarkdown(全文)],React 卸载旧子树、重建整棵 ⇒ 视觉「跳一下」。
  // 修复后切分始终启用 ⇒ 翻转前后子节点结构恒定、StableBlock DOM 复用、零重排。
  it('isStreaming 翻转 true→false 时,渲染子节点结构恒定且 StableBlock DOM 复用(零重排)', () => {
    // 构造 >1500 字符且含多段(满足 splitMarkdownStable 安全切点)的内容
    const para = '这是一段用于流式渲染压测的普通正文，包含中文与 english 混合内容。'
    // 纯文本长内容(无代码块,避免完成态长代码块默认折叠干扰文本断言);
    // 段落间空行满足 split 的「空行后非列表/非缩进」安全切点规则
    const content = Array.from({ length: 40 }, (_, i) => `${para}（第 ${i + 1} 段）`).join('\n\n')

    const { container, rerender } = render(<MarkdownStream content={content} isStreaming />)

    const root = container.querySelector('[data-testid="markdown-stream"]') as HTMLElement
    // 流式态:stable 非空 ⇒ 结构为 [StableBlock 根, Active 根] 两段
    const streamingChildren = root.children.length
    expect(streamingChildren).toBeGreaterThanOrEqual(1)

    // 记录 StableBlock 输出子树的首个根节点引用(react-markdown 默认 div)
    const firstChildBefore = root.firstElementChild as HTMLElement
    expect(firstChildBefore).toBeTruthy()

    // 翻转:流式结束
    rerender(<MarkdownStream content={content} isStreaming={false} />)

    const rootAfter = container.querySelector('[data-testid="markdown-stream"]') as HTMLElement
    const firstChildAfter = rootAfter.firstElementChild as HTMLElement

    // 子节点数量恒定(未塌缩成单 ReactMarkdown)
    expect(rootAfter.children.length).toBe(streamingChildren)
    // StableBlock 根 DOM 节点被复用(非卸载重建)⇒ 零重排
    expect(firstChildAfter).toBe(firstChildBefore)
    // 内容完整无损(纯文本完成态不折叠,全文在 DOM)
    expect(rootAfter.textContent ?? '').toContain('（第 40 段）')
  })
})

// ─────────────── D76 残余②(2026-09-25):正文产物链接反向聚焦闭环 ───────────────
//
// 真链路:MarkdownStream 渲染产物链接(office 下载卡分支)→ onClick 派发既有
// ihui:focus-artifact → useFocusArtifactScroll(与 MessageList 同一 hook)在容器内
// 按 `[data-artifact-path]` 定位 + 600ms 描边。反向对照:本票之前 MarkdownLink
// 无任何通道接线,点击不产生 focus 事件、不 preventDefault、卡片零反应 →
// "点第 1/第 2 个链接聚焦目标不同"这条用例在旧实现上必红。

function FocusLoopHarness({ content, cards }: { content: string; cards: readonly string[] }) {
  const ref = React.useRef<HTMLDivElement>(null)
  useFocusArtifactScroll(ref)
  return (
    <div ref={ref}>
      <MarkdownStream content={content} isStreaming />
      {cards.map((c) => (
        <div key={c} data-artifact-path={c} data-testid={`card:${c}`} />
      ))}
    </div>
  )
}

describe('MarkdownStream — D76 残余② 正文产物链接 → 反向聚焦产物卡', () => {
  const hrefA = '/files/tmp/artifacts/one.docx'
  const hrefB = '/files/tmp/artifacts/two.csv'

  // 本 describe 的判据是**全局** `[data-artifact-path]` 查询(hasArtifactCard 与容器监听
  // 都走 document),旧用例从不 cleanup → 前一条用例的卡片会泄漏进后一条的命中集。
  // 只在本 describe 内收尾,不动旧 31 例的既有行为。
  afterEach(cleanup)

  it('同轮 2 产物:分别点第 1 / 第 2 个链接 → 聚焦目标不同(各自卡,不落回首个)', async () => {
    const { container } = render(
      <FocusLoopHarness
        content={`先产 [报告甲](${hrefA}),再产 [表格乙](${hrefB})`}
        cards={[hrefA, hrefB]}
      />,
    )
    await waitFor(() => {
      expect(container.querySelectorAll('a').length).toBe(2)
    })
    const links = Array.from(container.querySelectorAll('a')) as HTMLAnchorElement[]
    const cardA = container.querySelector(`[data-testid="card:${hrefA}"]`) as HTMLElement
    const cardB = container.querySelector(`[data-testid="card:${hrefB}"]`) as HTMLElement
    // 本文件是 jsdom 环境(config 默认 happy-dom 有该方法,jsdom 没有)→ 赋桩而非 spyOn
    const spyA = vi.fn()
    const spyB = vi.fn()
    cardA.scrollIntoView = spyA
    cardB.scrollIntoView = spyB

    fireEvent.click(links[0] as HTMLAnchorElement)
    expect(spyA).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' })
    expect(spyB).not.toHaveBeenCalled()
    expect(cardA.style.outline).toContain('solid')

    fireEvent.click(links[1] as HTMLAnchorElement)
    expect(spyB).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' })
    expect(cardB.style.outline).toContain('solid')
    // 接管成立:点击被 preventDefault(不触发下载/新标签导航)
    expect(fireEvent.click(links[0] as HTMLAnchorElement)).toBe(false)
  })

  it('无对应产物卡 → 不接管:点击未被 prevent、无 focus 事件(原下载语义保留)', async () => {
    const { container } = render(<FocusLoopHarness content={`[报告甲](${hrefA})`} cards={[]} />)
    await waitFor(() => {
      expect(container.querySelectorAll('a').length).toBe(1)
    })
    const onFocus = vi.fn()
    window.addEventListener(FOCUS_ARTIFACT_EVENT, onFocus)
    const notCanceled = fireEvent.click(container.querySelectorAll('a')[0] as HTMLAnchorElement)
    window.removeEventListener(FOCUS_ARTIFACT_EVENT, onFocus)
    expect(notCanceled).toBe(true)
    expect(onFocus).not.toHaveBeenCalled()
  })

  it('普通链接分支(.html 产物):命中卡 → 接管且不再开 WorkPanel;无卡 → 仍走 WorkPanel', async () => {
    const hrefH = 'https://files.example.com/tmp/report.html'
    const openPanel = vi
      .spyOn(useWorkPanelStore.getState(), 'openPanel')
      .mockImplementation(() => {})
    const { container } = render(
      <FocusLoopHarness content={`[网页报告](${hrefH})`} cards={[hrefH]} />,
    )
    await waitFor(() => {
      expect(container.querySelectorAll('a').length).toBe(1)
    })
    const card = container.querySelector(`[data-testid="card:${hrefH}"]`) as HTMLElement
    const spy = vi.fn()
    card.scrollIntoView = spy
    fireEvent.click(container.querySelectorAll('a')[0] as HTMLAnchorElement)
    expect(spy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' })
    expect(openPanel).not.toHaveBeenCalled()
    cleanup()

    // 反向半段:同一条 .html 链接,页面无对应卡 → 不接管,WorkPanel 原行为保留
    const { container: c2 } = render(
      <FocusLoopHarness content={`[网页报告](${hrefH})`} cards={[]} />,
    )
    await waitFor(() => {
      expect(c2.querySelectorAll('a').length).toBe(1)
    })
    fireEvent.click(c2.querySelectorAll('a')[0] as HTMLAnchorElement)
    expect(openPanel).toHaveBeenCalledWith(expect.objectContaining({ url: hrefH }))
    openPanel.mockRestore()
  })
})

// ─────────────── G-826(2026-09-29):GFM singleTilde 必须显式关掉 ───────────────
//
// remark-gfm 默认 singleTilde:true ⇒ 一对**单**波浪号 `~text~` 也被判成删除线。中文正文里
// `~` 常当"约/大概"(`~3 天`、`10~20 个`),两个单波浪号会被配成一对 ⇒ 用户看到的正文被随机
// 划掉。`~~b~~` 那组是反向对照:缺了它就无法区分"关掉了 singleTilde"和"删除线整条坏了"。
// 两条渲染路径各自有用例 —— `:1028` 单容器全量路径、`:749`(stable 腿)+ `:1019`(active 腿);
// 只测一条等于另一条没人看守。

describe('MarkdownStream — G-826 GFM singleTilde 关闭(单波浪号不划掉)', () => {
  afterEach(cleanup)

  const delTexts = (container: HTMLElement): string[] =>
    Array.from(container.querySelectorAll('del')).map((d) => d.textContent ?? '')

  // 流式切分阈值 1500(markdown-stable-split.ts):短内容不切,永远只走全量路径
  const PAD = '填'.repeat(1600)
  const STREAMING = `稳定段 ~甲~ 结束 ~~删~~ 保留\n\n${PAD}\n\n活跃段 ~乙~ 结束`

  it('全量路径:~a~ 不得渲染 <del>/<s>,原文按字面保留', () => {
    const { container } = render(<MarkdownStream content={'这段 ~a~ 不该被划掉'} />)

    expect(container.querySelector('del')).toBeNull()
    expect(container.querySelector('s')).toBeNull()
    expect(container.textContent).toContain('这段 ~a~ 不该被划掉')
  })

  it('全量路径反向对照:~~b~~ 仍照旧判成删除线', () => {
    const { container } = render(<MarkdownStream content={'废弃 ~~b~~ 方案'} />)

    expect(delTexts(container)).toEqual(['b'])
  })

  it('全量路径 CJK 常见用法:~3 天 与 10~20 个 不被划掉且逐字保留', () => {
    const { container } = render(<MarkdownStream content={'工期约 ~3 天。\n数量 10~20 个。'} />)

    expect(container.querySelector('del')).toBeNull()
    expect(container.querySelector('s')).toBeNull()
    expect(container.textContent).toContain('工期约 ~3 天。')
    expect(container.textContent).toContain('数量 10~20 个。')
  })

  it('流式 stable 腿(:749):~甲~ 不划掉,同段 ~~删~~ 照旧划掉', () => {
    // 先自证这条 content 真产生了非空 stable —— 否则用例其实在测全量路径,腿层没人看守
    const { stable, active } = splitMarkdownStable(STREAMING)
    expect(stable).toContain('~甲~')
    expect(active).toContain('~乙~')

    const { container } = render(<MarkdownStream content={STREAMING} isStreaming />)

    expect(delTexts(container)).toEqual(['删'])
    expect(container.textContent).toContain('稳定段 ~甲~ 结束')
  })

  it('流式 active 腿(:1019):~乙~ 不划掉', () => {
    const { active } = splitMarkdownStable(STREAMING)
    expect(active).toContain('~乙~')

    const { container } = render(<MarkdownStream content={STREAMING} isStreaming />)

    expect(delTexts(container)).not.toContain('乙')
    expect(container.textContent).toContain('活跃段 ~乙~ 结束')
  })
})

// ─────────────── G-842(2026-09-29):代码块 header 语言名/文件名显示 ───────────────
//
// 此前 CodeBlock 三条渲染路径(高亮/纯文本/降级)只有 <pre> + 绝对定位按钮,无任何
// header,语言信息只能靠猜。G-842 补「文件图标 + 语言名映射示例文件名」header 条:
// 映射命中走映射表,未收录语言兜底 code.<lang>,纯文本/无语言兜底 code.txt。

describe('MarkdownStream — G-842 代码块 header 显示语言名/文件名', () => {
  it('header 出现语言名(映射命中 main.py + 文件图标;未收录兜底;纯文本兜底)', async () => {
    // 映射命中:python → main.py,header 含文件图标(lucide 渲染为 svg)
    const { container } = render(<MarkdownStream content={'```python\nprint(1)\n```'} />)
    await waitFor(() => {
      expect(container.querySelector('[data-testid="syntax-highlighter"]')).toBeTruthy()
    })
    const header = container.querySelector('[data-testid="code-block-header"]')
    expect(header).toBeTruthy()
    expect(header?.textContent).toContain('main.py')
    expect(header?.querySelector('svg')).toBeTruthy()

    // 未收录语言 → 兜底 code.<lang>
    const { container: c2 } = render(<MarkdownStream content={'```rkt\n(define x 1)\n```'} />)
    await waitFor(() => {
      expect(c2.querySelector('[data-testid="syntax-highlighter"]')).toBeTruthy()
    })
    expect(c2.querySelector('[data-testid="code-block-header"]')?.textContent).toContain('code.rkt')

    // 纯文本路径(不走 SyntaxHighlighter)也显示 header,无语言 → 兜底 code.txt
    const { container: c3 } = render(<MarkdownStream content={'```text\nplain code\n```'} />)
    expect(c3.querySelector('[data-testid="code-block-header"]')?.textContent).toContain('code.txt')
    expect(c3.querySelector('[data-testid="syntax-highlighter"]')).toBeNull()
  })
})
// ─────────────── G-824(2026-10-03):内联表格工具栏(DOM 回读→复制 GFM) ───────────────
//
// 票面验收点名本文件。本组只钉"接进了 table() 且回读的是渲染后的真实 DOM":
// 逐字比对剪贴板内容与 markdown 源表 —— 分隔行在、且与用户看到的表一致。
// 纯函数层(readRowsFromTable/buildMarkdownTableText)的分支覆盖在
// markdown-table-toolbar.test.tsx,两组不重复计账。

describe('MarkdownStream — G-824 内联表格工具栏', () => {
  const writeText = vi.fn()

  beforeEach(() => {
    writeText.mockReset()
    writeText.mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })
  })

  it('markdown 表格挂上工具栏', () => {
    const { container } = render(<MarkdownStream content={'| a | b |\n| --- | --- |\n| 1 | 2 |'} />)
    expect(container.querySelector('[data-testid="markdown-table-toolbar"]')).toBeTruthy()
    expect(container.querySelector('table')).toBeTruthy()
    // 横向滚动容器仍在(爆炸半径不许挪走既有布局)
    expect(container.querySelector('table')?.parentElement?.className).toContain('overflow-x-auto')
  })

  it('点复制 ⇒ 得到含分隔行的 GFM 表,且与源表逐字一致', async () => {
    const source = '| 姓名 | 角色 |\n| --- | --- |\n| 张三 | 前端 |'
    const { container } = render(<MarkdownStream content={source} />)

    fireEvent.click(container.querySelector('[data-testid="markdown-table-copy"]') as HTMLElement)

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
    const copied = writeText.mock.calls[0]![0] as string
    expect(copied).toBe(source)
    // 显式钉住分隔行(票面验收原话)
    expect(copied.split('\n')[1]).toBe('| --- | --- |')
  })

  it('反例:表格被中途改过 ⇒ 复制的是改后的 DOM,不是 markdown 源码', async () => {
    const { container } = render(<MarkdownStream content={'| a |\n| --- |\n| 1 |'} />)
    const cell = container.querySelector('tbody td') as HTMLTableCellElement
    cell.textContent = '999'

    fireEvent.click(container.querySelector('[data-testid="markdown-table-copy"]') as HTMLElement)

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
    const copied = writeText.mock.calls[0]![0] as string
    expect(copied).toBe('| a |\n| --- |\n| 999 |')
    expect(copied).not.toContain('| 1 |')
  })

  it('反例:无表格的 markdown 不出现工具栏(不凭空长一个)', () => {
    const { container } = render(<MarkdownStream content={'普通段落，无表格。'} />)
    expect(container.querySelector('[data-testid="markdown-table-toolbar"]')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
