// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * FullRankingList 完整排名列表 (mobile-rn 端)
 *
 * 渲染一个完整的排名榜单。每行左中右结构:
 * 排名徽章(前三名 brand/warning/default 圆形徽章 + 白字) + 涨跌波动(↑涨红/↓跌绿)
 * + 头像(首字符占位,或原版 field1 图标) + 名称/公司 + 关注度(万格式化) + 数值。
 *
 * 历史项目对位:
 * - Ai-WXMiniVue/src/components/FullRankingList.vue(列表渲染逻辑)
 *   · 原版字段:ranking(排名)/rankingUndulation(涨跌图标)/rankingUndulationNum(涨跌数值)
 *     field1(项图标)/name(名称)/company(公司)/undulation(热度图标)/undulationNum(热度)
 *     attention(关注度)
 *
 * 字段契约:保留 mobile-rn 既有 rank/nickname/value/avatarInitial,同时对齐原版可选字段
 * (name/company/field1/attention/rankingUndulation/rankingUndulationNum/undulation/undulationNum),
 * 展示名取 name ?? nickname,头像优先 field1 图标、回退首字符。
 *
 * 颜色全部走 theme/active-tokens 的主题 token,涨红(danger)/跌绿(success),禁用 purple/indigo。
 * 系统字体,无 any,精确类型。
 */
import { tokens } from '../theme/active-tokens'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import type { ListRenderItem } from 'react-native'

import { AppImage, Tappable } from '@ihui/ui-native'
import { avatarInitial } from '@ihui/shared'
import { FONT_WEIGHTS, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { useI18n } from '../i18n'

export interface FullRankingItem {
  id: string
  /** 排名(1 起,前三名彩色徽章) */
  rank: number
  /** 名称/昵称(展示名;对齐原版 name,保留 nickname 兼容) */
  nickname: string
  /** 数值(积分等,与 valueLabel 配对展示) */
  value: number
  /** 头像占位首字符(无 field1 图标时回退) */
  avatarInitial?: string

  // ===== 对齐原版 FullRankingList.vue 字段(可选) =====
  /** 名称(原版 name;优先于 nickname 展示) */
  name?: string
  /** 公司名称(原版 company) */
  company?: string
  /** 排名涨跌图标(原版 rankingUndulation;提供时替代 ↑/↓ 文本箭头) */
  rankingUndulation?: string
  /** 排名涨跌数值(原版 rankingUndulationNum;>0 涨红 <0 跌绿 =0 平) */
  rankingUndulationNum?: number
  /** 项图标 URL(原版 field1;优先于首字符头像展示) */
  field1?: string
  /** 热度图标(原版 undulation,预留) */
  undulation?: string
  /** 热度数值(原版 undulationNum,预留) */
  undulationNum?: number
  /** 关注度(原版 attention;>=10000 显示为 1.2万) */
  attention?: number
}

export interface FullRankingListProps {
  items: FullRankingItem[]
  onPress?: (id: string) => void
  valueLabel?: string
}

/** 昵称为空时回退占位 */
const ANONYMOUS_LABEL_KEY = 'ranking.anonShort'

/** 取昵称首字符作为头像占位(判据唯一实现 = 共享层 avatarInitial,跳过「[」这类符号前缀) */
function deriveInitial(nickname: string, fallback: string | undefined): string {
  if (fallback && fallback.length > 0) return avatarInitial(fallback)
  return avatarInitial(nickname)
}

/** 关注度万格式化:>=10000 → 1.2万,其余原值(对齐原版 formatAttention) */
function formatAttention(
  value: number,
  t: (k: string, v?: Record<string, string | number>) => string,
): string {
  if (value >= 10000) {
    let v = (value / 10000).toFixed(1)
    if (v.endsWith('.0')) v = v.slice(0, -2)
    return t('ranking.wanSuffix', { v })
  }
  return String(value)
}

/** 前三名 / 四名之后:彩色 vs 浅色徽章 */
interface RankBadgeStyle {
  backgroundColor: string
  color: string
}

function rankBadgeStyle(rank: number): RankBadgeStyle {
  if (rank === 1) {
    return { backgroundColor: tokens.brand.cta, color: tokens.brand.ctaForeground }
  }
  if (rank === 2) {
    return { backgroundColor: tokens.warning.DEFAULT, color: tokens.surface.light }
  }
  if (rank === 3) {
    return { backgroundColor: tokens.text.secondary, color: tokens.surface.light }
  }
  return { backgroundColor: tokens.surface.card, color: tokens.text.secondary }
}

/** 涨跌波动:有图标用图标,否则 ↑涨红/↓跌绿/—平,附涨跌数值 */
function RankChange({
  icon,
  num,
}: {
  icon: string | undefined
  num: number | undefined
}): React.ReactElement | null {
  if (num === undefined) return null
  const flat = num === 0
  const up = num > 0
  const color = flat ? tokens.text.secondary : up ? tokens.danger.DEFAULT : tokens.success.deep
  return (
    <View style={styles.rankChange}>
      {icon ? (
        <AppImage source={{ uri: icon }} style={styles.rankChangeIcon} />
      ) : (
        <Text style={[styles.rankChangeArrow, { color }]}>{flat ? '—' : up ? '↑' : '↓'}</Text>
      )}
      {!flat ? <Text style={[styles.rankChangeNum, { color }]}>{Math.abs(num)}</Text> : null}
    </View>
  )
}

function Row({
  item,
  onPress,
  valueLabel,
}: {
  item: FullRankingItem
  onPress: ((id: string) => void) | undefined
  /** 数值单位标签(已由父级解析的展示文案;缺省由 Row 取 t('ranking.pointsUnit')) */
  valueLabel?: string
}): React.ReactElement {
  const { t } = useI18n()
  const badge = rankBadgeStyle(item.rank)
  const initial = deriveInitial(item.nickname, item.avatarInitial)
  const displayName = item.name ?? item.nickname
  const pressable = onPress !== undefined
  const handlePress = pressable ? () => onPress(item.id) : undefined
  return (
    <Tappable style={styles.row} onPress={handlePress} disabled={!pressable}>
      {/* 排名 + 涨跌波动 */}
      <View style={styles.rankCol}>
        <View style={[styles.rankBadge, { backgroundColor: badge.backgroundColor }]}>
          <Text style={[styles.rankText, { color: badge.color }]}>{item.rank}</Text>
        </View>
        <RankChange icon={item.rankingUndulation} num={item.rankingUndulationNum} />
      </View>

      {/* 图标(原版 field1)或首字符头像 */}
      {item.field1 ? (
        <AppImage source={{ uri: item.field1 }} style={styles.avatar} resizeMode="cover" />
      ) : (
        <View style={[styles.avatar, styles.avatarPlaceholder]}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
      )}

      {/* 名称 + 公司 */}
      <View style={styles.detailCol}>
        <Text style={styles.name} numberOfLines={1}>
          {displayName || t(ANONYMOUS_LABEL_KEY)}
        </Text>
        {item.company ? (
          <Text style={styles.company} numberOfLines={1}>
            {item.company}
          </Text>
        ) : null}
      </View>

      {/* 关注度(万格式化) */}
      {item.attention !== undefined ? (
        <View style={styles.attentionCol}>
          <Text style={styles.attentionValue}>{formatAttention(item.attention, t)}</Text>
          <Text style={styles.attentionLabel}>{t('ranking.attention')}</Text>
        </View>
      ) : null}

      {/* 数值(积分等) */}
      <View style={styles.valueWrap}>
        <Text style={styles.valueText}>{item.value}</Text>
        <Text style={styles.valueLabel}>{valueLabel ?? t('ranking.pointsUnit')}</Text>
      </View>
    </Tappable>
  )
}

export default function FullRankingList({
  items,
  onPress,
  valueLabel,
}: FullRankingListProps): React.ReactElement {
  const renderItem: ListRenderItem<FullRankingItem> = ({ item }) => (
    <Row item={item} onPress={onPress} valueLabel={valueLabel} />
  )
  return (
    <View style={styles.container}>
      <FlatList<FullRankingItem>
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ItemSeparatorComponent={Separator}
        contentContainerStyle={styles.listBody}
        scrollEnabled={false}
      />
    </View>
  )
}

function Separator(): React.ReactElement {
  return <View style={styles.separator} />
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: tokens.surface.card,
    borderWidth: 1,
    borderColor: tokens.stroke.subtle,
    borderRadius: rnRadiusFor.panel,
    padding: rnSpacing.xs,
  },
  listBody: {
    paddingVertical: rnSpacing.none,
  },
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rnSpacing.xs,
  },
  separator: {
    height: 4,
  },
  rankCol: {
    width: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: rnSpacing['xs-loose'],
  },
  rankBadge: {
    width: 24,
    height: 24,
    borderRadius: rnRadiusFor.panel,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: {
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.bold,
  },
  rankChange: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: rnSpacing['2xs'],
  },
  rankChangeIcon: {
    width: 10,
    height: 10,
  },
  rankChangeArrow: {
    fontSize: rnType.caption.size,
    fontWeight: FONT_WEIGHTS.bold,
    lineHeight: rnType.badge.lineHeight,
  },
  rankChangeNum: {
    fontSize: rnType.caption.size,
    fontWeight: FONT_WEIGHTS.semibold,
    lineHeight: rnType.badge.lineHeight,
    marginLeft: rnSpacing['2xs'],
  },
  avatar: {
    width: 40,
    height: 44,
    borderRadius: rnRadiusFor.panel,
    marginHorizontal: rnSpacing['sm-loose'],
  },
  avatarPlaceholder: {
    backgroundColor: tokens.stroke.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.secondary,
  },
  detailCol: {
    flex: 1,
    justifyContent: 'center',
  },
  name: {
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  company: {
    fontSize: rnType.label.size,
    color: tokens.text.secondary,
    marginTop: rnSpacing['2xs'],
  },
  attentionCol: {
    alignItems: 'center',
    marginLeft: rnSpacing.sm,
    minWidth: 48,
  },
  attentionValue: {
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  attentionLabel: {
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
    marginTop: rnSpacing['2xs'],
  },
  valueWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginLeft: rnSpacing.sm,
  },
  valueText: {
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.text.primary,
  },
  valueLabel: {
    fontSize: rnType.label.size,
    color: tokens.text.secondary,
    marginLeft: rnSpacing['2xs'],
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
