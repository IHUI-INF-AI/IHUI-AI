// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管驾驶舱的页头（2026-12-10 O76 第三十六刀），从 MasterCockpit 原样抽出。
 *
 * 一条横栏里塞了两套导航：窄屏的两段胶囊（智能体/动态）与宽屏的四个动作
 * （记忆/偏好/工作区/总管对话）。对话不在这一页渲染（2026-12-11 起全局面板是唯一入口），
 * 所以「对话」是一个动作按钮，不是页签。
 */
import {
  Bot,
  Brain,
  LayoutGrid,
  MessageSquare,
  PanelRightOpen,
  SlidersHorizontal,
} from 'lucide-react'

import { MasterStatusBar } from './MasterStatusBar'
import { cn } from '@/lib/utils'
import { Button } from '@ihui/ui-react'
import { MasterButton } from '@/components/master/master-button'

export type CockpitPane = 'agents' | 'pulse'

const PANES: Array<{ key: CockpitPane; label: string; icon: typeof MessageSquare }> = [
  { key: 'agents', label: '智能体', icon: LayoutGrid },
  { key: 'pulse', label: '动态', icon: PanelRightOpen },
]

/**
 * 页面顶栏：墨色玻璃条（2026-12-14 收口）。
 *
 * 为什么要显式写暗档：`master-ink` 在两档里是**反义**的（亮档 #2c2823 深底、
 * 暗档 #f0eae0 浅底），`ink-foreground` 同样反转。单写 `bg-master-ink text-master-ink-foreground`
 * 在暗色主题下会变成「浅米色亮带 + 深字」，压在深色页面上像一条错位的贴纸。
 * 所以这一条按「两档都深」来配：亮档取 ink、暗档取 canvas（暗档 #1a1815，比页底更深），
 * 字色反着取。两处都用域内令牌，不写裸色。
 */
const BAR_BG = 'bg-master-ink text-master-ink-foreground dark:bg-master-canvas dark:text-master-ink'

/** 宽屏那四个动作按钮共用的形状；只换图标与文案，不各写一套 class。
 *  2026-12-14：页头改成墨色玻璃条后，描边与文字走「浅色压深底」那一档；
 *  原来是浅底上的 `border-master-soft-4 + ink-muted`，压到墨底上等于消失。
 *  显隐按**页头自身宽度**判（`@container`），不按视口：AI 面板一展开，
 *  驾驶舱可能只剩 600px，视口还是 1280 —— 按视口判会把主按钮挤出裁切。 */
const ACTION_BUTTON =
  'hidden h-8 shrink-0 items-center gap-1 rounded-md border border-master-ink-foreground/20 px-2.5 text-xs text-master-ink-foreground/80 transition hover:bg-master-ink-foreground/10 hover:text-master-ink-foreground dark:border-master-ink/20 dark:text-master-ink/80 dark:hover:bg-master-ink/10 dark:hover:text-master-ink @[520px]:inline-flex'

export interface MasterCockpitHeaderProps {
  pane: CockpitPane
  onPaneChange: (pane: CockpitPane) => void
  onOpenMemory: () => void
  onOpenPersona: () => void
  onOpenWorkspace: () => void
  /** 打开全局唯一的 AI 面板并切到总管对话（这一页自己不再渲染对话框）。 */
  onOpenChat: () => void
}

export function MasterCockpitHeader({
  pane,
  onPaneChange,
  onOpenMemory,
  onOpenPersona,
  onOpenWorkspace,
  onOpenChat,
}: MasterCockpitHeaderProps) {
  return (
    <header
      className={cn(
        'flex h-11 shrink-0 items-center gap-2 overflow-hidden px-4 font-normal backdrop-blur-xl @container',
        BAR_BG,
      )}
    >
      {/* 黑金标识（2026-12-14 收口）：墨色玻璃条上压一块金色方牌 + 墨色机器人。
          这一页是全站唯一「总管」的落地页，光有四个字撑不住识别度；
          方牌是圆角矩形不是圆形，尺寸固定 24，不随标题字号走。
          底色取墨、字色取金，正好是这一页的主色关系；两档主题各有对应令牌，不写裸色。 */}
      <span
        aria-hidden
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-master-gold"
      >
        <Bot className="h-3.5 w-3.5 text-master-ink dark:text-master-canvas" />
      </span>
      <span className="shrink-0 whitespace-nowrap section-title-sm">AI 总管</span>
      <span className="hidden min-w-0 truncate text-size-caption text-master-ink-foreground/55 dark:text-master-ink/55 @[600px]:inline">
        一个入口，调度、对话、增删、操控全部智能体
      </span>

      <nav className="ml-auto flex shrink-0 items-center gap-0.5 rounded-md bg-master-ink-foreground/10 p-0.5 dark:bg-master-ink/10 lg:hidden">
        {PANES.map((item) => {
          const Icon = item.icon
          const active = pane === item.key
          return (
            <Button
              variant="bare"
              key={item.key}
              type="button"
              onClick={() => onPaneChange(item.key)}
              aria-pressed={active}
              className={cn(
                'h-auto',
                'inline-flex items-center gap-1 rounded-md px-2 py-1 text-size-caption transition',
                active
                  ? 'bg-master-ink-foreground font-medium text-master-ink dark:bg-master-ink dark:text-master-canvas'
                  : 'text-master-ink-foreground/70 hover:bg-master-ink-foreground/10 hover:text-master-ink-foreground dark:text-master-ink/70 dark:hover:bg-master-ink/10 dark:hover:text-master-ink',
              )}
            >
              <Icon className="h-3 w-3" aria-hidden />
              {item.label}
            </Button>
          )
        })}
      </nav>

      <div className="shrink-0 lg:ml-auto">
        <MasterStatusBar onDark />
      </div>

      <button type="button" onClick={onOpenMemory} className={ACTION_BUTTON}>
        <Brain className="h-3.5 w-3.5" aria-hidden />
        记忆
      </button>

      <button type="button" onClick={onOpenPersona} className={ACTION_BUTTON}>
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
        偏好
      </button>

      <button type="button" onClick={onOpenWorkspace} className={ACTION_BUTTON}>
        <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
        工作台
      </button>

      <MasterButton
        tone="inkSolid"
        size="label"
        onClick={onOpenChat}
        aria-label="打开总管对话（右侧 AI 面板）"
        // 墨底条上不能再放墨底主按钮（同色融掉），这一处翻成金底墨字：
        // 用的仍是域内令牌，不写裸色；悬停走基座的 opacity-90。
        className="h-8 shrink-0 gap-1 border-master-gold bg-master-gold text-master-ink dark:text-master-canvas"
      >
        <MessageSquare className="h-3.5 w-3.5" aria-hidden />
        总管对话
      </MasterButton>
    </header>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
