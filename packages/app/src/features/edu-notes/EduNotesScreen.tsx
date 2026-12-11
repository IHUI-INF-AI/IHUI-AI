// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native'
import { Search, Trash2 } from 'lucide-react-native'
import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import type { TFunction } from '../../types'
import { getTokens, type AppThemeMode, type AppThemeTokens } from '../../theme/tokens'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { GlassPage } from '../../components/GlassPage'

import { Input } from '@ihui/ui-native'
/** 教育域笔记行(与 GET /api/edu/notes 的 list 元素对应) */
export interface EduNoteItem {
  id: string
  title: string
  content: string
  courseName?: string
  createdAt: string
  isPublic?: boolean
}

export interface EduNotesScreenProps {
  t: TFunction
  colorScheme?: AppThemeMode
  query: string
  onQueryChange: (q: string) => void
  notes: EduNoteItem[]
  loading: boolean
  error: string
  /** 未登录:屏内渲染登录提示位(文案由端侧给) */
  authed: boolean
  loginHint: string
  onDelete: (id: string) => void
  deleting: boolean
  onRetry: () => void
  onBack: () => void
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      flex: 1,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    body: { padding: rnSpacing.md, gap: rnSpacing.md, paddingBottom: rnSpacing['2xl'] },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.card,
    },
    searchInput: {
      flex: 1,
      fontSize: rnType.body.size,
      color: tk.text.primary,
      paddingVertical: 0,
    },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.md },
    card: {
      flexGrow: 1,
      flexBasis: '100%',
      gap: rnSpacing.xs,
      padding: rnSpacing.md,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.card,
    },
    cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: rnSpacing.sm },
    cardTitle: {
      flex: 1,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    cardBody: { fontSize: rnType.caption.size, color: tk.text.secondary },
    cardMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: rnSpacing['2xs'],
    },
    metaText: { fontSize: rnType.caption.size, color: tk.text.secondary },
    errorBox: {
      padding: rnSpacing.md,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
    },
    errorText: { fontSize: rnType.caption.size, color: tk.text.secondary },
    hint: { padding: rnSpacing.md },
    hintText: { fontSize: rnType.body.size, color: tk.text.secondary },
  })
}

/**
 * 教育域笔记列表(共享屏)。
 *
 * 承载 web `/edu/notes`:搜索(端侧防抖) → 笔记卡片网格 → 空态/错误/未登录提示。
 * 渲染节奏由屏决定:640/1024 两个断点把卡片按 1/2/3 列排;删除按钮走 onDelete,
 * 端侧负责请求与失效。笔记点击(详情/编辑)在 web 侧暂未开放,保留 onPressNote 槽。
 */
export function EduNotesScreen({
  t,
  colorScheme = 'light',
  query,
  onQueryChange,
  notes,
  loading,
  error,
  authed,
  loginHint,
  onDelete,
  deleting,
  onRetry,
  onBack,
}: EduNotesScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const { width } = useWindowDimensions()
  const columns = width >= 1024 ? 3 : width >= 640 ? 2 : 1
  const basis = columns === 1 ? '100%' : columns === 2 ? '47%' : '31%'
  // 搜索井是容器级描边:聚焦态落在外层盒子上,输入本体不另画一圈(守门 102)。
  const [searchFocused, setSearchFocused] = useState(false)

  return (
    <GlassPage
      style={styles.container}
      header={
        <GlassPage.Header>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('eduNotesPage.title')}</Text>
        </GlassPage.Header>
      }
    >
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View
          style={[styles.searchBox, searchFocused ? { borderColor: tk.text.primary } : undefined]}
        >
          <Search size={15} color={tk.text.secondary} />
          <Input
            plain
            value={query}
            onChangeText={onQueryChange}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            placeholder={t('eduNotesPage.searchPlaceholder')}
            placeholderTextColor={tk.text.secondary}
            style={styles.searchInput}
          />
        </View>

        {!authed ? (
          <View style={styles.hint}>
            <Text style={styles.hintText}>{loginHint}</Text>
          </View>
        ) : loading ? (
          <ScreenSkeleton colorScheme={colorScheme} />
        ) : error ? (
          <TouchableOpacity
            activeOpacity={0.6}
            onPress={onRetry}
            accessibilityRole="button"
            style={styles.errorBox}
          >
            <Text style={styles.errorText}>{error}</Text>
          </TouchableOpacity>
        ) : notes.length === 0 ? (
          <EmptyState title={t('eduNotesPage.empty')} colorScheme={colorScheme} />
        ) : (
          <View style={styles.grid}>
            {notes.map((note) => (
              <View key={note.id} style={[styles.card, { flexBasis: basis }]}>
                <View style={styles.cardHead}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {note.title}
                  </Text>
                  <TouchableOpacity
                    activeOpacity={0.6}
                    onPress={() => onDelete(note.id)}
                    disabled={deleting}
                    accessibilityRole="button"
                    accessibilityLabel={t('common.delete')}
                  >
                    <Trash2 size={14} color={tk.text.secondary} />
                  </TouchableOpacity>
                </View>
                <Text style={styles.cardBody} numberOfLines={3}>
                  {note.content}
                </Text>
                <View style={styles.cardMeta}>
                  <Text style={styles.metaText}>
                    {note.courseName ?? t('eduNotesPage.generalNote')}
                  </Text>
                  <Text style={styles.metaText}>{note.createdAt}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </GlassPage>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
