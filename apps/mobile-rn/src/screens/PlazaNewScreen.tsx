// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { Button } from '@ihui/ui-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnControlHeight,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { BrandHero, TextField } from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { NavBar } from '../components/NavBar'
import { NavChrome } from '../components/NavChrome'
import { appAlert } from '../components/BottomPops'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

/**
 * 发布需求(广场新建)—— 对齐 web /plaza/new。
 * 契约实读自 apps/api/src/routes/plaza.ts:42-54 createPlazaSchema:
 * title 2-200、description 10-10000、lowestPrice/peakPrice>0、contact≤200、
 * cycle/cycleUnit≤50/20、closingTime 需 ISO datetime;服务端另校验起步价不得高于最高价。
 */
type Nav = NativeStackNavigationProp<RootStackParamList>

export default function PlazaNewScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<Nav>()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [contact, setContact] = useState('')
  const [lowestPrice, setLowestPrice] = useState('')
  const [peakPrice, setPeakPrice] = useState('')
  const [cycle, setCycle] = useState('')
  const [saving, setSaving] = useState(false)

  const onSubmit = useCallback(async () => {
    const trimmedTitle = title.trim()
    const trimmedDesc = description.trim()
    if (trimmedTitle.length < 2 || trimmedDesc.length < 10) {
      appAlert(t('common.error'), t('plazaNew.validationHint'))
      return
    }
    const low = lowestPrice.trim() === '' ? undefined : Number(lowestPrice)
    const peak = peakPrice.trim() === '' ? undefined : Number(peakPrice)
    if (
      (low !== undefined && !Number.isFinite(low)) ||
      (peak !== undefined && !Number.isFinite(peak))
    ) {
      appAlert(t('common.error'), t('plazaNew.priceInvalid'))
      return
    }
    if (low !== undefined && peak !== undefined && low > peak) {
      appAlert(t('common.error'), t('plazaNew.priceOrder'))
      return
    }
    const body: Record<string, unknown> = { title: trimmedTitle, description: trimmedDesc }
    if (contact.trim()) body.contact = contact.trim()
    if (cycle.trim()) body.cycle = cycle.trim()
    if (low !== undefined) body.lowestPrice = low
    if (peak !== undefined) body.peakPrice = peak

    setSaving(true)
    try {
      const res = await fetchApi<{ id: string }>('/api/plaza', {
        method: 'POST',
        body: JSON.stringify(body),
      })
      if (!res.success) {
        appAlert(t('common.error'), res.error || t('plazaNew.failed'))
        return
      }
      appAlert(t('plazaNew.success'))
      navigation.goBack()
    } catch {
      appAlert(t('common.error'), t('plazaNew.failed'))
    } finally {
      setSaving(false)
    }
  }, [contact, cycle, description, lowestPrice, navigation, peakPrice, t, title])

  const styles = makeStyles()

  return (
    <View style={styles.container}>
      <NavChrome>
        <NavBar title={t('plazaNew.title')} onBack={() => navigation.goBack()} />
      </NavChrome>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={t('plazaNew.title')}
          style={{ marginBottom: rnSpacing.sm }}
        />

        <Text style={styles.hint}>{t('plazaNew.subtitle')}</Text>

        <Text style={styles.label}>{t('plazaNew.fieldTitle')}</Text>
        <TextField
          colorScheme={resolvedTheme}
          value={title}
          onChangeText={setTitle}
          placeholder={t('plazaNew.titlePlaceholder')}
          maxLength={200}
          style={styles.input}
          editable={!saving}
        />

        <Text style={styles.label}>{t('plazaNew.fieldDescription')}</Text>
        <TextField
          colorScheme={resolvedTheme}
          value={description}
          onChangeText={setDescription}
          placeholder={t('plazaNew.descriptionPlaceholder')}
          multiline
          numberOfLines={8}
          style={[styles.input, styles.descInput]}
          editable={!saving}
        />

        <View style={styles.row}>
          <View style={styles.rowCell}>
            <Text style={styles.label}>{t('plazaNew.lowestPrice')}</Text>
            <TextField
              colorScheme={resolvedTheme}
              value={lowestPrice}
              onChangeText={setLowestPrice}
              keyboardType="decimal-pad"
              placeholder={t('plazaNew.pricePlaceholder')}
              style={styles.input}
              editable={!saving}
            />
          </View>
          <View style={styles.rowCell}>
            <Text style={styles.label}>{t('plazaNew.peakPrice')}</Text>
            <TextField
              colorScheme={resolvedTheme}
              value={peakPrice}
              onChangeText={setPeakPrice}
              keyboardType="decimal-pad"
              placeholder={t('plazaNew.pricePlaceholder')}
              style={styles.input}
              editable={!saving}
            />
          </View>
        </View>

        <Text style={styles.label}>{t('plazaNew.contactLabel')}</Text>
        <TextField
          colorScheme={resolvedTheme}
          value={contact}
          onChangeText={setContact}
          placeholder={t('plazaNew.contactPlaceholder')}
          maxLength={200}
          style={styles.input}
          editable={!saving}
        />

        <Text style={styles.label}>{t('plazaNew.cycle')}</Text>
        <TextField
          colorScheme={resolvedTheme}
          value={cycle}
          onChangeText={setCycle}
          placeholder={t('plazaNew.cyclePlaceholder')}
          maxLength={50}
          style={styles.input}
          editable={!saving}
        />

        <Button
          variant="default"
          size="touch"
          style={saving && styles.submitDisabled}
          onPress={() => void onSubmit()}
          disabled={saving}
        >
          <Text style={styles.submitText}>
            {saving ? t('plazaNew.submitting') : t('plazaNew.submit')}
          </Text>
        </Button>
      </ScrollView>
    </View>
  )
}

function makeStyles() {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tokens.surface.bg },
    body: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingHorizontal: rnSpacingFor.pagePadX,
      gap: rnSpacing.xs,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    hint: {
      fontSize: rnType.bodySm.size,
      color: tokens.text.secondary,
      marginBottom: rnSpacing['xs-loose'],
    },
    label: {
      fontSize: rnType.body.size,
      color: tokens.text.secondary,
      marginTop: rnSpacing['sm-loose'],
    },
    input: {
      height: rnControlHeight.touch,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadiusFor.control,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tokens.stroke.strong,
      color: tokens.text.primary,
      fontSize: rnType.strong.size,
      backgroundColor: tokens.surface.inputBg,
    },
    descInput: {
      height: 176,
      paddingTop: rnSpacing.md,
      paddingBottom: rnSpacing.md,
      textAlignVertical: 'top',
    },
    row: { flexDirection: 'row', gap: rnSpacing.md },
    rowCell: { flex: 1 },
    submit: {
      marginTop: rnSpacing.xl,
    },
    submitDisabled: { opacity: 0.5 },
    submitText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.brand.ctaForeground,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
