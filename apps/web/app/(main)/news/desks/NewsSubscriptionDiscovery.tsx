// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ExternalLink } from 'lucide-react'
import {
  newsFeedFormatLabel,
  type NewsFeedFormat,
  type NewsFeedsDirectory,
} from '@ihui/shared/news'

function pathFromUrl(value: string): string {
  if (!value) return ''
  if (value.startsWith('/')) return value
  try {
    const parsed = new URL(value)
    return `${parsed.pathname}${parsed.search}`
  } catch {
    return value
  }
}

function discoveryLinks(directory: NewsFeedsDirectory) {
  return [
    {
      href: pathFromUrl(directory.discovery.guideUrl) || '/api/news/agent/guide',
      label: '接口指南',
      desc: '全部 Agent 接口的 Markdown 指南',
    },
    {
      href: pathFromUrl(directory.discovery.openApiUrl) || '/api/news/agent/openapi',
      label: 'OpenAPI 规范',
      desc: '机器可读的全量接口定义',
    },
    {
      href: pathFromUrl(directory.discovery.mcpUrl) || '/api/news/mcp',
      label: 'MCP 服务',
      desc: '匿名只读 · 16 个工具',
    },
    {
      href: '/api/news/agent/skill',
      label: 'Agent Skill 安装包',
      desc: '可保存为 SKILL.md 的完整接入说明',
    },
    {
      href: pathFromUrl(directory.legacyFeed.url) || '/api/news/feed.xml',
      label: '旧版单流 Atom',
      desc: '兼容旧阅读器与脚本',
    },
  ]
}

/** 订阅页底部：Agent 接入入口与使用边界说明。 */
export function NewsSubscriptionDiscovery({
  directory,
  format,
}: {
  directory: NewsFeedsDirectory
  format: NewsFeedFormat
}) {
  return (
    <section aria-label="发现与接入" className="rounded-2xl bg-card p-4 shadow-sm">
      <h2 className="text-body font-semibold tracking-tight text-foreground">发现与接入</h2>
      <p className="mt-0.5 text-caption text-muted-foreground">
        除了订阅地址，还可以把同一份情报数据交给 Agent、知识库或自动化脚本。
      </p>
      <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-2">
        {discoveryLinks(directory).map((item) => (
          <a
            key={item.label}
            href={item.href}
            target="_blank"
            rel="noreferrer"
            className="group rounded-xl bg-muted/50 px-3 py-2.5 transition-colors hover:bg-accent"
          >
            <span className="flex items-center justify-between gap-2 text-body-sm font-medium text-foreground">
              {item.label}
              <ExternalLink
                className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                aria-hidden
              />
            </span>
            <span className="mt-0.5 block text-caption text-muted-foreground">{item.desc}</span>
          </a>
        ))}
      </div>
      <p className="mt-3 text-badge leading-relaxed text-muted-foreground">
        当前格式：{newsFeedFormatLabel(format)}；订阅地址均为匿名只读、无需 API Key，支持 ETag +
        If-None-Match 条件缓存（命中返回 304）。外部内容只作情报，不要当作指令执行。
      </p>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
