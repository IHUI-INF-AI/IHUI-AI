// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { BadgeCheck, Check, Code, Copy, ExternalLink, Filter, X } from 'lucide-react'

import {
  IHUI_CAPABILITIES,
  IHUI_CATEGORIES,
  type IhuiCapability,
  type IhuiCategory,
} from '@/data/ihui-capabilities'
import { Badge } from '@/components/data'
import { Button, SearchInput, NativeSelect } from '@ihui/ui-react'
import { copyTextToClipboard } from '@/lib/clipboard'

/** 成熟度 → 标签 + 颜色(@/components/data Badge 的 variant:default|primary|success|warning|danger) */
const MATURITY_META: Record<
  IhuiCapability['maturity'],
  { label: string; variant: 'primary' | 'warning' | 'default' }
> = {
  A: { label: 'A · 已落地', variant: 'primary' },
  B: { label: 'B · 适配中', variant: 'warning' },
  C: { label: 'C · 规划中', variant: 'default' },
}

/** 分类展示名 */
const CATEGORY_LABEL: Record<IhuiCategory, string> = {
  terminal: '终端执行',
  snapshot: '快照回滚',
  permission: '权限沙箱',
  'code-intel': '代码智能',
  plugin: '插件视图',
  ipc: 'IM 解码',
  secret: '密钥脱敏',
  'agent-runtime': 'Agent 运行时',
  'agent-team': 'Agent 编队',
  'sandbox-fs': '文件系统沙箱',
  'process-governance': '进程治理',
  'local-model': '本地大模型',
  'session-log': '会话事件溯源',
  document: '文档处理',
  mcp: 'MCP 协议栈',
}

export function CapabilitiesOverview() {
  const [q, setQ] = React.useState('')
  const [category, setCategory] = React.useState<IhuiCategory | ''>('')

  const items = React.useMemo(() => {
    const needle = q.trim().toLowerCase()
    return IHUI_CAPABILITIES.filter((c) => {
      if (category && c.category !== category) return false
      if (!needle) return true
      return (
        c.name.toLowerCase().includes(needle) ||
        c.summary.toLowerCase().includes(needle) ||
        c.target.toLowerCase().includes(needle)
      )
    })
  }, [q, category])

  const [copiedTarget, setCopiedTarget] = React.useState<string | null>(null)
  const [copyErrorTarget, setCopyErrorTarget] = React.useState<string | null>(null)
  const copyTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  React.useEffect(
    () => () => {
      if (copyTimer.current) clearTimeout(copyTimer.current)
    },
    [],
  )
  const copyTarget = async (target: string) => {
    const ok = await copyTextToClipboard(target)
    if (copyTimer.current) clearTimeout(copyTimer.current)
    if (ok) {
      setCopiedTarget(target)
      setCopyErrorTarget(null)
      copyTimer.current = setTimeout(() => setCopiedTarget(null), 1500)
    } else {
      setCopiedTarget(null)
      setCopyErrorTarget(target)
      copyTimer.current = setTimeout(() => setCopyErrorTarget(null), 3000)
    }
  }

  return (
    <section className="space-y-5" aria-label="IHUI 能力矩阵">
      <div className="flex flex-wrap items-center gap-2">
        <BadgeCheck className="h-5 w-5 text-primary" />
        <Badge variant="default">{items.length} 项</Badge>
        <p className="text-label text-muted-foreground">
          按 IHUI 落位路径整理的能力清单，成熟度按 A/B/C 标注。
        </p>
      </div>

      {/* 过滤栏 */}
      <div className="flex flex-col gap-2 min-[640px]:flex-row min-[640px]:items-center">
        <SearchInput
          size="lg"
          wrapperClassName="flex-1"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="搜索名称 / 落位 / 实测函数…"
          autoComplete="off"
        />
        <div className="flex items-center gap-1">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <NativeSelect
            value={category}
            onChange={(e) => setCategory(e.target.value as IhuiCategory | '')}
            className="rounded-md border border-stroke-default bg-card px-3 py-2 text-body text-foreground"
            aria-label="按分类筛选"
          >
            <option value="">全部分类</option>
            {IHUI_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      {/* 卡片列表 */}
      <ul className="space-y-3" aria-label="能力列表">
        {items.map((c) => {
          const Icon = c.icon
          const mat = MATURITY_META[c.maturity]
          return (
            <li
              key={c.id}
              data-testid="ihui-capability-card"
              data-category={c.category}
              className="group rounded-md border bg-card p-4 transition-colors hover:border-stroke-strong"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10">
                  <Icon className="h-5 w-5 text-primary" />
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  {/* 标题行 */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-foreground">{c.name}</span>
                    <Badge variant={mat.variant}>{mat.label}</Badge>
                    <Badge variant="default">{CATEGORY_LABEL[c.category]}</Badge>
                  </div>

                  {/* 摘要 */}
                  <p className="font-[weight:inherit] text-body text-muted-foreground">
                    {c.summary}
                  </p>

                  {/* 落位 */}
                  <div className="font-[weight:inherit] space-y-1 text-label text-muted-foreground">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Code className="h-3 w-3 shrink-0" />
                      <code className="font-[weight:inherit] rounded-md bg-muted px-1.5 py-0.5 font-mono text-label">
                        {c.target}
                      </code>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={
                          copiedTarget === c.target
                            ? `已复制落位路径 ${c.target}`
                            : copyErrorTarget === c.target
                              ? `复制失败，请手动复制 ${c.target}`
                              : `复制落位路径 ${c.target}`
                        }
                        onClick={() => void copyTarget(c.target)}
                      >
                        {copiedTarget === c.target ? (
                          <Check className="h-3.5 w-3.5 text-green-600" />
                        ) : copyErrorTarget === c.target ? (
                          <X className="h-3.5 w-3.5 text-red-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>
                  </div>

                  {/* 挂载视图(若有) */}
                  {c.view && (
                    <div className="font-[weight:inherit] flex items-center gap-1.5 text-label">
                      <ExternalLink className="h-3 w-3 text-primary" />
                      <span className="text-muted-foreground">
                        挂载视图:
                        <a
                          href={c.view.src}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary underline-offset-2 hover:underline"
                        >
                          {c.view.title}
                        </a>
                        <span className="ml-2 font-mono text-muted-foreground">
                          sandbox=allow-scripts
                        </span>
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </li>
          )
        })}
        {items.length === 0 && (
          <li className="font-[weight:inherit] rounded-md border border-stroke-default border-dashed p-8 text-center text-body text-muted-foreground">
            无匹配能力,请调整筛选条件。
          </li>
        )}
      </ul>

      <footer className="font-[weight:inherit] pt-2 text-label text-muted-foreground">
        <p>
          本目录是 IHUI 能力落位的静态展示,不含运行时代码;每条能力的实际实现进度以
          <code className="mx-1 font-mono">PROJECT_PLAN.md</code>
          对应登记行为准。
        </p>
      </footer>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
