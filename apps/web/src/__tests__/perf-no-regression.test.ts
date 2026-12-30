// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 性能修复的"不得回潮"守门测试(2026-12-14 立)。
 *
 * 起因(实证):当天并发腿一次 `Merge origin/main (worktree-preserving sync)` 用陈旧树
 * 覆盖工作树,把已入库的三处性能改动静默回滚 —— 提交还在 DAG 里,内容却已经不在树上,
 * 单测全绿、部署照跑,只是首屏又慢回去了。这类"内容回潮"没有任何现有门能发现。
 *
 * 口径:只钉"省钱且可机器判定"的形态(读源码断言),不钉实现细节。
 * 若某条修复将来被有意撤销,删对应断言并在提交说明写清理由。
 */

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const root = path.resolve(__dirname, '../..')
const read = (rel: string) => readFileSync(path.join(root, rel), 'utf8')

describe('首屏性能修复不得回潮', () => {
  it('挂起提问校验不再引入 zod(228KB,曾全站唯一静态引用点)', () => {
    const src = read('src/lib/pending-question.ts')
    expect(src).not.toMatch(/from ['"]zod['"]/)
    expect(src).not.toMatch(/safeParse/)
    expect(src).toMatch(/export function parsePendingQuestion/)
  })

  it('/chat 已登录不等 /auth/refresh 才渲染', () => {
    const src = read('app/(main)/chat/page.tsx')
    // 旧写法:if (!mounted || !ready) —— 已登录用户也被挡在空白 div 后
    expect(src).not.toMatch(/!\s*mounted\s*\|\|\s*!ready\s*\)\s*\{/)
    expect(src).toMatch(/!\s*ready\s*&&\s*!isAuthenticated/)
  })

  it('切页补词走切片接口,不整本下载词库 chunk', () => {
    const src = read('src/providers/i18n-provider.tsx')
    expect(src).toMatch(/\/i18n-messages\?locale=/)
  })

  it('营销跑马灯/页脚二维码不再引用未优化的原图', () => {
    const footerSrc = read('src/components/marketing/footer-data.ts')
      .split('\n')
      .filter((line) => /src\s*:/.test(line))
      .join('\n')
    const contactSrc = read('src/components/marketing/ContactDialog.tsx')
      .split('\n')
      .filter((line) => /src=/.test(line))
      .join('\n')
    const marquee = [
      'ali',
      'dbsfdx',
      'jldx',
      'ybx',
      'yushu',
      'openai',
      'zhipu',
      'brand8',
      'gork',
      'tencent',
    ]
    for (const name of marquee) {
      expect(footerSrc, `${name}.png 应指向 -160.webp 派生图`).not.toContain(`/brands/${name}.png`)
    }
    for (const file of ['wechat-vx.png', 'footer-icon-2.png', 'community-group.jpg']) {
      expect(footerSrc, `页脚仍引用原图 ${file}`).not.toContain(file)
      expect(contactSrc, `联系弹窗仍引用原图 ${file}`).not.toContain(file)
    }
  })

  it('语音引擎状态不再用 requestAnimationFrame 轮询', () => {
    const src = read('src/components/chat/voice-companion.tsx')
      .split('\n')
      .filter((line) => !line.trim().startsWith('//') && !line.trim().startsWith('*'))
      .join('\n')
    expect(src).not.toMatch(/requestAnimationFrame\s*\(/)
  })

  it('AI 空态的档位判断留在 CSS 容器查询里,不再水合后测量再归位', () => {
    const src = read('src/components/chat/message-list/ChatEmptyState.tsx')
    const body = src
      .split('\n')
      .filter((line) => !line.trim().startsWith('//') && !line.trim().startsWith('*'))
      .join('\n')
    // 旧写法:ResizeObserver 量完高度 setBoxHeight 再切 justify → 水合后整块上跳 125px
    expect(body).not.toMatch(/ResizeObserver/)
    expect(body).not.toMatch(/setBoxHeight/)
    expect(body).toMatch(/ihui-empty-inner/)
    const css = read('app/empty-state.css')
    expect(css).toMatch(/container-type:\s*size/)
    expect(css).toMatch(/@container ihui-empty/)
    // 样式必须真的被根布局引入,否则容器查询不生效
    expect(read('app/layout.tsx')).toMatch(/import '\.\/empty-state\.css'/)
  })

  it('定价卡片顺序不随接口数据到达而换位', () => {
    const src = read('app/(main)/pricing/PricingContent.tsx')
    // 旧写法:sort((a, b) => a.levelValue - b.levelValue) —— DB 档位号与兜底不同,卡片互换
    expect(src).not.toMatch(/sort\(\(a,\s*b\)\s*=>\s*a\.levelValue\s*-\s*b\.levelValue\s*\)/)
    expect(src).toMatch(/catalogRank/)
  })

  it('全局顶栏的 Suspense 占位与真实高度同高,不再到场即推下方的 50px', () => {
    const src = read('src/components/layout/GlobalShell.tsx')
    const at = src.indexOf('<GlobalTopBarMemo')
    expect(at, 'GlobalShell 必须仍挂载 GlobalTopBarMemo').toBeGreaterThan(-1)
    const before = src.slice(Math.max(0, at - 900), at)
    // 旧写法:fallback={null} —— 顶栏分包到场瞬间把内容推下 50px(实测 689ms 处 0.031)
    expect(before).not.toMatch(/fallback=\{null\}/)
    expect(before).toMatch(/h-9/)
  })

  it('AI 停靠列首帧由真实面板本体占据，不再先渲染空白预占列等水合', () => {
    const shell = read('src/components/layout/GlobalShell.tsx')
    // 旧写法:SSR 关闭态 + [data-ai-panel-slot] 空白 div 占宽，用户盯着空白列等水合后才冒面板
    expect(shell).not.toMatch(/data-ai-panel-slot/)
    expect(shell).toMatch(/AISidePanel as AISidePanelImpl/)
    // 2026-12-20 首屏直出:禁止再用 React.Suspense 包裹 AISidePanel——外层边界会把展开态
    // 整块面板推进 Next 的 hidden 流式分块(B:1/S:1),首帧只剩骨架并受 $RC 300ms 批处理延迟。
    expect(shell).not.toMatch(/fallback=\{\s*<AiPanelPlaceholder/)
    expect(shell).toMatch(/\{!isLightShell && <AISidePanel \/>\}/)
    // 面板首帧默认展开、持久化恢复延后到挂载后，SSR 与首次水合渲染同一份真实面板
    const store = read('src/stores/ai-panel.ts')
    expect(store).toMatch(/open:\s*true/)
    expect(store).toMatch(/skipHydration:\s*true/)
    const panel = read('src/components/ai/ai-side-panel.tsx')
    expect(panel).toMatch(/hydrateAiPanelStore\(\)/)
  })

  it('AI 面板展开态不推入 hidden 流式分块(外层 Suspense 已移除)', () => {
    // 旧架构:React.lazy / 外层 React.Suspense 会把整块 AISidePanel 推入 hidden 流式分块,
    // 首屏先看到骨架,必须等客户端执行 $RC/$RV 才替换,连续分块还会被 Next 延迟 300ms。
    const shell = read('src/components/layout/GlobalShell.tsx')
    expect(shell).not.toMatch(/<\s*(?:React\.)?Suspense\b[\s\S]{0,600}<\s*AISidePanel\b/)
    const parts = read('src/components/chat/model-selector-parts.tsx')
    expect(parts).not.toMatch(/React\.lazy\s*\(/)
    expect(parts).toMatch(/dynamic\([\s\S]*brand-icon[\s\S]*ssr:\s*false/)
    // 内置浏览器/后台标签页 rAF 暂停时,其它流式分块仍由低频定时器兜底完成替换
    const layout = read('app/layout.tsx')
    expect(layout).toMatch(/window\.\$RB/)
    expect(layout).toMatch(/window\.\$RV\(b\)/)
  })

  it('正文字体必须按 unicode-range 分片,不得回潮成单面单文件', () => {
    // 旧写法:Regular 单文件 988KB,页面出现一个汉字就整份下载(实测占切页新增下载的 72%)
    const css = read('app/globals.css')
    expect(css).not.toMatch(/HarmonyOS_SansSC_Regular\.gb2312-l12\.woff2/)
    expect(css).not.toMatch(/HarmonyOS_SansSC_Medium\.gb2312-l1\.woff2/)
    expect(css).not.toMatch(/HarmonyOS_SansSC_Bold\.gb2312-l1\.woff2/)
    const slices = read('app/font-slices.css')
    // 每个字重都必须真的带 unicode-range,否则浏览器会把整族当无范围处理
    const blocks = slices.split('@font-face').slice(1)
    expect(blocks.length).toBeGreaterThanOrEqual(24)
    for (const b of blocks) expect(b).toMatch(/unicode-range:\s*U\+/)
    // 第 0 片必须钉住数字/拉丁/中文标点,否则会出现「汉字一种字体、标点另一种」的混排
    const base = blocks.filter((b) => b.includes(': 400;'))
    expect(base[0]).toMatch(/U\+20-7E/)
    expect(base[0]).toMatch(/U\+3000/)
    expect(base[0]).toMatch(/U\+FF0/)
    // 样式必须真的被根布局引入,否则分片声明不生效(等于没做)
    expect(read('app/layout.tsx')).toMatch(/import '\.\/font-slices\.css'/)
  })
})

describe('运行时流畅度(对标 Chrome)不得回潮', () => {
  it('AI 面板根不订阅 messages,流式 token 不再把整棵面板拖着重渲染', () => {
    const panel = read('src/components/ai/ai-side-panel.tsx')
    expect(panel).toMatch(/useChat\(\{\s*subscribeMessages:\s*false\s*\}\)/)
    expect(panel).toMatch(/function RootConversationStream\b/)
    expect(panel).toMatch(/flowQuote=\{handleFlowQuote\}/)
  })

  it('流式画布按消息/输出块复用节点,且不再每个 token 同步读布局', () => {
    const canvas = read('src/components/chat/chat-flow-canvas.tsx')
    expect(canvas).toMatch(/buildFlowNodes\(messages,\s*isStreaming,\s*flowCacheRef\.current\)/)
    expect(canvas).not.toMatch(/contentSignature/)
    expect(canvas).toMatch(/clockFormatter \?\?= new Intl\.DateTimeFormat/)
  })

  it('输入框 memo 化,流式重渲染外层宿主不再连带重渲染整个输入区', () => {
    const src = read('src/components/chat/message-input.tsx')
    expect(src).toMatch(/import \{ memo \} from 'react'/)
    expect(src).toMatch(/export const MessageInput = memo\(MessageInputImpl\)/)
  })
})

describe('流式每个 token 不得重跑步骤子树与富锚点 AST(对标 Chrome)', () => {
  it('步骤区只按消息元数据字段记忆化,正文追加不再重渲染工具卡/计划卡', () => {
    const src = read('src/components/chat/message-list/message-item-step-sections.tsx')
    expect(src).toMatch(/function messageStepSectionsPropsEqual\(/)
    expect(src).toMatch(/a\.toolCallSummary !== b\.toolCallSummary/)
    expect(src).toMatch(/a\.toolCalls !== b\.toolCalls/)
    expect(src).toMatch(/a\.planSteps !== b\.planSteps/)
    expect(src).toMatch(
      /for \(const key of Object\.keys\(next\) as Array<keyof MessageStepSectionsProps>\)/,
    )
    expect(src).toMatch(
      /export const MessageStepSections = React\.memo\(\s*MessageStepSectionsImpl,\s*messageStepSectionsPropsEqual,\s*\)/,
    )
    expect(src).not.toMatch(/export function MessageStepSections\(/)
  })

  it('消息项组头/工具描述与常驻子组件都按稳定引用记忆化', () => {
    const item = read('src/components/chat/message-list/MessageItem.tsx')
    expect(item).toMatch(
      /const stepsHeadline = React\.useMemo\(\(\) => \{[\s\S]*?describeToolCall\(/,
    )
    expect(item).toMatch(/\}, \[streamingThis, m\.toolCalls, m\.planSteps, tStream\]\)/)
    const parts = read('src/components/chat/message-list/message-item-parts.tsx')
    expect(parts).toMatch(/export const MessageUsageMetrics = memo\(MessageUsageMetricsImpl\)/)
    const annotations = read('src/components/chat/message-list/d180-selection-annotations.tsx')
    expect(annotations).toMatch(
      /export const SelectionAnnotationBar = React\.memo\(SelectionAnnotationBarImpl\)/,
    )
    const selection = read('src/components/chat/message-list/message-item-selection-actions.tsx')
    expect(selection).toMatch(/export const SelectionActions = memo\(SelectionActionsImpl\)/)
  })

  it('富锚点存在性判定单趟扫标签名,不再为含尖括号正文每帧构建整篇 AST', () => {
    const shared = readFileSync(
      path.resolve(root, '../../packages/shared/src/chat/rich-anchors.ts'),
      'utf8',
    )
    const fn =
      shared.match(
        /export function hasRichAnchors\(input: string\): boolean \{[\s\S]*?\n\}/,
      )?.[0] ?? ''
    expect(fn).toMatch(/while \(cursor < input\.length\)/)
    expect(fn).toMatch(/input\.indexOf\('<', cursor\)/)
    expect(fn).toMatch(/STRICT_TAG_NAME\.test\(name\) && isRichAnchorTag\(name\)/)
    expect(fn).not.toMatch(/parseRichAnchors/)
    expect(fn).not.toMatch(/countRichAnchors/)
  })
})

describe('流式正文每帧不得新建插件数组或白算隐藏操作栏(对标 Chrome)', () => {
  it('remark 插件列表外提为模块常量,三处渲染分支共用同一引用', () => {
    const src = read('src/components/ai/markdown-stream.tsx')
    expect(src).toMatch(/const STREAM_REMARK_PLUGINS: NonNullable<Options\['remarkPlugins'\]> = \[/)
    expect(src.match(/remarkPlugins=\{STREAM_REMARK_PLUGINS\}/g)?.length).toBe(3)
    expect(src).not.toMatch(/remarkPlugins=\{\[\[remarkGfm/)
  })

  it('流式隐藏操作栏时不构建菜单项闭包,术语链接按 toolCalls 引用记忆化', () => {
    const item = read('src/components/chat/message-list/MessageItem.tsx')
    expect(item).toMatch(
      /const actionBarVisible = !streamingThis && m\.content\.length > 0 && \(showTimestamps \|\| showUsage \|\| showActions\)/,
    )
    expect(item).toMatch(
      /const moreItems: MessageMoreMenuItem\[\] = \[\]\s*\n\s*if \(actionBarVisible\) \{/,
    )
    expect(item).toMatch(/\{actionBarVisible && \(/)
    expect(item).not.toMatch(
      /\{!streamingThis && m\.content\.length > 0 && \(showTimestamps \|\| showUsage \|\| showActions\) && \(/,
    )
  })
})

describe('流式每帧不得扫描批注 DOM 或空通知归属(对标 Chrome)', () => {
  it('批注层加载与锚定状态拆分,无批注时零 DOM 读取且状态引用稳定', () => {
    const src = read('src/components/ai/reply-annotation.tsx')
    expect(src).toMatch(
      /React\.useLayoutEffect\(\(\) => \{\s*\n\s*reload\(\)\s*\n\s*\}, \[reload\]\)/,
    )
    expect(src).toMatch(
      /if \(annotations\.length === 0 \|\| !conversationId \|\| !containerRef\.current\) \{[\s\S]*?setStates\(\(prev\) => \(Object\.keys\(prev\)\.length === 0 \? prev : \{\}\)\)/,
    )
    expect(src).toMatch(/nextKeys\.every\(\(key\) => prev\[key\] === next\[key\]\)/)
    expect(src).not.toMatch(
      /React\.useLayoutEffect\(\(\) => \{\s*\n\s*reload\(\)\s*\n\s*if \(!conversationId/,
    )
  })

  it('通知归属在空通知时直接返回共享空表,不遍历消息锚点', () => {
    const src = read('src/components/chat/message-list/MessageList.tsx')
    expect(src).toMatch(/const EMPTY_NOTICE_PLACEMENT: ReturnType<typeof placeNotices> = \{/)
    expect(src).toMatch(
      /const noticePlacement = React\.useMemo\(\(\) => \{\s*\n\s*if \(notices\.length === 0\) return EMPTY_NOTICE_PLACEMENT/,
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

describe('隐藏态与派生订阅不得逐 token 空转(对标 Chrome)', () => {
  it('折叠的任务进度面板/工具面板不挂载重内层,关闭态不随流式 token 重渲染', () => {
    const pane = read('src/components/ai/agent-task-progress-pane.tsx')
    expect(pane).toMatch(
      /export function AgentTaskProgressPane\(\)[\s\S]*?if \(!open\) return null[\s\S]*?return <AgentTaskProgressPaneInner \/>/,
    )
    expect(pane).toMatch(/function AgentTaskProgressPaneInner\(\)/)
    const tools = read('src/components/ai/ai-side-panel-tools.tsx')
    expect(tools).toMatch(
      /export function AiSidePanelTools\([\s\S]*?if \(embeddedTab\) return <AiSidePanelToolsInner embeddedTab=\{embeddedTab\} \/>[\s\S]*?return <ChatTaskCenterMount \/>/,
    )
    expect(tools).toMatch(
      /function ChatTaskCenterMount\(\)[\s\S]*?if \(!open \|\| activeTab !== 'unified'\) \{/,
    )
    expect(tools).toMatch(/function AiSidePanelToolsInner\(/)
  })

  it('状态条/进度触发器只订阅稳定 planSteps/toolCalls 派生数组,不订阅整份 messages', () => {
    const bar = read('src/components/ai/task-status-bar.tsx')
    expect(bar).not.toMatch(/chatStore\(\(s\) => s\.messages\)/)
    expect(bar).toMatch(/selectPlanSteps/)
    expect(bar).toMatch(/selectPlanToolCalls/)
    const trigger = read('src/components/ai/agent-progress-trigger.tsx')
    expect(trigger).not.toMatch(/chatStore\(\(s\) => s\.messages\)/)
    expect(trigger).toMatch(/chatStore\(selectLatestPlanSteps\)/)
  })

  it('关闭的画布浮层不订阅消息流,上下文占用环流式期间按 250ms 采样', () => {
    const overlay = read('src/components/chat/canvas-overlay.tsx')
    expect(overlay).toMatch(
      /export function CanvasOverlay\([\s\S]*?if \(!open\) return null[\s\S]*?return <CanvasOverlayInner \/>/,
    )
    const ring = read('src/components/ai/context-usage-ring.tsx')
    expect(ring).toMatch(/useStreamingThrottledStoreMessages/)
    expect(ring).toMatch(/from '@\/hooks\/use-streaming-throttled-messages'/)
    const throttled = read('src/hooks/use-streaming-throttled-messages.ts')
    expect(throttled).toMatch(/STREAMING_MESSAGES_SAMPLE_MS = 250/)
  })
})

describe('多端通知/朗读/播报/版本族索引不得逐 token 空转(对标 Chrome)', () => {
  it('WebSocket 多端同步桥独立于 4200 行 AI 面板根,通知帧不再重渲染整棵树', () => {
    const panel = read('src/components/ai/ai-side-panel.tsx')
    const rootBody = panel.slice(panel.indexOf('export function AISidePanel()'))
    expect(rootBody).not.toMatch(/useWebSocket\(/)
    expect(panel).toMatch(/function AISidePanelWsBridge\(\): null/)
    expect(panel).toMatch(/<AISidePanelWsBridge \/>/)
  })

  it('自动朗读只订阅 isStreaming,完成边沿才从 store 现取终稿', () => {
    const src = read('src/components/chat/voice-stream-speaker.tsx')
    expect(src).toMatch(/if \(s\.isStreaming\) return ''/)
    expect(src).not.toMatch(/chatStore\.getState\(\)\.messages/)
  })

  it('语音字幕条只在播报时挂载内容订阅,未播报零订阅', () => {
    const src = read('src/components/chat/voice-companion.tsx')
    expect(src).toMatch(/function SpeakingSubtitleBar/)
    expect(src).toMatch(/\{speaking \? \(/)
    // 外层组件体内不得再有常驻 subtitleText selector
    const outer = src.slice(src.indexOf('export function VoiceCompanion('))
    expect(outer).not.toMatch(/const subtitleText = useChatStore/)
  })

  it('屏幕阅读器播报只订阅 isStreaming,进度用定时器读取而非逐 token 重渲染', () => {
    const src = read('src/components/chat/sr-stream-announcer.tsx')
    expect(src).not.toMatch(/const contentLength = chatStore/)
    expect(src).toMatch(/window\.setInterval/)
    expect(src).toMatch(/chatStore\.getState\(\)\.messages/)
  })

  it('消息列表版本族位置一次线性建索引,禁止逐条 O(N²) 调用 versionFamilyPosition', () => {
    const list = read('src/components/chat/message-list/MessageList.tsx')
    expect(list).toMatch(
      /buildVersionInfoByMessageId\(messages(?:, versionInfoCacheRef\.current)?\)/,
    )
    expect(list).not.toMatch(/versionFamilyPosition\(messages/)
    const helper = read('src/lib/message-version-family-index.ts')
    expect(helper).toMatch(/export function buildVersionInfoByMessageId/)
  })
})

describe('统一文件预览栈不得静态进入全局首屏链(对标 Chrome)', () => {
  it('AI 正文与工具卡都改为动态直连 UniversalFilePreview', () => {
    for (const rel of [
      'src/components/ai/markdown-stream.tsx',
      'src/components/ai/tool-call-card.tsx',
    ]) {
      const src = read(rel)
      expect(src, `${rel} 不得静态 import UniversalFilePreview`).not.toMatch(
        /^import \{[^}]*UniversalFilePreview[^}]*\} from ['"]@\/components\/media\/universal-file-preview['"]/m,
      )
      expect(src, `${rel} 必须动态直连统一派发器`).toMatch(
        /import\(['"]@\/components\/media\/universal-file-preview['"]\)/,
      )
      expect(src).toContain('<UniversalFilePreview')
    }
  })
})

describe('消息列表流式渲染热路径与辅助面板节流(对标 Chrome)', () => {
  it('消息列表传给 MessageItem 的右键回调必须稳定引用,不得每 token 新建而击穿 React.memo', () => {
    const list = read('src/components/chat/message-list/MessageList.tsx')
    expect(list).not.toMatch(/onContextMenu=\{\(e\) =>/)
    expect(list).toMatch(/onContextMenu=\{handleMessageContextMenu\}/)
    expect(list).toMatch(/const handleMessageContextMenu = React\.useCallback/)
    expect(list).toMatch(/contextMenuRef\.current = contextMenu/)
    expect(list).toMatch(/visibleMessagesRef\.current = visibleMessages/)
  })

  it('消息列表派生的 TimelineEvent 按消息对象缓存,不再逐 token 全量 Date/ISO 解析', () => {
    const deriv = read('src/components/chat/message-list/use-message-list-derivations.ts')
    expect(deriv).toMatch(
      /messageEventsCacheRef = React\.useRef<WeakMap<ChatMessage, TimelineEvent\[\]>>/,
    )
    expect(deriv).toMatch(/eventCache\.get\(m\)/)
    expect(deriv).not.toMatch(/timestamp: new Date\(m\.createdAt\)\.toISOString\(\),/)
  })

  it('滚动定位回调只依赖消息数量,不随每 token 重建', () => {
    const scroll = read('src/components/chat/message-list/use-message-list-scroll.ts')
    expect(scroll).toMatch(/\[messages\.length\],\n\s*\)/)
    expect(scroll).not.toMatch(/pinWindowToIndex[\s\S]{0,400}\[messages\],\n\s*\)/)
  })

  it('进度面板流式期间按 250ms 采样消息,不逐 token 重渲染重面板', () => {
    const pane = read('src/components/ai/agent-task-progress-pane.tsx')
    expect(pane).toMatch(/useStreamingThrottledStoreMessages\(\s*useChatStore,/)
    expect(pane).not.toMatch(/const messages = useChatStore\(\(s\) => s\.messages\)/)
  })
})

describe('流式遥测只按 500ms 节拍采样,不得 10 个 selector 逐 token 扫描(对标 Chrome)', () => {
  it('读数统一由 readStreamStats 一次性读取,流式期间签名恒为常量', () => {
    const src = read('src/hooks/use-stream-telemetry.ts')
    expect(src).toMatch(/const TELEMETRY_TICK_MS = 500/)
    expect(src).toMatch(/function readStreamStats\(state: ChatState\)/)
    expect(src).toMatch(/function selectSettledStatsSignature\(state: ChatState\)/)
    expect(src).toMatch(/if \(state\.isStreaming\) return ''/)
    expect(src).toMatch(/chatStore\.getState\(\)/)
    expect(src).not.toMatch(/countTools\(lastAssistantMessage\(s\)/)
    expect(src).not.toMatch(/chatStore\(\(s\) => \{\s*const message = lastAssistantMessage\(s\)/)
  })
})

describe('聊天主体/顶栏/工具面板不得逐 token 重渲染或扫描(对标 Chrome)', () => {
  it('聊天窗格主体与工作台顶栏都不订阅 messages,流式 token 只在流宿主内更新', () => {
    const paneBody = read('src/components/ai/chat-pane-body.tsx')
    expect(paneBody).toMatch(/useChat\(\{\s*subscribeMessages:\s*false\s*\}\)/)
    expect(paneBody).toMatch(/function ChatPaneBodyStream\b/)
    expect(paneBody).toMatch(/<ChatPaneBodyStream/)
    expect(paneBody).not.toMatch(
      /useEffect\(\(\) => \{\s*patchCache\(conversationId, chatStore\.getState\(\)\.messages\)\s*\}, \[conversationId, messages/,
    )
    expect(paneBody).toMatch(/chatStore\.subscribe\(\(state, prev\)/)
    const header = read('src/components/chat/workbench/workbench-pane-header.tsx')
    expect(header).toMatch(/useChat\(\{\s*subscribeMessages:\s*false\s*\}\)/)
  })

  it('展开态工具面板流式期间按 250ms 采样,不再每 token 扫描整份消息', () => {
    const tools = read('src/components/ai/ai-side-panel-tools.tsx')
    expect(tools).toMatch(/useStreamingThrottledStoreMessages\(\s*chatStore,/)
    expect(tools).not.toMatch(/chatStore\(\(s\) => s\.messages\)/)
  })
})

describe('虚拟滚动测量回调不得每帧重建(对标 Chrome)', () => {
  it('measureItem(id) 按 id 缓存稳定 ref 回调,流式提交不再逐行强制回流', () => {
    const src = read('src/components/chat/message-list/use-message-list-scroll.ts')
    expect(src).toMatch(/measureCallbacksRef/)
    expect(src).toMatch(/const measureItem = React\.useCallback\(\(id: string\) => \{/)
    expect(src).toMatch(/const cached = callbacks\.get\(id\)/)
    expect(src).toMatch(/scheduleScrollUpdateRef\.current\(\)/)
    expect(src).not.toMatch(
      /const measureItem = React\.useCallback\(\s*\(id: string\) => \(el: HTMLElement \| null\) => \{/,
    )
  })
})

describe('聊天持久化不得逐 token 同步写 localStorage(对标 Chrome)', () => {
  it('chat store 接合并写盘,登出清盘前取消挂起写', () => {
    const chat = read('src/stores/chat.ts')
    expect(chat).toMatch(/CHAT_PERSIST_COALESCE_MS = 800/)
    expect(chat).toMatch(
      /createCoalescedPersistStorage\(chatStorage, CHAT_PERSIST_COALESCE_MS, \{[\s\S]*?leading: true,[\s\S]*?dedupeStates: true,[\s\S]*?\}\)/,
    )
    const helpers = read('src/stores/persist-helpers.ts')
    expect(helpers).toMatch(/export function createCoalescedPersistStorage/)
    expect(helpers).toMatch(/cancelCoalescedPersistWrites/)
    const reset = read('src/stores/session-private-reset.ts')
    const resetBody = reset.slice(reset.indexOf('export function resetPrivateSessionState'))
    expect(resetBody).toMatch(/cancelCoalescedPersistWrites\(\)/)
    expect(resetBody.indexOf('cancelCoalescedPersistWrites()')).toBeLessThan(
      resetBody.indexOf('clearPrivatePersistKeys()'),
    )
  })
})
describe('消息列表外观过滤与版本族索引不得击穿 memo(对标 Chrome)', () => {
  it('关闭思考/工具显示时按原消息对象缓存剥离结果,版本族 info 复用上一版', () => {
    const list = read('src/components/chat/message-list/MessageList.tsx')
    expect(list).toMatch(/strippedMessageCacheRef/)
    expect(list).toMatch(/new WeakMap<ChatMessage, ChatMessage>\(\)/)
    expect(list).toMatch(/buildVersionInfoByMessageId\(messages, versionInfoCacheRef\.current\)/)
    expect(list).not.toMatch(
      /return projected\.map\(\(m\) => \{\s*if \(m\.role !== 'assistant'\) return m\s*const next = \{ \.\.\.m \}/,
    )
    const index = read('src/lib/message-version-family-index.ts')
    expect(index).toMatch(/previous\?: ReadonlyMap<string, MessageVersionInfo>/)
    expect(index).toMatch(/prev\.entries === entries/)
  })
})
describe('消息列表通知归属与画布订阅不得逐帧分配/重复订阅(对标 Chrome)', () => {
  it('通知归属缓存按 id/createdAt 逐项比较,不再每帧拼大字符串;画布节点脱离 messages 重复订阅', () => {
    const list = read('src/components/chat/message-list/MessageList.tsx')
    expect(list).not.toMatch(
      /visibleMessages\.map\(\(m\) => `\$\{m\.id\}:\$\{m\.createdAt\}`\)\.join\('\|'\)/,
    )
    expect(list).toMatch(/cached\.ids\[i\] !== m\.id \|\| cached\.ats\[i\] !== m\.createdAt/)
    const canvas = read('src/components/canvas/canvas-ai-panel-body.tsx')
    expect(canvas).toMatch(/useChat\(\{\s*subscribeMessages:\s*false\s*\}\)/)
  })
})
describe('Markdown 公式包按需加载不占首屏(对标 Chrome)', () => {
  it('markdown-stream 不静态引入 rehype-katex,只在含公式时动态加载', () => {
    const src = read('src/components/ai/markdown-stream.tsx')
    expect(src).not.toMatch(/import\s+rehypeKatex\s+from\s+['"]rehype-katex['"]/)
    expect(src).toMatch(/useMarkdownRehypePlugins\(markdownHasMath\)/)
    const lazy = read('src/components/ai/markdown-katex-lazy.ts')
    expect(lazy).toMatch(/import\('rehype-katex'\)/)
    expect(lazy).toMatch(/export function hasMarkdownMath/)
  })
})
describe('流式期间持久化零写盘(对标 Chrome)', () => {
  it('partialize 冻结 recentMessages 并启用 dedupeStates,流式 token 不再触发序列化', () => {
    const chat = read('src/stores/chat.ts')
    expect(chat).toMatch(/dedupeStates: true/)
    expect(chat).toMatch(/!s\.isStreaming \|\|/)
    expect(chat).toMatch(/cachedRecentMessages/)
    expect(chat).toMatch(/recentMessages: cachedRecentMessages/)
    const helpers = read('src/stores/persist-helpers.ts')
    expect(helpers).toMatch(/dedupeStates\?: boolean/)
    expect(helpers).toMatch(/shallowEqualState\(prev\.state, value\.state\)/)
  })
})
describe('代码块语法高亮不得拉全量语言包(对标 Chrome)', () => {
  it('动态入口走 prism-light 并注册常用语言,不再静态引用全量 prism', () => {
    const md = read('src/components/ai/markdown-stream.tsx')
    expect(md).not.toContain("import('react-syntax-highlighter/dist/esm/prism')")
    expect(md).toMatch(/import\('@\/components\/ai\/code-highlighter-light'\)/)
    const light = read('src/components/ai/code-highlighter-light.ts')
    expect(light).toContain('react-syntax-highlighter/dist/esm/prism-light')
    expect(light).toContain('languages/prism/typescript')
    expect(light).toMatch(/SyntaxHighlighterLight\.registerLanguage\(name, lang\)/)
    expect(light).toMatch(/SyntaxHighlighterLight\.alias\(name, aliases\)/)
  })
})
describe('流式 Markdown 修复不得每帧全文重复拆行扫描(对标 Chrome)', () => {
  it('末行 setext 检查走 lastIndexOf 短路,围栏统计用单趟扫描事实并跳过无 $ / 无 < 正文', () => {
    const src = read('src/lib/markdown-incomplete-heal.ts')
    expect(src).toMatch(/lastIndexOf\('\\n'\)/)
    expect(src).toMatch(/function buildScan\(lines: string\[\], content: string\)/)
    expect(src).toMatch(/if \(!scan\.hasDollar\) return ''/)
    expect(src).toMatch(/if \(!scan\.hasLt\) return ''/)
    expect(src).toMatch(/if \(!line\.includes\('`'\)\) return line/)
    expect(src).not.toMatch(/const matches = content\.match\(\/```\/g\)/)
    expect(src).not.toMatch(/function isOnLastLine\(/)
  })
})
describe('流式 Markdown 稳定切分不得每帧全文拆行与四次全篇正则(对标 Chrome)', () => {
  it('切点扫描按 indexOf 逐行推进,围栏行 includes 预判,禁切闸按必需字符短路', () => {
    const src = read('src/lib/markdown-stable-split.ts')
    expect(src).toMatch(
      /content\.includes\('\['\) && LINK_REFERENCE_DEFINITION_RE\.test\(content\)/,
    )
    expect(src).toMatch(/content\.includes\('\$'\) && DISPLAY_MATH_OPEN_RE\.test\(content\)/)
    expect(src).toMatch(/content\.includes\('\[\^'\) && FOOTNOTE_RE\.test\(content\)/)
    expect(src).toMatch(/content\.includes\('<'\) && BLOCK_HTML_RE\.test\(content\)/)
    expect(src).not.toMatch(/const lines = content\.split\('\\n'\)/)
    expect(src).toMatch(/while \(start <= content\.length\)/)
    expect(src).toMatch(/line\.includes\('```'\) \|\| line\.includes\('~~~'\)/)
  })
})
describe('消息项不得逐 token 重算折叠维度/全表查编辑影响/提取全文纯文本(对标 Chrome)', () => {
  it('stepDims 只在初始化与策略切换时按最新消息计算,监听器只挂一次', () => {
    const item = read('src/components/chat/message-list/MessageItem.tsx')
    expect(item).toMatch(/function stepDimsOf\(message: ChatMessage, isUser: boolean\)/)
    expect(item).toMatch(/stepDimsOf\(latestMessageRef\.current, latestIsUserRef\.current\)/)
    expect(item).not.toMatch(/const stepDims = React\.useMemo\(/)
    expect(item).not.toMatch(/\}, \[stepDims\]\)/)
    expect(item).not.toMatch(/\[streamingThis, m\.reasoning, reasoningExpanded, m\.content\]/)
    expect(item).not.toMatch(/\[m\.content, m\.reasoning\]/)
  })

  it('编辑回滚影响延迟到点击编辑时计算,社区发布弹窗只在打开时挂载', () => {
    const item = read('src/components/chat/message-list/MessageItem.tsx')
    expect(item).toMatch(/\{!isUser && publishDialogOpen && \(\s*<CommunityPublishDialog/)
    expect(item).toMatch(/\{isUser && editDialogOpen && \(\s*<MessageEditDialog/)
    expect(item).toMatch(/\{!isUser && !isSystem && aiEditDialogOpen && \(\s*<MessageAiEditDialog/)
    const actions = read('src/components/chat/message-list/use-message-item-actions.ts')
    expect(actions).toMatch(
      /function hasFileChangesAfterMessage\(chatStore: ChatStore, messageId: string\)/,
    )
    expect(actions).toMatch(
      /setEditHasFileChangesAfter\(hasFileChangesAfterMessage\(chatStore, m\.id\)\)/,
    )
    expect(actions).not.toMatch(/const hasFileChangesAfter = \(\(\): boolean => \{/)
  })
})
describe('消息选区监听不得每条消息各挂一个 document 监听(对标 Chrome)', () => {
  it('全局单监听 + 祖先链查找选区归属,消息动作 Hook 只注册自己的正文节点', () => {
    const actions = read('src/components/chat/message-list/use-message-item-actions.ts')
    expect(actions).toMatch(/registerMessageSelectionListener\(node, setSelectionText\)/)
    expect(actions).not.toMatch(/document\.addEventListener\('selectionchange'/)
    expect(actions).not.toMatch(/document\.removeEventListener\('selectionchange'/)
    const tracker = read('src/components/chat/message-list/message-selection-tracker.ts')
    expect(tracker).toMatch(/const listeners = new Map<HTMLElement, MessageSelectionListener>\(\)/)
    expect(tracker).toMatch(
      /if \(listeners\.size === 1[\s\S]*?document\.addEventListener\('selectionchange', handleSelectionChange\)/,
    )
    expect(tracker).toMatch(/while \(current\) \{[\s\S]*?listeners\.has\(current as HTMLElement\)/)
    expect(tracker).toMatch(/previous\?\.\(null\)/)
  })
})
describe('流式尾消息不得每帧重投影整表结构(对标 Chrome)', () => {
  it('消息列表对投影/版本族索引/轮次序号做尾消息缓存复用,表单回收不再每帧重建 id 数组', () => {
    const list = read('src/components/chat/message-list/MessageList.tsx')
    expect(list).toMatch(/visibleProjectionCacheRef/)
    expect(list).toMatch(/hasSameMessagePrefix\(prev\.source, messages, messages\.length - 1\)/)
    expect(list).toMatch(/sameProjectionCoords\(prevLast, last\)/)
    expect(list).toMatch(/versionInfoProjectionCacheRef/)
    expect(list).toMatch(/turnOrdinalCacheRef/)
    expect(list).toMatch(
      /if \(!sameIds\) ownedFormMessageIdsRef\.current = messages\.map\(\(m\) => m\.id\)/,
    )
  })

  it('聊天 Store 消息定位从尾部回扫,流式写入末条消息不再从头部全表查找', () => {
    const chat = read('src/stores/chat.ts')
    expect(chat).toMatch(/function findMessageIndexFromTail\(/)
    expect(chat).toMatch(/for \(let i = messages\.length - 1; i >= 0; i -= 1\)/)
    expect(chat).toMatch(
      /appendToMessage: \(id, delta\) =>[\s\S]*?findMessageIndexFromTail\(s\.messages, id\)/,
    )
    expect(chat).toMatch(
      /appendReasoningToMessage: \(id, delta\) =>[\s\S]*?findMessageIndexFromTail\(s\.messages, id\)/,
    )
    expect(chat).not.toMatch(/const idx = s\.messages\.findIndex\(\(m\) => m\.id === messageId\)/)
  })
})
describe('轮次投影缓存不得流式每帧全量分轮分段(对标 Chrome)', () => {
  it('等长前缀引用全同时只重建末段并复用前缀段,全量分轮仅作为结构翻转回退', () => {
    const src = read('src/components/chat/message-list/turn-presentation.ts')
    expect(src).toMatch(/interface CachedSegment \{[\s\S]*?readonly kind: Segment\['kind'\]/)
    expect(src).toMatch(
      /function tryProjectTailUpdate\(messages: readonly ChatMessage\[\]\): PresentationProjection \| null/,
    )
    expect(src).toMatch(
      /if \(messages === prevMessages\) return projection\s*\n\s*const tailProjection = tryProjectTailUpdate\(messages\)\s*\n\s*if \(tailProjection\) return tailProjection\s*\n\s*\n\s*const flat: Array<\{ turnId: string; segment: Segment \}> = \[\]/,
    )
    expect(src).toMatch(
      /for \(let i = 0; i < total - 1; i \+= 1\) \{\s*\n\s*if \(messages\[i\] !== prevMessages\[i\]\) return null/,
    )
    expect(src).toMatch(/if \(last === prevLast \|\| last\.id !== prevLast\.id\) return null/)
    expect(src).toMatch(/if \(shouldAggregateAssistantRun\(\[last\]\)\) return null/)
    expect(src).toMatch(/if \(isUnaggregatableAssistantMessage\(last\)\) return null/)
    expect(src).toMatch(/buildSegmentRows\(nextSegment, prevSeg\.turnId, prevSeg\.startRunIndex\)/)
    expect(src).toMatch(
      /for \(let i = 0; i < lastIndex; i \+= 1\) \{[\s\S]*?reusedRows \+= seg\.rows\.length/,
    )
  })
})
describe('消息列表派生不得流式每帧全表重算 planSteps 与时间线事件(对标 Chrome)', () => {
  it('两条派生都按前缀引用复用,只重算末条消息贡献并复用子代理事件缓存', () => {
    const src = read('src/components/chat/message-list/use-message-list-derivations.ts')
    expect(src).toMatch(/interface PlanStepsTailCache/)
    expect(src).toMatch(/interface TimelineTailCache/)
    expect(src).toMatch(/function buildPlanStepsForMessage\(/)
    expect(src).toMatch(
      /const planStepsTailRef = React\.useRef<PlanStepsTailCache \| null>\(null\)/,
    )
    expect(src).toMatch(
      /samePrefix && last && last\.role === 'assistant' && last\.id === prevTail\.lastAssistantId/,
    )
    expect(src).toMatch(
      /structurallyEqualIgnoringKeyOrder\(prevSteps\[tailStart \+ i\], newTail\[i\]\)/,
    )
    expect(src).toMatch(
      /const derivedEventsTailRef = React\.useRef<TimelineTailCache \| null>\(null\)/,
    )
    expect(src).toMatch(
      /subAgentEventsCacheRef = React\.useRef<WeakMap<readonly SubAgentActivity\[\], TimelineEvent\[\]>>/,
    )
    expect(src).toMatch(/msgEvents\.length === prevTail\.lastMessageCount/)
    expect(src).toMatch(/derivedEventsTailRef\.current\s*=\s*\n?\s*\{[\s\S]*?stable: stableEvents/)
    expect(src).not.toMatch(
      /const assistantMsgs = messages\.filter\(\(m\) => m\.role === 'assistant'\)/,
    )
  })
})
describe('消息列表渲染不得流式每帧全量重建分组与消息下标表(对标 Chrome)', () => {
  it('窗口切片与消息下标 Map 按前缀引用复用,分组只刷新末组', () => {
    const list = read('src/components/chat/message-list/MessageList.tsx')
    expect(list).toMatch(
      /const windowItemsCacheRef = React\.useRef<\{[\s\S]*?items: ChatMessage\[\]/,
    )
    expect(list).toMatch(/if \(same\) return prev\.items/)
    expect(list).toMatch(
      /const presentationGroupsCacheRef = React\.useRef<\{[\s\S]*?groups: PresentationGroup\[\]/,
    )
    expect(list).toMatch(/if \(prev && prev\.window === renderItems\) return prev\.groups/)
    expect(list).toMatch(/refreshPresentationGroupsTail\(/)
    expect(list).toMatch(
      /const realIndexCacheRef = React\.useRef<\{[\s\S]*?map: Map<string, number>/,
    )
    expect(list).toMatch(
      /realIndexCacheRef\.current = \{ messages: visibleMessages, map: prev\.map \}/,
    )
    const units = read('src/components/chat/message-list/presentation-units.ts')
    expect(units).toMatch(/export function refreshPresentationGroupsTail\(/)
    expect(units).toMatch(
      /if \(lastRow\.type === 'message'\) \{[\s\S]*?if \(lastRow\.message\.id !== last\.id\) return null/,
    )
    expect(units).toMatch(
      /if \(prevGroup\.container\.isExploring !== container\.isExploring\) return null/,
    )
  })
})
describe('消息列表常驻旁挂组件不得随流式每帧重渲染(对标 Chrome)', () => {
  it('业务表单宿主、轮次状态、预算停止、压缩回看、提示条簇均稳定记忆化', () => {
    expect(read('src/components/ai/business-form-section.tsx')).toMatch(
      /export const BusinessFormSection = React\.memo\(BusinessFormSectionImpl\)/,
    )
    expect(read('src/components/chat/message-list/turn-status-line.tsx')).toMatch(
      /export const TurnStatusLine = React\.memo\(TurnStatusLineImpl\)/,
    )
    expect(read('src/components/chat/budget-stop-notice.tsx')).toMatch(
      /export const SessionBudgetStopNotice = React\.memo\(SessionBudgetStopNoticeImpl\)/,
    )
    expect(read('src/components/chat/compaction-boundary-review.tsx')).toMatch(
      /export const CompactionBoundaryReview = React\.memo\(CompactionBoundaryReviewImpl\)/,
    )
    expect(read('src/components/chat/notice-log.tsx')).toMatch(
      /export const ChatNoticeEntries = memo\(ChatNoticeEntriesImpl\)/,
    )
  })
})

describe('推理/工具帧刷新不得击穿正文答案块记忆化边界(对标 Chrome)', () => {
  it('正文块与流式 Markdown 导出 memo 包装,父级展开回调引用保持稳定', () => {
    expect(read('src/components/chat/message-list/message-answer-body.tsx')).toMatch(
      /export const MessageAnswerBody = React\.memo\(MessageAnswerBodyImpl\)/,
    )
    expect(read('src/components/ai/markdown-stream.tsx')).toMatch(
      /export const MarkdownStream = React\.memo\(MarkdownStreamImpl\)/,
    )
    const item = read('src/components/chat/message-list/MessageItem.tsx')
    expect(item).toMatch(
      /const toggleMessageExpanded = React\.useCallback\(\(\) => setMessageExpanded\(\(previous\) => !previous\), \[\]\)/,
    )
    expect(item).toMatch(/onToggleExpanded=\{toggleMessageExpanded\}/)
    expect(item).not.toMatch(
      /onToggleExpanded=\{\(\) => setMessageExpanded\(\(previous\) => !previous\)\}/,
    )
  })
})
