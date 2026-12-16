// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { ChevronDown, ChevronUp } from 'lucide-react-native'
import {
  QUEUE_OPS_NAMESPACE,
  effectiveMode,
  interactionAllowed,
  interruptPlan,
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
import { ICON_SIZES, FONT_WEIGHTS, rnType, rnRadiusFor, rnSpacing } from '@ihui/design-tokens'
import { TextField } from '@ihui/rn-app'
import { currentRnTheme, tokens } from '../../theme/active-tokens'
import { useI18n } from '../../i18n'
import { Tappable } from '@ihui/ui-native'

/**
 * D38 队列语义完整交互 —— RN 队列项交互条(G-42;web 参照 apps/web 的
 * queue-interaction-bar.tsx,2026-10-14 立最小等价版)。
 *
 * **数据面纪律(同 web)**:本条**不取数**。队列项由调用方(ChatScreen 侧问队列
 * 本地态)注入;动作一律经 props 回调上抛,由调用方写自己的队列状态 —— 本组件
 * 与 web 同为"只发意图,不做队列状态写操作"(W27 纪律)。
 *
 * **许可门复用 D69/D38**:全部交互先过 `@ihui/shared/chat/queue-interactions` 的
 * `interactionAllowed(kind, perms)`(perms 来自 `queueInteractionPerms`),端内
 * 不另立第二套判定。「打断并执行」被许可门拦下时**显式渲染降级句**
 * (queueOps.degraded.runtimeNoInterject,与 D69 denied.interject 同一句判据原文),
 * 不得静默禁用。
 *
 * **插话能力(消费端,零耦合)**:`runtimeSupportsInterjection` 由宿主从「流/会话能力声明」
 * 读入后注入(读数见 `../utils/interjection-capability`)。契约只有一条 ——
 * **字段缺失即回落 false**:能力声明的生产者(ai-service 侧)未落地时,本端行为与
 * 此前硬编码 false **逐字节一致**(零回归);声明一旦到达即自动生效,本组件不用再改。
 * 显式传 false 与"不传"同效,不额外分支。
 *
 * 平台特有:RN 无 hover ⇒ 全部用按压态(Tappable 的 pressedStyle 档;函数形态 style 会被
 * cssInterop 吃掉,见 packages/ui-native/src/tappable.tsx);web 的拖拽重排
 * 在触屏上退化为 ↑/↓ 按钮重排(同一 reorderQueue 语义,流式中同样被锁)。
 */

/** 队列项展示视图(调用方从本地队列态映射;id/text 与 web QueuedItemView 同形) */
interface RnQueuedItemView {
  readonly id: string
  readonly text: string
}

export interface QueueInteractionBarProps {
  /** 待渲染的队列项(顺序即当前队列顺序;空 ⇒ 本条不渲染任何内容) */
  items: readonly RnQueuedItemView[]
  /** 是否流式生成中(重排锁定 + interruptPlan.stopFirst 依据) */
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
  /** 当前队列模式偏好(steer / queue) */
  mode: FollowUpMode
  /** 重排回调(fromIndex → toIndex,先摘后插);被拒时调用方不回调 */
  onReorder?: (fromIndex: number, toIndex: number) => void
  /** 撤回回调;被拒时调用方不回调 */
  onUndo?: (itemId: string) => void
  /** 编辑回调(已 trim);空文本不回调 */
  onEdit?: (itemId: string, text: string) => void
  /** 「打断并执行」回调:上抛 interruptPlan,停流与执行由调用方负责 */
  onInterruptAndRun?: () => void
  /** 模式切换回调(setMode 恒可切) */
  onModeChange?: (mode: FollowUpMode) => void
}

/** 词包键拼接(queueOps 命名空间在 shared 五语言词包,mobile-rn 深合并后可直取) */
const qk = (key: string): string => `${QUEUE_OPS_NAMESPACE}.${key}`

export function QueueInteractionBar({
  items,
  streaming,
  mode,
  // 能力声明未落地 ⇒ 宿主不传 ⇒ 回落 false(与改造前硬编码 false 同行为,零回归)
  runtimeSupportsInterjection = false,
  // G-171a:审批位同理 —— 宿主不传 ⇒ false,行为与扩展前一致
  awaitingApproval = false,
  onReorder,
  onUndo,
  onEdit,
  onInterruptAndRun,
  onModeChange,
}: QueueInteractionBarProps) {
  const { t } = useI18n()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState('')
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
  const interruptVerdict = interactionAllowed('interruptAndRun', perms)

  // 许可面变化(流式结束/队列清空)即过期的拒因提示随之失效,不残留旧话
  useEffect(() => {
    setDeniedHint(null)
  }, [streaming, items.length, awaiting])

  // 模式解析:steer 偏好遇不支持插话的 Runtime ⇒ 显式降级句,不得静默降级(web 同)。
  // 支撑位同样取自能力声明(缺失 ⇒ false ⇒ steer 显式降级为 queue,与改造前同)。
  const modeResolution = effectiveMode(mode, supportsInterjection)

  if (items.length === 0) return null

  const startEdit = (itemId: string, currentText: string): void => {
    setEditingId(itemId)
    setEditDraft(currentText)
  }

  const confirmEdit = (): void => {
    if (editingId === null) return
    const text = editDraft.trim()
    setEditingId(null)
    setEditDraft('')
    if (!text) return
    onEdit?.(editingId, text)
  }

  const cancelEdit = (): void => {
    setEditingId(null)
    setEditDraft('')
  }

  const handleInterrupt = (): void => {
    if (!interruptVerdict.allowed) {
      // D38 收口:插话被拒显式说因(不静默吞)。G-171a:拒因按喂入 perms 的同一事实推导,
      // 不臆造 —— 能力位 false ⇒ runtimeNoInterject(既有唯一因);能力 true 且拦下 ⇒
      // 本端唯一可能的新因 awaitingApproval(controlCommand 在本端无生产者,不喂不判)。
      setDeniedHint({
        action: 'interject',
        reason: supportsInterjection ? 'awaitingApproval' : 'runtimeNoInterject',
      })
      return
    }
    // 队首只读不改:items[0] 由调用方按既有队列顺序传入(W27:选择逻辑不在此)
    const plan = interruptPlan({ streaming, streamingMessageId: null }, items[0] ?? null)
    if (!plan.thenRun) return
    onInterruptAndRun?.()
  }

  /** 拒因提示取词(inputNotices.queue.denied.* 与 denied.cause.*,组合矩阵判不过返回 null 不渲染) */
  const deniedNoticeText = deniedHint ? deniedNotice(deniedHint.action, deniedHint.reason) : null

  return (
    <View
      style={styles.container}
      accessibilityLabel={t(qk('ariaLabel'))}
      testID="queue-interaction-bar"
    >
      {items.map((item, index) => {
        const editing = editingId === item.id
        return (
          <View key={item.id} style={styles.row}>
            <Tappable
              accessibilityRole="button"
              accessibilityLabel={t(qk('reorderAria'))}
              accessibilityState={{ disabled: !reorderVerdict.allowed || index === 0 }}
              testID={`queue-op-reorder-up-${index}`}
              // pressed 与"到顶/不允许"共切同一个 opBtnMuted ⇒ 布尔并集等价拆法：
              // 常态条件进 style，按下态进 pressedStyle。原函数形态整份被 cssInterop 吃掉。
              style={[styles.opBtn, (index === 0 || !reorderVerdict.allowed) && styles.opBtnMuted]}
              pressedStyle={styles.opBtnMuted}
              onPress={() => {
                if (!reorderVerdict.allowed) {
                  // D38 收口:重排被拒显式说因(流式中锁定;组合矩阵里 reorder 只认
                  // streaming/emptyQueue,渲染位仅在队列非空时存在 ⇒ 实际只会命中 streaming)
                  setDeniedHint({ action: 'reorder', reason: 'streaming' })
                  return
                }
                if (index === 0) return
                onReorder?.(index, index - 1)
              }}
            >
              <ChevronUp size={ICON_SIZES.sm} color={tokens.text.secondary} />
            </Tappable>
            <Tappable
              accessibilityRole="button"
              accessibilityLabel={t(qk('reorderAria'))}
              accessibilityState={{
                disabled: !reorderVerdict.allowed || index === items.length - 1,
              }}
              testID={`queue-op-reorder-down-${index}`}
              style={[
                styles.opBtn,
                (index === items.length - 1 || !reorderVerdict.allowed) && styles.opBtnMuted,
              ]}
              pressedStyle={styles.opBtnMuted}
              onPress={() => {
                if (!reorderVerdict.allowed) {
                  setDeniedHint({ action: 'reorder', reason: 'streaming' })
                  return
                }
                if (index === items.length - 1) return
                onReorder?.(index, index + 1)
              }}
            >
              <ChevronDown size={ICON_SIZES.sm} color={tokens.text.secondary} />
            </Tappable>
            {editing ? (
              <>
                {/* G-978007:TextInput → 共享 TextField(聚焦墨档描边,亮纯黑/暗纯白);
                    聚焦只换色不改描边宽度(描边变粗会压缩内容区令文字挪位;同型位移 2026-10-20 在登录框真机实测)。
                    端内不再手写第二份聚焦状态(票面点名反模式),唯一实现在 packages/app。 */}
                <TextField
                  colorScheme={currentRnTheme()}
                  style={styles.editInput}
                  value={editDraft}
                  onChangeText={setEditDraft}
                  onSubmitEditing={confirmEdit}
                  testID={`queue-op-edit-input-${item.id}`}
                  multiline
                />
                <Tappable
                  accessibilityRole="button"
                  testID={`queue-op-edit-confirm-${item.id}`}
                  style={styles.textBtn}
                  pressedStyle={styles.textBtnPressed}
                  onPress={confirmEdit}
                >
                  <Text style={styles.textBtnPrimary}>{t(qk('editConfirm'))}</Text>
                </Tappable>
                <Tappable
                  accessibilityRole="button"
                  testID={`queue-op-edit-cancel-${item.id}`}
                  style={styles.textBtn}
                  pressedStyle={styles.textBtnPressed}
                  onPress={cancelEdit}
                >
                  <Text style={styles.textBtnSecondary}>{t(qk('editCancel'))}</Text>
                </Tappable>
              </>
            ) : (
              <>
                <Text style={styles.itemText} numberOfLines={1}>
                  {item.text}
                </Text>
                <Tappable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !undoVerdict.allowed }}
                  testID={`queue-op-undo-${item.id}`}
                  style={styles.textBtn}
                  pressedStyle={styles.textBtnPressed}
                  onPress={() =>
                    undoVerdict.allowed
                      ? onUndo?.(item.id)
                      : setDeniedHint({ action: 'undo', reason: 'emptyQueue' })
                  }
                >
                  <Text style={styles.textBtnSecondary}>{t(qk('undo'))}</Text>
                </Tappable>
                <Tappable
                  accessibilityRole="button"
                  testID={`queue-op-edit-${item.id}`}
                  style={styles.textBtn}
                  pressedStyle={styles.textBtnPressed}
                  onPress={() => startEdit(item.id, item.text)}
                >
                  <Text style={styles.textBtnSecondary}>{t(qk('edit'))}</Text>
                </Tappable>
              </>
            )}
          </View>
        )
      })}

      <View style={styles.footerRow}>
        <Tappable
          accessibilityRole="button"
          accessibilityState={{ disabled: !interruptVerdict.allowed }}
          testID="queue-op-interrupt-and-run"
          style={styles.textBtn}
          pressedStyle={styles.textBtnPressed}
          onPress={handleInterrupt}
        >
          <Text style={styles.textBtnPrimary}>{t(qk('interruptAndRun'))}</Text>
        </Tappable>
        <Text style={styles.modeLabel}>{t(qk('mode.label'))}</Text>
        {(['steer', 'queue'] as const).map((m) => (
          <Tappable
            key={m}
            accessibilityRole="radio"
            accessibilityState={{ selected: mode === m }}
            testID={`queue-op-mode-${m}`}
            style={styles.textBtn}
            pressedStyle={styles.textBtnPressed}
            onPress={() => onModeChange?.(m)}
          >
            <Text style={mode === m ? styles.modeTextActive : styles.modeText}>
              {t(qk(`mode.${m}`))}
            </Text>
          </Tappable>
        ))}
      </View>

      {/* D38 收口:被拒动作的场景提示(拒绝结论 + 具体原因,两段词包成对,不静默吞) */}
      {deniedHint && deniedNoticeText ? (
        <Text style={styles.degradedNote} testID="queue-denied-notice">
          {`${t(`${INPUT_NOTICES_NAMESPACE}.queue.${deniedNoticeText}`)} · ${t(
            `${INPUT_NOTICES_NAMESPACE}.queue.${deniedCauseNotice(deniedHint.reason)}`,
          )}`}
        </Text>
      ) : null}

      {/* 降级句:steer 偏好遇到不支持插话的 Runtime —— 必须显式渲染,不得静默降级 */}
      {modeResolution.degraded && modeResolution.degradedKey ? (
        <Text style={styles.degradedNote} testID="queue-mode-degraded">
          {t(qk(modeResolution.degradedKey))}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: tokens.surface.card,
    borderRadius: rnRadiusFor.popover,
    padding: rnSpacing.sm,
    gap: rnSpacing['xs-loose'],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
  },
  itemText: {
    flex: 1,
    minWidth: 0,
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.text.primary,
  },
  opBtn: {
    padding: rnSpacing['2xs'],
    borderRadius: rnRadiusFor.control,
  },
  opBtnMuted: {
    opacity: 0.4,
  },
  editInput: {
    flex: 1,
    minWidth: 0,
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.text.primary,
    paddingVertical: rnSpacing.xs,
    paddingHorizontal: rnSpacing['xs-loose'],
    borderRadius: rnRadiusFor.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.stroke.default,
    backgroundColor: tokens.surface.inputBg,
  },
  textBtn: {
    paddingVertical: rnSpacing.xs,
    paddingHorizontal: rnSpacing.xs,
    borderRadius: rnRadiusFor.control,
  },
  textBtnPressed: {
    backgroundColor: tokens.surface.muted,
    opacity: 0.6,
  },
  textBtnPrimary: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.brand.cta,
  },
  textBtnSecondary: {
    fontSize: rnType.label.size,
    color: tokens.text.secondary,
  },
  footerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: rnSpacing['xs-loose'],
  },
  modeLabel: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.text.medium,
  },
  modeText: {
    fontSize: rnType.label.size,
    color: tokens.text.secondary,
  },
  modeTextActive: {
    fontSize: rnType.label.size,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.primary,
  },
  degradedNote: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.warning.amberText,
  },
})
