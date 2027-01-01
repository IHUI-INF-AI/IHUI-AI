// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 总管 ·「组织视图与单只履历」(mobile-rn 宿主,2026-12-16 立)。
 *
 * 屏体在 `@ihui/rn-app`（与小程序同一份），本文件只做宿主该做的事：
 * 复用共享的 `useMasterAgents` 拉统一清单（与清单抽屉同一条 `/api/agent-registry/unified`），
 * 智能体履历走 `/api/agent-registry/definitions/:id/runs?limit=12`（与 Web 履历抽屉同一条接口）。
 */
import { useCallback } from 'react'
import { useFocusEffect, useNavigation } from '@react-navigation/native'

import { fetchApi } from '@ihui/api-client'
import {
  MasterOrgScreen as SharedMasterOrgScreen,
  useMasterAgents,
} from '@ihui/rn-app'

import { masterChatRequest as request } from '../utils/master-chat-bridge'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import { WEB_BASE_URL } from '../lib/config'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import type { RootStackParamList } from '../navigation/RootNavigator'


type Nav = NativeStackNavigationProp<RootStackParamList, 'MasterOrg'>

export function MasterOrgScreen() {
  const navigation = useNavigation<Nav>()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const agents = useMasterAgents({ request })
  const { refresh } = agents

  useFocusEffect(
    useCallback(() => {
      void refresh()
    }, [refresh]),
  )

  return (
    <SharedMasterOrgScreen
      t={(key, values) => t(key, values as Record<string, string | number> | undefined)}
      colorScheme={resolvedTheme}
      agents={agents.items}
      loading={agents.loading}
      error={agents.errorText || null}
      onRefresh={() => void refresh()}
      onBack={() => navigation.goBack()}
      onOpenAgentChat={(definitionId, name) =>
        navigation.navigate('MasterAgentChat', { agentId: definitionId, name })
      }
      onDispatchAgent={(_definitionId, name) =>
        navigation.navigate('Master', { prefill: `@${name} `, prefillToken: Date.now() })
      }
      loadAgentRuns={async (definitionId) => {
        const res = await fetchApi<{ items?: unknown[] }>(
          `${WEB_BASE_URL}/api/agent-registry/definitions/${encodeURIComponent(definitionId)}/runs`,
          { params: { limit: 12 } },
        )
        if (!res.success) throw new Error('load-failed')
        return res.data?.items ?? []
      }}
      testID="master-org-screen"
    />
  )
}

export default MasterOrgScreen