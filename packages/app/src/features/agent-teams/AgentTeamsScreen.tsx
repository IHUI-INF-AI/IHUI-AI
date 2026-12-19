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
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import type { TFunction } from '../../types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { EmptyState } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { CategoryMenu } from '../../components/category/CategoryMenu'

import { Button, buttonForeground, cardSurface, Input, Loading, Tappable } from '@ihui/ui-native'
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

  dissolving: boolean
  onDissolve: () => void
  /** 列表页「让总管统一协调」：把团队总览交给总管并预填提示词；不传不显示该按钮 */
  onCoordinateMaster?: () => void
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
  // 两处裸 TextInput 的聚焦描边(G-978007 普查锁):只换边框颜色,几何不变。
  const [focusedInput, setFocusedInput] = useState<'create' | 'dispatch' | null>(null)

  const selected = teams.find((team) => team.id === selectedTeamId) ?? null
  const activeTeams = teams.filter((team) => team.status === 'active')
  const overviewMembers = activeTeams.reduce((sum, team) => sum + team.memberCount, 0)
  const overviewDissolved = teams.length - activeTeams.length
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
    if (!text || !effectiveDispatchTo || dispatching || discussing) return
    onDispatch(text, effectiveDispatchTo)
    setDispatchText('')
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
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={selected ? selected.name : t('agentTeamBoard.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="agent-teams-hero"
      />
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
                <Text style={styles.ghostBtnText}>
                  {addOpen ? t('common.cancel') : t('agentTeamBoard.addMember')}
                </Text>
              </Button>
              <Button variant="outline" size="sm" onPress={onRefresh} style={styles.ghostBtn}>
                <RefreshCw size={ICON_SIZES.md} color={tk.text.secondary} strokeWidth={2} />
                <Text style={styles.ghostBtnText}>{t('agentTeamBoard.refresh')}</Text>
              </Button>
            </View>
          </View>

          {addOpen ? (
            <View style={styles.chipsRow}>
              {memberCandidates.length === 0 ? (
                <Text style={styles.metaText}>{t('agentTeamBoard.noCandidate')}</Text>
              ) : (
                memberCandidates.map((candidate) => (
                  <Tappable
                    key={candidate.memberId}
                    accessibilityRole="button"
                    disabled={adding}
                    onPress={() => {
                      onAddMember(candidate.memberId)
                      setAddOpen(false)
                    }}
                    style={[styles.chip, adding && styles.btnDisabled]}
                  >
                    <Text style={styles.chipText}>+ {candidate.label}</Text>
                  </Tappable>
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
                <Button
                  variant="icon-muted"
                  size="icon-3xs"

                  accessibilityLabel={`${member.label} ${t('common.remove')}`}
                  onPress={() => onRemoveMember(member)}
                >
                  <X size={ICON_SIZES.sm} color={tk.text.secondary} strokeWidth={2} />
                </Button>
              )}
            </View>
          ))}

          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>{t('agentTeamBoard.inbox')}</Text>
            <View style={styles.sectionActions}>
              {unreadOwnCount > 0 ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={readingAll}
                  onPress={onMarkAllRead}
                  style={[styles.ghostBtn, readingAll && styles.btnDisabled]}
                >
                  <Text style={styles.ghostBtnText}>
                    {readingAll
                      ? t('agentTeamBoard.markingAll')
                      : `${t('agentTeamBoard.markAllRead')} (${unreadOwnCount})`}
                  </Text>
                </Button>
              ) : null}
              <Button variant="outline" size="sm" onPress={onRefreshInbox} style={styles.ghostBtn}>
                <RefreshCw size={ICON_SIZES.md} color={tk.text.secondary} strokeWidth={2} />
                <Text style={styles.ghostBtnText}>{t('agentTeamBoard.refresh')}</Text>
              </Button>
            </View>
          </View>

          {inboxLoading && entries.length === 0 ? (
            <View style={styles.center}>
              <Loading size={ICON_SIZES.xl} color={tk.brand.DEFAULT} />
            </View>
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
                  plain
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
                <View style={styles.actionRow}>
                  <Button
                    variant="default"
                    disabled={dispatching || discussing || !dispatchText.trim()}
                    onPress={submitDispatch}
                    style={[
                      styles.primaryBtn,
                      styles.actionBtn,
                      (dispatching || discussing || !dispatchText.trim()) && styles.btnDisabled,
                    ]}
                  >
                    <Send size={ICON_SIZES.md} color={tk.brand.ctaForeground} strokeWidth={2} />
                    <Text style={styles.primaryBtnText}>
                      {dispatching
                        ? t('agentTeamBoard.dispatching')
                        : t('agentTeamBoard.dispatchAction')}
                    </Text>
                  </Button>
                  {dispatchTargets.length >= 2 ? (
                    <Button
                      variant="outline"
                      disabled={dispatching || discussing || !dispatchText.trim()}
                      onPress={submitDiscuss}
                      style={[
                        styles.actionBtn,
                        (dispatching || discussing || !dispatchText.trim()) && styles.btnDisabled,
                      ]}
                    >
                      <Users size={ICON_SIZES.md} color={tk.text.medium} strokeWidth={2} />
                      <Text style={styles.ghostBtnText}>
                        {discussing
                          ? t('agentTeamBoard.discussing')
                          : t('agentTeamBoard.discussAction')}
                      </Text>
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
            variant="outline"
            disabled={dissolving}
            onPress={onDissolve}
            style={[styles.dangerBtn, dissolving && styles.btnDisabled]}
          >
            <Text style={styles.dangerBtnText}>
              {dissolving ? t('agentTeamBoard.dissolving') : t('agentTeamBoard.dissolve')}
            </Text>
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
              plain
              value={createName}
              onChangeText={setCreateName}
              onFocus={() => setFocusedInput('create')}
              onBlur={() => setFocusedInput(null)}
              placeholder={t('agentTeamBoard.namePlaceholder')}
              placeholderTextColor={tk.text.secondary}
              style={[styles.createInput, focusedInput === 'create' && styles.inputFocused]}
              maxLength={128}
            />
            <Button
              variant="default"
              disabled={creating || !createName.trim()}
              onPress={submitCreate}
              style={[styles.primaryBtn, (creating || !createName.trim()) && styles.btnDisabled]}
            >
              <Text style={styles.primaryBtnText}>
                {creating ? t('agentTeamBoard.creating') : t('agentTeamBoard.create')}
              </Text>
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
                  style={[styles.primaryBtn, styles.coordinateBtn]}
                  testID="agent-teams-coordinate"
                >
                  <Sparkles size={ICON_SIZES.md} color={tk.brand.ctaForeground} strokeWidth={2} />
                  <Text style={styles.primaryBtnText}>{t('agentTeamBoard.coordinateMaster')}</Text>
                </Button>
              ) : null}
            </View>
          ) : null}

          {loading && teams.length === 0 ? (
            <View style={styles.center}>
              <Loading size={ICON_SIZES.xl} color={tk.brand.DEFAULT} />
            </View>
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
                    {STATUS_LABEL[team.status]}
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
            <Text style={styles.ghostBtnText}>{t('agentTeamBoard.refresh')}</Text>
          </Button>
        </ScrollView>
      )}
    </PageShell>
  )
}

function UserDot({ tk, agent }: { tk: AppThemeTokens; agent: boolean }) {
  return (
    <View
      style={{
        width: 26,
        height: 26,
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
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.sm,
    },
    noticeBar: {
      marginBottom: rnSpacing.sm,
      padding: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.card,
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
      gap: rnSpacing.xs,
      paddingHorizontal: rnSpacing.md,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.card,
    },
    ghostBtnText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.xs },
    chip: {
      paddingVertical: rnSpacing.xs,
      paddingHorizontal: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
      backgroundColor: tk.surface.card,
    },
    chipText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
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
      paddingVertical: rnSpacing.sm,
      paddingHorizontal: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.card,
      gap: rnSpacing.xs,
    },
    entryFailed: { backgroundColor: tk.danger.light },
    entryUnread: { borderLeftWidth: STROKE_WIDTH.emphasis, borderLeftColor: tk.line.selected },
    entryHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    entryFrom: {
      flex: 1,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
    },
    failedTag: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.danger.deepText,
    },
    entryText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
    },
    center: { alignItems: 'center', paddingVertical: rnSpacing.xl },
    createCard: {
      // 2026-12-14 收编:卡面取 cardSurface(卡底 + 卡片圆角,静息无描边)
      ...cardSurface(tk),
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.sm,
    },
    createInput: {
      minHeight: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
      paddingHorizontal: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    inputFocused: { borderColor: tk.line.selected },
    actionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    actionBtn: { flex: 1 },
    primaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing['xs-loose'],
      paddingHorizontal: rnSpacing.md,
      // 共享屏在 Web 上经 react-native-web 承载时，Tailwind 类名不落到 DOM，
      // 主按钮底色必须显式给 token，否则白字落在白卡上会“消失”（2026-12-19 实测）。
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
    },
    primaryBtnText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
    btnDisabled: { opacity: 0.5 },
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
      gap: rnSpacing['xs-loose'],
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
      marginTop: rnSpacing.sm,
    },
    dispatchInput: {
      minHeight: rnControlHeight.touch * 1.4,
      borderRadius: rnRadius.md,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
      padding: rnSpacing.sm,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
      textAlignVertical: 'top',
    },
    dangerBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.card,
    },
    dangerBtnText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.danger.deepText,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
