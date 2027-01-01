// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { listAiUserModelConfigs, sendAiChat, type AiUserModelConfig } from '@ihui/api-client'
import {
  AIMultimodalScreen as SharedAIMultimodalScreen,
  type AiMultimodalMessage,
  type AiMultimodalMode,
} from '@ihui/rn-app'
import { useAuth } from '../context/AuthContext'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface LocalMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
}

export function AIMultimodalScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const { user } = useAuth()
  const navigation = useNavigation<NavigationProp>()
  const [mode, setMode] = useState<AiMultimodalMode>('text')
  const [configs, setConfigs] = useState<AiUserModelConfig[]>([])
  const [models, setModels] = useState<string[]>([])
  const [model, setModel] = useState('')
  const [configId, setConfigId] = useState('')
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<LocalMessage[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      // 该屏是用户自有模型(BYOK)对话：模型列表取用户已启用的自定义配置，
      // /api/ai/chat 要求 configId，不能再拿旧的平台 AI 模型表来充数。
      try {
        const res = await listAiUserModelConfigs({ page: 1, pageSize: 100 })
        if (cancelled) return
        if (!res.success) return
        const enabled = (res.data.list ?? []).filter((c) => c && c.enabled)
        const labelOf = (c: AiUserModelConfig) => c.name?.trim() || c.modelId
        setConfigs(enabled)
        setModels(enabled.map(labelOf))
        const first = enabled[0]
        if (first) {
          setModel((prev) =>
            prev && enabled.some((c) => labelOf(c) === prev) ? prev : labelOf(first),
          )
          setConfigId((prev) =>
            prev && enabled.some((c) => c.id === prev) ? prev : first.id,
          )
        }
      } catch {
        // 拉取失败保持空态，由共享屏展示「暂无可用模型」；不阻断屏幕渲染
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const handleSend = async () => {
    const text = input.trim()
    if (!text || loading) return
    if (!configId) {
      setError(t('aiMultimodal.noModels'))
      return
    }
    const userMsg: LocalMessage = {
      id: `${Date.now()}-u`,
      role: 'user',
      content: text,
    }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setLoading(true)
    setError(null)
    const res = await sendAiChat({ message: text, model, configId })
    setLoading(false)
    if (res.success) {
      const data = res.data as { content?: string; message?: string; reply?: string }
      const reply = data.content || data.message || data.reply || t('aiMultimodal.error')
      setMessages((prev) => [...prev, { id: `${Date.now()}-a`, role: 'assistant', content: reply }])
    } else {
      setError(t('aiMultimodal.error'))
    }
  }

  const sharedMessages: AiMultimodalMessage[] = messages

  return (
    <SharedAIMultimodalScreen
      t={t}
      userName={user?.nickname || user?.username || ''}
      mode={mode}
      // 后端 /api/ai/chat 需要 configId(用户自有 BYOK 配置),image/audio 无上传通道,先置灰不提供假入口
      disabledModes={['image', 'audio']}
      models={models}
      model={model}
      messages={sharedMessages}
      input={input}
      loading={loading}
      error={error}
      onModeChange={setMode}
      onModelChange={(next) => {
        setModel(next)
        const labelOf = (c: AiUserModelConfig) => c.name?.trim() || c.modelId
        const hit = configs.find((c) => labelOf(c) === next)
        if (hit) setConfigId(hit.id)
      }}
      onInputChange={setInput}
      onSend={() => void handleSend()}
      onClear={() => {
        setMessages([])
        setError(null)
      }}
      onBack={() => navigation.goBack()}
      colorScheme={resolvedTheme}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
