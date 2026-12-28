// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 共享输入框 TextField 的判据锁(packages/app 层唯一实现)。
//
// 这个文件存在的理由不是"组件能渲染",而是钉住三件在别处会静默坏掉的事:
//   1. **聚焦必须取墨档**(亮 #000000 / 暗 #FFFFFF)—— 用户报"所有输入框的激活态描边没了",
//      根因就是这一族在 60+ 个输入框里从来没写过;写成 brandAccent(蓝)或 surface.light
//      (深色档案下 #262626,压在同色页面上等于没有)都会让"有聚焦态"这件事账面成立而屏幕上看不见。
//   2. **常态必须已经占好 1px 边框位**,聚焦只换颜色 —— 聚焦才加粗会让整屏内容跳动
//      (web 端 `border border-line-container` 宽度不变,聚焦只加 2px outline 墨环,同样是零布局跳动)。
//   3. **调用方自带描边时不得被本组件覆盖** —— 否则登录页等已定稿的输入框会被顺手改脸。
//
// 断言取的是 fake TextInput 落进 DOM 的 `data-style`(flatten 后的样式对象),而不是截图:
// 颜色值必须逐字比,jsdom 会把 '#000000' 归一成 'rgb(0, 0, 0)',拿它当判据就得先归一化两边,
// 而那层归一化本身会成为新的失明点。

import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { render, fireEvent } from '@testing-library/react'

import { rnDarkTokens, rnLightTokens } from '@ihui/design-tokens'

import { InputShellProvider, TextField } from '../src/components/TextField'
import { AgentChatScreen } from '../src/features/agent-chat/AgentChatScreen'

// 图标走通用替身（任意图标名都放行），不再维护白名单：
// 实现里每新增一个图标都不该让整屏在 render 阶段抛「No "Xxx" export is defined on the mock」。
vi.mock('lucide-react-native', async () => {
  const { lucideMock } = await import('./helpers/lucide-mock')
  return lucideMock()
})

vi.mock('react-native', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  const flatten = (style: unknown): Record<string, unknown> => {
    if (style === null || style === undefined) return {}
    if (Array.isArray(style))
      return style.reduce<Record<string, unknown>>((acc, s) => Object.assign(acc, flatten(s)), {})
    if (typeof style === 'object') return style as Record<string, unknown>
    return {}
  }
  const TextInput = (props: Record<string, unknown>) => {
    const flat = flatten(props.style)
    return createElement('input', {
      'data-testid': 'rn-textinput',
      'data-style': JSON.stringify(flat),
      onFocus: props.onFocus as (() => void) | undefined,
      onBlur: props.onBlur as (() => void) | undefined,
    })
  }
  const Image = (p: Record<string, unknown>) => createElement('img', p)
  // RN 的 style 可能是数组;直接交给 react-dom 会撞 style 逐键 set 的 proxy trap。
  // 统一摘掉 style、序列化进 data-style,只保结构与可断言面。
  const domProps = (p: Record<string, unknown>) => {
    const { style, ...rest } = p
    return { ...rest, 'data-style': JSON.stringify(flatten(style)) }
  }
  const View = (p: Record<string, unknown>) => createElement('div', domProps(p))
  const Text = (p: Record<string, unknown>) => createElement('span', domProps(p))
  // 迁屏回归用桩:按下/列表/加载指示,只保结构不保视觉
  const Pressable = (p: Record<string, unknown>) =>
    createElement('div', { onClick: p.onPress as never }, p.children as never)
  const TouchableOpacity = Pressable
  const ActivityIndicator = (p: Record<string, unknown>) => createElement('div', p)
  const FlatList = (p: Record<string, unknown>) =>
    createElement(
      'div',
      { 'data-testid': 'rn-flatlist' },
      (p.ListEmptyComponent ?? null) as never,
      ...(Array.isArray(p.data)
        ? (p.data as unknown[]).map((item, i) =>
            (p.renderItem as (a: { item: unknown; index: number }) => React.ReactNode)({
              item,
              index: i,
            }),
          )
        : []),
    )
  const StyleSheet = { flatten, create: (s: unknown) => s }
  return {
    ...actual,
    useColorScheme: () => 'light',
    ScrollView: (p: { children?: unknown }) => createElement('div', null, p.children as never),
    TextInput,
    Image,
    View,
    Text,
    Pressable,
    TouchableOpacity,
    ActivityIndicator,
    FlatList,
    StyleSheet,
    Platform: { OS: 'web' },
    PixelRatio: { getFontScale: () => 1 },
  }
})

const styleOf = (el: HTMLElement) =>
  JSON.parse(el.getAttribute('data-style') || '{}') as Record<string, string>

const renderField = (props: Record<string, unknown> = {}) => {
  const r = render(
    createElement(TextField, { colorScheme: 'light', placeholder: 'p', ...props } as never),
  )
  // 取容器内节点而不是全局 testId:该包的 vitest 配置未开 globals,RTL 的自动 cleanup
  // 不会在每个用例后拆 DOM,同名 testId 会在第二个用例上撞成"multiple elements"。
  const input = r.container.querySelector('[data-testid="rn-textinput"]') as HTMLElement
  expect(input).toBeTruthy()
  return { input }
}

describe('TextField 聚焦描边', () => {
  it('常态取 1px 描边占位、色走 line.container 令牌 —— 聚焦不得改宽度,只换颜色', () => {
    const { input } = renderField()
    const rest = styleOf(input)
    expect(rest.borderWidth).toBe(1)
    // 2026-12-15 起「静息色 = line.container」从注释里的意图变成实现:
    // RESTING_BORDER 是模块级常量拿不到主题色,改由渲染期补 tk.line.container。
    expect(rest.borderColor).toBe(rnLightTokens.line.container)

    fireEvent.focus(input)
    const focus = styleOf(input)
    expect(focus.borderWidth).toBe(1)
    expect(focus.borderColor).toBe(rnLightTokens.line.focus)
  })

  it('浅色聚焦 = 纯黑 #000000(墨档),不是 brandAccent 蓝、也不是 surface 灰', () => {
    const { input } = renderField()
    fireEvent.focus(input)
    expect(styleOf(input).borderColor).toBe('#000000')
  })

  it('深色聚焦 = 纯白 #FFFFFF —— 旧写法取 surface.light 在深色页上是 #262626,等于看不见', () => {
    const { input } = renderField({ colorScheme: 'dark' })
    fireEvent.focus(input)
    expect(styleOf(input).borderColor).toBe('#FFFFFF')
  })

  it('深色常态 = line.container 白档 —— 深色页上黑描边等于看不见', () => {
    const { input } = renderField({ colorScheme: 'dark' })
    expect(styleOf(input).borderColor).toBe(rnDarkTokens.line.container)
  })

  it('失焦回到常态(聚焦态不得粘住)', () => {
    const { input } = renderField()
    fireEvent.focus(input)
    fireEvent.blur(input)
    expect(styleOf(input).borderColor).toBe(rnLightTokens.line.container)
  })

  it('invalid 错误态静息与聚焦都走 line.danger,语义优先于聚焦墨档', () => {
    const { input } = renderField({ invalid: true })
    expect(styleOf(input).borderColor).toBe(rnLightTokens.line.danger)
    fireEvent.focus(input)
    expect(styleOf(input).borderColor).toBe(rnLightTokens.line.danger)
    fireEvent.blur(input)
    expect(styleOf(input).borderColor).toBe(rnLightTokens.line.danger)
  })

  it('invalid 深色错误态走深色 line.danger', () => {
    const { input } = renderField({ colorScheme: 'dark', invalid: true })
    expect(styleOf(input).borderColor).toBe(rnDarkTokens.line.danger)
  })

  it('调用方自带描边时逐字生效(本组件不得覆盖已定稿外观)', () => {
    const { input } = renderField({ style: { borderWidth: 2, borderColor: '#123456', height: 40 } })
    expect(styleOf(input)).toMatchObject({ borderWidth: 2, borderColor: '#123456', height: 40 })
  })

  it('focusedStyle 只准覆盖颜色(不得带几何键 —— 聚焦加粗会顶起文字),逐字生效且不动 1px 占位', () => {
    const { input } = renderField({ focusedStyle: { borderColor: '#FF0000' } })
    fireEvent.focus(input)
    expect(styleOf(input).borderColor).toBe('#FF0000')
    // 宽度必须仍是常态占位的 1:聚焦档改宽度 = 布局跳动(守门 212 F2 同口径)
    expect(styleOf(input).borderWidth).toBe(1)
  })

  it('onFocus/onBlur 透传给调用方(内部记账不得吃掉宿主回调)', () => {
    let inCalls = 0
    let outCalls = 0
    const { input } = renderField({ onFocus: () => inCalls++, onBlur: () => outCalls++ })
    fireEvent.focus(input)
    fireEvent.blur(input)
    expect(inCalls).toBe(1)
    expect(outCalls).toBe(1)
  })

  it('处于 InputShellProvider 内时自动清零边框，聚焦也不画内圈，避免外层壳双圈', () => {
    const r = render(
      createElement(
        InputShellProvider,
        null,
        createElement(TextField, { colorScheme: 'light', placeholder: 'p' } as never),
      ),
    )
    const input = r.container.querySelector('[data-testid="rn-textinput"]') as HTMLElement
    expect(input).toBeTruthy()
    expect(styleOf(input).borderWidth).toBe(0)
    fireEvent.focus(input)
    expect(styleOf(input).borderWidth).toBe(0)
    expect(styleOf(input).borderColor).toBe('transparent')
  })
})

describe('TextField 与 web/小程序同源', () => {
  // 契约是「1px 描边 + line-container 线型 + 2px outline 墨环」三件都在,不是两者字符**相邻**:
  // 宽度档已按文档口径经 BORDER_WIDTH_CLASS 映射自 @ihui/shared/ui/input-spec
  // (packages/ui-react/src/components/input.tsx:30 定义 `{ 1: 'border' }`、:41 铺设),
  // 色档字面量按同一文件的注释(:21-24「类名字面量必须留在本文件」)留在 :44 单列一行。
  // 旧断言把「同一条 class 字符串里的排版相邻」当成了契约,
  // 实现缩到档位映射后即假红 —— 两件都丢才是真红,于是拆成两把尺子并按原文摘除取证。
  const WIDTH_TIER = /BORDER_WIDTH_CLASS\s*(?::[^=\n]+)?=\s*\{[^{}]*\bborder\b[^{}]*\}/
  const COLOR_TIER = /['"]border-line-container(?=[\s'"])/

  it('web 端聚焦仍是 2.0 墨色 outline 套件,不再回潮 border 换色', () => {
    const here = dirname(fileURLToPath(import.meta.url))
    const css = readFileSync(join(here, '../../ui-react/src/components/input.tsx'), 'utf8')
    expect(css).toMatch(/focus-visible:outline\b/)
    expect(css).toMatch(/outline-2\b/)
    expect(css).toMatch(/outline-offset-0\b/)
    expect(css).toMatch(/outline-line-focus\b/)
    expect(css).not.toMatch(/focus-visible:border-line-focus/)
    // ① 描边宽度档仍是 1px ⇒ `border`
    expect(css).toMatch(WIDTH_TIER)
    // ② 描边色档仍是 `border-line-container`(不落硬编码色值)
    expect(css).toMatch(COLOR_TIER)
    // 反向牙:把真实正文里的对应字面量摘掉,同一把尺子必须当场翻红 ——
    // 否则上面两条只是"文件里出现了 border 字样"的装饰,抓不住原始缺陷(丢宽度档/丢色档)。
    expect(css.replace("'border'", '')).not.toMatch(WIDTH_TIER)
    expect(css.replaceAll('border-line-container', '')).not.toMatch(COLOR_TIER)
  })
})
describe('colorScheme 必填(类型层强制,票面 G-978007 要求)', () => {
  it('TextFieldProps 的 colorScheme 是必填形参:无 ? 、无默认值(守门 91 同判,由调用点 tsc 接管)', () => {
    const here = dirname(fileURLToPath(import.meta.url))
    const src = readFileSync(join(here, '../src/components/TextField.tsx'), 'utf8')
    // 必填形态:类型注解直接落在形参上
    expect(src).toMatch(/colorScheme:\s*AppThemeMode\b/)
    // 不得可选/不得带 light 默认值 —— 那是"静默脱主题开关"的两种旧形态
    expect(src).not.toMatch(/colorScheme\?\s*:/)
    expect(src).not.toMatch(/colorScheme\s*=\s*['"]light['"]/)
  })
})

describe('迁屏回归:屏幕经 TextField 拿到墨档聚焦态(G-978007)', () => {
  const t = (k: string) => k
  const inputOf = (c: { container: HTMLElement }) =>
    c.container.querySelector('[data-testid="rn-textinput"]') as HTMLElement

  it('AgentChatScreen 浅色:输入行走 TextField,聚焦墨档生效', () => {
    const r = render(
      createElement(AgentChatScreen, {
        t,
        title: 'agent',
        messages: [],
        loading: false,
        input: 'hi',
        sending: false,
        onInputChange: () => {},
        onSend: () => {},
        onBack: () => {},
        colorScheme: 'light',
      } as never),
    )
    const input = inputOf(r)
    expect(input).toBeTruthy()
    fireEvent.focus(input)
    expect(styleOf(input).borderColor).toBe('#000000')
  })
})

describe('RN 裸 TextInput 普查锁(G-978007 口径)', () => {
  // 白名单逐条登记原因;新增裸 TextInput 必须补处理或补白名单理由。
  // 2026-10-17 摘掉两条腐烂条目(ImageGenCreateScreen / KnowledgeRagScreen):两屏早在枚 40d3912554
  // 就迁进共享 TextField 了,条目却还挂着 —— 正是下面那条「条目必须仍命中判据」的锁把它们量出来的。
  // 2026-10-18 摘掉最后一条(HomeScreen):模型搜索井(图标 + 输入 + 清除,带边框的容器件)接上容器级唯一实现
  // `useWrapFocus`(同 SearchInput / MessageInput 那两口的形态 —— 它是 §4「描边不得取墨档」唯一例外位的
  // 取值出口)。白名单因此为空:任何新出现的裸 TextInput 都必须当场补聚焦处理,不再有免检位。
  const ALLOWED: Record<string, string> = {}
  const SCAN_ROOTS = ['packages/app/src', 'apps/mobile-rn/src']

  const repoRoot = () => join(dirname(fileURLToPath(import.meta.url)), '../../..')
  const git = (args: string[], input?: Buffer): Buffer =>
    execFileSync(process.env.GIT_BIN || 'git', ['-c', 'safe.directory=*', ...args], {
      cwd: repoRoot(),
      stdio: input === undefined ? ['ignore', 'pipe', 'pipe'] : ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
      timeout: 120_000,
      maxBuffer: 128 * 1024 * 1024,
      input,
    })

  // 普查面 = 提交树(HEAD),不是磁盘。此前按磁盘 readdirSync 判,于是"这台机上此刻有什么"决定了结论:
  // 别人在飞的未跟踪文件会被算进本仓债务,只能往白名单里补一条指向"只存在于某一台机"的路径;
  // 而 CI 的干净检出里没有那个文件 ⇒ 白名单自证那条(existsSync)当场判红。一台机绿、另一台机红,
  // 而红的既不是仓库内容也不是改动者的错。口径同守门 77/83/98:全量判 HEAD blob。
  /**
   * 一次 `git cat-file --batch` 取完全部候选正文(2026-11-22 提速):
   * 此前对每个候选派一次 `git show`,Windows 上每次 spawn ≈ 300ms,几十个候选累计 30–100s;
   * 冷跑并发(全仓 27 包同时跑)时这条用例实测撞穿 90s 上限判红(真实耗时 104245ms)。
   * 批量版把 N 次进程变 1 次,判据与取值面一字未改(仍是 HEAD blob)。
   * 缺对象时 --batch 回一行 `<rev> missing`,认不出来即计入 unreadable(未判定,不当通过)。
   */
  function readHeadBlobs(rels: string[]): { texts: Map<string, string>; unreadable: string[] } {
    const out = git(
      ['cat-file', '--batch'],
      Buffer.from(rels.map((rel) => `HEAD:${rel}\n`).join(''), 'utf8'),
    )
    const texts = new Map<string, string>()
    const unreadable: string[] = []
    let at = 0
    for (const rel of rels) {
      const lineEnd = out.indexOf(0x0a, at)
      if (lineEnd < 0) {
        unreadable.push(rel)
        break
      }
      const header = out.subarray(at, lineEnd).toString('utf8')
      at = lineEnd + 1
      const hit = /^[0-9a-f]{40} blob (\d+)$/.exec(header)
      if (!hit) {
        unreadable.push(rel)
        continue
      }
      const size = Number(hit[1])
      texts.set(rel, out.subarray(at, at + size).toString('utf8'))
      at += size + 1
    }
    return { texts, unreadable }
  }

  function census() {
    const paths = git(['ls-tree', '-r', '--name-only', 'HEAD', '--', ...SCAN_ROOTS])
      .toString('utf8')
      .split('\n')
      .filter((line) => line.endsWith('.tsx'))
    // 预筛:三条判据都要求文件里出现字面量 TextInput,所以 git grep 的命中集是判据的**严格超集**,
    // 拿它筛面不会漏 offender(同守门 102 对"预筛必须是判据字面量超集"的对账)。不这么筛的话,
    // 490 个文件要派 490 次 git show,这条用例会变成整轮测试里的最慢项。
    const candidates = new Set(
      git(['grep', '-l', '--fixed-string', 'TextInput', 'HEAD', '--', ...SCAN_ROOTS])
        .toString('utf8')
        .split('\n')
        .map((line) => line.replace(/^HEAD:/, ''))
        .filter((line) => line.endsWith('.tsx')),
    )
    const unreadable: string[] = []
    const wouldFlag: string[] = []
    const offenders: string[] = []
    const { texts, unreadable: missing } = readHeadBlobs([...candidates])
    unreadable.push(...missing)
    for (const rel of paths) {
      if (!candidates.has(rel)) continue
      const text = texts.get(rel)
      if (text === undefined) {
        unreadable.push(rel)
        continue
      }
      // 只盯 value 导入(import type 的 TextInput 是纯类型位,不渲染)
      if (!new RegExp("import \\{[^}]*\\bTextInput\\b[^}]*\\} from 'react-native'").test(text))
        continue
      if (!/<TextInput\b/.test(text)) continue
      if (/onFocus|focused/i.test(text)) continue
      wouldFlag.push(rel)
      if (Object.hasOwn(ALLOWED, rel)) continue
      offenders.push(rel)
    }
    return { paths, candidates, offenders, wouldFlag, unreadable }
  }

  // 普查要派几百次 git show,机器上并行跑着构建/代理时 5s 默认档会**超时假红**(2026-10-17 实测:
  // 同一份用例空闲时 1.4s、四个代理同跑时 6.6s 被砍)。判据不变,只把这一族的预算放宽到 90s。
  const CENSUS_TIMEOUT = 90_000

  // 三个用例读的是**同一份普查结果**:此前每条各扫一遍,冷跑下耗时翻三倍(实测整个文件 244s)。
  // 这里 beforeAll 扫一次,三个用例共享;单次扫描已用 cat-file --batch 降到秒级,90s 档不再被打穿。
  let censusMemo: ReturnType<typeof census> | null = null
  const censusOnce = () => (censusMemo ??= census())
  beforeAll(() => {
    censusOnce()
  }, CENSUS_TIMEOUT)

  it(
    '凡 value 导入 TextInput 且有 JSX 站点的文件,必须带 onFocus/focused 处理',
    () => {
      const { paths, candidates, offenders, unreadable } = censusOnce()
      // 枚举到 0 个 .tsx 就是尺子根本没跑到,不得被读成"都没违规"
      expect(paths.length, 'HEAD 面上没枚举到任何 .tsx ⇒ 普查未生效').toBeGreaterThan(0)
      // 预筛集为空同样等于"没跑到":那会让 offender 恒空,把尺子失效伪装成通过
      expect(
        candidates.size,
        'git grep 预筛一个候选都没命中 ⇒ 预筛失效,不得当作合规',
      ).toBeGreaterThan(0)
      expect(unreadable, '有文件正文取不到 ⇒ 那一格是未判定,不许记为通过').toEqual([])
      expect(offenders).toEqual([])
    },
    CENSUS_TIMEOUT,
  )

  it(
    '白名单条目必须落在普查面上(防陈旧条目空转)',
    () => {
      const face = new Set(censusOnce().paths)
      const stranded = Object.keys(ALLOWED).filter((rel) => !face.has(rel))
      expect(stranded, '这些条目指向的路径不在 HEAD 普查面里 ⇒ 空转').toEqual([])
    },
    CENSUS_TIMEOUT,
  )

  // 光判"路径还在不在普查面"拦不住豁免腐烂:文件被修好了而条目还挂着,清单就成了永久免检票。
  // 口径同 AGENTS §0.7(已登记的豁免若被审面不再命中 ⇒ 清单腐烂判红):条目必须**仍**是被判对象。
  it(
    '白名单条目必须仍命中普查判据(豁免验过才免、且会到期)',
    () => {
      const { wouldFlag } = censusOnce()
      const rotten = Object.keys(ALLOWED).filter((rel) => !wouldFlag.includes(rel))
      expect(rotten, '这些文件已不再命中"裸 TextInput 无聚焦处理",条目该摘').toEqual([])
    },
    CENSUS_TIMEOUT,
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
