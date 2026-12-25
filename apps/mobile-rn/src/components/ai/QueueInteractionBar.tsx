// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { ChevronDown, ChevronUp, ListTodo, Pencil, Undo2 } from 'lucide-react-native'
import {
  queueOpsKey as qk,
  interactionAllowed,
  type FollowUpMode,
} from '@ihui/shared/chat/queue-interactions'
import {
  INPUT_NOTICES_NAMESPACE,
  deniedCauseNotice,
  deniedNotice,
  queueInteractionPerms,
  type QueueDeniedAction,
  type QueueDenyReason,
} from '@ihui/shared/chat/input-notices'
import { ICON_SIZES, rnControlHeight, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { useQueueEdit } from '@ihui/shared/hooks/use-queue-edit'
import { TextField } from '@ihui/rn-app'
import { currentRnTheme, tokens } from '../../theme/active-tokens'
import { useI18n } from '../../i18n'
import { Button, BUTTON_DISABLED_OPACITY, cardSurface } from '@ihui/ui-native'

/**
 * D38 队列语义完整交互 —— RN 队列项交互条(G-42;web 参照 apps/web 的
 * queue-interaction-bar.tsx,2026-10-14 立最小等价版)。
 *
 * 交互形态对齐豆包工作 / Codex / Qoder:
 *   · 默认折叠为输入框上方一行 `消息队列 N`,点击展开/收起;
 *   · 展开后每行:单行正文 + 引导胶囊 + 撤回/编辑图标按钮(轻量、不再常驻三枚文字按钮);
 *   · 重排在流式中同样可用(队列只在运行中出现,锁定重排等于把重排做成摆设);
 *   · 编辑沿用共享 TextField 行内编辑,撤回把正文退回输入框。
 *
 * **数据面纪律(同 web)**:本条**不取数**。队列项由调用方(ChatScreen 侧问队列
 * 本地态)注入;动作一律经 props 回调上抛,由调用方写自己的队列状态 —— 本组件
 * 与 web 同为"只发意图,不做队列状态写操作"(W27 纪律)。
 *
 * **许可门复用 D69/D38**:全部交互先过 `@ihui/shared/chat/queue-interactions` 的
 * `interactionAllowed(kind, perms)`(perms 来自 `queueInteractionPerms`),端内
 * 不另立第二套判定;被拒动作显式渲染 D69 拒绝句,不静默吞。
 *
 * 平台特有:RN 无 hover ⇒ 行内动作直接用图标按钮(Tappable 按压态);web 的拖拽重排
 * 在触屏上退化为 ↑/↓ 按钮重排(同一 reorderQueue 语义,流式中同样可用)。
 */

/** 队列项展示视图(调用方从本地队列态映射;id/text 与 web QueuedItemView 同形) */
interface RnQueuedItemView {
  readonly id: string
  readonly text: string
}

interface QueueInteractionBarProps {
  /** 待渲染的队列项(顺序即当前队列顺序;空 ⇒ 本条不渲染任何内容) */
  items: readonly RnQueuedItemView[]
  /** 是否流式生成中(重排/撤回/编辑在流式中均可用；许可只由 D69 判定) */
  streaming: boolean
  /**
   * D38 插话能力协商结果:宿主从「流/会话能力声明」读入后注入(可选)。
   * **缺省 / undefined ⇒ false**(能力声明未落地时的既有行为,零回归);
   * 声明到达即原样透传(true 放开插话与 steer 模式,false 仍走降级句)。
   */
  runtimeSupportsInterjection?: boolean
  /**
   * G-171a:是否有待决的高危工具审批(宿主从 useToolApprovalQueue().awaitingApproval
   * 注入,本端真实来源)。可选缺省 false:未接线前行为与扩展前逐字一致。
   */
  awaitingApproval?: boolean
  /** 兼容保留：模式偏好已不在队列条展示，组件不消费 */
  mode?: FollowUpMode
  /** 重排回调(fromIndex → toIndex,先摘后插);被拒时调用方不回调 */
  onReorder?: (fromIndex: number, toIndex: number) => void
  /** 撤回回调;被拒时调用方不回调 */
  onUndo?: (itemId: string) => void
  /** 编辑回调(已 trim);空文本不回调 */
  onEdit?: (itemId: string, text: string) => void
  /**
   * 单条「引导」回调(Qoder 口径):只把这一条作为中途补充交给当前运行中的任务。
   * 是否准入、成功后移出队列、被拒后的提示统一由调用方经共享 planQueuedSteer 决定。
   */
  onGuide?: (itemId: string) => void
  /** 兼容保留：队列条不再渲染打断并执行入口，组件不消费 */
  onInterruptAndRun?: () => void
  /** 兼容保留：队列条不再渲染模式切换，组件不消费 */
  onModeChange?: (mode: FollowUpMode) => void
  /** 初始是否展开(默认折叠,对齐豆包工作输入框上方的"消息队列 N"一行) */
  initiallyExpanded?: boolean
}

export function QueueInteractionBar({
  items,
  streaming = false,
  // 能力声明未落地 ⇒ 宿主不传 ⇒ 回落 false(与改造前硬编码 false 同行为,零回归)
  runtimeSupportsInterjection = false,
  // G-171a:审批位同理 —— 宿主不传 ⇒ false,行为与扩展前一致
  awaitingApproval = false,
  onReorder,
  onUndo,
  onEdit,
  onGuide,
  initiallyExpanded = false,
}: QueueInteractionBarProps) {
  const { t } = useI18n()
  const [expanded, setExpanded] = useState(initiallyExpanded)
  // D38 收口:被拒动作的场景提示(inputNotices.queue.denied.*,shared 五语言词包)。
  // 与 web 同判据:deniedNotice 组合矩阵判不过的组合不渲染(宁缺不臆造)。
  const [deniedHint, setDeniedHint] = useState<{
    action: QueueDeniedAction
    reason: QueueDenyReason
  } | null>(null)

  // 许可门统一走 D69 复用判定;插话能力由宿主注入(缺失 ⇒ false,见上契约),端内不判语义。
  // 非布尔兜底:声明面若给出非布尔(脏数据 / 旧服务端),按"没读到"处理,不误放量。
  const supportsInterjection = runtimeSupportsInterjection === true
  // 非布尔兜底同能力位:宿主给出非布尔(脏数据)按"没读到"处理,不误拦插话
  const awaiting = awaitingApproval === true
  const perms = queueInteractionPerms({
    runtimeSupportsInterjection: supportsInterjection,
    streaming,
    hasQueuedMessages: items.length > 0,
    // G-171a:待决审批事实喂入 D69 许可门(awaitingApproval 拒因的真实来源)
    awaitingApproval: awaiting,
  })
  const reorderVerdict = interactionAllowed('reorder', perms)
  const undoVerdict = interactionAllowed('undo', perms)
  const { editingId, editDraft, setEditDraft, startEdit, confirmEdit, cancelEdit } =
    useQueueEdit(onEdit)

  // 队列清空后回到默认折叠态,下一批排队重新从一行摘要开始
  useEffect(() => {
    if (items.length === 0) setExpanded(initiallyExpanded)
  }, [items.length, initiallyExpanded])

  // 许可面变化(流式结束/队列清空)即过期的拒因提示随之失效,不残留旧话
  useEffect(() => {
    setDeniedHint(null)
  }, [streaming, items.length, awaiting])

  if (items.length === 0) return null

  /** 拒因提示取词(inputNotices.queue.denied.* 与 denied.cause.*,组合矩阵判不过返回 null 不渲染) */
  const deniedNoticeText = deniedHint ? deniedNotice(deniedHint.action, deniedHint.reason) : null

  const toggleExpanded = () => {
    if (expanded) cancelEdit()
    setExpanded((prev) => !prev)
  }

  return (
    <View
      style={styles.container}
      accessibilityLabel={t(qk('ariaLabel'))}
      testID="queue-interaction-bar"
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(qk(expanded ? 'collapseQueue' : 'expandQueue'))}
        accessibilityState={{ expanded }}
        testID="queue-toggle"
        style={styles.header}
        onPress={toggleExpanded}
      >
        <ListTodo size={ICON_SIZES.sm} color={tokens.text.secondary} />
        <Text style={styles.headerTitle} testID="queue-title" numberOfLines={1}>
          {t(qk('queueTitle'), { count: items.length })}
        </Text>
        <View style={expanded ? styles.chevronUp : undefined}>
          <ChevronDown size={ICON_SIZES.sm} color={tokens.text.secondary} />
        </View>
      </Pressable>

      {expanded ? (
        <View style={styles.list}>
          {items.map((item, index) => {
            const editing = editingId === item.id
            return (
              <View key={item.id} style={styles.row} testID={`queue-item-${item.id}`}>
                {!editing && items.length > 1 ? (
                  <>
                    <Button
                      variant="icon-muted"
                      size="icon-3xs"
                      accessibilityLabel={t(qk('reorderAria'))}
                      accessibilityState={{ disabled: !reorderVerdict.allowed || index === 0 }}
                      testID={`queue-op-reorder-up-${index}`}
                      style={[
                        styles.opBtn,
                        (index === 0 || !reorderVerdict.allowed) && styles.opBtnUnavailable,
                      ]}
                      onPress={() => {
                        if (!reorderVerdict.allowed) {
                          setDeniedHint({ action: 'reorder', reason: 'queueChanged' })
                          return
                        }
                        if (index === 0) return
                        onReorder?.(index, index - 1)
                      }}
                    >
                      <ChevronUp size={ICON_SIZES.sm} color={tokens.text.secondary} />
                    </Button>
                    <Button
                      variant="icon-muted"
                      size="icon-3xs"
                      accessibilityLabel={t(qk('reorderAria'))}
                      accessibilityState={{
                        disabled: !reorderVerdict.allowed || index === items.length - 1,
                      }}
                      testID={`queue-op-reorder-down-${index}`}
                      style={[
                        styles.opBtn,
                        (index === items.length - 1 || !reorderVerdict.allowed) &&
                          styles.opBtnUnavailable,
                      ]}
                      onPress={() => {
                        if (!reorderVerdict.allowed) {
                          setDeniedHint({ action: 'reorder', reason: 'queueChanged' })
                          return
                        }
                        if (index === items.length - 1) return
                        onReorder?.(index, index + 1)
                      }}
                    >
                      <ChevronDown size={ICON_SIZES.sm} color={tokens.text.secondary} />
                    </Button>
                  </>
                ) : null}
                {editing ? (
                  <>
                    {/* G-978007:TextInput → 共享 TextField(聚焦墨档描边,亮纯黑/暗纯白);
                        端内不再手写第二份聚焦状态,唯一实现在 packages/app。 */}
                    <TextField
                      colorScheme={currentRnTheme()}
                      style={styles.editInput}
                      value={editDraft}
                      onChangeText={setEditDraft}
                      onSubmitEditing={confirmEdit}
                      testID={`queue-op-edit-input-${item.id}`}
                      multiline
                    />
                    <Button
                      variant="tertiary"
                      size="mini"
                      testID={`queue-op-edit-confirm-${item.id}`}
                      accessibilityLabel={t(qk('editConfirm'))}
                      onPress={confirmEdit}
                    >
                      {t(qk('editConfirm'))}
                    </Button>
                    <Button
                      variant="ghost"
                      size="mini"
                      testID={`queue-op-edit-cancel-${item.id}`}
                      accessibilityLabel={t(qk('editCancel'))}
                      onPress={cancelEdit}
                    >
                      {t(qk('editCancel'))}
                    </Button>
                  </>
                ) : (
                  <>
                    <Text style={styles.itemText} numberOfLines={1}>
                      {item.text}
                    </Text>
                    <Button
                      variant="tertiary"
                      size="mini"
                      style={styles.guideBtn}
                      accessibilityLabel={t(qk('guideAria'))}
                      testID={`queue-op-guide-${item.id}`}
                      onPress={() => onGuide?.(item.id)}
                    >
                      {t(qk('guide'))}
                    </Button>
                    <Button
                      variant="icon-muted"
                      size="icon-3xs"
                      accessibilityLabel={t(qk('undo'))}
                      accessibilityState={{ disabled: !undoVerdict.allowed }}
                      testID={`queue-op-undo-${item.id}`}
                      onPress={() =>
                        undoVerdict.allowed
                          ? onUndo?.(item.id)
                          : setDeniedHint({ action: 'undo', reason: 'emptyQueue' })
                      }
                    >
                      <Undo2 size={ICON_SIZES.sm} color={tokens.text.secondary} />
                    </Button>
                    <Button
                      variant="icon-muted"
                      size="icon-3xs"
                      accessibilityLabel={t(qk('edit'))}
                      testID={`queue-op-edit-${item.id}`}
                      onPress={() => startEdit(item.id, item.text)}
                    >
                      <Pencil size={ICON_SIZES.sm} color={tokens.text.secondary} />
                    </Button>
                  </>
                )}
              </View>
            )
          })}
        </View>
      ) : null}

      {/* D38 收口:被拒动作的场景提示(拒绝结论 + 具体原因,两段词包成对,不静默吞) */}
      {deniedHint && deniedNoticeText ? (
        <Text style={styles.degradedNote} testID="queue-denied-notice">
          {`${t(`${INPUT_NOTICES_NAMESPACE}.queue.${deniedNoticeText}`)} · ${t(
            `${INPUT_NOTICES_NAMESPACE}.queue.${deniedCauseNotice(deniedHint.reason)}`,
          )}`}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    ...cardSurface(tokens),
    marginHorizontal: rnSpacingFor.pagePadX,
    marginBottom: rnSpacingFor.cardGap,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    minHeight: rnControlHeight.medium,
    paddingHorizontal: rnSpacing.sm,
  },
  headerTitle: {
    flex: 1,
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.text.secondary,
  },
  chevronUp: {
    transform: [{ rotate: '180deg' }],
  },
  list: {
    gap: rnSpacing['2xs'],
    borderTopWidth: 1,
    borderTopColor: tokens.line.divider,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    minHeight: rnControlHeight.regular,
  },
  itemText: {
    flex: 1,
    minWidth: 0,
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.text.primary,
  },
  guideBtn: {
    minHeight: rnControlHeight.mini,
    borderRadius: 999,
    paddingHorizontal: rnSpacing['xs-loose'],
  },
  opBtn: {
    padding: rnSpacing['2xs'],
  },
  opBtnUnavailable: {
    opacity: BUTTON_DISABLED_OPACITY,
  },
  editInput: {
    flex: 1,
    minWidth: 0,
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.text.primary,
  },
  degradedNote: {
    paddingHorizontal: rnSpacing.sm,
    paddingBottom: rnSpacing.xs,
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.warning.amberText,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
