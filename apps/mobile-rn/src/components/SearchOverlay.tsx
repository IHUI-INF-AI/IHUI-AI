// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * SearchOverlay 顶栏搜索弹层(mobile-rn 端,2026-10-15 立;2026-12-19 全端搜索统一)。
 *
 * 2026-12-19 收编:此前本组件自己搭了一套 AppModal + 遮罩 + 面板 + 输入行(与 Web 面板各自
 * 一套样式,圆角/描边/宽度/图标都漂开了)。现整件委托全项目唯一 SearchInput 的顶部下滑
 * Sheet 面板(hideTrigger + 受控 open):卡片宽度 520(小屏自动夹到屏宽-32)、圆角 panel、
 * 无描边、无框 17 号大字号输入行、暗色/亮色 token 全部与 Web/扩展共用同一份代码。
 *
 * 本件只保留业务语义(全部落进 search panel 的 panelExtra):
 * - 无输入:历史段(AsyncStorage 'searchHistory',与 web 同 key 同 10 条上限)+ 清空 +
 *   热门段(共享 POPULAR_SEARCHES 词池,小标签流式换行,与 web 第 10 轮一致去橙色火焰);
 * - 有输入:联想段(search.quickSuggestions 过滤前 8);
 * - 提交/点词条:写历史 → fetchApi('/api/search') → 面板下半区出结果卡,loading/error/empty 三态;
 * - 点结果卡按类型映射进详情页并关闭;点遮罩/取消/上滑由共享 Sheet 统一回调关闭;
 * - 过期响应防抖:seq 序号,关闭/重搜后旧请求返回即丢弃。
 *
 * 全屏 SearchScreen 路由保留(直链仍可达),本组件只是三处入口统一的弹窗形态。
 */
import { memo, useCallback, useMemo, useRef, useState } from 'react'
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { Clock, Search } from 'lucide-react-native'
import { fetchApi } from '@ihui/api-client'
import { FONT_WEIGHTS, ICON_SIZES, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { POPULAR_SEARCHES } from '@ihui/shared/utils/search-suggestions'
import { SearchInput, type SearchScreenItem } from '@ihui/rn-app'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { useI18n, getValueByPath, messages } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { tokens } from '../theme/active-tokens'
import { useSearchHistory } from '../hooks/use-search-history'
import { badgeBox, Button, cardSurface, Loading, Tappable } from '@ihui/ui-native'
import { toFriendlyOr } from '@ihui/shared/utils'

/** 联想段条数上限(对齐 web slice(0, 8)) */
const SUGGESTION_LIMIT = 8
/** 面板内容区高度上限:与 web `min(52vh, 420px)` 同口径,防止结果把独立小弹窗撑成整屏 */
const EXTRA_MAX_HEIGHT_RATIO = 0.52
const EXTRA_MAX_HEIGHT_CAP = 420

export interface SearchOverlayProps {
  visible: boolean
  onClose: () => void
  /** 结果卡点击(默认按类型映射进详情页;调用方可覆盖为端内特有语义) */
  onPressItem?: (item: SearchScreenItem) => void
}

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/** 结果项类型 → 详情路由(与全屏 SearchScreen.tsx 同一映射) */
function routeForResult(
  item: SearchScreenItem,
  navigation: NavigationProp,
  rootNav: NavigationProp | null,
): void {
  // 详情屏挂在 RootStack:从任意层级都能解析到,取不到父级就走自身
  const target = rootNav ?? navigation
  if (item.type === 'course') target.navigate('CourseDetail', { id: item.id })
  else if (item.type === 'article') target.navigate('ArticleDetail', { id: item.id })
  else if (item.type === 'post') target.navigate('PostDetail', { id: item.id })
  else if (item.type === 'note') target.navigate('NoteDetail', { id: item.id })
  else if (item.type === 'agent') target.navigate('AgentDetail', { id: item.id })
}

/** 结果卡类型徽章文案 key(与共享 SearchScreen 同表) */
const TYPE_KEY: Record<SearchScreenItem['type'], string> = {
  course: 'search.type.course',
  article: 'search.type.article',
  post: 'search.type.post',
  note: 'search.type.note',
  agent: 'search.type.agent',
}

interface WordRowProps {
  icon: 'clock' | 'search'
  label: string
  onPress: () => void
}

/** 词条行(历史/联想共用;对齐 web `itemClass`:px-2 py-2 text-sm rounded-lg + hover/active 浅底) */
function WordRow({ icon, label, onPress }: WordRowProps) {
  const Icon = icon === 'clock' ? Clock : Search
  return (
    <Tappable
      onPress={onPress}
      style={styles.wordRow}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {({ pressed }) => (
        <View style={[styles.wordRowFace, pressed ? styles.wordRowPressed : null]}>
          <Icon size={ICON_SIZES.sm} color={tokens.text.medium} />
          <Text style={styles.wordRowText} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </Tappable>
  )
}

export const SearchOverlay = memo(function SearchOverlay({
  visible,
  onClose,
  onPressItem,
}: SearchOverlayProps) {
  const { t, locale } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const rootNav = navigation.getParent<NavigationProp | null>()
  const { height: winH } = useWindowDimensions()

  const [value, setValue] = useState('')
  const [results, setResults] = useState<SearchScreenItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [searched, setSearched] = useState(false)
  const { history, addHistory, clearHistory } = useSearchHistory()
  const seqRef = useRef(0)

  // 联想池:i18n `search.quickSuggestions` 数组词条(5 语言齐备)。
  // t() 只回字符串,数组要经 getValueByPath 直查 messages 单例(locale 是 messages 取数的依赖,
  // 缺 key 时 translate 会 fallback 到 zh-CN,故再挂 locale 触发重算);取不到时返回空段
  // (不落硬编码词池 —— 界面文案必须走语言包,硬编码中文由守门 70 棘轮拦截)。
  const suggestions = useMemo<string[]>(() => {
    const raw = getValueByPath(messages[locale], 'search.quickSuggestions')
    if (Array.isArray(raw)) {
      return raw.filter((s): s is string => typeof s === 'string').slice(0, SUGGESTION_LIMIT)
    }
    return []
  }, [locale])

  // 输入过滤(对齐 web SearchBar filteredSuggestions:includes 忽略大小写、最多 8)
  const filteredSuggestions = useMemo(() => {
    const kw = value.trim().toLowerCase()
    if (!kw) return []
    return suggestions.filter((s) => s.toLowerCase().includes(kw)).slice(0, SUGGESTION_LIMIT)
  }, [value, suggestions])

  const runSearch = useCallback(
    async (kw: string): Promise<void> => {
      const trimmed = kw.trim()
      if (!trimmed) return
      const seq = ++seqRef.current
      addHistory(trimmed)
      setLoading(true)
      setError('')
      setSearched(true)
      try {
        const res = await fetchApi<SearchScreenItem[]>(
          `/api/search?keyword=${encodeURIComponent(trimmed)}`,
        )
        if (seq !== seqRef.current) return // 关闭/重搜后的过期响应丢弃
        setLoading(false)
        setResults(res.success ? (res.data ?? []) : [])
        if (!res.success) setError(res.error || t('search.failed'))
      } catch (e) {
        if (seq !== seqRef.current) return
        setLoading(false)
        setResults([])
        setError(toFriendlyOr(e, t('search.failed')))
      }
    },
    [addHistory, t],
  )

  // 关闭即清空(重开是干净态;序号递增作废在途请求)
  const handleClose = useCallback(() => {
    seqRef.current += 1
    setValue('')
    setResults([])
    setError('')
    setSearched(false)
    setLoading(false)
    onClose()
  }, [onClose])

  const handleItemPress = useCallback(
    (item: SearchScreenItem) => {
      if (onPressItem) onPressItem(item)
      else routeForResult(item, navigation, rootNav)
      handleClose()
    },
    [onPressItem, navigation, rootNav, handleClose],
  )

  // 点词条 = 填词 + 直接搜索(对齐 web 历史/热门/联想三段的点击语义)
  const handlePick = useCallback(
    (kw: string) => {
      setValue(kw)
      void runSearch(kw)
    },
    [runSearch],
  )

  const hasInput = value.trim().length > 0
  const showHistory = history.length > 0
  const showPopular = POPULAR_SEARCHES.length > 0
  const extraMaxHeight = Math.min(Math.round(winH * EXTRA_MAX_HEIGHT_RATIO), EXTRA_MAX_HEIGHT_CAP)

  // 面板内容区(落进共享 SearchInput 的 panelExtra):历史 / 热门 / 联想 / 结果区
  const panelExtra = (
    <ScrollView
      style={[styles.extraScroll, { maxHeight: extraMaxHeight }]}
      contentContainerStyle={styles.extraContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* ── 静默段(无输入):历史 + 热门;查询段(有输入):联想 ── */}
      {!hasInput ? (
        <>
          {showHistory ? (
            <View>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionLabel}>{t('common.searchHistory')}</Text>
                <Button
                  variant="ghost"
                  size="mini"
                  onPress={clearHistory}
                  accessibilityLabel={t('searchHistory.clearAll')}
                >
                  {t('searchHistory.clearAll')}
                </Button>
              </View>
              {history.map((item) => (
                <WordRow key={item} icon="clock" label={item} onPress={() => handlePick(item)} />
              ))}
            </View>
          ) : null}
          {showPopular ? (
            <View>
              <View style={styles.sectionHead}>
                <Text style={styles.sectionLabel}>{t('search.popular')}</Text>
              </View>
              <View style={styles.chipWrap}>
                {POPULAR_SEARCHES.map((item) => (
                  <Button
                    key={item}
                    variant="tertiary"
                    size="mini"
                    onPress={() => handlePick(item)}
                    accessibilityLabel={item}
                  >
                    {item}
                  </Button>
                ))}
              </View>
            </View>
          ) : null}
        </>
      ) : (
        <>
          {filteredSuggestions.map((item) => (
            <WordRow key={item} icon="search" label={item} onPress={() => handlePick(item)} />
          ))}
        </>
      )}

      {/* ── 结果区:提交后出现在面板下半区(2026-10-15 用户定稿:弹窗内直接出结果) ── */}
      {searched ? (
        <View>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionLabel} numberOfLines={1}>
              {value.trim()}
            </Text>
          </View>
          {loading ? (
            <View style={styles.stateBox}>
              <Loading size={ICON_SIZES.xl} color={tokens.brand.DEFAULT} />
              <Text style={styles.stateText}>{t('common.loading')}</Text>
            </View>
          ) : null}
          {!loading && error ? (
            <View style={styles.stateBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}
          {!loading && !error && results.length === 0 ? (
            <View style={styles.stateBox}>
              <Text style={styles.stateText}>{t('search.empty')}</Text>
            </View>
          ) : null}
          {!loading && !error
            ? results.map((item) => (
                <Tappable
                  key={`${item.type}_${item.id}`}
                  onPress={() => handleItemPress(item)}
                  style={styles.card}
                  accessibilityRole="button"
                >
                  {({ pressed }) => (
                    <View style={[styles.cardFace, pressed ? styles.cardPressed : null]}>
                      <View style={styles.cardHead}>
                        <Text style={styles.typeBadge}>{t(TYPE_KEY[item.type])}</Text>
                      </View>
                      <Text style={styles.cardTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={styles.cardSummary} numberOfLines={2}>
                        {item.summary}
                      </Text>
                    </View>
                  )}
                </Tappable>
              ))
            : null}
        </View>
      ) : null}
    </ScrollView>
  )

  return (
    <SearchInput
      hideTrigger
      open={visible}
      onOpenChange={(next) => {
        if (!next) handleClose()
      }}
      value={value}
      onChangeText={setValue}
      placeholder={t('common.searchPlaceholder')}
      onSubmit={() => void runSearch(value)}
      autoFocus
      voiceEnabled={false}
      colorScheme={resolvedTheme}
      panelExtra={panelExtra}
    />
  )
})

const styles = StyleSheet.create({
  // 面板内容区:与共享 SearchInput 的 panelExtra 内距(4)对齐 —— 行内容左缘 = 输入放大镜线
  extraScroll: {
    flexShrink: 1,
  },
  extraContent: {
    gap: rnSpacing.xs,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
    paddingTop: rnSpacing.sm,
    paddingBottom: rnSpacing.xs,
  },
  sectionLabel: {
    flexShrink: 1,
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.medium,
  },
  wordRow: {
    // 悬停/按压底色向两侧探出 4px(对齐 web -mx-2 + px-2 的满铺节奏),内容仍与放大镜同线
    alignSelf: 'stretch',
    marginHorizontal: -rnSpacing.xs,
  },
  wordRowFace: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['sm-loose'],
    paddingHorizontal: rnSpacing.xs,
    paddingVertical: rnSpacing.sm,
    borderRadius: rnRadiusFor.card,
  },
  wordRowPressed: {
    backgroundColor: tokens.surface.muted,
  },
  wordRowText: {
    flexShrink: 1,
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.text.primary,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rnSpacing['xs-loose'],
    paddingBottom: rnSpacing.xs,
  },
  stateBox: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: rnSpacing.sm,
    paddingVertical: rnSpacing['2xl'],
  },
  stateText: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.text.secondary,
  },
  errorText: {
    fontSize: rnType.body.size,
    color: tokens.danger.deepText,
  },
  card: {
    // 外层裸 Pressable 只承接点击与无障碍语义,盒子(底色/圆角/内距/按压态)整体落在 face
    alignSelf: 'stretch',
    marginBottom: rnSpacing.sm,
  },
  cardFace: {
    ...cardSurface(tokens),
    padding: rnSpacing.md,
  },
  cardPressed: {
    opacity: 0.6,
  },
  cardHead: {
    flexDirection: 'row',
    marginBottom: rnSpacing.sm,
  },
  typeBadge: {
    ...badgeBox,
    fontSize: rnType.badge.size,
    lineHeight: rnType.badge.lineHeight,
    color: tokens.success.deepText,
    backgroundColor: tokens.success.light,
    overflow: 'hidden',
  },
  cardTitle: {
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  cardSummary: {
    marginTop: rnSpacing.sm,
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.text.medium,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
