// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * AI 总管 · 扩编（mobile-rn 宿主，2026-12-17 立）。
 *
 * 屏体在 `@ihui/rn-app`：现成班组补岗 + 一句话自动拆岗位，判据与建岗请求体都走 `@ihui/shared/master`。
 * 宿主只接三件事：在编花名册取数、POST 建岗（`/api/agent-registry/definitions`）、
 * 按目标拆岗位（`/api/subagents/auto-plan` purpose=team）、一键 7×24 常驻开工（`/api/master/schedule`）。
 */
import { toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import { useCallback } from 'react'
import { useNavigation, useFocusEffect } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'

import { fetchApi } from '@ihui/api-client'
import {
  TEAM_MAX_AGENTS,
  type AlwaysOnSchedulePayload,
  type RoleDefinitionBody,
} from '@ihui/shared/master'
import {
  MasterExpandScreen as SharedMasterExpandScreen,
  useMasterLedgerRemote,
} from '@ihui/rn-app'

import { masterChatRequest as request } from '../utils/master-chat-bridge'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'


type NavigationProp = NativeStackNavigationProp<RootStackParamList>

function failureText(res: { error?: string; message?: string }): string {
  return toUserFriendlyMessage(res.error || res.message || '没建成')
}

export function MasterExpandScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const { ledger, loading, refresh } = useMasterLedgerRemote(request)

  useFocusEffect(
    useCallback(() => {
      refresh()
    }, [refresh]),
  )

  const onHireRole = useCallback(async (body: RoleDefinitionBody) => {
    try {
      const res = await fetchApi<{ id?: string }>('/api/agent-registry/definitions', {
        method: 'POST',
        body: JSON.stringify(body),
      })
      if (res.success) return { ok: true }
      return { ok: false, error: failureText(res as { error?: string; message?: string }) }
    } catch {
      return { ok: false, error: '没建成' }
    }
  }, [])

  const onProposeTeam = useCallback(async (goal: string) => {
    const res = await fetchApi<{ agents?: unknown }>('/api/subagents/auto-plan', {
      method: 'POST',
      body: JSON.stringify({
        task: goal,
        constraints: { maxAgents: TEAM_MAX_AGENTS },
        purpose: 'team',
      }),
    })
    if (!res.success) throw new Error(failureText(res as { error?: string; message?: string }))
    return res.data?.agents
  }, [])

  const onStartAlwaysOn = useCallback(async (payload: AlwaysOnSchedulePayload) => {
    try {
      const res = await fetchApi<{ taskId?: string }>('/api/master/schedule', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      if (res.success) return { ok: true }
      return { ok: false, error: failureText(res as { error?: string; message?: string }) }
    } catch (err) {
      return {
        ok: false,
        error: toFriendlyOr(err, '常驻运转没开启成功'),
      }
    }
  }, [])

  return (
    <SharedMasterExpandScreen
      colorScheme={resolvedTheme}
      ledger={ledger}
      loading={loading}
      onRefresh={refresh}
      onBack={() => navigation.goBack()}
      onHireRole={onHireRole}
      onProposeTeam={onProposeTeam}
      onStartAlwaysOn={onStartAlwaysOn}
      onAskMaster={(text) =>
        navigation.navigate('Master', { prefill: text, prefillToken: Date.now() })
      }
      testID="master-expand-screen"
    />
  )
}

export default MasterExpandScreen
