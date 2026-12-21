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
import type { NewsHubStyles } from './NewsAgentPanels'

type AuthorityView = 'overall' | 'cross' | 'aa' | 'lmarena' | 'openrouter' | 'boards'

const VIEWS: readonly { id: AuthorityView; label: string }[] = [
  { id: 'overall', label: '全源总榜' },
  { id: 'cross', label: '跨榜综合' },
  { id: 'aa', label: 'AA' },
  { id: 'lmarena', label: 'LMArena' },
  { id: 'openrouter', label: 'OpenRouter' },
  { id: 'boards', label: '平台榜' },
]

interface Props {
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
        <Text style={styles.sectionTitle}>九源全球权威模型榜</Text>
        <Button variant="ghost" size="mini" onPress={onRefresh}>
          刷新
        </Button>
      </View>
      <Text style={styles.desc}>
        {data.subtitle || data.methodology || '聚合九家官方榜单，按覆盖度与百分位等权计算。'}
      </Text>
      <Text style={styles.meta}>
        更新 {formatWhen(data.refresh.lastSuccessAt || data.generatedAt)} ·{' '}
        {data.refresh.mode === 'auto' ? '自动刷新' : '兜底快照'}
        {data.refresh.stale ? ' · 已过期' : ''}
      </Text>
      <View style={styles.chipRow}>
        {VIEWS.map((item) => (
          <OptionChip
            key={item.id}
            selected={view === item.id}
            variant="soft"
            label={item.label}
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
                {row.vendor} · 覆盖 {row.coverage} 榜 · {row.tier === 'main' ? '主榜' : '长尾参考'}
                {row.openWeights ? ' · 开放权重' : ''}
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
                <Text style={styles.meta}>覆盖 {row.coverage}/3</Text>
              </View>
              <Text style={styles.meta}>
                {row.vendor}
                {row.cn ? ' · 国产' : ''}
                {row.openWeights ? ' · 开放权重' : ''}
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
                {row.reasoning ? ' · 推理模型' : ''}
                {row.openWeights ? ' · 开放权重' : ''}
                {row.contextWindow ? ` · 上下文 ${formatLeaderboardContext(row.contextWindow)}` : ''}
              </Text>
              <Text style={styles.meta}>
                输入 {formatLeaderboardPrice(row.inputPrice)} · 输出{' '}
                {formatLeaderboardPrice(row.outputPrice)} / 百万 tokens
              </Text>
            </View>
          ))
        : null}

      {view === 'lmarena' ? (
        <>
          <Text style={styles.sectionTitle}>
            LMArena 总榜 · {data.lmarena.overallCount} 模型 / {formatLeaderboardTokens(data.lmarena.overallVotes)} 票
          </Text>
          {lmOverall.map((row) => (
            <View key={`overall-${row.rank}-${row.model}`} style={styles.codeBlock}>
              <View style={styles.row}>
                <Text style={styles.rank}>#{row.rank}</Text>
                <Text style={styles.cardTitle}>{row.model}</Text>
                <Text style={styles.score}>{row.score}</Text>
              </View>
              <Text style={styles.meta}>
                {row.vendor} · {row.license} · ±{row.ci} · {formatLeaderboardTokens(row.votes)} 票
              </Text>
            </View>
          ))}
          <Text style={styles.sectionTitle}>LMArena 中文榜</Text>
          {lmChinese.map((row) => (
            <View key={`cn-${row.rank}-${row.model}`} style={styles.codeBlock}>
              <View style={styles.row}>
                <Text style={styles.rank}>#{row.rank}</Text>
                <Text style={styles.cardTitle}>{row.model}</Text>
                <Text style={styles.score}>{row.score}</Text>
              </View>
              <Text style={styles.meta}>
                {row.vendor} · {row.license} · ±{row.ci} · {formatLeaderboardTokens(row.votes)} 票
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
                {row.free ? ' · 免费' : ''}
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
                  官网
                </Button>
              </View>
              <Text style={styles.meta}>
                {board.metric} · 共 {board.boardSize} 条 · 截至 {board.asOf}
                {board.live ? ' · 可自动刷新' : ' · 官方快照'}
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
            {source.name} · {source.boardSize} 条
          </Button>
        ))}
      </View>
    </View>
  )
}