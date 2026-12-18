// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


'use client'

import * as React from 'react'
import { Check, Copy } from 'lucide-react'
import { fetchApi } from '@/lib/api'
import { Button } from '@ihui/ui-react'

export interface DocItem {
  id: string
  title: string
  description: string
  excerpt: string
  category: string
  format: DocumentFormat
  url: string
  updatedAt: string
}

/** 旧版 API 还会带 format;新契约只带 markdown。滚动发布期两者都认。 */
export interface DocApiItem extends Omit<DocItem, 'format'> {
  markdown?: boolean
  format?: DocumentFormat
}

export async function fetchDocs(): Promise<DocItem[]> {
  const res = await fetchApi<DocApiItem[]>('/api/feature-center/documents')
  if (!res.success) throw new Error(res.error)
  return res.data.map(({ markdown, format, ...rest }) => ({
    ...rest,
    // 展示档只由 Web 唯一判型表算;旧响应的 format 仅用于识别 Markdown 正文。
    format:
      markdown || format === 'markdown'
        ? 'markdown'
        : documentFormatOf(rest.description || rest.url),
  }))
}

// 分类英文 key → 中文显示映射(与后端 deriveCategory() 输出对齐)
export const CATEGORY_LABELS: Record<string, string> = {
  api: 'API 参考',
  sdk: 'SDK',
  integration: '集成',
  'incentive-program': '激励计划',
  development: '开发',
  'getting-started': '入门',
  'user-feature': '功能',
  user: '用户',
  guide: '指南',
  enterprise: '企业服务',
  faq: 'FAQ',
  'best-practice': '最佳实践',
  changelog: '更新日志',
}

// format → 显示标签
export const FORMAT_LABELS: Record<string, string> = {
  markdown: 'Markdown',
  pdf: 'PDF',
  office: 'Office',
  delimited: '表格',
  text: '文本',
  image: '图片',
  audio: '音频',
  video: '视频',
  three: '3D',
  download: '文件',
  html: 'HTML',
}

// format → 徽章配色(只做视觉分组,不影响判型与渲染)
export const FORMAT_BADGE_CLASS: Record<string, string> = {
  markdown: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
  pdf: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
  office: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  delimited: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  text: 'bg-slate-500/10 text-slate-600 dark:text-slate-300',
  image: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
  audio: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400',
  video: 'bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400',
  three: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
  download: 'bg-muted text-muted-foreground',
}

// TOC 标题项
export interface TocItem {
  level: number
  text: string
  id: string
}

// 标题文本 → HTML id(slug)
export function slugifyHeading(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'heading'
  )
}

// 从 markdown 提取 TOC 标题(仅 ## 和 ###,避免 # 一级标题过多)
export function extractToc(content: string): TocItem[] {
  const lines = content.split('\n')
  const items: TocItem[] = []
  let inCodeBlock = false
  for (const line of lines) {
    if (line.startsWith('```')) {
      inCodeBlock = !inCodeBlock
      continue
    }
    if (inCodeBlock) continue
    const m = line.match(/^(#{2,3})\s+(.+?)\s*$/)
    if (!m || !m[1] || !m[2]) continue
    const level = m[1].length
    const text = m[2].replace(/[*`_~]/g, '').trim()
    if (!text) continue
    items.push({ level, text, id: slugifyHeading(text) })
  }
  return items
}

// 把 ReactNode 拍平为纯文本(用于代码块复制按钮)
export function extractText(node: React.ReactNode): string {
  if (node === null || node === undefined || node === false) return ''
  if (typeof node === 'string') return node
  if (typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(extractText).join('')
  if (React.isValidElement(node)) {
    return extractText((node.props as { children?: React.ReactNode }).children)
  }
  return ''
}

// 代码块:语言徽章 + 一键复制按钮(重写 pre 组件,inline code 不受影响)
export function CodeBlock({ children, ...props }: React.ComponentProps<'pre'>) {
  const [copied, setCopied] = React.useState(false)
  const childArr = React.Children.toArray(children)
  const codeEl = childArr.find(
    (c): c is React.ReactElement<{ className?: string; children?: React.ReactNode }> =>
      React.isValidElement(c) && c.type === 'code',
  )
  if (!codeEl) return <pre {...props}>{children}</pre>
  const className = codeEl.props.className ?? ''
  const match = /language-([\w-]+)/.exec(className)
  const lang = match?.[1] ?? ''
  const rawText = extractText(codeEl.props.children)

  function handleCopy() {
    if (!rawText) return
    navigator.clipboard
      .writeText(rawText)
      .then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      })
      .catch(() => {
        // 忽略复制失败(无 clipboard 权限或非 https)
      })
  }

  return (
    <div className="group relative my-3 overflow-hidden rounded-md bg-muted/60">
      <div className="flex items-center justify-between bg-muted px-3 py-1">
        <span className="font-mono text-xs text-muted-foreground">{lang || 'text'}</span>
        <Button
          variant="bare"
          type="button"
          onClick={handleCopy}
          className="h-auto inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
          aria-label="复制代码"
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          {copied ? '已复制' : '复制'}
        </Button>
      </div>
      <pre className="overflow-x-auto p-3 text-xs leading-relaxed" {...props}>
        <code className={className}>{codeEl.props.children}</code>
      </pre>
    </div>
  )
}

/** 层栈 id(见 @/lib/overlay-stack):文档预览 modal 的 Esc 只在栈顶时被消费 */
export const DOC_PREVIEW_OVERLAY_ID = 'feature-center-documents-preview'
