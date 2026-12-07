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
 *  2. 四枚去工作区的入口(当前对话产物 / 我的智能体 / 我的任务 / 待你确认)，
 *     点开在右侧抽屉里展开工作区，不换页、不中断当前对话；
 *  3. 对话主体复用 MasterChatPanel,按 400–720px 窄面板留白。
 */
'use client'

import { useEffect, useState } from 'react'
import { ListTodo, PackageOpen, ShieldCheck, Users } from 'lucide-react'

import { MasterChatPanel } from './MasterChatPanel'
import { MasterIdentityHeader } from './MasterIdentityHeader'
import { MasterStatusBar } from './MasterStatusBar'
import { MasterWorkspaceDrawer, type MasterWorkspaceView } from './MasterWorkspaceDrawer'
import { useAiPanelStore } from '@/stores/ai-panel'

interface MasterProfileView {
  displayName: string
  defaultDisplayName?: string
  maxLength?: number
  isCustom?: boolean
}

interface ApiBody<T> {
  code: number
  message: string
  data?: T
}

const DEFAULT_MASTER_NAME = '总管'

/** 四枚工作区入口。顺序固定：产物 → 智能体 → 任务 → 待确认。 */
const WORKSPACE_ENTRIES: ReadonlyArray<{
  view: MasterWorkspaceView
  label: string
  testId: string
  icon: typeof PackageOpen
}> = [
  { view: 'artifacts', label: '当前对话产物', testId: 'master-open-artifacts', icon: PackageOpen },
  { view: 'registry', label: '我的智能体', testId: 'master-open-agents', icon: Users },
  { view: 'tasks', label: '我的任务', testId: 'master-open-tasks', icon: ListTodo },
  { view: 'approvals', label: '待你确认', testId: 'master-open-approvals', icon: ShieldCheck },
]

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
  const [masterName, setMasterName] = useState(DEFAULT_MASTER_NAME)
  const [maxLength, setMaxLength] = useState(24)
  const [workspace, setWorkspace] = useState<{ open: boolean; view: MasterWorkspaceView }>({
    open: false,
    view: 'artifacts',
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

      <div className="flex shrink-0 items-center gap-2 px-4 pb-1 pt-3">
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto [scrollbar-width:none]">
          {WORKSPACE_ENTRIES.map(({ view, label, testId, icon: Icon }) => (
            <button
              key={view}
              type="button"
              onClick={() => setWorkspace({ open: true, view })}
              data-testid={testId}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-master-line-3 bg-master-canvas px-3 py-1.5 text-size-label text-master-ink-muted transition hover:border-master-line-3 hover:bg-master-surface hover:text-master-ink"
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
        <MasterStatusBar
          className="shrink-0"
          onNavigate={(view) => setWorkspace({ open: true, view })}
        />
      </div>

      <div className="min-h-0 flex-1">
        <MasterChatPanel
          masterName={masterName}
          initialSessionId={masterSessionId ?? undefined}
          onSessionIdChange={setMasterSessionId}
        />
      </div>

      <MasterWorkspaceDrawer
        open={workspace.open}
        view={workspace.view}
        onClose={() => setWorkspace((prev) => ({ ...prev, open: false }))}
      />
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
