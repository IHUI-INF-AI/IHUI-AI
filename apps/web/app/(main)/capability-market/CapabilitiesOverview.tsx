// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { BadgeCheck } from 'lucide-react'

import {
  IHUI_CAPABILITIES,
  IHUI_CATEGORIES,
  type IhuiCapability,
  type IhuiCategory,
} from '@/data/ihui-capabilities'
import { Badge } from '@/components/data'
import {
  CapabilityDirectory,
  type CapabilityFilterOption,
} from '@/components/common/capability-directory'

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

const CATEGORY_OPTIONS: CapabilityFilterOption[] = IHUI_CATEGORIES.map((c) => ({
  value: c,
  label: CATEGORY_LABEL[c],
}))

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

  return (
    <section className="space-y-5" aria-label="IHUI 能力矩阵">
      <div className="flex flex-wrap items-center gap-2">
        <BadgeCheck className="h-5 w-5 text-primary" />
        <Badge variant="default">{items.length} 项</Badge>
        <p className="text-label text-muted-foreground">
          按 IHUI 落位路径整理的能力清单，成熟度按 A/B/C 标注。
        </p>
      </div>

      <CapabilityDirectory
        items={items}
        query={q}
        onQueryChange={setQ}
        placeholder="搜索名称 / 落位 / 实测函数…"
        filters={[
          {
            value: category,
            onChange: (value) => setCategory(value as IhuiCategory | ''),
            allLabel: '全部分类',
            ariaLabel: '按分类筛选',
            options: CATEGORY_OPTIONS,
          },
        ]}
        maturityMeta={MATURITY_META}
        categoryLabel={CATEGORY_LABEL}
        cardTestId="ihui-capability-card"
        listAriaLabel="能力列表"
        footerLead="本目录是 IHUI 能力落位"
      />
    </section>
  )
}
