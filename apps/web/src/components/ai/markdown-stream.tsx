// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import ReactMarkdown, { type Components, type Options } from 'react-markdown'
import { hasMarkdownMath, useMarkdownRehypePlugins } from './markdown-katex-lazy'
import { cn } from '@/lib/utils'
import { MarkdownTableBlock } from './markdown-table-toolbar'
import { bionicizeText } from '@/lib/bionic-reading'
import { useResolvedAppearanceConfig } from '@/hooks/use-resolved-appearance'
import {
  splitMarkdownBlocks,
  splitMarkdownStable,
  judgeBlockStability,
} from '@/lib/markdown-stable-split'
import { healIncompleteMarkdown } from '@/lib/markdown-incomplete-heal'
import {
  STATIC_BLOCK_OVERSCAN,
  STATIC_BLOCK_VIRTUALIZE_MIN_BLOCKS,
  STATIC_BLOCK_VIRTUALIZE_MIN_CHARS,
  buildStaticBlockOffsets,
  resolveStaticBlockWindow,
  sliceBlocksForWindow,
} from '@/lib/markdown-block-window'
import { Input, Button } from '@ihui/ui-react'
import { Checkbox } from '@/components/form'
import { Tooltip } from '@/components/feedback'
import { STREAM_REMARK_PLUGINS } from './markdown-stream-primitives'
import { ThemedCodeBlock } from './markdown-stream-code-block'
import { MarkdownImage, MarkdownVideo, MarkdownLink } from './markdown-stream-links'

interface MarkdownStreamProps {
  content: string
  isStreaming?: boolean
  /** 代码块默认折叠行数阈值，超过该行数默认折叠，<=0 表示不折叠 */
  collapseLines?: number
  /** 行内文件名引用解析(2026-11-14,遵循统一工程规范):
   *  只在本轮真实产出/交付路径里解析;歧义/未知一律保持普通 code。 */
  fileMention?: FileMention
}

/** 行内 code 文件引用的解析与打开出口(由消息层按本轮 toolCalls 提供)。 */
export interface FileMention {
  resolve(value: string): { path: string; label: string } | undefined
  open(path: string): void
}

/**
 * 观感档⑦:本实例"已渲染过的完整代码文本"登记簿(跨 stable 晋升 remount 移交展开态)。
 * 先记后判的出口:重复文本 delete 再 add,挪到 FIFO 队尾(长代码块逐拍入簿时,
 * 旧前缀先被挤掉、终稿常驻);超上限只淘汰最久未更新的一条头。行首围栏缩进容错
 * ≤3 空格,与 markdown-stable-split 同一形态。
 */
const STREAMED_CODE_TEXTS_MAX = 256
function noteStreamedCodeText(set: Set<string>, text: string): void {
  if (!text) return
  set.delete(text)
  set.add(text)
  if (set.size > STREAMED_CODE_TEXTS_MAX) {
    const oldest = set.values().next().value
    if (oldest !== undefined) set.delete(oldest)
  }
}

/**
 * 观感档⑦/⑧:切出最后一个"开了还没闭"围栏的**块体文本**;全闭 ⇒ null。
 * 行首 ```/~~~ 计一次翻转(与切分判据同行首形态);尾沿剥一个 '\n' 的口径与
 * code() 渲染侧的 `String(children).replace(/\n$/,'')` 逐字节对齐,两侧可比。
 * 判"在写尾块"用**内容等值而非行号**:react-markdown 的 node.position 行号是
 * 相对各自 parse 输入(stable 切片 / active 切片)的起点,跨树比较必错位
 * (⑦ 初版用全局行号对 active 恰好可用、对 stable 恒假 —— ⑧ 逐块化后 stable 侧
 * 也要判,行号法不再安全,2026-10-29 自查换为内容判据)。
 * 与 healIncompleteMarkdown 的围栏奇偶分工:补全管虚拟闭合,本函数给块体;
 * 粗判真而本函数 null(行内 ``` 噪声造成)的罕见分歧 ⇒ 调用侧回退旧粗判,失效方向无害。
 */
function lastOpenFenceBody(content: string): string | null {
  const lines = content.split('\n')
  let open = false
  let openedAt = -1
  for (let i = 0; i < lines.length; i++) {
    if (/^\s{0,3}(```|~~~)/.test(lines[i] ?? '')) {
      if (open) {
        open = false
      } else {
        open = true
        openedAt = i
      }
    }
  }
  if (!open || openedAt < 0) return null
  // 尾沿换行归一(档⑦/⑧边界修正,e2e 像素守门现形):content 尾恰好停在换行符时,
  // 渲染侧 codeText(虚拟闭栏前多一个 \n,只 strip 一个)与切片侧 body 会差一个尾 \n ——
  // 等值误判"已写完"→ 完成态/在写态逐拍交替 + 防抖快照回卷(实测行数 9→2 闪回)。
  // 比对值双侧去尾 \n 归一;显示值(codeText 本体)一字不动。
  return lines
    .slice(openedAt + 1)
    .join('\n')
    .replace(/\n+$/, '')
}

/** P3 #35:稳定段渲染组件——content 字符串不变时 memo 命中,整段跳过 react-markdown parse。 */
const StableBlock = React.memo(function StableBlock({
  content,
  components,
  rehypePlugins,
}: {
  content: string
  components: Components
  rehypePlugins: Options['rehypePlugins']
}) {
  return (
    <ReactMarkdown
      remarkPlugins={STREAM_REMARK_PLUGINS}
      rehypePlugins={rehypePlugins}
      components={components}
    >
      {content}
    </ReactMarkdown>
  )
})

/**
 * 活跃段渲染组件(2026-10-29 抽出:此前是两处内联 `<ReactMarkdown>` 字面量)。
 *
 * 抽出的**唯一理由**是块级虚拟化需要给 active 尾巴包一层测高容器,而内联字面量
 * 一旦复制就会变成四处(`markdown-autolink-cjk.test.ts` 的接线锁量的是**三处**,
 * 复制第四处既破坏该锁的语义、也让"插件装了几处"从此数不清)。
 * 抽成一个组件后仍是三处 `remarkPlugins` 字面量:StableBlock / ActiveBlock / 无 stable 分支。
 *
 * memo 的理由与 StableBlock 同:窗口滑动时 mounted 区的 active 尾巴若内容未变,
 * 不该跟着父组件重渲染而重跑一遍 parse。
 */
const ActiveBlock = React.memo(function ActiveBlock({
  content,
  components,
  rehypePlugins,
}: {
  content: string
  components: Components
  rehypePlugins: Options['rehypePlugins']
}) {
  return (
    <ReactMarkdown
      remarkPlugins={STREAM_REMARK_PLUGINS}
      rehypePlugins={rehypePlugins}
      components={components}
    >
      {content}
    </ReactMarkdown>
  )
})

/**
 * 仿生阅读(2026-11-15 v2):只改写字符串子节点,React 元素与代码块原样透传。
 * 无可加粗 token 时返回原 children(保持节点身份,避免无意义的子树重建)。
 */
function bionicizeChildren(children: React.ReactNode, enabled: boolean): React.ReactNode {
  if (!enabled) return children
  const nodes = React.Children.toArray(children)
  let changed = false
  const next = nodes.map((child, index) => {
    if (typeof child !== 'string') return child
    const segments = bionicizeText(child)
    if (!segments) return child
    changed = true
    return (
      <React.Fragment key={`bionic-${index}`}>
        {segments.map((segment, segmentIndex) =>
          segment.bold ? (
            <b key={segmentIndex} data-bionic="">
              {segment.text}
            </b>
          ) : (
            <React.Fragment key={segmentIndex}>{segment.text}</React.Fragment>
          ),
        )}
      </React.Fragment>
    )
  })
  return changed ? next : children
}

function MarkdownStreamImpl({
  content,
  isStreaming,
  collapseLines = 5,
  fileMention,
}: MarkdownStreamProps) {
  const tA11y = useTranslations('a11y')
  // G-737 同型纪律:解析上下文不进 components 身份 —— toolCalls 流式增长会让
  // fileMention 引用逐拍变化,若进 deps,稳定前缀的 memo 每拍失效、整段重 parse。
  // 用 ref 在渲染 pass 前同步,身份仍只由 collapseLines 决定。
  const fileMentionRef = React.useRef<FileMention | undefined>(fileMention)
  fileMentionRef.current = fileMention
  // 2026-12-17 对标 Chrome:KaTeX 静态包约 258KB,只在内容含公式时才动态加载
  const markdownHasMath = React.useMemo(() => hasMarkdownMath(content), [content])
  const rehypePlugins = useMarkdownRehypePlugins(markdownHasMath)
  // 流式内容随平滑 batcher 逐帧增长;渲染层只做"同帧合并 + 轻节流",
  // 不再对长内容降级到 400ms(那会在长回答上重新引入整坨蹦),
  // 也不再走 useDeferredValue(其注释自承会让流式光标滞后、与正文节拍打架)。
  // 解析开销由 P3 #35 稳定/活跃切分(前缀 memo 跳过 parse)+ 代码块高亮 300ms 防抖兜底,
  // 故这里可放心贴近逐帧渲染,长回答也逐字淌、光标与正文同一拍。
  const THROTTLE_MS = 16
  const [throttledContent, setThrottledContent] = React.useState(content)
  const lastFlushRef = React.useRef<number>(0)
  const trailingTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  // D2(2026-11-12 修):**latest 快照 ref**。旧实现的 trailing timer 捕获的是"排定那一刻"的
  // content —— 最后两帧落进同一节流窗口且其后无帧时(流收尾常如此),到期写入的是倒数第二拍,
  // 收尾文字在渲染层永久缺席(store 完整、切会话重挂载才"回来")。timer 现在读 ref,末帧必刷。
  const pendingContentRef = React.useRef(content)
  pendingContentRef.current = content
  // 上一帧收到的 content —— 只服务于"这次变化是流式追加还是整体替换"这一条判定
  const lastContentRef = React.useRef(content)
  // D2 续(同轮补齐两处"等不到下一帧"的路径):
  // ① **整体替换**不是流式追加 —— 切会话/回放/清空时 content 既非延长也不再有后续帧,
  //    节流只会让它白等一个窗口(用户看到的是新会话首帧缺失)。判据用"前缀延长"而不是
  //    "变短":编辑重发、清空、换会话都落在"不是前缀"这一侧,而流式追加恒是前缀延长。
  // ② **流结束**(isStreaming true→false)—— 此后 content 不会再变,挂在 timer 里的末帧
  //    若恰好这一拍不触发渲染,就永远等不到"下一帧"来落盘。收尾必须自己冲刺。

  const clearTrailingTimer = React.useCallback(() => {
    if (trailingTimerRef.current !== null) {
      clearTimeout(trailingTimerRef.current)
      trailingTimerRef.current = null
    }
  }, [])

  React.useEffect(() => {
    const last = lastContentRef.current
    const isPrefixAppend = content.length >= last.length && content.startsWith(last)
    lastContentRef.current = content
    if (!isPrefixAppend) {
      // 非追加(切会话/替换/清空):立即上屏,不留节流尾巴,也不让旧 timer 到期覆写新内容
      clearTrailingTimer()
      lastFlushRef.current = Date.now()
      setThrottledContent(content)
      return
    }
    const now = Date.now()
    const elapsed = now - lastFlushRef.current
    if (elapsed >= THROTTLE_MS) {
      lastFlushRef.current = now
      setThrottledContent(content)
      clearTrailingTimer()
    } else if (trailingTimerRef.current === null) {
      trailingTimerRef.current = setTimeout(() => {
        lastFlushRef.current = Date.now()
        trailingTimerRef.current = null
        setThrottledContent(pendingContentRef.current)
      }, THROTTLE_MS - elapsed)
    }
  }, [content, clearTrailingTimer])

  // 流结束冲刺:读 ref 而不是 content —— 与 trailing timer 同一份最新值来源,不另立第二判据。
  React.useEffect(() => {
    if (isStreaming) return
    clearTrailingTimer()
    if (pendingContentRef.current !== throttledContent) {
      lastFlushRef.current = Date.now()
      setThrottledContent(pendingContentRef.current)
    }
    // throttledContent 有意不进依赖:它由本 effect 自己写,进依赖会变成"自我触发一次多余提交"。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStreaming, clearTrailingTimer])

  React.useEffect(() => {
    return () => {
      clearTrailingTimer()
    }
  }, [clearTrailingTimer])

  // 流式场景:未闭合代码块临时闭合让 react-markdown 能解析
  // 流式中的代码块用 isStreamingCodeRef 标记(档④:不再整块压暗,"在写"信号=尾随光标与
  // 流式指示条,代码本体保持正常色=所见即终稿)
  const isStreamingCodeRef = React.useRef(false)
  // 2026-10-29 观感档⑦:先记后判的判序是有意的 —— "本拍刚闭合、下一栏同拍开"时,该块
  // 首拍(入簿拍)即晋升拍,先判会拿不到携带、代码块空塌一次;先记后判让同一渲染拍内
  // 的迁居实例也认得出"这文本在本实例出现过"。假阳风险由下面两道闸挡住:
  // ① sessionStreamedRef —— 从未出现未闭合围栏的历史/单拍整段重载**绝不移交**(默认折叠设计逐字不变);
  // ② streamingFenceBodyRef(档⑧)—— 在写尾块(块体与最后开栏围栏内容等值)不入簿,
  //    中间态前缀不挤容量;同一 ref 供逐块化外观判定,一物两用不另设第二判据。
  const streamedCodeTextsRef = React.useRef<Set<string>>(new Set())
  const sessionStreamedRef = React.useRef(false)
  const streamingFenceBodyRef = React.useRef<string | null>(null)
  // G-737(2026-09-28 立,吸收上游 ui/ai-elements/message.tsx 的渲染键纪律——
  // "streaming/static 只是解析模式,不应参与渲染器身份;否则流式状态抖动会卸载
  // 整棵 markdown 子树,让已显示的正文重新触发淡入动画"):isStreaming 此前直接进
  // components 的 useMemo deps,它一翻 components 就是新引用 ⇒ StableBlock(默认浅
  // 比较)在内容已冻结时仍 memo 失效、稳定前缀整段重 parse。下载卡/富预览所需的
  // 读取改走 ref(与本文件既有 isStreamingCodeRef 同型):StableBlock 在 stable 非空时
  // 挂载(P3 #35 切分门,现已跨 isStreaming 翻转保持结构);流式时该路径 a 组件读到的
  // ref 为 true(整体仍在写),完成翻转时 ref 已随末块闭合转 false ⇒ 代码块自然升级完成态;
  // 非稳定路径每次随父渲染 pass,ref 在渲染前已更新为当前值 ⇒
  // "PDF/CSV 流式中渲染下载卡,完成后升级富预览"(P3 #32)行为逐字不变。
  const isStreamingRef = React.useRef(isStreaming)
  isStreamingRef.current = isStreaming
  // 仿生阅读偏好:变化时重建 components(一次性重解析),其余渲染路径不变。
  // 走 resolved 配置 ⇒ 工作区覆盖开启时也能生效。
  const { bionicReading } = useResolvedAppearanceConfig()
  const parseContent = React.useMemo(() => {
    const healed = healIncompleteMarkdown(throttledContent)
    isStreamingCodeRef.current = healed.fenceHealed
    // ⑦ 簿籍侧输入:在写尾块的开栏行号 + "本会话出现过未闭合围栏"闸。
    // ref 写入对同一 throttledContent 幂等(与上方 G-737 ref 同型),双调用评估无碍。
    streamingFenceBodyRef.current = healed.fenceHealed ? lastOpenFenceBody(throttledContent) : null
    if (healed.fenceHealed) sessionStreamedRef.current = true
    return healed.healed
  }, [throttledContent])

  // components memo:无依赖(主题感知在 ThemedCodeBlock 内部 useTheme 处理)
  const components = React.useMemo<Components>(
    () => ({
      code({ className, children, ...props }) {
        // 行内 code:`xxx` 不带 language- class,直接渲染
        // 块级 code:```lang\nxxx``` 带 language-xxx class,父级 <pre> 由我们接管
        const match = /language-(\w+)/.exec(className ?? '')
        const lang = match?.[1]
        const codeText = String(children ?? '').replace(/\n$/, '')

        // 块级代码:有 language-xxx 或多行 code → 用 CodeBlock 渲染
        if (lang || codeText.includes('\n')) {
          const streamingCode = isStreamingCodeRef.current
          // 档⑧:"在写"逐块化 —— 块体与最后开栏围栏的内容等值才是正在写的那块,
          // 其余已闭围栏当拍进完成外观(动作按钮/折叠态不再干等整实例翻转);
          // 粗判为奇但切不出发栏体(行内 ``` 噪声)⇒ 无从识别,回落旧粗判,失效方向不劣化。
          const writingBody = streamingFenceBodyRef.current
          // 比对双侧尾 \n 归一(与 lastOpenFenceBody 同一规则;displayCode 用原 codeText)
          const isWritingCode =
            streamingCode &&
            (writingBody === null ||
              codeText.replace(/\n+$/, '') === writingBody.replace(/\n+$/, ''))
          // ⑦:在写尾块不入簿(中间态前缀不是"完成过"的事实);携带 = 本会话见过未闭合围栏
          // ∧ 文本已入簿 ⇒ 晋升新实例不把折叠滚回复位。判序先记后判(闭合与下栏开挤同一拍,
          // 首拍即晋升拍,先判会空塌一次)。
          if (!isWritingCode) noteStreamedCodeText(streamedCodeTextsRef.current, codeText)
          return (
            <ThemedCodeBlock
              language={lang}
              code={codeText}
              isStreaming={isWritingCode}
              collapseLines={collapseLines}
              preserveExpanded={
                sessionStreamedRef.current && streamedCodeTextsRef.current.has(codeText)
              }
            />
          )
        }

        // 行内 code:命中本轮产出/交付路径时变成可点文件引用(歧义/未知保持普通 code)
        const mention = fileMentionRef.current?.resolve(codeText)
        if (mention) {
          return (
            <Tooltip content={mention.path}>
              <Button
                size="auto"
                variant="bare"
                type="button"
                data-testid="inline-file-mention"
                onClick={() => fileMentionRef.current?.open(mention.path)}
                className="bg-muted-soft px-1.5 py-0.5 font-mono text-[0.85em] underline decoration-dotted underline-offset-2 hover:bg-muted"
              >
                {children}
              </Button>
            </Tooltip>
          )
        }

        // 行内 code
        return (
          <code
            className="rounded-md bg-muted-soft px-1.5 py-0.5 font-mono text-[0.85em]"
            {...props}
          >
            {children}
          </code>
        )
      },
      // pre 包装:react-markdown 默认 <pre><code>,我们已经把 code 替换为 CodeBlock,
      // 这里让 pre 直接渲染 children(避免双重 pre 嵌套)
      pre({ children }) {
        return <>{children}</>
      },
      img({ src, alt }) {
        return <MarkdownImage src={typeof src === 'string' ? src : undefined} alt={alt} />
      },
      video({ src }) {
        return <MarkdownVideo src={typeof src === 'string' ? src : undefined} />
      },
      a({ href, children }) {
        return (
          <MarkdownLink href={href} isStreaming={isStreamingRef.current}>
            {children}
          </MarkdownLink>
        )
      },
      // 表格:G-824 抽出 MarkdownTableBlock(工具栏 + 横向滚动容器 + 真实 <table> ref)。
      // 表格节点之外一字未动,流式切分与 memo deps 不碰。
      table({ children }) {
        return <MarkdownTableBlock>{children}</MarkdownTableBlock>
      },
      thead({ children }) {
        return <thead className="bg-muted">{children}</thead>
      },
      th({ children }) {
        return (
          <th className="border border-line-container px-3 py-1.5 text-left font-medium">
            {bionicizeChildren(children, bionicReading)}
          </th>
        )
      },
      td({ children }) {
        return (
          <td className="border border-line-container px-3 py-1.5">
            {bionicizeChildren(children, bionicReading)}
          </td>
        )
      },
      // 分隔线:已移除,不需要
      hr() {
        return null
      },
      // 删除线:GFM ~~text~~
      del({ children }) {
        return <del className="text-muted-foreground line-through">{children}</del>
      },
      // 任务列表 checkbox:GFM - [ ] / - [x]
      input({ checked, ...props }) {
        // 仅处理 checkbox(其他 input 透传)
        if (props.type !== 'checkbox' && checked === undefined) {
          return <Input {...props} />
        }
        return (
          <Checkbox
            checked={Boolean(checked)}
            disabled
            className="mr-1.5 h-3.5 w-3.5 rounded-md align-middle"
            aria-label={checked ? tA11y('taskCompleted') : tA11y('taskIncomplete')}
          />
        )
      },
      // 列表项:任务列表的 li 需要去掉默认 list-style(因为前面有 checkbox)
      li({ children, ...props }) {
        // GFM 任务列表:li 内首元素是 checkbox input
        const firstChild = Array.isArray(children) ? children[0] : children
        const isTaskItem =
          React.isValidElement(firstChild) &&
          ((firstChild as React.ReactElement<{ type?: string }>).props?.type === 'checkbox' ||
            (firstChild.type as unknown) === Checkbox)
        return (
          <li
            className={cn('my-0', isTaskItem && 'list-none')}
            {...(props as React.LiHTMLAttributes<HTMLLIElement>)}
          >
            {bionicizeChildren(children, bionicReading)}
          </li>
        )
      },
      blockquote({ children }) {
        return (
          <blockquote className="my-0 border-l-2 border-line-container pl-3 text-muted-foreground italic">
            {bionicizeChildren(children, bionicReading)}
          </blockquote>
        )
      },
      // 标题样式(2026-11-15):改用 em 倍率而非 text-* 固定档位,
      // 让「AI 对话字号」把标题/正文/表格一起等比缩放(1x 时数值与原档位一致:
      // 24/20/18/16/14/14px ÷ 15px 基准)。
      h1({ children }) {
        return <h1 className="my-0 text-[1.6em] font-semibold">{children}</h1>
      },
      h2({ children }) {
        return <h2 className="my-0 text-[1.33em] font-semibold">{children}</h2>
      },
      h3({ children }) {
        return <h3 className="my-0 text-[1.2em] font-semibold">{children}</h3>
      },
      h4({ children }) {
        return <h4 className="my-0 text-[1.07em] font-semibold">{children}</h4>
      },
      h5({ children }) {
        return <h5 className="my-0 text-[0.93em] font-semibold">{children}</h5>
      },
      h6({ children }) {
        return <h6 className="my-0 text-[0.93em] font-medium">{children}</h6>
      },
      p({ children }) {
        // 过滤掉由 markdown 多余空行产生的空段落(<br>)和纯空白段落
        const childrenArray = React.Children.toArray(children)
        const hasRealContent = childrenArray.some((child) => {
          if (typeof child === 'string') return child.trim().length > 0
          if (typeof child === 'number') return true
          // <br> 视为空内容(由 markdown 多余空行产生)
          if (React.isValidElement(child) && child.type === 'br') return false
          return true // 其他 React 元素(如 strong、em、code、a)视为有效内容
        })
        if (!hasRealContent) return null
        return <p className="my-0 leading-relaxed">{bionicizeChildren(children, bionicReading)}</p>
      },
      ul({ children }) {
        return <ul className="my-0 list-disc space-y-1 pl-6">{children}</ul>
      },
      ol({ children }) {
        return <ol className="my-0 list-decimal space-y-1 pl-6">{children}</ol>
      },
      strong({ children }) {
        return <strong className="font-semibold">{children}</strong>
      },
      em({ children }) {
        return <em>{children}</em>
      },
    }),
    // 2026-08-16 修复:code 组件内部使用 collapseLines(透传给 ThemedCodeBlock),
    // 此前 deps 为空导致闭包捕获旧值,代码折叠行数变化不生效。
    // P3 #32:a 组件透传 isStreaming(PDF/CSV 流式中渲染下载卡,完成后升级富预览)。
    // G-737(2026-09-28):isStreaming **移出 deps** —— 解析模式不得进入渲染器身份,
    // 否则它一翻 components 新引用 ⇒ StableBlock memo 失效、冻结前缀整段重 parse。
    // a 组件改读 isStreamingRef(渲染 pass 前已同步),语义不变、身份不再抖动。
    [collapseLines, bionicReading, tA11y],
  )

  // P3 #35(2026-09-16 立):稳定段/活跃段切分。
  // 流式纯追加 → 前缀冻结:splitMarkdownStable 在最后一个安全块边界(围栏外空行、
  // 非列表延续)切一刀;stable 用 memo 缓存跳过 parse,每 tick 只解析 active。
  // 2026-10-28 观感档⑥:「完成瞬间 active→stable 重排」根因修复——
  // 原实现 isStreaming=false 时强制不切分(stable=''、active=全文),渲染子节点从
  // [StableBlock, Active] 塌成 [ReactMarkdown(全文)],React 只能卸载旧子树、重建整棵
  // ⇒ 用户看到围栏闭合「跳一下」。改为**始终切分**(短内容/无安全切点由 split 内部
  // 返回 stable='' 兜底),翻转前后 content 不变 ⇒ 子节点结构恒定 ⇒ StableBlock memo
  // 命中不重渲染、Active 内容亦不变 ⇒ 零重排。代码块变实/运行按钮等「完成态」由
  // 档⑦/⑧ 起的"在写"逐块判定驱动,不再整实例一个粗判位。
  // 2026-10-29 流式观感档⑦:同区第二刀 —— 上面那格只钉住了「完成翻转」;真身还在
  // 「流式中途晋升」这格:splitStart 前进把写完的围栏块晋入 stable 前缀时,块要跨
  // ReactMarkdown 双树迁居。v10 不给块级子节点注入位置键(实测 lib/index.js,只过
  // URL 属性名),树间无节点迁移、同 index 异 type ⇒ 前缀重排处整列卸载重挂。段落重挂
  // =原位换字无手感;代码块重挂则折叠 useState 复位、新实例挂载即 collapsed=true
  // (观感档③ 保持展开沿变设计够不到"重挂载即全新实例")⇒「闭合跳一下」=刚写完的
  // 代码块瞬间塌回 collapseLines 行。修在渲染层、切分判据零改动:实例级登记簿
  // noteStreamedCodeText(先记后判;在写尾块与从未见过未闭合围栏的整段重载都不移交),
  // 晋升新实例凭簿中已有文本领 preserveExpanded 直接展开挂载。历史重载默认折叠设计逐字不变。
  // splitMarkdownStable / P3 #35 切分规则一字未动 —— 副作用面零外溢。
  // 同区两档补刀(2026-10-29 收口,切分判据依旧一字未动):
  // ⑧ 逐块化"在写"判定:code() 拿块体与"最后一个开栏围栏内容"等值比对,写完未退尾的块
  //   当拍进完成外观(按钮/折叠态不再等整实例翻粗判位)。判据材料本是 ⑦ 尾块排除一格,
  //   顺带修掉 ⑦ 初版跨树行号错位之患(node.position 行号相对各树自己的切片,全局比较是
  //   半真半假的巧合);粗判奇而切不出发栏体 ⇒ 回落旧粗判,等值误判窗口(尾块内容与更早
  //   某块全文重复)最坏=旧粗判行为,失效方向从不"提前开闸"。
  // ⑨ mermaid 重挂闪一拍:MermaidDiagram.tsx 把 renderedKeyRef 升级为模块级"已成功的
  //   消毒后 SVG 缓存 + 同键并发合流",晋升重挂实例首帧同步取图,占位闪烁与二次全量布局
  //   一并退役;容量/失效/主题隔离规则见该文件头注。
  // ⑩ 闭合沿变的一帧折叠闪位(2026-10-29 e2e 像素守门现形,jsdom 恒不可见):
  //   isStreaming prop 翻 false 那一拍 collapsed state 还是挂载旧值 true,档③ 的
  //   setCollapsed(false) 在 effect(paint 后)才落地 → 中间一帧按折叠态渲染(实测 302→99→302)。
  //   修在 CodeBlockImpl:未亲手点过折叠钮期间,展开判定由 collapsed ∪ preserveExpanded 事实
  //   并集决定(effectiveCollapsed);用户一旦操作立即接管。权威回归 = e2e/streaming-lifecycle
  //   逐帧高度单调判据;jsdom 侧另钉"用户意志接管"与"carry 优先"两型。
  // 2026-11-15 流式优化:stable 引用稳定化。
  // splitMarkdownStable 每帧返回新字符串引用(即使切点未前进、stable 内容逐字节相同),
  // 导致下游 splitMarkdownBlocks + collectSafeCutPoints + judgeBlockStability 每帧全量重扫,
  // 且 slice 出的每个 block 字符串引用也每帧变 ⇒ StableBlock 的 React.memo 不命中、每帧重 parse。
  // 实测:稳定前缀在长回答里占正文 90%+,切点一旦落地便永不再动 ⇒ 这段重扫是纯浪费。
  // 修法:记住上一帧 stable,新结果若与旧值内容相同(=== 值比较)则复用旧引用,
  // 让 renderBlocks 的 useMemo [stable] 依赖不变 ⇒ blocks 数组与每块字符串引用恒定 ⇒ memo 全部命中。
  const stableRef = React.useRef('')
  const { stable, active } = React.useMemo(() => {
    const result = splitMarkdownStable(parseContent)
    // 切点未前进 ⇒ result.stable 与 stableRef.current 内容逐字节相同 ⇒ 复用旧引用。
    // 切点前进或首次切分 ⇒ 内容变长 ⇒ 返回新引用(合法新前缀,下游重算一次)。
    if (result.stable === stableRef.current) {
      return { stable: stableRef.current, active: result.active }
    }
    stableRef.current = result.stable
    return result
  }, [parseContent])

  // 2026-10-30 块级增量渲染:stable 前缀按全部安全切点拆成有序块,每块一个 StableBlock。
  // 切点只会向后追加(流式纯追加 ⇒ 已落地切点不移动)⇒ 前缀块 content 字符串恒等,
  // StableBlock memo 命中、整块跳过 parse;新内容只落在最后一块与 active。
  // key 用序号:块的"身份"就是它在切点序列里的位置,前缀块内容不会变。
  // 其余一律不动:active 仍整段渲染(含在写代码块判定)、components 依赖仍只有
  // collapseLines、throttle 与 parseContent 的虚拟闭合逻辑原样。
  //
  // 2026-10-29 补:上面那句"切点只会向后追加"此前是**假设**,不是判据 —— 实测会破
  // (列表标记逐字符到达时块边界回退,见 judgeBlockStability 头注)。现在每拍都用
  // judgeBlockStability 对账,并把结果喂给 key:
  //   · 边界稳定(常态)⇒ 序号 key 原样,前缀块 memo 命中;
  //   · 边界漂移(判据兜住的异常型)⇒ epoch 自增,整列 key 换组强制重挂。
  //     漂移时前缀块内容已错位,**必须**重挂才正确;有了这道闸,漂移至少不会以
  //     "React 按旧下标复用错节点、界面出现张冠李戴的段落"这种最难归因的形态出现。
  // 判据本身在 lib 层(纯函数、可单测),这里只做接线与告警,不复算任何判据(§0.6)。
  const blockLedgerRef = React.useRef<{
    source: string
    blocks: readonly string[]
    epoch: number
  }>({ source: '', blocks: [], epoch: 0 })

  const renderBlocks = React.useMemo(() => {
    if (!stable) {
      blockLedgerRef.current = { source: '', blocks: [], epoch: blockLedgerRef.current.epoch }
      return [] as readonly string[]
    }
    const { blocks } = splitMarkdownBlocks(stable)
    const ledger = blockLedgerRef.current
    const v = judgeBlockStability({
      previousBlocks: ledger.blocks,
      previousSource: ledger.source,
      source: stable,
      nextBlocks: blocks,
    })
    if (v.splitEnabled) {
      // 首次开启切分(上一拍单块即全文):可预期的一次性重建,内容刚过门槛,代价可忽略。
      // 不告警、不换 epoch —— 它不是边界回退,分型与处置都必须与回退分开。
      blockLedgerRef.current = { source: stable, blocks, epoch: ledger.epoch }
      return blocks
    }
    if (v.appendOnly && !v.stable) {
      // 边界回退:本仓"失效方向必须响"纪律 —— 不静默修,点名下标后强制重挂。
      const epoch = ledger.epoch + 1
      blockLedgerRef.current = { source: stable, blocks, epoch }
      console.warn(
        `[markdown-stream] 块边界回退 block=${String(v.firstDriftIndex)} prev=${String(ledger.blocks.length)} next=${String(blocks.length)} epoch=${String(epoch)}`,
      )
      return blocks
    }
    if (!v.appendOnly) {
      // 非纯追加(stable 自身被改写,如上级回退/重放/编辑后重生成)。
      //
      // 2026-10-29 补(真浏览器验证发现的结构性缺口):这一型此前**既不告警也不换 epoch**
      // —— 判据把"上游改写"合法地归为不可判(`appendOnly: false`),但调用方只覆盖了
      // `appendOnly && !stable` 那一支,于是非追加时沿用旧 epoch 静默更新账本。
      // 后果不是"判错",而是**该重挂的时候没重挂**:块内容已整体换过,序号 key 却不变,
      // React 按旧下标复用节点 —— 段落张冠李戴、代码块折叠态与 mermaid 渲染结果串到新内容上。
      //
      // 处置:不可判 ≠ 可沿用。内容身份变了就必须换 epoch(结构性保险,不依赖判据判出漂移);
      // 同时告警,因为"stable 回退"本身在纯追加流里不该发生,出现即值得看一眼。
      const epoch = ledger.epoch + 1
      blockLedgerRef.current = { source: stable, blocks, epoch }
      console.warn(
        `[markdown-stream] stable 非纯追加(上游改写)prev=${String(ledger.source.length)} next=${String(stable.length)} epoch=${String(epoch)}`,
      )
      return blocks
    }
    blockLedgerRef.current = { source: stable, blocks, epoch: ledger.epoch }
    return blocks
  }, [stable])

  const blockKeyPrefix = `b${blockLedgerRef.current.epoch}`

  // 2026-10-29(遵循统一工程规范):静态长文档块级虚拟化。
  //
  // 判据住在 `lib/markdown-block-window.ts`(纯函数,17 例钉住六条让位分支与偏移拼装),
  // 本处只做两件事:**量几何**、**接线**。
  //
  // 为什么允许"部分实测":窗口化天生只挂一部分块,其余块永远量不到。若要求全量
  // 实测才算得出窗口,判据就死锁(不挂 ⇒ 量不到 ⇒ 不挂)。所以走
  // `buildStaticBlockOffsets`:挂过的块用实测值,没挂过的用"已测块均值"估计,
  // 每次重算都会被新实测值修正(Qoder 的 estimateSize + 测量回填同型)。
  //
  // 三个格:`measuredHeights`(逐块实测值,state 而非 ref —— 窗口重算必须真正依赖它,
  // 用 ref 就得靠一个人造的版本号去触发重算,`useMemo` 的依赖会变成假依赖)、
  // `containerRef` 本消息坐标系原点、`viewportHeight` 视口高。
  //
  // 失效方向恒为"不优化":量不到几何(resolveStaticBlockWindow 六条让位判据任一命中)
  // ⇒ 全量挂载,与优化前同形。**绝不**退化成"挂空"(正文消失比卡顿严重得多)。
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const [measuredHeights, setMeasuredHeights] = React.useState<readonly number[]>([])
  const [viewportHeight, setViewportHeight] = React.useState(0)

  // `active` 必须计入块数:流式结束后 `splitMarkdownStable` 仍可能留下非空 active
  // (末个安全切点之后的那段永远不会进 stable)。漏算它,窗口就会把正文尾巴当占位
  // 隐藏 —— 那是丢内容,不是优化。
  const virtualBlockCount = renderBlocks.length + (active.trim() ? 1 : 0)
  const virtualizable: boolean =
    !isStreaming &&
    virtualBlockCount >= STATIC_BLOCK_VIRTUALIZE_MIN_BLOCKS &&
    parseContent.length >= STATIC_BLOCK_VIRTUALIZE_MIN_CHARS

  // 滚动与视口:监听最近的滚动祖先(消息列表容器),只把**视口高度**落进 state
  // (相对位移必须渲染时刻现读 rect,缓存会随容器滚动过期)。
  // 不用 IntersectionObserver 逐块判:块数可能上百,观察器本身的开销就抵掉收益。
  React.useEffect(() => {
    if (!virtualizable) return
    const root = containerRef.current
    if (!root) return
    let scroller: HTMLElement | null = root.parentElement
    while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) {
      scroller = scroller.parentElement
    }
    const update = (): void => {
      const next = scroller ? scroller.clientHeight : window.innerHeight
      setViewportHeight((prev) => (prev === next ? prev : next))
    }
    const target: HTMLElement | Window = scroller ?? window
    target.addEventListener('scroll', update, { passive: true })
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    ro?.observe(root)
    if (scroller) ro?.observe(scroller)
    // 首帧同步量一次:scroll 事件在初始位置不会触发,不量就会以 0 视口进入判据
    // ⇒ 恒命中 `viewport-unknown` ⇒ 虚拟化永远不生效(判据存在但沉默,正是本票要修的那型)。
    setViewportHeight(scroller ? scroller.clientHeight : window.innerHeight)
    return () => {
      target.removeEventListener('scroll', update)
      ro?.disconnect()
    }
  }, [virtualizable])

  const blockWindow = React.useMemo(() => {
    const { offsets } = buildStaticBlockOffsets({
      blockCount: virtualBlockCount,
      measured: measuredHeights,
    })
    // 视口坐标系:用 getBoundingClientRect 现读"本组件顶边离滚动视口上沿多远"。
    // 滚动容器不可得时取 0 —— 那时 `viewportHeight` 也来自 window,语义一致。
    let scrollTop = 0
    const root = containerRef.current
    if (root) {
      let scroller: HTMLElement | null = root.parentElement
      while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) {
        scroller = scroller.parentElement
      }
      if (scroller) {
        scrollTop = Math.max(
          0,
          scroller.getBoundingClientRect().top - root.getBoundingClientRect().top,
        )
      }
    }
    return resolveStaticBlockWindow({
      blockCount: virtualBlockCount,
      totalChars: parseContent.length,
      // prop 是可选(`boolean | undefined`),判据层要求严格布尔:undefined 语义
      // 等同"非流式"(与 `virtualizable` 的 `!isStreaming` 同口径),显式归一。
      isStreaming: isStreaming === true,
      offsets,
      scrollTop,
      viewportHeight,
      overscan: STATIC_BLOCK_OVERSCAN,
    })
  }, [virtualBlockCount, parseContent.length, isStreaming, viewportHeight, measuredHeights])

  // 逐块测高:一次布局读回填实测值。**必须排在 `blockWindow` 之后**(依赖它定窗口边界;
  // 放到前面就是 TDZ —— 实测过 28 例整批 `Cannot access 'blockWindow' before initialization`)。
  //
  // 依赖含 `blockWindow.start/end`:测高的目的就是"补上窗口内还没量过的块",
  // 所以窗口一变就量一轮。量到新值 ⇒ `measuredHeights` 变 ⇒ 窗口按新几何重算 ⇒
  // 若窗口又挪了就再量一轮。这条链**结构上收敛**:每轮至少把一个块从"估计"变成
  // "实测",块总数有限;且只有实测值与已有值差 > 0.5px 才写 state,几何稳定后自然停住。
  React.useLayoutEffect(() => {
    if (!virtualizable) {
      // 退出虚拟化(重新流式/内容变短)⇒ 实测值作废,别把旧几何带进下一次
      setMeasuredHeights((prev) => (prev.length === 0 ? prev : []))
      return
    }
    const root = containerRef.current
    if (!root) return
    const nodes = root.querySelectorAll<HTMLElement>('[data-markdown-block]')
    let next: number[] | null = null
    nodes.forEach((node) => {
      const index = Number(node.dataset.markdownBlockIndex)
      if (!Number.isInteger(index) || index < 0) return
      const h = node.getBoundingClientRect().height
      if (!(h > 0)) return
      const current = (next ?? measuredHeights)[index]
      if (Math.abs(h - (current ?? -1)) > 0.5) {
        next ??= measuredHeights.slice()
        next[index] = h
      }
    })
    if (next) setMeasuredHeights(next)
  }, [virtualizable, measuredHeights, blockWindow.start, blockWindow.end])

  // 挂载区按"块身份"取:前 renderBlocks.length 个是 stable 块,最后一个(若存在)是 active。
  // `tailMounted` 为 true 时 active 在窗口内,必须**排在下方占位之前** —— 否则占位会把
  // 正文尾巴推走(视觉上像"回答被截断",而数据是全的)。
  const tailMounted = blockWindow.enabled && blockWindow.end >= renderBlocks.length
  const stableSlice = React.useMemo(
    () => sliceBlocksForWindow(renderBlocks, blockWindow),
    [renderBlocks, blockWindow],
  )

  return (
    // 2026-08-02:AI 对话正文 14px → 15px(text-size-strong),用户反馈"太大了 小点"
    // 2026-10-28 观感档⑤:流式光标改 CSS ::after 内联尾随(stream-caret-host,定义在
    // animations.css)——旧 DOM span 挂在容器末尾,块级输出断行让它悬在下一行行首;
    // 现光标作为最后一个块元素的行内子盒,真·跟在末字符后。DOM 不再渲染 caret 节点。
    // 2026-11-16:移除 !space-y-0 —— 它用 !important 把除末位外所有直接子块的
    // margin-block 归零,代码块 my-6 / 表格 my-2 的间距全部失效(用户反馈"间距根本没有")。
    // 各块自身已有 my-0 兜底,不需要这层强制归零。
    <div
      ref={containerRef}
      className={cn('!m-0 !p-0 text-size-strong', isStreaming && 'stream-caret-host')}
      style={{
        fontSize:
          'calc(var(--text-strong) * var(--chat-font-scale, 1) * var(--message-font-multiplier, 1))',
        lineHeight: 'var(--message-line-height, var(--chat-line-height, 1.65))',
        letterSpacing: 'var(--message-letter-spacing, var(--chat-letter-spacing, normal))',
        fontFamily: 'var(--message-font-family, inherit)',
      }}
      data-testid="markdown-stream"
      data-markdown-virtualized={blockWindow.enabled ? 'true' : undefined}
    >
      {stable ? (
        <>
          {/* 稳定前缀:按块冻结,各块 memo 命中时零 parse(每帧只重解析最后一块)。
              key 前缀随边界漂移 epoch 变 —— 漂移时强制整列重挂(见 renderBlocks 注记)。

              2026-10-29 块级虚拟化(对齐统一规范):`blockWindow.enabled` 时只挂
              窗口内的块,上下各用一个 `data-markdown-block-placeholder` 占位块把总高
              撑住(滚动条长度不变、锚点位置不变)。占位高度来自实测/估计偏移表,不用
              `contain-intrinsic-size`(G-828 明令禁止恢复)。
              `data-markdown-block` + `data-markdown-block-index` 是**测高入口**
              (见上方 layoutEffect),全量挂载时也在 —— 这样"流式结束那一刻"已有几何,
              不会先闪一帧全量再收缩。 */}
          {blockWindow.enabled ? (
            <>
              {/* 虚拟化档:窗口内块各带测高属性(见上方 layoutEffect),窗口外只用
                  占位块撑高。key 跟**块身份**(全局下标)走 —— 窗口一移若按新下标复用
                  节点,代码块折叠态/mermaid 渲染结果会串位(与档⑦ 同一型)。 */}
              {blockWindow.paddingTop > 0 && (
                <div
                  aria-hidden
                  data-markdown-block-placeholder="above"
                  style={{ height: blockWindow.paddingTop }}
                />
              )}
              {stableSlice.mounted.map((block, index) => {
                const globalIndex = stableSlice.above + index
                return (
                  <div
                    key={`${blockKeyPrefix}-block-${globalIndex}`}
                    data-markdown-block=""
                    data-markdown-block-index={globalIndex}
                  >
                    <StableBlock
                      content={block}
                      components={components}
                      rehypePlugins={rehypePlugins}
                    />
                  </div>
                )
              })}
              {/* active 尾巴只在"落在窗口内"时挂 —— 否则整段正文尾巴会被下方占位块
                  挡在后面(视觉上像回答被截断,而数据是全的)。 */}
              {tailMounted && (
                <div data-markdown-block="" data-markdown-block-index={renderBlocks.length}>
                  <ActiveBlock
                    content={active}
                    components={components}
                    rehypePlugins={rehypePlugins}
                  />
                </div>
              )}
              {blockWindow.paddingBottom > 0 && (
                <div
                  aria-hidden
                  data-markdown-block-placeholder="below"
                  style={{ height: blockWindow.paddingBottom }}
                />
              )}
            </>
          ) : (
            <>
              {/* 非虚拟化档:与优化前**逐字节同形**(StableBlock 直接是子节点,
                  active 不套壳)—— 失效方向是"退回旧路径",不是"旧路径也改一点"。 */}
              {renderBlocks.map((block, index) => (
                <StableBlock
                  key={`${blockKeyPrefix}-block-${index}`}
                  content={block}
                  components={components}
                  rehypePlugins={rehypePlugins}
                />
              ))}
              <ActiveBlock content={active} components={components} rehypePlugins={rehypePlugins} />
            </>
          )}
        </>
      ) : (
        <ReactMarkdown
          remarkPlugins={STREAM_REMARK_PLUGINS}
          rehypePlugins={rehypePlugins}
          components={components}
        >
          {active}
        </ReactMarkdown>
      )}
    </div>
  )
}

export const MarkdownStream = React.memo(MarkdownStreamImpl)
export default MarkdownStream
