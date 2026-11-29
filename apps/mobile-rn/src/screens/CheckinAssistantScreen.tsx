// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { CalendarCheck, Check, Plus, Trash2, X } from 'lucide-react-native'
import { fetchApi } from '@ihui/api-client'
import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { TextField } from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { NavBar } from '../components/NavBar'
import { NavChrome } from '../components/NavChrome'
import { WorkbuddyTaskSection } from '../components/WorkbuddyTaskSection'
import { appAlert } from '../components/BottomPops'
import { useI18n } from '../i18n'
import { useRefreshOnFocus } from '../hooks'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

const PLATFORMS = ['trae', 'workbuddy', 'qoder', 'minimax'] as const

interface CheckinAccount {
  id: number
  name: string
  platform: string
  enabled: boolean
  device_map?: Record<string, unknown>
  last_record?: { ok: boolean; credits?: number | null } | null
}

/**
 * 移动端签到助手 + 个人号池(2026-10-23 立)。
 * 与 Web `/checkin`、`/account-pool` 共用后端(/api/checkin/*、/api/account-pool),
 * 数据天然互通;device_map.pool_account_id 存在 = 已进入当前用户的个人号池。
 */
export default function CheckinAssistantScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const [list, setList] = useState<CheckinAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [adding, setAdding] = useState(false)
  const [platform, setPlatform] = useState<(typeof PLATFORMS)[number]>('trae')
  const [name, setName] = useState('')
  const [jwt, setJwt] = useState('')
  const [refreshToken, setRefreshToken] = useState('')

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true)
    else setLoading(true)
    try {
      const res = await fetchApi<{ accounts: CheckinAccount[] }>('/api/checkin/accounts')
      if (res.success) setList(res.data?.accounts ?? [])
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  // 回屏(导航焦点回到本屏)重取:账号池可能在别处被改动,只靠首挂会看到陈旧列表。
  // 必须传稳定引用 —— 每次 render 新建回调会让 focus effect 反复退订/订阅,变成「每次重渲都拉」。
  const refreshOnReappear = useCallback(() => {
    void load(true)
  }, [load])
  useRefreshOnFocus(refreshOnReappear)

  const stats = useMemo(() => {
    const synced = list.filter((a) => Boolean(a.device_map?.pool_account_id)).length
    return { total: list.length, synced, enabled: list.filter((a) => a.enabled).length }
  }, [list])

  const checkin = async (acc: CheckinAccount) => {
    setBusyId(acc.id)
    try {
      const res = await fetchApi(`/api/checkin/accounts/${acc.id}/checkin`, { method: 'POST' })
      if (!res.success) appAlert(t('checkinAssistant.actionFailed'), res.error)
      else void load(true)
    } finally {
      setBusyId(null)
    }
  }

  const toggle = async (acc: CheckinAccount) => {
    setBusyId(acc.id)
    try {
      const res = await fetchApi(`/api/checkin/accounts/${acc.id}/enabled`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled: !acc.enabled }),
      })
      if (!res.success) appAlert(t('checkinAssistant.actionFailed'), res.error)
      else void load(true)
    } finally {
      setBusyId(null)
    }
  }

  const remove = (acc: CheckinAccount) => {
    appAlert(
      t('checkinAssistant.delete'),
      t('checkinAssistant.deleteConfirm', { name: acc.name }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('checkinAssistant.delete'),
          style: 'destructive',
          onPress: () => {
            void (async () => {
              const res = await fetchApi(`/api/checkin/accounts/${acc.id}`, { method: 'DELETE' })
              if (!res.success) appAlert(t('checkinAssistant.actionFailed'), res.error)
              else void load(true)
            })()
          },
        },
      ],
    )
  }

  const submit = async () => {
    if (!name.trim() || !jwt.trim()) return
    setAdding(true)
    try {
      const res = await fetchApi('/api/checkin/accounts', {
        method: 'POST',
        body: JSON.stringify({
          platform,
          name: name.trim(),
          jwt: jwt.trim(),
          device_map: refreshToken.trim() ? { refresh_token: refreshToken.trim() } : {},
        }),
      })
      if (!res.success) {
        appAlert(t('checkinAssistant.actionFailed'), res.error)
        return
      }
      setName('')
      setJwt('')
      setRefreshToken('')
      void load(true)
    } finally {
      setAdding(false)
    }
  }

  return (
    <View style={styles.container}>
      <NavChrome>
        <NavBar title={t('checkinAssistant.title')} onBack={() => navigation.goBack()} />
      </NavChrome>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.body}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />
        }
      >
        <View style={styles.card}>
          <Text style={styles.summary}>
            {t('checkinAssistant.summary', {
              total: stats.total,
              enabled: stats.enabled,
              synced: stats.synced,
            })}
          </Text>
          <Text style={styles.muted}>{t('checkinAssistant.subtitle')}</Text>
        </View>

        {loading ? (
          <ActivityIndicator color={tokens.brand.DEFAULT ?? tokens.text.secondary} />
        ) : list.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('checkinAssistant.empty')}</Text>
            <Text style={styles.muted}>{t('checkinAssistant.emptyHint')}</Text>
          </View>
        ) : (
          list.map((acc) => (
            <View key={acc.id} style={styles.card}>
              <View style={styles.rowHead}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {acc.name}
                </Text>
                <View style={styles.badges}>
                  <Text style={styles.badge}>{acc.platform}</Text>
                  <Text style={[styles.badge, acc.enabled ? styles.badgeOn : styles.badgeOff]}>
                    {acc.enabled ? t('checkinAssistant.enabled') : t('checkinAssistant.disabled')}
                  </Text>
                  {acc.device_map?.pool_account_id ? (
                    <Text style={[styles.badge, styles.badgePool]}>
                      {t('checkinAssistant.poolSynced')}
                    </Text>
                  ) : null}
                </View>
              </View>
              {acc.last_record ? (
                <Text style={styles.muted}>
                  {acc.last_record.ok
                    ? typeof acc.last_record.credits === 'number'
                      ? t('checkinAssistant.lastOk', { credits: acc.last_record.credits })
                      : t('accountPool.checkinSuccess')
                    : t('checkinAssistant.lastFailed')}
                </Text>
              ) : null}
              <View style={styles.actions}>
                <TouchableOpacity
                  style={styles.action}
                  disabled={busyId === acc.id}
                  onPress={() => void checkin(acc)}
                  accessibilityRole="button"
                  accessibilityLabel={t('checkinAssistant.checkin')}
                >
                  <CalendarCheck size={18} color={tokens.text.primary} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.action}
                  disabled={busyId === acc.id}
                  onPress={() => void toggle(acc)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    acc.enabled ? t('checkinAssistant.disable') : t('checkinAssistant.enable')
                  }
                >
                  {acc.enabled ? (
                    <X size={18} color={tokens.text.primary} />
                  ) : (
                    <Check size={18} color={tokens.text.primary} />
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.action}
                  onPress={() => remove(acc)}
                  accessibilityRole="button"
                  accessibilityLabel={t('checkinAssistant.delete')}
                >
                  <Trash2 size={18} color={tokens.text.secondary} />
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}

        {/* 「自动做任务」区块:只有 platform==='workbuddy' 的账号才渲染(无该平台账号时组件自带零请求早退)。
            账号级忙态复用本页 busyId,避免与签到/启停并发写同一账号。 */}
        <WorkbuddyTaskSection accounts={list} busyAccountId={busyId} />

        <View style={styles.card}>
          <View style={styles.rowHead}>
            <Plus size={16} color={tokens.text.secondary} />
            <Text style={styles.cardTitle}>{t('checkinAssistant.addTitle')}</Text>
          </View>
          <View style={styles.chips}>
            {PLATFORMS.map((p) => (
              <TouchableOpacity
                key={p}
                style={[styles.chip, platform === p && styles.chipOn]}
                onPress={() => setPlatform(p)}
              >
                <Text style={[styles.chipText, platform === p && styles.chipOnText]}>{p}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextField
            colorScheme={resolvedTheme}
            value={name}
            onChangeText={setName}
            placeholder={t('checkinAssistant.namePlaceholder')}
            style={styles.input}
          />
          <Text style={styles.label}>{t('checkinAssistant.tokenLabel')}</Text>
          <TextField
            colorScheme={resolvedTheme}
            value={jwt}
            onChangeText={setJwt}
            placeholder={t('checkinAssistant.tokenPlaceholder')}
            style={styles.input}
          />
          <Text style={styles.label}>{t('checkinAssistant.refreshTokenLabel')}</Text>
          <TextField
            colorScheme={resolvedTheme}
            value={refreshToken}
            onChangeText={setRefreshToken}
            placeholder={t('checkinAssistant.optional')}
            style={styles.input}
          />
          <TouchableOpacity
            style={[styles.submit, (!name.trim() || !jwt.trim() || adding) && styles.submitOff]}
            disabled={!name.trim() || !jwt.trim() || adding}
            onPress={() => void submit()}
          >
            <Text style={styles.submitText}>
              {adding ? t('checkinAssistant.adding') : t('checkinAssistant.add')}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: tokens.surface.bg },
  body: { padding: rnSpacing.lg, gap: rnSpacing.md, paddingBottom: rnSpacing['4xl'] },
  card: {
    backgroundColor: tokens.surface.card,
    borderRadius: rnRadius.lg,
    padding: rnSpacing.md,
    gap: rnSpacing.sm,
  },
  rowHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
  },
  cardTitle: {
    fontSize: rnType.strong.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
    flexShrink: 1,
  },
  summary: { fontSize: rnType.body.size, fontWeight: FONT_WEIGHTS.semibold, color: tokens.text.primary },
  muted: {
    fontSize: rnType.label.size,
    color: tokens.text.secondary,
    lineHeight: rnType.bodySm.lineHeight,
  },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['xs-loose'] },
  badge: {
    fontSize: rnType.caption.size,
    color: tokens.text.secondary,
    backgroundColor: tokens.surface.muted,
    borderRadius: rnRadius.md,
    paddingHorizontal: rnSpacing['xs-loose'],
    paddingVertical: rnSpacing['2xs'],
  },
  badgeOn: { color: tokens.brand.DEFAULT ?? tokens.text.primary },
  badgeOff: { color: tokens.text.secondary },
  badgePool: { color: tokens.text.primary },
  actions: { flexDirection: 'row', gap: rnSpacing.sm, marginTop: rnSpacing['2xs'] },
  action: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: rnRadius.md,
    backgroundColor: tokens.surface.muted,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
  chip: {
    paddingHorizontal: rnSpacing['sm-loose'],
    paddingVertical: rnSpacing['xs-loose'],
    borderRadius: rnRadius.md,
    backgroundColor: tokens.surface.muted,
  },
  chipOn: { backgroundColor: tokens.brand.cta },
  chipText: { fontSize: rnType.label.size, color: tokens.text.secondary },
  chipOnText: { color: tokens.brand.ctaForeground ?? tokens.surface.bg },
  input: { marginTop: rnSpacing['2xs'] },
  label: { fontSize: rnType.label.size, color: tokens.text.secondary, marginTop: rnSpacing.xs },
  submit: {
    marginTop: rnSpacing.sm,
    alignItems: 'center',
    paddingVertical: rnSpacing['sm-loose'],
    borderRadius: rnRadius.md,
    backgroundColor: tokens.brand.cta,
  },
  submitOff: { opacity: 0.5 },
  submitText: { fontSize: rnType.body.size, fontWeight: FONT_WEIGHTS.semibold, color: tokens.brand.ctaForeground },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
