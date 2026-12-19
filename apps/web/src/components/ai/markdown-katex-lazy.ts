// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * KaTeX 公式插件按需加载(2026-12-17 对标 Chrome 首屏提速):
 * rehype-katex 连同 katex 主包约 258KB,旧实现静态 import 进 markdown-stream,
 * 于是所有页面首屏都要下载/解析这份「绝大多数消息里根本没有公式」的代码。
 * 这里改成只在内容疑似含数学公式时才动态 import('rehype-katex'),加载完通过
 * useSyncExternalStore 通知已挂载正文重渲染;普通对话全程不下载这块代码。
 * 加载前 remark-math 节点会降级为 <code class="language-math"> 文本,不丢内容。
 */
import * as React from 'react'
import type { Options } from 'react-markdown'
import { subscribeListener } from '@ihui/shared/utils/listener-set'

type RehypePlugins = NonNullable<Options['rehypePlugins']>

let loadedPlugins: RehypePlugins | null = null
let loadPromise: Promise<void> | null = null
const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  return subscribeListener(listeners, listener)
}

function getSnapshot(): RehypePlugins | null {
  return loadedPlugins
}

function getServerSnapshot(): RehypePlugins | null {
  return null
}

export function loadRehypeKatexOnce(): void {
  if (loadedPlugins || loadPromise) return
  loadPromise = import('rehype-katex')
    .then((mod) => {
      loadedPlugins = [[mod.default, { throwOnError: false, output: 'html' }]] as RehypePlugins
      for (const listener of Array.from(listeners)) listener()
    })
    .catch(() => {
      // 网络/分包失败时保持降级文本,下次内容变化再尝试
      loadPromise = null
    })
}

/** 判断 markdown 是否含数学公式(避免金额里的单个 $ 误触发 258KB 分包加载) */
export function hasMarkdownMath(content: string): boolean {
  if (!content) return false
  if (
    content.includes('$$') ||
    content.includes('\\(') ||
    content.includes('\\[') ||
    content.includes('\\begin{')
  ) {
    return true
  }
  // 行内 $...$:与 remark-math 同口径 —— 开头 $ 后不能紧跟空白,结尾 $ 前不能是空白字符
  let i = content.indexOf('$')
  while (i !== -1) {
    const next = content[i + 1]
    if (next && !/\s/.test(next)) {
      let j = i + 1
      while (j < content.length) {
        j = content.indexOf('$', j)
        if (j === -1) break
        const prev = content[j - 1]
        const after = content[j + 1]
        if (prev && !/\s/.test(prev) && after !== '$') return true
        j += 1
      }
    }
    i = content.indexOf('$', i + 1)
  }
  return false
}

export function useMarkdownRehypePlugins(hasMath: boolean): RehypePlugins | undefined {
  const plugins = React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  React.useEffect(() => {
    if (hasMath) loadRehypeKatexOnce()
  }, [hasMath])
  return plugins ?? undefined
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
