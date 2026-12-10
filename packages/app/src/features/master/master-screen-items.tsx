// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」共享屏的三类列表行（2026-12-10 O76 第三十二刀），从屏内 renderItem 系列原样抽出。
 *
 * 气泡、会话行、智能体行：只管画与回传动作，选中态/忙碌态/确认弹层都由屏本体持有。
 */
import { LoaderCircle, Pencil, Square, Trash2, Volume2 } from 'lucide-react-native'
import { Text, TouchableOpacity, View } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'
import type { MasterAgentSummary, MasterChatMessage, MasterSessionSummary } from './master-screen-types'
import { AGENT_DELETE_COLOR, formatSessionTime } from './master-screen-chrome'
import type { createMasterStyles } from './master-styles'

type ScreenStyles = ReturnType<typeof createMasterStyles>

export function MasterMessageRow({
  item,
  styles,
  tk,
  speaking,
  speakLabel,
  stopSpeakLabel,
  onSpeak,
  onStopSpeak,
}: {
  item: MasterChatMessage
  styles: ScreenStyles
  tk: AppThemeTokens
  speaking: boolean
  speakLabel: string
  stopSpeakLabel: string
  onSpeak?: (id: string, content: string) => void
  onStopSpeak?: () => void
}) {
  const isUser = item.role === 'user'
  
    return (
      <View style={isUser ? styles.bubbleRowUser : styles.assistantBlock}>
        <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAssistant]}>
          <Text
            style={
              isUser
                ? styles.bubbleUserText
                : [styles.bubbleAssistantText, item.error ? styles.bubbleErrorText : null]
            }
          >
            {item.content}
          </Text>
        </View>
        {!isUser && !item.error && onSpeak ? (
          <TouchableOpacity
            activeOpacity={0.6}
            style={styles.speakButton}
            onPress={() => {
              if (speaking) {
                onStopSpeak?.()
                return
              }
              onSpeak(item.id, item.content)
            }}
            accessibilityRole="button"
            accessibilityLabel={speaking ? stopSpeakLabel : speakLabel}
          >
            {speaking ? (
              <Square size={12} color={tk.text.tertiary} />
            ) : (
              <Volume2 size={12} color={tk.text.tertiary} />
            )}
          </TouchableOpacity>
        ) : null}
      </View>
    )
}

export function MasterSessionRow({
  item,
  styles,
  tk,
  active,
  onOpen,
  onDelete,
  onClose,
}: {
  item: MasterSessionSummary
  styles: ScreenStyles
  tk: AppThemeTokens
  active: boolean
  onOpen?: (sessionId: string) => void
  onDelete?: (sessionId: string) => void
  onClose: () => void
}) {
  const stamp = formatSessionTime(item.updatedAt)
  
    return (
      <TouchableOpacity
        activeOpacity={0.6}
        style={[styles.sessionRow, active ? styles.sessionRowActive : null]}
        onPress={() => {
          onOpen?.(item.sessionId)
          onClose()
        }}
        accessibilityRole="button"
        accessibilityLabel={`打开对话:${item.title}`}
      >
        <View style={styles.sessionBody}>
          <Text style={styles.sessionTitle} numberOfLines={1}>
            {item.title}
          </Text>
          {item.lastMessage ? (
            <Text style={styles.sessionPreview} numberOfLines={1}>
              {item.lastMessage}
            </Text>
          ) : null}
          {stamp ? <Text style={styles.sessionTime}>{stamp}</Text> : null}
        </View>
        {onDelete ? (
          <TouchableOpacity
            activeOpacity={0.6}
            style={styles.sessionDelete}
            onPress={() => onDelete?.(item.sessionId)}
            accessibilityRole="button"
            accessibilityLabel={`删除对话:${item.title}`}
          >
            <Trash2 size={14} color={tk.text.secondary} />
          </TouchableOpacity>
        ) : null}
      </TouchableOpacity>
    )
}

export function MasterAgentRow({
  item,
  styles,
  tk,
  canEditDefinition,
  agentDeleteBusyId,
  definitionDeleteBusyId,
  onOpenAgent,
  onDeleteAgent,
  onDeleteDefinition,
  onEditDefinition,
  onConfirmWorkspace,
  onConfirmDefinition,
}: {
  item: MasterAgentSummary
  styles: ScreenStyles
  tk: AppThemeTokens
  canEditDefinition: boolean
  agentDeleteBusyId: string | null
  definitionDeleteBusyId: string | null
  onOpenAgent?: (agentId: string) => void
  onDeleteAgent?: (agentId: string) => void
  onDeleteDefinition?: (definitionId: string) => void
  onEditDefinition: (definitionId: string) => void
  onConfirmWorkspace: (agentId: string) => void
  onConfirmDefinition: (agentId: string) => void
}) {
  
    // 两条删除链不一样，必须按来源分开：
    // - 工作台条目：删市场智能体（后端连带停用它的调度定义）；
    // - 注册表条目：删定义本身，走预检 → 审批单 → 批准，进回收站 30 天可恢复；
    // - 子智能体角色：只活在服务进程的 Map 里，没有回收站，移动端不提供删除。
    // 上轮曾按 actions 一刀切，角色条目也会出垃圾桶、点了打到 /api/agents/<角色id>，这里修正。
    const canDeleteWorkspace =
      item.actions.includes('delete') && item.source === 'workspace' && !!onDeleteAgent
    const canDeleteDefinition =
      item.actions.includes('delete') && item.source === 'registry' && !!onDeleteDefinition
    const canDelete = canDeleteWorkspace || canDeleteDefinition
    const canEdit = canEditDefinition && !!item.definitionId
    const busy = canDeleteWorkspace
      ? item.id === agentDeleteBusyId
      : item.id === definitionDeleteBusyId
    return (
      <View style={styles.agentRow}>
        <View style={styles.sessionBody}>
          <Text style={styles.sessionTitle} numberOfLines={1}>
            {item.name}
          </Text>
          <View style={styles.agentMetaRow}>
            <Text style={styles.agentMeta}>{item.sourceLabel}</Text>
            {item.dispatchable ? (
              <View style={styles.agentBadge}>
                <Text style={styles.agentBadgeText}>已接调度</Text>
              </View>
            ) : null}
            {item.status !== 'active' ? (
              <Text style={styles.agentMeta}>
                {item.status === 'disabled' ? '已停用' : item.status}
              </Text>
            ) : null}
          </View>
          {item.description ? (
            <Text style={styles.sessionPreview} numberOfLines={2}>
              {item.description}
            </Text>
          ) : null}
          {onOpenAgent || canEdit ? (
            <View style={styles.agentActionRow}>
              {onOpenAgent ? (
                <TouchableOpacity
                  activeOpacity={0.6}
                  style={styles.agentActionButton}
                  onPress={() => onOpenAgent(item.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`看详情:${item.name}`}
                >
                  <Text style={styles.agentActionText}>看详情</Text>
                </TouchableOpacity>
              ) : null}
              {canEdit ? (
                <TouchableOpacity
                  activeOpacity={0.6}
                  style={styles.agentActionButton}
                  onPress={() => onEditDefinition(item.definitionId ?? '')}
                  accessibilityRole="button"
                  accessibilityLabel={`改提示词:${item.name}`}
                >
                  <Pencil size={12} color={tk.text.secondary} />
                  <Text style={styles.agentActionText}>改提示词</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
        </View>
        {canDelete ? (
          <TouchableOpacity
            activeOpacity={0.6}
            style={styles.sessionDelete}
            onPress={() => {
              if (canDeleteWorkspace) onConfirmWorkspace(item.id)
              else onConfirmDefinition(item.id)
            }}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={`删除智能体:${item.name}`}
          >
            {busy ? (
              <LoaderCircle size={14} color={tk.text.secondary} />
            ) : (
              <Trash2 size={14} color={AGENT_DELETE_COLOR} />
            )}
          </TouchableOpacity>
        ) : null}
      </View>
    )
}
