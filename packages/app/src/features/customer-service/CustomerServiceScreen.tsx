// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'

import { useMemo } from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { CustomerServiceInfo, CustomerServiceScreenProps } from '../../types'
import { BackChevron } from '../../components/BackChevron'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { glassHeaderStyle } from '../../theme/glass-header'

/** 客服共享屏 — props 注入式跨端组件 */
export type { CustomerServiceInfo, CustomerServiceScreenProps }

export function CustomerServiceScreen({
  t,
  info,
  loading,
  error,
  onCall,
  onEmail,
  onBack,
  onRetry,
  colorScheme = 'light',
}: CustomerServiceScreenProps & { onRetry?: () => void }) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) {
    return (
      <View style={styles.container}>
        <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
      </View>
    )
  }

  if (error || !info) {
    return (
      <View style={styles.container}>
        <ErrorState
          message={error || t('customerService.empty')}
          onRetry={onRetry}
          colorScheme={colorScheme}
        />
      </View>
    )
  }

  // 后端在生产环境把 phone/email 脱敏成 "***"、workingHours 返回空串。
  // 原样上屏会出现「服务时间: 」空值 + 「客服电话 ***」,像页面坏了。
  // 端上只呈现真实可用的信息:掩码/空值整行不渲染,不伪造联系方式。
  const phone = info.phone?.trim() && info.phone !== '***' ? info.phone : ''
  const email = info.email?.trim() && info.email !== '***' ? info.email : ''
  const workingHours = info.workingHours?.trim() ?? ''
  const hasContacts = Boolean(phone || email)

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
        <Text style={styles.title}>{t('customerService.title')}</Text>
      </View>

      <View style={styles.body}>
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.label}>{t('customerService.status')}</Text>
            <View style={[styles.dot, info.online ? styles.dotOnline : styles.dotOffline]} />
            <Text style={[styles.statusText, info.online ? styles.textOnline : styles.textOffline]}>
              {info.online ? t('customerService.online') : t('customerService.offline')}
            </Text>
          </View>
          {workingHours ? (
            <Text style={styles.workHours}>
              {t('customerService.workingHours')}: {workingHours}
            </Text>
          ) : null}
        </View>

        {hasContacts ? (
          <View style={styles.card}>
            {phone ? (
              <TouchableOpacity
                style={styles.contactRow}
                onPress={onCall}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
              >
                <Text style={styles.label}>{t('customerService.phone')}</Text>
                <Text style={styles.value}>{phone}</Text>
              </TouchableOpacity>
            ) : null}
            {email ? (
              <TouchableOpacity
                style={[styles.contactRow, phone ? styles.contactRowLast : null]}
                onPress={onEmail}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
              >
                <Text style={styles.label}>{t('customerService.email')}</Text>
                <Text style={styles.value}>{email}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
      gap: rnSpacing.md,
    
      ...glassHeaderStyle(tk),
    },
    title: { fontSize: rnType.heading.size, fontWeight: FONT_WEIGHTS.bold, color: tk.text.primary },
    body: { padding: rnSpacing['md-loose'] },
    card: {
      padding: rnSpacing['md-loose'],
      marginBottom: rnSpacing.md,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.light,
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    label: { fontSize: rnType.body.size, color: tk.text.secondary },
    dot: { width: 8, height: 8, borderRadius: rnRadius.md },
    dotOnline: { backgroundColor: tk.success.DEFAULT },
    dotOffline: { backgroundColor: tk.text.secondary },
    statusText: { fontSize: rnType.body.size, fontWeight: FONT_WEIGHTS.semibold },
    textOnline: { color: tk.success.deepText },
    textOffline: { color: tk.text.medium },
    workHours: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.medium },
    contactRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: rnSpacing['sm-loose'],
    },
    contactRowLast: { marginTop: rnSpacing.sm },
    value: { fontSize: rnType.body.size, color: tk.text.primary },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
