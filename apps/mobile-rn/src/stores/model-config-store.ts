// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 会话级模型采样参数（2026-12-06 立）。
 *
 * 对齐 Web `apps/web/src/stores/sampling-params.ts` 的语义：
 * - `defaults` = 没有会话级覆盖时生效；
 * - `byConversation[conversationId]` = 该会话显式改过的键；
 * - 某个键被清空（undefined / 空串 / NaN）就从覆盖里 delete，自然回落到 defaults，
 *   不用 undefined 遮蔽（JSON 里 undefined 会被丢掉，留着只会制造假覆盖）。
 *
 * 与 Web 的差异仅在存储介质：Web 用 localStorage，RN 用 AsyncStorage。
 */
import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

import type { ModelConfigOverrideKey, ModelConfigOverrides } from '../lib/model-config'

const MODEL_CONFIG_STORAGE_KEY = 'ihui-model-config-v1'

type ParamValue = number | string | undefined

interface ModelConfigState {
  defaults: ModelConfigOverrides
  byConversation: Record<string, ModelConfigOverrides>
  /** 写参数：conversationId 为空写全局默认，否则写会话覆盖 */
  setParam: (
    conversationId: string | null | undefined,
    key: ModelConfigOverrideKey,
    value: ParamValue,
  ) => void
  /** 清空某会话全部覆盖，回落到全局默认 */
  clearConversation: (conversationId: string) => void
  /** 把某会话当前覆盖提升为全局默认，并清掉该会话覆盖（对齐 Web promoteToDefaults） */
  promoteToDefaults: (conversationId: string | null | undefined) => void
  /** 清空全局默认 */
  resetDefaults: () => void
}

/** undefined / 空串 / NaN 一律视为「未设置」，从覆盖里删除 */
function normalizeValue(key: ModelConfigOverrideKey, value: ParamValue): ParamValue {
  if (value === undefined || value === null) return undefined
  if (key === 'systemPrompt' || key === 'reasoningEffort') {
    if (typeof value !== 'string') return undefined
    const trimmed = value.trim()
    return trimmed.length > 0 ? trimmed : undefined
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined
  return value
}

function applyParam(
  target: ModelConfigOverrides,
  key: ModelConfigOverrideKey,
  value: ParamValue,
): ModelConfigOverrides {
  const next: ModelConfigOverrides = { ...target }
  const normalized = normalizeValue(key, value)
  if (normalized === undefined) {
    delete next[key]
  } else {
    // key 与 value 的联合类型在这里无法被 TS 收窄到同一字段，按已知键表写入。
    ;(next as Record<string, number | string>)[key] = normalized
  }
  return next
}

export const useModelConfigStore = create<ModelConfigState>()(
  persist(
    (set) => ({
      defaults: {},
      byConversation: {},
      setParam: (conversationId, key, value) =>
        set((state) => {
          if (!conversationId) {
            return { defaults: applyParam(state.defaults, key, value) }
          }
          const current = state.byConversation[conversationId] ?? {}
          const nextParams = applyParam(current, key, value)
          const nextMap = { ...state.byConversation }
          if (Object.keys(nextParams).length === 0) delete nextMap[conversationId]
          else nextMap[conversationId] = nextParams
          return { byConversation: nextMap }
        }),
      clearConversation: (conversationId) =>
        set((state) => {
          if (!state.byConversation[conversationId]) return state
          const nextMap = { ...state.byConversation }
          delete nextMap[conversationId]
          return { byConversation: nextMap }
        }),
      promoteToDefaults: (conversationId) =>
        set((state) => {
          const scoped = conversationId ? state.byConversation[conversationId] : undefined
          const merged = { ...state.defaults, ...(scoped ?? {}) }
          const nextMap = { ...state.byConversation }
          if (conversationId) delete nextMap[conversationId]
          return { defaults: merged, byConversation: nextMap }
        }),
      resetDefaults: () => set({ defaults: {} }),
    }),
    {
      name: MODEL_CONFIG_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        defaults: state.defaults,
        byConversation: state.byConversation,
      }),
    },
  ),
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
