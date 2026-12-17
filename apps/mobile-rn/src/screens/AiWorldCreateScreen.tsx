// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { cardSurface, Button, buttonForeground, Loading } from '@ihui/ui-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { Globe2, Send } from 'lucide-react-native'
import { fetchApi } from '@ihui/api-client'
import { apiFailureToText, toFriendlyOr } from '@ihui/shared/utils'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  rnSpacingFor,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnControlHeight,
} from '@ihui/design-tokens'
import { BrandHero, CategoryMenu, TextField } from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { NavBar } from '../components/NavBar'
import { NavChrome } from '../components/NavChrome'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

/**
 * AI 世界条目创建 —— 对齐 web `/ai-world/create`。
 *
 * 端点按 apps/api/src/routes/other/ai-world-routes.ts 与 `ai-world.ts` 现读:
 *  - `GET  /api/ai-world/categories` → data **是数组**(`success(categories)`),
 *    web 读 `catData?.list` 拿到的是 undefined ⇒ 它的分类下拉实际永远为空,本屏按真实形状读。
 *  - `POST /api/ai-world/create` body `{ title(1..200), content?, coverImage?(≤500),
 *    categoryId?(uuid), status? }`;`kind` 固定 `news`、`authorId` 取登录用户。
 *  - web 表单里的 `config` 字段**后端 zod 不存在**(会被 strip 静默丢弃),本屏不提供。
 *  - 成功后 web 跳 `/ai-world`,本屏回退到来源页。
 */
type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface AiWorldCategory {
  id: string
  name: string
}

const NAME_MAX = 200
const COVER_MAX = 500

export default function AiWorldCreateScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [coverImage, setCoverImage] = useState('')
  const [categories, setCategories] = useState<AiWorldCategory[]>([])
  const [categoriesLoading, setCategoriesLoading] = useState(true)
  const [categoriesError, setCategoriesError] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const loadCategories = useCallback(async () => {
    setCategoriesLoading(true)
    setCategoriesError('')
    try {
      const res = await fetchApi<AiWorldCategory[]>('/api/ai-world/categories')
      if (!res.success) {
        throw new Error(apiFailureToText(res, t('aiWorldCreate.categoryLoadFailed')))
      }
      setCategories(Array.isArray(res.data) ? res.data : [])
    } catch (e) {
      setCategoriesError(toFriendlyOr(e, t('aiWorldCreate.categoryLoadFailed')))
    } finally {
      setCategoriesLoading(false)
    }
  }, [t])

  useEffect(() => {
    void loadCategories()
  }, [loadCategories])

  const submit = async () => {
    if (saving) return
    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setError(t('aiWorldCreate.nameRequired'))
      return
    }
    if (trimmedTitle.length > NAME_MAX) {
      setError(t('aiWorldCreate.nameTooLong', { max: NAME_MAX }))
      return
    }
    if (coverImage.trim().length > COVER_MAX) {
      setError(t('aiWorldCreate.coverTooLong', { max: COVER_MAX }))
      return
    }
    setSaving(true)
    setError('')
    const body = {
      title: trimmedTitle,
      content: description.trim() || undefined,
      categoryId: categoryId || undefined,
      coverImage: coverImage.trim() || undefined,
    }
    try {
      const res = await fetchApi('/api/ai-world/create', {
        method: 'POST',
        body: JSON.stringify(body),
      })
      if (!res.success) throw new Error(apiFailureToText(res, t('aiWorldCreate.saveFailed')))
      navigation.goBack()
    } catch (e) {
      setError(toFriendlyOr(e, t('aiWorldCreate.saveFailed')))
    } finally {
      setSaving(false)
    }
  }

  return (
    <View style={styles.container}>
      <NavChrome>
        <NavBar title={t('aiWorldCreate.title')} onBack={() => navigation.goBack()} />
      </NavChrome>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={t('aiWorldCreate.title')}
          style={{ marginBottom: rnSpacing.sm }}
        />

        <Text style={styles.subtitle}>{t('aiWorldCreate.subtitle')}</Text>
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Globe2 size={ICON_SIZES.lg} color={tokens.brandAccent.deep} />
            <Text style={styles.cardTitle}>{t('aiWorldCreate.formTitle')}</Text>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t('aiWorldCreate.nameLabel')}</Text>
            <TextField
              colorScheme={resolvedTheme}
              value={title}
              onChangeText={(v) => {
                setTitle(v)
                setError('')
              }}
              placeholder={t('aiWorldCreate.namePlaceholder')}
              maxLength={NAME_MAX}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t('aiWorldCreate.descLabel')}</Text>
            <TextField
              colorScheme={resolvedTheme}
              value={description}
              onChangeText={(v) => {
                setDescription(v)
                setError('')
              }}
              placeholder={t('aiWorldCreate.descPlaceholder')}
              multiline
              textAlignVertical="top"
              style={[styles.input, styles.textarea]}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t('aiWorldCreate.categoryLabel')}</Text>
            {categoriesLoading ? (
              <Loading
                style={styles.categoriesLoading}
                size={ICON_SIZES.xl}
                color={tokens.text.secondary}
              />
            ) : categoriesError ? (
              <View style={styles.inlineError}>
                <Text style={styles.errorText}>{categoriesError}</Text>
                <Button variant="ghost" size="sm" onPress={() => void loadCategories()}>
                  <Text style={styles.retryText}>{t('aiWorldCreate.retry')}</Text>
                </Button>
              </View>
            ) : (
              <>
                {/* 分类选择统一走共享 CategoryMenu(换行平铺);''=无分类 */}
                <CategoryMenu
                  items={[
                    { id: '', label: t('aiWorldCreate.noCategory') },
                    ...categories.map((category) => ({ id: category.id, label: category.name })),
                  ]}
                  selectedId={categoryId}
                  onSelect={setCategoryId}
                  colorScheme={resolvedTheme}

                  testID="ai-world-create-category-bar"
                />
                {categories.length === 0 ? (
                  <Text style={styles.muted}>{t('aiWorldCreate.categoryEmpty')}</Text>
                ) : null}
              </>
            )}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t('aiWorldCreate.coverLabel')}</Text>
            <TextField
              colorScheme={resolvedTheme}
              value={coverImage}
              onChangeText={(v) => {
                setCoverImage(v)
                setError('')
              }}
              placeholder={t('aiWorldCreate.coverPlaceholder')}
              autoCapitalize="none"
              maxLength={COVER_MAX}
              style={styles.input}
            />
          </View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <Button
            variant="default"
            style={[styles.primaryBtn, saving && styles.disabled]}
            onPress={() => void submit()}
            disabled={saving}
          >
            {saving ? (
              <Loading size={ICON_SIZES.xl} color={tokens.brand.ctaForeground} />
            ) : (
              <Send size={ICON_SIZES.md} color={tokens.brand.ctaForeground} />
            )}
            <Text style={styles.primaryBtnText}>
              {saving ? t('aiWorldCreate.submitting') : t('aiWorldCreate.submit')}
            </Text>
          </Button>
        </View>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: tokens.surface.bg },
  body: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingHorizontal: rnSpacingFor.pagePadX,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing['sm-loose'],
  },
  subtitle: { fontSize: rnType.label.size, color: tokens.text.medium },
  muted: { fontSize: rnType.label.size, color: tokens.text.secondary },
  card: {
    ...cardSurface(tokens),
    gap: rnSpacing.md,
    padding: rnSpacing['md-loose'],
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] },
  cardTitle: {
    fontSize: rnType.strong.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  field: { gap: rnSpacing['xs-loose'] },
  label: { fontSize: rnType.label.size, color: tokens.text.secondary },
  input: {
    minHeight: rnControlHeight.medium,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.sm,
    borderRadius: rnRadius.md,
    borderWidth: STROKE_WIDTH.base,
    borderColor: tokens.stroke.strong,
    color: tokens.text.primary,
    fontSize: rnType.body.size,
    backgroundColor: tokens.surface.inputBg,
  },
  textarea: { minHeight: 120, lineHeight: 21 },
  categoriesLoading: { alignSelf: 'flex-start', paddingVertical: rnSpacing.xs },
  inlineError: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['sm-loose'] },
  errorText: { fontSize: rnType.label.size, color: tokens.danger.deepText },
  retryText: {
    fontSize: rnType.label.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  primaryBtn: {
    gap: rnSpacing['xs-loose'],
  },
  primaryBtnText: {
    fontSize: rnType.strong.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: buttonForeground(tokens, 'primary'),
  },
  disabled: { opacity: 0.5 },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
