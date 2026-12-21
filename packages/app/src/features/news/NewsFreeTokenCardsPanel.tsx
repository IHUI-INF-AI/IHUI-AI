// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-free-token-cards-panel-20261222

import { useMemo } from 'react'
import { Text, View } from 'react-native'
import type { FreeTokenCard, FreeTokenCardLevel } from '@ihui/api-client'
import { getTokens } from '../../theme/tokens'
import { createNewsFreeTokenCardsStyles } from './news-free-token-cards-styles'
import {
  FREE_TOKEN_LEVEL_LABELS,
  formatFreeTokenYuan,
  summarizeFreeTokenCards,
} from './news-free-tokens-utils'

interface Props {
  cards: FreeTokenCard[] | null
  loading: boolean
  colorScheme?: 'light' | 'dark'
}

function levelTextStyle(
  level: FreeTokenCardLevel,
  styles: ReturnType<typeof createNewsFreeTokenCardsStyles>,
) {
  if (level === 'lit') return styles.levelLit
  if (level === 'blue') return styles.levelBlue
  if (level === 'gold') return styles.levelGold
  if (level === 'rainbow') return styles.levelRainbow
  return null
}

function levelCardStyle(
  level: FreeTokenCardLevel,
  styles: ReturnType<typeof createNewsFreeTokenCardsStyles>,
) {
  if (level === 'lit') return styles.cardLit
  if (level === 'blue') return styles.cardBlue
  if (level === 'gold' || level === 'rainbow') return styles.cardGold
  return null
}

/** RN 版「我的额度卡册」：领一次点亮一张，活动结束盖绝版章，和 Web 卡册同一份接口与文案口径。 */
export function NewsFreeTokenCardsPanel({ cards, loading, colorScheme = 'light' }: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createNewsFreeTokenCardsStyles(tk), [tk])
  const stats = useMemo(() => summarizeFreeTokenCards(cards ?? []), [cards])

  if (cards === null && !loading) return null

  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <Text style={styles.title}>我的额度卡册</Text>
        <Text style={styles.sub}>
          领一次点亮一张，攒够次数升级；活动结束的那张会盖绝版章，留在册子里当纪念。
        </Text>
      </View>

      {cards && cards.length > 0 ? (
        <View style={styles.stats}>
          <Text style={styles.stat}>共 {stats.total} 张</Text>
          {stats.rainbow > 0 ? (
            <Text style={[styles.stat, styles.statRainbow]}>闪 {stats.rainbow}</Text>
          ) : null}
          {stats.gold > 0 ? (
            <Text style={[styles.stat, styles.statGold]}>金 {stats.gold}</Text>
          ) : null}
          {stats.blue > 0 ? (
            <Text style={[styles.stat, styles.statBlue]}>蓝 {stats.blue}</Text>
          ) : null}
          {stats.ended > 0 ? <Text style={styles.stat}>绝版 {stats.ended}</Text> : null}
        </View>
      ) : null}

      {loading && !cards ? <Text style={styles.stateText}>正在加载卡册…</Text> : null}

      {cards && cards.length === 0 ? (
        <Text style={styles.stateText}>还没点亮任何一张。上面挑一个领，回来就多一张卡。</Text>
      ) : null}

      {cards && cards.length > 0 ? (
        <View style={styles.grid}>
          {cards.map((card) => (
            <View
              key={card.id}
              style={[
                styles.card,
                levelCardStyle(card.level, styles),
                card.ended && styles.cardEnded,
              ]}
            >
              <Text style={styles.provider} numberOfLines={1}>
                {card.provider}
              </Text>
              <Text style={styles.cardTitle} numberOfLines={2}>
                {card.title}
              </Text>
              <View style={styles.cardFooter}>
                <Text style={styles.amount} numberOfLines={1}>
                  {card.amountCents > 0
                    ? `¥${formatFreeTokenYuan(card.amountCents)}`
                    : card.amountText || '—'}
                </Text>
                <Text style={[styles.level, levelTextStyle(card.level, styles)]}>
                  {FREE_TOKEN_LEVEL_LABELS[card.level]}
                </Text>
              </View>
              {card.streakCount > 1 ? (
                <Text style={styles.streak}>已领 {card.streakCount} 次</Text>
              ) : null}
              {card.ended ? (
                <View style={styles.endedTag}>
                  <Text style={styles.endedText}>绝版</Text>
                </View>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  )
}
