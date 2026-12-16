// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { cardSurfaceRaised, Loading, Tappable } from '@ihui/ui-native'
import { fetchApi } from '@ihui/api-client'
import type { ApiResult } from '@ihui/types'
import { ShieldCheck } from 'lucide-react-native'
import {
  ICON_SIZES,
  rnType,
  FONT_WEIGHTS,
  RN_FONT_FAMILIES,
  rnRadiusFor,
  rnSpacing,
} from '@ihui/design-tokens'
import { EmptyState, TextField } from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { rpx } from '../utils/rpx'

/**
 * 账号级 IP 白名单管理面 —— 对齐 web `src/components/settings/IpWhitelist.tsx`。
 *
 * 三条腿都是已注册的真端点(apps/api/src/routes/user/security-config-routes.ts):
 *   GET    /api/user/ip-whitelist      → string[]
 *   POST   /api/user/ip-whitelist {ip} → string[](幂等追加)
 *   DELETE /api/user/ip-whitelist?ip=  → string[](摘到空即删行)
 *
 * 不在端内做 IP 语法校验:文法由服务端判(它同时是生效链的判源),这里只把它的 400
 * 翻成本地化提示 —— 抄一份校验规则就是第二把尺子,两把尺子必然漂移。
 */
export function IpWhitelistPanel() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const [ips, setIps] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const res = await fetchApi<string[]>('/api/user/ip-whitelist')
      if (!res.success) setLoadError(res.error)
      else setIps(Array.isArray(res.data) ? res.data : [])
    } catch {
      setLoadError(t('securityCenter.loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const run = async (req: () => Promise<ApiResult<string[]>>) => {
    if (busy) return
    setBusy(true)
    setActionError(null)
    try {
      const res = await req()
      if (!res.success) {
        setActionError(
          res.status === 400 ? t('securityCenter.ipInvalid') : t('securityCenter.actionFailed'),
        )
        return
      }
      setIps(Array.isArray(res.data) ? res.data : [])
    } catch {
      setActionError(t('securityCenter.actionFailed'))
    } finally {
      setBusy(false)
    }
  }

  const onAdd = () => {
    const ip = draft.trim()
    if (!ip || busy) return
    void run(async () => {
      const res = await fetchApi<string[]>('/api/user/ip-whitelist', {
        method: 'POST',
        body: JSON.stringify({ ip }),
      })
      if (res.success) setDraft('')
      return res
    })
  }

  const onRemove = (ip: string) => {
    void run(() =>
      fetchApi<string[]>(`/api/user/ip-whitelist?ip=${encodeURIComponent(ip)}`, {
        method: 'DELETE',
      }),
    )
  }

  return (
    <View style={styles.card}>
      <View style={styles.headRow}>
        <ShieldCheck size={rpx(30)} color={tokens.brandAccent.deep} strokeWidth={2} />
        <Text style={styles.title}>{t('securityCenter.ipTitle')}</Text>
      </View>
      <Text style={styles.hint}>{t('securityCenter.ipHint')}</Text>

      {loading ? (
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tokens.text.secondary} />
        </View>
      ) : loadError ? (
        <Tappable onPress={() => void load()} accessibilityRole="button">
          <Text style={styles.errorText}>{loadError}</Text>
        </Tappable>
      ) : ips.length === 0 ? (
        <EmptyState
          title={t('securityCenter.ipEmpty')}
          bare
          bareSize="label"
          bareTone="medium"
          barePadding="lg"
        />
      ) : (
        <View style={styles.list}>
          {ips.map((ip) => (
            <View key={ip} style={styles.row}>
              <Text style={styles.ip} numberOfLines={1}>
                {ip}
              </Text>
              <Tappable
                style={styles.removeBtn}
                onPress={() => onRemove(ip)}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={t('common.delete')}
              >
                <Text style={styles.removeText}>{t('common.delete')}</Text>
              </Tappable>
            </View>
          ))}
        </View>
      )}

      <View style={styles.addRow}>
        <TextField
          colorScheme={resolvedTheme}
          value={draft}
          onChangeText={setDraft}
          placeholder={t('securityCenter.ipPlaceholder')}
          style={styles.input}
          editable={!busy}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Tappable
          style={busy ? [styles.addBtn, styles.addBtnBusy] : styles.addBtn}
          onPress={onAdd}
          disabled={busy || draft.trim() === ''}
          accessibilityRole="button"
          accessibilityLabel={t('securityCenter.ipAdd')}
        >
          <Text style={styles.addText}>{t('securityCenter.ipAdd')}</Text>
        </Tappable>
      </View>
      {actionError ? <Text style={styles.errorText}>{actionError}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    ...cardSurfaceRaised(tokens, 'subtle'),
    padding: rpx(24),
    gap: rpx(16),
  },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: rpx(12) },
  title: {
    fontSize: rnType.strong.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  hint: { fontSize: rnType.caption.size, lineHeight: rpx(34), color: tokens.text.secondary },
  center: { alignItems: 'center', paddingVertical: rpx(24) },
  list: { gap: rpx(8) },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rpx(16),
    paddingVertical: rpx(12),
    paddingHorizontal: rnSpacing.sm,
    borderRadius: rnRadiusFor.popover,
    borderWidth: 1,
    borderColor: tokens.stroke.default,
  },
  ip: {
    flex: 1,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    color: tokens.text.primary,
    fontFamily: RN_FONT_FAMILIES.mono,
  },
  removeBtn: { paddingHorizontal: rnSpacing['xs-loose'], paddingVertical: rpx(6) },
  removeText: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.danger.deepText,
  },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: rpx(12) },
  input: { flex: 1 },
  addBtn: {
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rpx(14),
    borderRadius: rnRadiusFor.control,
    backgroundColor: tokens.brand.cta,
  },
  addBtnBusy: { opacity: 0.6 },
  addText: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.brand.ctaForeground,
  },
  errorText: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
    color: tokens.danger.deepText,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
