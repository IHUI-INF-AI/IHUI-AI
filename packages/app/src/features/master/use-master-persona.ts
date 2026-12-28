// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」沟通偏好的取数层（2026-12-11）。
 *
 * 与 Web 的 use-master-persona 打同一对端点（GET/PUT /api/master/profile），
 * 落同一个 user_preferences 分组；保存成功后后端会顺手让 ai-service 丢人格缓存，
 * 所以这里不需要再通知 ai-service，下一句就按新偏好说。
 *
 * 保存走"服务端回传就是最新值"：不拿本地 draft 当真，避免并发改了两端后显示错。
 */
import { useCallback, useEffect, useState } from 'react'
import { normalizeMasterTierModelMap } from '@ihui/shared'
import type { MasterRequest } from './master-chat-types'
import type { MasterPersonaValue } from './master-screen-types'
import { useMasterT } from './master-i18n'

export const EMPTY_PERSONA: MasterPersonaValue = {
  style: null,
  proactivity: null,
  preferredName: null,
  modelTier: null,
  modelTierModels: normalizeMasterTierModelMap(null),
}

export type ProfileResponse = {
  displayName?: string | null
  style?: 'brief' | 'detailed' | null
  proactivity?: 'proactive' | 'passive' | null
  preferredName?: string | null
  modelTier?: 'auto' | 'fast' | 'strong' | null
  modelTierModels?: unknown
}

/** 只认服务端枚举里的值：多一个脏值就归 null（回默认），不让它渗进提示词。 */
export function pickPersona(raw: ProfileResponse | undefined): MasterPersonaValue {
  return {
    style: raw?.style === 'brief' || raw?.style === 'detailed' ? raw.style : null,
    proactivity:
      raw?.proactivity === 'proactive' || raw?.proactivity === 'passive' ? raw.proactivity : null,
    preferredName: (raw?.preferredName ?? '').trim() || null,
    modelTier:
      raw?.modelTier === 'auto' || raw?.modelTier === 'fast' || raw?.modelTier === 'strong'
        ? raw.modelTier
        : null,
    modelTierModels: normalizeMasterTierModelMap(raw?.modelTierModels),
  }
}

export function useMasterPersona(request?: MasterRequest) {
  const t = useMasterT()
  const [value, setValue] = useState<MasterPersonaValue>(EMPTY_PERSONA)
  const [displayName, setDisplayName] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    if (!request) {
      setLoaded(true)
      return
    }
    setError('')
    try {
      const res = await request<ProfileResponse>('/api/master/profile', { method: 'GET' })
      if (!res.success || !res.data) {
        setError(res.message || t('master.personaHook.loadFailed'))
        return
      }
      setValue(pickPersona(res.data))
      setDisplayName((res.data.displayName ?? '').trim() || null)
    } catch {
      setError(t('master.personaHook.loadNetwork'))
    } finally {
      setLoaded(true)
    }
  }, [request, t])

  useEffect(() => {
    void reload()
  }, [reload])

  const save = useCallback(
    async (next: MasterPersonaValue): Promise<boolean> => {
      if (!request) return false
      setSaving(true)
      setError('')
      try {
        const res = await request<ProfileResponse>('/api/master/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            // 空值发 null：后端把 null 当"恢复默认"，与留空语义一致。
            style: next.style,
            proactivity: next.proactivity,
            preferredName: next.preferredName,
            modelTier: next.modelTier,
            modelTierModels: normalizeMasterTierModelMap(next.modelTierModels),
          }),
        })
        if (!res.success) {
          setError(res.message || t('master.personaHook.saveFailed'))
          return false
        }
        setValue(res.data ? pickPersona(res.data) : next)
        if (res.data && res.data.displayName !== undefined) {
          setDisplayName((res.data.displayName ?? '').trim() || null)
        }
        return true
      } catch {
        setError(t('master.personaHook.saveNetwork'))
        return false
      } finally {
        setSaving(false)
      }
    },
    [request, t],
  )

  /** 改总管名字：空串走 DELETE 恢复默认，与 Web 的 renameMaster/resetMaster 同两条端点。 */
  const renameDisplayName = useCallback(
    async (next: string | null): Promise<boolean> => {
      if (!request) return false
      setSaving(true)
      setError('')
      const trimmed = (next ?? '').trim()
      try {
        const res = trimmed
          ? await request<ProfileResponse>('/api/master/profile', {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ displayName: trimmed }),
            })
          : await request<ProfileResponse>('/api/master/profile', { method: 'DELETE' })
        if (!res.success) {
          setError(res.message || t('master.personaHook.saveFailed'))
          return false
        }
        setDisplayName((res.data?.displayName ?? trimmed).trim() || null)
        return true
      } catch {
        setError(t('master.personaHook.saveNetwork'))
        return false
      } finally {
        setSaving(false)
      }
    },
    [request, t],
  )

  return { value, displayName, saving, loaded, error, save, renameDisplayName, reload }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
