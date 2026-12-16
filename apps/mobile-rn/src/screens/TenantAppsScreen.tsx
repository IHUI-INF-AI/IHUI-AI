// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * TenantAppsScreen — 企业应用凭据(原生)。
 *
 * 对应 Web `/settings/tenant-apps`(设置页里的「企业应用」入口):
 * 每个企业客户填写本企业自建的飞书/钉钉/企微/微信应用,密钥只以密文落库、列表只回掩码。
 * 端点:`GET/PUT/DELETE /api/tenant-platform-apps/...`,`X-Tenant-Id` 指定租户。
 * 平台元数据与 Web 侧 `settings/tenant-apps/types.ts` 同文(web 目录不可跨端 import)。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { fetchApi } from '@ihui/api-client'
import { PageShell, getTokens } from '@ihui/rn-app'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Button, Loading, Input } from '@ihui/ui-native'
import { appAlert } from '../components/BottomPops'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface TenantAppItem {
  platform: string
  configured: boolean
  enabled: boolean
  appId: string
  appSecretMasked: string
  extra: Record<string, string>
  source: 'tenant' | 'platform_env' | 'none'
}

interface PlatformMeta {
  label: string
  appIdLabel: string
  extra: Array<{ key: string; label: string }>
}

const PLATFORM_META: Record<string, PlatformMeta> = {
  feishu: {
    label: '飞书',
    appIdLabel: 'App ID',
    extra: [
      { key: 'redirect_uri', label: '回调地址' },
      { key: 'scope', label: 'Scope' },
    ],
  },
  dingtalk: {
    label: '钉钉',
    appIdLabel: 'AppKey',
    extra: [
      { key: 'agent_id', label: 'AgentID' },
      { key: 'robot_code', label: 'RobotCode' },
      { key: 'robot_mode', label: '机器人接收模式（STREAM/HTTP）' },
      { key: 'redirect_uri', label: '回调地址' },
    ],
  },
  wecom: {
    label: '企业微信',
    appIdLabel: 'CorpID',
    extra: [
      { key: 'agent_id', label: 'AgentID' },
      { key: 'redirect_uri', label: '回调地址' },
    ],
  },
  wechat: {
    label: '微信开放平台',
    appIdLabel: 'AppID',
    extra: [{ key: 'redirect_uri', label: '回调地址' }],
  },
  wechat_mp: {
    label: '微信公众号',
    appIdLabel: 'AppID',
    extra: [{ key: 'redirect_uri', label: '回调地址' }],
  },
}

const SOURCE_TEXT: Record<TenantAppItem['source'], string> = {
  tenant: '本租户独立应用',
  platform_env: '平台环境凭据（仅默认租户）',
  none: '未配置',
}

const STORAGE_KEY = 'ihui_tenant_apps_tenant'

/** 按 HTTP 状态码给出明确的无权限/失败文案,其余透传后端 message。 */
function describeFailure(message: string, status: number | undefined, fallback: string): string {
  if (status === 401) return '请先登录后再查看企业应用凭据'
  if (status === 403) return '需要租户管理员权限才能管理企业应用凭据'
  if (status === 404) return '当前租户不存在，或你无权访问该租户的应用凭据'
  return message || fallback
}

export function TenantAppsScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])

  const [tenantKey, setTenantKey] = useState('')
  const [apps, setApps] = useState<TenantAppItem[]>([])
  const [secrets, setSecrets] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const headers = useMemo(
    () => (tenantKey.trim() ? { 'X-Tenant-Id': tenantKey.trim() } : undefined),
    [tenantKey],
  )

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetchApi<{ tenantId: string; apps: TenantAppItem[] }>(
        '/api/tenant-platform-apps/',
        { headers },
      )
      if (!res.success) {
        setMessage({ type: 'error', text: describeFailure(res.error, res.status, '读取失败') })
        return
      }
      setApps(res.data?.apps ?? [])
      setMessage(null)
    } catch (e) {
      setMessage({ type: 'error', text: (e as Error).message || '读取租户应用凭据失败' })
    } finally {
      setLoading(false)
    }
  }, [headers])

  useEffect(() => {
    let alive = true
    void AsyncStorage.getItem(STORAGE_KEY).then((saved) => {
      if (alive && saved) setTenantKey(saved)
    })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const saveTenantKey = (value: string) => {
    setTenantKey(value)
    void AsyncStorage.setItem(STORAGE_KEY, value)
  }

  const patchApp = (platform: string, patch: Partial<TenantAppItem>) => {
    setApps((prev) => prev.map((a) => (a.platform === platform ? { ...a, ...patch } : a)))
  }

  const save = async (app: TenantAppItem) => {
    setBusy(app.platform)
    setMessage(null)
    try {
      const body: Record<string, unknown> = {
        appId: app.appId,
        enabled: app.enabled,
        extra: app.extra,
      }
      const secretInput = (secrets[app.platform] ?? '').trim()
      if (secretInput) body.appSecret = secretInput
      const res = await fetchApi<TenantAppItem>(`/api/tenant-platform-apps/${app.platform}`, {
        method: 'PUT',
        body: JSON.stringify(body),
        headers,
      })
      if (!res.success) {
        setMessage({ type: 'error', text: describeFailure(res.error, res.status, '保存失败') })
        return
      }
      setSecrets((prev) => ({ ...prev, [app.platform]: '' }))
      setMessage({
        type: 'success',
        text: `${PLATFORM_META[app.platform]?.label ?? app.platform} 已保存`,
      })
      await load()
    } catch (e) {
      setMessage({ type: 'error', text: (e as Error).message || '保存失败' })
    } finally {
      setBusy('')
    }
  }

  const remove = (app: TenantAppItem) => {
    const label = PLATFORM_META[app.platform]?.label ?? app.platform
    appAlert(`删除 ${label} 的本租户凭据？`, '删除后该平台会回落到未配置状态。', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            setBusy(app.platform)
            try {
              const res = await fetchApi(`/api/tenant-platform-apps/${app.platform}`, {
                method: 'DELETE',
                headers,
              })
              if (!res.success) {
                setMessage({
                  type: 'error',
                  text: describeFailure(res.error, res.status, '删除失败'),
                })
                return
              }
              await load()
            } catch (e) {
              setMessage({ type: 'error', text: (e as Error).message || '删除失败' })
            } finally {
              setBusy('')
            }
          })()
        },
      },
    ])
  }

  const importEnv = async () => {
    setBusy('import')
    try {
      const res = await fetchApi<{ imported: string[]; skipped: string[] }>(
        '/api/tenant-platform-apps/import-env',
        { method: 'POST', body: JSON.stringify({}), headers },
      )
      if (!res.success) {
        setMessage({ type: 'error', text: describeFailure(res.error, res.status, '导入失败') })
        return
      }
      setMessage({
        type: 'success',
        text: `已导入 ${res.data?.imported.length ?? 0} 个平台，跳过 ${res.data?.skipped.length ?? 0} 个`,
      })
      await load()
    } catch (e) {
      setMessage({ type: 'error', text: (e as Error).message || '导入失败' })
    } finally {
      setBusy('')
    }
  }

  return (
    <PageShell
      title="企业应用凭据"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={[styles.lead, { color: tk.text.secondary }]}>
          每个企业客户填写本企业自建的飞书/钉钉/企微/微信应用；密钥只以密文落库，列表只回掩码。
        </Text>

        <View
          style={[
            styles.card,
            { borderWidth: 1, backgroundColor: tk.surface.card, borderColor: tk.stroke.default },
          ]}
        >
          <Text style={[styles.cardTitle, { color: tk.text.primary }]}>当前租户</Text>
          <Text style={[styles.meta, { color: tk.text.secondary }]}>
            访问租户子域名时可留空；主域访问时填租户 UUID 或 slug。
          </Text>
          <Input
            plain
            value={tenantKey}
            onChangeText={saveTenantKey}
            placeholder="租户 UUID 或 slug，例如 acme"
            placeholderTextColor={tk.text.tertiary}
            autoCapitalize="none"
            style={[
              styles.input,
              {
                borderWidth: 1,
                backgroundColor: tk.surface.inputBg,
                borderColor: tk.stroke.default,
                color: tk.text.primary,
              },
            ]}
          />
          <View style={styles.actionRow}>
            <Button
              onPress={() => void load()}
              disabled={loading}
              className="h-auto"
              style={[
                styles.action,
                {
                  borderWidth: 1,
                  backgroundColor: tk.surface.muted,
                  borderColor: tk.stroke.default,
                },
              ]}
            >
              <Text style={{ color: tk.text.primary }}>刷新</Text>
            </Button>
            <Button
              onPress={() => void importEnv()}
              disabled={busy === 'import'}
              className="h-auto"
              style={[
                styles.action,
                {
                  borderWidth: 1,
                  backgroundColor: tk.surface.muted,
                  borderColor: tk.stroke.default,
                },
              ]}
            >
              <Text style={{ color: tk.text.primary }}>
                {busy === 'import' ? '导入中…' : '导入现有环境凭据'}
              </Text>
            </Button>
          </View>
        </View>

        {message ? (
          <View
            style={[
              styles.banner,
              {
                borderWidth: 1,
                backgroundColor: tk.surface.card,
                borderColor: message.type === 'error' ? tk.danger.DEFAULT : tk.stroke.default,
              },
            ]}
          >
            <Text
              style={{ color: message.type === 'error' ? tk.danger.DEFAULT : tk.success.deepText }}
            >
              {message.text}
            </Text>
          </View>
        ) : null}

        {loading ? <Loading size={ICON_SIZES.xl} color={tk.brand.DEFAULT} /> : null}

        {apps.map((app) => {
          const meta = PLATFORM_META[app.platform]
          if (!meta) return null
          const isBusy = busy === app.platform
          return (
            <View
              key={app.platform}
              style={[
                styles.card,
                {
                  borderWidth: 1,
                  backgroundColor: tk.surface.card,
                  borderColor: tk.stroke.default,
                },
              ]}
            >
              <View style={styles.cardHead}>
                <Text style={[styles.cardTitle, { color: tk.text.primary }]}>{meta.label}</Text>
                <Text style={[styles.meta, { color: tk.text.secondary }]}>
                  {SOURCE_TEXT[app.source]}
                </Text>
              </View>

              <Input
                plain
                value={app.appId}
                onChangeText={(v) => patchApp(app.platform, { appId: v })}
                placeholder={meta.appIdLabel}
                placeholderTextColor={tk.text.tertiary}
                autoCapitalize="none"
                style={[
                  styles.input,
                  {
                    borderWidth: 1,
                    backgroundColor: tk.surface.inputBg,
                    borderColor: tk.stroke.default,
                    color: tk.text.primary,
                  },
                ]}
              />
              <Input
                plain
                value={secrets[app.platform] ?? ''}
                onChangeText={(v) => setSecrets((prev) => ({ ...prev, [app.platform]: v }))}
                placeholder={
                  app.configured ? `已配置（${app.appSecretMasked}），留空沿用` : 'App Secret'
                }
                placeholderTextColor={tk.text.tertiary}
                secureTextEntry
                autoCapitalize="none"
                style={[
                  styles.input,
                  {
                    borderWidth: 1,
                    backgroundColor: tk.surface.inputBg,
                    borderColor: tk.stroke.default,
                    color: tk.text.primary,
                  },
                ]}
              />
              {meta.extra.map((field) => (
                <Input
                  plain
                  key={field.key}
                  value={app.extra[field.key] ?? ''}
                  onChangeText={(v) =>
                    patchApp(app.platform, { extra: { ...app.extra, [field.key]: v } })
                  }
                  placeholder={field.label}
                  placeholderTextColor={tk.text.tertiary}
                  autoCapitalize="none"
                  style={[
                    styles.input,
                    {
                      borderWidth: 1,
                      backgroundColor: tk.surface.inputBg,
                      borderColor: tk.stroke.default,
                      color: tk.text.primary,
                    },
                  ]}
                />
              ))}

              <View style={styles.actionRow}>
                <Button onPress={() => void save(app)} disabled={isBusy}>
                  {isBusy ? '保存中…' : '保存'}
                </Button>
                <Button
                  onPress={() => patchApp(app.platform, { enabled: !app.enabled })}
                  className="h-auto"
                  style={[
                    styles.action,
                    {
                      borderWidth: 1,
                      backgroundColor: tk.surface.muted,
                      borderColor: tk.stroke.default,
                    },
                  ]}
                >
                  <Text style={{ color: tk.text.primary }}>{app.enabled ? '停用' : '启用'}</Text>
                </Button>
                {app.source === 'tenant' ? (
                  <Button
                    onPress={() => remove(app)}
                    disabled={isBusy}
                    className="h-auto"
                    style={[
                      styles.action,
                      {
                        borderWidth: 1,
                        backgroundColor: tk.surface.muted,
                        borderColor: tk.danger.DEFAULT,
                      },
                    ]}
                  >
                    <Text style={{ color: tk.danger.DEFAULT }}>删除</Text>
                  </Button>
                ) : null}
                <Text style={[styles.meta, { color: tk.text.tertiary }]}>
                  {app.configured ? (app.enabled ? '已启用' : '已停用') : '未配置'}
                </Text>
              </View>
            </View>
          )
        })}
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacing.md,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  lead: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
  card: { borderRadius: rnRadius.lg, gap: rnSpacing.xs, padding: rnSpacing.md },
  cardHead: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  cardTitle: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  meta: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight },
  input: {
    borderRadius: rnRadius.md,
    fontSize: rnType.bodySm.size,
    padding: rnSpacing.sm,
  },
  actionRow: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.xs },
  action: {
    borderRadius: rnRadius.md,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.xs,
  },
  banner: { borderRadius: rnRadius.md, padding: rnSpacing.sm },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
