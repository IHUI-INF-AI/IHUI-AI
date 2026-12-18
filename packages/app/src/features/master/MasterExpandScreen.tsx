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
import { rnSpacing } from '@ihui/design-tokens'
import { NAVBAR_ACTION_GLYPH_PX } from '@ihui/shared/ui/navbar-spec'
import { Button, Refreshable } from '@ihui/ui-native'
import {
  ALWAYS_ON_INTERVAL_MINUTES,
  EXPAND_PROMPT,
  MASTER_EXPAND_KITS,
  TEAM_MAX_AGENTS,
  buildAlwaysOnSchedule,
  buildKitRoleDefinition,
  buildTeamRoleDefinition,
  firstOrderPrompt,
  kitExistingNames,
  kitMissingRoles,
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
import { BrandHero } from '../../components/BrandHero'
import { TextField } from '../../components/TextField'
import { getTokens } from '../../theme/tokens'
import { createMasterOpsStyles } from './master-ops-styles'
import { ErrorToast } from '../../components/ErrorToast'
import { FieldError } from '../../components/FieldError'

export interface MasterExpandScreenProps {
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
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createMasterOpsStyles(tk), [tk])
  const { staff, settled, staffAvailable } = ledger
  const staffBlocked = settled && staffAvailable === false
  const existing = useMemo(() => kitExistingNames(staff), [staff])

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
          failed.push({ name: item.displayName, reason: res.error || '没建成' })
        }
      } catch {
        failed.push({ name: item.displayName, reason: '没建成' })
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
      if (list.length === 0) setProposeError('这次没拆出岗位，换个说法再试，或直接让总管定制班子。')
    } catch {
      setProposeError('自动拆岗位没成功，稍后再试，或直接让总管定制班子。')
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
        const res = await onHireRole(buildTeamRoleDefinition(item))
        if (res.ok) {
          created.push(item.displayName)
          createdMembers.push({ name: item.displayName, duty: item.goal || item.displayName })
        } else {
          failed.push({ name: item.displayName, reason: res.error || '没建成' })
        }
      } catch {
        failed.push({ name: item.displayName, reason: '没建成' })
      }
    }
    setHiringTeam(false)
    setTeamResult({ created, failed })
    addCreated(created)
    if (created.length > 0) {
      setLastBatch({
        teamName: '按目标拆出的新班子',
        goal: goal.trim(),
        members: createdMembers,
      })
      setAlwaysOnMsg(null)
      onRefresh?.()
    }
  }

  const startAlwaysOn = async () => {
    if (!onStartAlwaysOn || !lastBatch || alwaysOnBusy) return
    const payload = buildAlwaysOnSchedule({
      teamName: lastBatch.teamName,
      goal: lastBatch.goal,
      members: lastBatch.members,
    })
    if (!payload) {
      setAlwaysOnMsg({ tone: 'error', text: '这批岗位里没有可开启常驻运转的岗位' })
      return
    }
    setAlwaysOnBusy(true)
    setAlwaysOnMsg(null)
    try {
      const res = await onStartAlwaysOn(payload)
      if (res.ok) {
        setAlwaysOnMsg({
          tone: 'ok',
          text: `已开启 7×24 常驻运转（${lastBatch.members.length} 个新岗位）：现在先跑第一轮，之后约每 ${ALWAYS_ON_INTERVAL_MINUTES} 分钟接一轮，全天候不停；产出会回报到总管对话，可在「待办」里暂停或撤销。`,
        })
      } else {
        setAlwaysOnMsg({
          tone: 'error',
          text: res.error || '常驻运转没开启成功，可以到「待办」里手动建',
        })
      }
    } catch {
      setAlwaysOnMsg({ tone: 'error', text: '常驻运转没开启成功，可以到「待办」里手动建' })
    } finally {
      setAlwaysOnBusy(false)
    }
  }

  const hireText = (result: ExpandHireResult | undefined): string | null => {
    if (!result) return null
    const parts: string[] = []
    if (result.created.length > 0)
      parts.push(`建好了 ${result.created.join('、')}，已进你的在编清单`)
    if (result.failed.length > 0) {
      parts.push(`没建成 ${result.failed.map((f) => `${f.name}（${f.reason}）`).join('、')}`)
    }
    return parts.join('；') || null
  }

  return (
    <PageShell
      colorScheme={colorScheme}
      title="扩编"
      onBack={onBack}
      actions={
        onRefresh ? (
          <Button
            variant="icon-muted"
            size="icon-lg"
            onPress={onRefresh}
            accessibilityLabel="刷新扩编清单"
            hitSlop={8}
          >
            <RefreshCw size={NAVBAR_ACTION_GLYPH_PX} color={tk.text.medium} />
          </Button>
        ) : undefined
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title="扩编"
        style={{ marginBottom: rnSpacing.sm }}
        testID="master-expand-hero"
      />
      <View style={styles.body} testID={testID}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={styles.scroll}
          contentContainerStyle={styles.content}
          refreshControl={
            onRefresh ? <Refreshable refreshing={loading} onRefresh={onRefresh} /> : undefined
          }
        >
          <Text style={styles.note}>
            {MASTER_EXPAND_KITS.length} 套现成班组 · 也可一句话说目标自动拆岗位。
            {settled && !staffBlocked
              ? ` 当前在编 ${staff.length} 个（不含总管）；同名岗位算已在位，不重复建。`
              : ''}
          </Text>

          {!settled ? (
            <View style={styles.section}>
              <Text style={styles.sectionText}>正在读在编花名册…</Text>
            </View>
          ) : null}

          {staffBlocked ? (
            <View style={styles.section}>
              <FieldError
                colorScheme={colorScheme}
                message={'在编花名册暂时读不到，先别建岗，免得重复建。'}
              />
              {onRefresh ? (
                <View style={styles.actions}>
                  <Button variant="secondary" size="sm" onPress={onRefresh}>
                    再试一次
                  </Button>
                </View>
              ) : null}
            </View>
          ) : null}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>一句话说目标：自动拆出一支新班子</Text>
            <Text style={styles.sectionText}>
              说清要办成什么事，总管会拆出最多 {TEAM_MAX_AGENTS}{' '}
              个岗位；看过再决定录用，不会自动建。
            </Text>
            <TextField
              colorScheme={colorScheme}
              style={styles.input}
              multiline
              value={goal}
              onChangeText={setGoal}
              maxLength={300}
              placeholder="比如：帮我把一个 AI 工具账号从 0 做到能接单"
              placeholderTextColor={tk.text.secondary}
              accessibilityLabel="扩编目标"
            />
            <View style={styles.actions}>
              <Button
                variant="default"
                size="sm"
                disabled={!goal.trim() || proposing}
                onPress={() => void proposeTeam()}
              >
                {proposing ? '正在拆岗位…' : '自动拆岗位'}
              </Button>
              <Text style={styles.subNote}>约 15 秒 · 最多 {TEAM_MAX_AGENTS} 个岗位</Text>
            </View>
            {proposing ? (
              <Text style={styles.sectionText}>
                总管正在按你的目标想岗位和职责，一般 15 秒左右，请稍等…
              </Text>
            ) : null}
            {proposeError ? <ErrorToast message={proposeError} /> : null}
            {proposals.length > 0 ? (
              <View style={styles.mutedBox}>
                <Text style={styles.sectionTitle}>
                  拆出 {proposals.length} 个岗位 · 缺 {teamMissing.length} 个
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
                          {onDuty ? '已在位' : '新岗位'}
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
                      {hiringTeam ? '正在建岗…' : `全部录用（建 ${teamMissing.length} 个岗）`}
                    </Button>
                  ) : (
                    <Text style={styles.sectionText}>这些岗位都已在位</Text>
                  )}
                </View>
                {teamResult && hireText(teamResult) ? (
                  <Text style={styles.sectionText}>{hireText(teamResult)}</Text>
                ) : null}
              </View>
            ) : null}
          </View>

          {MASTER_EXPAND_KITS.map((kit) => {
            const missing = kitMissingRoles(kit, existing)
            const result = results[kit.id]
            const busy = busyKit === kit.id
            return (
              <View key={kit.id} style={styles.section}>
                <Text style={styles.sectionTitle}>{kit.name}</Text>
                <Text style={styles.sectionText}>{kit.tagline}</Text>
                {kit.roles.map((item, index) => {
                  const onDuty = existing.has(item.displayName)
                  return (
                    <View
                      key={item.displayName}
                      style={[styles.row, index > 0 && styles.rowDivider]}
                    >
                      <View style={styles.rowMain}>
                        <Text style={styles.rowTitle}>{item.displayName}</Text>
                        <Text style={styles.rowText}>{item.summary}</Text>
                      </View>
                      <View style={onDuty ? styles.badgeOk : styles.badgeWarn}>
                        <Text style={onDuty ? styles.badgeOkText : styles.badgeWarnText}>
                          {onDuty ? '已在位' : '缺岗'}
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
                    已配 {kit.roles.length - missing.length} / {kit.roles.length} 个岗
                  </Text>
                  {missing.length > 0 ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busyKit !== null}
                      onPress={() => void hire(kit)}
                    >
                      {busy ? '正在建岗…' : `补齐缺的 ${missing.length} 个岗位`}
                    </Button>
                  ) : (
                    <Text style={styles.sectionText}>这套已齐</Text>
                  )}
                </View>
              </View>
            )
          })}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>下一步</Text>
            <View style={styles.actions}>
              {createdAll.length > 0 && onAskMaster ? (
                <Button
                  variant="default"
                  size="sm"
                  onPress={() => onAskMaster(firstOrderPrompt(createdAll))}
                >
                  让总管给刚建好的 {createdAll.length} 个新岗位派第一单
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
                    ? '正在开启 7×24 常驻运转…'
                    : alwaysOnMsg?.tone === 'ok'
                      ? '7×24 常驻运转已开启'
                      : `7×24 常驻开工（${lastBatch.members.length} 个新岗位）`}
                </Button>
              ) : null}
              {onAskMaster ? (
                <Button variant="tertiary" size="sm" onPress={() => onAskMaster(EXPAND_PROMPT)}>
                  不套模板：让总管按我的目标定制班子
                </Button>
              ) : null}
            </View>
            {alwaysOnMsg ? (
              <FieldError colorScheme={colorScheme} message={alwaysOnMsg.text} />
            ) : null}
          </View>
        </ScrollView>
      </View>
    </PageShell>
  )
}
