// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, FlatList, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '@ihui/types'

import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'

import { cardSurface, Tappable, Refreshable } from '@ihui/ui-native'

/** 课程文件行的公共字段(附件 / 资源两种列表项语义相同)。 */
export interface CourseFileRow {
  id: string
  name: string
  size: number
}

export interface CourseFileListBodyProps<T extends CourseFileRow> {
  t: TFunction
  items: T[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  colorScheme?: 'light' | 'dark'
  /** 空态文案词条键 */
  emptyKey: string
  /** 行内说明(类型 + 大小等,由调用方拼好,正文不掺业务文案) */
  metaOf: (item: T) => string
  /** 右侧动作文案词条键 */
  actionKey: string
  /** 本行可打开的地址;只有同时给了 onOpen 才逐行判可点 */
  urlOf?: (item: T) => string | undefined
  /** 打开回调;不传或 urlOf 返回空 ⇒ 动作保持纯展示文案 */
  onOpen?: (item: T) => void
}

/**
 * 课程文件列表正文(附件 / 资源共用) — 错误条 + 骨架 + 分隔线列表 + 右侧动作。
 *
 * 立因(2026-12-13 第 43 笔):`CourseAnnexScreen` 与 `CourseResourceScreen`
 * 行级相似 0.73,除标题/空态两条词条、行内说明文本、动作文案与"是否可点"
 * 之外逐字相同(含 createStyles 整套)。收成一份正文后两者共用同一套排布。
 *
 * 页头与外层由调用方给(各自一条 PageShell),页面级入口仍归屏自己所有。
 */
export function CourseFileListBody<T extends CourseFileRow>({
  t,
  items,
  loading,
  refreshing,
  error,
  onRefresh,
  colorScheme = 'light',
  emptyKey,
  metaOf,
  actionKey,
  urlOf,
  onOpen,
}: CourseFileListBodyProps<T>) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {loading && items.length === 0 ? (
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      ) : (
        <FlatList<T>
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listBody}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={<EmptyState title={t(emptyKey)} colorScheme={colorScheme} />}
          renderItem={({ item }) => {
            const openable = onOpen && urlOf ? urlOf(item) : undefined
            return (
              <View style={styles.card}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {item.name}
                </Text>
                <View style={styles.metaRow}>
                  <Text style={styles.cardMeta}>{metaOf(item)}</Text>
                  {openable ? (
                    <Tappable
                      accessibilityRole="button"
                      onPress={() => onOpen?.(item)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Text style={styles.cardAction}>{t(actionKey)}</Text>
                    </Tappable>
                  ) : (
                    <Text style={styles.cardAction}>{t(actionKey)}</Text>
                  )}
                </View>
              </View>
            )
          }}
        />
      )}
    </>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    error: {
      paddingHorizontal: rnSpacing['sm-loose'],
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
    },
    listBody: { padding: rnSpacing['sm-loose'] },
    separator: { height: rnSpacingFor.cardGap },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
    },
    cardTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    metaRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: rnSpacing.sm,
    },
    cardMeta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    cardAction: {
      fontSize: rnType.body.size,
      color: tk.brand.DEFAULT,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
