// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-leaderboard-authority-rn-20261221

import { useState } from 'react'
import { Text, View } from 'react-native'
import { Button, OptionChip, Refreshable } from '@ihui/ui-native'
import type { AiWorldAuthoritativeLeaderboard } from '@ihui/types'
import {
  AUTHORITATIVE_SOURCE_LABELS,
  formatLeaderboardContext,
  formatLeaderboardPrice,
  formatLeaderboardTokens,
} from '@ihui/shared/news'
import type { TFunction } from '../../types'
import type { NewsHubStyles } from './NewsAgentPanels'

type AuthorityView = 'overall' | 'cross' | 'aa' | 'lmarena' | 'openrouter' | 'boards'

const VIEWS: readonly { id: AuthorityView; labelKey: string }[] = [
  { id: 'overall', labelKey: 'aiNews.authority.viewOverall' },
  { id: 'cross', labelKey: 'aiNews.authority.viewCross' },
  { id: 'aa', labelKey: 'aiNews.authority.viewAa' },
  { id: 'lmarena', labelKey: 'aiNews.authority.viewLmArena' },
  { id: 'openrouter', labelKey: 'aiNews.authority.viewOpenRouter' },
  { id: 'boards', labelKey: 'aiNews.authority.viewBoards' },
]

interface Props {
  t: TFunction
  styles: NewsHubStyles
  data: AiWorldAuthoritativeLeaderboard
  isLoading: boolean
  onRefresh: () => void
  onOpenLink: (url: string) => void
}

function formatWhen(value: string | null | undefined): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d)
  } catch {
    return value
  }
}

/** RN 版九源全球权威榜：六个视图都走原生组件，不跳转 Web。 */
export function NewsLeaderboardAuthority({
  t,
  styles,
  data,
  isLoading,
  onRefresh,
  onOpenLink,
}: Props) {
  const [view, setView] = useState<AuthorityView>('overall')
  const main = data.overallAll.filter((row) => row.tier === 'main').slice(0, 30)
  const longtail = data.overallAll.filter((row) => row.tier === 'longtail').slice(0, 12)
  const lmOverall = data.lmarena.overall.slice(0, 20)
  const lmChinese = data.lmarena.chinese.slice(0, 20)

  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.sectionTitle}>{t('aiNews.authority.title')}</Text>
        <Button variant="ghost" size="mini" onPress={onRefresh}>
          {t('aiNews.authority.refreshAction')}
        </Button>
      </View>
      <Text style={styles.desc}>
        {data.subtitle || data.methodology || t('aiNews.authority.fallbackDesc')}
      </Text>
      <Text style={styles.meta}>
        {t('aiNews.authority.updated', {
          date: formatWhen(data.refresh.lastSuccessAt || data.generatedAt),
        })}{' '}
        · {data.refresh.mode === 'auto' ? t('aiNews.authority.syncAuto') : t('aiNews.authority.syncSnapshot')}
        {data.refresh.stale ? t('aiNews.authority.staleSuffix') : ''}
      </Text>
      <View style={styles.chipRow}>
        {VIEWS.map((item) => (
          <OptionChip
            key={item.id}
            selected={view === item.id}
            variant="soft"
            label={t(item.labelKey)}
            onPress={() => setView(item.id)}
          />
        ))}
      </View>
      <Refreshable refreshing={isLoading} onRefresh={onRefresh} />

      {view === 'overall'
        ? [...main, ...longtail].map((row) => (
            <View key={`${row.tier}-${row.key}`} style={styles.codeBlock}>
              <View style={styles.row}>
                <Text style={styles.rank}>#{row.rank}</Text>
                <Text style={styles.cardTitle}>{row.model}</Text>
                <Text style={styles.score}>{row.averagePercentile.toFixed(1)}</Text>
              </View>
              <Text style={styles.meta}>
                {row.vendor} ·{' '}
                {t('aiNews.authority.coverageBoards', { count: row.coverage })} ·{' '}
                {row.tier === 'main'
                  ? t('aiNews.modelCenter.mainTier')
                  : t('aiNews.modelCenter.longtailTier')}
                {row.openWeights ? ` · ${t('aiNews.authority.openWeights')}` : ''}
              </Text>
              <View style={styles.chipRow}>
                {AUTHORITATIVE_SOURCE_LABELS.filter((src) => row.sources[src.id as keyof typeof row.sources]).map(
                  (src) => {
                    const hit = row.sources[src.id as keyof typeof row.sources]
                    return (
                      <View key={src.id} style={styles.badge}>
                        <Text style={styles.badgeText}>
                          {src.label} #{hit?.rank}/{hit?.total}
                        </Text>
                      </View>
                    )
                  },
                )}
              </View>
            </View>
          ))
        : null}

      {view === 'cross'
        ? data.cross.slice(0, 25).map((row) => (
            <View key={row.key} style={styles.codeBlock}>
              <View style={styles.row}>
                <Text style={styles.rank}>#{row.rank}</Text>
                <Text style={styles.cardTitle}>{row.model}</Text>
                <Text style={styles.meta}>{t('aiNews.authority.coverageOfThree', { count: row.coverage })}</Text>
              </View>
              <Text style={styles.meta}>
                {row.vendor}
                {row.cn ? ` · ${t('aiNews.authority.tagCn')}` : ''}
                {row.openWeights ? ` · ${t('aiNews.authority.openWeights')}` : ''}
              </Text>
              <Text style={styles.meta}>
                AA {row.aa ? `#${row.aa.rank}` : '—'} · LMArena {row.lm ? `#${row.lm.rank}` : '—'} ·
                OpenRouter {row.or ? `#${row.or.rank}` : '—'}
              </Text>
            </View>
          ))
        : null}

      {view === 'aa'
        ? data.aa.slice(0, 25).map((row) => (
            <View key={`${row.rank}-${row.model}`} style={styles.codeBlock}>
              <View style={styles.row}>
                <Text style={styles.rank}>#{row.rank}</Text>
                <Text style={styles.cardTitle}>{row.model}</Text>
                <Text style={styles.score}>{row.score.toFixed(1)}</Text>
              </View>
              <Text style={styles.meta}>
                {row.vendor}
                {row.reasoning ? ` · ${t('aiNews.authority.reasoningModel')}` : ''}
                {row.openWeights ? ` · ${t('aiNews.authority.openWeights')}` : ''}
                {row.contextWindow
                  ? ` · ${t('aiNews.authority.colContext')} ${formatLeaderboardContext(row.contextWindow)}`
                  : ''}
              </Text>
              <Text style={styles.meta}>
                {t('aiNews.authority.priceLine', {
                  input: formatLeaderboardPrice(row.inputPrice),
                  output: formatLeaderboardPrice(row.outputPrice),
                })}
              </Text>
            </View>
          ))
        : null}

      {view === 'lmarena' ? (
        <>
          <Text style={styles.sectionTitle}>
            {t('aiNews.authority.lmOverallHeading', {
              models: data.lmarena.overallCount,
              votes: formatLeaderboardTokens(data.lmarena.overallVotes),
            })}
          </Text>
          {lmOverall.map((row) => (
            <View key={`overall-${row.rank}-${row.model}`} style={styles.codeBlock}>
              <View style={styles.row}>
                <Text style={styles.rank}>#{row.rank}</Text>
                <Text style={styles.cardTitle}>{row.model}</Text>
                <Text style={styles.score}>{row.score}</Text>
              </View>
              <Text style={styles.meta}>
                {row.vendor} · {row.license} · ±{row.ci} ·{' '}
                {t('aiNews.modelCenter.authorityVotes', {
                  votes: formatLeaderboardTokens(row.votes),
                })}
              </Text>
            </View>
          ))}
          <Text style={styles.sectionTitle}>{t('aiNews.authority.lmChineseHeading')}</Text>
          {lmChinese.map((row) => (
            <View key={`cn-${row.rank}-${row.model}`} style={styles.codeBlock}>
              <View style={styles.row}>
                <Text style={styles.rank}>#{row.rank}</Text>
                <Text style={styles.cardTitle}>{row.model}</Text>
                <Text style={styles.score}>{row.score}</Text>
              </View>
              <Text style={styles.meta}>
                {row.vendor} · {row.license} · ±{row.ci} ·{' '}
                {t('aiNews.modelCenter.authorityVotes', {
                  votes: formatLeaderboardTokens(row.votes),
                })}
              </Text>
            </View>
          ))}
        </>
      ) : null}

      {view === 'openrouter'
        ? data.openrouter.slice(0, 25).map((row) => (
            <View key={`${row.rank}-${row.slug}`} style={styles.codeBlock}>
              <View style={styles.row}>
                <Text style={styles.rank}>#{row.rank}</Text>
                <Text style={styles.cardTitle}>{row.model}</Text>
                <Text style={styles.score}>{(row.share * 100).toFixed(2)}%</Text>
              </View>
              <Text style={styles.meta}>
                {row.vendor} · {formatLeaderboardTokens(row.tokens)} tokens
                {row.free ? ` · ${t('aiNews.authority.free')}` : ''}
                {row.build ? ` · ${row.build}` : ''}
              </Text>
            </View>
          ))
        : null}

      {view === 'boards' ? (
        <>
          {(data.boards ?? []).slice(0, 12).map((board) => (
            <View key={board.id} style={styles.codeBlock}>
              <View style={styles.row}>
                <Text style={styles.cardTitle}>{board.name}</Text>
                <Button variant="ghost" size="mini" onPress={() => onOpenLink(board.url)}>
                  {t('aiNews.authority.officialSite')}
                </Button>
              </View>
              <Text style={styles.meta}>
                {board.metric} ·{' '}
                {t('aiNews.authority.boardMeta', {
                  count: board.boardSize,
                  date: board.asOf,
                })}
                {board.live
                  ? ` · ${t('aiNews.authority.boardAutoRefresh')}`
                  : ` · ${t('aiNews.authority.boardOfficialSnapshot')}`}
              </Text>
              {board.rows.slice(0, 5).map((row) => (
                <Text key={`${board.id}-${row.rank}`} style={styles.body}>
                  #{row.rank} {row.model}
                  {row.score !== null && row.score !== undefined ? ` · ${row.score}` : ''}
                </Text>
              ))}
            </View>
          ))}
        </>
      ) : null}

      <View style={styles.chipRow}>
        {data.sources.map((source) => (
          <Button
            key={source.id}
            variant="ghost"
            size="mini"
            onPress={() => onOpenLink(source.url)}
          >
            {source.name} ·{' '}
            {t('aiNews.authority.sourceBoardCount', { count: source.boardSize })}
          </Button>
        ))}
      </View>
    </View>
  )
}