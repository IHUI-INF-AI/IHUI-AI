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
 * 2026-12-19 拆分：分页查询进 use-master-session-history，下垂浮层进 MasterSessionHistoryDropdown，
 * 改名/删除写动作进 use-master-session-mutations。
 */
import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { History, Plus } from 'lucide-react'

import { MasterReportInbox } from './MasterReportInbox'
import { MasterSessionHistoryDropdown } from './MasterSessionHistoryDropdown'
import { useMasterLayerEscape } from './use-master-layer-escape'
import { useMasterSessionHistory } from './use-master-session-history'
import { useMasterSessionMutations } from './use-master-session-mutations'
import { Button } from '@ihui/ui-react'
import { toast } from '@/components/common/Toaster'
import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'
import { useAuthStore } from '@/stores/auth'

interface MasterSessionBarProps {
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
  const t = useTranslations('masterChat')
  const authenticated = useAuthStore((state) => state.isAuthenticated)
  const guest = !authenticated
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

  // 待删确认态 3 秒后自动复位：用户点了一下「删除」只是误触或临时改主意，
  // 不能让那一行一直挂着一个一点就真删的「确认」按钮。
  useEffect(() => {
    if (!pendingDeleteId) return
    const timer = window.setTimeout(() => setPendingDeleteId(null), 3000)
    return () => window.clearTimeout(timer)
  }, [pendingDeleteId])

  // Esc 由共享捕获钩子接管：只关历史下拉，不穿到底下把 AI 面板也收掉；关掉后焦点回「历史对话」。
  // 层级和用户预期一致：正在改名/待删确认时，第一次 Esc 只退那一小步，不把整个下拉收掉。
  const historyTriggerRef = useRef<HTMLDivElement | null>(null)
  const focusHistoryTrigger = () =>
    historyTriggerRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
  const closeHistoryDropdown = () => {
    setOpen(false)
    focusHistoryTrigger()
  }
  useMasterLayerEscape(open, 'master-session-history', () => {
    if (renamingId) {
      setRenamingId(null)
      setRenamingText('')
      return
    }
    if (pendingDeleteId) {
      setPendingDeleteId(null)
      return
    }
    closeHistoryDropdown()
  })

  const { sessionsQuery, allSessions, totalSessions } = useMasterSessionHistory(open && !guest)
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

  const { renameBusy, renameSession, deleteSession } = useMasterSessionMutations({
    sessionId,
    busy,
    onCurrentDeleted,
    onPendingDeleteChange: setPendingDeleteId,
    onRenamed: () => {
      setRenamingId(null)
      setRenamingText('')
    },
  })

  const switchTo = (sid: string) => {
    if (busy) {
      toast.info(t('answeringSwitchTitle'), {
        description: t('answeringSwitchDesc'),
      })
      return
    }
    setOpen(false)
    focusHistoryTrigger()
    if (sid === sessionId) return
    onSwitch(sid)
  }

  const startNew = () => {
    if (busy) {
      toast.info(t('answeringNewTitle'), {
        description: t('answeringNewDesc'),
      })
      return
    }
    setOpen(false)
    focusHistoryTrigger()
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
        <div className="relative" ref={historyTriggerRef}>
          {open ? (
            <div className="fixed inset-0 z-overlay" aria-hidden onClick={closeHistoryDropdown} />
          ) : null}
          <Button size="auto"
            variant="bare"
            type="button"
            onClick={() => {
              if (guest) {
                setInboxOpen(false)
                openLoginDialogOnce('/master')
                return
              }
              setInboxOpen(false)
              if (open) {
                setPendingDeleteId(null)
                setRenamingId(null)
                setRenamingText('')
              }
              setOpen((value) => !value)
            }}
            aria-expanded={open}
            className="font-[weight:inherit] relative z-popover inline-flex items-center gap-1 rounded-md px-2 py-1 text-label text-master-ink-muted transition-colors hover:bg-master-soft hover:text-master-ink"
          >
            <History className="h-3.5 w-3.5" aria-hidden />
            <span>{t('historyTitle')}</span>
          </Button>
          {open ? (
            <div className="absolute left-0 top-full z-popover mt-1 max-h-80 w-[min(18rem,calc(100cqw-5rem))] overflow-y-auto rounded-lg border border-line-container bg-master-surface p-1 shadow-elevation-lg">
              <MasterSessionHistoryDropdown
                isPending={sessionsQuery.isPending}
                isError={sessionsQuery.isError}
                onRetry={() => void sessionsQuery.refetch()}
                allSessions={allSessions}
                visibleSessions={visibleSessions}
                totalSessions={totalSessions}
                sessionId={sessionId}
                sessionFilter={sessionFilter}
                onSessionFilterChange={setSessionFilter}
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
                hasNextPage={Boolean(sessionsQuery.hasNextPage)}
                isFetchingNextPage={sessionsQuery.isFetchingNextPage}
                onLoadMore={() => void sessionsQuery.fetchNextPage()}
              />
            </div>
          ) : null}
        </div>
        <MasterReportInbox
          open={inboxOpen}
          guest={guest}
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
      <Button size="auto"
        variant="bare"
        type="button"
        onClick={startNew}
        className="font-[weight:inherit] inline-flex items-center gap-1 rounded-md px-2 py-1 text-label text-master-ink-muted transition-colors hover:bg-master-soft hover:text-master-ink"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden />
        <span>{t('newChat')}</span>
      </Button>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
