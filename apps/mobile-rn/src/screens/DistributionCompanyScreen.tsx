// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { EmptyState, ErrorState } from '@ihui/rn-app'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { Button, cardSurface } from '@ihui/ui-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { Building2, Coins, RefreshCw, Users } from 'lucide-react-native'
import { fetchApi } from '@ihui/api-client'
import { ICON_SIZES, FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { NavBar } from '../components/NavBar'
import { NavChrome } from '../components/NavChrome'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import Loading from '../components/common/Loading'
import type { RootStackParamList } from '../navigation/RootNavigator'

/**
 * 分销企业中心 —— 对齐 web /distribution/company。
 * 契约实读自 apps/api/src/routes/finance.ts:167-173 与 db/commission-queries.ts:277-297:
 *   GET /finance/commission/summary → { totalAmount, totalToken, commissionDay }
 *   (近 commissionDay 天、status=1 的 commission_flows 聚合;后端不返回明细分项,故本屏只做汇总)
 *   GET /finance/distribution/subordinates → listSubordinates(userId, page, limit)
 */
interface CommissionSummary {
  totalAmount: number
  totalToken: number
  commissionDay: number
}

interface SubordinateRow {
  userId?: string
  nickname?: string
  count?: number
  [key: string]: unknown
}

type Nav = NativeStackNavigationProp<RootStackParamList>

export default function DistributionCompanyScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<Nav>()
  const [summary, setSummary] = useState<CommissionSummary | null>(null)
  const [subs, setSubs] = useState<SubordinateRow[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setFailed(false)
    try {
      const [sumRes, subRes] = await Promise.all([
        fetchApi<CommissionSummary>('/api/finance/commission/summary'),
        fetchApi<{ list?: SubordinateRow[] } | SubordinateRow[]>(
          '/api/finance/distribution/subordinates?page=1&limit=20',
        ),
      ])
      setSummary(sumRes.success ? sumRes.data : null)
      const payload = subRes.success ? subRes.data : null
      const list = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.list)
          ? payload.list
          : []
      setSubs(subRes.success ? list : [])
      if (!sumRes.success) setFailed(true)
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const styles = makeStyles()

  return (
    <View style={styles.container}>
      <NavChrome>
        <NavBar
          title={t('distributionCompany.title')}
          onBack={() => navigation.goBack()}
          rightActions={[
            {
              icon: RefreshCw,
              a11yLabel: t('distributionCompany.refresh'),
              onPress: () => void load(),
            },
          ]}
        />
      </NavChrome>

      <ScrollView contentContainerStyle={styles.body}>
        {loading && !summary ? (
          // 首屏骨架:业绩是"标题 + 三列数值"的固定版式,骨架先占住再填数,加载完不跳版
          <Loading variant="skeleton" skeleton="card" skeletonCount={2} />
        ) : failed && !summary ? (
          <ErrorState
            dense
            message={t('distributionCompany.loadFailed')}
            onRetry={() => void load()}
            retryLabel={t('common.retry')}
            colorScheme={resolvedTheme}
          />
        ) : summary ? (
          <View style={styles.card}>
            <View style={styles.cardHead}>
              <Coins size={ICON_SIZES.md} color={tokens.text.secondary} />
              <Text style={styles.cardTitle}>{t('distributionCompany.windowTitle')}</Text>
            </View>
            <Text style={styles.windowHint}>
              {t('distributionCompany.lastDays', { n: summary.commissionDay })}
            </Text>
            <View style={styles.statRow}>
              <View style={styles.statCell}>
                <Text style={styles.statValue}>{summary.totalAmount}</Text>
                <Text style={styles.statLabel}>{t('distributionCompany.totalAmount')}</Text>
              </View>
              <View style={styles.statCell}>
                <Text style={styles.statValue}>{summary.totalToken}</Text>
                <Text style={styles.statLabel}>{t('distributionCompany.totalToken')}</Text>
              </View>
            </View>
          </View>
        ) : (
          <EmptyState dense title={t('distributionCompany.empty')} colorScheme={resolvedTheme} />
        )}

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Users size={ICON_SIZES.md} color={tokens.text.secondary} />
            <Text style={styles.cardTitle}>{t('distributionCompany.subordinates')}</Text>
          </View>
          {loading ? (
            <Loading variant="skeleton" skeleton="list" skeletonCount={2} />
          ) : subs.length === 0 ? (
            <EmptyState
              bare
              title={t('distributionCompany.subordinatesEmpty')}
              colorScheme={resolvedTheme}
              barePadding="sm"
            />
          ) : (
            subs.map((s, i) => (
              <View key={`${s.userId ?? i}`} style={styles.row}>
                <Building2 size={ICON_SIZES.sm} color={tokens.text.secondary} />
                <Text style={styles.rowText} numberOfLines={1}>
                  {s.nickname ?? t('distributionCompany.anonymousUser')}
                </Text>
                {typeof s.count === 'number' ? (
                  <Text style={styles.rowCount}>{s.count}</Text>
                ) : null}
              </View>
            ))
          )}
        </View>

        <Button
          variant="secondary"
          size="touch"
          className="h-auto"
          style={styles.linkRow}
          onPress={() => navigation.navigate('Distribution')}
        >
          <Text style={styles.linkText}>{t('distributionCompany.openDistribution')}</Text>
        </Button>
        <Button
          variant="secondary"
          size="touch"
          className="h-auto"
          style={styles.linkRow}
          onPress={() => navigation.navigate('Withdraw')}
        >
          <Text style={styles.linkText}>{t('distributionCompany.openWithdraw')}</Text>
        </Button>
      </ScrollView>
    </View>
  )
}

function makeStyles() {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tokens.surface.bg },
    body: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingHorizontal: rnSpacingFor.pagePadX,
      gap: rnSpacingFor.cardGap,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    card: {
      ...cardSurface(tokens),
      padding: rnSpacing.lg,
      gap: rnSpacing.sm,
    },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] },
    cardTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    windowHint: { fontSize: rnType.bodySm.size, color: tokens.text.secondary },
    statRow: { flexDirection: 'row', gap: rnSpacing.md, marginTop: rnSpacing['xs-loose'] },
    statCell: { flex: 1, gap: rnSpacing['2xs'] },
    statValue: {
      fontSize: rnType.display.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tokens.brand.DEFAULT,
    },
    statLabel: { fontSize: rnType.label.size, color: tokens.text.medium },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing['sm-loose'],
    },
    rowText: { flex: 1, fontSize: rnType.body.size, color: tokens.text.primary },
    rowCount: {
      fontSize: rnType.bodySm.size,
      color: tokens.text.secondary,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    linkRow: {
      ...cardSurface(tokens),
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-start',
      paddingVertical: rnSpacing['md-loose'],
      paddingHorizontal: rnSpacing.lg,
    },
    linkText: { fontSize: rnType.strong.size, color: tokens.text.primary },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
