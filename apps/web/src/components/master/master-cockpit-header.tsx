// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管驾驶舱的页头（2026-12-10 O76 第三十六刀），从 MasterCockpit 原样抽出。
 *
 * 一条横栏里塞了两套导航：工作面页签（智能体/动态）与四个动作
 * （记忆/偏好/工作区/总管对话）。对话不在这一页渲染（2026-12-11 起全局面板是唯一入口），
 * 所以「对话」是一个动作按钮，不是页签。
 *
 * 2026-12-15：1280–1535 停靠对话时，工作面收成「库/动态二选一」，
 * 这排页签从「只有窄屏可见」提升为「这一档也可见」；宽屏两栏都能看到时仍不重复出现。
 */
import { useTranslations } from 'next-intl'
import {
  Bot,
  Brain,
  LayoutDashboard,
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

const PANES: Array<{ key: CockpitPane; labelKey: string; icon: typeof MessageSquare }> = [
  { key: 'agents', labelKey: 'paneAgents', icon: LayoutGrid },
  { key: 'pulse', labelKey: 'panePulse', icon: PanelRightOpen },
]

/**
 * 页面顶栏：墨色实底条（2026-12-14 收口；2026-12-16 注释对齐纯色，无半透明无模糊）。
 *
 * 为什么要显式写暗档：`master-ink` 在两档里是**反义**的（亮档 #2c2823 深底、
 * 暗档 #f0eae0 浅底），`ink-foreground` 同样反转。单写 `bg-master-ink text-master-ink-foreground`
 * 在暗色主题下会变成「浅米色亮带 + 深字」，压在深色页面上像一条错位的贴纸。
 * 所以这一条按「两档都深」来配：亮档取 ink、暗档取 canvas（暗档 #1a1815，比页底更深），
 * 字色反着取。两处都用域内令牌，不写裸色。
 */
const BAR_BG = 'bg-master-ink text-master-ink-foreground dark:bg-master-canvas dark:text-master-ink'

/** 页头三枚动作按钮共用的**形状**；颜色全交给 `MasterButton` 的 `onDark` 档。
 *  显隐按**页头自身宽度**判（`@container`），不按视口：AI 面板一展开，
 *  驾驶舱可能只剩 600px，视口还是 1280 —— 按视口判会把主按钮挤出裁切。
 *  2026-12-16：窄容器不再整枚隐藏（那样手机上记忆/偏好/工作台永远点不到），
 *  改成只留图标、到 520px 以上再出文字，四枚动作都留得住。
 *  （2026-12-15：三枚原为裸 `<button>` + 手写色值，已收进域薄壳，见门 343 口径。） */
const ACTION_SHAPE = 'inline-flex h-8 shrink-0 gap-1 px-2 text-size-label @[520px]:px-2.5'

export interface MasterCockpitHeaderProps {
  pane: CockpitPane
  onPaneChange: (pane: CockpitPane) => void
  /** 1280–1535 且停靠对话：工作面收成页签，这排按钮要在宽档也显示。 */
  compactDock?: boolean
  onOpenMemory: () => void
  onOpenPersona: () => void
  onOpenWorkspace: () => void
  /** 打开运营抽屉（体检 / 经营账本 / 扩编 / 变现四页签，2026-12-17 起页头直达）。 */
  onOpenOps: () => void
  /** 打开全局唯一的 AI 面板并切到总管对话（这一页自己不再渲染对话框）。 */
  onOpenChat: () => void
}

export function MasterCockpitHeader({
  pane,
  onPaneChange,
  compactDock = false,
  onOpenMemory,
  onOpenPersona,
  onOpenWorkspace,
  onOpenOps,
  onOpenChat,
}: MasterCockpitHeaderProps) {
  const t = useTranslations('masterCockpit')
  return (
    <header
      className={cn(
        'flex h-11 shrink-0 items-center gap-1 overflow-hidden px-3 font-normal @container @[520px]:gap-2 @[520px]:px-4',
        BAR_BG,
      )}
    >
      {/* 黑金标识（2026-12-14 收口）：墨色实底条上压一块金色方牌 + 墨色机器人。
          这一页是全站唯一「总管」的落地页，光有四个字撑不住识别度；
          方牌是圆角矩形不是圆形，尺寸固定 24，不随标题字号走。
          底色取墨、字色取金，正好是这一页的主色关系；两档主题各有对应令牌，不写裸色。 */}
      <span
        aria-hidden
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-master-gold"
      >
        <Bot className="h-3.5 w-3.5 text-master-ink dark:text-master-canvas" />
      </span>
      <span className="shrink-0 whitespace-nowrap section-title-sm">{t('brand')}</span>
      {!compactDock && (
        <span className="hidden min-w-0 truncate text-size-caption text-master-ink-foreground/55 dark:text-master-ink/55 @[600px]:inline">
          {t('tagline')}
        </span>
      )}

      <nav
        aria-label={t('navAria')}
        className={cn(
          'ml-auto flex shrink-0 items-center gap-0.5 rounded-md bg-master-ink-foreground/10 p-0.5 dark:bg-master-ink/10',
          !compactDock && 'lg:hidden',
        )}
      >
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
              aria-label={t(item.labelKey)}
              className={cn(
                'h-auto',
                'inline-flex items-center gap-1 rounded-md px-2 py-1 text-size-caption transition',
                active
                  ? 'bg-master-ink-foreground font-medium text-master-ink dark:bg-master-ink dark:text-master-canvas'
                  : 'text-master-ink-foreground/70 hover:bg-master-ink-foreground/10 hover:text-master-ink-foreground dark:text-master-ink/70 dark:hover:bg-master-ink/10 dark:hover:text-master-ink',
              )}
            >
              <Icon className="h-3 w-3" aria-hidden />
              <span className="hidden @[440px]:inline">{t(item.labelKey)}</span>
            </Button>
          )
        })}
      </nav>

      {/* 窄容器（手机 / 被对话面板挤窄）先收起状态数字，等 @760px 有地方了再显示，
          避免它把最右边的「总管对话」挤出裁切。 */}
      <div className={cn('shrink-0', compactDock ? 'hidden' : 'hidden @[760px]:block lg:ml-auto')}>
        <MasterStatusBar onDark />
      </div>

      <MasterButton
        tone="onDark"
        size="caption"
        onClick={onOpenMemory}
        aria-label={t('actionMemory')}
        className={ACTION_SHAPE}
      >
        <Brain className="h-3.5 w-3.5" aria-hidden />
        <span className="hidden @[520px]:inline">{t('actionMemory')}</span>
      </MasterButton>

      <MasterButton
        tone="onDark"
        size="caption"
        onClick={onOpenPersona}
        aria-label={t('actionPersona')}
        className={ACTION_SHAPE}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
        <span className="hidden @[520px]:inline">{t('actionPersona')}</span>
      </MasterButton>

      <MasterButton
        tone="onDark"
        size="caption"
        onClick={onOpenWorkspace}
        aria-label={t('actionWorkspace')}
        className={ACTION_SHAPE}
      >
        <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
        <span className="hidden @[520px]:inline">{t('actionWorkspace')}</span>
      </MasterButton>

      {/* 2026-12-17：运营四屏（体检 / 经营账本 / 扩编 / 变现）此前只能从动态栏或深链进，
          页头这一棵直达入口打开同一个抽屉（抽屉内页签原地切换），入口不再藏在二级。 */}
      <MasterButton
        tone="onDark"
        size="caption"
        onClick={onOpenOps}
        aria-label={t('actionOps')}
        className={ACTION_SHAPE}
      >
        <LayoutDashboard className="h-3.5 w-3.5" aria-hidden />
        <span className="hidden @[520px]:inline">{t('actionOps')}</span>
      </MasterButton>

      <MasterButton
        tone="inkSolid"
        size="label"
        onClick={onOpenChat}
        aria-label={t('openChatAria')}
        // 墨底条上不能再放墨底主按钮（同色融掉），这一处翻成金底墨字：
        // 用的仍是域内令牌，不写裸色；悬停走基座的 opacity-90。
        className="h-8 shrink-0 gap-1 bg-master-gold px-2 text-master-ink dark:text-master-canvas @[520px]:px-3"
      >
        <MessageSquare className="h-3.5 w-3.5" aria-hidden />
        <span className="hidden @[520px]:inline">{t('openChat')}</span>
      </MasterButton>
    </header>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
