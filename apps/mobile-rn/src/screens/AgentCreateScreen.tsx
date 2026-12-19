// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useRef, useState } from 'react'
import { View } from 'react-native'
import { useTheme } from '../context/ThemeContext'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi, fetchChatModels } from '@ihui/api-client'
import { apiFailureToText } from '@ihui/shared/utils'
import { publicModelLabel, resolveModelVendorAsset } from '@ihui/shared/model-vendor'
import { AgentCreateScreen as SharedAgentCreateScreen, ErrorState, ErrorToast } from '@ihui/rn-app'
import { Loading, Sheet } from '@ihui/ui-native'
import ModelPickerList, { type ModelListItem } from '../components/ModelPickerList'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/**
 * 创建智能体(移动端运行时形态)。
 *
 * 模型目录:与首页/聊天页共用 `fetchChatModels` + `ModelPickerList` 唯一出口,
 * 端内不再自搓第二套选择器。目录懒加载——只在首次点开「模型」行时拉一次,
 * 拉取失败留在弹层里可重试,不把「可能不点」的请求压在进页面时。
 */
export function AgentCreateScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const navigation = useNavigation<NavigationProp>()
  const route = useRoute<RouteProp<RootStackParamList, 'AgentCreate'>>()
  const prefill = route.params?.prefill
  const [name, setName] = useState(prefill?.name ?? '')
  const [description, setDescription] = useState(prefill?.description ?? '')
  const [systemPrompt, setSystemPrompt] = useState('')
  const [category, setCategory] = useState('')
  const [isPublic, setIsPublic] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [toastError, setToastError] = useState('')

  // ── 模型选择 ──
  const [model, setModel] = useState('')
  const [modelLabel, setModelLabel] = useState('')
  const [models, setModels] = useState<ModelListItem[]>([])
  const [modelOpen, setModelOpen] = useState(false)
  const [modelLoading, setModelLoading] = useState(false)
  const [modelError, setModelError] = useState('')
  const modelsLoadedRef = useRef(false)

  const loadModels = async (): Promise<void> => {
    setModelLoading(true)
    setModelError('')
    try {
      const res = await fetchChatModels()
      const list = res?.models ?? []
      if (list.length === 0) {
        setModelError(t('common.loadFailed'))
        return
      }
      setModels(
        list.map((m) => ({
          id: m.id,
          name: publicModelLabel(m.name),
          description: '',
          icon: (m.provider || 'M').charAt(0).toUpperCase(),
          vendor:
            resolveModelVendorAsset({
              id: m.id,
              name: publicModelLabel(m.name),
              provider: m.provider,
            }) ?? 'platform',
          isFree: !m.input_price,
          category: m.category,
          modelTier: m.model_tier,
        })),
      )
      modelsLoadedRef.current = true
    } catch {
      setModelError(t('common.loadFailed'))
    } finally {
      setModelLoading(false)
    }
  }

  const openModelPicker = (): void => {
    setModelOpen(true)
    if (!modelsLoadedRef.current) void loadModels()
  }

  const onSubmit = async () => {
    if (!name.trim()) {
      setError(t('agentCreate.nameRequired'))
      return
    }
    setSaving(true)
    setError('')
    setToastError('')
    const res = await fetchApi<{ id: string }>('/api/agents', {
      method: 'POST',
      body: JSON.stringify({
        name: name.trim(),
        systemPrompt: systemPrompt.trim(),
        ...(model ? { model } : {}),
      }),
    })
    setSaving(false)
    if (res.success && res.data) {
      navigation.replace('AgentDetail', { id: res.data.id })
    } else if (!res.success) {
      setToastError(apiFailureToText(res, t('agentCreate.saveFailed')))
    }
  }

  return (
    <>
      <ErrorToast message={toastError} />
      <SharedAgentCreateScreen
        t={t}
        variant="runtime"
        name={name}
        description={description}
        systemPrompt={systemPrompt}
        category={category}
        isPublic={isPublic}
        modelLabel={modelLabel}
        onPressModel={openModelPicker}
        saving={saving}
        error={error}
        notice={
          prefill
            ? '已带入总管生成的上架草案：名称已填好；完整草案（定价、发布文案、交付清单）也已复制到剪贴板，可粘贴到系统提示词或备注里，逐项核对后再提交。'
            : undefined
        }
        onNameChange={(value) => {
          setName(value)
          if (error) setError('')
        }}
        onDescriptionChange={setDescription}
        onSystemPromptChange={setSystemPrompt}
        onCategoryChange={setCategory}
        onTogglePublic={() => setIsPublic(!isPublic)}
        onSubmit={onSubmit}
        onBack={() => navigation.goBack()}
        colorScheme={resolvedTheme}
      />

      <Sheet open={modelOpen} onOpenChange={setModelOpen} scroll={false} contentGap={false}>
        {modelLoading ? (
          <View className="items-center py-12">
            <Loading />
          </View>
        ) : modelError ? (
          <ErrorState
            colorScheme={resolvedTheme}
            dense
            message={modelError}
            onRetry={() => void loadModels()}
          />
        ) : (
          <ModelPickerList
            items={models}
            surfaceTone="card"
            selectedIds={model ? [model] : []}
            onSelectChange={(ids) => {
              const id = ids[0]
              if (!id) return
              setModel(id)
              setModelLabel(models.find((m) => m.id === id)?.name ?? id)
              setModelOpen(false)
            }}
          />
        )}
      </Sheet>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
