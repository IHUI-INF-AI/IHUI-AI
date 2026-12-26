// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// D38 队列语义完整交互 — extension 端排队交互条(G-42 / H18)
//
// 纯展示 + 动词派发:许可判定**全部**经 lib/ext-queue-ops(共享层
// queueInteractionPerms + interactionAllowed 的唯一端内投影),本文件不立第二套判定。
// 交互形态对齐 Web / RN / 小程序(豆包工作 / Codex / Qoder 口径):
//   · 默认折叠为输入框上方一行「消息队列 N」,点击展开/收起;
//   · 展开后每行:单行正文 + 撤回/编辑图标按钮;多条时出现 ↑/↓ 重排箭头;
//   · 重排在流式中同样可用(队列只在运行中出现,锁定重排等于把重排做成摆设);
//   · 被拒动作显式渲染拒绝句(键可解析时),不静默吞;文案键取 shared 词包
//     ai.pane.queueOps.* / ai.pane.inputNotices.queue.*(五语言已在仓),端内零硬编码中文。
//   · mode / interruptAndRun 为兼容保留 props:模式与打断入口已不在队列条展示
//     (与 Web/RN/小程序同批收口),宿主仍可保留既有 state 与适配器能力。

import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, ListTodo, Pencil, Undo2 } from 'lucide-react'
import { Button, Input } from '@ihui/ui-react'
import { useI18n } from '../../../src/i18n'
import {
  extDeniedNoticeKey,
  extQueueInteractionAllowed,
  type ExtQueueFacts,
  type ExtQueueItem,
} from '../../../lib/ext-queue-ops'
import type { FollowUpMode, QueueInteractionKind } from '@ihui/shared/chat/queue-interactions'

interface QueueBarProps {
  readonly items: readonly ExtQueueItem[]
  readonly streaming: boolean
  /** Runtime 插话能力协商位;宿主当前如实传 false(见 ext-queue-ops 文件头) */
  readonly runtimeSupportsInterjection: boolean
  /** 兼容保留：模式偏好已不在队列条展示，宿主仍保留既有 state */
  readonly mode: FollowUpMode
  /** 兼容保留：模式切换入口已不在队列条展示，组件不消费 */
  readonly onModeChange: (mode: FollowUpMode) => void
  readonly onReorder: (fromIndex: number, toIndex: number) => void
  readonly onUndo: (id: string) => void
  readonly onEdit: (id: string, text: string) => void
  /** 兼容保留：打断并执行入口已不在队列条展示，组件不消费 */
  readonly onInterruptAndRun: () => void
  /** 初始是否展开(默认折叠,对齐豆包工作输入框上方的「消息队列 N」一行) */
  readonly initiallyExpanded?: boolean
}

const OPS_NS = 'ai.pane.queueOps'

export default function QueueBar({
  items,
  streaming,
  runtimeSupportsInterjection,
  onReorder,
  onUndo,
  onEdit,
  initiallyExpanded = false,
}: QueueBarProps) {
  const { t } = useI18n()
  const [expanded, setExpanded] = useState(initiallyExpanded)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [deniedAction, setDeniedAction] = useState<QueueInteractionKind | null>(null)

  // 队列清空后回到默认折叠态,下一批排队重新从一行摘要开始
  useEffect(() => {
    if (items.length === 0) setExpanded(initiallyExpanded)
  }, [items.length, initiallyExpanded])

  const facts: ExtQueueFacts = {
    hasQueuedMessages: items.length > 0,
    streaming,
    runtimeSupportsInterjection,
  }
  const verdictOf = (kind: QueueInteractionKind) => extQueueInteractionAllowed(kind, facts)
  const reorderAllowed = verdictOf('reorder').allowed
  const undoAllowed = verdictOf('undo').allowed
  const editAllowed = verdictOf('edit').allowed

  /** 动词派发:许可门在共享层;被拒时不触发动作,记下被拒动作以显式渲染拒绝行 */
  const dispatch = (kind: QueueInteractionKind, action: () => void) => {
    if (!verdictOf(kind).allowed) {
      setDeniedAction(kind)
      return
    }
    setDeniedAction(null)
    action()
  }

  const startEdit = (item: ExtQueueItem) => {
    if (!editAllowed) return
    setEditingId(item.id)
    setDraft(item.text)
  }

  const commitEdit = (id: string) => {
    if (!verdictOf('edit').allowed) {
      setDeniedAction('edit')
      return
    }
    const text = draft.trim()
    setEditingId(null)
    setDraft('')
    if (!text) return
    onEdit(id, text)
  }

  if (items.length === 0) return null

  const activeDenied = deniedAction ? verdictOf(deniedAction) : null
  const deniedKey = activeDenied && !activeDenied.allowed ? activeDenied.deniedKey : null
  const deniedNoticeKey = extDeniedNoticeKey(deniedKey)

  return (
    <div
      className="ui-card overflow-hidden rounded-xl border border-line-container bg-background text-xs"
      data-testid="ext-queue-bar"
      aria-label={t(`${OPS_NS}.ariaLabel`)}
    >
      <Button variant="bare"
        type="button"
        className="h-auto gap-0 flex w-full items-center gap-2 px-3 py-2 text-left text-size-caption text-muted-foreground transition-colors hover:bg-muted/40"
        aria-expanded={expanded}
        aria-label={t(`${OPS_NS}.${expanded ? 'collapseQueue' : 'expandQueue'}`)}
        data-testid="ext-queue-toggle"
        data-queue-toggle=""
        onClick={() => setExpanded((prev) => !prev)}
      >
        <ListTodo className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 truncate" data-testid="ext-queue-title">
          {t(`${OPS_NS}.queueTitle`, { count: items.length })}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </Button>

      {expanded ? (
        <div className="flex flex-col gap-1 border-t border-line-divider px-2 pb-2 pt-1.5">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className="flex items-center gap-1.5"
              data-testid={`ext-queue-item-${idx}`}
              data-queued-item={item.id}
              data-queued-index={idx}
            >
              {editingId === item.id ? (
                <>
                  <Input
                    type="text"
                    className="min-w-0 flex-1 rounded-md border border-line-container bg-background px-1.5 py-0.5 text-label h-auto"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    aria-label={t(`${OPS_NS}.edit`)}
                    data-testid={`ext-queue-edit-input-${item.id}`}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="px-1.5"
                    onClick={() => commitEdit(item.id)}
                    data-testid={`ext-queue-edit-confirm-${item.id}`}
                  >
                    <span>{t(`${OPS_NS}.editConfirm`)}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="px-1.5"
                    onClick={() => {
                      setEditingId(null)
                      setDraft('')
                    }}
                    data-testid={`ext-queue-edit-cancel-${item.id}`}
                  >
                    <span>{t(`${OPS_NS}.editCancel`)}</span>
                  </Button>
                </>
              ) : (
                <>
                  <span
                    className="min-w-0 flex-1 truncate text-foreground"
                    data-testid={`ext-queue-text-${idx}`}
                  >
                    {item.text}
                  </span>
                  {items.length > 1 ? (
                    <>
                      <Button
                        aria-label={t(`${OPS_NS}.moveUp`)}
                        type="button"
                        variant="ghost"
                        size="xs"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md px-0 text-muted-foreground"
                        aria-disabled={!reorderAllowed || idx === 0}
                        data-testid={`ext-queue-up-${item.id}`}
                        onClick={() => dispatch('reorder', () => onReorder(idx, idx - 1))}
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden />
                      </Button>
                      <Button
                        aria-label={t(`${OPS_NS}.moveDown`)}
                        type="button"
                        variant="ghost"
                        size="xs"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md px-0 text-muted-foreground"
                        aria-disabled={!reorderAllowed || idx === items.length - 1}
                        data-testid={`ext-queue-down-${item.id}`}
                        onClick={() => dispatch('reorder', () => onReorder(idx, idx + 1))}
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden />
                      </Button>
                    </>
                  ) : null}
                  <Button
                    aria-label={t(`${OPS_NS}.undo`)}
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md px-0 text-muted-foreground"
                    aria-disabled={!undoAllowed}
                    data-testid={`ext-queue-undo-${item.id}`}
                    onClick={() => dispatch('undo', () => onUndo(item.id))}
                  >
                    <Undo2 className="h-3.5 w-3.5" aria-hidden />
                  </Button>
                  <Button
                    aria-label={t(`${OPS_NS}.edit`)}
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md px-0 text-muted-foreground"
                    aria-disabled={!editAllowed}
                    data-testid={`ext-queue-edit-${item.id}`}
                    onClick={() => startEdit(item)}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden />
                  </Button>
                </>
              )}
            </div>
          ))}
        </div>
      ) : null}

      {deniedAction && deniedNoticeKey ? (
        <p
          className="px-3 pb-2 text-size-caption text-muted-foreground"
          data-queue-denied={deniedAction}
          data-denied-key={deniedKey ?? ''}
          data-testid={`ext-queue-denied-${deniedAction}`}
        >
          {t(deniedNoticeKey)}
        </p>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
