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
import { masterApi } from '@/components/master/master-api'

const EMPTY: MasterPersonaValue = {
  style: null,
  proactivity: null,
  preferredName: null,
  modelTier: null,
}

interface PersonaProfileView {
  style?: MasterPersonaValue['style']
  proactivity?: MasterPersonaValue['proactivity']
  preferredName?: string | null
  modelTier?: MasterPersonaValue['modelTier']
}

function toValue(view: PersonaProfileView): MasterPersonaValue {
  return {
    style: view.style ?? null,
    proactivity: view.proactivity ?? null,
    preferredName: view.preferredName ?? null,
    modelTier: view.modelTier ?? null,
  }
}

export function useMasterPersona() {
  const [persona, setPersona] = useState<MasterPersonaValue>(EMPTY)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const view = await masterApi<PersonaProfileView>('/api/master/profile')
        if (alive) setPersona(toValue(view ?? {}))
      } catch {
        // 未登录/接口暂不可用：保持默认，不阻断对话。
      } finally {
        if (alive) setLoaded(true)
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  const save = useCallback(async (next: MasterPersonaValue): Promise<MasterPersonaValue> => {
    const view = await masterApi<PersonaProfileView>('/api/master/profile', {
      method: 'PUT',
      body: JSON.stringify({
        style: next.style,
        proactivity: next.proactivity,
        preferredName: next.preferredName,
        modelTier: next.modelTier,
      }),
    })
    const saved = toValue(view ?? {})
    setPersona(saved)
    return saved
  }, [])

  return { persona, loaded, save }
}

export default useMasterPersona
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
