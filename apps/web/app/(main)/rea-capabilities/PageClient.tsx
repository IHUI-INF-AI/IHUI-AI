// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { BadgeCheck, Search } from 'lucide-react'

import {
  REA_CAPABILITIES,
  REA_CATEGORIES,
  REA_SOURCES,
  type ReaCapability,
  type ReaCategory,
  type ReaSource,
} from '@/data/rea-capabilities'
import { Badge } from '@/components/data'
import { Tooltip } from '@/components/feedback'
import { PageShell } from '@/components/common'
import {
  CapabilityDirectory,
  type CapabilityFilterOption,
} from '@/components/common/capability-directory'

/** 成熟度 → 标签 + 颜色(@/components/data Badge 的 variant:default|primary|success|warning|danger) */
const MATURITY_META: Record<
  ReaCapability['maturity'],
  { label: string; variant: 'primary' | 'warning' | 'default' }
> = {
  A: { label: 'A · 可直接移植', variant: 'primary' },
  B: { label: 'B · 需适配', variant: 'warning' },
  C: { label: 'C · 仅借鉴', variant: 'default' },
}

/** 源程序展示名 */
const SOURCE_LABEL: Record<ReaSource, string> = {
  qoder: 'Qoder',
  trae: 'Trae',
  workbuddy: 'WorkBuddy',
  deepseek: 'DeepSeek',
  rea: 'REA 内部',
}

/** 分类展示名 */
const CATEGORY_LABEL: Record<ReaCategory, string> = {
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

const CATEGORY_OPTIONS: CapabilityFilterOption[] = REA_CATEGORIES.map((c) => ({
  value: c,
  label: CATEGORY_LABEL[c],
}))
const SOURCE_OPTIONS: CapabilityFilterOption[] = REA_SOURCES.map((s) => ({
  value: s,
  label: SOURCE_LABEL[s],
}))

export default function ReaCapabilitiesPageClient() {
  const [q, setQ] = React.useState('')
  const [category, setCategory] = React.useState<ReaCategory | ''>('')
  const [source, setSource] = React.useState<ReaSource | ''>('')

  const items = React.useMemo(() => {
    const needle = q.trim().toLowerCase()
    return REA_CAPABILITIES.filter((c) => {
      if (category && c.category !== category) return false
      if (source && c.source !== source) return false
      if (!needle) return true
      return (
        c.name.toLowerCase().includes(needle) ||
        c.summary.toLowerCase().includes(needle) ||
        c.target.toLowerCase().includes(needle) ||
        c.evidence.probe.toLowerCase().includes(needle)
      )
    })
  }, [q, category, source])

  return (
    <PageShell className="mx-auto w-full max-w-6xl space-y-5">
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <BadgeCheck className="h-6 w-6 text-primary" />
          <h1 className="page-title">REA 逆向能力目录</h1>
          <Badge variant="default">{items.length} 项</Badge>
        </div>
        <p className="text-label text-muted-foreground">
          每条能力均锚定 REA 取证实测函数名,不写臆测。证据目录:
          <code className="font-[weight:inherit] text-label">
            .ihui-agent/evidence/rea-reverse/
          </code>
        </p>
      </header>

      <CapabilityDirectory
        items={items}
        query={q}
        onQueryChange={setQ}
        placeholder="搜索名称 / 落位 / 实测函数…"
        filters={[
          {
            value: category,
            onChange: (value) => setCategory(value as ReaCategory | ''),
            allLabel: '全部分类',
            ariaLabel: '按分类筛选',
            options: CATEGORY_OPTIONS,
          },
          {
            value: source,
            onChange: (value) => setSource(value as ReaSource | ''),
            allLabel: '全部来源',
            ariaLabel: '按源程序筛选',
            options: SOURCE_OPTIONS,
          },
        ]}
        maturityMeta={MATURITY_META}
        categoryLabel={CATEGORY_LABEL}
        cardTestId="rea-capability-card"
        listAriaLabel="逆向能力列表"
        renderTitleBadges={(c) => <Badge variant="default">{SOURCE_LABEL[c.source]}</Badge>}
        renderMetaBeforeTarget={(c) => (
          <>
            <div className="flex flex-wrap items-center gap-1.5">
              <Search className="h-3 w-3 shrink-0" />
              <span className="min-w-0 font-mono [overflow-wrap:anywhere]">{c.evidence.probe}</span>
              <Tooltip content={c.evidence.file}>
                <Badge variant="default">
                  {c.evidence.version}
                  {c.evidence.sha8 !== '—' ? ` @${c.evidence.sha8}` : ''}
                </Badge>
              </Tooltip>
            </div>
            <div className="text-size-caption leading-relaxed [overflow-wrap:anywhere]">
              {c.evidence.measured}
            </div>
          </>
        )}
        footerLead="本目录是逆向复用"
      />
    </PageShell>
  )
}
