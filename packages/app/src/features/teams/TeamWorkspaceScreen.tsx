// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { badgeTextStyle } from '@ihui/ui-native'
import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import type { TFunction } from '../../types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

import {
  STROKE_WIDTH,
  ICON_SIZES,
  rnSpacingFor,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnControlHeight,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { TextField } from '../../components/TextField'
import { CategoryMenu } from '../../components/category/CategoryMenu'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { EmptyState } from '../../components/ScreenStates'

import {
  badgeBox,
  cardSurface,
  Button,
  buttonForeground,
  Loading,
  Refreshable,
} from '@ihui/ui-native'
import { avatarInitial } from '@ihui/shared'
/** 成员角色(与 api-client TeamRole 同形,共享层不依赖 api-client)。 */
export type TeamWorkspaceRole = 'owner' | 'admin' | 'member'

/** 邀请状态(与 api-client TeamInvitationStatus 同形)。 */
export type TeamWorkspaceInvitationStatus = 'pending' | 'accepted' | 'expired'

export type TeamWorkspaceTab = 'members' | 'invitations' | 'settings'

/** 团队信息卡数据(日期已由 wrapper 格式化)。 */
export interface TeamWorkspaceInfo {
  id: string
  name: string
  slug: string
  description: string
  ownerName: string
  createdAt: string
}

/** 成员行。 */
export interface TeamWorkspaceMember {
  id: string
  userId: string
  nickname: string
  role: TeamWorkspaceRole
  joinedAt: string
}

/** 邀请行。 */
export interface TeamWorkspaceInvitation {
  id: string
  invitee: string
  status: TeamWorkspaceInvitationStatus
  expiresAt: string
}

/** 设置表单(对齐 web TeamSettingsPanel 的 editName/editDesc)。 */
export interface TeamWorkspaceSettingsForm {
  name: string
  description: string
}

export interface TeamWorkspaceScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  loading: boolean
  refreshing?: boolean
  error?: string | null
  team: TeamWorkspaceInfo | null
  onRefresh: () => void
  activeTab: TeamWorkspaceTab
  onSelectTab: (tab: TeamWorkspaceTab) => void
  membersLoading: boolean
  members: TeamWorkspaceMember[]
  onRoleChange: (userId: string, next: Extract<TeamWorkspaceRole, 'admin' | 'member'>) => void
  onRemoveMember: (userId: string) => void
  invitationsLoading: boolean
  invitations: TeamWorkspaceInvitation[]
  invitee: string
  onInviteeChange: (v: string) => void
  onSendInvite: () => void
  inviting?: boolean
  inviteError?: string | null
  onCancelInvitation: (invitationId: string) => void
  settingsForm: TeamWorkspaceSettingsForm
  onSettingsChange: (patch: Partial<TeamWorkspaceSettingsForm>) => void
  settingsError?: string | null
  saving?: boolean
  onSaveSettings: () => void
  deleting?: boolean
  onDeleteTeam: () => void
}

const TAB_KEYS: TeamWorkspaceTab[] = ['members', 'invitations', 'settings']

const TAB_LABELS: Record<TeamWorkspaceTab, string> = {
  members: 'teamsPage.tabMembers',
  invitations: 'teamsPage.tabInvitations',
  settings: 'teamsPage.tabSettings',
}

const ROLE_LABELS: Record<TeamWorkspaceRole, string> = {
  owner: 'teamsPage.roleOwner',
  admin: 'teamsPage.roleAdmin',
  member: 'teamsPage.roleMember',
}

const INVITATION_STATUS_LABELS: Record<TeamWorkspaceInvitationStatus, string> = {
  pending: 'teamsPage.statusPending',
  accepted: 'teamsPage.statusAccepted',
  expired: 'teamsPage.statusExpired',
}

/**
 * 协作团队详情共享屏 — props 注入式跨端组件(对齐 web apps/web/app/(main)/teams/[id]/)
 *
 * 平台无关:渲染团队信息卡 + 成员/邀请/设置三 tab(成员角色与移除、邀请发送与撤销、
 * 团队改名与删除)。平台特定(取数 / 导航 / 确认弹窗 / 日期格式化)由 wrapper 注入。
 * 注意:与 features/team-detail(分销成员详情)同名相近但不同域,本屏承载 /api/teams/:id。
 */
export function TeamWorkspaceScreen({
  t,
  onBack,
  loading,
  refreshing = false,
  error = null,
  team,
  onRefresh,
  activeTab,
  onSelectTab,
  membersLoading,
  members,
  onRoleChange,
  onRemoveMember,
  invitationsLoading,
  invitations,
  invitee,
  onInviteeChange,
  onSendInvite,
  inviting = false,
  inviteError = null,
  onCancelInvitation,
  settingsForm,
  onSettingsChange,
  settingsError = null,
  saving = false,
  onSaveSettings,
  deleting = false,
  onDeleteTeam,
  colorScheme = 'light',
}: TeamWorkspaceScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const tabItems = useMemo(() => TAB_KEYS.map((k) => ({ id: k, label: t(TAB_LABELS[k]) })), [t])

  const roleBadgePalette: Record<TeamWorkspaceRole, { bg: string; fg: string }> = {
    owner: { bg: tk.warning.light, fg: tk.warning.amberText },
    admin: { bg: tk.surface.muted, fg: tk.brandAccent.deep },
    member: { bg: tk.surface.muted, fg: tk.text.secondary },
  }

  const invitationBadgePalette: Record<TeamWorkspaceInvitationStatus, { bg: string; fg: string }> =
    {
      pending: { bg: tk.warning.light, fg: tk.warning.amberText },
      accepted: { bg: tk.success.light, fg: tk.success.deepText },
      expired: { bg: tk.surface.muted, fg: tk.text.secondary },
    }

  const header = (
    <PageShell.Header>
      <BackChevron onPress={onBack} label={t('teamsPage.backToList')} colorScheme={colorScheme} />
      <Text style={styles.title}>{team ? team.name : t('teamsPage.title')}</Text>
    </PageShell.Header>
  )

  if (loading && !team) {
    return (
      <PageShell style={styles.container} header={header}>
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('teamsPage.loading')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="teams-hero"
        />
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tk.brand.DEFAULT} />
          <Text style={styles.emptyText}>{t('teamsPage.loading')}</Text>
        </View>
      </PageShell>
    )
  }

  if (error && !team) {
    return (
      <PageShell style={styles.container} header={header}>
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('teamsPage.loading')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="teams-hero"
        />
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <Button variant="default" style={styles.retryBtn} onPress={onRefresh}>
            <Text style={styles.retryBtnText}>{t('common.retry')}</Text>
          </Button>
        </View>
      </PageShell>
    )
  }

  if (!team) return null

  return (
    <PageShell style={styles.container} header={header}>
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('teamsPage.loading')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="teams-hero"
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.infoCard}>
          <Text style={styles.infoName}>{team.name}</Text>
          <Text style={styles.infoDesc}>{team.description || `@${team.slug}`}</Text>
          <Text style={styles.infoMeta}>
            {t('teamsPage.owner')}: {team.ownerName}
          </Text>
          <Text style={styles.infoMeta}>
            {t('teamsPage.createdAt')}: {team.createdAt}
          </Text>
        </View>

        <CategoryMenu
          items={tabItems}
          selectedId={activeTab}
          onSelect={(id) => onSelectTab(id as TeamWorkspaceTab)}
          colorScheme={colorScheme}
        />

        {activeTab === 'members' ? (
          <View style={styles.tabBody}>
            {membersLoading ? (
              <Text style={styles.emptyText}>{t('teamsPage.loading')}</Text>
            ) : members.length === 0 ? (
              <EmptyState
                colorScheme={colorScheme}
                bare
                title={t('teamsPage.noMembers')}
                bareSize="body"
                bareTone="medium"
                barePadding="none"
              />
            ) : (
              members.map((m) => (
                <View key={m.id} style={styles.rowCard}>
                  <View style={styles.avatarBox}>
                    <Text style={styles.avatarInitial}>{avatarInitial(m.nickname)}</Text>
                  </View>
                  <View style={styles.rowMain}>
                    <View style={styles.nameRow}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {m.nickname}
                      </Text>
                      <View
                        style={[styles.badge, { backgroundColor: roleBadgePalette[m.role].bg }]}
                      >
                        <Text style={[styles.badgeText, { color: roleBadgePalette[m.role].fg }]}>
                          {t(ROLE_LABELS[m.role])}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.rowSub}>
                      {t('teamsPage.joinedAt')}: {m.joinedAt}
                    </Text>
                  </View>
                  {m.role !== 'owner' ? (
                    <View style={styles.rowActions}>
                      <Button
                        variant="secondary"
                        size="regular"
                        style={styles.textBtn}
                        onPress={() =>
                          onRoleChange(m.userId, m.role === 'admin' ? 'member' : 'admin')
                        }
                      >
                        <Text style={styles.textBtnText}>
                          {m.role === 'admin'
                            ? t('teamsPage.makeMember')
                            : t('teamsPage.makeAdmin')}
                        </Text>
                      </Button>
                      <Button
                        variant="secondary"
                        size="regular"
                        style={styles.textBtn}
                        accessibilityLabel={t('teamsPage.removeMember')}
                        onPress={() => onRemoveMember(m.userId)}
                      >
                        <Text style={[styles.textBtnText, { color: tk.danger.deepText }]}>
                          {t('teamsPage.removeMember')}
                        </Text>
                      </Button>
                    </View>
                  ) : null}
                </View>
              ))
            )}
          </View>
        ) : null}

        {activeTab === 'invitations' ? (
          <View style={styles.tabBody}>
            <View style={styles.inviteCard}>
              <Text style={styles.formTitle}>{t('teamsPage.inviteMemberDesc')}</Text>
              {inviteError ? <Text style={styles.errorText}>{inviteError}</Text> : null}
              <View style={styles.inviteRow}>
                <TextField
                  colorScheme={colorScheme}
                  value={invitee}
                  onChangeText={onInviteeChange}
                  placeholder={t('teamsPage.inviteePlaceholder')}
                  placeholderTextColor={tk.text.secondary}
                  autoCapitalize="none"
                  style={styles.input}
                />
                <Button
                  variant="default"
                  style={[inviting ? styles.btnDisabled : null]}
                  disabled={inviting}
                  onPress={onSendInvite}
                >
                  <Text style={styles.inviteBtnText}>{t('teamsPage.sendInvite')}</Text>
                </Button>
              </View>
            </View>
            {invitationsLoading ? (
              <Text style={styles.emptyText}>{t('teamsPage.loading')}</Text>
            ) : invitations.length === 0 ? (
              <EmptyState
                colorScheme={colorScheme}
                bare
                title={t('teamsPage.noInvitations')}
                bareSize="body"
                bareTone="medium"
                barePadding="none"
              />
            ) : (
              invitations.map((inv) => (
                <View key={inv.id} style={styles.rowCard}>
                  <View style={styles.rowMain}>
                    <View style={styles.nameRow}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {inv.invitee}
                      </Text>
                      <View
                        style={[
                          styles.badge,
                          { backgroundColor: invitationBadgePalette[inv.status].bg },
                        ]}
                      >
                        <Text
                          style={[
                            styles.badgeText,
                            { color: invitationBadgePalette[inv.status].fg },
                          ]}
                        >
                          {t(INVITATION_STATUS_LABELS[inv.status])}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.rowSub}>
                      {t('teamsPage.expiresAt')}: {inv.expiresAt}
                    </Text>
                  </View>
                  {inv.status === 'pending' ? (
                    <Button
                      variant="secondary"
                      size="regular"
                      style={styles.textBtn}
                      onPress={() => onCancelInvitation(inv.id)}
                    >
                      <Text style={[styles.textBtnText, { color: tk.danger.deepText }]}>
                        {t('teamsPage.cancelInvite')}
                      </Text>
                    </Button>
                  ) : null}
                </View>
              ))
            )}
          </View>
        ) : null}

        {activeTab === 'settings' ? (
          <View style={styles.tabBody}>
            <View style={styles.infoCard}>
              <Text style={styles.formTitle}>{t('teamsPage.editTeamDesc')}</Text>
              {settingsError ? <Text style={styles.errorText}>{settingsError}</Text> : null}
              <Text style={styles.fieldLabel}>{t('teamsPage.name')}</Text>
              <TextField
                colorScheme={colorScheme}
                value={settingsForm.name}
                onChangeText={(v) => onSettingsChange({ name: v })}
                placeholder={t('teamsPage.namePlaceholder')}
                placeholderTextColor={tk.text.secondary}
                maxLength={128}
                style={styles.input}
              />
              <Text style={styles.fieldLabel}>{t('teamsPage.description')}</Text>
              <TextField
                colorScheme={colorScheme}
                value={settingsForm.description}
                onChangeText={(v) => onSettingsChange({ description: v })}
                placeholder={t('teamsPage.descriptionPlaceholder')}
                placeholderTextColor={tk.text.secondary}
                maxLength={2000}
                multiline
                style={styles.inputMultiline}
              />
              <Button
                variant="default"
                style={[saving ? styles.btnDisabled : null]}
                disabled={saving}
                onPress={onSaveSettings}
              >
                <Text style={styles.submitBtnText}>{t('teamsPage.save')}</Text>
              </Button>
            </View>
            <View style={styles.dangerCard}>
              <Text style={styles.dangerTitle}>{t('teamsPage.dangerZone')}</Text>
              <Text style={styles.dangerDesc}>{t('teamsPage.deleteTeamDesc')}</Text>
              <Button
                variant="destructive-outline"
                size="regular"
                style={styles.deleteBtn}
                disabled={deleting}
                onPress={onDeleteTeam}
              >
                {t('teamsPage.deleteTeam')}
              </Button>
            </View>
          </View>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    scroll: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.md,
    },
    center: {
      alignItems: 'center',
      paddingVertical: rnSpacing['3xl'],
      justifyContent: 'center',
      gap: rnSpacing.sm,
    },
    infoCard: {
      ...cardSurface(tk),
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.sm,
    },
    infoName: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    infoDesc: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    infoMeta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    tabBody: { gap: rnSpacing.sm },
    rowCard: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['sm-loose'],
      padding: rnSpacing.md,
    },
    avatarBox: {
      width: 40,
      height: 40,
      borderRadius: rnRadius['2xl'],
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarInitial: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    rowMain: { flex: 1, gap: rnSpacing['2xs'] },
    nameRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] },
    rowTitle: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      flexShrink: 1,
    },
    rowSub: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    rowActions: { flexDirection: 'row', gap: rnSpacing.xs },
    badge: {
      ...badgeBox,
    },
    badgeText: {
      ...badgeTextStyle,
    },
    textBtn: {
      paddingHorizontal: rnSpacing.sm,
    },
    textBtnText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.primary,
    },
    inviteCard: {
      ...cardSurface(tk),
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    inviteRow: { flexDirection: 'row', gap: rnSpacing.sm, alignItems: 'center' },
    inviteBtnText: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
    formTitle: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    fieldLabel: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
    },
    input: {
      minHeight: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.inputBg,
      paddingHorizontal: rnSpacing.md,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    inputMultiline: {
      minHeight: 72,
      paddingTop: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing['sm-loose'],
      borderRadius: rnRadius.md,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.inputBg,
      paddingHorizontal: rnSpacing.md,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
      textAlignVertical: 'top',
    },
    submitBtnText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
    btnDisabled: { opacity: 0.6 },
    dangerCard: {
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.sm,
      borderRadius: rnRadiusFor.card,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.danger,
      backgroundColor: tk.surface.card,
    },
    dangerTitle: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.danger.deepText,
    },
    dangerDesc: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    deleteBtn: { alignSelf: 'flex-start' },
    errorText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.danger.deepText,
    },
    // emptyText 保留给"加载中"文案(loading 与空态是两种语义,只有空态进 EmptyState)
    emptyText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
    retryBtn: {
      marginTop: rnSpacing.md,
    },
    retryBtnText: { color: buttonForeground(tk, 'primary'), fontSize: rnType.body.size },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
