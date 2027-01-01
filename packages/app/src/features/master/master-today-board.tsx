// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管空态「今日总账」卡片（2026-12-16 立）。
 *
 * 对齐 Web 的 MasterTodayBoard：进总管先看四个真实数字（在跑 / 待确认 / 今日定时 /
 * 近 24 小时失败）。四维数据全由宿主现读，取不到就显示「—」，不拿 0 冒充正常；
 * 判据与 Web 共用 `countTodaySchedules` 与 `MasterPulseCounts`。
 */
import { StyleSheet, Text, View } from 'react-native'
import { Activity, AlertTriangle, Clock, RefreshCw, ShieldCheck } from 'lucide-react-native'
import type { MasterPulseCounts } from '@ihui/shared'
import { FONT_WEIGHTS, ICON_SIZES, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { Button, Tappable, cardSurface } from '@ihui/ui-native'
import type { AppThemeTokens } from '../../theme/tokens'
import { useMasterT } from './master-i18n'

interface MasterTodayBoardProps {
  tk: AppThemeTokens
  pulse?: MasterPulseCounts
  todaySchedule?: number | null
  todayScheduleLoading?: boolean
  /** 刷新今日总账（对齐 Web 右上角刷新钮）；不传就不显示刷新钮 */
  onRefresh?: () => void
  refreshing?: boolean
  /** 有待确认事项时点「待确认」格直接去审批（对齐 Web 首屏一键去确认）；不传则不可点 */
  onOpenApprovals?: () => void
}

export function MasterTodayBoard({
  tk,
  pulse,
  todaySchedule = null,
  todayScheduleLoading = false,
  onRefresh,
  refreshing = false,
  onOpenApprovals,
}: MasterTodayBoardProps) {
  const t = useMasterT()
  const tiles = [
    {
      key: 'active',
      label: t('master.today.active'),
      value: pulse?.active ?? null,
      loading: false,
      color: tk.success.deepText,
      Icon: Activity,
    },
    {
      key: 'pending',
      label: t('master.today.pending'),
      value: pulse?.pending ?? null,
      loading: false,
      color: tk.warning.amberText,
      Icon: ShieldCheck,
    },
    {
      key: 'schedule',
      label: t('master.today.schedule'),
      value: todaySchedule,
      loading: todayScheduleLoading,
      color: tk.text.primary,
      Icon: Clock,
    },
    {
      key: 'failed',
      label: t('master.today.failed'),
      value: pulse?.failed ?? null,
      loading: false,
      color: tk.danger.deepText,
      Icon: AlertTriangle,
    },
  ] as const
  const styles = createStyles(tk)
  return (
    <View style={styles.board} accessibilityLabel={t('master.today.title')}>
      <View style={styles.headRow}>
        <View style={styles.head}>
          <Text style={styles.title}>{t('master.today.title')}</Text>
          <Text style={styles.hint}>{t('master.today.hint')}</Text>
        </View>
        {onRefresh ? (
          <Button
            variant="icon-muted"
            size="icon-xs"
            onPress={() => {
              if (!refreshing) onRefresh()
            }}
            hitSlop={8}
            accessibilityLabel={t('master.today.refreshA11y')}
          >
            <RefreshCw size={ICON_SIZES.md} color={tk.text.secondary} />
          </Button>
        ) : null}
      </View>
      <View style={styles.row}>
        {tiles.slice(0, 2).map((tile) => {
          const actionable =
            tile.key === 'pending' &&
            typeof tile.value === 'number' &&
            tile.value > 0 &&
            !!onOpenApprovals
          const content = (
            <>
              <View style={styles.tileLabelRow}>
                <tile.Icon size={ICON_SIZES.xs} color={tile.color} />
                <Text style={styles.tileLabel} numberOfLines={1}>
                  {tile.label}
                </Text>
              </View>
              <Text style={[styles.tileValue, { color: tile.color }]}>
                {tile.value === null ? (tile.loading ? '…' : '—') : tile.value}
              </Text>
              {actionable ? (
                <Text style={styles.pendingAction}>{t('master.today.pendingAction')}</Text>
              ) : null}
            </>
          )
          return (
            <View key={tile.key} style={styles.tile}>
              {actionable ? (
                <Tappable
                  style={styles.tilePress}
                  onPress={() => {
                    onOpenApprovals?.()
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${tile.label} ${tile.value} ${t('master.today.pendingAction')}`}
                >
                  {content}
                </Tappable>
              ) : (
                content
              )}
            </View>
          )
        })}
      </View>
      <View style={styles.row}>
        {tiles.slice(2).map((tile) => (
          <View key={tile.key} style={styles.tile}>
            <View style={styles.tileLabelRow}>
              <tile.Icon size={ICON_SIZES.xs} color={tile.color} />
              <Text style={styles.tileLabel} numberOfLines={1}>
                {tile.label}
              </Text>
            </View>
            <Text style={[styles.tileValue, { color: tile.color }]}>
              {tile.value === null ? (tile.loading ? '…' : '—') : tile.value}
            </Text>
          </View>
        ))}
      </View>
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    // 独立成卡：与欢迎卡同级，不再嵌在白卡里叠第二层描边。
    board: { ...cardSurface(tk), padding: rnSpacing.md, gap: rnSpacing.sm },
    headRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: rnSpacing.xs,
    },
    head: { flex: 1, gap: rnSpacing['2xs'] },
    title: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    hint: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    // 四格之间留 8dp 呼吸，底色用小件 muted 档区分，不再画四张互相贴边的描边小卡。
    row: { flexDirection: 'row', gap: rnSpacing.sm },
    tile: {
      flex: 1,
      gap: rnSpacing.xs,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.surface.muted,
    },
    tileLabelRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['2xs'] },
    tileLabel: {
      flexShrink: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    tileValue: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    tilePress: { flex: 1, gap: rnSpacing.xs },
    pendingAction: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.warning.amberText,
    },
  })
}
