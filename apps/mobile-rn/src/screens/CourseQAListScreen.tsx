// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { CourseQAListScreen as SharedCourseQAListScreen, type CourseQAListItem } from '@ihui/rn-app'
import { rnSpacing, rnType } from '@ihui/design-tokens'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { useRefreshOnFocus } from '../hooks'
import { tokens } from '../theme/active-tokens'
import { BottomPops } from '../components/BottomPops'
import { DIALOG_HEIGHT_RATIOS } from '../lib/dialog-geometry'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/** GET /api/edu/qa 行(后端 findAllCommunityPosts 投影的只读消费面) */
interface CommunityPostRow {
  id: string
  title: string
  content?: string | null
  userName: string | null
  replyCount: number
  createdAt: string
}

/**
 * 课程问答列表屏 — mobile-rn 薄 wrapper
 *
 * 仅负责:useI18n / useTheme / useNavigation / fetchApi 数据获取,
 * 把 t/items/loading/refreshing/error/onRefresh/onPressItem/onAsk/onBack/colorScheme
 * 透传给 @ihui/rn-app 共享组件。
 */
export function CourseQAListScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const [items, setItems] = useState<CourseQAListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [contents, setContents] = useState<Record<string, string>>({})
  const [selected, setSelected] = useState<CourseQAListItem | null>(null)

  const load = useCallback(async () => {
    setError('')
    try {
      const res = await fetchApi<{ list: CommunityPostRow[] }>('/api/edu/qa')
      if (!res.success) throw new Error()
      // 键名投影:后端行字段 title/userName/replyCount → 契约 question/asker/answerCount
      const rows = res.data?.list ?? []
      setItems(
        rows.map((row) => ({
          id: row.id,
          question: row.title,
          asker: row.userName ?? '',
          answerCount: row.replyCount,
          createdAt: row.createdAt,
        })),
      )
      setContents(
        Object.fromEntries(rows.map((row) => [row.id, (row.content ?? '').trim()])),
      )
    } catch {
      setError(t('courseQAList.loadFailed'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  // 从提问页返回后自动重取，刚提交的问题无需手动下拉才出现
  useRefreshOnFocus(load)

  const onRefresh = useCallback(() => {
    setRefreshing(true)
    void load()
  }, [load])

  const selectedContent =
    selected && contents[selected.id] && contents[selected.id] !== selected.question
      ? contents[selected.id]
      : ''

  return (
    <>
      <SharedCourseQAListScreen
        t={t}
        items={items}
        loading={loading}
        refreshing={refreshing}
        error={error}
        onRefresh={onRefresh}
        onPressItem={setSelected}
        onAsk={() => navigation.navigate('CourseQAAsk')}
        onBack={() => navigation.goBack()}
        colorScheme={resolvedTheme}
      />
      <BottomPops
        visible={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.question ?? t('courseQAList.title')}
        heightRatio={DIALOG_HEIGHT_RATIOS.standard}
      >
        <View style={styles.detailBody}>
          {selectedContent ? (
            <Text style={styles.detailContent} selectable>
              {selectedContent}
            </Text>
          ) : null}
          <Text style={styles.detailMeta}>
            {t('courseQAList.asker')}: {selected?.asker || '-'} · {t('courseQAList.answers')}:{' '}
            {selected?.answerCount ?? 0}
          </Text>
          <Text style={styles.detailTime}>{selected?.createdAt ?? ''}</Text>
        </View>
      </BottomPops>
    </>
  )
}

const styles = StyleSheet.create({
  detailBody: {
    paddingHorizontal: rnSpacing.lg,
    paddingBottom: rnSpacing.xl,
  },
  detailContent: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.text.primary,
  },
  detailMeta: {
    marginTop: rnSpacing.md,
    fontSize: rnType.bodySm.size,
    color: tokens.text.secondary,
  },
  detailTime: {
    marginTop: rnSpacing.xs,
    fontSize: rnType.caption.size,
    color: tokens.text.medium,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
