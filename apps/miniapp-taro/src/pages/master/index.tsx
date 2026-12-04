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
import Taro from '@tarojs/taro'

import { fetchApi } from '@ihui/api-client'
import { MasterScreen as SharedMasterScreen } from '@ihui/rn-app/features/master/MasterScreen'
import { useMasterChat } from '@ihui/rn-app/features/master/use-master-chat'
import type {
  MasterChatStorage,
  MasterRequest,
} from '@ihui/rn-app/features/master/use-master-chat'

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
      />
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
