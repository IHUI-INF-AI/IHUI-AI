// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useState } from 'react'
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Tappable } from '@ihui/ui-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { FileText, Plus } from 'lucide-react-native'
import { fetchApi } from '@ihui/api-client'
import { FONT_WEIGHTS, rnSpacing, rnType, rnControlHeight, rnRadiusFor } from '@ihui/design-tokens'
import { TextField } from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { NavBar } from '../components/NavBar'
import { NavChrome } from '../components/NavChrome'
import { appAlert } from '../components/BottomPops'
import { useI18n } from '../i18n'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

/**
 * 我的试卷 —— 对齐 web /student/papers。
 * 契约实读自 apps/api/src/routes/edu-public.ts:559-585 与 db/edu-extended-queries.ts:337-353:
 *   GET /edu/my-papers?page&pageSize(分页,投影 eduUploadedPapers 全列)
 *   POST /edu/papers { paperTitle 1-200, paperUrl?≤512, courseId?(uuid) } → { paper }
 *   DELETE /edu/papers/:id(只能删自己的,否则 403)
 * 表列见 packages/database/src/schema/edu-extended.ts:88-100。
 */
interface PaperRow {
  id: string
  paperTitle: string
  paperUrl: string | null
  courseId: string | null
  status: string
  reason: string | null
  createdAt: string
}

type Nav = NativeStackNavigationProp<RootStackParamList>
const PAGE_SIZE = 20

/** 状态标签走静态映射表 —— `t(\`myPapers.status_${x}\`)` 的动态拼键会让键集对账看不见这一维 */
const STATUS_LABEL_KEY: Record<string, string> = {
  pending: 'myPapers.status_pending',
  approved: 'myPapers.status_approved',
  rejected: 'myPapers.status_rejected',
}

export default function MyPapersScreen() {
  const { t, locale } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<Nav>()

  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [saving, setSaving] = useState(false)

  /** 后端回 `{list, total}` ⇒ PageData 形态,到底判据走 total 分支;语言进依赖(错误文案要本地化) */
  const fetcher = useCallback(
    async (q: { page: number; pageSize: number }) => {
      try {
        const res = await fetchApi<{ list: PaperRow[]; total: number }>(
          `/api/edu/my-papers?page=${q.page}&pageSize=${q.pageSize}`,
        )
        if (!res.success || !res.data) {
          return { success: false as const, error: t('myPapers.loadFailed') }
        }
        return {
          success: true as const,
          data: { list: res.data.list, total: res.data.total ?? 0 },
        }
      } catch {
        return { success: false as const, error: t('myPapers.loadFailed') }
      }
    },
    [t],
  )

  const list = usePaginatedList<PaperRow>(fetcher, PAGE_SIZE, { dedupeBy: (item) => item.id })

  const fmt = (iso: string): string => {
    const d = new Date(iso)
    return Number.isNaN(d.getTime())
      ? iso
      : new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(d)
  }

  const onCreate = async () => {
    if (title.trim().length === 0) {
      appAlert(t('common.error'), t('myPapers.titleRequired'))
      return
    }
    setSaving(true)
    try {
      const body: Record<string, unknown> = { paperTitle: title.trim() }
      if (url.trim()) body.paperUrl = url.trim()
      const res = await fetchApi<{ paper: PaperRow }>('/api/edu/papers', {
        method: 'POST',
        body: JSON.stringify(body),
      })
      if (!res.success) {
        appAlert(t('common.error'), res.error || t('myPapers.createFailed'))
        return
      }
      setTitle('')
      setUrl('')
      setCreating(false)
      list.refresh()
    } catch {
      appAlert(t('common.error'), t('myPapers.createFailed'))
    } finally {
      setSaving(false)
    }
  }

  const onDelete = (row: PaperRow) => {
    appAlert(t('myPapers.deleteTitle'), t('myPapers.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.confirm'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            const res = await fetchApi(`/api/edu/papers/${row.id}`, { method: 'DELETE' })
            if (!res.success) appAlert(t('common.error'), res.error || t('myPapers.deleteFailed'))
            else list.refresh()
          })()
        },
      },
    ])
  }

  const styles = makeStyles()

  return (
    <View style={styles.container}>
      <NavChrome>
        <NavBar
          title={t('myPapers.title')}
          onBack={() => navigation.goBack()}
          rightActions={[
            { icon: Plus, label: t('myPapers.add'), onPress: () => setCreating((v) => !v) },
          ]}
        />
      </NavChrome>

      {creating ? (
        // 表单换成可滚动容器:键盘弹起后剩余高度不足时可以往下滚,提交按钮不再被顶出屏幕;
        // keyboardShouldPersistTaps 让键盘开着时「提交」一次就生效,不用先点一下收键盘。
        <ScrollView
          style={styles.form}
          contentContainerStyle={styles.formBody}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.label}>{t('myPapers.fieldTitle')}</Text>
          <TextField
            colorScheme={resolvedTheme}
            value={title}
            onChangeText={setTitle}
            placeholder={t('myPapers.titlePlaceholder')}
            maxLength={200}
            style={styles.input}
            editable={!saving}
          />
          <Text style={styles.label}>{t('myPapers.fieldUrl')}</Text>
          <TextField
            colorScheme={resolvedTheme}
            value={url}
            onChangeText={setUrl}
            placeholder={t('myPapers.urlPlaceholder')}
            maxLength={512}
            autoCapitalize="none"
            style={styles.input}
            editable={!saving}
          />
          <Tappable
            style={[styles.submit, saving && styles.submitDisabled]}
            onPress={() => void onCreate()}
            disabled={saving}
          >
            <Text style={styles.submitText}>{t('myPapers.submit')}</Text>
          </Tappable>
        </ScrollView>
      ) : null}

      {list.loading && list.items.length === 0 ? (
        <Text style={styles.centerText}>{t('common.loading')}</Text>
      ) : list.error && list.items.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{t('myPapers.loadFailed')}</Text>
          <Tappable onPress={list.refresh} style={styles.retry}>
            <Text style={styles.retryText}>{t('common.retry')}</Text>
          </Tappable>
        </View>
      ) : list.items.length === 0 ? (
        <Text style={styles.centerText}>{t('myPapers.empty')}</Text>
      ) : (
        <FlatList
          data={list.items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listBody}
          onEndReached={list.loadMore}
          onEndReachedThreshold={0.3}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardHead}>
                <FileText size={16} color={tokens.text.secondary} />
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {item.paperTitle}
                </Text>
                <Text
                  style={[
                    styles.badge,
                    item.status === 'approved'
                      ? styles.badgeOk
                      : item.status === 'rejected'
                        ? styles.badgeBad
                        : styles.badgePending,
                  ]}
                >
                  {t(STATUS_LABEL_KEY[item.status] ?? 'myPapers.status_pending')}
                </Text>
              </View>
              <Text style={styles.meta}>{fmt(item.createdAt)}</Text>
              {item.status === 'rejected' && item.reason ? (
                <Text style={styles.reason}>
                  {t('myPapers.reason')}: {item.reason}
                </Text>
              ) : null}
              <View style={styles.actions}>
                <Tappable onPress={() => onDelete(item)}>
                  <Text style={styles.dangerText}>{t('myPapers.delete')}</Text>
                </Tappable>
              </View>
            </View>
          )}
          ListFooterComponent={
            list.loadingMore ? <Text style={styles.centerText}>{t('common.loading')}</Text> : null
          }
        />
      )}
    </View>
  )
}

function makeStyles() {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tokens.surface.bg },
    form: {
      margin: rnSpacing.md,
      borderRadius: rnRadiusFor.card,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tokens.surface.card,
      // ScrollView 默认会抢走剩余空间;这里保持「按内容高度」占位,只在键盘挤压时收缩内部滚动
      flexGrow: 0,
      flexShrink: 1,
    },
    formBody: {
      padding: rnSpacing.lg,
      gap: rnSpacing['xs-loose'],
    },
    label: { fontSize: rnType.bodySm.size, color: tokens.text.secondary },
    input: {
      height: rnControlHeight.touch,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadiusFor.control,
      borderWidth: 1,
      borderColor: tokens.border.medium,
      color: tokens.text.primary,
      fontSize: rnType.strong.size,
      backgroundColor: tokens.surface.inputBg,
    },
    submit: {
      height: rnControlHeight.touch,
      marginTop: rnSpacing['sm-loose'],
      borderRadius: rnRadiusFor.control,
      backgroundColor: tokens.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    submitDisabled: { opacity: 0.5 },
    submitText: {
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.brand.ctaForeground,
    },
    listBody: { padding: rnSpacing.md, gap: rnSpacing.md, paddingBottom: rnSpacing['3xl'] },
    card: {
      padding: rnSpacing.lg,
      borderRadius: rnRadiusFor.card,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tokens.surface.card,
      gap: rnSpacing['xs-loose'],
    },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    cardTitle: {
      flex: 1,
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    badge: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: 3,
      borderRadius: rnRadiusFor.chip,
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    badgeOk: {
      backgroundColor: tokens.success.light ?? tokens.surface.muted,
      color: tokens.success.deepText,
    },
    badgeBad: { backgroundColor: tokens.surface.muted, color: tokens.danger.deepText },
    badgePending: { backgroundColor: tokens.surface.muted, color: tokens.text.secondary },
    meta: { fontSize: rnType.label.size, color: tokens.text.medium },
    reason: { fontSize: rnType.label.size, color: tokens.danger.deepText },
    actions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: rnSpacing.xs },
    dangerText: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.danger.deepText,
    },
    center: { alignItems: 'center', paddingVertical: rnSpacing['5xl'], gap: rnSpacing.md },
    centerText: {
      textAlign: 'center',
      paddingVertical: rnSpacing['5xl'],
      fontSize: rnType.body.size,
      color: tokens.text.secondary,
    },
    errorText: { fontSize: rnType.body.size, color: tokens.danger.deepText },
    retry: {
      paddingHorizontal: rnSpacing.lg,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadiusFor.control,
      borderWidth: 1,
      borderColor: tokens.border.medium,
    },
    retryText: { fontSize: rnType.body.size, color: tokens.text.primary },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
