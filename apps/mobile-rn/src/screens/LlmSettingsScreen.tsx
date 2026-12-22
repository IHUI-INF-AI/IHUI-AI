// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * LLM 供应商设置(BYOK)页(mobile-rn 端)—— 薄壳,渲染真相源在共享层
 * `packages/app/src/features/llm-settings/LlmSettingsScreen.tsx`(经 `@ihui/rn-app` 具名导出)。
 * 本文件管平台侧:供应商列表取数、BYOK 四步状态机推进、verify-key / create 请求、提示。
 *
 * 端点契约(与 web helpers-v2.ts 同源;自带密钥调用永久免手续费):
 *  - GET  /api/v2/user/llm-providers   ⇒ { groups: [{ providers: UserLlmProvider[] }], total }
 *  - POST /api/llm/verify-key          ⇒ { valid, message? }
 *  - POST /api/v2/user/llm-providers   ⇒ { id, created, name }
 * 厂商清单 = @ihui/shared BYOK_PROVIDERS 的镜像(改清单须两端同笔)。
 */
import { useCallback, useEffect, useState } from 'react'
import { useNavigation, type NavigationProp } from '@react-navigation/native'
import { createUserLlmProvider, listUserLlmProviders, verifyLlmKey } from '@ihui/api-client'
import {
  LlmSettingsScreen as SharedLlmSettingsScreen,
  type ByokVerifyState,
  type LlmProviderRowView,
} from '@ihui/rn-app'
import { BYOK_PROVIDERS } from '@ihui/rn-app/features/llm-settings/byok-providers'
import { appAlert } from '../components/BottomPops'
import { useI18n } from '../i18n'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { toFriendlyOr } from '@ihui/shared/utils'

interface UserLlmProvider {
  id: number
  name: string
  baseUrl: string
  enabled: boolean
}

function LlmSettingsScreen() {
  const { t } = useI18n()
  const { ready, user } = useAuth()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp<RootStackParamList>>()

  const [providers, setProviders] = useState<LlmProviderRowView[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [wizardOpen, setWizardOpen] = useState(false)
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0)
  const [selectedCode, setSelectedCode] = useState<string | null>(null)
  const [apiKey, setApiKey] = useState('')
  const [verifyState, setVerifyState] = useState<ByokVerifyState>('idle')
  const [verifyMsg, setVerifyMsg] = useState('')
  const [actionPending, setActionPending] = useState(false)

  const load = useCallback(async () => {
    if (!user) {
      setProviders([])
      setError(t('llmSettings.loginRequired'))
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const res = await listUserLlmProviders<{
        groups: { providers?: UserLlmProvider[] }[]
        total: number
      }>()
      if (!res.success) throw new Error(res.error || 'load failed')
      const rows = (res.data?.groups ?? []).flatMap((g) => g.providers ?? [])
      setProviders(
        rows.map((p) => ({ id: p.id, name: p.name, baseUrl: p.baseUrl, enabled: p.enabled })),
      )
    } catch (e) {
      setError(toFriendlyOr(e, t('common.loadFailed')))
    } finally {
      setLoading(false)
    }
  }, [t, user])

  useEffect(() => {
    if (!ready) return
    void load()
  }, [ready, load])

  const onVerify = useCallback(async () => {
    if (!user) return
    if (step === 0) {
      setStep(1)
      return
    }
    const selected = BYOK_PROVIDERS.find((p) => p.code === selectedCode)
    if (!selected || !apiKey.trim()) return
    setActionPending(true)
    setVerifyState('verifying')
    setVerifyMsg('')
    try {
      const r = await verifyLlmKey<{ valid: boolean; message?: string }>({
        providerCode: selected.code,
        apiKey,
      })
      if (r.success && r.data) {
        if (r.data.valid) setVerifyState('success')
        else {
          setVerifyState('failed')
          setVerifyMsg(r.data.message ?? '')
        }
        setStep(2)
      } else {
        setVerifyState('unavailable')
        setVerifyMsg(r.error ?? '')
        setStep(2)
      }
    } catch {
      setVerifyState('unavailable')
      setVerifyMsg('')
      setStep(2)
    } finally {
      setActionPending(false)
    }
  }, [step, selectedCode, apiKey, user])

  const onActivate = useCallback(async () => {
    if (!user) return
    const selected = BYOK_PROVIDERS.find((p) => p.code === selectedCode)
    if (!selected) return
    setActionPending(true)
    try {
      const res = await createUserLlmProvider({
        providerCode: selected.code,
        name: selected.name,
        apiKey,
        apiFormat: selected.apiFormat,
        baseUrlOverride: undefined,
        providerGroup: 'default',
        sortOrder: 0,
      })
      if (!res.success) throw new Error(res.error)
      setStep(3)
      void load()
    } catch (e) {
      void appAlert(t('common.error'), toFriendlyOr(e, t('byok.activate')))
    } finally {
      setActionPending(false)
    }
  }, [selectedCode, apiKey, load, t, user])

  const closeWizard = useCallback(() => {
    setWizardOpen(false)
    setStep(0)
    setSelectedCode(null)
    setApiKey('')
    setVerifyState('idle')
    setVerifyMsg('')
  }, [])

  return (
    <SharedLlmSettingsScreen
      t={t}
      colorScheme={resolvedTheme}
      onBack={() => navigation.goBack()}
      loading={loading}
      error={error}
      providers={providers}
      wizardProviders={BYOK_PROVIDERS.map(({ code, name, baseUrl, defaultModelId }) => ({
        code,
        name,
        baseUrl,
        defaultModelId,
      }))}
      wizardOpen={wizardOpen && Boolean(user)}
      wizardStep={step}
      selectedCode={selectedCode}
      apiKey={apiKey}
      verifyState={verifyState}
      verifyMsg={verifyMsg}
      actionPending={actionPending}
      onRetry={() => void load()}
      onNext={() => setStep(1)}
      onWizardOpen={() => {
        if (!user) {
          setError(t('llmSettings.loginRequired'))
          return
        }
        setWizardOpen(true)
      }}
      onWizardClose={closeWizard}
      onSelectProvider={setSelectedCode}
      onApiKeyChange={setApiKey}
      onVerify={() => void onVerify()}
      onActivate={() => void onActivate()}
    />
  )
}

export default LlmSettingsScreen
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
