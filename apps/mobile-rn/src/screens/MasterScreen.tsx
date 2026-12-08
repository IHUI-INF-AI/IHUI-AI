// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 总管(mobile-rn 宿主,2026-12-04 立;同日改接共享会话层)。
 *
 * 屏体与状态层都住在 `@ihui/rn-app`(与小程序同一份),本文件只做平台上必须由
 * 本端完成的两件事:把 `fetchApi` 接给共享 hook、把 AsyncStorage 接给它。
 * 会话 ID 现在会落盘 —— 进程被系统回收后再进来能接着上次那段聊,不是从空态开始。
 */
import { useMemo } from 'react'
import { useNavigation, useNavigationState } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import AsyncStorage from '@react-native-async-storage/async-storage'

import { fetchApi } from '@ihui/api-client'
import {
  MasterScreen as SharedMasterScreen,
  useMasterAgents,
  useMasterChat,
  type MasterChatStorage,
  type MasterRequest,
} from '@ihui/rn-app'
import { RN_ORIGIN_ROUTES, originFromRoute } from '@ihui/rn-app/features/master/master-origin'

import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { masterStream } from '../api/master-stream'

type Nav = NativeStackNavigationProp<RootStackParamList, 'Master'>

/** AsyncStorage 本身就是 Promise 口径,这里只做形状对齐,不加一层无意义的包装逻辑。 */
const storage: MasterChatStorage = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
  removeItem: (key) => AsyncStorage.removeItem(key),
}

/** 两端共用同一个请求实现(@ihui/api-client),所以这里没有平台分支。 */
const request: MasterRequest = (url, init) => fetchApi(url, init)

export function MasterScreen() {
  const navigation = useNavigation<Nav>()
  const { resolvedTheme } = useTheme()
  const chat = useMasterChat({ request, stream: masterStream, storage })
  // 智能体管理(2026-12-06):清单与删除走共享 hook,屏只负责画。
  const agents = useMasterAgents({ request })

  /**
   * 导航栈里紧挨总管的那一页就是"用户从哪来"。取不到(栈只有总管一层)时
   * 不显示感知条 —— 空来源比假来源安全(见 master-origin.ts 的登记口径)。
   */
  const originRoute = useNavigationState((state) => {
    const routes = state?.routes ?? []
    return routes.length >= 2 ? routes[routes.length - 2] : null
  })
  const origin = useMemo(
    () =>
      originRoute
        ? originFromRoute(
            RN_ORIGIN_ROUTES,
            originRoute.name,
            originRoute.params as Record<string, unknown> | undefined,
          )
        : null,
    [originRoute],
  )

  return (
    <SharedMasterScreen
      colorScheme={resolvedTheme}
      messages={chat.messages}
      sending={chat.sending}
      errorText={chat.errorText || undefined}
      restoring={chat.restoring}
      sessions={chat.sessions}
      sessionsLoading={chat.sessionsLoading}
      currentSessionId={chat.sessionId}
      onSend={(text) => void chat.send(text)}
      onNewSession={chat.newSession}
      onOpenSession={(id) => void chat.openSession(id)}
      onDeleteSession={(id) => void chat.deleteSession(id)}
      onRefreshSessions={() => void chat.refreshSessions()}
      onBack={() => navigation.goBack()}
      originPageName={origin?.pageName ?? null}
      originEntityId={origin?.entityId ?? null}
      originPathname={origin?.pathname ?? null}
      agents={agents.items}
      agentsLoading={agents.loading}
      agentDeleteBusyId={agents.deletingId}
      agentDeleteError={agents.errorText}
      onRefreshAgents={() => void agents.refresh()}
      onDeleteAgent={(id) => void agents.remove(id)}
      agentDraftLoader={agents.loadDraft}
      agentDraftSaver={agents.saveDraft}
      onOpenAgent={(id) => navigation.navigate('AgentDetail', { id })}
      onDeleteDefinition={(id) => void agents.removeDefinition(id)}
      definitionDeleteBusyId={agents.definitionDeletingId}
      definitionDeleteError={agents.definitionDeleteError}
      onOpenTasks={() => navigation.navigate('MasterTasks')}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
