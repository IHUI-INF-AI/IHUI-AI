// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * VideoTasksScreen — 原生即梦视频任务列表。
 *
 * 与 Web `/ai-generation/video-tasks` 同取 GET /api/ai/jimeng4/video/tasks，
 * 支持分页、状态、结果链接；不再走 WebView。
 */

import { useCallback, useEffect, useState } from 'react'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnType,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Button, Loading, openExternal } from '@ihui/ui-native'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, BackChevron, PageShell, ErrorState } from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface VideoTask {
  id: number
  taskId: string
  status: string
  prompt?: string | null
  result?: string | null
  createdAt: string
}

const STATUS_LABEL: Record<string, string> = {
  pending: '排队中',
  processing: '生成中',
  running: '生成中',
  success: '已完成',
  failed: '失败',
}

const PAGE_SIZE = 20

function extractVideoUrl(result?: string | null): string | null {
  if (!result) return null
  try {
    const parsed = JSON.parse(result) as Record<string, unknown>
    const data = (parsed.data ?? parsed) as Record<string, unknown>
    const candidates = [data.video_url, data.videoUrl, data.url, data.output, data.result_url]
    const found = candidates.find((v) => typeof v === 'string' && /^https?:\/\//i.test(v))
    return typeof found === 'string' ? found : null
  } catch {
    return /^https?:\/\//i.test(result) ? result : null
  }
}

function dateText(value: string): string {
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleString('zh-CN')
}

export function VideoTasksScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const [items, setItems] = useState<VideoTask[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async (targetPage: number) => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchApi<{ list?: VideoTask[]; total?: number }>(
        `/api/ai/jimeng4/video/tasks?page=${targetPage}&pageSize=${PAGE_SIZE}`,
      )
      if (!res.success) throw new Error(res.error || '视频任务加载失败')
      setItems(res.data?.list ?? [])
      setTotal(res.data?.total ?? 0)
      setPage(targetPage)
    } catch (e) {
      setError(e instanceof Error ? e.message : '视频任务加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(1)
  }, [load])

  const tk = tokens
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <PageShell
      style={styles.shell}
      colorScheme={resolvedTheme}
      header={
        <PageShell.Header colorScheme={resolvedTheme}>
          <BackChevron
            colorScheme={resolvedTheme}
            onPress={() => navigation.goBack()}
            label="视频任务"
          />
          <Text style={[styles.title, { color: tk.text.primary }]}>视频任务</Text>
          <Text style={[styles.subtitle, { color: tk.text.secondary }]}>
            共 {total} 条即梦视频生成记录
          </Text>
        </PageShell.Header>
      }
    >
      {loading ? (
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tk.text.primary} />
          <Text style={[styles.hint, { color: tk.text.secondary }]}>正在加载视频任务…</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}

          ListHeaderComponent={
            <BrandHero
              colorScheme={resolvedTheme}
              eyebrow="IHUI AI"
              title={'视频任务'}
              style={{ marginBottom: rnSpacing.sm }}
            />
          }
          ListEmptyComponent={
            error ? (
              <ErrorState
                colorScheme={resolvedTheme}
                dense
                message={error}
                onRetry={() => void load(1)}
              />
            ) : (
              <Text style={[styles.hint, { color: tk.text.secondary }]}>还没有视频生成任务</Text>
            )
          }
          renderItem={({ item }) => {
            const videoUrl = item.status === 'success' ? extractVideoUrl(item.result) : null
            return (
              <View
                style={[
                  styles.card,
                  {
                    borderWidth: STROKE_WIDTH.base,
                    backgroundColor: tk.surface.card,
                    borderColor: tk.stroke.subtle,
                  },
                ]}
              >
                <View style={styles.row}>
                  <Text style={[styles.prompt, { color: tk.text.primary }]} numberOfLines={3}>
                    {item.prompt || '（无提示词）'}
                  </Text>
                  <Text style={[styles.status, { color: tk.text.secondary }]}>
                    {STATUS_LABEL[item.status] ?? item.status}
                  </Text>
                </View>
                <Text style={[styles.detail, { color: tk.text.secondary }]} numberOfLines={1}>
                  任务 ID：{item.taskId}
                </Text>
                <Text style={[styles.detail, { color: tk.text.secondary }]}>
                  {dateText(item.createdAt)}
                </Text>
                {videoUrl ? (
                  <Button variant="ghost" size="mini" onPress={() => void openExternal(videoUrl)}>
                    查看视频
                  </Button>
                ) : item.status === 'success' ? (
                  <Text style={[styles.detail, { color: tk.text.secondary }]}>
                    已完成，但未解析到视频地址
                  </Text>
                ) : null}
              </View>
            )
          }}
          ListFooterComponent={
            pages > 1 ? (
              <View style={styles.pager}>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={page <= 1}
                  onPress={() => void load(page - 1)}
                >
                  上一页
                </Button>
                <Text style={[styles.detail, { color: tk.text.secondary }]}>
                  {page} / {pages}
                </Text>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={page >= pages}
                  onPress={() => void load(page + 1)}
                >
                  下一页
                </Button>
              </View>
            ) : null
          }
        />
      )}
    </PageShell>
  )
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  head: { paddingHorizontal: rnSpacing.lg, paddingBottom: rnSpacing.sm, gap: rnSpacing.xs },
  title: {
    fontSize: rnType.headline.size,
    lineHeight: rnType.headline.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  subtitle: { fontSize: rnType.label.size },
  list: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing['sm-loose'],
  },
  card: {
    borderRadius: rnRadiusFor.card,
    padding: rnSpacing['md-loose'],
    gap: rnSpacing['xs-loose'],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
  },
  prompt: {
    flex: 1,
    fontSize: rnType.strong.size,
    fontWeight: FONT_WEIGHTS.semibold,
    lineHeight: rnType.strong.lineHeight,
  },
  status: { fontSize: rnType.label.size },
  detail: { fontSize: rnType.label.size, lineHeight: rnType.label.lineHeight },
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: rnSpacing.md,
  },
  hint: {
    fontSize: rnType.body.size,
    textAlign: 'center',
    lineHeight: rnType.body.lineHeight,
    paddingTop: rnSpacing['2xl'],
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: rnSpacing['sm-loose'] },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
