// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管驾驶舱的页头（2026-12-10 O76 第三十六刀），从 MasterCockpit 原样抽出。
 *
 * 一条横栏里塞了两套导航：工作面页签（智能体/动态）与动作
 * （2026-12-19 起：页头只留「运营」「更多 ▾（记忆 / 偏好 / 工作台）」与唯一实底主钮「总管对话」）。
 * 对话不在这一页渲染（2026-12-11 起全局面板是唯一入口），
 * 所以「对话」是一个动作按钮，不是页签。
 *
 * 2026-12-15：1280–1535 停靠对话时，工作面收成「库/动态二选一」，
 * 这排页签从「只有窄屏可见」提升为「这一档也可见」；宽屏两栏都能看到时仍不重复出现。
 *
 * 2026-12-19：顶栏从「一排描边小方框」收成三层——左品牌 / 中页签 / 右文字动作 + 唯一实底主钮。
 * 四个次级动作改无框文字按钮（悬停才出浅灰底），页签选中态改浮起的白 / 黑胶囊，
 * 全行只留「总管对话」一个实底按钮；仍守纯白 / 纯黑底、仍只有底部一根发丝线。
 * 各档显隐阈值按实测宽度重排（动作文字 @[600px]、副标题 @[840px]），
 * 避免 1280 停靠档或窄桌面下顶栏被 overflow-hidden 裁掉。
 */
import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  Bot,
  Brain,
  Compass,
  FolderGit2,
  LayoutDashboard,
  LayoutGrid,
  MessageSquare,
  MoreHorizontal,
  PanelRightOpen,
  ScrollText,
  SlidersHorizontal,
} from 'lucide-react'

import { PortalPanel } from '@/components/feedback/portal-panel'
import { MasterStatusBar } from './MasterStatusBar'
import { MASTER_FOCUS_RING } from './master-form-fields'
import { cn } from '@/lib/utils'
import { Button } from '@ihui/ui-react'
import { MasterButton } from '@/components/master/master-button'

export type CockpitPane = 'agents' | 'pulse'

const PANES: Array<{ key: CockpitPane; labelKey: string; icon: typeof MessageSquare }> = [
  { key: 'agents', labelKey: 'paneAgents', icon: LayoutGrid },
  { key: 'pulse', labelKey: 'panePulse', icon: PanelRightOpen },
]

/**
 * 页面顶栏：纯白 / 纯黑中性条（2026-12-18 李总定档回归；2026-12-19 收掉描边小方框）。
 *
 * 历史：2026-12-14 曾把这一条收成「墨色实底条」（亮档深棕墨底 + 金色方牌 + 金底对话钮），
 * 2026-12-18 李总否决，明确要求工作区纯白（亮）/ 纯黑（暗）——顶栏不再反色、不再压金，
 * 与页身同一张纯白 / 纯黑底，只留底部一条发丝分隔线与正文分开；识别度靠墨底白字的方牌
 * 与墨底白字的「总管对话」主按钮承接，两档自动随 ink / ink-foreground 反转，不写裸色。
 * 2026-12-19 李总追问「那边界就一根线合理吗」：线保留，但把压在线上方的四枚描边小方框
 * 收成无框文字按钮、页签选中态改浮起的白 / 黑胶囊（不再与主钮争黑），让一根线独自完成分层。
 */
const BAR_BG = 'bg-master-canvas text-master-ink'

/** 页头四枚次级动作共用的**形状**：无框文字按钮，走通用 `Button variant="ghost"`。
 *  2026-12-19 立：纯白 / 纯黑页面上四枚描边小方框与分隔线、卡片边叠在一起太碎，
 *  改成平时只有图标和字（`ink-muted`），悬停才浮出浅灰 `soft` 底并把字色提到 `ink`；
 *  `h-auto + py-2`（16px 行高）落 32px，与页签槽、右侧主钮同高，不写 `h-8` 覆盖通用 Button 档位。
 *  显隐按**页头自身宽度**判（`@container`），不按视口：AI 面板一展开，
 *  驾驶舱可能只剩 600px，视口还是 1280 —— 按视口判会把主钮挤出裁切。
 *  2026-12-16：窄容器不再整枚隐藏（那样手机上记忆/偏好/工作台永远点不到），只留图标；
 *  2026-12-19：出文字的阈值从 520 提到 600 —— 520–600 档同时出四枚文字会超过容器被裁。 */
const ACTION_SHAPE =
  'inline-flex h-auto shrink-0 gap-1 rounded-md text-size-label text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink'

interface MasterCockpitHeaderProps {
  pane: CockpitPane
  /** 2027-01-01 Y1-Q1-02：首屏是否为「总览」三块；false 时才展开智能体/动态二级栏。 */
  homeActive: boolean
  onOpenHome: () => void
  onPaneChange: (pane: CockpitPane) => void
  /** 1280–1535 且停靠对话：工作面收成页签，这排按钮要在宽档也显示。 */
  compactDock?: boolean
  onOpenMemory: () => void
  onOpenPersona: () => void
  onOpenWorkspace: () => void
  /** 打开「项目档案」弹层：切换总管可读取的项目，看档案并交给总管（2026-12-19）。 */
  onOpenProject: () => void
  /** 打开运营工作区面板（体检 / 经营账本 / 扩编 / 变现四页签，2026-12-17 起页头直达）。 */
  onOpenOps: () => void
  /** 打开服务端操作记录：在总管里对智能体做过的增删改、启停、恢复与回滚。 */
  onOpenAudit: () => void
  /** 打开全局唯一的 AI 面板并切到总管对话（这一页自己不再渲染对话框）。 */
  onOpenChat: () => void
  /** Y1-Q2-03：状态条三格点开活动流后「查看全部」的去向（复用驾驶舱任务 / 审批出口）。 */
  onOpenActivity?: React.ComponentProps<typeof MasterStatusBar>['onOpenActivity']
  /** Y1-Q2-04：活动流失败行三选一恢复入口。 */
  onFollowupRun?: React.ComponentProps<typeof MasterStatusBar>['onFollowupRun']
}

export function MasterCockpitHeader({
  pane,
  homeActive,
  onOpenHome,
  onPaneChange,
  compactDock = false,
  onOpenMemory,
  onOpenPersona,
  onOpenWorkspace,
  onOpenProject,
  onOpenOps,
  onOpenAudit,
  onOpenChat,
  onOpenActivity,
  onFollowupRun,
}: MasterCockpitHeaderProps) {
  const t = useTranslations('masterCockpit')
  // 2026-12-19：顶栏减负 —— 记忆 / 偏好 / 工作台三枚收进「更多」菜单，
  // 横栏只留「运营」这一枚直达 + 「更多」+ 唯一实底主钮「总管对话」。
  // 弹出层用全项目统一的 PortalPanel（脱离 header 的 overflow-hidden 裁剪，
  // 自带外点 / Esc 关闭与层栈互斥）。
  const [moreOpen, setMoreOpen] = React.useState(false)
  const moreAnchorRef = React.useRef<HTMLSpanElement | null>(null)
  const moreMenuRef = React.useRef<HTMLDivElement | null>(null)
  // Esc / 点外面收起菜单时把焦点还给触发器；键盘用户不会一脚踏空回到页面顶部。
  const closeMore = React.useCallback(() => {
    setMoreOpen(false)
    moreAnchorRef.current?.querySelector('button')?.focus()
  }, [])
  const runMoreAction = (action: () => void) => () => {
    setMoreOpen(false)
    // 先把焦点还给「更多」触发器再执行动作：随后打开的弹层（项目 / 记忆 / 偏好）
    // 会把焦点接进弹层，关掉弹层时才能还给这颗按钮，而不是落到页面顶上。
    moreAnchorRef.current?.querySelector('button')?.focus()
    action()
  }
  // 打开后把焦点送进菜单第一项；方向键 / Home / End 在菜单项间移动。
  React.useEffect(() => {
    if (!moreOpen) return
    const timer = window.setTimeout(() => {
      moreMenuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [moreOpen])
  const onMenuItemKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (
      event.key !== 'ArrowDown' &&
      event.key !== 'ArrowUp' &&
      event.key !== 'Home' &&
      event.key !== 'End'
    ) {
      return
    }
    const items = Array.from(
      moreMenuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [],
    )
    if (items.length === 0) return
    event.preventDefault()
    const index = Math.max(0, items.indexOf(event.currentTarget))
    const next =
      event.key === 'ArrowDown'
        ? (index + 1) % items.length
        : event.key === 'ArrowUp'
          ? (index - 1 + items.length) % items.length
          : event.key === 'Home'
            ? 0
            : items.length - 1
    items[next]?.focus()
  }
  return (
    <header
      className={cn(
        'flex h-12 shrink-0 items-center gap-1 overflow-hidden px-3 font-normal @container @[520px]:gap-1.5 @[840px]:gap-2',
        BAR_BG,
      )}
    >
      {/* 总管方牌（2026-12-18 回归中性）：纯白 / 纯黑顶栏上压一块墨底白字的圆角方牌。
          这一页是全站唯一「总管」的落地页，光有四个字撑不住识别度；
          方牌是圆角矩形不是圆形，尺寸固定 24，不随标题字号走。
          亮档墨底白字、暗档白底黑字（ink / ink-foreground 自动反转），不再用金色。 */}
      <span
        aria-hidden
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-master-ink text-master-ink-foreground"
      >
        <Bot className="h-3.5 w-3.5" />
      </span>
      <span className="shrink-0 whitespace-nowrap section-title-sm">{t('brand')}</span>
      {!compactDock && (
        <span className="hidden min-w-0 truncate text-size-caption text-master-ink-subtle @[840px]:inline">
          {t('tagline')}
        </span>
      )}

      <nav
        aria-label={t('navAria')}
        className="ml-auto flex shrink-0 items-center gap-0.5 rounded-lg bg-master-soft p-0.5"
      >
        <Button
          size="xs"
          variant={homeActive ? 'secondary' : 'ghost'}
          type="button"
          data-testid="master-cockpit-home-tab"
          onClick={onOpenHome}
          aria-pressed={homeActive}
          aria-label={t('homeOverview')}
          className="gap-1 text-size-label"
        >
          <Compass className="h-3.5 w-3.5" aria-hidden />
          <span className="hidden @[440px]:inline">{t('homeOverview')}</span>
        </Button>
        {PANES.map((item) => {
          const Icon = item.icon
          const label = t(item.labelKey)
          const active = !homeActive && pane === item.key
          return (
            <Button
              size="xs"
              variant={active ? 'secondary' : 'ghost'}
              key={item.key}
              type="button"
              data-testid={`master-cockpit-pane-tab-${item.key}`}
              onClick={() => onPaneChange(item.key)}
              aria-pressed={active}
              aria-label={label}
              className="gap-1 text-size-label"
            >
              <Icon className="h-3.5 w-3.5" aria-hidden />
              <span className="hidden @[440px]:inline">{label}</span>
            </Button>
          )
        })}
      </nav>

      {/* 窄容器（手机 / 被对话面板挤窄）先收起状态数字，等 @760px 有地方了再显示，
          避免它把最右边的「总管对话」挤出裁切。 */}
      <div className={cn('shrink-0', compactDock ? 'hidden' : 'hidden @[760px]:block lg:ml-auto')}>
        <MasterStatusBar onOpenActivity={onOpenActivity} onFollowupRun={onFollowupRun} />
      </div>

      {/* 2026-12-19 顶栏减负：三枚次级动作（记忆 / 偏好 / 工作台）收进「更多」，
          横栏只留「运营」这一枚直达与「更多」菜单；「总管对话」仍是唯一实底主钮。 */}
      <div className="flex shrink-0 items-center gap-0.5 @[520px]:gap-1">
        {/* 2026-12-17：运营四屏（体检 / 经营账本 / 扩编 / 变现）此前只能从动态栏或深链进，
            页头这一棵直达入口打开同一个固定工作区面板（页签原地切换），入口不再藏在二级。 */}
        <Button
          variant="ghost"
          data-testid="master-cockpit-ops"
          onClick={onOpenOps}
          aria-label={t('actionOps')}
          padX="2"
          padY="2"
          className={ACTION_SHAPE}
        >
          <LayoutDashboard className="h-3.5 w-3.5" aria-hidden />
          <span className="hidden @[600px]:inline">{t('actionOps')}</span>
        </Button>

        <span ref={moreAnchorRef} className="relative flex shrink-0">
          <Button
            variant="ghost"
            onClick={() => setMoreOpen((open) => !open)}
            aria-label={t('moreAria')}
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            padX="2"
            padY="2"
            className={ACTION_SHAPE}
          >
            <MoreHorizontal className="h-3.5 w-3.5" aria-hidden />
            <span className="hidden @[600px]:inline">{t('more')}</span>
          </Button>
          <PortalPanel
            open={moreOpen}
            anchorRef={moreAnchorRef}
            side="bottom"
            align="center"
            onClose={closeMore}
            role="menu"
            overlayId="master-cockpit-more"
            testId="master-cockpit-more-menu"
            panelRef={moreMenuRef}
            className="w-[168px] rounded-xl border border-line-container bg-master-surface p-1.5 shadow-elevation-xl"
          >
            <Button
              variant="ghost"
              size="auto"
              type="button"
              role="menuitem"
              onClick={runMoreAction(onOpenProject)}
              onKeyDown={onMenuItemKeyDown}
              padX="2"
              padY="1.5"
              className={`flex w-full items-center gap-2 rounded-md text-left text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink focus-visible:bg-master-soft focus-visible:text-master-ink ${MASTER_FOCUS_RING}`}
            >
              <FolderGit2 className="h-3.5 w-3.5" aria-hidden />
              {t('actionProject')}
            </Button>
            <Button
              variant="ghost"
              size="auto"
              type="button"
              role="menuitem"
              onClick={runMoreAction(onOpenMemory)}
              onKeyDown={onMenuItemKeyDown}
              padX="2"
              padY="1.5"
              className={`flex w-full items-center gap-2 rounded-md text-left text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink focus-visible:bg-master-soft focus-visible:text-master-ink ${MASTER_FOCUS_RING}`}
            >
              <Brain className="h-3.5 w-3.5" aria-hidden />
              {t('actionMemory')}
            </Button>
            <Button
              variant="ghost"
              size="auto"
              type="button"
              role="menuitem"
              onClick={runMoreAction(onOpenPersona)}
              onKeyDown={onMenuItemKeyDown}
              padX="2"
              padY="1.5"
              className={`flex w-full items-center gap-2 rounded-md text-left text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink focus-visible:bg-master-soft focus-visible:text-master-ink ${MASTER_FOCUS_RING}`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
              {t('actionPersona')}
            </Button>
            <Button
              variant="ghost"
              size="auto"
              type="button"
              role="menuitem"
              onClick={runMoreAction(onOpenWorkspace)}
              onKeyDown={onMenuItemKeyDown}
              padX="2"
              padY="1.5"
              className={`flex w-full items-center gap-2 rounded-md text-left text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink focus-visible:bg-master-soft focus-visible:text-master-ink ${MASTER_FOCUS_RING}`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
              {t('actionWorkspace')}
            </Button>
            <Button
              variant="ghost"
              size="auto"
              type="button"
              role="menuitem"
              onClick={runMoreAction(onOpenAudit)}
              onKeyDown={onMenuItemKeyDown}
              padX="2"
              padY="1.5"
              className={`flex w-full items-center gap-2 rounded-md text-left text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink focus-visible:bg-master-soft focus-visible:text-master-ink ${MASTER_FOCUS_RING}`}
            >
              <ScrollText className="h-3.5 w-3.5" aria-hidden />
              {t('actionAudit')}
            </Button>
          </PortalPanel>
        </span>
      </div>

      <MasterButton
        tone="inkSolid"
        size="label"
        onClick={onOpenChat}
        aria-label={t('openChatAria')}
        // 纯白 / 纯黑顶栏上的唯一实底主操作：墨底白字（暗档白底黑字），不再压金。
        className="h-8 shrink-0 gap-1 px-2.5 @[600px]:px-3"
      >
        <MessageSquare className="h-3.5 w-3.5" aria-hidden />
        <span className="hidden @[600px]:inline">{t('openChat')}</span>
      </MasterButton>
    </header>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
