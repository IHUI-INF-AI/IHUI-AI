// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * LLM 供应商设置(BYOK)页(mobile-rn 端)—— 薄壳,渲染真相源在共享层
 * `packages/app/src/features/llm-settings/LlmSettingsScreen.tsx`(经 `@ihui/rn-app` 具名导出)。
 * 本文件管平台侧:供应商列表取数、BYOK 四步状态机推进、verify-key / create 请求、提示。
 *
 * 端点契约(与 web helpers-v2.ts / byok-wizard.tsx 同源):
 *  - GET  /api/v2/user/llm-providers   ⇒ { groups: [{ providers: UserLlmProvider[] }], total }
 *  - POST /api/llm/verify-key          ⇒ { valid, message? }
 *  - POST /api/v2/user/llm-providers   ⇒ { id, created, name }
 * 厂商清单 = 复用 `GET /api/v2/user/llm-providers/templates`(`fetchTemplatesV2`),与 Web 同一套模板单一真相源;接口不可用时保留 `BYOK_PROVIDERS` 兜底。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation, type NavigationProp } from '@react-navigation/native'
import {
  createUserLlmProvider,
  fetchTemplatesV2,
  listUserLlmProviders,
  verifyLlmKey,
} from '@ihui/api-client'
import {
  LlmSettingsScreen as SharedLlmSettingsScreen,
  type ByokVerifyState,
  type LlmProviderRowView,
} from '@ihui/rn-app'
import { BYOK_PROVIDERS } from '@ihui/rn-app/features/llm-settings/byok-providers'
import { appAlert } from '../components/BottomPops'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { toFriendlyOr } from '@ihui/shared/utils'

interface UserLlmProvider {
  id: number
  name: string
  baseUrl: string
  enabled: boolean
}

interface WizardProvider {
  code: string
  name: string
  baseUrl: string
  defaultModelId: string
  apiFormat?: string
}

function LlmSettingsScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp<RootStackParamList>>()

  const [providers, setProviders] = useState<LlmProviderRowView[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [wizardTemplates, setWizardTemplates] = useState<WizardProvider[]>([])

  const [wizardOpen, setWizardOpen] = useState(false)
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0)
  const [selectedCode, setSelectedCode] = useState<string | null>(null)
  const [apiKey, setApiKey] = useState('')
  const [verifyState, setVerifyState] = useState<ByokVerifyState>('idle')
  const [verifyMsg, setVerifyMsg] = useState('')
  const [actionPending, setActionPending] = useState(false)

  const load = useCallback(async () => {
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
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const wizardProviders = useMemo<WizardProvider[]>(() => {
    if (wizardTemplates.length > 0) return wizardTemplates
    return BYOK_PROVIDERS.map(({ code, name, baseUrl, defaultModelId, apiFormat }) => ({
      code,
      name,
      baseUrl,
      defaultModelId,
      apiFormat,
    }))
  }, [wizardTemplates])

  useEffect(() => {
    let cancelled = false
    fetchTemplatesV2()
      .then((res) => {
        if (cancelled) return
        const rows = (res.templates ?? [])
          .filter((tpl) => tpl.code !== 'custom')
          .map((tpl) => ({
            code: tpl.code,
            name: tpl.name,
            baseUrl: tpl.baseUrl,
            defaultModelId: tpl.defaultModelId,
            apiFormat: tpl.apiFormat,
          }))
        if (rows.length > 0) setWizardTemplates(rows)
      })
      .catch(() => {
        // 模板接口不可用时保留内置厂商兜底,不阻断已有配置列表
      })
    return () => {
      cancelled = true
    }
  }, [])

  const onVerify = useCallback(async () => {
    if (step === 0) {
      setStep(1)
      return
    }
    const selected = wizardProviders.find((p) => p.code === selectedCode)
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
  }, [step, selectedCode, apiKey, wizardProviders])

  const onActivate = useCallback(async () => {
    const selected = wizardProviders.find((p) => p.code === selectedCode)
    if (!selected) return
    setActionPending(true)
    try {
      const res = await createUserLlmProvider({
        providerCode: selected.code,
        name: selected.name,
        apiKey,
        apiFormat: (selected.apiFormat ?? 'openai_chat') as 'openai_chat' | 'anthropic_messages' | 'openai_responses',
        baseUrlOverride: selected.baseUrl || undefined,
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
  }, [selectedCode, apiKey, load, t, wizardProviders])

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
      wizardProviders={wizardProviders}
      wizardOpen={wizardOpen}
      wizardStep={step}
      selectedCode={selectedCode}
      apiKey={apiKey}
      verifyState={verifyState}
      verifyMsg={verifyMsg}
      actionPending={actionPending}
      onRetry={() => void load()}
      onNext={() => setStep(1)}
      onWizardOpen={() => setWizardOpen(true)}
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
