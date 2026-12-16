// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  ICON_SIZES,
  rnType,
  FONT_WEIGHTS,
  rnControlHeight,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { ArrowRight, CheckCircle2, Mail, ShieldCheck } from 'lucide-react-native'

import { badgeBox, cardSurface, Input, Tappable } from '@ihui/ui-native'

import {
  NEWSLETTER_INTERESTS,
  NEWSLETTER_RECOMMENDED,
  type NewsletterInterest,
} from '@ihui/shared/data/growth'

import type { TFunction } from '../../types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { PageShell } from '../../components/PageShell'
import { readList } from './read-list'

export { NEWSLETTER_INTERESTS, NEWSLETTER_RECOMMENDED } from '@ihui/shared/data/growth'
export type { NewsletterInterest } from '@ihui/shared/data/growth'

export interface NewsletterSubscribeInput {
  email: string
  interests: NewsletterInterest[]
  agreedPrivacy: boolean
}

export interface NewsletterScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  /** 提交订阅(平台注入:POST /api/newsletter/subscribe);失败时回错误文案 */
  onSubmit: (input: NewsletterSubscribeInput) => Promise<{ ok: boolean; error?: string }>
  /** 推荐阅读(平台决定跳原生文章屏还是浏览器) */
  onOpenArticle: (slug: string) => void
  /** 隐私政策 */
  onOpenPrivacy: () => void
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * 订阅简报原生屏（对齐 web `/newsletter`，2026-12-14）。
 *
 * 表单在 App 内**真能提交**:web 那条 `POST /api/newsletter/subscribe` 是公开端点,
 * 不需要登录,所以手机上订阅和电脑上订阅是同一件事、进同一份名单。平台层只注入
 * `onSubmit`,共享层不碰网络。
 */
export function NewsletterScreen({
  t,
  colorScheme,
  onBack,
  onSubmit,
  onOpenArticle,
  onOpenPrivacy,
}: NewsletterScreenProps) {
  const tk = getTokens(colorScheme ?? 'light')
  const styles = useMemo(() => createStyles(tk), [tk])

  const [email, setEmail] = useState('')
  const [interests, setInterests] = useState<NewsletterInterest[]>([])
  const [agreed, setAgreed] = useState(false)
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState('')

  const toggle = (tag: NewsletterInterest) => {
    setInterests((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]))
  }

  const submit = async () => {
    if (!agreed || !email) return
    if (!EMAIL_RE.test(email)) {
      setStatus('error')
      setErrorMsg(t('newsletter.errors.invalidEmail'))
      return
    }
    setStatus('loading')
    setErrorMsg('')
    const r = await onSubmit({
      email: email.trim(),
      interests,
      agreedPrivacy: agreed,
    })
    if (r.ok) setStatus('success')
    else {
      setStatus('error')
      setErrorMsg(r.error || t('newsletter.errors.generic'))
    }
  }

  const benefits = readList(t, 'newsletter.benefits.items')

  return (
    <PageShell
      style={styles.container}
      title={t('newsletter.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <View style={styles.badge}>
            <Mail size={ICON_SIZES.xs} color={tk.text.secondary} />
            <Text style={styles.badgeText}>{t('newsletter.hero.badge')}</Text>
          </View>
          <Text style={styles.h1}>{t('newsletter.hero.title')}</Text>
          <Text style={styles.subtitle}>{t('newsletter.hero.subtitle')}</Text>
        </View>

        {status === 'success' ? (
          <View style={styles.successCard}>
            <CheckCircle2 size={36} color={tk.success.deepText} />
            <Text style={styles.successTitle}>{t('newsletter.success.title')}</Text>
            <Text style={styles.cardDesc}>{t('newsletter.success.desc')}</Text>

            <Text style={styles.sectionTitle}>{t('newsletter.success.recommended')}</Text>
            {NEWSLETTER_RECOMMENDED.map((a) => (
              <Tappable
                key={a.slug}
                accessibilityRole="link"
                style={styles.articleRow}
                onPress={() => onOpenArticle(a.slug)}
              >
                <Text style={styles.articleTitle}>{t(`newsletter.${a.key}.title`)}</Text>
                <ArrowRight size={ICON_SIZES.sm} color={tk.text.medium} />
              </Tappable>
            ))}
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{t('newsletter.benefits.title')}</Text>
              {benefits.map((b, idx) => (
                <View key={idx} style={styles.benefitRow}>
                  <CheckCircle2 size={ICON_SIZES.sm} color={tk.success.deepText} />
                  <Text style={styles.benefitText}>{b}</Text>
                </View>
              ))}
            </View>

            <View style={styles.card}>
              <Text style={styles.fieldLabel}>{t('newsletter.form.email')}</Text>
              <Input
                plain
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={tk.text.medium}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
                accessibilityLabel={t('newsletter.form.email')}
              />

              <Text style={styles.fieldLabel}>{t('newsletter.form.interests')}</Text>
              <View style={styles.tagGrid}>
                {NEWSLETTER_INTERESTS.map((tag) => {
                  const on = interests.includes(tag)
                  return (
                    <Tappable
                      key={tag}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      style={[styles.tagChip, on ? styles.tagChipOn : null]}
                      onPress={() => toggle(tag)}
                    >
                      <Text style={[styles.tagText, on ? styles.tagTextOn : null]}>
                        {t(`newsletter.form.tags.${tag}`)}
                      </Text>
                    </Tappable>
                  )
                })}
              </View>

              <Tappable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: agreed }}
                style={styles.agreeRow}
                onPress={() => setAgreed((v) => !v)}
              >
                <View style={[styles.checkbox, agreed ? styles.checkboxOn : null]}>
                  {agreed ? (
                    <CheckCircle2 size={ICON_SIZES.xs} color={tk.brand.ctaForeground} />
                  ) : null}
                </View>
                <Text style={styles.agreeText}>
                  {t('newsletter.form.privacyPrefix')}{' '}
                  <Text style={styles.privacyLink} onPress={onOpenPrivacy}>
                    {t('newsletter.form.privacyLink')}
                  </Text>
                </Text>
              </Tappable>

              {status === 'error' ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

              <Tappable
                accessibilityRole="button"
                accessibilityState={{
                  disabled: status === 'loading' || !agreed || !email,
                }}
                style={[
                  styles.cta,
                  status === 'loading' || !agreed || !email ? styles.ctaDisabled : null,
                ]}
                onPress={submit}
              >
                <Mail size={ICON_SIZES.md} color={tk.brand.ctaForeground} />
                <Text style={styles.ctaText}>
                  {status === 'loading'
                    ? t('newsletter.form.submitting')
                    : t('newsletter.form.submit')}
                </Text>
              </Tappable>
            </View>
          </>
        )}

        <View style={styles.note}>
          <ShieldCheck size={ICON_SIZES.sm} color={tk.text.medium} />
          <Text style={styles.noteText}>{t('newsletter.errors.generic')}</Text>
        </View>
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    scroll: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.md,
    },

    hero: {
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
    },
    badge: {
      ...badgeBox,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      backgroundColor: tk.surface.muted,
    },
    badgeText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    h1: {
      fontSize: rnType.headline.size,
      lineHeight: rnType.headline.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      textAlign: 'center',
    },
    subtitle: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.size * 1.6,
      color: tk.text.secondary,
      textAlign: 'center',
    },

    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      gap: rnSpacing.sm,
    },
    sectionTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardDesc: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.size * 1.6,
      color: tk.text.secondary,
      textAlign: 'center',
    },
    benefitRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
    },
    benefitText: {
      flex: 1,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.size * 1.6,
      color: tk.text.secondary,
    },

    fieldLabel: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    input: {
      minHeight: rnControlHeight.touch,
      borderRadius: rnRadiusFor.control,
      borderWidth: 1,
      borderColor: tk.stroke.field,
      backgroundColor: tk.surface.inputBg,
      paddingHorizontal: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    tagGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.xs },
    tagChip: {
      minHeight: rnControlHeight.compact,
      justifyContent: 'center',
      paddingHorizontal: rnSpacing['sm-loose'],
      borderRadius: rnRadiusFor.chip,
      borderWidth: 1,
      borderColor: tk.stroke.subtle,
    },
    tagChipOn: {
      borderColor: tk.stroke.selected,
      backgroundColor: tk.surface.muted,
    },
    tagText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    tagTextOn: { color: tk.text.primary, fontWeight: FONT_WEIGHTS.medium },

    agreeRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
      minHeight: 32,
    },
    checkbox: {
      width: 18,
      height: 18,
      borderRadius: rnRadiusFor.tiny,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // r3-cta-exempt: 勾选框实心块不承载文字,勾号 CheckCircle2 在渲染处以 tk.brand.ctaForeground 压在其上 until 2027-02-14
    checkboxOn: { backgroundColor: tk.brand.cta, borderColor: tk.brand.cta },
    agreeText: {
      flex: 1,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.size * 1.6,
      color: tk.text.secondary,
    },
    privacyLink: { color: tk.brand.cta, fontWeight: FONT_WEIGHTS.medium },
    errorText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.danger.DEFAULT,
    },
    cta: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing['2xs'],
      minHeight: rnControlHeight.touch,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.brand.cta,
    },
    ctaDisabled: { opacity: 0.5 },
    ctaText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },

    successCard: {
      ...cardSurface(tk),
      alignItems: 'center',
      gap: rnSpacing.sm,
      padding: rnSpacing.md,
    },
    successTitle: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    articleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
      alignSelf: 'stretch',
      minHeight: 44,
      paddingHorizontal: rnSpacing.sm,
      borderRadius: rnRadiusFor.control,
      borderWidth: 1,
      borderColor: tk.stroke.subtle,
    },
    articleTitle: {
      flex: 1,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.primary,
    },

    note: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
      padding: rnSpacing.sm,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.surface.muted,
    },
    noteText: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.size * 1.6,
      color: tk.text.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
