// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTranslations } from 'next-intl'
import {
  Check,
  ChevronDown,
  Eye,
  FileText,
  Hammer,
  ClipboardList,
  MessageCircleQuestion,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { usePaneModeStore } from '@/stores/mode'
import type { ChatMode } from '@ihui/types'
import { cn } from '@/lib/utils'
import { NESTED_FLOATING_Z_CLASS } from '@/lib/floating-layer'
import {
  COMPOSER_MENU_ROW_CHEVRON_CLASS,
  COMPOSER_MENU_ROW_CLASS,
  COMPOSER_MENU_ROW_ICON_CLASS,
  COMPOSER_MENU_ROW_VALUE_CLASS,
} from '@/lib/composer-menu-row'
import { Button } from '@ihui/ui-react'

/**
 * 对话模式切换器(2026-09-13 矩阵 A #24):同会话模式切换的可见控件,
 * 与 / 命令、Ctrl+1-5、AI 自动判断三通道共用同一份 mode store 状态源
 * (票60 普查批起按窗格寻址 usePaneModeStore,根窗格仍是原 useModeStore 单例)。
 *
 * 五态语义见 stores/mode.ts(ask/build/plan/review/spec)。
 * 文案复用 chat.modeBuild/modePlan/modeReview/modeSpec/modeAsk 现有 i18n 键,不新增键。
 * V3 #53(2026-09-26)补 ask 态:此前 Ctrl+5 能切但 UI 不可见(切换器只列 4 态)。
 *
 * 2026-09-14 合并收口:额外保留「工具面板」入口(menu-tools-panel),见下方注释。
 */

const MODE_ITEMS: Array<{
  mode: ChatMode
  labelKey: string
  descKey: string
  icon: typeof Hammer
}> = [
  { mode: 'ask', labelKey: 'modeAsk', descKey: 'modeAskDesc', icon: MessageCircleQuestion },
  { mode: 'build', labelKey: 'modeBuild', descKey: 'modeBuildDesc', icon: Hammer },
  { mode: 'plan', labelKey: 'modePlan', descKey: 'modePlanDesc', icon: ClipboardList },
  { mode: 'review', labelKey: 'modeReview', descKey: 'modeReviewDesc', icon: Eye },
  { mode: 'spec', labelKey: 'modeSpec', descKey: 'modeSpecDesc', icon: FileText },
]

export function ModeSwitcher({
  disabled = false,
  variant = 'pill',
}: {
  disabled?: boolean
  /** pill = 底栏胶囊(默认);row = + 菜单内的统一设置行 */
  variant?: 'pill' | 'row'
}) {
  const t = useTranslations('chat')
  // 票60 普查批:按窗格寻址(Provider 外回落根单例 ⇒ 单窗格形态逐字不变)
  const modeStore = usePaneModeStore()
  const currentMode = modeStore((s) => s.currentMode)
  const setMode = modeStore((s) => s.setMode)
  const current = MODE_ITEMS.find((m) => m.mode === currentMode) ?? MODE_ITEMS[0]
  if (!current) return null
  const CurrentIcon = current.icon

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="bare"
          size="sm"
          type="button"
          disabled={disabled}
          aria-label={
            variant === 'row'
              ? `${t('modeSwitcherLabel')} · ${t(current.labelKey)}`
              : t(current.labelKey)
          }
          // mode-switch.spec.ts 契约(2026-09-13 矩阵 A #24):testid 定位 + data-mode
          // 反映当前模式(Ctrl+5 等快捷键切换后断言 data-mode 即时更新)。
          // 该 testid 自 spec 落地起缺失,2026-09-30 e2e 回归首次真正执行到断言才暴露。
          data-testid="mode-switcher"
          data-mode={currentMode}
          data-variant={variant}
          className={cn(
            '',
            variant === 'row'
              ? COMPOSER_MENU_ROW_CLASS
              : cn(
                  'mode-switcher-trigger flex shrink-0 items-center gap-1 rounded-md px-2 text-label font-medium transition-colors',
                  'bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                  'disabled:cursor-not-allowed disabled:opacity-50',
                ),
          )}
        >
          {variant === 'row' ? (
            <>
              <CurrentIcon className={COMPOSER_MENU_ROW_ICON_CLASS} />
              <span className="min-w-0 flex-1 truncate">{t('modeSwitcherLabel')}</span>
              <span className={COMPOSER_MENU_ROW_VALUE_CLASS}>{t(current.labelKey)}</span>
              <ChevronDown className={COMPOSER_MENU_ROW_CHEVRON_CLASS} aria-hidden />
            </>
          ) : (
            <>
              <CurrentIcon className="h-4 w-4" />
              {/* mode-switcher-text:窄容器由 globals.css @container 隐藏(sm: 是视口断点,
                  管不住 300px AI 面板;视口宽面板窄时文字会把底部 toolbar 挤到右组溢出重叠) */}
              <span className="mode-switcher-text hidden sm:inline">{t(current.labelKey)}</span>
              <ChevronDown className="h-3 w-3 opacity-60" />
            </>
          )}
        </Button>
      </DropdownMenuTrigger>
      {/* 触发器现嵌在 + 菜单(z-[2200])第一层,默认 z-popover 会被外层盖住;
          层级走 floating-layer 唯一源。 */}
      <DropdownMenuContent align="center" className={cn('w-56', NESTED_FLOATING_Z_CLASS)}>
        {MODE_ITEMS.map((item) => {
          const Icon = item.icon
          const active = item.mode === currentMode
          return (
            <DropdownMenuItem
              key={item.mode}
              // mode-switch.spec.ts 契约:mode-option-{mode} 定位 5 个模式选项
              data-testid={`mode-option-${item.mode}`}
              onSelect={() => setMode(item.mode)}
              className={cn('gap-2', active && 'bg-accent')}
            >
              <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="flex min-w-0 flex-col">
                <span className="text-body font-medium leading-tight">{t(item.labelKey)}</span>
                <span className="truncate text-label text-muted-foreground leading-tight">
                  {t(item.descKey)}
                </span>
              </span>
              {active && <Check className="ml-auto h-4 w-4 shrink-0" />}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
