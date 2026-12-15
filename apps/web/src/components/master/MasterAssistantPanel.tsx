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
 *  2. 四枚去工作区的入口(当前对话产物 / 我的智能体 / 我的任务 / 待你确认),点开走现有工作区,
 *     不在面板里再造一套表格式后台;
 *  3. 对话主体复用 MasterChatPanel,按 400–720px 窄面板留白。
 */
'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Gauge, ListTodo, PackageOpen, ShieldCheck, Users, UsersRound } from 'lucide-react'

import { MasterChatPanel } from './MasterChatPanel'
import { MasterIdentityHeader } from './MasterIdentityHeader'
import { MasterPersonaSettings, type MasterPersonaValue } from './MasterPersonaSettings'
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
  const [persona, setPersona] = useState<MasterPersonaValue>({
    style: null,
    proactivity: null,
    preferredName: null,
    modelTier: null,
  })

  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const profile = await api<MasterProfileView>('/api/master/profile')
        if (!alive) return
        setMasterName(profile.displayName || DEFAULT_MASTER_NAME)
        if (profile.maxLength) setMaxLength(profile.maxLength)
        setPersona({
          style: profile.style ?? null,
          proactivity: profile.proactivity ?? null,
          preferredName: profile.preferredName ?? null,
          modelTier: profile.modelTier ?? null,
        })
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
    setPersona({ style: null, proactivity: null, preferredName: null, modelTier: null })
  }

  async function savePersona(next: MasterPersonaValue): Promise<MasterPersonaValue> {
    const profile = await api<MasterProfileView>('/api/master/profile', {
      method: 'PUT',
      body: JSON.stringify({
        style: next.style,
        proactivity: next.proactivity,
        preferredName: next.preferredName,
        modelTier: next.modelTier,
      }),
    })
    const saved: MasterPersonaValue = {
      style: profile.style ?? null,
      proactivity: profile.proactivity ?? null,
      preferredName: profile.preferredName ?? null,
      modelTier: profile.modelTier ?? null,
    }
    setPersona(saved)
    return saved
  }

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

      <div className="flex shrink-0 items-center gap-0.5 overflow-x-auto px-4 pb-1 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {persona.modelTier && persona.modelTier !== 'auto' && (
          <span
            data-testid="master-tier-badge"
            className="mr-1 inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-size-caption text-master-gold"
          >
            <Gauge className="h-3.5 w-3.5" />
            {persona.modelTier === 'fast' ? '快档' : '强档'}
          </span>
        )}
        {/* 五个入口从「带描边底色的胶囊 + flex-wrap」收成一条横滑工具条（2026-12-15）：
            这排原在 380px 的右栏里会折成三行、占掉约 100px，把真正要看的对话挤到很矮。
            它们是「跳去别处」的次级导航，不是主操作，用 hover 底 + 单行横滑就够；
            屏再窄也不折行，最右侧两项靠横滑取。 */}
        <Link
          href="/master?view=artifacts"
          data-testid="master-open-artifacts"
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink"
        >
          <PackageOpen className="h-3.5 w-3.5" />
          当前对话产物
        </Link>
        <Link
          href="/master"
          data-testid="master-open-agents"
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink"
        >
          <Users className="h-3.5 w-3.5" />
          我的智能体
        </Link>
        <Link
          href="/master?view=tasks"
          data-testid="master-open-tasks"
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink"
        >
          <ListTodo className="h-3.5 w-3.5" />
          我的任务
          {running > 0 && (
            <span
              data-testid="master-running-badge"
              className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-master-green-soft px-1 text-size-badge tabular-nums text-master-green"
            >
              {running}
            </span>
          )}
        </Link>
        <Link
          href="/master/approvals"
          data-testid="master-open-approvals"
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink"
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          待你确认
          {pending > 0 && (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-master-gold-soft px-1 text-size-badge tabular-nums text-master-gold">
              {pending}
            </span>
          )}
        </Link>
        <Link
          href="/master?view=collab"
          data-testid="master-open-teams"
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink"
        >
          <UsersRound className="h-3.5 w-3.5" />
          协作团队
        </Link>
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
