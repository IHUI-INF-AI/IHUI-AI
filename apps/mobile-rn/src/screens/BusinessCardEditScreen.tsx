// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { cardSurface, Button, buttonForeground, Loading } from '@ihui/ui-native'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { CreditCard, Eye, EyeOff, Save } from 'lucide-react-native'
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
  rnRadiusFor,
} from '@ihui/design-tokens'
import { BrandHero, CategoryMenu, TextField } from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { NavBar } from '../components/NavBar'
import { NavChrome } from '../components/NavChrome'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

/**
 * 电子名片新建/编辑 —— 对齐 web `/business-card/edit`。
 *
 * 端点按 apps/api/src/routes/other/business-card-routes.ts 现读:
 *  - `GET  /api/business-card/:id` → data **就是 card 本体**(`success({ ...card })`,不是 `{ card }`)
 *  - `POST /api/business-card/:id` → upsert by `request.userId`,路径 id 解析后不使用,
 *    兜底段用 `me`(`parseIdParam` 只要求 `[a-zA-Z0-9_-]+`);响应 `{ card, created }`
 *  - `businessCardCreateSchema` 的真实字段:name/title/company/phone/email/wechat/address/
 *    avatar/intro/template/qrCode/isPublic。`bio` 统一映射到 `intro`,不再提交幽灵字段。
 *  - phone 正则 `^\+?[0-9]{7,20}$`、email 必须合法;空串按未填处理。
 *
 * 路由:`{ id?: string } | undefined`(无 id = 创建)。本波只新增屏幕,不改 RootNavigator
 * (任务禁令),故路由参数用 RootStackParamList 的本地交叉扩展取类型。
 */
type BusinessCardEditParamList = RootStackParamList & {
  BusinessCardEdit: { id?: string } | undefined
}
type NavigationProp = NativeStackNavigationProp<BusinessCardEditParamList>
type BusinessCardEditRoute = RouteProp<BusinessCardEditParamList, 'BusinessCardEdit'>

interface BusinessCard {
  id: string
  name: string
  title?: string | null
  company?: string | null
  phone?: string | null
  email?: string | null
  wechat?: string | null
  address?: string | null
  avatar?: string | null
  intro?: string | null
  template?: string | null
  qrCode?: string | null
  isPublic?: boolean
}

interface CardForm {
  name: string
  title: string
  company: string
  phone: string
  email: string
  wechat: string
  address: string
  avatar: string
  intro: string
  template: string
  qrCode: string
  isPublic: boolean
}

const EMPTY_FORM: CardForm = {
  name: '',
  title: '',
  company: '',
  phone: '',
  email: '',
  wechat: '',
  address: '',
  avatar: '',
  intro: '',
  template: 'minimal',
  qrCode: '',
  isPublic: true,
}

const NAME_MAX = 100
const TITLE_MAX = 100
const COMPANY_MAX = 200
const PHONE_MAX = 20
const EMAIL_MAX = 200
const WECHAT_MAX = 100
const ADDRESS_MAX = 300
const AVATAR_MAX = 500
const INTRO_MAX = 2000
const QR_MAX = 500
const PHONE_RE = /^\+?[0-9]{7,20}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

interface CardFieldDef {
  key: 'name' | 'title' | 'company' | 'phone' | 'email' | 'wechat' | 'address' | 'avatar' | 'qrCode'
  labelKey: string
  placeholderKey: string
  maxLength: number
  keyboardType?: 'default' | 'phone-pad' | 'email-address'
  autoCapitalize?: 'none'
}

const TEMPLATE_VALUES = ['minimal', 'business', 'creative'] as const

/** 单行文本字段与后端 `businessCardCreateSchema` 一一对应(顺序即渲染顺序) */
const CARD_FIELDS: CardFieldDef[] = [
  {
    key: 'name',
    labelKey: 'businessCardEdit.nameLabel',
    placeholderKey: 'businessCardEdit.namePlaceholder',
    maxLength: NAME_MAX,
  },
  {
    key: 'title',
    labelKey: 'businessCardEdit.fieldTitleLabel',
    placeholderKey: 'businessCardEdit.fieldTitlePlaceholder',
    maxLength: TITLE_MAX,
  },
  {
    key: 'company',
    labelKey: 'businessCardEdit.companyLabel',
    placeholderKey: 'businessCardEdit.companyPlaceholder',
    maxLength: COMPANY_MAX,
  },
  {
    key: 'phone',
    labelKey: 'businessCardEdit.phoneLabel',
    placeholderKey: 'businessCardEdit.phonePlaceholder',
    maxLength: PHONE_MAX,
    keyboardType: 'phone-pad',
  },
  {
    key: 'email',
    labelKey: 'businessCardEdit.emailLabel',
    placeholderKey: 'businessCardEdit.emailPlaceholder',
    maxLength: EMAIL_MAX,
    keyboardType: 'email-address',
    autoCapitalize: 'none',
  },
  {
    key: 'wechat',
    labelKey: 'businessCardEdit.wechatLabel',
    placeholderKey: 'businessCardEdit.wechatPlaceholder',
    maxLength: WECHAT_MAX,
    autoCapitalize: 'none',
  },
  {
    key: 'address',
    labelKey: 'businessCardEdit.addressLabel',
    placeholderKey: 'businessCardEdit.addressPlaceholder',
    maxLength: ADDRESS_MAX,
    autoCapitalize: 'none',
  },
  {
    key: 'avatar',
    labelKey: 'businessCardEdit.avatarLabel',
    placeholderKey: 'businessCardEdit.avatarPlaceholder',
    maxLength: AVATAR_MAX,
    autoCapitalize: 'none',
  },
  {
    key: 'qrCode',
    labelKey: 'businessCardEdit.qrCodeLabel',
    placeholderKey: 'businessCardEdit.qrCodePlaceholder',
    maxLength: QR_MAX,
    autoCapitalize: 'none',
  },
]

export default function BusinessCardEditScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const route = useRoute<BusinessCardEditRoute>()
  const editingId =
    typeof route.params?.id === 'string' && route.params.id.length > 0 ? route.params.id : null

  const [form, setForm] = useState<CardForm>(EMPTY_FORM)
  const [loading, setLoading] = useState(editingId !== null)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const loadDetail = useCallback(async () => {
    if (!editingId) return
    setLoading(true)
    setLoadError('')
    try {
      const res = await fetchApi<BusinessCard>(
        `/api/business-card/${encodeURIComponent(editingId)}`,
      )
      if (!res.success) throw new Error(apiFailureToText(res, t('businessCardEdit.loadFailed')))
      const card = res.data
      if (!card) throw new Error(t('businessCardEdit.loadFailed'))
      setForm({
        name: card.name ?? '',
        title: card.title ?? '',
        company: card.company ?? '',
        phone: card.phone ?? '',
        email: card.email ?? '',
        wechat: card.wechat ?? '',
        address: card.address ?? '',
        avatar: card.avatar ?? '',
        intro: card.intro ?? '',
        template: card.template ?? 'minimal',
        qrCode: card.qrCode ?? '',
        isPublic: card.isPublic ?? true,
      })
    } catch (e) {
      setLoadError(toFriendlyOr(e, t('businessCardEdit.loadFailed')))
    } finally {
      setLoading(false)
    }
  }, [editingId, t])

  useEffect(() => {
    void loadDetail()
  }, [loadDetail])

  const patch = <K extends keyof CardForm>(key: K, value: CardForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    setError('')
  }

  const submit = async () => {
    if (saving) return
    const name = form.name.trim()
    const phone = form.phone.trim()
    const email = form.email.trim()
    if (!name) {
      setError(t('businessCardEdit.nameRequired'))
      return
    }
    if (name.length > NAME_MAX) {
      setError(t('businessCardEdit.nameTooLong', { max: NAME_MAX }))
      return
    }
    if (form.title.trim().length > TITLE_MAX) {
      setError(t('businessCardEdit.titleTooLong', { max: TITLE_MAX }))
      return
    }
    if (form.company.trim().length > COMPANY_MAX) {
      setError(t('businessCardEdit.companyTooLong', { max: COMPANY_MAX }))
      return
    }
    if (phone && (!PHONE_RE.test(phone) || phone.length > PHONE_MAX)) {
      setError(t('businessCardEdit.phoneInvalid'))
      return
    }
    if (email && (!EMAIL_RE.test(email) || email.length > EMAIL_MAX)) {
      setError(t('businessCardEdit.emailInvalid'))
      return
    }
    if (form.wechat.trim().length > WECHAT_MAX) {
      setError(t('businessCardEdit.wechatTooLong', { max: WECHAT_MAX }))
      return
    }
    if (form.address.trim().length > ADDRESS_MAX) {
      setError(t('businessCardEdit.addressTooLong', { max: ADDRESS_MAX }))
      return
    }
    if (form.avatar.trim().length > AVATAR_MAX) {
      setError(t('businessCardEdit.avatarTooLong', { max: AVATAR_MAX }))
      return
    }
    if (form.intro.trim().length > INTRO_MAX) {
      setError(t('businessCardEdit.introTooLong', { max: INTRO_MAX }))
      return
    }
    if (form.qrCode.trim().length > QR_MAX) {
      setError(t('businessCardEdit.qrCodeTooLong', { max: QR_MAX }))
      return
    }
    setSaving(true)
    setError('')
    const body = {
      name,
      title: form.title.trim() || undefined,
      company: form.company.trim() || undefined,
      phone: phone || undefined,
      email: email || undefined,
      wechat: form.wechat.trim() || undefined,
      address: form.address.trim() || undefined,
      avatar: form.avatar.trim() || undefined,
      intro: form.intro.trim() || undefined,
      template: form.template,
      qrCode: form.qrCode.trim() || undefined,
      isPublic: form.isPublic,
    }
    try {
      const res = await fetchApi(`/api/business-card/${editingId ?? 'me'}`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
      if (!res.success) throw new Error(apiFailureToText(res, t('businessCardEdit.saveFailed')))
      navigation.goBack()
    } catch (e) {
      setError(toFriendlyOr(e, t('businessCardEdit.saveFailed')))
    } finally {
      setSaving(false)
    }
  }

  return (
    <View style={styles.container}>
      <NavChrome>
        <NavBar
          title={
            editingId ? t('businessCardEditPage.editTitle') : t('businessCardEdit.pageTitleCreate')
          }
          onBack={() => navigation.goBack()}
        />
      </NavChrome>

      {loading ? (
        <View style={styles.stateBox}>
          <Loading size={ICON_SIZES.xl} color={tokens.text.secondary} />
          <Text style={styles.muted}>{t('businessCardEdit.loading')}</Text>
        </View>
      ) : loadError ? (
        <View style={styles.body}>
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{loadError}</Text>
            <Button
              variant="outline"
              size="sm"
              style={styles.retryBtn}
              onPress={() => void loadDetail()}
            >
              <Text style={styles.retryText}>{t('businessCardEdit.retry')}</Text>
            </Button>
          </View>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <BrandHero
            colorScheme={resolvedTheme}
            eyebrow="IHUI AI"
            title={
              editingId
                ? t('businessCardEditPage.editTitle')
                : t('businessCardEdit.pageTitleCreate')
            }
            style={{ marginBottom: rnSpacing.sm }}
          />

          <Text style={styles.subtitle}>{t('businessCardEdit.subtitle')}</Text>
          <View style={styles.card}>
            <View style={styles.cardHead}>
              <CreditCard size={ICON_SIZES.lg} color={tokens.brandAccent.deep} />
              <Text style={styles.cardTitle}>{t('businessCardEdit.cardInfo')}</Text>
            </View>

            {CARD_FIELDS.map((field) => (
              <View key={field.key} style={styles.field}>
                <Text style={styles.label}>{t(field.labelKey)}</Text>
                <TextField
                  colorScheme={resolvedTheme}
                  value={form[field.key]}
                  onChangeText={(v) => patch(field.key, v)}
                  placeholder={t(field.placeholderKey)}
                  keyboardType={field.keyboardType}
                  autoCapitalize={field.autoCapitalize}
                  maxLength={field.maxLength}
                  style={styles.input}
                />
              </View>
            ))}

            <View style={styles.field}>
              <Text style={styles.label}>{t('businessCardEditPage.bioLabel')}</Text>
              <TextField
                colorScheme={resolvedTheme}
                value={form.intro}
                onChangeText={(v) => patch('intro', v)}
                placeholder={t('businessCardEdit.introPlaceholder')}
                multiline
                textAlignVertical="top"
                maxLength={INTRO_MAX}
                style={[styles.input, styles.textarea]}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>{t('businessCardEdit.templateLabel')}</Text>
              {/* 模板/可见性选择统一走共享 CategoryMenu(换行平铺) */}
              <CategoryMenu
                items={TEMPLATE_VALUES.map((value) => ({
                  id: value,
                  label: t(
                    `businessCardEdit.template${value.charAt(0).toUpperCase()}${value.slice(1)}`,
                  ),
                }))}
                selectedId={form.template}
                onSelect={(id) => patch('template', id as (typeof TEMPLATE_VALUES)[number])}
                colorScheme={resolvedTheme}
                testID="business-card-template-bar"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>{t('businessCardEdit.visibilityLabel')}</Text>
              <CategoryMenu
                items={[
                  {
                    id: 'public',
                    label: t('businessCardEdit.visibilityPublic'),
                    icon: Eye,
                    iconSize: ICON_SIZES.sm,
                  },
                  {
                    id: 'private',
                    label: t('businessCardEdit.visibilityPrivate'),
                    icon: EyeOff,
                    iconSize: ICON_SIZES.sm,
                  },
                ]}
                selectedId={form.isPublic ? 'public' : 'private'}
                onSelect={(id) => patch('isPublic', id === 'public')}
                colorScheme={resolvedTheme}
                testID="business-card-visibility-bar"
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
                <Save size={ICON_SIZES.md} color={tokens.brand.ctaForeground} />
              )}
              <Text style={styles.primaryBtnText}>
                {saving ? t('businessCardEdit.submitting') : t('businessCardEdit.submitSave')}
              </Text>
            </Button>
          </View>
        </ScrollView>
      )}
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
  stateBox: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: rnSpacing.sm },
  muted: { fontSize: rnType.bodySm.size, color: tokens.text.secondary },
  errorBox: {
    padding: rnSpacing.md,
    gap: rnSpacing.sm,
    borderRadius: rnRadiusFor.card,
    borderWidth: STROKE_WIDTH.base,
    borderColor: tokens.stroke.danger,
    backgroundColor: tokens.surface.card,
  },
  errorText: { fontSize: rnType.label.size, color: tokens.danger.deepText },
  retryBtn: {
    alignSelf: 'flex-start',
  },
  retryText: {
    fontSize: rnType.label.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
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
  textarea: { minHeight: 100, lineHeight: 21 },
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
