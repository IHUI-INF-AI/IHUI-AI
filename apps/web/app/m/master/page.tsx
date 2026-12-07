// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { ArrowLeft, ListChecks, MessageCircle, Users, UsersRound } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { MasterChatPanel } from '@/components/master/MasterChatPanel'
import { MasterCreatedAgentsPanel } from '@/components/master/MasterCreatedAgentsPanel'
import { MasterMyTasksPanel } from '@/components/master/MasterMyTasksPanel'
import { MasterTeamsPanel } from '@/components/master/MasterTeamsPanel'
import { MasterTeamRunsPanel } from '@/components/master/MasterTeamRunsPanel'

const SESSION_KEY = 'ihui.master.mobile.session'

type MobileMasterTab = 'chat' | 'agents' | 'tasks' | 'teams'

/** 四个页签都在移动端页面内切换，不再把手机用户丢回桌面布局。 */
const TABS: ReadonlyArray<{
  key: MobileMasterTab
  label: string
  icon: typeof MessageCircle
}> = [
  { key: 'chat', label: '对话', icon: MessageCircle },
  { key: 'agents', label: '智能体', icon: Users },
  { key: 'tasks', label: '任务', icon: ListChecks },
  { key: 'teams', label: '团队', icon: UsersRound },
]

export default function MobileMasterPage() {
  const [sessionId, setSessionId] = useState<string | undefined>(undefined)
  const [ready, setReady] = useState(false)
  const [tab, setTab] = useState<MobileMasterTab>('chat')
  const [teamView, setTeamView] = useState<'runs' | 'collab'>('runs')
  // 去过一次的页签就不再卸载：搜索词、滚动位置、已拉到的数据都留着，
  // 切回来不闪 loading 也不重复打接口。没去过的页签仍然不挂载。
  const [visited, setVisited] = useState<ReadonlySet<MobileMasterTab>>(() => new Set(['chat']))

  function selectTab(next: MobileMasterTab) {
    setTab(next)
    setVisited((prev) => (prev.has(next) ? prev : new Set(prev).add(next)))
  }

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SESSION_KEY)
      if (saved) setSessionId(saved)
    } catch {
      // localStorage 被禁用时仍可使用新会话，不阻塞页面。
    }
    setReady(true)
  }, [])

  // 2026-12-04:放宽到 string | null —— 面板里的「新对话」要把会话清掉,
  // 只接受 string 的话那条路只能传空串,存进 localStorage 后下次打开又是一个假会话。
  const handleSessionIdChange = useCallback((next: string | null) => {
    setSessionId(next ?? undefined)
    try {
      if (next) window.localStorage.setItem(SESSION_KEY, next)
      else window.localStorage.removeItem(SESSION_KEY)
    } catch {
      // 存不下也不影响当前会话继续。
    }
  }, [])

  // 对话面板的 props 收成一个对象：四个页签常驻挂载，这里只换渲染位置，
  // 展开传参与逐个写 props 等价，但少三层 JSX 缩进。
  const chatProps = {
    initialSessionId: sessionId,
    onSessionIdChange: handleSessionIdChange,
  }

  return (
    <div className="flex h-[100dvh] flex-col bg-[#f7f4ee]">
      <header className="flex shrink-0 items-center gap-2 bg-[#fbf9f4] px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <Link
          href="/"
          aria-label="返回首页"
          className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[#4a443c] hover:bg-black/5"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-body font-semibold text-[#2b2721]">AI 总管</p>
          <p className="truncate text-size-caption text-[#8a8175]">派活、查任务、看团队</p>
        </div>
      </header>

      <nav className="flex shrink-0 gap-1 bg-[#fbf9f4] px-3 pb-2" aria-label="总管工作区">
        {TABS.map(({ key, label, icon: Icon }) => {
          const active = tab === key
          return (
            <button
              key={key}
              type="button"
              onClick={() => selectTab(key)}
              aria-pressed={active}
              className={`inline-flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1.5 text-size-caption transition ${
                active
                  ? 'bg-[#2b2721] font-medium text-[#fbf9f4]'
                  : 'text-[#6d665b] hover:bg-black/5'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          )
        })}
      </nav>

      <main className="min-h-0 flex-1">
        {/* 对话保持挂载：切去看智能体/任务再回来，输入框草稿和滚动位置都不丢。 */}
        <div className={tab === 'chat' ? 'h-full' : 'hidden'}>
          {ready ? <MasterChatPanel {...chatProps} /> : null}
        </div>
        {visited.has('agents') && (
          <div className={tab === 'agents' ? 'h-full' : 'hidden'}>
            <MasterCreatedAgentsPanel
              className="bg-[#f7f4ee]"
              openMasterOnDispatch={false}
              onDispatched={() => selectTab('chat')}
            />
          </div>
        )}
        {visited.has('tasks') && (
          <div className={tab === 'tasks' ? 'h-full' : 'hidden'}>
            <MasterMyTasksPanel className="bg-[#f7f4ee]" masterName="总管" />
          </div>
        )}
        {visited.has('teams') && (
          <div className={tab === 'teams' ? 'flex h-full flex-col' : 'hidden'}>
            <div className="flex shrink-0 gap-1 px-4 pb-2 text-size-label">
              <button
                type="button"
                onClick={() => setTeamView('runs')}
                aria-pressed={teamView === 'runs'}
                className={`rounded-md px-2.5 py-1 transition ${
                  teamView === 'runs'
                    ? 'bg-[#2b2721] font-medium text-[#fbf9f4]'
                    : 'text-[#6d665b] hover:bg-black/5'
                }`}
              >
                派单流水
              </button>
              <button
                type="button"
                onClick={() => setTeamView('collab')}
                aria-pressed={teamView === 'collab'}
                className={`rounded-md px-2.5 py-1 transition ${
                  teamView === 'collab'
                    ? 'bg-[#2b2721] font-medium text-[#fbf9f4]'
                    : 'text-[#6d665b] hover:bg-black/5'
                }`}
              >
                协作团队
              </button>
            </div>
            <div className="min-h-0 flex-1">
              {teamView === 'runs' ? <MasterTeamRunsPanel /> : <MasterTeamsPanel />}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
