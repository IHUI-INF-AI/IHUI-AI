// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Image from 'next/image'
import dynamic from 'next/dynamic'
import { Download } from 'lucide-react'
import { useTranslations } from 'next-intl'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { isMermaidLanguage } from '@/lib/markdown-mermaid-code'
// MCP Apps 宿主:ui:// 或 text/html;profile=mcp-app 的资源走隔离 iframe + 宿主桥
import { isMcpAppResource } from '@/lib/mcp-app-bridge'
import { McpAppFrame } from '@/components/mcp/mcp-app-frame'
// CSP img-src 收窄后,所有外部 http(s) 图片必须走同源代理 /api/media/image,否则被 CSP 拦
import { toMediaImageUrl } from '@/lib/media-proxy'

// MermaidDiagram 仅在客户端加载,不影响首屏 bundle
const MermaidDiagram = dynamic(() => import('@/components/media/MermaidDiagram'), {
  ssr: false,
  loading: () => <div className="animate-pulse text-label text-muted-foreground">…</div>,
})

export interface McpResource {
  uri: string
  name: string
  mimeType?: string
  content?: string
  /** 该资源所属的外部 MCP Server;有它才允许 App 里的 tools/call 出站。 */
  server?: string
}

export interface McpResourceViewerProps {
  resource: McpResource
}

export function McpResourceViewer({ resource }: McpResourceViewerProps) {
  const t = useTranslations('mcp')
  const { uri, name, mimeType, content, server } = resource
  const type = (mimeType ?? '').toLowerCase()

  const isApp = isMcpAppResource(mimeType, uri)
  const isImage = type.startsWith('image/')
  const isJson = type.includes('json') || uri.endsWith('.json')
  const isMarkdown = type.includes('markdown') || uri.endsWith('.md')
  const isText = type.startsWith('text/') || type === ''

  let jsonData: unknown = undefined
  let jsonValid = false
  if (isJson && content) {
    try {
      jsonData = JSON.parse(content)
      jsonValid = true
    } catch {
      jsonValid = false
    }
  }

  const downloadHref = content
    ? content.startsWith('http') || content.startsWith('data:')
      ? content
      : `data:${mimeType || 'application/octet-stream'};base64,${content}`
    : undefined

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-stroke-default bg-muted/30 px-3 py-2">
        <span className="text-label text-muted-foreground">{t('resourceUri')}:</span>
        <span className="break-all font-mono text-label">{uri}</span>
        <span className="text-label text-muted-foreground">·</span>
        <span className="text-label font-medium">{name}</span>
        {mimeType && (
          <>
            <span className="text-label text-muted-foreground">·</span>
            <span className="text-label text-muted-foreground">{mimeType}</span>
          </>
        )}
      </div>

      {isApp ? (
        <McpAppFrame server={server} uri={uri} html={content} title={name} />
      ) : isImage && content ? (
        <div className="flex justify-center rounded-lg border border-stroke-default p-3">
          <Image
            src={toMediaImageUrl(content)}
            alt={name}
            width={800}
            height={600}
            unoptimized
            className="h-auto w-auto max-h-[400px] object-contain"
          />
        </div>
      ) : isJson && jsonValid ? (
        <pre className="max-h-[400px] overflow-auto rounded-lg border border-stroke-default bg-muted/30 p-3 text-label">
          {JSON.stringify(jsonData, null, 2)}
        </pre>
      ) : isMarkdown && content ? (
        <div className="max-h-[400px] overflow-auto rounded-lg border border-stroke-default bg-muted/30 p-3 text-body">
          <ReactMarkdown
            remarkPlugins={[[remarkGfm, { singleTilde: false }]]}
            components={{
              // §4 禁止 <hr>:Markdown 的 --- 不画线
              hr: () => null,
              code({ className: cls, children, ...props }) {
                const match = /language-(\w+)/.exec(cls || '')
                const inline = !match && !String(children).includes('\n')
                if (inline) {
                  return (
                    <code className="rounded bg-muted px-1.5 py-0.5 text-body" {...props}>
                      {children}
                    </code>
                  )
                }
                // mermaid 块交给 MermaidDiagram 渲染
                if (isMermaidLanguage(cls)) {
                  return <MermaidDiagram code={String(children).replace(/\n$/, '')} />
                }
                return (
                  <code className={cls} {...props}>
                    {children}
                  </code>
                )
              },
            }}
          >
            {content}
          </ReactMarkdown>
        </div>
      ) : isText && content ? (
        <pre className="max-h-[400px] overflow-auto rounded-lg border border-stroke-default bg-muted/30 p-3 text-label whitespace-pre-wrap">
          {content}
        </pre>
      ) : downloadHref ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-stroke-default p-3">
          <Download className="h-8 w-8 text-muted-foreground" />
          <a href={downloadHref} download={name} className="text-body text-primary hover:underline">
            {t('download')} {name}
          </a>
        </div>
      ) : (
        <div className="rounded-lg border border-stroke-default border-dashed p-3 text-center text-body text-muted-foreground">
          {t('noContent')}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
