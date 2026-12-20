// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Braces, Globe2, Send, Terminal } from 'lucide-react'
import type { NewsEngineSourceTypeMeta } from '@ihui/shared/news'

import { cn } from '@/lib/utils'

const CURL_EXAMPLE = `curl -X POST https://www.aizhs.top/api/news/engine/ingest \\
  -H "Authorization: Bearer <NEWS_ENGINE_INGEST_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{"sourceName":"我的采集脚本","items":[{"title":"事件标题","url":"https://example.com/post","summary":"一句话摘要","publishedAt":"2026-12-20T12:00:00Z"}]}'`

export function NewsEngineCapabilities({
  sourceTypes,
}: {
  sourceTypes: readonly NewsEngineSourceTypeMeta[]
}) {
  return (
    <section aria-label="信源类型与接入方式" className="space-y-3">
      <div>
        <h2 className="text-body font-semibold tracking-tight text-foreground">
          6 类信源矩阵与外部推送
        </h2>
        <p className="text-caption text-muted-foreground">
          主动抓取源零配置即可运行；X 讨论与公众号不调用按次计费接口，统一走受保护的推送入口
        </p>
      </div>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-2.5">
        {sourceTypes.map((type) => (
          <article key={type.id} className="rounded-xl bg-card p-3.5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {type.fetchMode === 'active' ? (
                  <Globe2 className="h-3.5 w-3.5 text-sky-600 dark:text-sky-300" aria-hidden />
                ) : (
                  <Send className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" aria-hidden />
                )}
                <h3 className="text-body-sm font-semibold tracking-tight text-foreground">
                  {type.label}
                </h3>
              </div>
              <span
                className={cn(
                  'rounded-md px-1.5 py-0.5 text-badge font-semibold',
                  type.fetchMode === 'active'
                    ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                    : 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
                )}
              >
                {type.fetchMode === 'active' ? '主动抓取' : '受保护推送'}
              </span>
            </div>
            <p className="mt-1.5 text-caption leading-relaxed text-muted-foreground">
              {type.description}
            </p>
            <p className="mt-1.5 text-badge text-muted-foreground/80">{type.costNote}</p>
          </article>
        ))}
      </div>

      <div className="rounded-2xl bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <Terminal className="h-4 w-4 text-violet-600 dark:text-violet-300" aria-hidden />
              <h3 className="text-body-sm font-semibold tracking-tight text-foreground">
                外部推送接口 · 每次最多 50 条
              </h3>
            </div>
            <p className="mt-1 max-w-2xl text-caption leading-relaxed text-muted-foreground">
              任意脚本、爬虫或内部系统都可以推送条目进入信源雷达：未带有效 Token 返回 401，私网 /
              回环地址直接拒绝，重复 URL 与重复内容自动跳过。公开只读总览接口{' '}
              <code className="rounded bg-muted px-1 py-0.5 text-badge">GET /api/news/engine</code>
              ，后台调度每 30 分钟自动采集一次。
            </p>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg bg-muted/70 px-2.5 py-1.5 text-caption text-muted-foreground">
            <Braces className="h-3.5 w-3.5" aria-hidden />
            <span className="font-mono text-badge">POST /api/news/engine/ingest</span>
          </div>
        </div>
        <pre className="mt-3 overflow-x-auto rounded-xl bg-muted/70 p-3 font-mono text-badge leading-relaxed text-foreground">
          {CURL_EXAMPLE}
        </pre>
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
