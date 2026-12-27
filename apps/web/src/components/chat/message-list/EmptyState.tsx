// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { Loading } from '@ihui/ui-react'
import { PromptTemplates } from '@/components/ai/prompt-templates'
import { BrandSlogan } from '@/components/brand/BrandSlogan'
import { Xiaofang } from '@/components/brand/Xiaofang'

interface EmptyStateProps {
  isLoading?: boolean
  loadingLabel?: string
  emptyTitle: string
  emptyHint: string
  /** 空态附加内容(总管等宿主追加开屏提示;不改变空态主体与交互模板)。 */
  extra?: ReactNode
  /** 附加内容较多时(如总管开屏:今日总账 + 欢迎语)在中等高度收紧装饰件,把空间让给正文。 */
  denseExtra?: boolean
  /** 深链锚点失败等场景置 false:只显示空态文案,不渲染「开始新任务」模板。 */
  showTemplates?: boolean
  onTemplateSelect?: (content: string) => void
  /** 平台口号(2026-12-01 立):只在「刚打开」的欢迎空态出现,锚点失败等异常态不渲染。 */
  brandSlogan?: string
  t: (key: string) => string
}

/**
 * 空态随容器高度的三档布局(2026-12-10 用户定档「88% 高时空态太空」)。
 * - compact(<323):短容器,隐去吉祥物/口号,只留标题与 chips(400×360 不裁切)。
 * - tall(≥620):高容器(88% 浮窗的消息区约 700),欢迎块从"垂直居中"改成"贴上方 10% 起步",
 *   把下半屏让给输入区;纯居中时上下各留 180px 空洞,读起来像"内容散了"。
 * - 中间档沿用居中。
 */
export function emptyStateLayout(height: number): {
  compact: boolean
  tall: boolean
  padTop: number
} {
  const h = Number.isFinite(height) && height > 0 ? height : 0
  return {
    compact: h > 0 && h < 323,
    tall: h >= 620,
    padTop: h >= 620 ? Math.round(h * 0.1) : 0,
  }
}

/** 空状态:引导模板 + 加载/标题提示(2026-07-28 立)。 */
export function EmptyState({
  isLoading,
  loadingLabel,
  emptyTitle,
  emptyHint,
  extra,
  denseExtra = false,
  showTemplates = true,
  onTemplateSelect,
  brandSlogan,
  t,
}: EmptyStateProps) {
  const pathname = usePathname()
  // P2-11(2026-12-04):固定五连提示词对教育页/内容页没有语境。按当前路由给 3 条
  // 可直接执行的业务提示;其他页保留原有五连作为通用入口。
  const isEduPage = /^\/(edu|learn|exam|lecturers|schedule|dashboard)(\/|$)/.test(pathname)
  const isContentPage = /^\/(news|announcements|topics|asks|circles|resources)(\/|$)/.test(pathname)
  // 空状态引导模板与附加栏 Popover 共用 i18n 键;contextual 组仅空态按路由选用。
  const contextualTemplates = isEduPage
    ? [
        {
          id: 'edu-parent-notice',
          name: t('permission.ctxEduParentNotice'),
          content: t('permission.ctxEduParentNoticeContent'),
        },
        {
          id: 'edu-exercises',
          name: t('permission.ctxEduExercises'),
          content: t('permission.ctxEduExercisesContent'),
        },
        {
          id: 'edu-courseware',
          name: t('permission.ctxEduCourseware'),
          content: t('permission.ctxEduCoursewareContent'),
        },
      ]
    : isContentPage
      ? [
          {
            id: 'news-summary',
            name: t('permission.ctxNewsSummary'),
            content: t('permission.ctxNewsSummaryContent'),
          },
          {
            id: 'news-title',
            name: t('permission.ctxNewsTitle'),
            content: t('permission.ctxNewsTitleContent'),
          },
          {
            id: 'news-post',
            name: t('permission.ctxNewsPost'),
            content: t('permission.ctxNewsPostContent'),
          },
        ]
      : null
  const templates =
    showTemplates && onTemplateSelect
      ? (contextualTemplates ?? [
          {
            id: 'summary',
            name: t('permission.tplSummary'),
            content: t('permission.tplSummaryContent'),
          },
          {
            id: 'translate',
            name: t('permission.tplTranslate'),
            content: t('permission.tplTranslateContent'),
          },
          {
            id: 'explain',
            name: t('permission.tplExplain'),
            content: t('permission.tplExplainContent'),
          },
          { id: 'code', name: t('permission.tplCode'), content: t('permission.tplCodeContent') },
          {
            id: 'polish',
            name: t('permission.tplPolish'),
            content: t('permission.tplPolishContent'),
          },
        ])
      : []
  // 容器高度观测(2026-12-09)：compact 阈值取实测值 —— 完整空态内容约 323px
  // (吉祥物 96 + 标题 24 + 提示 20~40 + 口号 43 + chips 68 + 间距/内边距 24)，
  // 低于它就隐去装饰件，保证标题与提示词 chips 在 400×360 最小浮窗里完整可见。
  // 2026-12-14 去 JS：档位判断下沉到 app/empty-state.css 的容器查询。原实现靠
  // ResizeObserver 量完高度再切 justify，测量只能发生在水合之后，线上实测 3322ms
  // 整块上跳 125px（单条占全站 CLS 0.29）。容器查询在首帧就定好位置，无需 JS。
  return (
    // 短容器兜底(2026-12-09):浮窗可被拉到 400×360,消息区只剩 ~160px,而空态完整内容
    // 约 300px。原先 `h-full + justify-center` 直接溢出:顶部吉祥物被裁、底部 chips
    // 压进输入卡片(用户实报「内容重叠错乱」)。外层可滚动兜底,内层 min-h-full 保证
    // 内容不足时仍居中;compact 档隐去装饰件,保住标题与提示词 chips。
    // 高容器(2026-12-10):tall 档贴上方 10% 起步,把下半屏让给输入区。
    <div
      data-testid="empty-state-box"
      className={`ihui-empty-box${denseExtra && extra && !isLoading ? ' ihui-empty-rich' : ''} h-full overflow-y-auto`}
    >
      <div className="ihui-empty-inner">
        {/* 品牌吉祥物「小方」接入空态(2026-11-15):AI 对话的"在场者"由品牌角色承担,
            替代此前的纯图标版 logo.png。这里用原始「招手」动图,空态是唯一需要"打招呼"的位;
            其余位置用矢量化静态版。alt="" —— 下方标题+提示已是同一信息的可读文本。
            compact 档隐去:短容器里它是第一个被裁掉的装饰件。 */}
        <span className="ihui-empty-deco">
          <Xiaofang variant="wave" size={144} alt="" />
        </span>
        {isLoading && <Loading iconOnly size="md" className="h-7 w-7" />}
        {isLoading ? (
          <p className="text-body text-muted-foreground">{loadingLabel}</p>
        ) : (
          <div className="space-y-1">
            <p className="ihui-empty-title font-medium text-base">{emptyTitle}</p>
            <p className="ihui-empty-hint max-w-xs text-body text-muted-foreground">{emptyHint}</p>
          </div>
        )}
        {!isLoading && brandSlogan && (
          <BrandSlogan text={brandSlogan} size="panel" className="ihui-empty-slogan -mt-1" />
        )}
        {!isLoading && extra}
        {!isLoading && templates.length > 0 && (
          // 空状态使用 chips variant:水平胶囊按钮,与附加栏 Popover 视觉风格协调。
          <div className="ihui-empty-chips w-full max-w-2xl">
            <PromptTemplates templates={templates} onSelect={onTemplateSelect!} variant="chips" />
          </div>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
