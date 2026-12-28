// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管沟通偏好的取数与保存（2026-12-09 立）。
 *
 * 驾驶舱与侧栏轻总管各有一条入口，但偏好只有一份：都走
 * `GET/PUT /api/master/profile`，存在 `user_preferences(group='master_profile')`。
 * 取不到就保持默认，不阻断对话；保存失败如实抛出，由调用方展示。
 */
'use client'

import { useCallback, useEffect, useState } from 'react'

import type { MasterPersonaValue } from '@/components/master/MasterPersonaSettings'
import { normalizeMasterTierModelMap } from '@/components/master/master-persona-options'
import { masterApi } from '@/components/master/master-api'
import { isPollingLoggedIn, onPollingAuthChange } from '@/lib/auth-poll-guard'

const EMPTY: MasterPersonaValue = {
  style: null,
  proactivity: null,
  preferredName: null,
  modelTier: null,
  modelTierModels: normalizeMasterTierModelMap(null),
}

/** 偏好保存后广播：驾驶舱的设置弹层与对话工具条里的档位选择器各持一份 hook 实例，靠它同步。 */
export const MASTER_PERSONA_CHANGED_EVENT = 'master:persona-changed'

interface PersonaProfileView {
  style?: MasterPersonaValue['style']
  proactivity?: MasterPersonaValue['proactivity']
  preferredName?: string | null
  modelTier?: MasterPersonaValue['modelTier']
  modelTierModels?: unknown
}

function toValue(view: PersonaProfileView): MasterPersonaValue {
  return {
    style: view.style ?? null,
    proactivity: view.proactivity ?? null,
    preferredName: view.preferredName ?? null,
    modelTier: view.modelTier ?? null,
    modelTierModels: normalizeMasterTierModelMap(view.modelTierModels),
  }
}

export function useMasterPersona() {
  const [persona, setPersona] = useState<MasterPersonaValue>(EMPTY)
  const [loaded, setLoaded] = useState(false)
  const [guest, setGuest] = useState(false)

  useEffect(() => {
    let alive = true
    const load = async () => {
      if (!isPollingLoggedIn()) {
        if (alive) {
          setGuest(true)
          setPersona(EMPTY)
          setLoaded(true)
        }
        return
      }
      if (alive) setGuest(false)
      try {
        const view = await masterApi<PersonaProfileView>('/api/master/profile')
        if (alive) setPersona(toValue(view ?? {}))
      } catch {
        // 接口暂不可用：保持默认，不阻断对话。
      } finally {
        if (alive) setLoaded(true)
      }
    }
    void load()
    const off = onPollingAuthChange((loggedIn) => {
      if (loggedIn) {
        setLoaded(false)
        void load()
      } else {
        setGuest(true)
        setPersona(EMPTY)
        setLoaded(true)
      }
    })
    return () => {
      alive = false
      off()
    }
  }, [])

  // 别处（档位选择器 / 人格设置弹层）保存成功后会广播新值，这里照单收下，
  // 让同一页面里所有读偏好的地方立刻一致，不必等轮询或重新打开面板。
  useEffect(() => {
    const onChanged = (event: Event) => {
      const detail = (event as CustomEvent<MasterPersonaValue>).detail
      if (detail) setPersona(detail)
    }
    window.addEventListener(MASTER_PERSONA_CHANGED_EVENT, onChanged)
    return () => window.removeEventListener(MASTER_PERSONA_CHANGED_EVENT, onChanged)
  }, [])

  const save = useCallback(async (next: MasterPersonaValue): Promise<MasterPersonaValue> => {
    const view = await masterApi<PersonaProfileView>('/api/master/profile', {
      method: 'PUT',
      body: JSON.stringify({
        style: next.style,
        proactivity: next.proactivity,
        preferredName: next.preferredName,
        modelTier: next.modelTier,
        ...(next.modelTierModels !== undefined
          ? { modelTierModels: normalizeMasterTierModelMap(next.modelTierModels) }
          : {}),
      }),
    })
    const saved = toValue(view ?? {})
    setPersona(saved)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent<MasterPersonaValue>(MASTER_PERSONA_CHANGED_EVENT, { detail: saved }),
      )
    }
    return saved
  }, [])

  return { persona, loaded, guest, save }
}

export default useMasterPersona
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
