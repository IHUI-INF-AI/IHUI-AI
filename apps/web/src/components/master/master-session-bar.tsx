// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 总管对话顶部那条会话工具（2026-12-10 O76 第三十七刀），从 MasterChatPanel 整块抽出：
 * 「历史对话」下拉、搜索、行内改名、两段式删除、「新对话」。
 *
 * 为什么整块搬：这一条自带 6 个状态、1 个列表查询与 3 个回调，跟对话流毫无关系；
 * 留在面板里既挤行数，也让人误以为它跟发消息耦合。面板只传「当前是哪条」与三个动作。
 *
 * 口径不变：不用分割线（靠留白与圆角浮层分层）、不用原生 prompt（行内输入）、
 * 删除两段式（点一次进待删态，3 秒内再点才真删）。
 */
import { useCallback, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { History, Plus, Search, X } from 'lucide-react'

import type { MasterSessionSummary } from './master-chat-panel-types'
import { MasterSessionList } from './master-session-list'
import { TapTarget } from '@ihui/ui-react'

export interface MasterSessionBarProps {
  /** 当前会话；行高亮与「删的就是当前这条」都按它判。 */
  sessionId?: string
  /** 切到某条历史会话；面板自己判断"流式中不切"。 */
  onSwitch: (sid: string) => void
  /** 新开一段；面板清空 session 与画面。 */
  onNew: () => void
  /** 删掉的正是当前会话：面板负责清屏与通知外层。 */
  onCurrentDeleted: () => void
  /** 正在流式作答：删除先按住（删掉正在跑的那段会让回答落在不存在的会话上）。 */
  busy?: boolean
}

export function MasterSessionBar({
  sessionId,
  onSwitch,
  onNew,
  onCurrentDeleted,
  busy = false,
}: MasterSessionBarProps) {
  const [open, setOpen] = useState(false)
  // 2026-12-04 立：删除做成两段式 —— 点一次进待删态，3 秒内再点才真删。
  // 不用 window.confirm：本仓禁用原生提示窗；会话删掉只是从列表消失，回滚代价低。
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)
  /** O74 会话搜索：抽屉顶部输入框，客户端按标题+末条消息过滤，不打额外接口。 */
  const [sessionFilter, setSessionFilter] = useState('')
  /** O74 会话改名：行内输入（禁原生 prompt），renamingId 标记正在改哪条。 */
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renamingText, setRenamingText] = useState('')
  const [renameBusy, setRenameBusy] = useState(false)
  const queryClient = useQueryClient()

  /** 历史列表：只在抽屉打开时拉，避免每次打开面板都扫一遍会话空间。 */
  const sessionsQuery = useQuery({
    queryKey: ['master-chat-sessions'],
    enabled: open,
    staleTime: 10_000,
    queryFn: async (): Promise<MasterSessionSummary[]> => {
      const response = await fetch('/api/master/chat/sessions')
      const payload = (await response.json().catch(() => ({}))) as {
        code?: number
        data?: { sessions?: MasterSessionSummary[] }
      }
      if (!response.ok || payload.code !== 0 || !payload.data) {
        throw new Error('会话列表读取失败')
      }
      return payload.data.sessions ?? []
    },
  })

  /** O74 改一段总管会话的标题：PATCH 成功后失效列表；空标题不发，失败保持原样。 */
  const renameSession = useCallback(
    async (sid: string, title: string) => {
      const text = title.trim()
      if (!text || renameBusy) return
      setRenameBusy(true)
      try {
        const response = await fetch(`/api/master/chat/sessions/${encodeURIComponent(sid)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: text }),
        })
        if (!response.ok) throw new Error(String(response.status))
        await queryClient.invalidateQueries({ queryKey: ['master-chat-sessions'] })
        setRenamingId(null)
        setRenamingText('')
      } catch {
        // 失败保持列表原样，行内输入留着让用户重试
      } finally {
        setRenameBusy(false)
      }
    },
    [queryClient, renameBusy],
  )

  /** 删一段总管会话：成功后失效列表；正删的是当前会话就通知面板清屏。 */
  const deleteSession = useCallback(
    async (sid: string) => {
      if (busy) return
      try {
        const response = await fetch(`/api/master/chat/sessions/${encodeURIComponent(sid)}`, {
          method: 'DELETE',
        })
        if (!response.ok) throw new Error(String(response.status))
        if (sid === sessionId) onCurrentDeleted()
        await queryClient.invalidateQueries({ queryKey: ['master-chat-sessions'] })
      } catch {
        // 失败保持列表原样：下次打开抽屉会重新拉，用户能看见它还在
      } finally {
        setPendingDeleteId(null)
      }
    },
    [busy, onCurrentDeleted, queryClient, sessionId],
  )

  const switchTo = (sid: string) => {
    setOpen(false)
    if (sid === sessionId) return
    onSwitch(sid)
  }

  const startNew = () => {
    setOpen(false)
    onNew()
  }

  // O74 搜索：客户端按标题+末条消息过滤（大小写不敏感），零额外接口。
  const sessionKeyword = sessionFilter.trim().toLowerCase()
  const visibleSessions = (sessionsQuery.data ?? []).filter((item) =>
    sessionKeyword
      ? `${item.title} ${item.last_message}`.toLowerCase().includes(sessionKeyword)
      : true,
  )

  return (
    <div className="flex items-center justify-between gap-2 px-3 pt-2">
      <div className="relative">
        {open ? (
          <div className="fixed inset-0 z-40" aria-hidden onClick={() => setOpen(false)} />
        ) : null}
        <TapTarget
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="font-[weight:inherit] relative z-50 inline-flex items-center gap-1 rounded-md px-2 py-1 text-label text-master-ink-muted transition-colors hover:bg-master-soft hover:text-master-ink"
        >
          <History className="h-3.5 w-3.5" aria-hidden />
          <span>历史对话</span>
        </TapTarget>
        {open ? (
          <div className="absolute left-0 top-full z-50 mt-1 max-h-80 w-72 overflow-y-auto rounded-lg border border-stroke-default bg-master-surface p-1 shadow-elevation-lg">
            {sessionsQuery.isPending ? (
              <p className="font-[weight:inherit] px-3 py-6 text-center text-label text-master-ink-muted">
                正在读取…
              </p>
            ) : sessionsQuery.isError ? (
              <p className="font-[weight:inherit] px-3 py-6 text-center text-label text-master-ink-muted">
                会话列表读取失败，稍后再试。
              </p>
            ) : (sessionsQuery.data?.length ?? 0) === 0 ? (
              <p className="font-[weight:inherit] px-3 py-6 text-center text-label leading-5 text-master-ink-muted">
                还没有历史对话。从这里开始，你跟我说过的每一段都会记在这。
              </p>
            ) : (
              <div>
                <div className="sticky top-0 z-10 mb-1 flex items-center gap-1.5 rounded-md bg-master-soft px-2 py-1.5">
                  <Search className="h-3.5 w-3.5 shrink-0 text-master-ink-faint" aria-hidden />
                  <input
                    value={sessionFilter}
                    onChange={(event) => setSessionFilter(event.target.value)}
                    placeholder="搜索对话标题或内容"
                    aria-label="搜索历史对话"
                    className="font-[weight:inherit] w-full bg-transparent text-label text-master-ink outline-none placeholder:text-master-ink-faint"
                  />
                  {sessionFilter ? (
                    <button
                      type="button"
                      onClick={() => setSessionFilter('')}
                      aria-label="清空搜索"
                      className="shrink-0 rounded p-0.5 text-master-ink-faint transition-colors hover:text-master-ink"
                    >
                      <X className="h-3 w-3" aria-hidden />
                    </button>
                  ) : null}
                </div>
                <MasterSessionList
                  sessions={visibleSessions}
                  sessionId={sessionId}
                  renamingId={renamingId}
                  renamingText={renamingText}
                  renameBusy={renameBusy}
                  pendingDeleteId={pendingDeleteId}
                  onRenamingTextChange={setRenamingText}
                  onStartRename={(item) => {
                    setRenamingId(item.session_id)
                    setRenamingText(item.title)
                    setPendingDeleteId(null)
                  }}
                  onCancelRename={() => {
                    setRenamingId(null)
                    setRenamingText('')
                  }}
                  onRename={(sid, title) => void renameSession(sid, title)}
                  onPendingDelete={setPendingDeleteId}
                  onDelete={(sid) => void deleteSession(sid)}
                  onSwitch={switchTo}
                />
              </div>
            )}
          </div>
        ) : null}
      </div>
      <TapTarget
        type="button"
        onClick={startNew}
        className="font-[weight:inherit] inline-flex items-center gap-1 rounded-md px-2 py-1 text-label text-master-ink-muted transition-colors hover:bg-master-soft hover:text-master-ink"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden />
        <span>新对话</span>
      </TapTarget>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
