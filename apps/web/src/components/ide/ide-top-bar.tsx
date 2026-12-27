// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { useIDEWorkspace } from '@/stores/ide-workspace'
import { ViewSwitcher } from './view-switcher'
import {
  Code2,
  GitCompare,
  FileText,
  Terminal,
  Globe,
  Palette,
  Bot,
  Plug,
  Settings,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDateTimeFields } from '@/lib/format'
import type { IDETabType } from '@ihui/types'
import { TapTarget, Button } from '@ihui/ui-react'

const TAB_LABELS: Record<IDETabType, { icon: typeof Code2; labelKey?: string; label?: string }> = {
  editor: { icon: Code2, labelKey: 'topBar.editor' },
  'code-changes': { icon: GitCompare, labelKey: 'topBar.codeChanges' },
  document: { icon: FileText, labelKey: 'topBar.document' },
  terminal: { icon: Terminal, labelKey: 'topBar.terminal' },
  browser: { icon: Globe, labelKey: 'topBar.browser' },
  figma: { icon: Palette, label: 'Figma' },
  agent: { icon: Bot, labelKey: 'topBar.agent' },
  mcp: { icon: Plug, label: 'MCP' },
  settings: { icon: Settings, labelKey: 'topBar.settings' },
}

function Clock() {
  const locale = useLocale()
  const [time, setTime] = React.useState('')
  React.useEffect(() => {
    const update = () =>
      setTime(
        formatDateTimeFields(
          new Date(),
          { hour: '2-digit', minute: '2-digit' },
          { locale, hour12: false },
        ),
      )
    update()
    const id = setInterval(update, 30 * 1000)
    return () => clearInterval(id)
  }, [locale])
  return (
    <span className="ml-auto shrink-0 tabular-nums text-size-caption text-muted-foreground">
      {time}
    </span>
  )
}

export function IDETopBar() {
  const t = useTranslations('ide')
  const { activeTopTab, setActiveTopTab } = useIDEWorkspace()
  const config = TAB_LABELS[activeTopTab]
  const Icon = config.icon
  const configLabel = config.labelKey ? t(config.labelKey) : config.label

  return (
    <div className="flex h-9 shrink-0 items-center gap-1 bg-muted/30 px-2">
      <Button
        variant="bare"
        onClick={() => setActiveTopTab('editor')}
        className={cn(
          'h-auto',
          'flex items-center gap-1.5 rounded-md px-3 py-1 text-label font-medium transition-colors',
          activeTopTab === 'editor'
            ? 'bg-background text-foreground'
            : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground',
        )}
      >
        <Code2 className="h-3.5 w-3.5" />
        <span>{t('topBar.editor')}</span>
      </Button>
      <ViewSwitcher />
      {activeTopTab !== 'editor' && (
        <div className="group flex items-center gap-1.5 rounded-md bg-background px-3 py-1 text-label font-medium text-foreground [&>span]:translate-y-[var(--text-vcenter-offset-xs)]">
          <Icon className="h-3.5 w-3.5" />
          <span>{configLabel}</span>
          <TapTarget
            onClick={() => setActiveTopTab('editor')}
            aria-label={t('topBar.close')}
            className="ml-1 flex h-4 w-4 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-3 w-3" />
          </TapTarget>
        </div>
      )}
      <Clock />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
