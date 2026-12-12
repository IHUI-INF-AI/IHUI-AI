// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { Keyboard, X } from 'lucide-react'
import { TapTarget } from '@ihui/ui-react'

/** 快捷键条目 */
export interface ShortcutItem {
  /** 键组合(如 "↑/↓" / "?" / "Esc") */
  keys: string
  /** i18n key — 描述,在 render 内调 t() 翻译 */
  i18nKey: string
}

export interface ShortcutGroup {
  /** i18n key */
  i18nKey: string
  items: ShortcutItem[]
}

/** 快捷键分组(模块级 const 避免每次 render 重新创建) */
export const SHORTCUT_GROUPS: ReadonlyArray<ShortcutGroup> = [
  {
    i18nKey: 'shortcutsGroupNav',
    items: [
      { keys: '↑/↓', i18nKey: 'shortcutSectionNav' },
      { keys: 'Home/End', i18nKey: 'shortcutSectionFirstLast' },
    ],
  },
  {
    i18nKey: 'shortcutsGroupPane',
    items: [
      // 2026-09-22:`?` 的键位唯一归属全局快捷键面板(use-permission-mode-cycle),
      // 本面板帮助只由 header 钮开,故此处不再文档化 `?`(原文案"按 ? 打开/关闭"已失真)。
      { keys: 'Esc', i18nKey: 'shortcutCloseHelp' },
    ],
  },
  {
    i18nKey: 'shortcutsGroupTrigger',
    items: [
      { keys: 'Ctrl+Shift+J', i18nKey: 'shortcutTogglePane' },
      { keys: '↑', i18nKey: 'shortcutOpenPane' },
    ],
  },
]

export interface AgentTaskHelpPanelProps {
  t: (key: string) => string
  onClose: () => void
}

/**
 * v13 键盘快捷键帮助面板(VSCode 风格,按 ? 弹出,Esc 关闭)。
 * 纯展示 + 一个关闭回调，键位表是模块级常量，不在 render 里重建。
 */
export function AgentTaskHelpPanel(props: AgentTaskHelpPanelProps) {
  const { t, onClose } = props

  return (
    <div
      id="pane-help-panel"
      role="dialog"
      aria-label={t('helpPanelTitle')}
      className="shrink-0 bg-muted/40 px-3 py-2"
      data-testid="pane-help-panel"
    >
      <div className="mb-1.5 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-size-caption font-medium text-foreground">
          <Keyboard className="h-3 w-3 text-muted-foreground" aria-hidden />
          {t('helpPanelTitle')}
        </div>
        <TapTarget
          type="button"
          onClick={onClose}
          aria-label={t('helpClose')}
          className="inline-flex h-4 w-4 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground"
          data-testid="pane-help-close"
        >
          <X className="h-2.5 w-2.5" />
        </TapTarget>
      </div>
      <div
        className="space-y-2"
        role="list"
        aria-label={t('helpPanelTitle')}
        data-testid="pane-help-groups"
      >
        {SHORTCUT_GROUPS.map((group) => (
          <div key={group.i18nKey} role="listitem" className="space-y-0.5">
            <div className="text-size-badge font-medium uppercase tracking-wider text-muted-foreground/60">
              {t(group.i18nKey)}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => (
                <li
                  key={item.i18nKey}
                  className="flex items-center justify-between gap-2 text-size-badge text-muted-foreground/80"
                >
                  <span>{t(item.i18nKey)}</span>
                  <kbd className="inline-flex h-4 shrink-0 items-center rounded-md border border-stroke-subtle bg-background px-1 font-mono text-size-badge font-medium text-foreground/80 shadow-elevation-sm">
                    {item.keys}
                  </kbd>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
