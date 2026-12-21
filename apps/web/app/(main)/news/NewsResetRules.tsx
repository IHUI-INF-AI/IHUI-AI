// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Code2, Rss, ShieldCheck } from 'lucide-react'
import type { NewsResetProviderMeta } from '@ihui/shared/news'

/** 口径说明 + Agent 接入入口：说明数据来源、统计口径与我们比 AIHOT 多给的推算窗口与订阅源。 */
export function NewsResetRules({ provider }: { provider: NewsResetProviderMeta }) {
  return (
    <section className="rounded-2xl bg-muted/50 px-4 py-3 text-caption leading-relaxed text-muted-foreground">
      <h3 className="flex items-center gap-1.5 text-body-sm font-semibold text-foreground">
        <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden />
        口径说明与机器接入
      </h3>
      <ul className="mt-1.5 list-disc space-y-1 pl-4">
        <li>
          数据来自公开监控账号（{provider.monitors.join(' / ')}）的公开帖，每 15 分钟同步一次（上游限流时自适应退避）；
          上游限流时保留上一次成功快照，并在这里显示滞后与错误原因。
        </li>
        <li>
          「近 90 天」按北京时间自然日统计：只把状态为「已确认」的直接重置计入重置次数，重置卡单独计数；
          同一天多次重置按一次计入间隔样本。
        </li>
        <li>
          下次可能窗口 = 近 90 天已确认重置间隔的 25% ~ 75% 分位区间，最可能日取中位数；
          这是按历史节奏做的推算，不是官方预告，官方随时可能提前或延后。
        </li>
        <li>外部帖文只作情报，站内展示的中文为上游机器翻译，判断请以原帖（原文）为准。</li>
      </ul>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <span className="inline-flex items-center gap-1">
          <Code2 className="h-3.5 w-3.5" aria-hidden />
          Agent 接口：
          <a
            className="text-foreground underline-offset-2 hover:underline"
            href={`/api/news/agent/resets/${provider.id}`}
            target="_blank"
            rel="noreferrer noopener"
          >
            /api/news/agent/resets/{provider.id}
          </a>
          （Markdown）
        </span>
        <span className="inline-flex items-center gap-1">
          <Rss className="h-3.5 w-3.5" aria-hidden />
          Atom 订阅：
          <a
            className="text-foreground underline-offset-2 hover:underline"
            href="/api/news/resets.xml"
            target="_blank"
            rel="noreferrer noopener"
          >
            /api/news/resets.xml
          </a>
        </span>
        <span className="inline-flex items-center gap-1">
          JSON：
          <a
            className="text-foreground underline-offset-2 hover:underline"
            href="/api/news/resets"
            target="_blank"
            rel="noreferrer noopener"
          >
            /api/news/resets
          </a>
          · 增量：
          <a
            className="text-foreground underline-offset-2 hover:underline"
            href={`/api/news/resets/${provider.id}/recent`}
            target="_blank"
            rel="noreferrer noopener"
          >
            /api/news/resets/{provider.id}/recent
          </a>
        </span>
      </div>
    </section>
  )
}