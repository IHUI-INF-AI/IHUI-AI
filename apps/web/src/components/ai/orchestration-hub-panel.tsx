// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Activity, DollarSign, Gauge, Shield, Zap } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@ihui/ui-react'
import { EventFeedTab, DecisionsTab, BudgetTab, TelemetryTab } from './orchestration-hub-tabs'

// ────────────────────────────────────────────────────────────────────────────
// 主组件
// ────────────────────────────────────────────────────────────────────────────

type TabKey = 'events' | 'decisions' | 'budget' | 'telemetry'

const TABS: Array<{ key: TabKey; icon: React.ReactNode }> = [
  { key: 'events', icon: <Zap className="h-3.5 w-3.5" /> },
  { key: 'decisions', icon: <Shield className="h-3.5 w-3.5" /> },
  { key: 'budget', icon: <DollarSign className="h-3.5 w-3.5" /> },
  { key: 'telemetry', icon: <Gauge className="h-3.5 w-3.5" /> },
]

/**
 * 编排面板 tab i18n key 静态映射表:tabs.${key} — 用于消除 `t(\`tabs.${var}\`)` 动态拼接
 */
const TAB_KEY: Record<string, string> = Object.fromEntries(
  TABS.map((tab) => [tab.key, `tabs.${tab.key}`]),
)

export function OrchestrationHubPanel() {
  const t = useTranslations('orchestration')
  const [activeTab, setActiveTab] = React.useState<TabKey>('events')

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl bg-background">
      {/* 标题栏 */}
      <header className="flex h-11 shrink-0 items-center gap-2 bg-muted/30 px-3">
        <div className="flex h-6 w-6 items-center justify-center rounded-md bg-cta text-cta-foreground">
          <Activity className="h-3.5 w-3.5" />
        </div>
        <span className="section-title-sm">{t('title')}</span>
        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 text-size-badge text-emerald-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <span>{t('status.running')}</span>
        </span>
      </header>

      {/* Tab 导航 */}
      <nav className="flex shrink-0 items-center gap-1 bg-muted/20 px-2 py-1.5">
        {TABS.map((tab) => {
          const active = activeTab === tab.key
          return (
            <Button
              variant="bare"
              size="xs"
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              aria-pressed={active}
              className={cn(
                '',
                'inline-flex items-center gap-1 rounded-md px-2.5 text-label transition-colors',
                active
                  ? 'bg-cta text-cta-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              {tab.icon}
              <span>{t(TAB_KEY[tab.key] ?? 'tabs.unknown')}</span>
            </Button>
          )
        })}
      </nav>

      {/* 内容区 */}
      <div className="min-h-0 flex-1 overflow-y-auto p-3 thin-scroll">
        {activeTab === 'events' && <EventFeedTab />}
        {activeTab === 'decisions' && <DecisionsTab />}
        {activeTab === 'budget' && <BudgetTab />}
        {activeTab === 'telemetry' && <TelemetryTab />}
      </div>
    </div>
  )
}

export default OrchestrationHubPanel
