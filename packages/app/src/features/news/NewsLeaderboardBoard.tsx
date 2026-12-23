// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-leaderboard-board-rn-20261221

import { useMemo, useState, type ReactNode } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button, OptionChip, Refreshable } from '@ihui/ui-native'
import { openNewsUrl } from './news-open-url'
import { useNewsLeaderboard } from '@ihui/shared/hooks/use-news-leaderboard'
import { useNewsAuthoritativeLeaderboard } from '@ihui/shared/hooks/use-news-authoritative-leaderboard'
import {
  LEADERBOARD_CAPABILITY_ROWS,
  LEADERBOARD_CATEGORY_OPTIONS,
  LEADERBOARD_LLM_SUBCATEGORY_OPTIONS,
  formatLeaderboardContext,
  formatLeaderboardDelta,
  leaderboardCategoryLabel,
  type LeaderboardCategory,
} from '@ihui/shared/news'
import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { createNewsHubStyles } from './news-hub-styles'
import { NewsLeaderboardAuthority } from './NewsLeaderboardAuthority'
import { EmptyState, ErrorState } from '../../components/ScreenStates'

interface Props {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  header?: ReactNode
  onOpenLink?: (url: string) => void
}

type BoardMode = 'overall' | 'authority'

/**
 * RN 版「AI 模型榜」（2026-12-21）：
 * 综合模型榜与九源全球权威榜均以原生组件承载，与 Web 共用共享 Hook 与归一模型。
 */
export function NewsLeaderboardBoard({ t, colorScheme = 'light', header, onOpenLink }: Props) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createNewsHubStyles(tk), [tk])
  const [mode, setMode] = useState<BoardMode>('overall')
  const [category, setCategory] = useState<LeaderboardCategory>('overall')
  const [subcategory, setSubcategory] = useState('general')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const board = useNewsLeaderboard(category, subcategory)
  const authority = useNewsAuthoritativeLeaderboard()

  const refresh = mode === 'overall' ? board.refresh : authority.refresh
  const refreshing =
    mode === 'overall' ? board.isLoading && board.data.length > 0 : authority.isLoading

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<Refreshable refreshing={refreshing} onRefresh={refresh} />}
      showsVerticalScrollIndicator={false}
    >
      {header}
      <View style={styles.hero}>
        <Text style={styles.title}>{t('aiNews.modelCenter.title')}</Text>
        <Text style={styles.desc}>
          {t('aiNews.modelCenter.subtitle')}
        </Text>
        <View style={styles.chipRow}>
          <OptionChip
            selected={mode === 'overall'}
            role="tab"
            variant="soft"
            label={t('aiNews.modelCenter.overall')}
            onPress={() => setMode('overall')}
          />
          <OptionChip
            selected={mode === 'authority'}
            role="tab"
            variant="soft"
            label={t('aiNews.modelCenter.authoritative')}
            onPress={() => setMode('authority')}
          />
        </View>
      </View>

      {mode === 'overall' ? (
        <>
          <View style={styles.chipRow}>
            {LEADERBOARD_CATEGORY_OPTIONS.map((item) => (
              <OptionChip
                key={item.id}
                selected={category === item.id}
                variant="soft"
                label={item.label}
                onPress={() => {
                  setCategory(item.id)
                  setExpandedId(null)
                }}
              />
            ))}
          </View>
          {category === 'llm' ? (
            <View style={styles.chipRow}>
              {LEADERBOARD_LLM_SUBCATEGORY_OPTIONS.map((item) => (
                <OptionChip
                  key={item.id}
                  selected={subcategory === item.id}
                  variant="soft"
                  label={item.label}
                  onPress={() => {
                    setSubcategory(item.id)
                    setExpandedId(null)
                  }}
                />
              ))}
            </View>
          ) : null}
          {board.isLoading && board.data.length === 0 ? (
            <EmptyState dense title={t('aiNews.modelCenter.loading')} colorScheme={colorScheme} />
          ) : null}
          {board.error && board.data.length === 0 ? (
            <ErrorState
              dense
              message={board.error}
              onRetry={board.refresh}
              retryLabel={t('common.retry')}
              colorScheme={colorScheme}
            />
          ) : null}
          {!board.isLoading && !board.error && board.data.length === 0 ? (
            <EmptyState dense title={t('aiNews.modelCenter.emptyCategory')} colorScheme={colorScheme} />
          ) : null}
          {board.data.map((entry, index) => {
            const rank = entry.arenaRank ?? index + 1
            const expanded = expandedId === entry.id
            const deltaText = formatLeaderboardDelta(entry.rankDelta)
            return (
              <View key={entry.id} style={styles.card}>
                <View style={styles.row}>
                  <Text style={styles.rank}>#{rank}</Text>
                  <Text style={styles.cardTitle}>{entry.modelName}</Text>
                  <Text style={styles.score}>
                    {entry.arenaScore !== null ? entry.arenaScore : '—'}
                  </Text>
                </View>
                <Text style={styles.meta}>
                  {entry.vendor} · {leaderboardCategoryLabel(entry.category, entry.subcategory)}
                  {entry.license && entry.license !== '—' ? ` · ${entry.license}` : ''} ·{' '}
                  {t('aiNews.modelCenter.rankLabel')} {deltaText}
                </Text>
                <Text style={styles.body}>
                  {t('aiNews.leaderboard.colContextWindow')}{' '}
                  {entry.contextWindow || formatLeaderboardContext(null)} ·{' '}
                  {t('aiNews.leaderboard.colMaxOutput')} {entry.maxOutput || '—'} ·{' '}
                  {t('aiNews.leaderboard.colInputPrice')} {entry.inputPrice || '—'} ·{' '}
                  {t('aiNews.leaderboard.colOutputPrice')} {entry.outputPrice || '—'}
                </Text>
                {entry.winRate !== null || entry.voteCount !== null ? (
                  <Text style={styles.meta}>
                    {t('aiNews.leaderboard.colWinRate')}{' '}
                    {entry.winRate !== null ? `${(entry.winRate * 100).toFixed(1)}%` : '—'} ·{' '}
                    {t('aiNews.leaderboard.colVoteCount')}{' '}
                    {entry.voteCount !== null ? entry.voteCount.toLocaleString('en-US') : '—'}
                  </Text>
                ) : null}
                {entry.highlight ? <Text style={styles.body}>{entry.highlight}</Text> : null}
                {entry.capabilities ? (
                  <>
                    <Button
                      variant="ghost"
                      size="mini"
                      onPress={() => setExpandedId(expanded ? null : entry.id)}
                    >
                      {expanded ? t('aiNews.modelCenter.collapseCapability') : t('aiNews.modelCenter.expandCapability')}
                    </Button>
                    {expanded
                      ? LEADERBOARD_CAPABILITY_ROWS.map((cap) => {
                          const value = entry.capabilities?.[cap.key] ?? 0
                          const clamped = Math.max(0, Math.min(100, value))
                          return (
                            <View key={cap.key} style={styles.capRow}>
                              <Text style={styles.capLabel}>{cap.label}</Text>
                              <View style={styles.capTrack}>
                                <View style={[styles.capFill, { width: `${clamped}%` }]} />
                              </View>
                              <Text style={styles.capValue}>{value}</Text>
                            </View>
                          )
                        })
                      : null}
                  </>
                ) : null}
              </View>
            )
          })}
        </>
      ) : authority.data ? (
        <NewsLeaderboardAuthority
          t={t}
          styles={styles}
          data={authority.data}
          isLoading={authority.isLoading}
          onRefresh={authority.refresh}
          onOpenLink={(url) => openNewsUrl(url, onOpenLink)}
        />
      ) : authority.isLoading ? (
        <EmptyState dense title={t('aiNews.modelCenter.authorityLoading')} colorScheme={colorScheme} />
      ) : authority.error ? (
        <ErrorState
          dense
          message={authority.error}
          onRetry={authority.refresh}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      ) : (
        <EmptyState dense title={t('aiNews.modelCenter.authorityNoData')} colorScheme={colorScheme} />
      )}
    </ScrollView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
