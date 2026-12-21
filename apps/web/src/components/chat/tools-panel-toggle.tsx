// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import { useTranslations } from 'next-intl'
import { Check, ListChecks } from 'lucide-react'
import { usePaneAiToolsPanelStore } from '@/stores/ai-tools-panel'
import { cn } from '@/lib/utils'
import {
  COMPOSER_MENU_ROW_CLASS,
  COMPOSER_MENU_ROW_ICON_CLASS,
  COMPOSER_MENU_ROW_VALUE_CLASS,
} from '@/lib/composer-menu-row'

/**
 * 2026-12-21 收口:工具面板（26 个内部监控页签）从对话输入区移除——
 * 主流产品只在输入框菜单放「当前能调用的工具/能力」，监控与调试面板各有独立页面或画布组件，
 * 不再在对话上盖一层抽屉。保留空组件仅用于兼容 MessageInput 的既有引用。
 */
export function ToolsPanelToggle(_props: { disabled?: boolean }) {
  return null
}

/**
 * 「+」菜单里的任务中心直达行(2026-11-28 立)。
 *
 * 缺陷本体:空会话没有消息/会话 id,工具面板默认收起时,用户只能先开「工具面板」
 * 再横滑到第 20 个页签找「任务中心」,实际表现为“空会话看不到任务中心入口”。
 * 这里把 openTaskCenter 提到 + 菜单第一层:一次点击同时展开面板并切到 unified,
 * 与工具面板同一窗格实例,不新建第二套状态。
 */
export function TaskCenterToggle({ disabled = false }: { disabled?: boolean }) {
  const tCenter = useTranslations('agentTaskCenter')
  const toolsPanelStore = usePaneAiToolsPanelStore()
  const openTaskCenter = toolsPanelStore((s) => s.openTaskCenter)
  const isTaskCenter = toolsPanelStore((s) => s.open && s.activeTab === 'unified')

  return (
    <button
      type="button"
      disabled={disabled}
      data-testid="menu-task-center"
      data-panel-open={isTaskCenter}
      aria-pressed={isTaskCenter}
      onClick={() => {
        openTaskCenter()
        // 从「+」菜单进入时顺手收起仍开着的菜单，避免菜单盖住刚打开的任务中心。
        if (typeof document !== 'undefined' && document.querySelector('[role="menu"]')) {
          document.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
          )
        }
      }}
      className={cn(COMPOSER_MENU_ROW_CLASS, isTaskCenter && 'bg-accent text-accent-foreground')}
    >
      <ListChecks className={COMPOSER_MENU_ROW_ICON_CLASS} />
      <span className="min-w-0 flex-1 truncate">{tCenter('panelTitle')}</span>
      <span className={COMPOSER_MENU_ROW_VALUE_CLASS}>{tCenter('menuSubtitle')}</span>
      {isTaskCenter && <Check className="h-3.5 w-3.5 shrink-0" />}
    </button>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
