// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 智能体协作团队共享屏(2026-12-08 立)。
 *
 * 立因:这个域的界面此前只有 Web 一份(`apps/web/src/components/master/MasterTeamsPanel.tsx`,
 * 40KB、抽屉/弹层/多列布局),RN 侧零实现。按项目既定路线(`packages/app/src/pilot.ts`:
 * 共享屏是唯一渲染真相源,web 经 react-native-web 承载同一份),把它做成 props 注入式共享屏,
 * 两端(以及小程序)只写薄承载器 —— 取数、登录门、确认弹窗留在各自承载层,界面与口径只有一份。
 *
 * 平台无关:不 import 任何端内模块;取数 / 导航 / 二次确认全部由 props 回调注入。
 */
import { useMemo, useState } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { RefreshCw, Send, Users, X } from 'lucide-react-native'

import { FONT_WEIGHTS, rnControlHeight, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import type { TFunction } from '../../types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { GlassPage } from '../../components/GlassPage'
import { ErrorToast } from '../../components/ErrorToast'

export type AgentTeamsDirection = 'out' | 'in' | 'system'

export interface AgentTeamsTeamRow {
  id: string
  name: string
  status: 'active' | 'dissolved'
  memberCount: number
  createdAtText: string
}

export interface AgentTeamsMemberRow {
  memberId: string
  memberKind: 'agent' | 'human'
  /** 展示名(智能体用 displayName,人用用户名,均由承载器解析好) */
  label: string
  roleLabel: string
  isOwner?: boolean
}

export interface AgentTeamsCandidate {
  memberId: string
  label: string
}

export interface AgentTeamsEntryRow {
  id: string
  /** 发送者展示名 */
  fromLabel: string
  text: string
  timeText: string
  direction: AgentTeamsDirection
  failed: boolean
  unread: boolean
}

export interface AgentTeamsScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  /** 承载器自带页头时置真,屏不画返回键与标题 */
  hideHeader?: boolean
  /** 承载器自带底色时置真,屏不铺 surface.bg */
  hideBackground?: boolean

  teams: AgentTeamsTeamRow[]
  selectedTeamId: string | null
  onSelectTeam: (id: string) => void
  onBackToList: () => void
  loading: boolean
  error: string | null
  notice: string | null
  onRefresh: () => void

  /** 建队:草稿在屏内,提交只给名字 */
  creating: boolean
  onCreate: (name: string) => void

  members: AgentTeamsMemberRow[]
  memberCandidates: AgentTeamsCandidate[]
  adding: boolean
  onAddMember: (memberId: string) => void
  onRemoveMember: (member: AgentTeamsMemberRow) => void

  entries: AgentTeamsEntryRow[]
  inboxLoading: boolean
  unreadOwnCount: number
  readingAll: boolean
  onMarkAllRead: () => void
  onRefreshInbox: () => void

  dispatching: boolean
  onDispatch: (text: string, toMemberId: string) => void

  dissolving: boolean
  onDissolve: () => void
}

const STATUS_LABEL: Record<AgentTeamsTeamRow['status'], string> = {
  active: '进行中',
  dissolved: '已解散',
}

export function AgentTeamsScreen({
  t,
  colorScheme = 'light',
  hideHeader = false,
  hideBackground = false,
  teams,
  selectedTeamId,
  onSelectTeam,
  onBackToList,
  loading,
  error,
  notice,
  onRefresh,
  creating,
  onCreate,
  members,
  memberCandidates,
  adding,
  onAddMember,
  onRemoveMember,
  entries,
  inboxLoading,
  unreadOwnCount,
  readingAll,
  onMarkAllRead,
  onRefreshInbox,
  dispatching,
  onDispatch,
  dissolving,
  onDissolve,
}: AgentTeamsScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const [createName, setCreateName] = useState('')
  const [dispatchText, setDispatchText] = useState('')
  const [dispatchTo, setDispatchTo] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  // 两处裸 TextInput 的聚焦描边(G-978007 普查锁):只换边框颜色,几何不变。
  const [focusedInput, setFocusedInput] = useState<'create' | 'dispatch' | null>(null)

  const selected = teams.find((team) => team.id === selectedTeamId) ?? null
  const dispatchTargets = members.filter((member) => member.memberKind === 'agent')
  const effectiveDispatchTo = dispatchTo || dispatchTargets[0]?.memberId || ''

  const submitCreate = () => {
    const name = createName.trim()
    if (!name || creating) return
    onCreate(name)
    setCreateName('')
  }

  const submitDispatch = () => {
    const text = dispatchText.trim()
    if (!text || !effectiveDispatchTo || dispatching) return
    onDispatch(text, effectiveDispatchTo)
    setDispatchText('')
  }

  return (
    <GlassPage
      style={[styles.container, hideBackground && styles.bgTransparent]}
      hideHeader={hideHeader}
      title={selected ? selected.name : t('agentTeamBoard.title')}
      subtitle={selected ? null : t('agentTeamBoard.subtitle')}
      backLabel={t('common.back')}
      onBack={selected ? onBackToList : undefined}
      colorScheme={colorScheme}
    >
      <ErrorToast message={error} />
      {notice ? (
        <View style={styles.noticeBar}>
          <Text style={styles.noticeText}>{notice}</Text>
        </View>
      ) : null}

      {selected ? (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollBody}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>{t('agentTeamBoard.members')}</Text>
            <View style={styles.sectionActions}>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => setAddOpen((open) => !open)}
                style={styles.ghostBtn}
                activeOpacity={0.85}
              >
                <Text style={styles.ghostBtnText}>
                  {addOpen ? t('common.cancel') : t('agentTeamBoard.addMember')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={onRefresh}
                style={styles.ghostBtn}
                activeOpacity={0.85}
              >
                <RefreshCw size={12} color={tk.text.secondary} strokeWidth={2} />
                <Text style={styles.ghostBtnText}>{t('agentTeamBoard.refresh')}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {addOpen ? (
            <View style={styles.chipsRow}>
              {memberCandidates.length === 0 ? (
                <Text style={styles.metaText}>{t('agentTeamBoard.noCandidate')}</Text>
              ) : (
                memberCandidates.map((candidate) => (
                  <TouchableOpacity
                    key={candidate.memberId}
                    accessibilityRole="button"
                    disabled={adding}
                    onPress={() => {
                      onAddMember(candidate.memberId)
                      setAddOpen(false)
                    }}
                    style={[styles.chip, adding && styles.btnDisabled]}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.chipText}>+ {candidate.label}</Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          ) : null}

          {members.map((member) => (
            <View key={`${member.memberKind}-${member.memberId}`} style={styles.memberRow}>
              <UserDot tk={tk} agent={member.memberKind === 'agent'} />
              <View style={styles.memberMeta}>
                <Text style={styles.memberName} numberOfLines={1}>
                  {member.label}
                </Text>
                <Text style={styles.metaText}>
                  {[member.roleLabel, member.isOwner ? t('agentTeamBoard.owner') : '']
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              {member.isOwner ? null : (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={`${member.label} ${t('common.remove')}`}
                  onPress={() => onRemoveMember(member)}
                  style={styles.iconBtn}
                  activeOpacity={0.85}
                >
                  <X size={14} color={tk.text.secondary} strokeWidth={2} />
                </TouchableOpacity>
              )}
            </View>
          ))}

          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>{t('agentTeamBoard.inbox')}</Text>
            <View style={styles.sectionActions}>
              {unreadOwnCount > 0 ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={readingAll}
                  onPress={onMarkAllRead}
                  style={[styles.ghostBtn, readingAll && styles.btnDisabled]}
                  activeOpacity={0.85}
                >
                  <Text style={styles.ghostBtnText}>
                    {readingAll
                      ? t('agentTeamBoard.markingAll')
                      : `${t('agentTeamBoard.markAllRead')} (${unreadOwnCount})`}
                  </Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                accessibilityRole="button"
                onPress={onRefreshInbox}
                style={styles.ghostBtn}
                activeOpacity={0.85}
              >
                <RefreshCw size={12} color={tk.text.secondary} strokeWidth={2} />
                <Text style={styles.ghostBtnText}>{t('agentTeamBoard.refresh')}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {inboxLoading && entries.length === 0 ? (
            <View style={styles.center}>
              <ActivityIndicator color={tk.brand.DEFAULT} />
            </View>
          ) : entries.length === 0 ? (
            <View style={styles.emptyBox}>
              <Users size={28} color={tk.text.secondary} strokeWidth={2} />
              <Text style={styles.metaText}>{t('agentTeamBoard.inboxEmpty')}</Text>
            </View>
          ) : (
            entries.map((entry) => (
              <View
                key={entry.id}
                style={[
                  styles.entryRow,
                  entry.failed && styles.entryFailed,
                  entry.unread && styles.entryUnread,
                ]}
              >
                <View style={styles.entryHead}>
                  <Text style={styles.entryFrom} numberOfLines={1}>
                    {entry.fromLabel}
                  </Text>
                  {entry.failed ? (
                    <Text style={styles.failedTag}>{t('agentTeamBoard.dispatchFailed')}</Text>
                  ) : null}
                  <Text style={styles.metaText}>{entry.timeText}</Text>
                </View>
                <Text style={styles.entryText}>{entry.text}</Text>
              </View>
            ))
          )}

          <View style={styles.dispatchCard}>
            <Text style={styles.sectionTitle}>{t('agentTeamBoard.dispatchTitle')}</Text>
            {dispatchTargets.length === 0 ? (
              <Text style={styles.metaText}>{t('agentTeamBoard.noAgent')}</Text>
            ) : (
              <>
                <View style={styles.chipsRow}>
                  {dispatchTargets.map((member) => {
                    const active = member.memberId === effectiveDispatchTo
                    return (
                      <TouchableOpacity
                        key={member.memberId}
                        accessibilityRole="button"
                        onPress={() => setDispatchTo(member.memberId)}
                        style={[styles.chip, active && styles.chipActive]}
                        activeOpacity={0.85}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          {member.label}
                        </Text>
                      </TouchableOpacity>
                    )
                  })}
                </View>
                <TextInput
                  value={dispatchText}
                  onChangeText={setDispatchText}
                  onFocus={() => setFocusedInput('dispatch')}
                  onBlur={() => setFocusedInput(null)}
                  placeholder={t('agentTeamBoard.dispatchPlaceholder')}
                  placeholderTextColor={tk.text.secondary}
                  multiline
                  style={[styles.dispatchInput, focusedInput === 'dispatch' && styles.inputFocused]}
                  maxLength={4000}
                />
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={dispatching || !dispatchText.trim()}
                  onPress={submitDispatch}
                  style={[
                    styles.primaryBtn,
                    (dispatching || !dispatchText.trim()) && styles.btnDisabled,
                  ]}
                  activeOpacity={0.85}
                >
                  <Send size={14} color={tk.brand.ctaForeground} strokeWidth={2} />
                  <Text style={styles.primaryBtnText}>
                    {dispatching
                      ? t('agentTeamBoard.dispatching')
                      : t('agentTeamBoard.dispatchAction')}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            disabled={dissolving}
            onPress={onDissolve}
            style={[styles.dangerBtn, dissolving && styles.btnDisabled]}
            activeOpacity={0.85}
          >
            <Text style={styles.dangerBtnText}>
              {dissolving ? t('agentTeamBoard.dissolving') : t('agentTeamBoard.dissolve')}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      ) : (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollBody}>
          <View style={styles.createCard}>
            <TextInput
              value={createName}
              onChangeText={setCreateName}
              onFocus={() => setFocusedInput('create')}
              onBlur={() => setFocusedInput(null)}
              placeholder={t('agentTeamBoard.namePlaceholder')}
              placeholderTextColor={tk.text.secondary}
              style={[styles.createInput, focusedInput === 'create' && styles.inputFocused]}
              maxLength={128}
            />
            <TouchableOpacity
              accessibilityRole="button"
              disabled={creating || !createName.trim()}
              onPress={submitCreate}
              style={[styles.primaryBtn, (creating || !createName.trim()) && styles.btnDisabled]}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryBtnText}>
                {creating ? t('agentTeamBoard.creating') : t('agentTeamBoard.create')}
              </Text>
            </TouchableOpacity>
          </View>

          {loading && teams.length === 0 ? (
            <View style={styles.center}>
              <ActivityIndicator color={tk.brand.DEFAULT} />
            </View>
          ) : teams.length === 0 ? (
            <View style={styles.emptyBox}>
              <Users size={32} color={tk.text.secondary} strokeWidth={2} />
              <Text style={styles.metaText}>{t('agentTeamBoard.empty')}</Text>
            </View>
          ) : (
            teams.map((team) => (
              <TouchableOpacity
                key={team.id}
                accessibilityRole="button"
                onPress={() => onSelectTeam(team.id)}
                style={styles.teamCard}
                activeOpacity={0.85}
              >
                <View style={styles.teamHead}>
                  <Text style={styles.teamName} numberOfLines={1}>
                    {team.name}
                  </Text>
                  <Text
                    style={[
                      styles.statusTag,
                      team.status === 'active' ? styles.statusActive : styles.statusMuted,
                    ]}
                  >
                    {STATUS_LABEL[team.status]}
                  </Text>
                </View>
                <Text style={styles.metaText}>
                  {t('agentTeamBoard.memberCount', { count: team.memberCount })} ·{' '}
                  {team.createdAtText}
                </Text>
              </TouchableOpacity>
            ))
          )}

          <TouchableOpacity
            accessibilityRole="button"
            onPress={onRefresh}
            style={styles.ghostBtn}
            activeOpacity={0.85}
          >
            <RefreshCw size={12} color={tk.text.secondary} strokeWidth={2} />
            <Text style={styles.ghostBtnText}>{t('agentTeamBoard.refresh')}</Text>
          </TouchableOpacity>
        </ScrollView>
      )}
    </GlassPage>
  )
}

function UserDot({ tk, agent }: { tk: AppThemeTokens; agent: boolean }) {
  return (
    <View
      style={{
        width: 26,
        height: 26,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: agent ? tk.surface.muted : tk.surface.light,
      }}
    >
      <Text
        style={{
          fontSize: rnType.label.size,
          fontWeight: FONT_WEIGHTS.semibold,
          color: tk.text.medium,
        }}
      >
        {agent ? 'A' : '人'}
      </Text>
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    bgTransparent: { backgroundColor: 'transparent' },
    scroll: { flex: 1 },
    scrollBody: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing.xl,
      gap: rnSpacing.sm,
    },
    errorBar: {
      marginHorizontal: rnSpacing['sm-loose'],
      marginBottom: rnSpacing.sm,
      padding: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.light,
    },
    errorText: { fontSize: rnType.bodySm.size, color: tk.danger.deepText },
    noticeBar: {
      marginHorizontal: rnSpacing['sm-loose'],
      marginBottom: rnSpacing.sm,
      padding: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.light,
    },
    noticeText: { fontSize: rnType.bodySm.size, color: tk.text.medium },
    sectionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: rnSpacing.sm,
    },
    sectionActions: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    sectionTitle: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    ghostBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing.xs,
      paddingHorizontal: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.stroke.subtle,
    },
    ghostBtnText: { fontSize: rnType.label.size, color: tk.text.medium },
    chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.xs },
    chip: {
      paddingVertical: rnSpacing.xs,
      paddingHorizontal: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.light,
    },
    chipActive: { borderColor: tk.brandAccent.deep, backgroundColor: tk.surface.light },
    chipText: { fontSize: rnType.label.size, color: tk.text.medium },
    chipTextActive: { color: tk.brandAccent.deep, fontWeight: FONT_WEIGHTS.semibold },
    memberRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
    },
    memberMeta: { flex: 1, gap: rnSpacing['2xs'] },
    memberName: { fontSize: rnType.bodySm.size, color: tk.text.primary },
    metaText: { fontSize: rnType.label.size, color: tk.text.secondary },
    iconBtn: { padding: rnSpacing.xs },
    entryRow: {
      paddingVertical: rnSpacing.sm,
      paddingHorizontal: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.light,
      gap: rnSpacing.xs,
    },
    entryFailed: { backgroundColor: tk.danger.light },
    entryUnread: { borderLeftWidth: 2, borderLeftColor: tk.brandAccent.deep },
    entryHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    entryFrom: {
      flex: 1,
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
    },
    failedTag: { fontSize: rnType.label.size, color: tk.danger.deepText },
    entryText: { fontSize: rnType.bodySm.size, color: tk.text.primary },
    emptyBox: { alignItems: 'center', paddingVertical: rnSpacing.xl, gap: rnSpacing.sm },
    center: { alignItems: 'center', paddingVertical: rnSpacing.xl },
    createCard: {
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.sm,
      borderRadius: rnRadius.lg,
      backgroundColor: tk.surface.light,
    },
    createInput: {
      minHeight: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.stroke.field,
      paddingHorizontal: rnSpacing.sm,
      fontSize: rnType.body.size,
      color: tk.text.primary,
    },
    inputFocused: { borderColor: tk.brand.cta },
    primaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing['xs-loose'],
      minHeight: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      paddingHorizontal: rnSpacing.lg,
    },
    primaryBtnText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    btnDisabled: { opacity: 0.5 },
    teamCard: {
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.xs,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: tk.stroke.subtle,
      backgroundColor: tk.surface.light,
    },
    teamHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    teamName: {
      flex: 1,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    statusTag: { fontSize: rnType.label.size },
    statusActive: { color: tk.brandAccent.deep },
    statusMuted: { color: tk.text.secondary },
    dispatchCard: {
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.sm,
      borderRadius: rnRadius.lg,
      backgroundColor: tk.surface.light,
      marginTop: rnSpacing.sm,
    },
    dispatchInput: {
      minHeight: rnControlHeight.touch * 1.4,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.stroke.field,
      padding: rnSpacing.sm,
      fontSize: rnType.bodySm.size,
      color: tk.text.primary,
      textAlignVertical: 'top',
    },
    dangerBtn: {
      alignItems: 'center',
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      marginTop: rnSpacing.sm,
    },
    dangerBtnText: { fontSize: rnType.bodySm.size, color: tk.danger.deepText },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
