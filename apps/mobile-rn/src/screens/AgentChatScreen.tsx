// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { StyleSheet,
  Keyboard,
  Platform,
} from 'react-native'
import { Mic } from 'lucide-react-native'
import { ICON_SIZES } from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  fetchAgentChatMessages,
  streamAgentChat,
  type AgentChatStreamHandle,
} from '@ihui/api-client'
import { AgentChatScreen as SharedAgentChatScreen, type AgentChatMessage } from '@ihui/rn-app'
import { InputArea } from '../components/InputArea'
import { InputDock } from '../components/InputDock'
import { AddPanel } from '../components/AddPanel'
import { VoiceNote } from '../components/chat/VoiceNote'
import { useVoiceRecorder } from '../hooks/use-voice-recorder'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { toFriendlyOr } from '@ihui/shared/utils'
import { tryOfflineReply } from '../lib/on-device/facade'

import { KeyboardAware, log } from '@ihui/ui-native'
type Route = RouteProp<RootStackParamList, 'AgentChat'>
type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/**
 * 服务端把上游失败写成助手正文的场景:SSE 先报 error,一次性 POST 回落又成功返回,
 * completion 会正常 resolve、不走 reject。这里按错误签名识别,交给端侧兜底。
 * 只认明确的供应商错误前缀,避免把正常解释性回答误判成失败。
 */
function isProviderFailureText(text: string): boolean {
  if (!text) return false
  return /litellm\.|OpenAIException|InternalServerError/i.test(text)
}

export function AgentChatScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const route = useRoute<Route>()
  const navigation = useNavigation<NavigationProp>()
  const { agentId, name } = route.params
  const [messages, setMessages] = useState<AgentChatMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  /** undefined = 无流式气泡;'' = 已发流但首包未到(共享屏据此显示加载态);其余为增量全文 */
  const [pendingAssistantText, setPendingAssistantText] = useState<string | undefined>(undefined)
  const [streaming, setStreaming] = useState(false)
  /** 发送/流式失败文案:与 error 分居,有历史消息时也要显式可见(不许静默失败) */
  const [sendError, setSendError] = useState('')
  /** Android 键盘完整高度(px,0=收起):与 ChatScreen/AI 助手页同一口径,
   *  edge-to-edge 下只靠 adjustResize 会让工具条落进键盘后面。 */
  const [keyboardHeight, setKeyboardHeight] = useState(0)
  /** 语音笔记入口按 Web 收进「+」面板,不再占工具条(底栏只留 + / 语音 / 发送) */
  const [plusVisible, setPlusVisible] = useState(false)
  const [voiceNoteVisible, setVoiceNoteVisible] = useState(false)
  const activeStreamRef = useRef<AgentChatStreamHandle | null>(null)
  /** 流内已收到的全文:用户主动停止时把已到账的部分固化成一条本地消息 */
  const partialRef = useRef('')
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      // 卸载即取消在飞流:api-client 的 guard 保证 abort 后不再触发任何回调
      activeStreamRef.current?.abort()
      activeStreamRef.current = null
    }
  }, [])

  // 历史走 B2 的 version=2 分页读(与流式回落路径同一读面);失败显式进入 error 空态
  useEffect(() => {
    let cancelled = false
    void (async () => {
      setLoading(true)
      setError('')
      try {
        const items = await fetchAgentChatMessages(agentId)
        if (!cancelled) setMessages(items)
      } catch (err) {
        if (!cancelled) {
          setError(toFriendlyOr(err, t('agentChat.loadFailed')))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [agentId, t])

  /** 失败兜底:本地模型就绪时追加一条明确标注的离线回答;原错误提示保持不变。 */
  const appendOfflineReply = useCallback(
    (failedText: string) => {
      void (async () => {
        const reply = await tryOfflineReply(failedText)
        log.warn('[on-device] offline append', {
          hasReply: !!reply,
          mounted: mountedRef.current,
        })
        if (!reply || !mountedRef.current) return
        setMessages((prev) => [
          ...prev,
          {
            id: `local_${Date.now()}_offline`,
            role: 'assistant',
            content: `【${t('agentChat.offlineReply')}】\n${reply}`,
          },
        ])
      })()
    },
    [t],
  )

  // 2026-12-05:onSend 收 raw 文本 —— 输入卡自己 trim 后回传,避免"点了发送但读的是
  // 上一帧 state"造成的丢字(与 AI 助手聊天页 同一签名)。
  const onSend = (raw?: string) => {
    const text = (raw ?? input).trim()
    if (!text || sending) return
    const optimisticUser: AgentChatMessage = {
      id: `local_${Date.now()}_u`,
      role: 'user',
      content: text,
    }
    setMessages((prev) => [...prev, optimisticUser])
    setInput('')
    setSendError('')
    // 首包(delta)到达前保持 sending:发送禁用、流式气泡显示加载态
    setSending(true)
    setStreaming(true)
    setPendingAssistantText('')
    partialRef.current = ''

    const handle = streamAgentChat(
      { agentId, content: text },
      {
        onDelta: (_delta, accumulated) => {
          if (!mountedRef.current) return
          partialRef.current = accumulated
          setPendingAssistantText(accumulated)
        },
      },
    )
    activeStreamRef.current = handle

    void handle.completion.then(
      (outcome) => {
        if (!mountedRef.current) return
        activeStreamRef.current = null
        partialRef.current = ''
        setSending(false)
        setStreaming(false)
        setPendingAssistantText(undefined)
        // done:用最终落库结果替换本地消息;落库页读失败时用流内全文兜底成一条本地消息
        setMessages(
          (prev) =>
            outcome.messages ?? [
              ...prev,
              {
                id: outcome.messageId ?? `local_${Date.now()}_a`,
                role: 'assistant',
                content: outcome.content,
              },
            ],
        )
        // 上游失败被服务端写成助手正文时,completion 仍是 resolve:按签名补一次端侧兜底
        if (isProviderFailureText(outcome.content)) appendOfflineReply(text)
      },
      (err: unknown) => {
        if (!mountedRef.current) return
        activeStreamRef.current = null
        partialRef.current = ''
        setSending(false)
        setStreaming(false)
        setPendingAssistantText(undefined)
        // 用户主动停止不算失败:停流动作已由 onStopStreaming 收尾
        if (err instanceof Error && err.name === 'AbortError') return
        // 失败显式报错:撤回乐观消息、恢复输入,文案挂在发送区(有历史消息也可见)
        setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id))
        setInput((prev) => (prev ? prev : text))
        setSendError(toFriendlyOr(err, t('agentChat.sendFailed')))
        // 端侧兜底:原错误提示仍然保留 —— 兜底不能掩盖"这一轮请求失败了"这个事实。
        appendOfflineReply(text)
      },
    )
  }

  /** 停止流式:保留已收到的部分内容为本地消息,不把它伪装成服务端落库结果 */
  const onStopStreaming = useCallback(() => {
    const handle = activeStreamRef.current
    if (!handle) return
    handle.abort()
    activeStreamRef.current = null
    const partial = partialRef.current
    partialRef.current = ''
    setSending(false)
    setStreaming(false)
    setPendingAssistantText(undefined)
    if (partial) {
      setMessages((prev) => [
        ...prev,
        { id: `local_${Date.now()}_a`, role: 'assistant', content: partial },
      ])
    }
  }, [])

  // 语音:框内麦克风长按录音转写(2026-12-05 起撤销外挂的 VoiceInput 灰条整行)。
  // 追加而非清空已有输入,与后台语音笔记同一习惯。
  const voiceRecorder = useVoiceRecorder({
    onComplete: (text) => {
      if (!text) return
      setInput((prev) => (prev ? `${prev} ${text}` : text))
    },
    onUnavailable: () => setSendError(t('home.micPermHint')),
    onSttFailed: () => setSendError(t('home.recordStartRetry')),
  })

  return (
    <KeyboardAware
      style={[
        styles.container,
        Platform.OS === 'android' ? { paddingBottom: keyboardHeight } : null,
      ]}
    >
      <SharedAgentChatScreen
        t={t}
        title={name}
        messages={messages}
        loading={loading}
        error={error}
        input={input}
        sending={sending}
        onInputChange={setInput}
        onSend={() => onSend()}
        onBack={() => navigation.goBack()}
        colorScheme={resolvedTheme}
        pendingAssistantText={pendingAssistantText}
        streaming={streaming}
        onStopStreaming={onStopStreaming}
        sendError={sendError}
        // 输入区走首页那张唯一的卡(InputArea),不再由共享层自绘输入行。
        // 底部安全区落在卡自己身上,避免被 Home Indicator 盖住。
        inputSlot={
          <InputDock>
            <InputArea
              value={input}
              onChangeText={setInput}
              placeholder={t('agentChat.placeholder')}
              onSubmit={(text) => onSend(text)}
              disabled={sending}
              loading={sending}
              onStop={onStopStreaming}
              stopLabel={t('agentChat.stop')}
              sendLabel={t('agentChat.send')}
              onKeyboardHeightChange={setKeyboardHeight}
              showVoiceMic
              micLabel={t('iaa.holdAsk')}
              micIconOnly
              onPlusToggle={() => {
                if (!plusVisible) Keyboard.dismiss()
                setPlusVisible((v) => !v)
              }}
              plusActive={plusVisible}
              transparentBackground
              voiceRecording={voiceRecorder.recording}
              voiceTranscribing={voiceRecorder.transcribing}
              voiceDuration={voiceRecorder.duration}
              onVoiceStart={voiceRecorder.start}
              onVoiceEnd={() => void voiceRecorder.stop()}
            />
          </InputDock>
        }
      />
      <AddPanel
        visible={plusVisible}
        onClose={() => setPlusVisible(false)}
        items={[
          {
            key: 'voice-note',
            label: t('chat.voiceNote.title'),
            icon: <Mic size={ICON_SIZES['2xl']} color={tokens.text.secondary} />,
            onPress: () => setVoiceNoteVisible(true),
          },
        ]}
      />
      <VoiceNote
        conversationId={null}
        onInsert={(text) => setInput((prev) => (prev ? `${prev}${text}` : text))}
        visible={voiceNoteVisible}
        onClose={() => setVoiceNoteVisible(false)}
        hideTrigger
      />
    </KeyboardAware>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
