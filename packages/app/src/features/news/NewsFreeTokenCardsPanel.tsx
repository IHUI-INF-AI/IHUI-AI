// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-free-token-cards-panel-20261222

import { useMemo } from 'react'
import { Text, View } from 'react-native'
import type { FreeTokenCard, FreeTokenCardLevel } from '@ihui/api-client'
import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { createNewsFreeTokenCardsStyles } from './news-free-token-cards-styles'
import { EmptyState } from '../../components/ScreenStates'
import {
  FREE_TOKEN_LEVEL_LABEL_KEYS,
  formatFreeTokenYuan,
  summarizeFreeTokenCards,
} from './news-free-tokens-utils'

interface Props {
  t: TFunction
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
export function NewsFreeTokenCardsPanel({ t, cards, loading, colorScheme = 'light' }: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createNewsFreeTokenCardsStyles(tk), [tk])
  const stats = useMemo(() => summarizeFreeTokenCards(cards ?? []), [cards])

  if (cards === null && !loading) return null

  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <Text style={styles.title}>{t('aiNews.freeTokens.cards.title')}</Text>
        <Text style={styles.sub}>
          {t('aiNews.freeTokens.cards.desc')}
        </Text>
      </View>

      {cards && cards.length > 0 ? (
        <View style={styles.stats}>
          <Text style={styles.stat}>{t('aiNews.freeTokens.cards.total', { count: stats.total })}</Text>
          {stats.rainbow > 0 ? (
            <Text style={[styles.stat, styles.statRainbow]}>{t('aiNews.freeTokens.cards.rainbow', { count: stats.rainbow })}</Text>
          ) : null}
          {stats.gold > 0 ? (
            <Text style={[styles.stat, styles.statGold]}>{t('aiNews.freeTokens.cards.gold', { count: stats.gold })}</Text>
          ) : null}
          {stats.blue > 0 ? (
            <Text style={[styles.stat, styles.statBlue]}>{t('aiNews.freeTokens.cards.blue', { count: stats.blue })}</Text>
          ) : null}
          {stats.ended > 0 ? <Text style={styles.stat}>{t('aiNews.freeTokens.cards.ended', { count: stats.ended })}</Text> : null}
        </View>
      ) : null}

      {loading && !cards ? (
        <EmptyState dense title={t('aiNews.freeTokens.cards.loading')} colorScheme={colorScheme} />
      ) : null}

      {cards && cards.length === 0 ? (
        <EmptyState dense title={t('aiNews.freeTokens.cards.empty')} colorScheme={colorScheme} />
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
                  {t(FREE_TOKEN_LEVEL_LABEL_KEYS[card.level])}
                </Text>
              </View>
              {card.streakCount > 1 ? (
                <Text style={styles.streak}>{t('aiNews.freeTokens.cards.streak', { count: card.streakCount })}</Text>
              ) : null}
              {card.ended ? (
                <View style={styles.endedTag}>
                  <Text style={styles.endedText}>{t('aiNews.freeTokens.cards.endedBadge')}</Text>
                </View>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
