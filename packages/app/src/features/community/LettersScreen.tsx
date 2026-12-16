// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { MessageSquare } from 'lucide-react-native'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import type { TFunction } from '../../types'
import { getTokens, type AppThemeMode, type AppThemeTokens } from '../../theme/tokens'
import { BackChevron } from '../../components/BackChevron'
import { SearchInput } from '../../components/SearchInput'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { Loading, Tappable } from '@ihui/ui-native'
/**
 * 私信会话列表共享屏 —— 承载 web /letters 左侧栏(同口径:昵称搜索 300ms 防抖、
 * 15s 自动刷新、未读点=对方发来且未读、最新一条摘要)。web 双栏布局在移动端拆为
 * 「列表屏 + 会话屏」两屏,点会话由薄壳 push LetterChat 路由。
 * 平台无关:GET /api/private-letters/members 取数与防抖/轮询节奏由薄壳驱动。
 */
export interface LetterConversationRow {
  counterpartId: string
  counterpartName: string
  /** 最新消息摘要(后端逐字内容,过长由 numberOfLines 截断) */
  preview: string
  /** 薄壳按 web helpers.ts 同参格式化(zh-CN,MM/DD HH:mm) */
  timeText: string
  unread: boolean
}

export interface LettersScreenProps {
  t: TFunction
  colorScheme: AppThemeMode
  onBack: () => void
  /** 非空即未登录门(与 web useAuthGate 同口径) */
  loginRequiredText: string
  keyword: string
  onKeywordChange: (value: string) => void
  loading: boolean
  error: string | null
  rows: LetterConversationRow[]
  onPressConversation: (counterpartId: string, counterpartName: string) => void
}

export function LettersScreen({
  t,
  colorScheme,
  onBack,
  loginRequiredText,
  keyword,
  onKeywordChange,
  loading,
  error,
  rows,
  onPressConversation,
}: LettersScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <PageShell
      header={
        <PageShell.Header inset={0}>
          <BackChevron onPress={onBack} label={t('lettersPage.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('lettersPage.title')}</Text>
        </PageShell.Header>
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('lettersPage.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="community-hero"
      />
      <View style={styles.container}>
        <Text style={styles.subtitle}>{t('lettersPage.subtitle')}</Text>

        {loginRequiredText ? (
          <Text style={styles.loginHint}>{loginRequiredText}</Text>
        ) : (
          <>
            <View style={styles.searchBox}>
              <SearchInput
                colorScheme={colorScheme}
                value={keyword}
                onChangeText={onKeywordChange}
                placeholder={t('lettersPage.searchPlaceholder')}
              />
            </View>

            {loading ? (
              <View style={styles.centerBlock}>
                <Loading size={ICON_SIZES.xl} color={tk.brand.DEFAULT} />
                <Text style={styles.muted}>{t('lettersPage.loading')}</Text>
              </View>
            ) : error ? (
              <Text style={styles.error}>{error}</Text>
            ) : rows.length === 0 ? (
              <View style={styles.centerBlock}>
                <MessageSquare size={ICON_SIZES['4xl']} color={tk.text.secondary} />
                <Text style={styles.muted}>{t('lettersPage.empty')}</Text>
              </View>
            ) : (
              <FlatList<LetterConversationRow>
                data={rows}
                keyExtractor={(item) => item.counterpartId}
                contentContainerStyle={styles.listContent}
                renderItem={({ item }) => (
                  <Tappable
                    accessibilityRole="button"
                    style={styles.row}
                    onPress={() => onPressConversation(item.counterpartId, item.counterpartName)}
                  >
                    <View style={styles.avatarBox}>
                      <Text style={styles.avatarText}>
                        {(item.counterpartName || '?').slice(0, 1)}
                      </Text>
                      {item.unread ? <View style={styles.unreadDot} /> : null}
                    </View>
                    <View style={styles.rowMain}>
                      <View style={styles.rowTopLine}>
                        <Text style={styles.rowName} numberOfLines={1}>
                          {item.counterpartName}
                        </Text>
                        <Text style={styles.rowTime}>{item.timeText}</Text>
                      </View>
                      <Text style={styles.rowPreview} numberOfLines={1}>
                        {item.preview}
                      </Text>
                    </View>
                  </Tappable>
                )}
              />
            )}
          </>
        )}
      </View>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      flex: 1,
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    subtitle: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    loginHint: {
      marginTop: rnSpacing.xl,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    searchBox: { marginTop: rnSpacing.md },
    centerBlock: {
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing['2xl'],
    },
    muted: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    error: {
      marginTop: rnSpacing.xl,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
    },
    listContent: { paddingTop: rnSpacingFor.pagePadTop, paddingBottom: rnSpacingFor.pageBottom },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      paddingVertical: rnSpacing.md,
    },
    avatarBox: {
      width: 36,
      height: 36,
      borderRadius: rnRadiusFor.card,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    },
    avatarText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.secondary,
    },
    unreadDot: {
      position: 'absolute',
      top: -1,
      right: -1,
      width: 10,
      height: 10,
      borderRadius: rnRadiusFor.panel,
      backgroundColor: tk.danger.DEFAULT,
    },
    rowMain: { flex: 1, gap: rnSpacing['2xs'] },
    rowTopLine: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    rowName: {
      flex: 1,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    rowTime: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
      flexShrink: 0,
    },
    rowPreview: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
