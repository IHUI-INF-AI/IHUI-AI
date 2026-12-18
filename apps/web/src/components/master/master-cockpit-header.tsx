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
 *
 * 2026-12-19：顶栏从「一排描边小方框」收成三层——左品牌 / 中页签 / 右文字动作 + 唯一实底主钮。
 * 四个次级动作改无框文字按钮（悬停才出浅灰底），页签选中态改浮起的白 / 黑胶囊，
 * 全行只留「总管对话」一个实底按钮；仍守纯白 / 纯黑底，页头整块零描边、零分隔线。
 * 各档显隐阈值按实测宽度重排（动作文字 @[600px]、副标题 @[840px]），
 * 避免 1280 停靠档或窄桌面下顶栏被 overflow-hidden 裁掉。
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
 * 页面顶栏：纯白 / 纯黑中性条（2026-12-18 李总定档回归；2026-12-19 收掉描边小方框）。
 *
 * 历史：2026-12-14 曾把这一条收成「墨色实底条」（亮档深棕墨底 + 金色方牌 + 金底对话钮），
 * 2026-12-18 李总否决，明确要求工作区纯白（亮）/ 纯黑（暗）——顶栏不再反色、不再压金，
 * 与页身同一张纯白 / 纯黑底，识别度靠墨底白字的方牌与「总管对话」主按钮承接，
 * 两档自动随 ink / ink-foreground 反转，不写裸色。
 * 2026-12-19 李总追问「那边界就一根线合理吗」「那不还有根底部描边吗」：把压在线上方的
 * 四枚描边小方框收成无框文字按钮、页签选中态改浮起的白 / 黑胶囊，并把页头底部那根
 * 分隔线也彻底去掉——整条页头零描边，只靠 48px 自身高度与内容区 p-3 的 12px 留白分层。
 */
const BAR_BG = 'bg-master-canvas text-master-ink'

/** 页头四枚次级动作共用的**形状**：无框文字按钮，走通用 `Button variant="bare"`。
 *  2026-12-19 立：纯白 / 纯黑页面上四枚描边小方框与分隔线、卡片边叠在一起太碎，
 *  改成平时只有图标和字（`ink-muted`），悬停才浮出浅灰 `soft` 底并把字色提到 `ink`；
 *  `h-auto + py-2`（16px 行高）落 32px，与页签槽、右侧主钮同高，不写 `h-8` 覆盖通用 Button 档位。
 *  显隐按**页头自身宽度**判（`@container`），不按视口：AI 面板一展开，
 *  驾驶舱可能只剩 600px，视口还是 1280 —— 按视口判会把主钮挤出裁切。
 *  2026-12-16：窄容器不再整枚隐藏（那样手机上记忆/偏好/工作台永远点不到），只留图标；
 *  2026-12-19：出文字的阈值从 520 提到 600 —— 520–600 档同时出四枚文字会超过容器被裁。 */
const ACTION_SHAPE =
  'inline-flex h-auto shrink-0 gap-1 rounded-md px-2 py-2 text-size-label text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink'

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
        className={cn(
          'ml-auto flex shrink-0 items-center gap-0.5 rounded-lg bg-master-soft p-0.5',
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
                'inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-size-label transition',
                active
                  ? 'bg-master-surface font-medium text-master-ink shadow-elevation-sm'
                  : 'text-master-ink-muted hover:bg-master-soft-4 hover:text-master-ink',
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden />
              <span className="hidden @[440px]:inline">{t(item.labelKey)}</span>
            </Button>
          )
        })}
      </nav>

      {/* 窄容器（手机 / 被对话面板挤窄）先收起状态数字，等 @760px 有地方了再显示，
          避免它把最右边的「总管对话」挤出裁切。 */}
      <div className={cn('shrink-0', compactDock ? 'hidden' : 'hidden @[760px]:block lg:ml-auto')}>
        <MasterStatusBar />
      </div>

      {/* 四枚次级动作收成一组无框文字按钮：组内 2–4px 紧贴，把「总管对话」这个唯一实底主钮衬出来。 */}
      <div className="flex shrink-0 items-center gap-0.5 @[520px]:gap-1">
        <Button
          variant="bare"
          onClick={onOpenMemory}
          aria-label={t('actionMemory')}
          className={ACTION_SHAPE}
        >
          <Brain className="h-3.5 w-3.5" aria-hidden />
          <span className="hidden @[600px]:inline">{t('actionMemory')}</span>
        </Button>

        <Button
          variant="bare"
          onClick={onOpenPersona}
          aria-label={t('actionPersona')}
          className={ACTION_SHAPE}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
          <span className="hidden @[600px]:inline">{t('actionPersona')}</span>
        </Button>

        <Button
          variant="bare"
          onClick={onOpenWorkspace}
          aria-label={t('actionWorkspace')}
          className={ACTION_SHAPE}
        >
          <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
          <span className="hidden @[600px]:inline">{t('actionWorkspace')}</span>
        </Button>

        {/* 2026-12-17：运营四屏（体检 / 经营账本 / 扩编 / 变现）此前只能从动态栏或深链进，
            页头这一棵直达入口打开同一个抽屉（抽屉内页签原地切换），入口不再藏在二级。 */}
        <Button
          variant="bare"
          onClick={onOpenOps}
          aria-label={t('actionOps')}
          className={ACTION_SHAPE}
        >
          <LayoutDashboard className="h-3.5 w-3.5" aria-hidden />
          <span className="hidden @[600px]:inline">{t('actionOps')}</span>
        </Button>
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
