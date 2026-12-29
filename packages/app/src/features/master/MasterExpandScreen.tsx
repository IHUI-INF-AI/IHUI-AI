// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * AI 总管 · 扩编（共享屏，2026-12-17 立）。
 *
 * 一人公司路线：把「我一个人怎么有无数个 agent 员工」落到屏上 ——
 * ① 5 套现成班组（内容/电商/调研/软件/老板办公室）缺哪岗补哪岗；
 * ② 一句话说目标，自动拆出 3–6 个岗位并一键全部录用。
 * 模板、在位判据、拆岗位清洗、建岗请求体全部走 `@ihui/shared/master`，本屏只管画与点击。
 */
import { useMemo, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { RefreshCw } from 'lucide-react-native'

import { Button, Refreshable } from '@ihui/ui-native'
import {
  ALWAYS_ON_INTERVAL_MINUTES,
  TEAM_MAX_AGENTS,
  buildAlwaysOnSchedule,
  buildExpandPrompt,
  buildKitRoleDefinition,
  buildTeamRoleDefinition,
  firstOrderPrompt,
  isExpandRoleOnDuty,
  kitExistingNames,
  kitMissingRoles,
  localizeExpandKits,
  teamProposalsOf,
  type AlwaysOnMember,
  type AlwaysOnSchedulePayload,
  type ExpandHireResult,
  type ExpandKit,
  type MasterLedger,
  type RoleDefinitionBody,
  type TeamProposal,
} from '@ihui/shared/master'
import { PageShell } from '../../components/PageShell'
import { HeaderIconButton } from '../../components/HeaderIconButton'
import { ErrorState } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { TextField } from '../../components/TextField'
import { getTokens } from '../../theme/tokens'
import { createMasterOpsStyles } from './master-ops-styles'
import { useMasterT } from './master-i18n'

interface MasterExpandScreenProps {
  colorScheme: 'light' | 'dark'
  ledger: MasterLedger
  loading?: boolean
  onRefresh?: () => void
  onBack?: () => void
  /** 建一个岗位（POST /api/agent-registry/definitions）；失败把原因带回来。 */
  onHireRole: (body: RoleDefinitionBody) => Promise<{ ok: boolean; error?: string }>
  /** 一句话自动拆岗位（POST /api/subagents/auto-plan purpose=team）。 */
  onProposeTeam: (goal: string) => Promise<unknown>
  /** 给刚建好的一批岗位开启 7×24 常驻运转（POST /api/master/schedule）；失败把原因带回来。 */
  onStartAlwaysOn?: (payload: AlwaysOnSchedulePayload) => Promise<{ ok: boolean; error?: string }>
  onAskMaster?: (text: string) => void
  testID?: string
}

export function MasterExpandScreen({
  colorScheme,
  ledger,
  loading = false,
  onRefresh,
  onBack,
  onHireRole,
  onProposeTeam,
  onStartAlwaysOn,
  onAskMaster,
  testID,
}: MasterExpandScreenProps) {
  const t = useMasterT()
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createMasterOpsStyles(tk), [tk])
  const { staff, settled, staffAvailable } = ledger
  const staffBlocked = settled && staffAvailable === false
  const existing = useMemo(() => kitExistingNames(staff), [staff])
  const kits = useMemo(() => localizeExpandKits(t), [t])

  const [busyKit, setBusyKit] = useState<string | null>(null)
  const [results, setResults] = useState<Record<string, ExpandHireResult>>({})
  const [createdAll, setCreatedAll] = useState<string[]>([])
  const [goal, setGoal] = useState('')
  const [proposing, setProposing] = useState(false)
  const [proposeError, setProposeError] = useState<string | null>(null)
  const [proposals, setProposals] = useState<TeamProposal[]>([])
  const [hiringTeam, setHiringTeam] = useState(false)
  const [teamResult, setTeamResult] = useState<ExpandHireResult | null>(null)
  // 最近一批建成的岗位（套件或按目标拆班子）：一键 7×24 常驻开工只针对这一批，最多 9 人。
  const [lastBatch, setLastBatch] = useState<{
    teamName: string
    goal: string
    members: AlwaysOnMember[]
  } | null>(null)
  const [alwaysOnBusy, setAlwaysOnBusy] = useState(false)
  const [alwaysOnMsg, setAlwaysOnMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(
    null,
  )

  const addCreated = (names: string[]) => {
    if (names.length === 0) return
    setCreatedAll((prev) => Array.from(new Set([...prev, ...names])))
  }

  const hire = async (kit: ExpandKit) => {
    const missing = kitMissingRoles(kit, existing)
    if (missing.length === 0 || busyKit) return
    setBusyKit(kit.id)
    const created: string[] = []
    const createdMembers: AlwaysOnMember[] = []
    const failed: Array<{ name: string; reason: string }> = []
    let firstError: string | undefined
    for (const item of missing) {
      try {
        const res = await onHireRole(buildKitRoleDefinition(item))
        if (res.ok) {
          created.push(item.displayName)
          createdMembers.push({ name: item.displayName, duty: item.summary })
        } else {
          if (!firstError && res.error) firstError = res.error
          failed.push({
            name: item.displayName,
            reason: res.error || t('master.expand.failedReason'),
          })
        }
      } catch {
        failed.push({ name: item.displayName, reason: t('master.expand.failedReason') })
      }
    }
    setBusyKit(null)
    setResults((prev) => ({ ...prev, [kit.id]: { created, failed } }))
    addCreated(created)
    if (created.length > 0) {
      setLastBatch({ teamName: kit.name, goal: kit.tagline, members: createdMembers })
      setAlwaysOnMsg(null)
      onRefresh?.()
    }
  }

  const proposeTeam = async () => {
    const text = goal.trim()
    if (!text || proposing) return
    setProposing(true)
    setProposeError(null)
    setTeamResult(null)
    try {
      const raw = await onProposeTeam(text)
      const list = teamProposalsOf(raw)
      setProposals(list)
      if (list.length === 0) setProposeError(t('master.expand.proposeEmpty'))
    } catch {
      setProposeError(t('master.expand.proposeFailed'))
    } finally {
      setProposing(false)
    }
  }

  const teamMissing = proposals.filter((p) => !existing.has(p.displayName))

  const hireTeam = async () => {
    if (teamMissing.length === 0 || hiringTeam) return
    setHiringTeam(true)
    const created: string[] = []
    const createdMembers: AlwaysOnMember[] = []
    const failed: Array<{ name: string; reason: string }> = []
    for (const item of teamMissing) {
      try {
        const res = await onHireRole(buildTeamRoleDefinition(item, t))
        if (res.ok) {
          created.push(item.displayName)
          createdMembers.push({ name: item.displayName, duty: item.goal || item.displayName })
        } else {
          failed.push({
            name: item.displayName,
            reason: res.error || t('master.expand.failedReason'),
          })
        }
      } catch {
        failed.push({ name: item.displayName, reason: t('master.expand.failedReason') })
      }
    }
    setHiringTeam(false)
    setTeamResult({ created, failed })
    addCreated(created)
    if (created.length > 0) {
      setLastBatch({
        teamName: t('master.expand.teamNameAuto'),
        goal: goal.trim(),
        members: createdMembers,
      })
      setAlwaysOnMsg(null)
      onRefresh?.()
    }
  }

  const startAlwaysOn = async () => {
    if (!onStartAlwaysOn || !lastBatch || alwaysOnBusy) return
    const payload = buildAlwaysOnSchedule(
      {
        teamName: lastBatch.teamName,
        goal: lastBatch.goal,
        members: lastBatch.members,
      },
      t,
    )
    if (!payload) {
      setAlwaysOnMsg({ tone: 'error', text: t('master.expand.noAlwaysOn') })
      return
    }
    setAlwaysOnBusy(true)
    setAlwaysOnMsg(null)
    try {
      const res = await onStartAlwaysOn(payload)
      if (res.ok) {
        setAlwaysOnMsg({
          tone: 'ok',
          text: t('master.expand.alwaysOnStarted', {
            count: lastBatch.members.length,
            minutes: ALWAYS_ON_INTERVAL_MINUTES,
          }),
        })
      } else {
        setAlwaysOnMsg({
          tone: 'error',
          text: res.error || t('master.expand.alwaysOnFailed'),
        })
      }
    } catch {
      setAlwaysOnMsg({ tone: 'error', text: t('master.expand.alwaysOnFailed') })
    } finally {
      setAlwaysOnBusy(false)
    }
  }

  const hireText = (result: ExpandHireResult | undefined): string | null => {
    if (!result) return null
    const parts: string[] = []
    const listSep = t('master.expand.listSep')
    if (result.created.length > 0) {
      parts.push(t('master.expand.hireCreated', { names: result.created.join(listSep) }))
    }
    if (result.failed.length > 0) {
      const failedItems = result.failed
        .map((f) => t('master.expand.failedItem', { name: f.name, reason: f.reason }))
        .join(listSep)
      parts.push(t('master.expand.hireFailed', { items: failedItems }))
    }
    return parts.join(t('master.expand.partsSep')) || null
  }

  return (
    <PageShell
      colorScheme={colorScheme}
      title={t('master.expand.title')}
      onBack={onBack}
      actions={
        onRefresh ? (
          <HeaderIconButton
            icon={RefreshCw}
            onPress={onRefresh}
            accessibilityLabel={t('master.expand.refreshA11y')}
            colorScheme={colorScheme}
          />
        ) : undefined
      }
    >
      <View style={styles.body} testID={testID}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onRefresh ? <Refreshable refreshing={loading} onRefresh={onRefresh} /> : undefined
          }
        >
          <Text style={styles.note}>
            {t('master.expand.noteBase', { count: kits.length })}
            {settled && !staffBlocked
              ? t('master.expand.noteCurrent', { count: staff.length })
              : ''}
          </Text>

          {!settled ? (
            <View style={styles.section}>
              <Text style={styles.sectionText}>{t('master.expand.loadingRoster')}</Text>
            </View>
          ) : null}

          {staffBlocked ? (
            <ErrorState
              message={t('master.expand.rosterError')}
              onRetry={onRefresh}
              retryLabel={t('master.expand.retry')}
              colorScheme={colorScheme}
              dense
            />
          ) : null}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('master.expand.goalTitle')}</Text>
            <Text style={styles.sectionText}>
              {t('master.expand.goalText', { max: TEAM_MAX_AGENTS })}
            </Text>
            <TextField
              colorScheme={colorScheme}
              style={styles.input}
              multiline
              value={goal}
              onChangeText={setGoal}
              maxLength={300}
              placeholder={t('master.expand.goalPlaceholder')}
              placeholderTextColor={tk.text.secondary}
              accessibilityLabel={t('master.expand.goalA11y')}
            />
            <View style={styles.actions}>
              <Button
                variant="default"
                size="sm"
                disabled={!goal.trim() || proposing}
                onPress={() => void proposeTeam()}
              >
                {proposing ? t('master.expand.proposing') : t('master.expand.propose')}
              </Button>
              <Text style={styles.subNote}>
                {t('master.expand.proposeHint', { max: TEAM_MAX_AGENTS })}
              </Text>
            </View>
            {proposing ? (
              <Text style={styles.sectionText}>{t('master.expand.proposeLoading')}</Text>
            ) : null}
            {proposeError ? <ErrorToast message={proposeError} /> : null}
            {proposals.length > 0 ? (
              <View style={styles.mutedBox}>
                <Text style={styles.sectionTitle}>
                  {t('master.expand.proposalsSummary', {
                    total: proposals.length,
                    missing: teamMissing.length,
                  })}
                </Text>
                {proposals.map((item, index) => {
                  const onDuty = existing.has(item.displayName)
                  return (
                    <View
                      key={item.displayName}
                      style={[styles.row, index > 0 && styles.rowDivider]}
                    >
                      <View style={styles.rowMain}>
                        <Text style={styles.rowTitle}>{item.displayName}</Text>
                        {item.goal ? <Text style={styles.rowText}>{item.goal}</Text> : null}
                      </View>
                      <View style={onDuty ? styles.badgeOk : styles.badgeWarn}>
                        <Text style={onDuty ? styles.badgeOkText : styles.badgeWarnText}>
                          {onDuty ? t('master.expand.onDuty') : t('master.expand.newRole')}
                        </Text>
                      </View>
                    </View>
                  )
                })}
                <View style={styles.actions}>
                  {teamMissing.length > 0 ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={hiringTeam}
                      onPress={() => void hireTeam()}
                    >
                      {hiringTeam
                        ? t('master.expand.hiring')
                        : t('master.expand.hireAll', { count: teamMissing.length })}
                    </Button>
                  ) : (
                    <Text style={styles.sectionText}>{t('master.expand.allOnDuty')}</Text>
                  )}
                </View>
                {teamResult && hireText(teamResult) ? (
                  <Text style={styles.sectionText}>{hireText(teamResult)}</Text>
                ) : null}
              </View>
            ) : null}
          </View>

          {kits.map((kit) => {
            const missing = kitMissingRoles(kit, existing)
            const result = results[kit.id]
            const busy = busyKit === kit.id
            return (
              <View key={kit.id} style={styles.section}>
                <Text style={styles.sectionTitle}>{kit.name}</Text>
                <Text style={styles.sectionText}>{kit.tagline}</Text>
                {kit.roles.map((item, index) => {
                  const onDuty = isExpandRoleOnDuty(item, existing)
                  return (
                    <View key={item.key} style={[styles.row, index > 0 && styles.rowDivider]}>
                      <View style={styles.rowMain}>
                        <Text style={styles.rowTitle}>{item.displayName}</Text>
                        <Text style={styles.rowText}>{item.summary}</Text>
                      </View>
                      <View style={onDuty ? styles.badgeOk : styles.badgeWarn}>
                        <Text style={onDuty ? styles.badgeOkText : styles.badgeWarnText}>
                          {onDuty ? t('master.expand.onDuty') : t('master.expand.missingRole')}
                        </Text>
                      </View>
                    </View>
                  )
                })}
                {result && hireText(result) ? (
                  <Text style={styles.sectionText}>{hireText(result)}</Text>
                ) : null}
                <View style={styles.actions}>
                  <Text style={styles.subNote}>
                    {t('master.expand.kitProgress', {
                      done: kit.roles.length - missing.length,
                      total: kit.roles.length,
                    })}
                  </Text>
                  {missing.length > 0 ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busyKit !== null}
                      onPress={() => void hire(kit)}
                    >
                      {busy
                        ? t('master.expand.hiring')
                        : t('master.expand.fillMissing', { count: missing.length })}
                    </Button>
                  ) : (
                    <Text style={styles.sectionText}>{t('master.expand.kitComplete')}</Text>
                  )}
                </View>
              </View>
            )
          })}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('master.expand.nextTitle')}</Text>
            <View style={styles.actions}>
              {createdAll.length > 0 && onAskMaster ? (
                <Button
                  variant="default"
                  size="sm"
                  onPress={() => onAskMaster(firstOrderPrompt(createdAll, t))}
                >
                  {t('master.expand.firstOrder', { count: createdAll.length })}
                </Button>
              ) : null}
              {lastBatch && lastBatch.members.length > 0 && onStartAlwaysOn ? (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={alwaysOnBusy || alwaysOnMsg?.tone === 'ok'}
                  onPress={() => void startAlwaysOn()}
                >
                  {alwaysOnBusy
                    ? t('master.expand.alwaysOnBusy')
                    : alwaysOnMsg?.tone === 'ok'
                      ? t('master.expand.alwaysOnDone')
                      : t('master.expand.alwaysOnStart', { count: lastBatch.members.length })}
                </Button>
              ) : null}
              {onAskMaster ? (
                <Button
                  variant="tertiary"
                  size="sm"
                  onPress={() => onAskMaster(buildExpandPrompt(t))}
                >
                  {t('master.expand.customTeam')}
                </Button>
              ) : null}
            </View>
            {alwaysOnMsg ? (
              alwaysOnMsg.tone === 'error' ? (
                <ErrorToast message={alwaysOnMsg.text} />
              ) : (
                <Text style={styles.sectionText}>{alwaysOnMsg.text}</Text>
              )
            ) : null}
          </View>
        </ScrollView>
      </View>
    </PageShell>
  )
}
