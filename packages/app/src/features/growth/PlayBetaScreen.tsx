// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { rnType, FONT_WEIGHTS, rnRadiusFor, rnSpacing } from '@ihui/design-tokens'
import { CheckCircle2, ExternalLink, Smartphone } from 'lucide-react-native'

import {
  PLAY_BETA_FAQ as FAQ_KEYS,
  PLAY_BETA_SUCCESS_STEPS,
  PLAY_BETA_TESTING_URL,
} from '@ihui/shared/data/growth'
import { Input, Tappable } from '@ihui/ui-native'

import type { TFunction } from '../../types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { PageShell } from '../../components/PageShell'

export { PLAY_BETA_TESTING_URL } from '@ihui/shared/data/growth'

export interface PlayBetaSubmitInput {
  email: string
  locale: string
  agreedPrivacy: boolean
}

export interface PlayBetaScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  /** 当前语言(报名记录里要带,和 web 提交同一份字段) */
  locale: string
  onSubmit: (input: PlayBetaSubmitInput) => Promise<{ ok: boolean; error?: string }>
  /** 打开外部地址(Play 内测页) */
  onOpenUrl: (url: string) => void
  /** 隐私政策(站内页,由端内拼站点前缀) */
  onOpenPrivacy: () => void
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Beta 内测报名原生屏（对齐 web `/play-beta`，2026-12-14）。
 *
 * 表单在 App 内真能提交(web 的 `POST /api/play-testers/register` 是公开端点)。
 * 放在 App 里看着有点绕——报名是为了装 Android 测试版——但这是 web 页面的等价承载:
 * 已装正式版的用户想把同一台机器换成测试版,照样得走这条报名队列。
 */
export function PlayBetaScreen({
  t,
  colorScheme,
  onBack,
  locale,
  onSubmit,
  onOpenUrl,
  onOpenPrivacy,
}: PlayBetaScreenProps) {
  const tk = getTokens(colorScheme ?? 'light')
  const styles = useMemo(() => createStyles(tk), [tk])

  const [email, setEmail] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState('')

  const submit = async () => {
    if (!agreed || !email) return
    if (!EMAIL_RE.test(email)) {
      setStatus('error')
      setErrorMsg(t('playBeta.errors.invalidEmail'))
      return
    }
    setStatus('loading')
    setErrorMsg('')
    const r = await onSubmit({
      email: email.trim(),
      locale,
      agreedPrivacy: agreed,
    })
    if (r.ok) setStatus('success')
    else {
      setStatus('error')
      setErrorMsg(r.error || t('playBeta.errors.generic'))
    }
  }

  const whyItems = readList(t, 'playBeta.why.items')

  return (
    <PageShell
      style={styles.container}
      title={t('playBeta.hero.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <View style={styles.badge}>
            <Smartphone size={12} color={tk.text.secondary} />
            <Text style={styles.badgeText}>{t('playBeta.hero.badge')}</Text>
          </View>
          <Text style={styles.h1}>{t('playBeta.hero.title')}</Text>
          <Text style={styles.subtitle}>{t('playBeta.hero.subtitle')}</Text>
        </View>

        {status === 'success' ? (
          <>
            <View style={styles.card}>
              <View style={styles.successHead}>
                <CheckCircle2 size={32} color={tk.success.deepText} />
                <Text style={styles.sectionTitle}>{t('playBeta.success.title')}</Text>
                <Text style={styles.cardDesc}>{t('playBeta.success.desc')}</Text>
              </View>
              {PLAY_BETA_SUCCESS_STEPS.map((s, idx) => (
                <View key={s} style={styles.stepRow}>
                  <View style={styles.stepIndex}>
                    <Text style={styles.stepIndexText}>{idx + 1}</Text>
                  </View>
                  <Text style={styles.stepText}>{t(`playBeta.success.${s}`)}</Text>
                </View>
              ))}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{t('playBeta.join.title')}</Text>
              <Text style={styles.cardDesc}>{t('playBeta.join.desc')}</Text>
              <Tappable
                accessibilityRole="link"
                style={styles.cta}
                onPress={() => onOpenUrl(PLAY_BETA_TESTING_URL)}
              >
                <ExternalLink size={15} color={tk.brand.ctaForeground} />
                <Text style={styles.ctaText}>{t('playBeta.join.button')}</Text>
              </Tappable>
              <Text style={styles.hint}>{t('playBeta.join.hint')}</Text>
            </View>
          </>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{t('playBeta.why.title')}</Text>
              {whyItems.map((item, idx) => (
                <View key={idx} style={styles.benefitRow}>
                  <CheckCircle2 size={13} color={tk.success.deepText} />
                  <Text style={styles.benefitText}>{item}</Text>
                </View>
              ))}
            </View>

            <View style={styles.card}>
              <Text style={styles.fieldLabel}>{t('playBeta.form.email')}</Text>
              <Input
                plain
                value={email}
                onChangeText={setEmail}
                placeholder={t('playBeta.form.emailPlaceholder')}
                placeholderTextColor={tk.text.medium}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
                accessibilityLabel={t('playBeta.form.email')}
              />

              <Tappable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: agreed }}
                style={styles.agreeRow}
                onPress={() => setAgreed((v) => !v)}
              >
                <View style={[styles.checkbox, agreed ? styles.checkboxOn : null]}>
                  {agreed ? <CheckCircle2 size={12} color={tk.brand.ctaForeground} /> : null}
                </View>
                <Text style={styles.agreeText}>
                  {t('playBeta.form.privacyPrefix')}{' '}
                  <Text style={styles.privacyLink} onPress={onOpenPrivacy}>
                    {t('playBeta.form.privacyLink')}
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
                <Smartphone size={15} color={tk.brand.ctaForeground} />
                <Text style={styles.ctaText}>
                  {status === 'loading' ? t('playBeta.form.submitting') : t('playBeta.form.submit')}
                </Text>
              </Tappable>
            </View>
          </>
        )}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('playBeta.faq.title')}</Text>
          {FAQ_KEYS.map((item) => (
            <View key={item.q} style={styles.faqItem}>
              <Text style={styles.faqQ}>{t(`playBeta.${item.q}`)}</Text>
              <Text style={styles.faqA}>{t(`playBeta.${item.a}`)}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </PageShell>
  )
}

function readList(t: TFunction, prefix: string): string[] {
  const out: string[] = []
  for (let i = 0; i < 20; i += 1) {
    const v = t(`${prefix}.${i}`)
    if (v === `${prefix}.${i}` || !v) break
    out.push(v)
  }
  return out
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    scroll: {
      paddingVertical: rnSpacing.md,
      paddingBottom: rnSpacing['4xl'],
      gap: rnSpacing.md,
    },

    hero: {
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
    },
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
    },
    badgeText: { fontSize: rnType.caption.size, color: tk.text.secondary },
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
      backgroundColor: tk.surface.card,
      borderRadius: rnRadiusFor.card,
      padding: rnSpacing.md,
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
    },
    successHead: { alignItems: 'center', gap: rnSpacing.xs },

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
    stepRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
    },
    stepIndex: {
      minWidth: rnSpacing.lg,
      height: rnSpacing.lg,
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepIndexText: {
      fontSize: rnType.badge.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    stepText: {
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
      minHeight: 44,
      borderRadius: rnRadiusFor.control,
      borderWidth: 1,
      borderColor: tk.stroke.field,
      backgroundColor: tk.surface.inputBg,
      paddingHorizontal: rnSpacing.sm,
      fontSize: rnType.body.size,
      color: tk.text.primary,
    },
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
    checkboxOn: { backgroundColor: tk.brand.cta, borderColor: tk.brand.cta },
    agreeText: {
      flex: 1,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.size * 1.6,
      color: tk.text.secondary,
    },
    privacyLink: { color: tk.brand.cta, fontWeight: FONT_WEIGHTS.medium },
    errorText: { fontSize: rnType.label.size, color: tk.danger.DEFAULT },
    cta: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing['2xs'],
      minHeight: 44,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.brand.cta,
    },
    ctaDisabled: { opacity: 0.5 },
    ctaText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    hint: {
      fontSize: rnType.caption.size,
      color: tk.text.medium,
      textAlign: 'center',
    },

    faqItem: { gap: rnSpacing['2xs'] },
    faqQ: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    faqA: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.size * 1.6,
      color: tk.text.secondary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
