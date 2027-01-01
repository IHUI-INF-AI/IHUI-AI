// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import * as React from 'react'
import Image from 'next/image'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { CodeBlock, slugifyHeading } from './markdown-preview'
import { TapTarget } from '@ihui/ui-react'

interface DocMarkdownProps {
  content: string
  displaySlug: string
  onNavigateSlug: (slug: string) => void
}

/**
 * 功能中心文档正文的 Markdown 渲染器(2026-12-22 拆出):
 * react-markdown/remark-gfm/next-image 与正文锚点改写集中于此,由页面按需异步加载,
 * 避免 Markdown 渲染栈随文档列表首屏进入路由入口包。
 */
export function DocMarkdown({ content, displaySlug, onNavigateSlug }: DocMarkdownProps) {
  // 把 markdown 中的相对 .md 链接改写为可点击的内部导航
  // ./xxx.md 或 ./dir/xxx.md → 基于 displaySlug 推导 dirBase,组合成绝对 slug
  // ../xxx.md 或 ../../xxx.md → 逐级回退 dirBase
  function resolveMdLink(href: string): string | null {
    if (!href.endsWith('.md') && !href.includes('.md#')) return null
    // digest-name-exempt: hashIdx 是 URL 片段('#')的**位置下标**,与"摘要"无关 —— 同词不同义。
    const hashIdx = href.indexOf('#')
    const mdPart = hashIdx >= 0 ? href.slice(0, hashIdx) : href
    const hash = hashIdx >= 0 ? href.slice(hashIdx) : ''
    const dirBase = displaySlug.includes('/')
      ? displaySlug.slice(0, displaySlug.lastIndexOf('/'))
      : ''
    let target: string
    if (mdPart.startsWith('./')) {
      target = mdPart.slice(2)
      target = dirBase ? `${dirBase}/${target}` : target
    } else if (mdPart.startsWith('../')) {
      const parts = mdPart.split('/')
      let cur = dirBase ? dirBase.split('/') : []
      for (const p of parts) {
        if (p === '..') {
          cur = cur.slice(0, -1)
        } else if (p === '.' || p === '') {
          continue
        } else {
          cur = [...cur, p]
        }
      }
      target = cur.join('/')
    } else if (mdPart.startsWith('/')) {
      target = mdPart.slice(1)
    } else {
      target = mdPart
      if (dirBase) target = `${dirBase}/${target}`
    }
    return target.replace(/\.md$/, '') + hash
  }

  return (
    <ReactMarkdown
      remarkPlugins={[[remarkGfm, { singleTilde: false }]]}
      components={{
        // §4 禁止 <hr>:Markdown 的 --- 不画线
        hr: () => null,
        pre: CodeBlock,
        h2: ({ children, ...props }: React.ComponentProps<'h2'>) => {
          const text = String(children ?? '')
          return (
            <h2 id={slugifyHeading(text)} {...props}>
              {children}
            </h2>
          )
        },
        h3: ({ children, ...props }: React.ComponentProps<'h3'>) => {
          const text = String(children ?? '')
          return (
            <h3 id={slugifyHeading(text)} {...props}>
              {children}
            </h3>
          )
        },
        img: ({
          src,
          alt,
          width: mdWidth,
          height: mdHeight,
          ...props
        }: React.ComponentProps<'img'>) => {
          // next/image 要求合法 src,无 src 的 markdown 图片直接跳过(原空 img 无视觉输出)
          if (!src) return null
          // next/image 的 width/height 只接受 number 或数字字符串;markdown 里可能是任意值,取有效值否则用默认占位
          const isNumeric = (v: unknown): v is number | `${number}` =>
            typeof v === 'number' || (typeof v === 'string' && /^\d+$/.test(v))
          const isHttp = /^(https?:)?\/\//.test(String(src))
          const isAbsolute = String(src).startsWith('/')
          let finalSrc = String(src)
          if (!isHttp && !isAbsolute && displaySlug) {
            const dirBase = displaySlug.includes('/')
              ? displaySlug.slice(0, displaySlug.lastIndexOf('/'))
              : ''
            const cleanSrc = String(src)
              .replace(/^\.\//, '')
              .replace(/^\.\.\//, '')
            finalSrc = dirBase
              ? `/api/feature-center/documents/asset/${dirBase}/${cleanSrc}`
              : `/api/feature-center/documents/asset/${cleanSrc}`
          }
          // 尺寸未知:width/height 仅作占位比例,实际布局由 max-h-[480px] w-auto 决定;
          // src 可能是任意远程 URL,显式 unoptimized 不走优化管线(全局 images.unoptimized 兜底)
          return (
            <Image
              src={finalSrc}
              alt={alt ?? ''}
              width={isNumeric(mdWidth) ? mdWidth : 1200}
              height={isNumeric(mdHeight) ? mdHeight : 800}
              unoptimized
              {...props}
              className="max-h-[480px] w-auto rounded-md"
            />
          )
        },
        a: ({ href, children, ...props }: React.ComponentProps<'a'>) => {
          if (!href) return <a href={href}>{children}</a>
          const targetSlug = resolveMdLink(String(href))
          if (targetSlug) {
            return (
              <TapTarget asChild><a
                href={`#doc-${targetSlug}`}
                onClick={(e) => {
                  e.preventDefault()
                  onNavigateSlug(targetSlug)
                }}
                className="text-primary underline underline-offset-2 hover:opacity-80"
                {...props}
              >
                {children}
              </a></TapTarget>
            )
          }
          const isHttp = /^(https?:)?\/\//.test(String(href))
          if (isHttp) {
            return (
              <a href={String(href)} target="_blank" rel="noopener noreferrer" {...props}>
                {children}
              </a>
            )
          }
          return <a href={String(href)}>{children}</a>
        },
      }}
    >
      {content}
    </ReactMarkdown>
  )
}
