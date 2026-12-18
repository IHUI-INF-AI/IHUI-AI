// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 · AI 面板形态(2026-11-28 用户定档)。
 *
 * 用户明确不要独立的总管整页:总管是现有 AI 面板里的一种内容形态,
 * 工作台 / 智能体 / 待你确认则是它右侧工作展示区里的面板。
 * 这一层只做三件事:
 *  1. 顶部身份卡(复用 MasterIdentityHeader,名字可改);
 *  2. 一组去工作区的快捷入口(当前对话产物 / 我的智能体 / 我的任务 / 待你确认 / 协作团队 /
 *     定时任务 / 体检 / 经营账本 / 扩编 / 变现),点开走现有工作区,
 *     不在面板里再造一套表格式后台;
 *  3. 对话主体复用 MasterChatPanel,按 400–720px 窄面板留白。
 */
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import type { LucideIcon } from 'lucide-react'
import {
  BookOpen,
  CalendarClock,
  Gauge,
  ListTodo,
  PackageOpen,
  ShieldCheck,
  Stethoscope,
  Store,
  UserPlus,
  Users,
  UsersRound,
} from 'lucide-react'

import { MasterChatPanel } from './MasterChatPanel'
import { MasterIdentityHeader } from './MasterIdentityHeader'
import { MasterPersonaSettings, type MasterPersonaValue } from './MasterPersonaSettings'
import { modelTierLabel } from './master-persona-options'
import { MASTER_PERSONA_CHANGED_EVENT, useMasterPersona } from '@/hooks/use-master-persona'
import { useMasterHealth } from '@/hooks/use-master-health'
import { useMasterPageContext } from '@/hooks/use-master-page-context'
import { useAiPanelStore } from '@/stores/ai-panel'

interface MasterProfileView {
  displayName: string
  defaultDisplayName?: string
  maxLength?: number
  isCustom?: boolean
  style?: MasterPersonaValue['style']
  proactivity?: MasterPersonaValue['proactivity']
  preferredName?: string | null
  preferredNameMax?: number
  modelTier?: MasterPersonaValue['modelTier']
}

interface ApiBody<T> {
  code: number
  message: string
  data?: T
}

const DEFAULT_MASTER_NAME = '总管'

/** 快捷入口条横滑时是否需要显示左右渐隐，提示还有被藏住的入口。 */
function nextQuickNavEdges(el: HTMLElement): { left: boolean; right: boolean } {
  const max = el.scrollWidth - el.clientWidth
  return { left: el.scrollLeft > 1, right: max > 1 && el.scrollLeft < max - 1 }
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(init?.headers ?? {}),
    },
  })
  const body = (await response.json()) as ApiBody<T>
  if (!response.ok || body.code !== 0) throw new Error(body.message || `HTTP ${response.status}`)
  return body.data as T
}

export function MasterAssistantPanel() {
  const masterSessionId = useAiPanelStore((state) => state.masterSessionId)
  const setMasterSessionId = useAiPanelStore((state) => state.setMasterSessionId)
  // 停靠面板也把「当前这一页」带给总管（2026-12-16）：此前只有桌面悬浮窗
  // 从跨窗口广播里取页面，侧栏里问「这页怎么办」总管还得反问。
  const pageContext = useMasterPageContext()
  const [masterName, setMasterName] = useState(DEFAULT_MASTER_NAME)
  const [maxLength, setMaxLength] = useState(24)
  const [pending, setPending] = useState(0)
  const [running, setRunning] = useState(0)
  // 2026-12-16：偏好改走全站同一个 hook（GET/PUT /api/master/profile + 跨组件广播），
  // 对话工具条的档位选择器与这里读同一份 modelTier，不再各存一份 state。
  const { persona, save: savePersona } = useMasterPersona()
  // 2026-12-18：体检红灯直接进快捷入口的角标；读不到不画 0（与动态栏同一份读数）。
  const health = useMasterHealth()
  const sickCount = health.unavailable ? null : health.counts.critical
  const quickNavRef = useRef<HTMLDivElement | null>(null)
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

  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const profile = await api<MasterProfileView>('/api/master/profile')
        if (!alive) return
        setMasterName(profile.displayName || DEFAULT_MASTER_NAME)
        if (profile.maxLength) setMaxLength(profile.maxLength)
      } catch {
        // 未登录/接口暂不可用时保持默认名,不阻断对话。
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    let alive = true
    // 两个角标各有各的语义：待你确认 = 要我拍板；我的任务 = 正在替我干活。
    const loadBadges = async () => {
      const [approvals, runs] = await Promise.allSettled([
        api<{ items?: Array<{ id: string }> }>(
          '/api/agent-registry/approvals?status=pending&limit=20',
        ),
        api<{ total?: number }>('/api/agent-registry/runs?status=running&limit=1'),
      ])
      if (!alive) return
      setPending(approvals.status === 'fulfilled' ? (approvals.value.items ?? []).length : 0)
      setRunning(runs.status === 'fulfilled' ? (runs.value.total ?? 0) : 0)
    }
    void loadBadges()
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      void loadBadges()
    }, 30_000)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [])

  async function renameMaster(next: string) {
    const profile = await api<MasterProfileView>('/api/master/profile', {
      method: 'PUT',
      body: JSON.stringify({ displayName: next }),
    })
    setMasterName(profile.displayName || next)
    if (profile.maxLength) setMaxLength(profile.maxLength)
  }

  async function resetMaster() {
    const profile = await api<MasterProfileView>('/api/master/profile', { method: 'DELETE' })
    setMasterName(profile.displayName || DEFAULT_MASTER_NAME)
    if (profile.maxLength) setMaxLength(profile.maxLength)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent<MasterPersonaValue>(MASTER_PERSONA_CHANGED_EVENT, {
          detail: { style: null, proactivity: null, preferredName: null, modelTier: null },
        }),
      )
    }
  }

  // 2026-12-17：「压着事」的入口自动顶到最前（待你确认 > 我的任务），有角标就能第一眼看见；
  // 没有角标时保持原顺序（当前对话产物 → 我的智能体 → 我的任务 → 待你确认 → 协作团队
  // → 体检 → 经营账本 → 扩编 → 变现 → 定时任务）。
  // 稳定排序：同档位按上面写的先后排，不改其余入口的相对位置。
  interface PanelLink {
    key: string
    testId: string
    href: string
    icon: LucideIcon
    label: string
    badge: number | null
    badgeClassName?: string
    badgeTestId?: string
    priority: number
  }
  const panelLinks: PanelLink[] = [
    {
      key: 'artifacts',
      testId: 'master-open-artifacts',
      href: '/master?view=artifacts',
      icon: PackageOpen,
      label: '当前对话产物',
      badge: null,
      priority: 2,
    },
    {
      key: 'agents',
      testId: 'master-open-agents',
      href: '/master',
      icon: Users,
      label: '我的智能体',
      badge: null,
      priority: 2,
    },
    {
      key: 'tasks',
      testId: 'master-open-tasks',
      href: '/master?view=tasks',
      icon: ListTodo,
      label: '我的任务',
      badge: running > 0 ? running : null,
      badgeClassName: 'bg-master-green-soft text-master-green',
      badgeTestId: 'master-running-badge',
      priority: running > 0 ? 1 : 2,
    },
    {
      key: 'approvals',
      testId: 'master-open-approvals',
      href: '/master/approvals',
      icon: ShieldCheck,
      label: '待你确认',
      badge: pending > 0 ? pending : null,
      badgeClassName: 'bg-master-gold-soft text-master-gold',
      priority: pending > 0 ? 0 : 2,
    },
    {
      key: 'teams',
      testId: 'master-open-teams',
      href: '/master?view=collab',
      icon: UsersRound,
      label: '协作团队',
      badge: null,
      priority: 2,
    },
    // 2026-12-18：运营四屏并入工作区页签后，快捷工具条也补上「体检」「经营账本」——
    // 体检有红灯时带红色角标并自动前移，不再只藏在驾驶舱右栏。
    {
      key: 'health',
      testId: 'master-open-health',
      href: '/master?view=health',
      icon: Stethoscope,
      label: '体检',
      badge: sickCount !== null && sickCount > 0 ? sickCount : null,
      badgeClassName: 'bg-master-red-soft text-master-red',
      badgeTestId: 'master-health-badge',
      priority: sickCount !== null && sickCount > 0 ? 1 : 2,
    },
    {
      key: 'ledger',
      testId: 'master-open-ledger',
      href: '/master?view=ledger',
      icon: BookOpen,
      label: '经营账本',
      badge: null,
      priority: 2,
    },
    // 2026-12-18 补全：扩编 / 变现 / 定时任务此前只能从驾驶舱右栏或地址栏深链进来，
    // 人在 AI 面板里跟总管聊到一半想切过去，还得先跳驾驶舱再找。三条深链主页面都已支持。
    {
      key: 'expand',
      testId: 'master-open-expand',
      href: '/master?view=expand',
      icon: UserPlus,
      label: '扩编',
      badge: null,
      priority: 2,
    },
    {
      key: 'monetize',
      testId: 'master-open-monetize',
      href: '/master?view=monetize',
      icon: Store,
      label: '变现',
      badge: null,
      priority: 2,
    },
    {
      key: 'schedule',
      testId: 'master-open-schedule',
      href: '/master?view=schedule',
      icon: CalendarClock,
      label: '定时任务',
      badge: null,
      priority: 2,
    },
  ].sort((a, b) => a.priority - b.priority)

  return (
    <section
      className="flex h-full min-h-0 flex-1 flex-col bg-master-surface"
      data-testid="master-assistant-panel"
    >
      <MasterIdentityHeader
        name={masterName}
        maxLength={maxLength}
        onRename={renameMaster}
        onReset={resetMaster}
      />
      <MasterPersonaSettings value={persona} onSave={savePersona} />

      <div className="relative shrink-0">
        <div
          ref={quickNavRef}
          data-testid="master-quick-links"
          className="flex items-center gap-0.5 overflow-x-auto px-4 pb-1 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {persona.modelTier && persona.modelTier !== 'auto' && (
            <span
              data-testid="master-tier-badge"
              className="mr-1 inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-size-caption text-master-gold"
            >
              <Gauge className="h-3.5 w-3.5" />
              {modelTierLabel(persona.modelTier)}
            </span>
          )}
          {/* 这排入口从「带描边底色的胶囊 + flex-wrap」收成一条横滑工具条（2026-12-15）：
              原先是带描边胶囊，在 380px 的右栏里会折成三行、占掉约 100px，把真正要看的对话挤到很矮。
              它们是「跳去别处」的次级导航，不是主操作，用 hover 底 + 单行横滑就够；
              屏再窄也不折行。2026-12-17 起：有角标的入口（待你确认 / 我的任务）顶到最前，
              不再被滑到屏幕外面；2026-12-18 补边缘渐隐 + 滚轮横滑，藏在右侧的入口一眼可知。 */}
          {panelLinks.map((link) => {
            const Icon = link.icon
            return (
              <Link
                key={link.key}
                href={link.href}
                data-testid={link.testId}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink"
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

      <div className="min-h-0 flex-1">
        <MasterChatPanel
          masterName={masterName}
          pageContext={pageContext}
          initialSessionId={masterSessionId ?? undefined}
          onSessionIdChange={setMasterSessionId}
        />
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
