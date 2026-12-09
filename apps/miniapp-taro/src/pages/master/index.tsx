// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 总管 · 小程序页(2026-12-04 立;同日改接共享会话层)。
 *
 * 屏体与状态层都是 `@ihui/rn-app` 的同一份,本文件只剩小程序端必须自己做的一件事:
 * 把 Taro storage 接给共享 hook。刻意走 deep path 引 hook 而不是包根 ——
 * 包根会把整棵 app 模块图拉进主包(主包硬上限 2,097,152 B 的教训见 pages/agent-market)。
 */
import { useState } from 'react'
import Taro from '@tarojs/taro'

import { fetchApi } from '@ihui/api-client'
import { MasterScreen as SharedMasterScreen } from '@ihui/rn-app/features/master/MasterScreen'
import { useMasterChat } from '@ihui/rn-app/features/master/use-master-chat'
// 智能体清单 hook 同样走 deep path:包根会把整棵 app 模块图拉进主包
import { useMasterAgents } from '@ihui/rn-app/features/master/use-master-agents'
import type {
  MasterChatStorage,
  MasterRequest,
} from '@ihui/rn-app/features/master/use-master-chat'
import {
  TARO_ORIGIN_ROUTES,
  originFromRoute,
  type MasterOrigin,
} from '@ihui/rn-app/features/master/master-origin'

import ThemeRoot from '@/components/ThemeRoot'
import { useTheme } from '@/rn-compat/theme'
import { masterStream } from '@/api/master-stream'

/**
 * Taro storage 是同步 API,hook 要 Promise 口径 —— 用 Promise.resolve 包一层。
 * 取不到值(mini 端返回空串)一律归一成 null,免得空串被当成一个合法会话 ID。
 */
const storage: MasterChatStorage = {
  getItem: (key) => {
    const raw = Taro.getStorageSync(key)
    return Promise.resolve(typeof raw === 'string' && raw ? raw : null)
  },
  setItem: (key, value) => Promise.resolve(Taro.setStorageSync(key, value)),
  removeItem: (key) => Promise.resolve(Taro.removeStorageSync(key)),
}

/** 与 RN 同一个请求实现(@ihui/api-client),两端无平台分支。 */
const request: MasterRequest = (url, init) => fetchApi(url, init)

export default function MasterPage() {
  const { resolvedTheme } = useTheme()
  const chat = useMasterChat({ request, stream: masterStream, storage })
  const agents = useMasterAgents({ request })

  /**
   * 来源页:小程序页面栈里紧挨总管的那一页。
   * 必须挂在 useDidShow 上而不是 useMemo([]) —— 页面实例会被栈复用,
   * 用户可能从订单进来聊完、返回、再从钱包进来,来源要跟着重算。
   */
  const [origin, setOrigin] = useState<MasterOrigin | null>(null)
  Taro.useDidShow(() => {
    const pages = Taro.getCurrentPages()
    const prev = pages.length >= 2 ? pages[pages.length - 2] : null
    const route = prev?.route
    /**
     * 页面参数:微信原生与 Taro 3 都叫 `options`,Taro 4 的类型注释把 `options` 写成了
     * "组件选项"、另有一支叫 `params` —— 两处都取一次,谁在就用谁,避免整个
     * entityParam(订单号/考试 ID 这类记录号)静默失效。
     */
    const carrier = prev as unknown as {
      options?: Record<string, unknown>
      params?: Record<string, unknown>
    }
    const params = carrier?.options ?? carrier?.params
    setOrigin(route ? originFromRoute(TARO_ORIGIN_ROUTES, route, params) : null)
  })

  return (
    <ThemeRoot>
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
        onBack={() => {
          // 小程序无导航栈可返时静默:页面本身是入口,返回键属可选项
          if (Taro.getCurrentPages().length > 1) void Taro.navigateBack({ delta: 1 })
        }}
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
        onDeleteDefinition={(id) => void agents.removeDefinition(id)}
        definitionDeleteBusyId={agents.definitionDeletingId}
        definitionDeleteError={agents.definitionDeleteError}
        onOpenTasks={() =>
          void Taro.navigateTo({ url: '/pkg-user/master-tasks/index' })
        }
      />
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
