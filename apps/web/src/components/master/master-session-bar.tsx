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
import { useCallback, useEffect, useState } from 'react'
import { useInfiniteQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query'
import { History, Plus, Search, X } from 'lucide-react'

import type { MasterSessionSummary } from './master-chat-panel-types'
import { MasterSessionList } from './master-session-list'
import { MasterReportInbox } from './MasterReportInbox'
import { describeMasterError } from './master-error-text'
import { Button } from '@ihui/ui-react'
import { apiOrThrow } from '@ihui/api-client'
import { toast } from '@/components/common/Toaster'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'

const SESSION_HISTORY_OVERLAY_ID = 'master-session-bar-history'

/** 每次加载多少条历史会话；用户滚到底可继续读更早的，不再只看最近 30 条。 */
const SESSION_PAGE_SIZE = 30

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
  /** 值班汇报收件箱：与历史对话下拉互斥，避免两层浮层叠在同一行上。 */
  const [inboxOpen, setInboxOpen] = useState(false)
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

  // 待删确认态 3 秒后自动复位：用户点了一下「删除」只是误触或临时改主意，
  // 不能让那一行一直挂着一个一点就真删的「确认」按钮。
  useEffect(() => {
    if (!pendingDeleteId) return
    const timer = window.setTimeout(() => setPendingDeleteId(null), 3000)
    return () => window.clearTimeout(timer)
  }, [pendingDeleteId])

  // Esc 只关历史下拉、不穿到底下把 AI 面板也收掉。
  useEffect(() => {
    if (!open) return
    pushOverlay(SESSION_HISTORY_OVERLAY_ID)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (!isTopOverlay(SESSION_HISTORY_OVERLAY_ID)) return
      event.stopPropagation()
      setOpen(false)
      setPendingDeleteId(null)
      setRenamingId(null)
      setRenamingText('')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      popOverlay(SESSION_HISTORY_OVERLAY_ID)
    }
  }, [open])

  /** 历史列表：只在抽屉打开时拉，避免每次打开面板都扫一遍会话空间；一次 30 条，可继续加载更早。 */
  const sessionsQuery = useInfiniteQuery<
    { sessions: MasterSessionSummary[]; total: number },
    Error,
    InfiniteData<{ sessions: MasterSessionSummary[]; total: number }>,
    string[],
    number
  >({
    queryKey: ['master-chat-sessions'],
    enabled: open,
    staleTime: 10_000,
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.sessions.length === 0) return undefined
      const loaded = allPages.reduce((count, page) => count + page.sessions.length, 0)
      return loaded < lastPage.total ? loaded : undefined
    },
    queryFn: async ({
      pageParam,
    }): Promise<{ sessions: MasterSessionSummary[]; total: number }> => {
      const data = await apiOrThrow<{ sessions?: MasterSessionSummary[]; total?: number }>(
        `/api/master/chat/sessions?limit=${SESSION_PAGE_SIZE}&offset=${pageParam}`,
      )
      const sessions = data.sessions ?? []
      return { sessions, total: data.total ?? sessions.length }
    },
  })
  const allSessions = sessionsQuery.data?.pages.flatMap((page) => page.sessions) ?? []
  const totalSessions = sessionsQuery.data?.pages[0]?.total ?? allSessions.length
  const sessionKeyword = sessionFilter.trim().toLowerCase()

  // 搜索时若还有更早的会话没加载，自动一页页补齐，保证搜索覆盖全部历史而不只是最近 30 条。
  useEffect(() => {
    if (!open || !sessionKeyword) return
    if (!sessionsQuery.hasNextPage || sessionsQuery.isFetchingNextPage) return
    void sessionsQuery.fetchNextPage()
  }, [
    open,
    sessionKeyword,
    sessionsQuery.hasNextPage,
    sessionsQuery.isFetchingNextPage,
    sessionsQuery.fetchNextPage,
  ])

  /** O74 改一段总管会话的标题：PATCH 成功后失效列表；空标题不发，失败保持原样。 */
  const renameSession = useCallback(
    async (sid: string, title: string) => {
      const text = title.trim()
      if (!text || renameBusy) return
      setRenameBusy(true)
      try {
        await apiOrThrow<unknown>(`/api/master/chat/sessions/${encodeURIComponent(sid)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: text }),
        })
        await queryClient.invalidateQueries({ queryKey: ['master-chat-sessions'] })
        setRenamingId(null)
        setRenamingText('')
      } catch (err) {
        // 失败保留行内输入让用户重试，同时明确告诉他没改成，不要静默吞掉。
        toast.error('名称没改成', { description: describeMasterError(err, '稍后再试一次') })
      } finally {
        setRenameBusy(false)
      }
    },
    [queryClient, renameBusy],
  )

  /** 删一段总管会话：成功后失效列表；正删的是当前会话就通知面板清屏。 */
  const deleteSession = useCallback(
    async (sid: string) => {
      if (busy) {
        toast.info('总管正在回答，等它说完再删这段对话')
        setPendingDeleteId(null)
        return
      }
      try {
        await apiOrThrow<unknown>(`/api/master/chat/sessions/${encodeURIComponent(sid)}`, {
          method: 'DELETE',
        })
        if (sid === sessionId) onCurrentDeleted()
        await queryClient.invalidateQueries({ queryKey: ['master-chat-sessions'] })
      } catch (err) {
        // 失败保持列表原样，并给一句明确反馈。
        toast.error('没删掉这段对话', { description: describeMasterError(err, '稍后再试一次') })
      } finally {
        setPendingDeleteId(null)
      }
    },
    [busy, onCurrentDeleted, queryClient, sessionId],
  )

  const switchTo = (sid: string) => {
    if (busy) {
      toast.info('总管正在回答，等它说完再切换对话', {
        description: '回答还在写，半路切走会让它落在错误的地方。',
      })
      return
    }
    setOpen(false)
    if (sid === sessionId) return
    onSwitch(sid)
  }

  const startNew = () => {
    if (busy) {
      toast.info('总管正在回答，等它说完再新开对话', {
        description: '先让它把这句说完，再开新的一段。',
      })
      return
    }
    setOpen(false)
    onNew()
  }

  // O74 搜索：按标题 + 末条消息 + 服务端带回的会话正文过滤（大小写不敏感），零额外接口。
  const visibleSessions = allSessions.filter((item) =>
    sessionKeyword
      ? `${item.title} ${item.last_message} ${item.search_text ?? ''}`
          .toLowerCase()
          .includes(sessionKeyword)
      : true,
  )

  return (
    <div className="flex items-center justify-between gap-2 px-3 pt-2">
      <div className="flex items-center gap-1">
        <div className="relative">
          {open ? (
            <div className="fixed inset-0 z-40" aria-hidden onClick={() => setOpen(false)} />
          ) : null}
          <Button
            variant="bare"
            type="button"
            onClick={() => {
              setInboxOpen(false)
              if (open) {
                setPendingDeleteId(null)
                setRenamingId(null)
                setRenamingText('')
              }
              setOpen((value) => !value)
            }}
            aria-expanded={open}
            className="h-auto font-[weight:inherit] relative z-50 inline-flex items-center gap-1 rounded-md px-2 py-1 text-label text-master-ink-muted transition-colors hover:bg-master-soft hover:text-master-ink"
          >
            <History className="h-3.5 w-3.5" aria-hidden />
            <span>历史对话</span>
          </Button>
          {open ? (
            <div className="absolute left-0 top-full z-50 mt-1 max-h-80 w-72 overflow-y-auto rounded-lg border border-stroke-default bg-master-surface p-1 shadow-elevation-lg">
              {sessionsQuery.isPending ? (
                <p className="font-[weight:inherit] px-3 py-6 text-center text-label text-master-ink-muted">
                  正在读取…
                </p>
              ) : sessionsQuery.isError ? (
                <div className="px-3 py-5 text-center">
                  <p className="font-[weight:inherit] text-label text-master-ink-muted">
                    会话列表读取失败，稍后再试。
                  </p>
                  <Button
                    variant="bare"
                    type="button"
                    onClick={() => void sessionsQuery.refetch()}
                    className="mt-1.5 h-auto rounded-md border border-stroke-default px-2.5 py-1 text-label text-master-ink-muted transition-colors hover:bg-master-soft hover:text-master-ink"
                  >
                    重新读取
                  </Button>
                </div>
              ) : allSessions.length === 0 ? (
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
                  {sessionsQuery.hasNextPage ? (
                    <div className="mt-1 rounded-md bg-master-canvas px-2 py-1.5 text-center">
                      <Button
                        variant="bare"
                        type="button"
                        disabled={sessionsQuery.isFetchingNextPage}
                        onClick={() => void sessionsQuery.fetchNextPage()}
                        className="h-auto rounded-md px-2 py-0.5 text-label text-master-ink-muted transition-colors hover:bg-master-soft hover:text-master-ink disabled:opacity-60"
                      >
                        {sessionsQuery.isFetchingNextPage
                          ? '正在读取更早的对话…'
                          : '加载更早的对话'}
                      </Button>
                      <p className="font-[weight:inherit] mt-0.5 text-size-caption text-master-ink-faint">
                        已加载 {allSessions.length} / 共 {totalSessions} 条
                      </p>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          ) : null}
        </div>
        <MasterReportInbox
          open={inboxOpen}
          onToggle={() => {
            setOpen(false)
            setPendingDeleteId(null)
            setRenamingId(null)
            setRenamingText('')
            setInboxOpen((value) => !value)
          }}
          onClose={() => setInboxOpen(false)}
          onOpenSession={switchTo}
        />
      </div>
      <Button
        variant="bare"
        type="button"
        onClick={startNew}
        className="h-auto font-[weight:inherit] inline-flex items-center gap-1 rounded-md px-2 py-1 text-label text-master-ink-muted transition-colors hover:bg-master-soft hover:text-master-ink"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden />
        <span>新对话</span>
      </Button>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
