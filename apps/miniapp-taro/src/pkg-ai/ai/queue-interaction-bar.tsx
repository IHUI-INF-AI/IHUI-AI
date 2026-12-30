// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * D38 队列语义完整交互 —— 小程序端队列项交互条(G-42;形态对齐 web
 * `components/chat/queue-interaction-bar.tsx` 与 RN `components/ai/QueueInteractionBar.tsx`)。
 *
 * 交互形态对齐豆包工作 / Codex / Qoder:
 *   · 默认折叠为输入框上方一行 `消息队列 N`,点击展开/收起;
 *   · 展开后每行:单行正文 + 引导胶囊 + 撤回/编辑图标按钮;
 *   · 重排在流式中同样可用(队列只在运行中出现,锁定重排等于把重排做成摆设);
 *   · 编辑走 Taro `Input` 行内输入,撤回把正文退回输入框。
 *
 * **数据面纪律(同 web/RN)**:本条**不取数、不写队列**。队列项 / 流式态 / 模式全部由调用方
 * (chat.tsx 经 `useSideQueue`)注入;动作一律经 props 回调上抛 —— 与两端同为
 * "只发意图,不做队列状态写操作"(W27 纪律)。
 *
 * **许可门复用 D69/D38,端内不立第二套判定**:
 *   · perms 来自 `queueInteractionPerms`(runtimeSupportsInterjection 恒 false —— 本端
 *     与 RN 同口径:全仓尚无插话能力协商的生产者);
 *   · 四动词先过 `interactionAllowed`,被拒时**显式渲染** D69 那两句成对文案
 *     (`denied.<action>` + `denied.cause.<reason>`),静默禁用 = 把"为什么不行"藏起来。
 *
 * **零占位**:队列空 ⇒ 返回 null(与 McpStatusStrip / TaskStatusBar 同一纪律)。
 */

import { useEffect, useState } from 'react'
import { useQueueEdit } from '@ihui/shared/hooks/use-queue-edit'
import { View, Text } from '@tarojs/components'
import { FocusInput as Input } from '@/components/FocusField'
import LineIcon from '@/components/LineIcon'
import { useI18n } from '@/i18n'
import {
  INPUT_NOTICES_NAMESPACE,
  deniedCauseNotice,
  deniedNotice,
  queueInteractionPerms,
  type QueueDeniedAction,
  type QueueDenyReason,
} from '@ihui/shared/chat/input-notices'
import {
  queueOpsKey as qk,
  interactionAllowed,
  type FollowUpMode,
} from '@ihui/shared/chat/queue-interactions'
import { Button } from '@ihui/ui-native'
import { rpx } from '@/utils/rpx'

/** 词包键拼接(queueOps 命名空间在 shared 五语言词包,深合并后可直取) */
/** D69 拒绝文案本体住在 inputNotices 命名空间(2026-09-24 单点消费收口,不得在 queueOps 留副本) */
const nk = (key: string): string => `${INPUT_NOTICES_NAMESPACE}.queue.${key}`

/** 队列项展示视图(调用方从宿主队列态映射;与 web QueuedItemView / RN RnQueuedItemView 同形) */
interface MiniQueuedItemView {
  readonly id: string
  readonly text: string
}

interface QueueInteractionBarProps {
  /** 待渲染的队列项(顺序即当前队列顺序;空 ⇒ 本条不渲染任何内容) */
  items: readonly MiniQueuedItemView[]
  /** 是否流式生成中(重排/撤回/编辑在流式中均可用；许可只由 D69 判定) */
  streaming: boolean
  /** 兼容保留：模式偏好已不在队列条展示，组件不消费 */
  mode?: FollowUpMode
  /**
   * G-171a:是否有待决的高危工具审批(宿主从 approvalQueue 非空注入,本端真实来源)。
   * 可选缺省 false:未接线前行为与扩展前逐字一致。
   */
  awaitingApproval?: boolean
  /** 重排回调(fromIndex → toIndex);被拒时调用方不回调 */
  onReorder?: (fromIndex: number, toIndex: number) => void
  /** 撤回回调;被拒时调用方不回调 */
  onUndo?: (itemId: string) => void
  /** 编辑回调(已 trim);被拒/空文本不回调 */
  onEdit?: (itemId: string, text: string) => void
  /**
   * 单条「引导」回调(Qoder 口径):只把这一条作为中途补充交给当前运行中的任务。
   * 是否准入、成功后移出队列、被拒后的提示统一由调用方经共享 planQueuedSteer 决定。
   */
  onGuide?: (itemId: string) => void
  /** 兼容保留：队列条不再渲染打断并执行入口，组件不消费 */
  onInterruptAndRun?: (plan: {
    readonly stopFirst: boolean
    readonly thenRun: string | null
  }) => void
  /** 兼容保留：队列条不再渲染模式切换，组件不消费 */
  onModeChange?: (mode: FollowUpMode) => void
  /** 初始是否展开(默认折叠,对齐豆包工作输入框上方的"消息队列 N"一行) */
  initiallyExpanded?: boolean
}

export default function QueueInteractionBar({
  items,
  streaming,
  awaitingApproval = false,
  onReorder,
  onUndo,
  onEdit,
  onGuide,
  initiallyExpanded = false,
}: QueueInteractionBarProps) {
  const { t } = useI18n()
  const [expanded, setExpanded] = useState(initiallyExpanded)
  // 被拒动作的场景提示(D69 组合矩阵判不过的组合不渲染 —— 宁缺不臆造)
  const [deniedHint, setDeniedHint] = useState<{
    action: QueueDeniedAction
    reason: QueueDenyReason
  } | null>(null)

  // 许可门:本端与 RN 同口径(无插话能力协商的生产者 ⇒ 恒 false)
  // G-171a:待决审批事实喂入 D69 许可门(非布尔兜底同 RN:脏数据按"没读到"处理)
  const perms = queueInteractionPerms({
    runtimeSupportsInterjection: false,
    streaming,
    hasQueuedMessages: items.length > 0,
    awaitingApproval: awaitingApproval === true,
  })
  const reorderVerdict = interactionAllowed('reorder', perms)
  const undoVerdict = interactionAllowed('undo', perms)
  const editVerdict = interactionAllowed('edit', perms)
  const { editingId, editDraft, setEditDraft, startEdit, confirmEdit, cancelEdit } = useQueueEdit(
    onEdit,
    () => editVerdict.allowed,
    () => setDeniedHint({ action: 'undo', reason: 'emptyQueue' }),
  )

  // 队列清空后回到默认折叠态,下一批排队重新从一行摘要开始
  useEffect(() => {
    if (items.length === 0) setExpanded(initiallyExpanded)
  }, [items.length, initiallyExpanded])

  // 许可面变化(流结束/队列清空)后,旧拒因提示立即失效,不残留上一句
  useEffect(() => {
    setDeniedHint(null)
  }, [streaming, items.length, awaitingApproval])

  if (items.length === 0) return null

  const deniedNoticeText = deniedHint ? deniedNotice(deniedHint.action, deniedHint.reason) : null

  return (
    <View
      data-testid="queue-interaction-bar"
      className="mx-[20rpx] mt-[8rpx] overflow-hidden rounded-lg border border-line-container bg-card"
    >
      <Button
        size="auto"
        variant="ghost"

        data-testid="queue-title"
        ariaRole="button"
        ariaLabel={t(qk(expanded ? 'collapseQueue' : 'expandQueue'))}
        className="flex flex-row items-center px-[16rpx]"
        hoverClass="opacity-60"
        onClick={() => {
          if (expanded) cancelEdit()
          setExpanded((prev) => !prev)
        }}
        style={{ minHeight: rpx(64) }}
      >
        <LineIcon name="list-todo" size={28} color="var(--color-muted-foreground)" />
        <Text className="ml-[12rpx] min-w-[var(--spacing-none)] flex-1 truncate text-caption text-muted-foreground">
          {t(qk('queueTitle'), { count: items.length })}
        </Text>
        <View
          style={expanded ? { transform: 'rotate(180deg)' } : undefined}
          className="flex items-center justify-center"
        >
          <LineIcon name="chevron-down" size={28} color="var(--color-muted-foreground)" />
        </View>
      </Button>

      {expanded ? (
        <View className="px-[12rpx] py-[8rpx]">
          {items.map((item, index) => {
            const editing = editingId === item.id
            return (
              <View
                key={item.id}
                data-testid="queue-item"
                data-item-id={item.id}
                className="flex flex-row items-center py-[4rpx]"
              >
                {/* 重排把手:小程序无 HTML5 拖拽 ⇒ 退化为 ↑/↓(与 RN 同法);流式中同样可用 */}
                {!editing && items.length > 1 ? (
                  <>
                    <Button
                      size="auto"
                      variant="ghost"
                      style={{ padding: 0, minHeight: rpx(64), minWidth: rpx(56) }}
                      ariaRole="button"
                      ariaLabel={t('planPage.moveUp')}
                      data-testid={`queue-op-reorder-up-${index}`}
                      className="mr-[4rpx] flex flex-row items-center justify-center"
                      hoverClass="opacity-60"
                      onClick={() => {
                        if (!reorderVerdict.allowed) {
                          setDeniedHint({ action: 'reorder', reason: 'queueChanged' })
                          return
                        }
                        if (index === 0) return
                        onReorder?.(index, index - 1)
                      }}
                    >
                      <LineIcon name="chevron-up" size={24} color="var(--color-muted-foreground)" />
                    </Button>
                    <Button
                      size="auto"
                      variant="ghost"
                      style={{ padding: 0, minHeight: rpx(64), minWidth: rpx(56) }}
                      ariaRole="button"
                      ariaLabel={t('planPage.moveDown')}
                      data-testid={`queue-op-reorder-down-${index}`}
                      className="mr-[4rpx] flex flex-row items-center justify-center"
                      hoverClass="opacity-60"
                      onClick={() => {
                        if (!reorderVerdict.allowed) {
                          setDeniedHint({ action: 'reorder', reason: 'queueChanged' })
                          return
                        }
                        if (index === items.length - 1) return
                        onReorder?.(index, index + 1)
                      }}
                    >
                      <LineIcon
                        name="chevron-down"
                        size={24}
                        color="var(--color-muted-foreground)"
                      />
                    </Button>
                  </>
                ) : null}
                {editing ? (
                  <>
                    <Input
                      className="min-w-none flex-1 rounded-md bg-card px-[8rpx] py-[4rpx] text-caption text-foreground"
                      value={editDraft}
                      data-testid={`queue-op-edit-input-${item.id}`}
                      onInput={(e) => setEditDraft(e.detail.value)}
                    />
                    <Button
                      size="auto"
                      variant="ghost"

                      data-testid={`queue-op-edit-confirm-${item.id}`}
                      className="ml-[12rpx] flex items-center px-[8rpx]"
                      hoverClass="opacity-60"
                      onClick={confirmEdit}
                      style={{ minHeight: rpx(64) }}
                    >
                      <Text className="text-caption text-primary">{t(qk('editConfirm'))}</Text>
                    </Button>
                    <Button
                      size="auto"
                      variant="ghost"

                      data-testid={`queue-op-edit-cancel-${item.id}`}
                      className="ml-[12rpx] flex items-center px-[8rpx]"
                      hoverClass="opacity-60"
                      onClick={cancelEdit}
                      style={{ minHeight: rpx(64) }}
                    >
                      <Text className="text-caption text-muted-foreground">
                        {t(qk('editCancel'))}
                      </Text>
                    </Button>
                  </>
                ) : (
                  <>
                    <Text
                      data-testid="queue-item-text"
                      className="min-w-none flex-1 truncate text-caption text-foreground"
                    >
                      {item.text}
                    </Text>
                    <Button
                      size="auto"
                      variant="ghost"

                      data-testid={`queue-op-guide-${item.id}`}
                      ariaRole="button"
                      ariaLabel={t(qk('guideAria'))}
                      className="ml-[8rpx] flex items-center rounded-md bg-primary/10 px-[16rpx]"
                      hoverClass="opacity-60"
                      onClick={() => onGuide?.(item.id)}
                      style={{ minHeight: rpx(56) }}
                    >
                      <Text className="text-caption text-primary">{t(qk('guide'))}</Text>
                    </Button>
                    <Button
                      size="auto"
                      variant="ghost"
                      style={{ padding: 0, minHeight: rpx(64), minWidth: rpx(64) }}
                      data-testid={`queue-op-undo-${item.id}`}
                      ariaRole="button"
                      ariaLabel={t(qk('undo'))}
                      className="ml-[4rpx] flex items-center justify-center"
                      hoverClass="opacity-60"
                      onClick={() => {
                        if (!undoVerdict.allowed) {
                          setDeniedHint({ action: 'undo', reason: 'emptyQueue' })
                          return
                        }
                        onUndo?.(item.id)
                      }}
                    >
                      <LineIcon name="rotate-ccw" size={26} color="var(--color-muted-foreground)" />
                    </Button>
                    <Button
                      size="auto"
                      variant="ghost"
                      style={{ padding: 0, minHeight: rpx(64), minWidth: rpx(64) }}
                      data-testid={`queue-op-edit-${item.id}`}
                      ariaRole="button"
                      ariaLabel={t(qk('edit'))}
                      className="ml-[4rpx] flex items-center justify-center"
                      hoverClass="opacity-60"
                      onClick={() => startEdit(item.id, item.text)}
                    >
                      <LineIcon name="pencil" size={26} color="var(--color-muted-foreground)" />
                    </Button>
                  </>
                )}
              </View>
            )
          })}
        </View>
      ) : null}

      {/* 被拒动作显式说"不能做什么" + "为什么不能"(两段各自独立渲染,不合成一句) */}
      {deniedHint && deniedNoticeText ? (
        <Text
          data-testid="queue-denied-notice"
          data-denied-key={deniedNoticeText}
          className="block px-[16rpx] pb-[8rpx] text-badge text-muted-foreground"
        >
          {`${t(nk(deniedNoticeText))} · ${t(nk(deniedCauseNotice(deniedHint.reason)))}`}
        </Text>
      ) : null}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
