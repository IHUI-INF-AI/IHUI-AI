// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管 · 组织视图与单只履历」共享屏（2026-12-16 立）。
 *
 * 立因：Web 驾驶舱能把统一清单折成「总管 → 体系 → 角色」看编制，点开单只还能看
 * 最近 12 次运行判断靠不靠谱；手机上此前只有平铺清单，看不到组织也翻不到履历。
 *
 * 边界：
 * - 点一只智能体进详情页看最近 12 次运行，并可直接派活或单聊；
 *   编辑/停用/删除仍回清单视图，不在这里复制第二套管理按钮；
 * - 取数归宿主：清单与履历都由宿主注入，屏只画；
 * - 没跑过不画成功率、读不到就报读不到，绝不拿 0 冒充「一切正常」。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { RefreshCw } from 'lucide-react-native'
import { Button, Refreshable, Tappable } from '@ihui/ui-native'
import { canDispatchUnifiedAgent } from '@ihui/shared'
import { PageShell } from '../../components/PageShell'
import { HeaderIconButton } from '../../components/HeaderIconButton'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { getTokens } from '../../theme/tokens'
import { createOrgStyles, orgRunTone } from './master-org-styles'
import {
  buildMasterOrg,
  definitionIdForAgent,
  formatRunTime,
  orgRowLabel,
  orgRowStatsLine,
  orgStatusText,
  parseDefinitionRuns,
  runStatusLabel,
  runStatusTone,
  type MasterDefinitionRun,
} from './master-org-meta'
import type { MasterAgentSummary } from './master-screen-types'

interface MasterOrgScreenProps {
  t: (key: string, values?: Record<string, unknown>) => string
  colorScheme: 'light' | 'dark'
  agents: MasterAgentSummary[]
  loading?: boolean
  error?: string | null
  onRefresh?: () => void
  onBack?: () => void
  /** 查单只智能体最近 12 次运行；不注入就不出「履历」入口。 */
  loadAgentRuns?: (definitionId: string) => Promise<unknown>
  /** 单聊入口：有定义 id 的智能体在详情页显示「单聊」，不注入就不显示。 */
  onOpenAgentChat?: (definitionId: string, name: string) => void
  /** 派活入口：可派活的智能体在详情页显示「派活」，不注入就不显示。 */
  onDispatchAgent?: (definitionId: string, name: string) => void
  testID?: string
}

export function MasterOrgScreen({
  t,
  colorScheme,
  agents,
  loading = false,
  error = null,
  onRefresh,
  onBack,
  loadAgentRuns,
  onOpenAgentChat,
  onDispatchAgent,
  testID,
}: MasterOrgScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createOrgStyles(tk), [tk])
  const tone = useMemo(() => orgRunTone(tk), [tk])
  const tree = useMemo(() => buildMasterOrg(agents), [agents])

  const [selected, setSelected] = useState<MasterAgentSummary | null>(null)
  const [runs, setRuns] = useState<MasterDefinitionRun[]>([])
  const [runsLoading, setRunsLoading] = useState(false)
  const [runsError, setRunsError] = useState<string | null>(null)

  const selectedDefId = selected ? definitionIdForAgent(selected) : ''

  const loadRuns = useCallback(async () => {
    if (!selected || !selectedDefId || !loadAgentRuns) return
    setRunsLoading(true)
    setRunsError(null)
    try {
      const raw = await loadAgentRuns(selectedDefId)
      const items = Array.isArray(raw)
        ? raw
        : parseDefinitionRuns((raw as { items?: unknown })?.items)
      setRuns(items)
    } catch {
      setRunsError(t('masterOrg.briefLoadFailed'))
      setRuns([])
    } finally {
      setRunsLoading(false)
    }
  }, [selected, selectedDefId, loadAgentRuns, t])

  useEffect(() => {
    if (!selected) return
    setRuns([])
    setRunsError(null)
    void loadRuns()
  }, [selected, loadRuns])

  const goBack = () => {
    if (selected) {
      setSelected(null)
      return
    }
    onBack?.()
  }

  const refresh = () => {
    if (selected) {
      void loadRuns()
      return
    }
    onRefresh?.()
  }

  if (selected) {
    const label = orgRowLabel(selected)
    const stats = selected.stats
    const hasDef = !!selectedDefId
    const canLoad = hasDef && !!loadAgentRuns
    const canChat = hasDef && !!onOpenAgentChat
    const canDispatch = hasDef && !!onDispatchAgent && canDispatchUnifiedAgent(selected)
    const hasActions = canChat || canDispatch
    return (
      <PageShell
        colorScheme={colorScheme}
        title={label.title}
        onBack={goBack}
        actions={
          canLoad ? (
            <HeaderIconButton
              icon={RefreshCw}
              onPress={refresh}
              accessibilityLabel={t('masterOrg.refresh')}
              colorScheme={colorScheme}
            />
          ) : undefined
        }
      >
        <View style={styles.body} testID={testID ? `${testID}-brief` : undefined}>
          {!hasDef ? (
            <EmptyState
              glyph="◎"
              title={t('masterOrg.briefUnavailable')}
              desc={t('masterOrg.briefUnavailableHint')}
              colorScheme={colorScheme}
            />
          ) : (
            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              refreshControl={
                canLoad ? (
                  <Refreshable refreshing={runsLoading} onRefresh={() => void loadRuns()} />
                ) : undefined
              }
            >
              <View style={styles.briefHeader}>
                <Text style={styles.heroTitle}>{label.title}</Text>
                {label.description ? (
                  <Text style={styles.briefName} numberOfLines={2}>
                    {label.description}
                  </Text>
                ) : null}
                <Text style={styles.heroText}>{orgRowStatsLine(selected)}</Text>
                {stats && stats.runsTotal > 0 && runs.length > 0 ? (
                  <Text style={styles.heroText}>
                    {t('masterOrg.briefCount', { count: runs.length })}
                  </Text>
                ) : null}
                {hasActions ? (
                  <View style={styles.briefActions}>
                    {canDispatch ? (
                      <Button
                        variant="default"
                        size="sm"
                        onPress={() => onDispatchAgent?.(selectedDefId, label.title)}
                        accessibilityLabel={t('masterOrg.dispatchA11y', { name: label.title })}
                        testID={testID ? `${testID}-brief-dispatch` : undefined}
                      >
                        {t('masterOrg.dispatch')}
                      </Button>
                    ) : null}
                    {canChat ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onPress={() => onOpenAgentChat?.(selectedDefId, label.title)}
                        accessibilityLabel={t('masterOrg.chatA11y', { name: label.title })}
                        testID={testID ? `${testID}-brief-chat` : undefined}
                      >
                        {t('masterOrg.chat')}
                      </Button>
                    ) : null}
                  </View>
                ) : null}
              </View>
              {!canLoad ? null : runsLoading && runs.length === 0 ? (
                <ScreenSkeleton colorScheme={colorScheme} variant="card" count={3} />
              ) : runsError && runs.length === 0 ? (
                <ErrorState message={runsError} onRetry={refresh} colorScheme={colorScheme} />
              ) : runs.length === 0 ? (
                <EmptyState
                  glyph="◎"
                  title={t('masterOrg.briefEmpty')}
                  desc={t('masterOrg.briefEmptyHint')}
                  colorScheme={colorScheme}
                />
              ) : (
                runs.map((run) => {
                  const runTone = tone[runStatusTone(run.status)]
                  const when = formatRunTime(run.startedAt ?? run.createdAt)
                  return (
                    <View key={run.id} style={styles.runCard}>
                      <View style={styles.runTop}>
                        <View style={[styles.runBadge, { backgroundColor: runTone.bg }]}>
                          <Text style={[styles.runBadgeText, { color: runTone.fg }]}>
                            {runStatusLabel(run.status)}
                          </Text>
                        </View>
                        {when ? <Text style={styles.runTime}>{when}</Text> : null}
                      </View>
                      {run.goal ? (
                        <Text style={styles.runGoal} numberOfLines={2}>
                          {run.goal}
                        </Text>
                      ) : null}
                      {run.errorMessage ? (
                        /* error-presentation-exempt: 总管组织架构历史执行记录的失败原因详情，属于历史运行数据 */
                        <Text style={styles.runIssueDetail} numberOfLines={2}>
                          {run.errorMessage}
                        </Text>
                      ) : null}
                    </View>
                  )
                })
              )}
            </ScrollView>
          )}
        </View>
      </PageShell>
    )
  }

  const showSkeleton = loading && agents.length === 0
  const showError = !loading && !!error && agents.length === 0

  return (
    <PageShell
      colorScheme={colorScheme}
      title={t('masterOrg.title')}
      onBack={goBack}
      actions={
        onRefresh ? (
          <HeaderIconButton
            icon={RefreshCw}
            onPress={refresh}
            accessibilityLabel={t('masterOrg.refresh')}
            colorScheme={colorScheme}
          />
        ) : undefined
      }
    >
      <View style={styles.body} testID={testID}>
        {showSkeleton ? (
          <ScreenSkeleton colorScheme={colorScheme} variant="card" count={3} />
        ) : null}

        {showError ? (
          <ErrorState message={error} onRetry={() => onRefresh?.()} colorScheme={colorScheme} />
        ) : null}

        {!loading && !error && tree.total === 0 ? (
          <EmptyState
            glyph="◎"
            title={t('masterOrg.empty')}
            desc={t('masterOrg.emptyHint')}
            colorScheme={colorScheme}
          />
        ) : null}

        {tree.total > 0 ? (
          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            refreshControl={
              onRefresh ? <Refreshable refreshing={loading} onRefresh={onRefresh} /> : undefined
            }
          >
            {tree.groups.map((group) => (
              <View key={group.source} style={styles.sourceCard}>
                <View style={styles.sourceTop}>
                  <Text style={styles.sourceTitle}>{group.label}</Text>
                  <View style={styles.countBadge}>
                    <Text style={styles.countText}>{group.count}</Text>
                  </View>
                </View>
                {group.hint ? <Text style={styles.sourceHint}>{group.hint}</Text> : null}
                {group.roles.map((roleGroup) => (
                  <View key={`${group.source}:${roleGroup.role}`}>
                    <Text style={styles.roleTitle}>
                      {roleGroup.label} ·{' '}
                      {t('masterOrg.roleCount', { count: roleGroup.items.length })}
                    </Text>
                    {roleGroup.items.map((item) => {
                      const label = orgRowLabel(item)
                      const status = item.status === 'active' ? '' : orgStatusText(item.status)
                      const canBrief =
                        !!definitionIdForAgent(item) &&
                        (!!loadAgentRuns || !!onOpenAgentChat || !!onDispatchAgent)
                      return (
                        <Tappable
                          key={`${item.source}:${item.id}`}
                          style={styles.row}
                          onPress={canBrief ? () => setSelected(item) : undefined}
                          accessibilityRole={canBrief ? 'button' : undefined}
                          accessibilityLabel={
                            canBrief ? t('masterOrg.openBrief', { name: label.title }) : label.title
                          }
                        >
                          <View style={styles.rowTop}>
                            <Text style={styles.rowTitle} numberOfLines={1}>
                              {label.title}
                            </Text>
                            {status ? <Text style={styles.rowStatus}>{status}</Text> : null}
                          </View>
                          {label.description ? (
                            <Text style={styles.rowDesc} numberOfLines={2}>
                              {label.description}
                            </Text>
                          ) : null}
                          <Text style={styles.rowMeta}>{orgRowStatsLine(item)}</Text>
                          {canBrief ? (
                            <Text style={styles.rowChevron}>{t('masterOrg.viewBrief')}</Text>
                          ) : null}
                        </Tappable>
                      )
                    })}
                  </View>
                ))}
              </View>
            ))}
          </ScrollView>
        ) : null}
      </View>
    </PageShell>
  )
}

export default MasterOrgScreen
