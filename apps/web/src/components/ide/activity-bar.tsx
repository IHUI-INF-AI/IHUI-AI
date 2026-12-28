// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { useTranslations } from 'next-intl'
import { useIDEWorkspace } from '@/stores/ide-workspace'
import type { ViewPanelType } from '@ihui/types'
import { cn } from '@/lib/utils'
import { formatUnreadBadgeText } from '@ihui/shared/ui/unread-badge-spec'
import { FileSearch, Search, GitBranch, Bug, AppWindow, Settings } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'

type Item = { id: ViewPanelType; icon: typeof FileSearch; labelKey: string; shortcut: string }

const ITEMS: Item[] = [
  { id: 'files', icon: FileSearch, labelKey: 'activityBar.files', shortcut: 'Ctrl+Shift+E' },
  { id: 'search', icon: Search, labelKey: 'activityBar.search', shortcut: 'Ctrl+Shift+F' },
  {
    id: 'source-control',
    icon: GitBranch,
    labelKey: 'activityBar.sourceControl',
    shortcut: 'Ctrl+Shift+G',
  },
  { id: 'debug', icon: Bug, labelKey: 'activityBar.debug', shortcut: 'Ctrl+Shift+D' },
  {
    id: 'applications',
    icon: AppWindow,
    labelKey: 'activityBar.applications',
    shortcut: 'Ctrl+Shift+A',
  },
]

/** 图标名与快捷键说明:气泡外观/动效由统一 Tooltip 承载,这里只描述内容。 */
function ShortcutHint({ label, shortcut }: { label: string; shortcut: string }) {
  return (
    <span className="flex items-center gap-1 whitespace-nowrap">
      <span>{label}</span>
      <span className="text-muted-foreground">({shortcut})</span>
    </span>
  )
}

export function ActivityBar() {
  const t = useTranslations('ide')
  const { activeView, setActiveView, setActiveTopTab, diffFiles } = useIDEWorkspace()
  const badgeCount = diffFiles.length

  return (
    <div className="flex w-12 shrink-0 flex-col items-center py-2">
      <div className="flex flex-1 flex-col items-center gap-1">
        {ITEMS.map((item) => {
          const isActive = activeView === item.id
          const showBadge = item.id === 'source-control' && badgeCount > 0
          return (
            <div key={item.id} className="relative">
              <Tooltip
                side="right"
                content={<ShortcutHint label={t(item.labelKey)} shortcut={item.shortcut} />}
              >
                <Button
                  variant="bare"
                  size="icon-lg"
                  onClick={() => setActiveView(item.id)}
                  // 图标钮无文字(名称只在 hover tooltip 里)→ 必须显式 aria-label;
                  // 选中态原本只有底色 + 2px 竖条可见,AT 读不到 → 补 aria-pressed
                  aria-label={t(item.labelKey)}
                  aria-pressed={isActive}
                  className={cn(
                    'relative transition-colors',
                    isActive
                      ? 'bg-muted text-foreground'
                      : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground',
                  )}
                >
                  {isActive && (
                    <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-md bg-cta" />
                  )}
                  <item.icon />
                  {showBadge && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-md bg-cta px-1 text-size-badge font-semibold leading-none text-cta-foreground">
                      {formatUnreadBadgeText(badgeCount)}
                    </span>
                  )}
                </Button>
              </Tooltip>
            </div>
          )
        })}
      </div>
      <div className="mt-auto">
        <Tooltip
          side="right"
          content={<ShortcutHint label={t('activityBar.settings')} shortcut="Ctrl+," />}
        >
          <Button
            variant="bare"
            size="icon-lg"
            onClick={() => setActiveTopTab('settings')}
            aria-label={t('activityBar.settings')}
            className="text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
          >
            <Settings />
          </Button>
        </Tooltip>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
