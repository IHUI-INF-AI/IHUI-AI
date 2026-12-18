// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 「AI 总管 · 全员体检」共享屏（2026-12-16 立）。
 *
 * 立因：Web 驾驶舱有体检面板，手机上只能逐个点开智能体才知道谁不行了。
 * 这里把同一份 `/api/agent-registry/runs/health` 结论搬成原生屏：
 * 每只智能体一张卡，结论只读后端给的 verdict/reason，端内不重算；
 * 「未参战」单独一档，读不到就写读不到，绝不画 0。
 */
import { useMemo, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { RefreshCw } from 'lucide-react-native'
import { rnSpacing } from '@ihui/design-tokens'
import { NAVBAR_ACTION_GLYPH_PX } from '@ihui/shared/ui/navbar-spec'
import { Button, Refreshable } from '@ihui/ui-native'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { CategoryMenu } from '../../components/category/CategoryMenu'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { getTokens } from '../../theme/tokens'
import { createHealthStyles, healthBadgeTone } from './master-health-styles'
import {
  formatHealthRate,
  sortMasterHealthRows,
  type MasterHealthPayload,
  type MasterHealthVerdict,
} from './master-health-meta'
import { FieldError } from '../../components/FieldError'

export type {
  MasterHealthPayload,
  MasterHealthRow,
  MasterHealthVerdict,
} from './master-health-meta'

export interface MasterHealthScreenProps {
  t: (key: string, values?: Record<string, unknown>) => string
  colorScheme: 'light' | 'dark'
  data: MasterHealthPayload | null
  loading?: boolean
  error?: string | null
  onRefresh?: () => void
  onBack?: () => void
  testID?: string
}

type HealthFilter = MasterHealthVerdict | 'all'

const FILTERS: HealthFilter[] = ['all', 'critical', 'watch', 'healthy', 'idle']

export function MasterHealthScreen({
  t,
  colorScheme,
  data,
  loading = false,
  error = null,
  onRefresh,
  onBack,
  testID,
}: MasterHealthScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createHealthStyles(tk), [tk])
  const badgeTone = useMemo(() => healthBadgeTone(tk), [tk])
  const [filter, setFilter] = useState<HealthFilter>('all')

  const rows = useMemo(() => (data ? sortMasterHealthRows(data.rows) : []), [data])
  const visible = filter === 'all' ? rows : rows.filter((row) => row.verdict === filter)
  const showSkeleton = loading && !data
  const showError = !loading && !!error && !data

  const verdictLabel = (verdict: MasterHealthVerdict) => t(`masterHealth.verdict.${verdict}`)
  const filterItems = FILTERS.map((key) => {
    const count = key === 'all' ? rows.length : rows.filter((row) => row.verdict === key).length
    const label = key === 'all' ? t('masterHealth.filterAll') : verdictLabel(key)
    return { id: key, label: `${label} ${count}` }
  })

  return (
    <PageShell
      colorScheme={colorScheme}
      title={t('masterHealth.title')}
      onBack={onBack}
      actions={
        <View style={styles.headerActions}>
          <CategoryMenu
            items={filterItems}
            selectedId={filter}
            onSelect={(v) => setFilter(v as HealthFilter)}
            colorScheme={colorScheme}
            testID="master-health-filter-bar"
          />
          {onRefresh ? (
            <Button
              variant="icon-muted"
              size="icon-lg"
              onPress={() => void onRefresh()}
              accessibilityLabel={t('masterHealth.refresh')}
              hitSlop={8}
            >
              <RefreshCw size={NAVBAR_ACTION_GLYPH_PX} color={tk.text.medium} />
            </Button>
          ) : null}
        </View>
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('masterHealth.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="master-hero"
      />
      <View style={styles.body} testID={testID}>
        {showSkeleton ? (
          <ScreenSkeleton colorScheme={colorScheme} variant="card" count={3} />
        ) : null}

        {showError ? (
          <ErrorState
            message={error === 'load-failed' ? t('masterHealth.loadFailed') : error}
            onRetry={() => {
              onRefresh?.()
            }}
            colorScheme={colorScheme}
          />
        ) : null}

        {!loading && !error && data && data.rows.length === 0 ? (
          <EmptyState
            glyph="◎"
            title={t('masterHealth.empty')}
            desc={t('masterHealth.emptyHint')}
            colorScheme={colorScheme}
          />
        ) : null}

        {data && rows.length > 0 ? (
          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            refreshControl={
              onRefresh ? <Refreshable refreshing={loading} onRefresh={onRefresh} /> : undefined
            }
          >
            <Text style={styles.summary}>
              {t('masterHealth.summary', {
                days: data.windowDays,
                critical: data.counts.critical,
                watch: data.counts.watch,
                healthy: data.counts.healthy,
                idle: data.counts.idle,
              })}
            </Text>

            {visible.length === 0 ? (
              <Text style={styles.meta}>{t('masterHealth.filterEmpty')}</Text>
            ) : null}

            {visible.map((row) => {
              const tone = badgeTone[row.verdict] ?? badgeTone.idle
              const rate = formatHealthRate(row)
              const stats = row.total
                ? t('masterHealth.stats', {
                    total: row.total,
                    succeeded: row.succeeded,
                    failed: row.failed,
                    rate,
                  })
                : t('masterHealth.neverRan')
              return (
                <View key={row.definitionId} style={styles.card}>
                  <View style={styles.cardTop}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {row.displayName}
                    </Text>
                    <View style={[styles.verdictBadge, { backgroundColor: tone.bg }]}>
                      <Text style={[styles.verdictText, { color: tone.fg }]}>
                        {verdictLabel(row.verdict)}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.reason}>{row.reason}</Text>
                  <Text style={styles.meta}>{stats}</Text>
                  {row.lastErrorMessage ? (
                    <FieldError colorScheme={colorScheme} message={row.lastErrorMessage} />
                  ) : null}
                </View>
              )
            })}
          </ScrollView>
        ) : null}
      </View>
    </PageShell>
  )
}

export default MasterHealthScreen
