// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowLeft, ScrollText } from 'lucide-react'
import { ChevronDown } from '@/components/icons/lucide-safe'
import { useEffect, useRef, useState } from 'react'
import type { LucideIcon } from 'lucide-react'

import { MasterChatPanel } from '@/components/master/MasterChatPanel'
import { MasterOperationLogDialog } from '@/components/master/MasterOperationLogDialog'
import { MobileMasterObserveSection } from '@/components/master/mobile-master-observe-section'
import {
  MASTER_MORE_GROUPS,
  MASTER_PINNED_KEYS,
  MASTER_QUICK_LINKS,
  type MasterQuickLinkDef,
} from '@/components/master/master-quick-links'
import { useMenuArrowKeyNavigation } from '@/components/master/use-menu-arrow-keys'
import { MASTER_FOCUS_RING } from '@/components/master/master-form-fields'
import { useMasterHealth } from '@/hooks/use-master-health'
import { useMasterPendingCount } from '@/hooks/use-master-pending-count'
import { useMasterRunPulse } from '@/hooks/use-master-run-pulse'
import { hydrateAiPanelStore, useAiPanelStore } from '@/stores/ai-panel'
import { useMasterLayerEscape } from '@/components/master/use-master-layer-escape'
import { Button } from '@ihui/ui-react'

const MOBILE_MORE_OVERLAY_ID = 'master-mobile-more-menu'

/**
 * 手机浏览器里的总管对话（2026-12-04 立；2026-12-11 会话同源）。
 *
 * 会话 id 改为读写全局 `ihui-ai-panel` 里的 masterSessionId —— 原来这里自己存
 * `ihui.master.mobile.session`，和桌面 AI 面板是两套会话：手机上聊完回桌面，
 * 面板里是另一场对话。同一浏览器/同一域名下现在共用一场。
 *
 * 等 persist 水合完再挂面板：本页是直达入口，首帧 store 里还是 null，
 * 挂早了会把"上一场对话"当成新对话开一个。
 *
 * 2026-12-18：页头补齐成与桌面 AI 面板同一套入口（定义在 master-quick-links）：
 * 第一行「返回 + 标题 + 更多」，第二行常驻 4 项（当前对话产物 / 我的智能体 /
 * 我的任务 / 待你确认），其余收进「更多」两组建制；角标与桌面同源。
 */
interface MobileQuickLink extends MasterQuickLinkDef {
  label: string
  badge: number | null
  badgeClassName?: string
  badgeTestId?: string
  priority: number
}

export default function MobileMasterPage() {
  const t = useTranslations('masterQuickLinks')
  const masterSessionId = useAiPanelStore((state) => state.masterSessionId)
  const setMasterSessionId = useAiPanelStore((state) => state.setMasterSessionId)
  const [hydrated, setHydrated] = useState(() => useAiPanelStore.persist.hasHydrated())
  const pendingCount = useMasterPendingCount()
  const pending = pendingCount !== null && pendingCount > 0 ? pendingCount : null
  const runPulse = useMasterRunPulse()
  const running = runPulse.active !== null && runPulse.active > 0 ? runPulse.active : null
  const health = useMasterHealth()
  const sickCount = health.unavailable ? null : health.counts.critical
  const sickBadge = sickCount !== null && sickCount > 0 ? sickCount : null
  const [moreOpen, setMoreOpen] = useState(false)
  const [auditOpen, setAuditOpen] = useState(false)
  const moreRef = useRef<HTMLDivElement | null>(null)
  const moreMenuRef = useRef<HTMLDivElement | null>(null)
  const moreButtonRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (useAiPanelStore.persist.hasHydrated()) {
      setHydrated(true)
      return
    }
    // 2026-12-27：store 改为 skipHydration 后不能只等别人水合；手机网页直达本页时
    // 自己调幂等入口（与 GlobalShell/AISidePanel 同一个），不依赖全局外壳先挂载。
    const off = useAiPanelStore.persist.onFinishHydration(() => setHydrated(true))
    void hydrateAiPanelStore()
    return off
  }, [])

  // 这一页本身就是总管对话：水合完把全局面板收起来。手机档（<640）面板是全屏抽屉，
  // 不收起会把整页盖住 —— 实测 390px 打开 /m/master 只看到面板的「空工作区」，
  // 页面自己的标题和对话区完全进不去。放在水合之后，免得被 persist 的 open:true 盖回来。
  useEffect(() => {
    if (!hydrated) return
    if (useAiPanelStore.getState().open) useAiPanelStore.setState({ open: false })
  }, [hydrated])

  // 「更多」菜单：点外面或按 Esc 收起（Esc 把焦点还给触发器）；Esc 只退本层。
  useMasterLayerEscape(moreOpen, MOBILE_MORE_OVERLAY_ID, () => {
    setMoreOpen(false)
    moreButtonRef.current?.focus()
  })
  useMenuArrowKeyNavigation(moreOpen, moreRef, moreMenuRef)
  useEffect(() => {
    if (!moreOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if (moreRef.current?.contains(event.target as Node)) return
      setMoreOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [moreOpen])

  const links: MobileQuickLink[] = MASTER_QUICK_LINKS.map((base) => {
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
  const primaryLinks = links
    .filter((link) => MASTER_PINNED_KEYS.has(link.key) || link.badge !== null)
    .sort((a, b) => a.priority - b.priority)
  const overflowLinkOf = (key: string): MobileQuickLink | null => {
    const hit = links.find((link) => link.key === key)
    if (!hit || MASTER_PINNED_KEYS.has(hit.key) || hit.badge !== null) return null
    return hit
  }
  const overflowGroups: Array<{ label: string; links: MobileQuickLink[] }> = MASTER_MORE_GROUPS.map(
    (group) => ({
      label: t(group.labelKey),
      links: group.keys
        .map(overflowLinkOf)
        .filter((link): link is MobileQuickLink => link !== null),
    }),
  ).filter((group) => group.links.length > 0)

  return (
    <div className="flex h-[100dvh] flex-col bg-master-soft-2">
      <header className="relative z-20 shrink-0 bg-master-canvas pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className="flex items-center gap-2 px-3 py-2">
          <Button
            asChild
            variant="bare"
            size="icon-lg"
            aria-label={t('backAria')}
            className={`shrink-0 text-master-ink-muted hover:bg-master-soft focus-visible:bg-master-soft focus-visible:text-master-ink ${MASTER_FOCUS_RING}`}
          >
            <Link href="/">
              <ArrowLeft />
            </Link>
          </Button>
          <div className="min-w-0 flex-1">
            <p className="truncate section-title-sm text-master-ink">{t('mobileTitle')}</p>
            <p className="truncate text-size-caption text-master-ink-subtle">
              {t('mobileSubtitle')}
            </p>
          </div>
          {overflowGroups.length > 0 ? (
            <div ref={moreRef} className="relative shrink-0">
              <Button
                variant="bare"
                ref={moreButtonRef}
                type="button"
                data-testid="mobile-master-more"
                aria-haspopup="menu"
                aria-expanded={moreOpen}
                aria-controls="mobile-master-more-menu"
                onClick={() => setMoreOpen((value) => !value)}
                className={`inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 text-label text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink focus-visible:bg-master-soft focus-visible:text-master-ink aria-expanded:bg-master-soft aria-expanded:text-master-ink ${MASTER_FOCUS_RING}`}
              >
                {t('more')}
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${moreOpen ? 'rotate-180' : ''}`}
                />
              </Button>
              <div
                ref={moreMenuRef}
                id="mobile-master-more-menu"
                role="menu"
                aria-label={t('moreAria')}
                data-testid="mobile-master-more-menu"
                hidden={!moreOpen}
                className="absolute right-0 top-full z-40 mt-1 w-[232px] max-w-[calc(100vw-1.5rem)] rounded-xl border border-line-container bg-master-surface p-1.5 shadow-elevation-xl"
              >
                {overflowGroups.map((group) => (
                  <div
                    key={group.label}
                    role="group"
                    aria-label={group.label}
                    className="pb-1 last:pb-0"
                  >
                    <p className="px-2 pb-1 pt-1.5 text-size-badge text-master-ink-faint">
                      {group.label}
                    </p>
                    {group.links.map((link) => {
                      const Icon: LucideIcon = link.icon
                      return (
                        <Link
                          key={link.key}
                          href={link.href}
                          role="menuitem"
                          data-testid={link.testId}
                          onClick={() => setMoreOpen(false)}
                          className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink focus-visible:bg-master-soft focus-visible:text-master-ink ${MASTER_FOCUS_RING}`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {link.label}
                        </Link>
                      )
                    })}
                  </div>
                ))}
                <div role="group" aria-label={t('groupControl')} className="pt-1">
                  <p className="px-2 pb-1 pt-1.5 text-size-badge text-master-ink-faint">
                    {t('groupControl')}
                  </p>
                  <Button
                    variant="bare"
                    size="auto"
                    type="button"
                    role="menuitem"
                    data-testid="mobile-master-audit"
                    onClick={() => {
                      setMoreOpen(false)
                      setAuditOpen(true)
                    }}
                    className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink focus-visible:bg-master-soft focus-visible:text-master-ink ${MASTER_FOCUS_RING}`}
                  >
                    <ScrollText className="h-3.5 w-3.5" aria-hidden />
                    {t('audit')}
                  </Button>
                </div>
                <MobileMasterObserveSection onNavigate={() => setMoreOpen(false)} />
              </div>
            </div>
          ) : null}
        </div>
        <div
          data-testid="master-quick-links"
          className="flex items-center gap-0.5 overflow-x-auto px-3 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {primaryLinks.map((link) => {
            const Icon: LucideIcon = link.icon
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
      </header>
      <main className="min-h-0 flex-1">
        {hydrated ? (
          <MasterChatPanel
            initialSessionId={masterSessionId ?? undefined}
            onSessionIdChange={setMasterSessionId}
          />
        ) : null}
      </main>
      <MasterOperationLogDialog
        open={auditOpen}
        onClose={() => setAuditOpen(false)}
        guest={health.guest === true}
      />
    </div>
  )
}
