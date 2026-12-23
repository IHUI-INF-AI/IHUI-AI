// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的群组共享屏(RN / web 同源渲染)。
 *
 * 宿主职责:数据编排(GET/POST/PATCH/DELETE/members)、toast/appAlert、ConfirmDialog、
 * NavBar/BackButton、登录态门。
 * 共享屏职责:列表、创建/编辑表单、成员面板展开、危险动作确认触发。
 * 内部零平台判断(无 Platform.OS / window / navigator / 原生弹窗)。
 *
 * 能力并集:创建带描述、编辑、按 ownerId 过滤 mine、成员面板内联展开、
 * 类型徽章 + 成员数 + 创建时间同时保留 —— 不允许为了复用让任何一端丢能力。
 */
import { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import {
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  Shield,
  Trash2,
  UserPlus,
  Users,
  UsersRound,
} from 'lucide-react-native'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import type { TFunction } from '@ihui/types'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { EmptyState, ErrorState } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { FieldError } from '../../components/FieldError'
import { TextField } from '../../components/TextField'
import { CategoryMenu } from '../../components/category/CategoryMenu'

import { badgeBox, cardSurface, Avatar, Button, buttonForeground, Loading } from '@ihui/ui-native'
type GroupFilter = 'all' | 'mine'

export interface GroupView {
  id: string
  name: string
  type: string
  description?: string | null
  ownerId?: string | null
  memberCount: number
  createdAt: string
}

export interface GroupFormValues {
  name: string
  description: string
}

export interface GroupMemberView {
  id: string
  groupId: string
  userId: string
  role: string
  createdAt: string
  name?: string | null
  avatar?: string | null
}

export interface GroupConfirmOptions {
  title: string
  message: string
  destructive?: boolean
}

interface GroupsScreenProps {
  /** 宿主注入的翻译函数(键族统一为 eduAi.groups.*) */
  t: TFunction
  colorScheme?: 'light' | 'dark'
  groups: GroupView[]
  loading: boolean
  error?: string | null
  /** 登录用户 id;提供时才出现 all/mine 过滤(RN/web 均可注入) */
  currentUserId?: string | null
  /** 受控筛选值;不传时由共享屏内部状态托管 */
  filter?: GroupFilter
  onFilterChange?: (filter: GroupFilter) => void
  /** 宿主已把筛选放到页头时隐藏屏内筛选条 */
  hideFilter?: boolean
  /** 宿主注入的日期格式化(web formatDate / RN Intl),保证两端同格式 */
  formatDate: (iso: string) => string
  /** 重试入口;提供时错误态出现"重试" */
  onRefresh?: () => void | Promise<void>
  onCreate: (values: GroupFormValues) => Promise<void>
  onUpdate: (id: string, values: GroupFormValues) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onAddMember: (id: string, userId: string) => Promise<void>
  /** 读取群组成员列表（后端已有 GET /api/groups/:id/members） */
  onLoadMembers?: (id: string) => Promise<GroupMemberView[]>
  /** 移除群组成员（后端已有 DELETE /api/groups/:id/members/:userId） */
  onRemoveMember?: (id: string, userId: string) => Promise<void>
  /** 危险动作二次确认(必填:不允许静默删除) */
  onConfirm: (options: GroupConfirmOptions) => Promise<boolean>
}

export function GroupsScreen({
  t,
  colorScheme = 'light',
  groups,
  loading,
  error,
  currentUserId,
  filter: controlledFilter,
  onFilterChange,
  hideFilter,
  formatDate,
  onRefresh,
  onCreate,
  onUpdate,
  onDelete,
  onAddMember,
  onLoadMembers,
  onRemoveMember,
  onConfirm,
}: GroupsScreenProps) {
  const { width } = useWindowDimensions()
  const columns = width >= 1024 ? 3 : width >= 640 ? 2 : 1
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const [internalFilter, setInternalFilter] = useState<GroupFilter>('all')
  const filter = controlledFilter ?? internalFilter
  const setFilter = onFilterChange ?? setInternalFilter
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  const [editing, setEditing] = useState<GroupView | null>(null)
  const [editName, setEditName] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)

  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [memberId, setMemberId] = useState('')
  const [addingId, setAddingId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [toastError, setToastError] = useState<string | null>(null)
  const [membersByGroup, setMembersByGroup] = useState<Record<string, GroupMemberView[]>>({})
  const [membersLoadingId, setMembersLoadingId] = useState<string | null>(null)
  const [removingMemberKey, setRemovingMemberKey] = useState<string | null>(null)

  const loadMembers = async (groupId: string) => {
    if (!onLoadMembers) return
    setMembersLoadingId(groupId)
    setToastError(null)
    try {
      const list = await onLoadMembers(groupId)
      setMembersByGroup((prev) => ({ ...prev, [groupId]: list }))
    } catch (err) {
      setToastError(toFriendlyOr(err, t('eduAi.groups.memberLoadFailed')))
    } finally {
      setMembersLoadingId(null)
    }
  }

  const handleRemoveMember = async (group: GroupView, member: GroupMemberView) => {
    if (!onRemoveMember) return
    const key = `${group.id}:${member.userId}`
    setRemovingMemberKey(key)
    setToastError(null)
    try {
      await onRemoveMember(group.id, member.userId)
      setMembersByGroup((prev) => ({
        ...prev,
        [group.id]: (prev[group.id] ?? []).filter((it) => it.userId !== member.userId),
      }))
    } catch (err) {
      setToastError(toFriendlyOr(err, t('eduAi.groups.error')))
    } finally {
      setRemovingMemberKey(null)
    }
  }

  const visible =
    filter === 'mine' && currentUserId ? groups.filter((g) => g.ownerId === currentUserId) : groups

  const startEdit = (group: GroupView) => {
    setEditing(group)
    setEditName(group.name)
    setEditDescription(group.description ?? '')
    setEditError(null)
    setExpandedId(null)
  }

  const handleCreate = async () => {
    if (!name.trim()) {
      setCreateError(t('eduAi.groups.groupNameRequired'))
      return
    }
    setCreating(true)
    setCreateError(null)
    setToastError(null)
    try {
      await onCreate({ name: name.trim(), description: description.trim() })
      setName('')
      setDescription('')
    } catch (err) {
      setToastError(toFriendlyOr(err, t('eduAi.groups.error')))
    } finally {
      setCreating(false)
    }
  }

  const handleUpdate = async () => {
    if (!editing) return
    if (!editName.trim()) {
      setEditError(t('eduAi.groups.groupNameRequired'))
      return
    }
    setSaving(true)
    setEditError(null)
    setToastError(null)
    try {
      await onUpdate(editing.id, { name: editName.trim(), description: editDescription.trim() })
      setEditing(null)
    } catch (err) {
      setToastError(toFriendlyOr(err, t('eduAi.groups.error')))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (group: GroupView) => {
    const ok = await onConfirm({
      title: t('eduAi.groups.deleteTitle'),
      message: t('eduAi.groups.confirmDelete'),
      destructive: true,
    })
    if (!ok) return
    setBusyId(group.id)
    setToastError(null)
    try {
      await onDelete(group.id)
      if (expandedId === group.id) setExpandedId(null)
      if (editing?.id === group.id) setEditing(null)
    } catch (err) {
      setToastError(toFriendlyOr(err, t('eduAi.groups.error')))
    } finally {
      setBusyId(null)
    }
  }

  const handleAddMember = async (group: GroupView) => {
    if (!memberId.trim()) return
    setAddingId(group.id)
    setToastError(null)
    try {
      await onAddMember(group.id, memberId.trim())
      setMemberId('')
      if (expandedId === group.id) await loadMembers(group.id)
    } catch (err) {
      setToastError(toFriendlyOr(err, t('eduAi.groups.error')))
    } finally {
      setAddingId(null)
    }
  }

  const togglePanel = (group: GroupView) => {
    setMemberId('')
    const next = expandedId === group.id ? null : group.id
    setExpandedId(next)
    if (next && onLoadMembers) void loadMembers(group.id)
  }

  return (
    <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <ErrorToast message={toastError} />
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('eduAi.groups.createGroup')}</Text>
        <TextField
          colorScheme={colorScheme}
          value={name}
          onChangeText={setName}
          placeholder={t('eduAi.groups.groupName')}
          style={styles.input}
        />
        <TextField
          colorScheme={colorScheme}
          value={description}
          onChangeText={setDescription}
          placeholder={t('eduAi.groups.description')}
          style={styles.input}
        />
        <FieldError message={createError} colorScheme={colorScheme} />
        <Button
          variant="default"
          style={styles.button}
          onPress={() => void handleCreate()}
          disabled={creating || !name.trim()}
        >
          <Plus size={ICON_SIZES.md} color={tk.brand.ctaForeground} />
          <Text style={styles.buttonText}>{t('eduAi.groups.createGroup')}</Text>
        </Button>
      </View>

      {editing ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('eduAi.groups.edit')}</Text>
          <Text style={styles.cardSubtitle}>{editing.name}</Text>
          <TextField
            colorScheme={colorScheme}
            value={editName}
            onChangeText={setEditName}
            placeholder={t('eduAi.groups.groupName')}
            style={styles.input}
          />
          <TextField
            colorScheme={colorScheme}
            value={editDescription}
            onChangeText={setEditDescription}
            placeholder={t('eduAi.groups.description')}
            style={styles.input}
          />
          <FieldError message={editError} colorScheme={colorScheme} />
          <View style={styles.actionsRow}>
            <Button
              variant="tertiary"
              size="md"
              style={styles.secondaryButton}
              onPress={() => setEditing(null)}
              disabled={saving}
            >
              <Text style={styles.secondaryButtonText}>{t('common.cancel')}</Text>
            </Button>
            <Button
              variant="default"
              style={[styles.button, styles.actionGrow]}
              onPress={() => void handleUpdate()}
              disabled={saving || !editName.trim()}
            >
              <Text style={styles.buttonText}>{t('eduAi.groups.save')}</Text>
            </Button>
          </View>
        </View>
      ) : null}

      {currentUserId && !hideFilter ? (
        <View style={styles.filterRow}>
          <CategoryMenu
            items={[
              { id: 'all', label: t('eduAi.groups.allGroups') },
              { id: 'mine', label: t('eduAi.groups.title') },
            ]}
            selectedId={filter}
            onSelect={(v) => setFilter(v as GroupFilter)}
            colorScheme={colorScheme}
            testID="groups-filter-bar"
          />
        </View>
      ) : null}

      {loading ? (
        <Loading size={ICON_SIZES.xl} style={styles.stateBox} color={tk.text.secondary} />
      ) : error ? (
        <ErrorState
          dense
          message={error}
          onRetry={onRefresh ? () => void onRefresh() : undefined}
          retryLabel={onRefresh ? t('common.retry') : undefined}
          colorScheme={colorScheme}
        />
      ) : visible.length === 0 ? (
        <EmptyState dense icon={Users} title={t('eduAi.groups.empty')} colorScheme={colorScheme} />
      ) : (
        <View style={styles.grid}>
          {visible.map((group) => {
            const expanded = expandedId === group.id
            const busy = busyId === group.id
            const adding = addingId === group.id
            return (
              <View
                key={group.id}
                style={[
                  styles.cell,
                  columns === 2 ? styles.cellTwo : columns === 3 ? styles.cellThree : null,
                ]}
              >
                <View style={styles.card}>
                  <View style={styles.itemHead}>
                    <Avatar size={'sm'} name={group.name || '?'} />
                    <View style={styles.itemMain}>
                      <View style={styles.titleRow}>
                        <Text style={styles.itemName} numberOfLines={1}>
                          {group.name}
                        </Text>
                        <Text
                          style={[
                            styles.badge,
                            group.type === 'custom' ? styles.badgeMuted : styles.badgeBrand,
                          ]}
                        >
                          {group.type === 'custom' ? t('eduAi.groups.custom') : group.type}
                        </Text>
                      </View>
                      {group.description ? (
                        <Text style={styles.itemDesc} numberOfLines={2}>
                          {group.description}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  <View style={styles.metaRow}>
                    <Users size={ICON_SIZES.sm} color={tk.text.secondary} />
                    <Text style={styles.meta}>
                      {t('eduAi.groups.members')}: {group.memberCount}
                    </Text>
                    <UsersRound size={ICON_SIZES.sm} color={tk.text.secondary} />
                    <Text style={styles.meta}>
                      {t('eduAi.groups.createdAt')}: {formatDate(group.createdAt)}
                    </Text>
                  </View>

                  {expanded ? (
                    <View style={styles.panel}>
                      <View style={styles.panelMetaRow}>
                        <Shield size={ICON_SIZES.sm} color={tk.text.secondary} />
                        <Text style={styles.meta} numberOfLines={1}>
                          {t('eduAi.groups.owner')}: {group.ownerId ?? '-'}
                        </Text>
                        <Text style={styles.meta}>
                          {t('eduAi.groups.members')}: {group.memberCount}
                        </Text>
                      </View>
                      {onLoadMembers ? (
                        membersLoadingId === group.id ? (
                          <Loading size={ICON_SIZES.lg} color={tk.text.secondary} />
                        ) : (membersByGroup[group.id]?.length ?? 0) === 0 ? (
                          <Text style={styles.hint}>{t('eduAi.groups.noMembers')}</Text>
                        ) : (
                          <View style={styles.memberList}>
                            {(membersByGroup[group.id] ?? []).map((member) => (
                              <View key={member.id} style={styles.memberItem}>
                                <Avatar size={'sm'} name={member.name || member.userId} />
                                <View style={styles.memberMain}>
                                  <Text style={styles.memberName} numberOfLines={1}>
                                    {member.name || member.userId}
                                  </Text>
                                  <Text style={styles.memberMeta} numberOfLines={1}>
                                    {member.role}
                                    {member.name ? ` · ${member.userId}` : ''}
                                  </Text>
                                </View>
                                {onRemoveMember && group.ownerId !== member.userId ? (
                                  <Button
                                    variant="tertiary"
                                    size="sm"
                                    style={styles.memberRemoveBtn}
                                    disabled={removingMemberKey === `${group.id}:${member.userId}`}
                                    onPress={() => void handleRemoveMember(group, member)}
                                  >
                                    <Text style={styles.memberRemoveText}>
                                      {t('eduAi.groups.removeMember')}
                                    </Text>
                                  </Button>
                                ) : null}
                              </View>
                            ))}
                          </View>
                        )
                      ) : (
                        <Text style={styles.hint}>{t('eduAi.groups.membersUnavailable')}</Text>
                      )}
                      <View style={styles.memberRow}>
                        <TextField
                          colorScheme={colorScheme}
                          value={memberId}
                          onChangeText={setMemberId}
                          placeholder={t('eduAi.groups.userId')}
                          style={styles.memberInput}
                        />
                        <Button
                          variant="outline"
                          size="md"
                          style={styles.smallButton}
                          onPress={() => void handleAddMember(group)}
                          disabled={adding || !memberId.trim()}
                        >
                          <UserPlus size={ICON_SIZES.md} color={tk.text.primary} />
                          <Text style={styles.smallButtonText}>{t('eduAi.groups.addMember')}</Text>
                        </Button>
                      </View>
                    </View>
                  ) : null}

                  <View style={styles.actionsRow}>
                    <Button
                      variant="outline"
                      size="md"
                      style={[styles.secondaryButton, styles.actionGrow]}
                      onPress={() => togglePanel(group)}
                    >
                      <Text style={styles.secondaryButtonText}>{t('eduAi.groups.memberList')}</Text>
                      {expanded ? (
                        <ChevronUp size={ICON_SIZES.md} color={tk.text.primary} />
                      ) : (
                        <ChevronDown size={ICON_SIZES.md} color={tk.text.primary} />
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      size="md"
                      style={[styles.secondaryButton, styles.iconSquare]}
                      onPress={() => startEdit(group)}
                      accessibilityLabel={t('eduAi.groups.edit')}
                    >
                      <Pencil size={ICON_SIZES.md} color={tk.text.primary} />
                    </Button>
                    <Button
                      variant="outline"
                      size="md"
                      style={[styles.secondaryButton, styles.iconSquare]}
                      onPress={() => void handleDelete(group)}
                      disabled={busy}
                      accessibilityLabel={t('eduAi.groups.delete')}
                    >
                      <Trash2 size={ICON_SIZES.md} color={tk.danger.deepText} />
                    </Button>
                  </View>
                </View>
              </View>
            )
          })}
        </View>
      )}
    </ScrollView>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    body: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingHorizontal: rnSpacingFor.pagePadX,
      gap: rnSpacingFor.cardGap,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      gap: rnSpacing.sm,
    },
    cardTitle: {
      fontSize: rnType.strong.size,
      lineHeight: rnType.strong.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardSubtitle: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    input: { color: tk.text.primary, fontSize: rnType.body.size },
    button: {
      gap: rnSpacing['xs-loose'],
    },
    buttonText: {
      fontSize: rnType.strong.size,
      lineHeight: rnType.strong.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
    secondaryButton: {
      paddingHorizontal: rnSpacing.md,
      gap: rnSpacing.xs,
    },
    secondaryButtonText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: buttonForeground(tk, 'outline'),
    },
    /** 纯图标按钮:沿用所在按钮族的描边/底色,宽度收成方形(2026-11-23 用户定档) */
    iconSquare: { width: 40, paddingHorizontal: rnSpacing.none, justifyContent: 'center' },
    actionGrow: { flexGrow: 1 },
    actionsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
      alignItems: 'center',
    },
    filterRow: { flexDirection: 'row', gap: rnSpacing.sm },
    memberList: { gap: rnSpacing.xs },
    memberItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
    },
    memberMain: { flex: 1, gap: rnSpacing['2xs'] },
    memberName: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    memberMeta: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.secondary },
    memberRemoveBtn: { paddingHorizontal: rnSpacing.sm },
    memberRemoveText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.danger.DEFAULT,
    },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.md },
    cell: { width: '100%' },
    cellTwo: { flexGrow: 1, flexBasis: '46%', width: undefined },
    cellThree: { flexGrow: 1, flexBasis: '30%', width: undefined },
    itemHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['sm-loose'] },
    itemMain: { flex: 1, gap: rnSpacing['2xs'] },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    itemName: {
      flexShrink: 1,
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    badge: {
      ...badgeBox,
      fontSize: rnType.badge.size,
      overflow: 'hidden',
    },
    badgeMuted: { backgroundColor: tk.surface.muted, color: tk.text.secondary },
    badgeBrand: { backgroundColor: tk.surface.muted, color: tk.text.primary },
    itemDesc: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
      lineHeight: rnType.label.lineHeight,
    },
    metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: rnSpacing.xs },
    meta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    panel: {
      gap: rnSpacing.sm,
      padding: rnSpacingFor.cardPad,
      borderRadius: rnRadiusFor.panel,
      backgroundColor: 'transparent',
    },
    panelMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      justifyContent: 'space-between',
    },
    hint: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    memberRow: { flexDirection: 'row', gap: rnSpacing.sm, alignItems: 'center' },
    memberInput: {
      flex: 1,
      color: tk.text.primary,
      fontSize: rnType.body.size,
    },
    smallButton: {
      paddingHorizontal: rnSpacing.md,
      gap: rnSpacing.xs,
    },
    smallButtonText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: buttonForeground(tk, 'outline'),
    },
    stateBox: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing['5xl'],
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
