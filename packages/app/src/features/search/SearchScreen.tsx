// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { NAVBAR_ACTION_GLYPH_PX } from '@ihui/shared/ui/navbar-spec'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Animated, Easing, Keyboard, View, Text, FlatList, StyleSheet } from 'react-native'
import { Search, SearchX, X } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { SearchScreenItem, SearchScreenProps } from '../../types'
import {
  rnMotion,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnControlHeight,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { BrandHero } from '../../components/BrandHero'
import { SearchInput } from '../../components/SearchInput'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'

import { badgeBox, Button, cardSurface, Tappable } from '@ihui/ui-native'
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
        duration: rnMotion.fast,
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
      duration: rnMotion.base,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start()
  }

  return (
    <PageShell
      header={
        <PageShell.Header inset={0}>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('common.search')}</Text>
          <Button
            variant="icon-muted"
            size="icon-lg"
            accessibilityLabel={searchOpened ? t('common.close') : t('common.search')}
            accessibilityState={{ expanded: searchOpened }}
            onPress={toggleSearch}
            style={styles.searchToggle}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            {searchOpened ? (
              <X size={NAVBAR_ACTION_GLYPH_PX} color={tk.brandAccent.deep} />
            ) : (
              <Search size={NAVBAR_ACTION_GLYPH_PX} color={tk.text.primary} />
            )}
          </Button>
        </PageShell.Header>
      }
    >
      <View style={styles.container}>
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
            icon={<SearchX size={ICON_SIZES['3xl']} color={tk.text.secondary} />}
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
            <BrandHero
              colorScheme={colorScheme}
              eyebrow="IHUI SEARCH"
              title={t('search.title')}
              subtitle={t('search.scope')}
              icon={<Search size={ICON_SIZES['2xl']} color={tk.brandAccent.deep} />}
              style={styles.discoverHero}
              testID="search-hero"
            />
            {searchOpened ? (
              <Text style={styles.discoverHint}>{t('search.startTyping')}</Text>
            ) : null}
          </Animated.View>
        ) : (
          <FlatList<SearchScreenItem>
            data={results}
            keyExtractor={(item) => `${item.type}_${item.id}`}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            renderItem={({ item }) => (
              <Tappable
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
              </Tappable>
            )}
          />
        )}
      </View>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    searchToggle: {
      width: rnControlHeight.medium,
      height: rnControlHeight.medium,
      alignItems: 'center',
      justifyContent: 'center',
    },
    searchField: {
      height: SEARCH_FIELD_HEIGHT,
      paddingHorizontal: rnSpacing.lg,
      borderRadius: rnRadiusFor.panel,
      backgroundColor: tk.surface.card,
      borderColor: tk.line.container,
    },
    discover: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingBottom: rnSpacing['3xl'],
      gap: rnSpacing.md,
    },
    discoverHero: {
      alignSelf: 'stretch',
    },
    discoverHint: {
      maxWidth: 300,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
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
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
      textAlign: 'center',
    },
    error: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
      marginBottom: rnSpacing.sm,
    },
    separator: { height: rnSpacingFor.cardGap },
    card: {
      ...cardSurface(tk),
      padding: rnSpacing.lg,
    },
    cardHead: { flexDirection: 'row', marginBottom: rnSpacing.sm },
    typeBadge: {
      ...badgeBox,
      fontSize: rnType.badge.size,
      color: tk.brandAccent.deep,
      backgroundColor: tk.surface.muted,
    },
    cardTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardSummary: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
