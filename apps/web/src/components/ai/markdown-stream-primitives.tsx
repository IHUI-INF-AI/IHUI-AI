// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { streamKindIcon } from '@/components/chat/stream/stream-ui'
import { type Options } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import { remarkTrimCjkAutolink } from '@/lib/markdown-autolink-cjk'
import oneDark from 'react-syntax-highlighter/dist/esm/styles/prism/one-dark'
import oneLight from 'react-syntax-highlighter/dist/esm/styles/prism/one-light'
import type { Prism as PrismType } from 'react-syntax-highlighter'

export const CodeBlockIcon = streamKindIcon('code')

// 移除主题中的 background / backgroundColor,避免每行被主题样式强制染色
export function stripBackground(
  style: Record<string, React.CSSProperties>,
): Record<string, React.CSSProperties> {
  const next: Record<string, React.CSSProperties> = {}
  for (const key of Object.keys(style)) {
    const value = style[key]
    if (value && typeof value === 'object') {
      const {
        background: _background,
        backgroundColor: _backgroundColor,
        ...rest
      } = value as React.CSSProperties
      next[key] = { ...rest, background: 'transparent', backgroundColor: 'transparent' }
      continue
    }
    next[key] = value as unknown as React.CSSProperties
  }
  return next
}

export const ONE_DARK = stripBackground(oneDark)
export const ONE_LIGHT = stripBackground(oneLight)

// 流式正文三处 ReactMarkdown 共享同一份插件引用,避免每帧新建数组触发重解析。
export const STREAM_REMARK_PLUGINS: NonNullable<Options['remarkPlugins']> = [
  [remarkGfm, { singleTilde: false }],
  remarkMath,
  remarkTrimCjkAutolink,
]

// MermaidDiagram 仅在客户端加载,不影响首屏 bundle
export const MermaidDiagram = dynamic(() => import('@/components/media/MermaidDiagram'), {
  ssr: false,
  loading: () => <div className="animate-pulse text-label text-muted-foreground">…</div>,
})

// 语法高亮组件懒加载,避免首屏 bundle 过大
export type PrismComponent = typeof PrismType
// 2026-12-17 对标 Chrome:Prism 全量版经 refractor/all 打包全部 300+ 语言;
// 改走 prism-light 只注册常用语言(code-highlighter-light.ts),首条代码块分包大幅瘦身。
export const SyntaxHighlighter = dynamic(
  (): Promise<PrismComponent> =>
    import('@/components/ai/code-highlighter-light').then(
      (m) => m.default as unknown as PrismComponent,
    ),
  {
    ssr: false,
    loading: () => null,
  },
)

// 2026-12-17 对标 Chrome(首屏瘦身):统一文件预览栈(FilePreview / PDF.js 运行时 /
// Office 转换 / 三维查看器)只会在消息里真出现可预览附件时用到,不再静态挂进
// GlobalShell → AISidePanel → MarkdownStream 的全局初始模块图。动态 import 仍直连
// 唯一统一派发器 UniversalFilePreview,不另起预览实现。
export const UniversalFilePreview = dynamic(
  () => import('@/components/media/universal-file-preview').then((m) => m.UniversalFilePreview),
  {
    ssr: false,
    loading: () => <div className="my-2 h-16 animate-pulse rounded-md bg-muted/30" aria-hidden />,
  },
)
