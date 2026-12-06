// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated,
  Easing,
  Keyboard,
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
} from 'react-native'
import { Search, SearchX, X } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { SearchScreenItem, SearchScreenProps } from '../../types'
import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { SearchInput } from '../../components/SearchInput'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { GlassHeader } from '../../components/GlassHeader'

/** 搜索输入收起时高度为 0；展开后 = 输入井 48 + 与结果列表的 16 间距。 */
const SEARCH_FIELD_HEIGHT = 48
const SEARCH_REVEAL_HEIGHT = SEARCH_FIELD_HEIGHT + rnSpacing.lg

/** 搜索共享屏 — props 注入式跨端组件 */
export type { SearchScreenItem, SearchScreenProps }

const SEARCH_TYPE_KEYS: Record<SearchScreenItem['type'], string> = {
  course: 'search.type.course',
  article: 'search.type.article',
  post: 'search.type.post',
  note: 'search.type.note',
  agent: 'search.type.agent',
}

export function SearchScreen({
  t,
  keyword,
  results,
  loading,
  error,
  searched,
  onKeywordChange,
  onSearch,
  onPressItem,
  onBack,
  colorScheme = 'light',
}: SearchScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [searchMounted, setSearchMounted] = useState(false)
  const [searchOpened, setSearchOpened] = useState(false)
  const [searchSession, setSearchSession] = useState(0)
  const reveal = useRef(new Animated.Value(0)).current

  const showDiscover = !loading && !error && !searched && results.length === 0

  useEffect(() => () => reveal.stopAnimation(), [reveal])

  const toggleSearch = (): void => {
    reveal.stopAnimation()
    if (searchOpened) {
      setSearchOpened(false)
      Keyboard.dismiss()
      Animated.timing(reveal, {
        toValue: 0,
        duration: 180,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: false,
      }).start(({ finished }) => {
        if (finished) setSearchMounted(false)
      })
      return
    }
    setSearchSession((n) => n + 1)
    setSearchMounted(true)
    setSearchOpened(true)
    Animated.timing(reveal, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start()
  }

  return (
    <View style={styles.container}>
      <GlassHeader style={styles.header}>
        <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
        <Text style={styles.title}>{t('common.search')}</Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={searchOpened ? t('common.close') : t('common.search')}
          accessibilityState={{ expanded: searchOpened }}
          onPress={toggleSearch}
          style={[
            styles.searchToggle,
            searchOpened ? { backgroundColor: tk.brandAccent.light } : null,
          ]}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          {searchOpened ? (
            <X size={20} color={tk.brandAccent.deep} />
          ) : (
            <Search size={20} color={tk.text.secondary} />
          )}
        </TouchableOpacity>
      </GlassHeader>

      {searchMounted ? (
        <Animated.View
          style={[
            styles.searchReveal,
            {
              height: reveal.interpolate({
                inputRange: [0, 1],
                outputRange: [0, SEARCH_REVEAL_HEIGHT],
              }),
              opacity: reveal,
              transform: [
                {
                  translateY: reveal.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-SEARCH_REVEAL_HEIGHT, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.searchRow}>
            <SearchInput
              key={searchSession}
              value={keyword}
              onChangeText={onKeywordChange}
              placeholder={t('search.placeholder')}
              onSubmit={onSearch}
              autoFocus={searchOpened}
              voiceEnabled={false}
              colorScheme={colorScheme}
              containerStyle={styles.searchField}
            />
          </View>
        </Animated.View>
      ) : null}

      {searchOpened &&
      !loading &&
      !error &&
      !searched &&
      results.length === 0 &&
      !keyword.trim() ? (
        <Animated.Text style={[styles.searchHint, { opacity: reveal }]}>
          {t('search.startTyping')}
        </Animated.Text>
      ) : null}

      {loading ? <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {!loading && searched && results.length === 0 ? (
        <EmptyState
          icon={<SearchX size={28} color={tk.text.secondary} />}
          title={t('search.empty')}
          colorScheme={colorScheme}
        />
      ) : null}

      {showDiscover ? (
        <Animated.View
          style={[
            styles.discover,
            {
              opacity: reveal.interpolate({
                inputRange: [0, 0.45, 1],
                outputRange: [1, 0, 0],
              }),
            },
          ]}
        >
          <View style={styles.discoverIcon}>
            <Search size={30} color={tk.brandAccent.deep} />
          </View>
          <Text style={styles.discoverHint}>{t('search.scope')}</Text>
        </Animated.View>
      ) : (
        <FlatList<SearchScreenItem>
          data={results}
          keyExtractor={(item) => `${item.type}_${item.id}`}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          renderItem={({ item }) => (
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.card}
              onPress={() => onPressItem(item)}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            >
              <View style={styles.cardHead}>
                <Text style={styles.typeBadge}>{t(SEARCH_TYPE_KEYS[item.type])}</Text>
              </View>
              <Text style={styles.cardTitle} numberOfLines={2}>
                {item.title}
              </Text>
              <Text style={styles.cardSummary} numberOfLines={2}>
                {item.summary}
              </Text>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
      paddingHorizontal: rnSpacing['sm-loose'],
      // 标题栏与状态栏之间留一档呼吸位；搜索框再与标题栏拉开两档，
      // 避免页面一进来输入框贴着标题（2026-12-06 用户实报）。
      paddingTop: rnSpacing.lg,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      marginBottom: rnSpacing['2xl'],
    },
    title: {
      flex: 1,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    searchToggle: {
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 20,
      backgroundColor: tk.surface.card,
      borderWidth: 1,
      borderColor: tk.stroke.subtle,
    },
    searchField: {
      height: SEARCH_FIELD_HEIGHT,
      paddingHorizontal: rnSpacing.lg,
      borderRadius: rnRadius.xl,
      backgroundColor: tk.surface.card,
      borderColor: tk.stroke.strong,
    },
    discover: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: rnSpacing['3xl'],
      paddingBottom: rnSpacing['3xl'],
      gap: rnSpacing.md,
    },
    discoverIcon: {
      width: 64,
      height: 64,
      borderRadius: rnRadius['2xl'],
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.brandAccent.light,
    },
    discoverHint: {
      maxWidth: 300,
      fontSize: rnType.body.size,
      lineHeight: 22,
      color: tk.text.secondary,
      textAlign: 'center',
    },
    searchReveal: {
      overflow: 'hidden',
    },
    searchRow: {
      // 搜索输入统一走 @ihui/rn-app 的 SearchInput（Web 侧经 react-native-web
      // 复用同一份组件），提交走键盘搜索键，不再额外挂一枚端内“搜索”按钮。
      marginBottom: rnSpacing.lg,
    },
    searchHint: {
      marginTop: rnSpacing['2xl'],
      fontSize: rnType.bodySm.size,
      lineHeight: 20,
      color: tk.text.tertiary,
      textAlign: 'center',
    },
    error: { fontSize: rnType.body.size, color: tk.danger.deepText, marginBottom: rnSpacing.sm },
    separator: { height: 12 },
    card: {
      padding: rnSpacing.lg,
      borderRadius: rnRadius.xl,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.card,
    },
    cardHead: { flexDirection: 'row', marginBottom: rnSpacing.sm },
    typeBadge: {
      fontSize: rnType.badge.size,
      color: tk.brandAccent.deep,
      backgroundColor: tk.brandAccent.light,
      paddingHorizontal: rnSpacing['xs-loose'],
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.md,
    },
    cardTitle: {
      fontSize: rnType.title.size,
      lineHeight: 22,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardSummary: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.secondary },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
