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
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { RefreshCw, Send, Sparkles, Users, X } from 'lucide-react-native'

import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnControlHeight,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import type { TFunction } from '../../types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { PageShell } from '../../components/PageShell'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { CategoryMenu } from '../../components/category/CategoryMenu'

import { Button, cardSurface, Input, OptionChip, Tappable } from '@ihui/ui-native'
import { formatUnreadBadgeText } from '@ihui/shared/ui/unread-badge-spec'
type AgentTeamsDirection = 'out' | 'in' | 'system'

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
  /** 团队列表页的返回（RN 宿主用；选中团队后仍返回列表，不直接退屏） */
  onBack?: () => void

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
  /** 全队两轮研讨：把输入框里的任务交给队内所有智能体接力完成 */
  discussing: boolean
  onDiscuss: (text: string) => void
  /** 产物转交（真实文件路径 + 可选 SHA-256） */
  handingOff: boolean
  onHandoff: (
    artifactPath: string,
    toMemberId: string,
    sha256?: string,
  ) => Promise<boolean> | boolean | void

  dissolving: boolean
  onDissolve: () => void
  /** 列表页「让总管统一协调」：把团队总览交给总管并预填提示词；不传不显示该按钮 */
  onCoordinateMaster?: () => void
}

const STATUS_KEYS: Record<AgentTeamsTeamRow['status'], string> = {
  active: 'agentTeams.statusActive',
  dissolved: 'agentTeams.statusDissolved',
}

export function AgentTeamsScreen({
  t,
  colorScheme = 'light',
  hideHeader = false,
  hideBackground = false,
  onBack,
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
  discussing,
  onDiscuss,
  handingOff,
  onHandoff,
  dissolving,
  onDissolve,
  onCoordinateMaster,
}: AgentTeamsScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const [createName, setCreateName] = useState('')
  const [dispatchText, setDispatchText] = useState('')
  const [dispatchTo, setDispatchTo] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [handoffPath, setHandoffPath] = useState('')
  const [handoffSha, setHandoffSha] = useState('')
  const [handoffTo, setHandoffTo] = useState('')
  const [handoffError, setHandoffError] = useState('')
  // 两处裸 TextInput 的聚焦描边(G-978007 普查锁):只换边框颜色,几何不变。

  const selected = teams.find((team) => team.id === selectedTeamId) ?? null
  const activeTeams = teams.filter((team) => team.status === 'active')
  const overviewMembers = activeTeams.reduce((sum, team) => sum + team.memberCount, 0)
  const overviewDissolved = teams.length - activeTeams.length
  const dispatchTargets = members.filter((member) => member.memberKind === 'agent')
  const effectiveDispatchTo = dispatchTo || dispatchTargets[0]?.memberId || ''
  const effectiveHandoffTo = handoffTo || dispatchTargets[0]?.memberId || ''

  const submitCreate = () => {
    const name = createName.trim()
    if (!name || creating) return
    onCreate(name)
    setCreateName('')
  }

  const submitDispatch = () => {
    const text = dispatchText.trim()
    if (!text || !effectiveDispatchTo || dispatching || discussing) return
    onDispatch(text, effectiveDispatchTo)
    setDispatchText('')
  }

  const submitHandoff = async () => {
    const path = handoffPath.trim()
    const sha = handoffSha.trim()
    if (!path || !effectiveHandoffTo || handingOff) return
    if (sha && !/^[a-fA-F0-9]{64}$/.test(sha)) {
      setHandoffError(t('agentTeamBoard.handoffShaInvalid'))
      return
    }
    setHandoffError('')
    const result = onHandoff(path, effectiveHandoffTo, sha || undefined)
    if (result && typeof (result as Promise<boolean>).then === 'function') {
      const ok = await (result as Promise<boolean>)
      if (!ok) return
    } else if (result === false) {
      return
    }
    setHandoffPath('')
    setHandoffSha('')
  }

  const submitDiscuss = () => {
    const text = dispatchText.trim()
    if (!text || dispatching || discussing || dispatchTargets.length < 2) return
    onDiscuss(text)
    setDispatchText('')
  }

  return (
    <PageShell
      style={[styles.container, hideBackground && styles.bgTransparent]}
      hideHeader={hideHeader}
      title={selected ? selected.name : t('agentTeamBoard.title')}
      subtitle={selected ? null : t('agentTeamBoard.subtitle')}
      backLabel={t('common.back')}
      onBack={selected ? onBackToList : onBack}
      colorScheme={colorScheme}
    >
      <ErrorToast message={error} />
      {notice ? (
        <View style={styles.noticeBar}>
          <Text style={styles.noticeText}>{notice}</Text>
        </View>
      ) : null}

      {selected ? (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollBody}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>{t('agentTeamBoard.members')}</Text>
            <View style={styles.sectionActions}>
              <Button
                variant="outline"
                size="sm"
                onPress={() => setAddOpen((open) => !open)}
                style={styles.ghostBtn}
              >
                {addOpen ? t('common.cancel') : t('agentTeamBoard.addMember')}
              </Button>
              <Button variant="outline" size="sm" onPress={onRefresh} style={styles.ghostBtn}>
                <RefreshCw size={ICON_SIZES.md} color={tk.text.secondary} strokeWidth={2} />
                {t('agentTeamBoard.refresh')}
              </Button>
            </View>
          </View>

          {addOpen ? (
            <View style={styles.chipsRow}>
              {memberCandidates.length === 0 ? (
                <Text style={styles.metaText}>{t('agentTeamBoard.noCandidate')}</Text>
              ) : (
                memberCandidates.map((candidate) => (
                  <OptionChip
                    key={candidate.memberId}
                    role="button"
                    disabled={adding}
                    onPress={() => {
                      onAddMember(candidate.memberId)
                      setAddOpen(false)
                    }}
                    label={`+ ${candidate.label}`}
                    textStyle={styles.chipText}
                  />
                ))
              )}
            </View>
          ) : null}

          {members.map((member) => (
            <View key={`${member.memberKind}-${member.memberId}`} style={styles.memberRow}>
              <UserDot tk={tk} t={t} agent={member.memberKind === 'agent'} />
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
                <Button
                  variant="icon-muted"
                  size="icon-xs"

                  accessibilityLabel={`${member.label} ${t('common.remove')}`}
                  onPress={() => onRemoveMember(member)}
                >
                  <X size={ICON_SIZES.md} color={tk.text.secondary} strokeWidth={2} />
                </Button>
              )}
            </View>
          ))}

          <View style={styles.dispatchCard} testID="agent-teams-handoff-card">
            <Text style={styles.sectionTitle}>{t('agentTeamBoard.handoffTitle')}</Text>
            <Text style={styles.metaText}>{t('agentTeamBoard.handoffDesc')}</Text>
            {dispatchTargets.length === 0 ? (
              <Text style={styles.metaText}>{t('agentTeamBoard.handoffNoAgents')}</Text>
            ) : (
              <>
                <CategoryMenu
                  items={dispatchTargets.map((member) => ({
                    id: member.memberId,
                    label: member.label,
                  }))}
                  selectedId={effectiveHandoffTo}
                  onSelect={setHandoffTo}
                  colorScheme={colorScheme}
                  testID="agent-teams-handoff-recipient"
                />
                <Input
                  value={handoffPath}
                  onChangeText={setHandoffPath}
                  editable={!handingOff}
                  placeholder={t('agentTeamBoard.handoffPathPlaceholder')}
                  accessibilityLabel={t('agentTeamBoard.handoffPathPlaceholder')}
                  testID="agent-teams-handoff-path"
                />
                <Input
                  value={handoffSha}
                  onChangeText={setHandoffSha}
                  editable={!handingOff}
                  placeholder={t('agentTeamBoard.handoffShaPlaceholder')}
                  accessibilityLabel={t('agentTeamBoard.handoffShaPlaceholder')}
                  autoCapitalize="none"
                  testID="agent-teams-handoff-sha"
                />
                {handoffError ? <Text style={styles.dangerTag}>{handoffError}</Text> : null}
                <Button
                  variant="default"
                  disabled={handingOff || !handoffPath.trim()}
                  onPress={() => void submitHandoff()}
                  testID="agent-teams-handoff-submit"
                >
                  {handingOff
                    ? t('agentTeamBoard.handoffSubmitting')
                    : t('agentTeamBoard.handoffSubmit')}
                </Button>
              </>
            )}
          </View>

          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>{t('agentTeamBoard.inbox')}</Text>
            <View style={styles.sectionActions}>
              {unreadOwnCount > 0 ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={readingAll}
                  onPress={onMarkAllRead}
                  style={styles.ghostBtn}
                >
                  {readingAll
                    ? t('agentTeamBoard.markingAll')
                    : `${t('agentTeamBoard.markAllRead')} (${formatUnreadBadgeText(unreadOwnCount)})`}
                </Button>
              ) : null}
              <Button variant="outline" size="sm" onPress={onRefreshInbox} style={styles.ghostBtn}>
                <RefreshCw size={ICON_SIZES.md} color={tk.text.secondary} strokeWidth={2} />
                {t('agentTeamBoard.refresh')}
              </Button>
            </View>
          </View>

          {inboxLoading && entries.length === 0 ? (
            <ScreenSkeleton variant="list" count={3} colorScheme={colorScheme} />
          ) : entries.length === 0 ? (
            <EmptyState
              colorScheme={colorScheme}
              icon={Users}
              title={t('agentTeamBoard.inboxEmpty')}
            />
          ) : (
            entries.map((entry) => (
              <View
                key={entry.id}
                style={[
                  styles.entryRow,
                  entry.failed && styles.entryDanger,
                  entry.unread && styles.entryUnread,
                ]}
              >
                <View style={styles.entryHead}>
                  <Text style={styles.entryFrom} numberOfLines={1}>
                    {entry.fromLabel}
                  </Text>
                  {entry.failed ? (
                    <Text style={styles.dangerTag}>{t('agentTeamBoard.dispatchFailed')}</Text>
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
                {/* 派发对象单选统一走共享 CategoryMenu(换行平铺) */}
                <CategoryMenu
                  items={dispatchTargets.map((member) => ({
                    id: member.memberId,
                    label: member.label,
                  }))}
                  selectedId={effectiveDispatchTo}
                  onSelect={setDispatchTo}
                  colorScheme={colorScheme}

                  testID="agent-teams-dispatch-bar"
                />
                <Input
                  value={dispatchText}
                  onChangeText={setDispatchText}

                  placeholder={t('agentTeamBoard.dispatchPlaceholder')}

                  multiline

                  maxLength={4000}
                  style={styles.dispatchInput}
                />
                <View style={styles.actionRow}>
                  <Button
                    variant="default"
                    disabled={dispatching || discussing || !dispatchText.trim()}
                    onPress={submitDispatch}
                    style={styles.actionBtn}
                  >
                    <Send size={ICON_SIZES.md} color={tk.brand.ctaForeground} strokeWidth={2} />
                    {dispatching
                      ? t('agentTeamBoard.dispatching')
                      : t('agentTeamBoard.dispatchAction')}
                  </Button>
                  {dispatchTargets.length >= 2 ? (
                    <Button
                      variant="outline"
                      disabled={dispatching || discussing || !dispatchText.trim()}
                      onPress={submitDiscuss}
                      style={styles.actionBtn}
                    >
                      <Users size={ICON_SIZES.md} color={tk.text.medium} strokeWidth={2} />
                      {discussing
                        ? t('agentTeamBoard.discussing')
                        : t('agentTeamBoard.discussAction')}
                    </Button>
                  ) : null}
                </View>
                {dispatchTargets.length >= 2 ? (
                  <Text style={styles.metaText}>{t('agentTeamBoard.discussHint')}</Text>
                ) : null}
              </>
            )}
          </View>

          <Button
            variant="destructive-outline"
            disabled={dissolving}
            onPress={onDissolve}
            style={styles.dangerBtn}
          >
            {dissolving ? t('agentTeamBoard.dissolving') : t('agentTeamBoard.dissolve')}
          </Button>
        </ScrollView>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollBody}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.createCard}>
            <Input
              value={createName}
              onChangeText={setCreateName}

              placeholder={t('agentTeamBoard.namePlaceholder')}

              maxLength={128}
            />
            <Button
              variant="default"
              disabled={creating || !createName.trim()}
              onPress={submitCreate}
            >
              {creating ? t('agentTeamBoard.creating') : t('agentTeamBoard.create')}
            </Button>
          </View>

          {!loading && teams.length > 0 ? (
            <View style={styles.overviewCard} testID="agent-teams-overview">
              <View style={styles.overviewStats}>
                <View style={styles.overviewStat}>
                  <Text style={styles.overviewNumber}>{activeTeams.length}</Text>
                  <Text style={styles.metaText}>{t('agentTeamBoard.overviewActive')}</Text>
                </View>
                <View style={styles.overviewStat}>
                  <Text style={styles.overviewNumber}>{overviewMembers}</Text>
                  <Text style={styles.metaText}>{t('agentTeamBoard.overviewMembers')}</Text>
                </View>
                <View style={styles.overviewStat}>
                  <Text style={styles.overviewNumber}>{overviewDissolved}</Text>
                  <Text style={styles.metaText}>{t('agentTeamBoard.overviewDissolved')}</Text>
                </View>
              </View>
              {onCoordinateMaster ? (
                <Button
                  variant="default"
                  size="sm"
                  onPress={onCoordinateMaster}
                  style={styles.coordinateBtn}
                  testID="agent-teams-coordinate"
                >
                  <Sparkles size={ICON_SIZES.md} color={tk.brand.ctaForeground} strokeWidth={2} />
                  {t('agentTeamBoard.coordinateMaster')}
                </Button>
              ) : null}
            </View>
          ) : null}

          {loading && teams.length === 0 ? (
            <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
          ) : teams.length === 0 ? (
            <EmptyState colorScheme={colorScheme} icon={Users} title={t('agentTeamBoard.empty')} />
          ) : (
            teams.map((team) => (
              <Tappable
                key={team.id}
                accessibilityRole="button"
                onPress={() => onSelectTeam(team.id)}
                style={styles.teamCard}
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
                    {t(STATUS_KEYS[team.status])}
                  </Text>
                </View>
                <Text style={styles.metaText}>
                  {t('agentTeamBoard.memberCount', { count: team.memberCount })} ·{' '}
                  {team.createdAtText}
                </Text>
              </Tappable>
            ))
          )}

          <Button variant="outline" size="sm" onPress={onRefresh} style={styles.ghostBtn}>
            <RefreshCw size={ICON_SIZES.md} color={tk.text.secondary} strokeWidth={2} />
            {t('agentTeamBoard.refresh')}
          </Button>
        </ScrollView>
      )}
    </PageShell>
  )
}

function UserDot({ tk, t, agent }: { tk: AppThemeTokens; t: TFunction; agent: boolean }) {
  return (
    <View
      style={{
        width: rnSpacing['2xs'] * 13,
        height: rnSpacing['2xs'] * 13,
        borderRadius: rnRadiusFor.full,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: tk.surface.muted,
      }}
    >
      <Text
        style={{
          fontSize: rnType.label.size,
          lineHeight: rnType.label.lineHeight,
          fontWeight: FONT_WEIGHTS.semibold,
          color: tk.text.medium,
        }}
      >
        {agent ? 'A' : t('agentTeams.memberBadge')}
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
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacingFor.cardGap,
    },
    noticeBar: {
      ...cardSurface(tk),
      marginBottom: rnSpacingFor.cardGap,
      padding: rnSpacing.sm,
    },
    noticeText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.medium,
    },
    sectionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: rnSpacing.sm,
    },
    sectionActions: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    sectionTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    ghostBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.xs },
    chipText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
    },
    memberRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
    },
    memberMeta: { flex: 1, gap: rnSpacing['2xs'] },
    memberName: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
    },
    metaText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    entryRow: {
      ...cardSurface(tk),
      paddingVertical: rnSpacing.sm,
      paddingHorizontal: rnSpacing.sm,
      gap: rnSpacing.xs,
    },
    entryDanger: { backgroundColor: tk.danger.light },
    entryUnread: { borderLeftWidth: STROKE_WIDTH.emphasis, borderLeftColor: tk.line.selected },
    entryHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    entryFrom: {
      flex: 1,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
    },
    dangerTag: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.danger.deepText,
    },
    entryText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
    },
    createCard: {
      // 2026-12-14 收编:卡面取 cardSurface(卡底 + 卡片圆角,静息无描边)
      ...cardSurface(tk),
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.sm,
    },
    actionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    actionBtn: { flex: 1 },
    overviewCard: {
      ...cardSurface(tk),
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.sm,
    },
    overviewStats: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
    },
    overviewStat: { flex: 1, gap: rnSpacing['2xs'] },
    overviewNumber: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    coordinateBtn: {
      alignSelf: 'flex-start',
    },
    teamCard: {
      // 2026-12-14 收编:原 line.divider 描边保留观感,走 raised 的 subtle 档
      ...cardSurface(tk),
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.xs,
    },
    teamHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    teamName: {
      flex: 1,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    statusTag: { fontSize: rnType.label.size },
    statusActive: { color: tk.brandAccent.deep },
    statusMuted: { color: tk.text.secondary },
    dispatchCard: {
      // 2026-12-14 收编:卡面取 cardSurface,只留内边距/间距/上外边距
      ...cardSurface(tk),
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.sm,
    },
    dispatchInput: { minHeight: rnControlHeight.touch * 1.4, textAlignVertical: 'top' },
    dangerBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: rnSpacing.sm,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
