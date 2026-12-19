// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { Gauge, ScrollText } from 'lucide-react'

import { MASTER_FOCUS_RING } from './master-form-fields'
import { moveMenuFocus } from './menu-arrow-keys'
import { modelTierLabel } from './master-persona-options'
import { MasterAssistantMoreMenu } from './MasterAssistantMoreMenu'
import type { MasterPersonaValue } from './MasterPersonaSettings'
import {
  MASTER_MORE_GROUPS,
  MASTER_PINNED_KEYS,
  MASTER_QUICK_LINKS,
  type MasterQuickLinkDef,
} from './master-quick-links'
import { useMasterLayerEscape } from './use-master-layer-escape'
import { Tooltip } from '@/components/feedback'

const MORE_MENU_OVERLAY_ID = 'master-assistant-more-menu'

interface PanelLink extends MasterQuickLinkDef {
  label: string
  badge: number | null
  badgeClassName?: string
  badgeTestId?: string
  priority: number
}

/** 快捷入口条横滑时是否需要显示左右渐隐，提示还有被藏住的入口。 */
function nextQuickNavEdges(el: HTMLElement): { left: boolean; right: boolean } {
  const max = el.scrollWidth - el.clientWidth
  return { left: el.scrollLeft > 1, right: max > 1 && el.scrollLeft < max - 1 }
}

/**
 * 总管面板的快捷入口区（2026-12-19 拆分自 MasterAssistantPanel）：
 * 常驻 4 项（带角标入口自动晋升到最前）+「更多」分组菜单 + 窄面板横滑渐隐。
 * 角标读数全部来自父层传入的全站共享轮询源，这里不再另开轮询。
 */
export function MasterAssistantQuickLinks({
  modelTier,
  running,
  pending,
  sickCount,
  onOpenAudit,
}: {
  modelTier?: MasterPersonaValue['modelTier']
  running: number | null
  pending: number | null
  sickCount: number | null
  /** 打开操作记录弹窗；不传（如手机 /m/master）就不显示这颗入口。 */
  onOpenAudit?: () => void
}) {
  const t = useTranslations('masterQuickLinks')
  const quickNavRef = useRef<HTMLDivElement | null>(null)
  const [moreOpen, setMoreOpen] = useState(false)
  const moreRef = useRef<HTMLDivElement | null>(null)
  const moreMenuRef = useRef<HTMLDivElement | null>(null)
  const moreButtonRef = useRef<HTMLButtonElement | null>(null)
  const [quickNavEdges, setQuickNavEdges] = useState({ left: false, right: false })
  const syncQuickNavEdges = useCallback(() => {
    const el = quickNavRef.current
    if (!el) return
    const next = nextQuickNavEdges(el)
    setQuickNavEdges((prev) => (prev.left === next.left && prev.right === next.right ? prev : next))
  }, [])

  // 快捷入口超出面板宽度时：滚轮竖滑直接变成横滑，左右边缘渐隐提示还有内容可滑；
  // 触控板横滑与滚动条滚动仍走原逻辑。
  useEffect(() => {
    const el = quickNavRef.current
    if (!el) return
    syncQuickNavEdges()
    const onWheel = (event: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth + 1) return
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
      event.preventDefault()
      el.scrollLeft += event.deltaY
    }
    el.addEventListener('scroll', syncQuickNavEdges, { passive: true })
    el.addEventListener('wheel', onWheel, { passive: false })
    let observer: ResizeObserver | undefined
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(syncQuickNavEdges)
      observer.observe(el)
    }
    return () => {
      el.removeEventListener('scroll', syncQuickNavEdges)
      el.removeEventListener('wheel', onWheel)
      observer?.disconnect()
    }
  }, [syncQuickNavEdges])
  useEffect(() => {
    syncQuickNavEdges()
  })

  // 「更多」分组菜单：点外面或按 Esc 收起（Esc 把焦点还给触发器）；收起后不占 Tab 序。
  // Esc 由共享捕获钩子先接管，不再连带触发底层 AI 侧栏的关闭。
  useMasterLayerEscape(moreOpen, MORE_MENU_OVERLAY_ID, () => {
    setMoreOpen(false)
    moreButtonRef.current?.focus()
  })
  useEffect(() => {
    if (!moreOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if (moreRef.current?.contains(event.target as Node)) return
      // 焦点在菜单里时点空白收起，把焦点还给「更多」触发器。
      const hadFocus = moreRef.current?.contains(document.activeElement)
      setMoreOpen(false)
      if (hadFocus) moreButtonRef.current?.focus()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      // 菜单打开后焦点可能已 Tab 到别处，方向键不该被这个菜单截走。
      if (!moreRef.current?.contains(document.activeElement)) return
      if (moveMenuFocus(moreMenuRef.current, event.key)) event.preventDefault()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [moreOpen])

  // 2026-12-18：快捷入口收成「常驻 4 个 + 更多分组菜单」。
  // 此前 10 个入口挤一条横滑，380–480px 面板一次只露 4–5 个，扩编 / 变现 / 定时任务
  // 要滚轮横滑才摸得到。现在常驻「待你确认 / 我的任务 / 当前对话产物 / 我的智能体」，
  // 其余进「更多」两组建制；任何带角标的入口一律晋升到常驻区，仍按「压着事的在前」排序。
  const sickBadge = sickCount !== null && sickCount > 0 ? sickCount : null
  // 入口定义统一在 master-quick-links（桌面面板与手机 /m/master 共用同一份）；
  // 这里只按 key 挂上各自的角标与优先级：带角标的一律晋升常驻区、压着事的排前面。
  const panelLinks: PanelLink[] = MASTER_QUICK_LINKS.map((base) => {
    if (base.key === 'tasks') {
      return {
        ...base,
        label: t(base.labelKey),
        badge: running,
        badgeClassName: 'bg-master-green-soft text-master-green',
        badgeTestId: 'master-running-badge',
        priority: running !== null ? 1 : 2,
      }
    }
    if (base.key === 'approvals') {
      return {
        ...base,
        label: t(base.labelKey),
        badge: pending,
        badgeClassName: 'bg-master-gold-soft text-master-gold',
        priority: pending !== null ? 0 : 2,
      }
    }
    if (base.key === 'health') {
      return {
        ...base,
        label: t(base.labelKey),
        badge: sickBadge,
        badgeClassName: 'bg-master-red-soft text-master-red',
        badgeTestId: 'master-health-badge',
        priority: sickBadge !== null ? 1 : 2,
      }
    }
    return { ...base, label: t(base.labelKey), badge: null, priority: 2 }
  })
  const pinnedKeys = MASTER_PINNED_KEYS
  // 稳定排序：同档位保持 master-quick-links 登记的先后顺序；带角标的入口优先露出，不被「更多」藏起来。
  const primaryLinks = panelLinks
    .filter((link) => pinnedKeys.has(link.key) || link.badge !== null)
    .sort((a, b) => a.priority - b.priority)
  const overflowKeys = new Set(
    panelLinks
      .filter((link) => !pinnedKeys.has(link.key) && link.badge === null)
      .map((link) => link.key),
  )
  const overflowLinkOf = (key: string): PanelLink | null =>
    panelLinks.find((link) => link.key === key && overflowKeys.has(key)) ?? null
  const overflowGroups: Array<{ label: string; links: PanelLink[] }> = MASTER_MORE_GROUPS.map(
    (group) => ({
      label: t(group.labelKey),
      links: group.keys.map(overflowLinkOf).filter((link): link is PanelLink => link !== null),
    }),
  ).filter((group) => group.links.length > 0)
  const hasOverflow = overflowGroups.length > 0

  return (
    <div className="relative shrink-0">
      <div className="flex items-center gap-1 px-4 pb-1 pt-2">
        <div className="relative min-w-0 flex-1">
          <div
            ref={quickNavRef}
            data-testid="master-quick-links"
            className="flex items-center gap-0.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {modelTier && modelTier !== 'auto' && (
              <span
                data-testid="master-tier-badge"
                className="mr-1 inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-size-caption text-master-gold"
              >
                <Gauge className="h-3.5 w-3.5" />
                {modelTierLabel(modelTier)}
              </span>
            )}
            {/* 这排入口从「带描边底色的胶囊 + flex-wrap」收成一条横滑工具条（2026-12-15）：
                原先是带描边胶囊，在 380px 的右栏里会折成三行、占掉约 100px，把真正要看的对话挤到很矮。
                它们是「跳去别处」的次级导航，不是主操作，用 hover 底 + 单行横滑就够；
                2026-12-17 起有角标的入口自动顶到最前；2026-12-18 再收成常驻 4 项 + 「更多」分组菜单，
                常驻区只留最常点的四件事，其余进菜单按「团队与人手 / 运营与计划」两组找。 */}
            {primaryLinks.map((link) => {
              const Icon = link.icon
              return (
                <Link
                  key={link.key}
                  href={link.href}
                  data-testid={link.testId}
                  className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink focus-visible:bg-master-soft focus-visible:text-master-ink ${MASTER_FOCUS_RING}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {link.label}
                  {link.badge !== null && link.badge > 0 && (
                    <span
                      data-testid={link.badgeTestId}
                      className={`inline-flex h-4 min-w-4 items-center justify-center rounded-md px-1 text-size-badge tabular-nums ${link.badgeClassName ?? ''}`}
                    >
                      {link.badge}
                    </span>
                  )}
                </Link>
              )
            })}
          </div>
          {quickNavEdges.right ? (
            <div
              aria-hidden
              data-testid="master-quick-links-fade-right"
              className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-master-surface to-transparent"
            />
          ) : null}
          {quickNavEdges.left ? (
            <div
              aria-hidden
              data-testid="master-quick-links-fade-left"
              className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-master-surface to-transparent"
            />
          ) : null}
        </div>
        {onOpenAudit ? (
          <Tooltip content={t('audit')}>
            <button
              type="button"
              data-testid="master-open-audit"
              onClick={onOpenAudit}
              aria-label={t('audit')}
              className={`inline-flex shrink-0 items-center justify-center self-center rounded-md px-1.5 py-1 text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink focus-visible:bg-master-soft focus-visible:text-master-ink ${MASTER_FOCUS_RING}`}
            >
              <ScrollText className="h-3.5 w-3.5" aria-hidden />
            </button>
          </Tooltip>
        ) : null}
        {hasOverflow ? (
          <MasterAssistantMoreMenu
            moreRef={moreRef}
            buttonRef={moreButtonRef}
            menuRef={moreMenuRef}
            open={moreOpen}
            onToggle={() => setMoreOpen((value) => !value)}
            onSelect={() => setMoreOpen(false)}
            groups={overflowGroups}
            moreLabel={t('more')}
            moreAria={t('moreAria')}
          />
        ) : null}
      </div>
    </div>
  )
}
