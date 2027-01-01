// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」共享屏的三类列表行（2026-12-10 O76 第三十二刀），从屏内 renderItem 系列原样抽出。
 *
 * 气泡、会话行、智能体行：只管画与回传动作，选中态/忙碌态/确认弹层都由屏本体持有。
 */
import {
  Check,
  Copy,
  LoaderCircle,
  MessageSquare,
  Pencil,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react-native'
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { agentAvatarStatus } from '@ihui/shared'
import { extractMasterAgentLinks } from '@ihui/shared/master/attachments'
import type { AppThemeTokens } from '../../theme/tokens'
import { MasterAgentAvatar } from './master-agent-avatar'
import type {
  MasterAgentSummary,
  MasterChatMessage,
  MasterSessionSummary,
} from './master-screen-types'
import { AGENT_DELETE_COLOR, formatSessionTime } from './master-screen-chrome'
import type { createMasterStyles } from './master-styles'
import { useMasterT } from './master-i18n'

import { Button, FadeSlideIn, Input, OptionChip, Tappable } from '@ihui/ui-native'
import { ICON_SIZES, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { MasterRichContent } from './master-message-content'
import { MasterAcceptanceCard } from './master-acceptance-card'
import { MasterProcessActions } from './master-process-actions'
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
  onCopy,
  onOpenAgentChat,
  resolveImageUrl,
}: {
  item: MasterChatMessage
  styles: ScreenStyles
  tk: AppThemeTokens
  speaking: boolean
  speakLabel: string
  stopSpeakLabel: string
  onSpeak?: (id: string, content: string) => void
  onStopSpeak?: () => void
  onCopy?: (text: string) => void
  onOpenAgentChat?: (definitionId: string, name: string) => void
  resolveImageUrl?: (url: string) => string
}) {
  const t = useMasterT()
  const isUser = item.role === 'user'
  const [copied, setCopied] = useState(false)

  if (item.role === 'system') {
    return (
      <View style={msgStyles.systemNotice}>
        <Text style={[msgStyles.systemNoticeText, { color: tk.text.tertiary }]}>
          {item.content}
        </Text>
      </View>
    )
  }

  const toolCalls = item.toolCalls ?? []
  const agentLinks = extractMasterAgentLinks(toolCalls)

  const copyReply = () => {
    onCopy?.(item.content)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <FadeSlideIn offsetY={8} duration={220}>
      <View style={isUser ? styles.bubbleRowUser : styles.assistantBlock}>
        {!isUser && toolCalls.length > 0 ? (
          <MasterProcessActions toolCalls={toolCalls} tk={tk} />
        ) : null}
        <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAssistant]}>
          <MasterRichContent
            content={item.content}
            tk={tk}
            textStyle={
              isUser
                ? styles.bubbleUserText
                : [styles.bubbleAssistantText, item.error ? styles.bubbleMutedText : null]
            }
            onCopy={onCopy}
            resolveImageUrl={resolveImageUrl}
          />
        </View>
        {!isUser && item.acceptance ? (
          <View style={msgStyles.acceptanceRow}>
            <MasterAcceptanceCard acceptance={item.acceptance} tk={tk} />
          </View>
        ) : null}
        {!isUser && agentLinks.length > 0 && onOpenAgentChat ? (
          <View style={msgStyles.linkRow}>
            {agentLinks.map((link) => (
              <OptionChip
                key={link.id}
                role="button"
                selected={false}
                variant="soft"
                palette={{
                  inactiveBg: tk.surface.muted,
                  inactiveBorder: tk.line.container,
                }}
                onPress={() =>
                  onOpenAgentChat(link.id, link.displayName || t('master.messageRow.agentFallback'))
                }
                accessibilityLabel={t('master.messageRow.chatA11y', {
                  name: link.displayName || t('master.messageRow.agentNameFallback'),
                })}
                style={msgStyles.agentChip}
                label={
                  <Text
                    numberOfLines={1}
                    style={[msgStyles.agentChipText, { color: tk.text.primary }]}
                  >
                    {t('master.messageRow.findChat', {
                      name: link.displayName || t('master.messageRow.agentNameFallback'),
                    })}
                  </Text>
                }
              />
            ))}
          </View>
        ) : null}
        {!isUser ? (
          <View style={msgStyles.actions}>
            {onCopy ? (
              <Button
                variant="icon-muted"
                size="icon"
                onPress={copyReply}
                accessibilityLabel={
                  copied ? t('master.messageRow.copied') : t('master.messageRow.copyReply')
                }
              >
                {copied ? (
                  <Check size={ICON_SIZES.md} color={tk.text.secondary} />
                ) : (
                  <Copy size={ICON_SIZES.md} color={tk.text.secondary} />
                )}
              </Button>
            ) : null}
            {!item.error && onSpeak ? (
              <Button
                variant="icon-muted"
                size="icon"
                onPress={() => {
                  if (speaking) {
                    onStopSpeak?.()
                    return
                  }
                  onSpeak(item.id, item.content)
                }}
                accessibilityLabel={speaking ? stopSpeakLabel : speakLabel}
              >
                {speaking ? (
                  <Square size={ICON_SIZES.md} color={tk.text.secondary} />
                ) : (
                  <Volume2 size={ICON_SIZES.md} color={tk.text.secondary} />
                )}
              </Button>
            ) : null}
          </View>
        ) : null}
      </View>
    </FadeSlideIn>
  )
}

export function MasterSessionRow({
  item,
  styles,
  tk,
  active,
  onOpen,
  onDelete,
  onRename,
  onClose,
}: {
  item: MasterSessionSummary
  styles: ScreenStyles
  tk: AppThemeTokens
  active: boolean
  onOpen?: (sessionId: string) => void
  onDelete?: (sessionId: string) => void
  onRename?: (
    sessionId: string,
    title: string,
  ) => Promise<{ ok: boolean; message?: string }>
  onClose: () => void
}) {
  const t = useMasterT()
  const stamp = formatSessionTime(item.updatedAt)
  const [renaming, setRenaming] = useState(false)
  const [draft, setDraft] = useState(item.title)
  const [renameBusy, setRenameBusy] = useState(false)
  const [renameError, setRenameError] = useState('')

  if (renaming && onRename) {
    const submitRename = async () => {
      const title = draft.trim()
      if (!title || renameBusy) return
      setRenameBusy(true)
      setRenameError('')
      try {
        const outcome = await onRename(item.sessionId, title)
        if (outcome && outcome.ok === false) {
          setRenameError(outcome.message || t('master.chatFeed.renameFailed'))
          return
        }
        setRenaming(false)
      } catch {
        setRenameError(t('master.chatFeed.renameFailed'))
      } finally {
        setRenameBusy(false)
      }
    }
    return (
      <View style={[styles.sessionRow, active ? styles.sessionRowActive : null]}>
        <View style={styles.sessionBody}>
          <Input
            value={draft}
            onChangeText={setDraft}
            placeholder={t('master.items.renamePlaceholder')}
            accessibilityLabel={t('master.items.renamePlaceholder')}
            editable={!renameBusy}
          />
          <View style={{ flexDirection: 'row', gap: rnSpacing.xs, marginTop: rnSpacing.xs }}>
            <Button
              variant="ghost"
              size="xs"
              disabled={renameBusy || draft.trim() === ''}
              onPress={() => void submitRename()}
              accessibilityLabel={t('master.items.renameSave')}
            >
              {t('master.items.renameSave')}
            </Button>
            <Button
              variant="ghost"
              size="xs"
              disabled={renameBusy}
              onPress={() => {
                setRenaming(false)
                setRenameError('')
              }}
              accessibilityLabel={t('master.items.renameCancel')}
            >
              {t('master.items.renameCancel')}
            </Button>
          </View>
          {renameError ? (
            <Text style={{ color: tk.danger.deepText, fontSize: rnType.bodySm.fontSize }}>
              {renameError}
            </Text>
          ) : null}
        </View>
      </View>
    )
  }

  return (
    <Tappable
      style={[styles.sessionRow, active ? styles.sessionRowActive : null]}
      onPress={() => {
        onOpen?.(item.sessionId)
        onClose()
      }}
      accessibilityRole="button"
      accessibilityLabel={t('master.items.openSessionA11y', { title: item.title })}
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
      {onRename ? (
        <Button
          variant="ghost"
          size="icon-xs"
          onPress={() => {
            setDraft(item.title)
            setRenameError('')
            setRenaming(true)
          }}
          accessibilityLabel={t('master.items.renameSessionA11y', { title: item.title })}
        >
          <Pencil size={ICON_SIZES.md} color={tk.text.secondary} />
        </Button>
      ) : null}
      {onDelete ? (
        <Button
          variant="icon-muted"
          size="icon-xs"

          onPress={() => onDelete?.(item.sessionId)}

          accessibilityLabel={t('master.items.deleteSessionA11y', { title: item.title })}
        >
          <Trash2 size={ICON_SIZES.md} color={tk.text.secondary} />
        </Button>
      ) : null}
    </Tappable>
  )
}

export function MasterAgentRow({
  item,
  styles,
  tk,
  canEditDefinition,
  agentDeleteBusyId,
  definitionDeleteBusyId,
  selectionMode = false,
  selected = false,
  selectable = true,
  onToggleSelect,
  onOpenAgent,
  onOpenAgentChat,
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
  selectionMode?: boolean
  selected?: boolean
  selectable?: boolean
  onToggleSelect?: (agentId: string) => void
  onOpenAgent?: (agentId: string) => void
  /** 单聊入口（2026-12-16）：有定义 id 的智能体才能开单独对话，与 Web 单聊抽屉同一条接口。 */
  onOpenAgentChat?: (definitionId: string, name: string) => void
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
  const t = useMasterT()
  // 注册表条目的 id 本身就是定义 id（统一清单不另填 definitionId）；
  // 不补这一步，手机端登记态智能体看不见「单聊/编辑提示词」，与 Web 不对等。
  const definitionId = item.source === 'registry' ? item.id : item.definitionId
  const canDeleteWorkspace =
    item.actions.includes('delete') && item.source === 'workspace' && !!onDeleteAgent
  const canDeleteDefinition =
    item.actions.includes('delete') && item.source === 'registry' && !!onDeleteDefinition
  const canDelete = canDeleteWorkspace || canDeleteDefinition
  const canEdit = canEditDefinition && !!definitionId
  // 「看详情」只对工作台条目有意义：AgentDetail 路由打的是 /api/agents/:id（工作台智能体 id）。
  // 注册表条目的 id 是定义 id、角色条目的 id 是角色 id，传进去只会 404「找不到对应的资源」（2026-12-16 真机实测）。
  const canOpen = item.source === 'workspace' && !!onOpenAgent
  const canChat = !!definitionId && !!onOpenAgentChat
  const busy = canDeleteWorkspace
    ? item.id === agentDeleteBusyId
    : item.id === definitionDeleteBusyId
  const body = (
    <>
      {selectionMode ? (
        <View style={[styles.agentSelectBox, selected ? styles.agentSelectBoxOn : null]}>
          {selected ? <Check size={ICON_SIZES.sm} color={tk.text.primary} /> : null}
        </View>
      ) : null}
      <MasterAgentAvatar
        tk={tk}
        name={item.name}
        status={agentAvatarStatus({ status: item.status })}
        size="sm"
      />
      <View style={styles.sessionBody}>
        <Text style={styles.sessionTitle} numberOfLines={1}>
          {item.name}
        </Text>
        <View style={styles.agentMetaRow}>
          <Text style={styles.agentMeta}>{item.sourceLabel}</Text>
          {item.dispatchable ? (
            <View style={styles.agentBadge}>
              <Text style={styles.agentBadgeText}>{t('master.items.dispatchable')}</Text>
            </View>
          ) : null}
          {item.status !== 'active' ? (
            <Text style={styles.agentMeta}>
              {item.status === 'disabled' ? t('master.items.disabled') : item.status}
            </Text>
          ) : null}
        </View>
        {item.description ? (
          <Text style={styles.sessionPreview} numberOfLines={2}>
            {item.description}
          </Text>
        ) : null}
        {!selectionMode && (canOpen || canEdit || canChat) ? (
          <View style={styles.agentActionRow}>
            {canChat ? (
              <Button
                variant="secondary"
                size="xs"
                style={styles.agentActionButton}
                onPress={() => onOpenAgentChat?.(definitionId ?? '', item.name)}
                accessibilityLabel={t('master.items.chatA11y', { name: item.name })}
              >
                <MessageSquare size={ICON_SIZES.md} color={tk.text.secondary} />
                <Text style={styles.agentActionText}>{t('master.items.chat')}</Text>
              </Button>
            ) : null}
            {canOpen ? (
              <Button
                variant="secondary"
                size="xs"
                style={styles.agentActionButton}
                onPress={() => onOpenAgent?.(item.id)}
                accessibilityLabel={t('master.items.detailA11y', { name: item.name })}
              >
                <Text style={styles.agentActionText}>{t('master.items.detail')}</Text>
              </Button>
            ) : null}
            {canEdit ? (
              <Button
                variant="secondary"
                size="xs"
                style={styles.agentActionButton}
                onPress={() => onEditDefinition(definitionId ?? '')}
                accessibilityLabel={t('master.items.editPromptA11y', { name: item.name })}
              >
                <Pencil size={ICON_SIZES.md} color={tk.text.secondary} />
                <Text style={styles.agentActionText}>{t('master.items.editPrompt')}</Text>
              </Button>
            ) : null}
          </View>
        ) : null}
      </View>
      {!selectionMode && canDelete ? (
        <Button
          variant="icon-muted"
          size="icon-xs"
          onPress={() => {
            if (canDeleteWorkspace) onConfirmWorkspace(item.id)
            else onConfirmDefinition(item.id)
          }}
          disabled={busy}
          accessibilityLabel={t('master.items.deleteAgentA11y', { name: item.name })}
        >
          {busy ? (
            <LoaderCircle size={ICON_SIZES.md} color={tk.text.secondary} />
          ) : (
            <Trash2 size={ICON_SIZES.md} color={AGENT_DELETE_COLOR} />
          )}
        </Button>
      ) : null}
    </>
  )
  if (selectionMode) {
    return (
      <Tappable
        style={[styles.agentRow, !selectable ? { opacity: 0.45 } : null]}
        onPress={() => {
          if (selectable) onToggleSelect?.(item.id)
        }}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: selected, disabled: !selectable }}
        accessibilityLabel={t('master.items.selectAgentA11y', { name: item.name })}
      >
        {body}
      </Tappable>
    )
  }
  return <View style={styles.agentRow}>{body}</View>
}

const msgStyles = StyleSheet.create({
  systemNotice: {
    paddingHorizontal: rnSpacing.lg,
    paddingVertical: rnSpacing.xs,
    alignItems: 'center',
  },
  systemNoticeText: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    textAlign: 'center',
  },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    maxWidth: '86%',
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
    borderRadius: rnRadiusFor.chip,
  },
  toolText: {
    flexShrink: 1,
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
  },
  linkRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rnSpacing.xs,
    maxWidth: '86%',
  },
  agentChip: {
    maxWidth: '100%',
  },
  agentChipText: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
  },
  acceptanceRow: {
    maxWidth: '100%',
  },
})
